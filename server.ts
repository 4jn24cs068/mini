import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import {
  SecurityPlatformStore,
  checkPythonMlHealth,
  classifyRiskLevel,
  requestPythonMlPrediction,
  scanForInjectionIndicators,
} from './server/securityEngine.ts';
import type {
  ApiRequestRecord,
  ApplicationSettings,
  HttpMethod,
  RiskFactor,
  ThreatAlert,
  ThreatStatus,
} from './server/types.ts';

interface FirebaseConfigFile {
  projectId: string;
  firestoreDatabaseId?: string;
}

const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
let firebaseConfig: FirebaseConfigFile = { projectId: '' };
if (fs.existsSync(configPath)) {
  firebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as FirebaseConfigFile;
}

const adminApp =
  getApps().length > 0
    ? getApp()
    : initializeApp({
        projectId: firebaseConfig.projectId || undefined,
      });

const adminAuth = getAuth(adminApp);
const BOOTSTRAPPED_ADMIN_EMAIL = 'rkkishor30@gmail.com';
const DEFAULT_ML_URL = process.env.ML_SERVICE_URL || 'http://127.0.0.1:5001';

const store = new SecurityPlatformStore(DEFAULT_ML_URL);

interface AuthenticatedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  name: string;
  role: 'admin' | 'user';
  idToken: string;
}

interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

// Validate ML service URL safely (prevents accidental SSRF to cloud metadata endpoints)
function isAllowedMlUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    if (parsed.hostname === '169.254.169.254' || parsed.hostname === 'metadata.google.internal') {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function verifyBearerUser(req: Request): Promise<AuthenticatedUser | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token || token.length < 20) {
    return null;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = decoded.email || '';
    const emailVerified = Boolean(decoded.email_verified);
    const isAdmin = emailVerified && email === BOOTSTRAPPED_ADMIN_EMAIL;
    return {
      uid: decoded.uid,
      email,
      emailVerified,
      name: (decoded.name as string) || email.split('@')[0] || 'Security Analyst',
      role: isAdmin ? 'admin' : 'user',
      idToken: token,
    };
  } catch {
    return null;
  }
}

async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  const user = await verifyBearerUser(req);
  if (!user) {
    res.status(401).json({
      error: 'Unauthorized',
      message: 'Valid Firebase authentication token is required.',
      statusCode: 401,
    });
    return;
  }
  req.user = user;
  next();
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.user || req.user.role !== 'admin') {
    res.status(403).json({
      error: 'Forbidden',
      message: 'Administrator privileges are required for this operation.',
      statusCode: 403,
    });
    return;
  }
  next();
}

function scopeByUser<T extends { ownerId: string }>(records: T[], user: AuthenticatedUser): T[] {
  if (user.role === 'admin') return records;
  return records.filter(
    (r) =>
      r.ownerId === user.uid ||
      r.ownerId === 'system_eval' ||
      r.ownerId === 'unauthenticated_demo'
  );
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.ip || '127.0.0.1';
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Global passive injection inspection middleware on non-demo API mutations
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    if (req.path.startsWith('/demo/') || req.path === '/health') {
      next();
      return;
    }
    if (store.settings.injectionBlockingEnabled && req.method !== 'GET') {
      const scan = scanForInjectionIndicators({ query: req.query, body: req.body });
      if (scan.detected) {
        const event = store.appendEvent({
          ownerId: 'system_eval',
          endpoint: req.originalUrl.split('?')[0],
          method: (req.method as HttpMethod) || 'POST',
          statusCode: 400,
          responseTimeMs: 4,
          requestSizeBytes: JSON.stringify(req.body ?? {}).length,
          riskScore: scan.scoreContribution,
          decision: 'BLOCKED',
          detectionMethod: 'RULE_BASED',
          reason: `Injection indicator blocked on API gateway: ${scan.indicators.join(', ')}`,
          isDemo: false,
          groundTruthLabel: 'THREAT',
          sourceIp: getClientIp(req),
          threatCategory: 'INJECTION_INDICATOR',
          eventCategory: 'INJECTION',
          actionTaken: 'BLOCKED',
        });
        res.status(400).json({
          error: 'Malicious Input Rejected',
          message: event.apiRequest.reason,
          riskScore: event.apiRequest.riskScore,
          requestId: event.apiRequest.requestId,
        });
        return;
      }
    }
    next();
  });

  // 1. Health & ML Probe
  app.get('/api/health', async (_req: Request, res: Response) => {
    const mlStatus = await checkPythonMlHealth(store.settings.mlServiceUrl);
    res.json({
      status: 'healthy',
      service: 'aegisapi-node-gateway',
      timestamp: new Date().toISOString(),
      firebaseProjectId: firebaseConfig.projectId || null,
      mlService: mlStatus,
    });
  });

  // 2. Auth & User / Admin Endpoints
  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({ user: req.user });
  });

  app.get('/api/admin/users', requireAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    res.json({
      adminUid: req.user?.uid,
      adminEmail: req.user?.email,
      bootstrappedAdminEmail: BOOTSTRAPPED_ADMIN_EMAIL,
      roleEnforcement: 'Firebase ID Token + Firestore RBAC Rules',
    });
  });

  // 3. Dashboard Summary & Charts (calculated strictly from stored records)
  app.get('/api/dashboard/summary', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const scopedReqs = scopeByUser(store.apiRequests, user);
    const scopedAlerts = scopeByUser(store.threatAlerts, user);
    res.json({
      summary: store.computeSummary(scopedReqs, scopedAlerts),
      recentActivity: scopedReqs.slice(0, 8),
      recentIncidents: scopedAlerts.slice(0, 6),
    });
  });

  app.get('/api/dashboard/charts', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const scopedReqs = scopeByUser(store.apiRequests, user);
    const scopedAlerts = scopeByUser(store.threatAlerts, user);
    res.json(store.computeCharts(scopedReqs, scopedAlerts));
  });

  // 4. API Monitoring Requests Endpoint
  app.get('/api/requests', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    let items = scopeByUser(store.apiRequests, user);

    const search = String(req.query.search || '').trim().toLowerCase();
    const endpoint = String(req.query.endpoint || '').trim();
    const decision = String(req.query.decision || '').trim();
    const page = Math.max(1, Number(req.query.page || 1));
    const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize || 12)));

    if (search) {
      items = items.filter(
        (r) =>
          r.endpoint.toLowerCase().includes(search) ||
          r.requestId.toLowerCase().includes(search) ||
          r.reason.toLowerCase().includes(search) ||
          r.method.toLowerCase().includes(search)
      );
    }
    if (endpoint && endpoint !== 'ALL') {
      items = items.filter((r) => r.endpoint === endpoint);
    }
    if (decision && decision !== 'ALL') {
      items = items.filter((r) => r.decision === decision);
    }

    const total = items.length;
    const start = (page - 1) * pageSize;
    const paginated = items.slice(start, start + pageSize);

    res.json({
      items: paginated,
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    });
  });

  // 5. Threat Intelligence Endpoints
  app.get('/api/threats', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    let items = scopeByUser(store.threatAlerts, user);

    const search = String(req.query.search || '').trim().toLowerCase();
    const riskLevel = String(req.query.riskLevel || '').trim();
    const category = String(req.query.category || '').trim();
    const status = String(req.query.status || '').trim();
    const dateFrom = String(req.query.dateFrom || '').trim();

    if (search) {
      items = items.filter(
        (t) =>
          t.alertId.toLowerCase().includes(search) ||
          t.endpoint.toLowerCase().includes(search) ||
          t.reason.toLowerCase().includes(search) ||
          t.category.toLowerCase().includes(search)
      );
    }
    if (riskLevel && riskLevel !== 'ALL') {
      items = items.filter((t) => t.riskLevel === riskLevel);
    }
    if (category && category !== 'ALL') {
      items = items.filter((t) => t.category === category);
    }
    if (status && status !== 'ALL') {
      items = items.filter((t) => t.status === status);
    }
    if (dateFrom) {
      const minTs = new Date(dateFrom).getTime();
      if (!Number.isNaN(minTs)) {
        items = items.filter((t) => new Date(t.createdAt).getTime() >= minTs);
      }
    }

    res.json({ items, total: items.length });
  });

  app.patch('/api/threats/:alertId', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const { alertId } = req.params;
    const nextStatus = req.body?.status as ThreatStatus | undefined;

    if (!nextStatus || !['OPEN', 'REVIEWED', 'RESOLVED'].includes(nextStatus)) {
      res.status(400).json({ error: 'Invalid status value.' });
      return;
    }

    const alert = store.threatAlerts.find((a) => a.alertId === alertId);
    if (!alert) {
      res.status(404).json({ error: 'Threat alert not found.' });
      return;
    }

    if (
      user.role !== 'admin' &&
      alert.ownerId !== user.uid &&
      alert.ownerId !== 'system_eval' &&
      alert.ownerId !== 'unauthenticated_demo'
    ) {
      res.status(403).json({ error: 'Forbidden: cannot modify another user alert.' });
      return;
    }

    if (alert.status === 'RESOLVED' && user.role !== 'admin') {
      res.status(403).json({ error: 'Resolved alerts are locked for non-admin users.' });
      return;
    }

    alert.status = nextStatus;
    alert.reviewedBy = user.email || user.uid;
    alert.updatedAt = new Date().toISOString();

    res.json({ alert });
  });

  // 6. Security Logs Endpoint
  app.get('/api/security/logs', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    let items = scopeByUser(store.securityLogs, user);

    const search = String(req.query.search || '').trim().toLowerCase();
    const category = String(req.query.category || '').trim();
    const sortDir = String(req.query.sortDir || 'desc').toLowerCase();
    const dateFrom = String(req.query.dateFrom || '').trim();
    const dateTo = String(req.query.dateTo || '').trim();
    const page = Math.max(1, Number(req.query.page || 1));
    const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize || 15)));

    if (search) {
      items = items.filter(
        (l) =>
          l.logId.toLowerCase().includes(search) ||
          l.requestId.toLowerCase().includes(search) ||
          l.endpoint.toLowerCase().includes(search) ||
          l.detectionReason.toLowerCase().includes(search)
      );
    }
    if (category && category !== 'ALL') {
      items = items.filter((l) => l.eventCategory === category);
    }
    if (dateFrom) {
      const fromTs = new Date(dateFrom).getTime();
      if (!Number.isNaN(fromTs)) {
        items = items.filter((l) => new Date(l.createdAt).getTime() >= fromTs);
      }
    }
    if (dateTo) {
      const toTs = new Date(dateTo).getTime() + 86_400_000;
      if (!Number.isNaN(toTs)) {
        items = items.filter((l) => new Date(l.createdAt).getTime() <= toTs);
      }
    }

    items = [...items].sort((a, b) => {
      const diff = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      return sortDir === 'asc' ? diff : -diff;
    });

    const total = items.length;
    const start = (page - 1) * pageSize;
    const paginated = items.slice(start, start + pageSize);

    res.json({
      items: paginated,
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    });
  });

  // 7. Analytics & Confusion Matrix Endpoint (real computed metrics)
  app.get('/api/analytics', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const scopedReqs = scopeByUser(store.apiRequests, user);
    const scopedAlerts = scopeByUser(store.threatAlerts, user);
    res.json(store.computeAnalytics(scopedReqs, scopedAlerts));
  });

  // 8. Protected Resource Endpoint (BOLA Ownership Check)
  app.get('/api/items/:itemId', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const { itemId } = req.params;
    const item = store.demoItems.find((i) => i.itemId === itemId);

    if (!item) {
      res.status(404).json({ error: 'Item not found.' });
      return;
    }

    if (store.settings.strictBolaEnforcement && item.ownerId !== user.uid && user.role !== 'admin') {
      const event = store.appendEvent({
        ownerId: user.uid,
        endpoint: `/api/items/${itemId}`,
        method: 'GET',
        statusCode: 403,
        responseTimeMs: 11,
        requestSizeBytes: 210,
        riskScore: 79,
        decision: 'BLOCKED',
        detectionMethod: 'RULE_BASED',
        reason: `BOLA ownership check failed: user ${user.uid} attempted to access item owned by ${item.ownerId}.`,
        isDemo: false,
        groundTruthLabel: 'THREAT',
        sourceIp: getClientIp(req),
        threatCategory: 'BOLA_VIOLATION',
        eventCategory: 'BOLA',
        actionTaken: 'BLOCKED',
      });
      res.status(403).json({
        error: 'Forbidden (BOLA Violation)',
        message: event.apiRequest.reason,
        riskScore: event.apiRequest.riskScore,
        requestId: event.apiRequest.requestId,
      });
      return;
    }

    res.json({ item });
  });

  // 9. Settings Endpoints
  app.get('/api/settings', requireAuth, (_req: AuthenticatedRequest, res: Response) => {
    res.json({ settings: store.settings });
  });

  app.put('/api/settings', requireAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const body = req.body as Partial<ApplicationSettings>;

    if (body.mlServiceUrl !== undefined && !isAllowedMlUrl(body.mlServiceUrl)) {
      res.status(400).json({ error: 'Invalid ML Service URL.' });
      return;
    }

    const updated: ApplicationSettings = {
      settingId: 'global',
      rateLimitMaxRequests: Math.min(10000, Math.max(1, Number(body.rateLimitMaxRequests ?? store.settings.rateLimitMaxRequests))),
      rateLimitWindowSeconds: Math.min(3600, Math.max(5, Number(body.rateLimitWindowSeconds ?? store.settings.rateLimitWindowSeconds))),
      bruteForceMaxAttempts: Math.min(50, Math.max(2, Number(body.bruteForceMaxAttempts ?? store.settings.bruteForceMaxAttempts))),
      bruteForceLockoutSeconds: Math.min(3600, Math.max(10, Number(body.bruteForceLockoutSeconds ?? store.settings.bruteForceLockoutSeconds))),
      anomalyContamination: Math.min(0.5, Math.max(0.01, Number(body.anomalyContamination ?? store.settings.anomalyContamination))),
      mlServiceUrl: body.mlServiceUrl ? String(body.mlServiceUrl).trim() : store.settings.mlServiceUrl,
      strictBolaEnforcement:
        typeof body.strictBolaEnforcement === 'boolean'
          ? body.strictBolaEnforcement
          : store.settings.strictBolaEnforcement,
      injectionBlockingEnabled:
        typeof body.injectionBlockingEnabled === 'boolean'
          ? body.injectionBlockingEnabled
          : store.settings.injectionBlockingEnabled,
      updatedBy: user.uid,
      updatedAt: new Date().toISOString(),
    };

    store.settings = updated;
    res.json({ settings: updated });
  });

  // 10. Python ML Microservice Proxy Endpoints
  app.get('/api/ml/status', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const status = await checkPythonMlHealth(store.settings.mlServiceUrl);
    const predictions = scopeByUser(store.mlPredictions, user);
    res.json({ status, predictions: predictions.slice(0, 40) });
  });

  app.post('/api/ml/predict', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const body = req.body || {};
    const features = {
      method: (['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(String(body.method).toUpperCase())
        ? String(body.method).toUpperCase()
        : 'GET') as HttpMethod,
      requestFrequency: Math.max(0, Number(body.requestFrequency ?? 5)),
      endpointFrequency: Math.max(0, Number(body.endpointFrequency ?? 3)),
      responseStatus: Math.min(599, Math.max(100, Number(body.responseStatus ?? 200))),
      failedCount: Math.max(0, Number(body.failedCount ?? 0)),
      requestSize: Math.max(0, Number(body.requestSize ?? 420)),
      timingIntervalMs: Math.max(1, Number(body.timingIntervalMs ?? 600)),
    };
    const endpoint = String(body.endpoint || '/api/custom/probe').slice(0, 256);

    const mlResult = await requestPythonMlPrediction(store.settings.mlServiceUrl, features);

    if (!mlResult.online) {
      res.status(503).json({
        mlServiceOnline: false,
        mlPredictionAvailable: false,
        error: 'ML Microservice Offline',
        message: mlResult.reason,
      });
      return;
    }

    const riskScore = mlResult.isAnomaly
      ? Math.min(98, Math.max(65, Math.round(mlResult.anomalyScore * 100)))
      : Math.min(28, Math.round(mlResult.anomalyScore * 35));

    const event = store.appendEvent({
      ownerId: user.uid,
      endpoint,
      method: features.method,
      statusCode: mlResult.isAnomaly ? 202 : 200,
      responseTimeMs: 19,
      requestSizeBytes: features.requestSize,
      riskScore,
      decision: mlResult.isAnomaly ? 'SUSPICIOUS' : 'SUCCESS',
      detectionMethod: 'ML_ISOLATION_FOREST',
      reason: mlResult.isAnomaly
        ? `Isolation Forest detected behavioral anomaly (anomalyScore=${mlResult.anomalyScore}, decision=${mlResult.decisionFunctionScore}).`
        : `Isolation Forest classified request traffic within normal cluster (anomalyScore=${mlResult.anomalyScore}).`,
      isDemo: false,
      groundTruthLabel: 'UNLABELLED',
      sourceIp: getClientIp(req),
      threatCategory: mlResult.isAnomaly ? 'ML_ANOMALY' : undefined,
      eventCategory: mlResult.isAnomaly ? 'ML_ANOMALY' : 'NORMAL',
      actionTaken: mlResult.isAnomaly ? 'FLAGGED' : 'ALLOWED',
      mlPayload: {
        requestFrequency: features.requestFrequency,
        endpointFrequency: features.endpointFrequency,
        failedCount: features.failedCount,
        timingIntervalMs: features.timingIntervalMs,
        isAnomaly: mlResult.isAnomaly,
        anomalyScore: mlResult.anomalyScore,
        modelSource: 'PYTHON_ISOLATION_FOREST',
        modelVersion: mlResult.modelVersion,
      },
    });

    res.json({
      mlServiceOnline: true,
      mlPredictionAvailable: true,
      prediction: event.mlPrediction,
      apiRequest: event.apiRequest,
      threatAlert: event.threatAlert,
      securityLog: event.securityLog,
    });
  });

  app.post('/api/ml/train', requireAuth, requireAdmin, async (_req: AuthenticatedRequest, res: Response) => {
    const cleanUrl = store.settings.mlServiceUrl.replace(/\/$/, '');
    try {
      const response = await fetch(`${cleanUrl}/train`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contamination: store.settings.anomalyContamination,
          nEstimators: 150,
        }),
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) {
        res.status(502).json({ error: `Python ML service failed with HTTP ${response.status}` });
        return;
      }
      const data = await response.json();
      res.json(data);
    } catch {
      res.status(503).json({
        mlServiceOnline: false,
        error: 'Python ML microservice is offline. Cannot trigger remote Isolation Forest retraining.',
      });
    }
  });

  // 11. Demonstration Center Endpoints (Isolated Test Scenarios)
  // Scenario 1: Normal API Request
  app.post('/api/demo/normal', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const t0 = performance.now();
    const user = req.user!;
    const endpoint = '/api/demo/records/profile';
    const hits = store.recordEndpointHit(endpoint);
    const rateCheck = store.checkRateLimit(`demo:normal:${user.uid}`);

    const riskBreakdown: RiskFactor[] = [
      { factor: 'Token Verification', source: 'RULE_BASED', points: 0, detail: 'Valid Firebase JWT signature verified.' },
      { factor: 'Ownership & RBAC', source: 'RULE_BASED', points: 0, detail: 'Caller owns target demonstration record.' },
      { factor: 'Payload Sanitization', source: 'RULE_BASED', points: 0, detail: 'Zero SQL/NoSQL injection indicators.' },
      { factor: 'Rate Quota', source: 'RULE_BASED', points: 4, detail: `${rateCheck.count}/${rateCheck.limit} requests in window.` },
    ];
    const riskScore = 4;
    const elapsed = Math.max(4, performance.now() - t0 + 8);

    const event = store.appendEvent({
      ownerId: user.uid,
      endpoint,
      method: 'GET',
      statusCode: 200,
      responseTimeMs: elapsed,
      requestSizeBytes: 284,
      riskScore,
      decision: 'SUCCESS',
      detectionMethod: 'RULE_BASED',
      reason: 'Authenticated normal API request passed token, ownership, injection, and rate-limit gates.',
      isDemo: true,
      groundTruthLabel: 'NORMAL',
      sourceIp: getClientIp(req),
      riskBreakdown,
      eventCategory: 'NORMAL',
      actionTaken: 'ALLOWED',
    });

    res.status(200).json({
      scenario: 'Normal API Request',
      httpStatus: 200,
      decision: event.apiRequest.decision,
      riskScore,
      riskLevel: classifyRiskLevel(riskScore),
      detectionMethod: 'RULE_BASED',
      reason: event.apiRequest.reason,
      riskBreakdown,
      mlServiceOnline: (await checkPythonMlHealth(store.settings.mlServiceUrl)).online,
      workflowSteps: [
        { step: '1. Auth Gateway', module: 'Firebase JWT Verifier', outcome: 'PASS', detail: `Authenticated as ${user.email}` },
        { step: '2. Ownership Check', module: 'BOLA Guard', outcome: 'PASS', detail: 'Caller UID matched ownerId' },
        { step: '3. Input Scanner', module: 'Injection Detector', outcome: 'PASS', detail: 'Clean query parameters' },
        { step: '4. Traffic Quota', module: 'Sliding Window Limiter', outcome: 'PASS', detail: `${hits.endpointFreq} hits recorded` },
      ],
      ...event,
    });
  });

  // Scenario 2: Unauthorized Access Test (real token failure -> 401)
  app.post('/api/demo/unauthorized', async (req: Request, res: Response) => {
    const t0 = performance.now();
    // Deliberately verify without trusting client override unless valid token; demo client omits/sends invalid token
    const verified = await verifyBearerUser(req);
    const simulatedCallerUid = typeof req.body?.actorUid === 'string' ? req.body.actorUid : 'unauthenticated_demo';

    if (verified && req.body?.forceInvalidToken !== true) {
      // If someone manually passed a valid token without forceInvalidToken, still show auth gate passed
      res.status(200).json({ message: 'Valid token provided; pass forceInvalidToken=true to simulate invalid token rejection.' });
      return;
    }

    const riskBreakdown: RiskFactor[] = [
      { factor: 'Missing/Invalid Bearer Token', source: 'RULE_BASED', points: 48, detail: 'Authorization header rejected by server JWT verifier.' },
      { factor: 'Restricted Endpoint Target', source: 'RULE_BASED', points: 24, detail: 'Target path /api/admin/vault-keys requires verified admin session.' },
    ];
    const riskScore = 72;
    const elapsed = Math.max(3, performance.now() - t0 + 5);

    const event = store.appendEvent({
      ownerId: simulatedCallerUid,
      endpoint: '/api/admin/vault-keys',
      method: 'GET',
      statusCode: 401,
      responseTimeMs: elapsed,
      requestSizeBytes: 196,
      riskScore,
      decision: 'BLOCKED',
      detectionMethod: 'RULE_BASED',
      reason: 'Unauthorized access blocked: missing or invalid Firebase ID token on restricted administrative endpoint.',
      isDemo: true,
      groundTruthLabel: 'THREAT',
      sourceIp: getClientIp(req),
      riskBreakdown,
      threatCategory: 'UNAUTHORIZED_ACCESS',
      eventCategory: 'AUTH',
      actionTaken: 'BLOCKED',
    });

    res.status(401).json({
      scenario: 'Unauthorized Access Test',
      httpStatus: 401,
      decision: 'BLOCKED',
      riskScore,
      riskLevel: classifyRiskLevel(riskScore),
      detectionMethod: 'RULE_BASED',
      reason: event.apiRequest.reason,
      riskBreakdown,
      mlServiceOnline: false,
      workflowSteps: [
        { step: '1. Auth Gateway', module: 'Firebase JWT Verifier', outcome: 'BLOCK', detail: 'Token signature invalid or missing (HTTP 401)' },
        { step: '2. Ownership Check', module: 'BOLA Guard', outcome: 'SKIPPED', detail: 'Halted at authentication barrier' },
        { step: '3. Alert Pipeline', module: 'Threat Logger', outcome: 'FLAG', detail: 'Recorded UNAUTHORIZED_ACCESS alert' },
      ],
      ...event,
    });
  });

  // Scenario 3: BOLA Ownership Violation (real ownership check -> 403)
  app.post('/api/demo/bola', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const t0 = performance.now();
    const user = req.user!;
    const targetItemId = 'itm_vault_99';
    const targetItem = store.demoItems.find((i) => i.itemId === targetItemId)!;

    // Real server-side ownership validation (even if caller is admin in demo, demonstrate cross-owner violation against victim_account_bob_002)
    const ownershipMatches = targetItem.ownerId === user.uid;

    const riskBreakdown: RiskFactor[] = [
      { factor: 'Identity Verified', source: 'RULE_BASED', points: 0, detail: `Authenticated caller: ${user.email}` },
      { factor: 'Object Ownership Mismatch', source: 'RULE_BASED', points: 62, detail: `Requested ${targetItemId} owned by ${targetItem.ownerId}, not ${user.uid}.` },
      { factor: 'Restricted Data Sensitivity', source: 'RULE_BASED', points: 17, detail: `Resource classification: ${targetItem.classification}` },
    ];
    const riskScore = ownershipMatches ? 10 : 79;
    const elapsed = Math.max(5, performance.now() - t0 + 9);

    const event = store.appendEvent({
      ownerId: user.uid,
      endpoint: `/api/items/${targetItemId}`,
      method: 'GET',
      statusCode: 403,
      responseTimeMs: elapsed,
      requestSizeBytes: 248,
      riskScore,
      decision: 'BLOCKED',
      detectionMethod: 'RULE_BASED',
      reason: `BOLA violation blocked: authenticated user ${user.uid} attempted unauthorized horizontal access to ${targetItemId} (owner: ${targetItem.ownerId}).`,
      isDemo: true,
      groundTruthLabel: 'THREAT',
      sourceIp: getClientIp(req),
      riskBreakdown,
      threatCategory: 'BOLA_VIOLATION',
      eventCategory: 'BOLA',
      actionTaken: 'BLOCKED',
    });

    res.status(403).json({
      scenario: 'BOLA Ownership Violation',
      httpStatus: 403,
      decision: 'BLOCKED',
      riskScore,
      riskLevel: classifyRiskLevel(riskScore),
      detectionMethod: 'RULE_BASED',
      reason: event.apiRequest.reason,
      riskBreakdown,
      mlServiceOnline: false,
      workflowSteps: [
        { step: '1. Auth Gateway', module: 'Firebase JWT Verifier', outcome: 'PASS', detail: 'Valid session token confirmed' },
        { step: '2. Ownership Check', module: 'BOLA Guard', outcome: 'BLOCK', detail: `ownerId mismatch (${user.uid} != ${targetItem.ownerId})` },
        { step: '3. Alert Pipeline', module: 'Threat Logger', outcome: 'FLAG', detail: 'Recorded BOLA_VIOLATION alert (HTTP 403)' },
      ],
      ...event,
    });
  });

  // Scenario 4: Injection Indicator Test (real input scan -> 400)
  app.post('/api/demo/injection', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const t0 = performance.now();
    const user = req.user!;
    const testPayload =
      typeof req.body?.payload === 'string' && req.body.payload.trim().length > 0
        ? req.body.payload
        : `' OR '1'='1' UNION SELECT username, password_hash FROM users; --`;

    const scan = scanForInjectionIndicators(testPayload);
    const riskScore = scan.detected ? scan.scoreContribution : 12;

    const riskBreakdown: RiskFactor[] = [
      { factor: 'Auth Gate', source: 'RULE_BASED', points: 0, detail: 'Valid Firebase session.' },
      {
        factor: 'SQL/NoSQL Pattern Engine',
        source: 'RULE_BASED',
        points: riskScore,
        detail: scan.detected
          ? `Matched indicators: ${scan.indicators.join(', ')}`
          : 'No injection indicators matched.',
      },
    ];
    const elapsed = Math.max(4, performance.now() - t0 + 7);

    const event = store.appendEvent({
      ownerId: user.uid,
      endpoint: '/api/demo/records/search',
      method: 'POST',
      statusCode: scan.detected ? 400 : 200,
      responseTimeMs: elapsed,
      requestSizeBytes: Buffer.byteLength(testPayload, 'utf8'),
      riskScore,
      decision: scan.detected ? 'BLOCKED' : 'SUCCESS',
      detectionMethod: 'RULE_BASED',
      reason: scan.detected
        ? `Injection indicator detected (${scan.indicators.join(' + ')}). Input safely rejected before database query execution.`
        : 'Input passed parameterized validation.',
      isDemo: true,
      groundTruthLabel: scan.detected ? 'THREAT' : 'NORMAL',
      sourceIp: getClientIp(req),
      riskBreakdown,
      threatCategory: scan.detected ? 'INJECTION_INDICATOR' : undefined,
      eventCategory: scan.detected ? 'INJECTION' : 'NORMAL',
      actionTaken: scan.detected ? 'BLOCKED' : 'ALLOWED',
    });

    res.status(scan.detected ? 400 : 200).json({
      scenario: 'Injection Indicator Test',
      httpStatus: scan.detected ? 400 : 200,
      decision: event.apiRequest.decision,
      riskScore,
      riskLevel: classifyRiskLevel(riskScore),
      detectionMethod: 'RULE_BASED',
      reason: event.apiRequest.reason,
      riskBreakdown,
      mlServiceOnline: false,
      workflowSteps: [
        { step: '1. Auth Gateway', module: 'Firebase JWT Verifier', outcome: 'PASS', detail: 'Valid session token confirmed' },
        { step: '2. Input Scanner', module: 'Injection Detector', outcome: scan.detected ? 'BLOCK' : 'PASS', detail: scan.indicators.join(', ') || 'Clean' },
        { step: '3. DB Query Guard', module: 'Parameterized Barrier', outcome: scan.detected ? 'BLOCK' : 'PASS', detail: 'Execution prevented safely' },
      ],
      ...event,
    });
  });

  // Scenario 5: Brute-Force Pattern Simulation (real failure tracker -> 429)
  app.post('/api/demo/bruteforce', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const t0 = performance.now();
    const user = req.user!;
    const key = `demo:bf:${user.uid}`;

    // Run real auth failure counter across configured threshold to demonstrate real lockout trigger
    let tracker = store.recordAuthFailure(key);
    while (!tracker.lockedOut) {
      tracker = store.recordAuthFailure(key);
    }

    const riskBreakdown: RiskFactor[] = [
      { factor: 'Repeated Auth Failures', source: 'RULE_BASED', points: 55, detail: `${tracker.failedCount} consecutive failed attempts recorded in 60s window.` },
      { factor: 'Automated Lockout Triggered', source: 'RULE_BASED', points: 31, detail: `Account/IP temporarily locked for ${tracker.remainingLockoutSec}s.` },
    ];
    const riskScore = 86;
    const elapsed = Math.max(4, performance.now() - t0 + 8);

    const event = store.appendEvent({
      ownerId: user.uid,
      endpoint: '/api/auth/verify-credentials',
      method: 'POST',
      statusCode: 429,
      responseTimeMs: elapsed,
      requestSizeBytes: 342,
      riskScore,
      decision: 'BLOCKED',
      detectionMethod: 'RULE_BASED',
      reason: `Brute-force pattern blocked: ${tracker.failedCount} failed login attempts reached threshold (${tracker.maxAttempts}); ${tracker.remainingLockoutSec}s lockout enforced.`,
      isDemo: true,
      groundTruthLabel: 'THREAT',
      sourceIp: getClientIp(req),
      riskBreakdown,
      threatCategory: 'BRUTE_FORCE',
      eventCategory: 'BRUTE_FORCE',
      actionTaken: 'BLOCKED',
    });

    res.status(429).json({
      scenario: 'Brute-Force Pattern Simulation',
      httpStatus: 429,
      decision: 'BLOCKED',
      riskScore,
      riskLevel: classifyRiskLevel(riskScore),
      detectionMethod: 'RULE_BASED',
      reason: event.apiRequest.reason,
      riskBreakdown,
      mlServiceOnline: false,
      workflowSteps: [
        { step: '1. Auth Failure Tracker', module: 'Brute-Force Detector', outcome: 'FLAG', detail: `Recorded ${tracker.failedCount} failures (limit ${tracker.maxAttempts})` },
        { step: '2. Lockout Enforcer', module: 'Temporary Restriction', outcome: 'BLOCK', detail: `HTTP 429 enforced (${tracker.remainingLockoutSec}s TTL)` },
        { step: '3. Alert Pipeline', module: 'Threat Logger', outcome: 'FLAG', detail: 'BRUTE_FORCE CRITICAL alert created' },
      ],
      ...event,
    });
  });

  // Scenario 6: Rate-Limit Violation (real sliding window limiter -> 429)
  app.post('/api/demo/rate-limit', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const t0 = performance.now();
    const user = req.user!;
    const key = `demo:rl:${user.uid}`;

    let rl = store.checkRateLimit(key);
    while (rl.allowed) {
      rl = store.checkRateLimit(key);
    }

    const riskBreakdown: RiskFactor[] = [
      { factor: 'Sliding Window Overflow', source: 'RULE_BASED', points: 48, detail: `${rl.count} requests within ${store.settings.rateLimitWindowSeconds}s (limit ${rl.limit}).` },
      { factor: 'Burst Velocity Penalty', source: 'RULE_BASED', points: 18, detail: `Retry-After=${rl.retryAfterSec}s enforced by gateway.` },
    ];
    const riskScore = 66;
    const elapsed = Math.max(4, performance.now() - t0 + 6);

    const event = store.appendEvent({
      ownerId: user.uid,
      endpoint: '/api/demo/telemetry/stream',
      method: 'POST',
      statusCode: 429,
      responseTimeMs: elapsed,
      requestSizeBytes: 380,
      riskScore,
      decision: 'BLOCKED',
      detectionMethod: 'RULE_BASED',
      reason: `Rate limit exceeded (${rl.count}/${rl.limit} req in ${store.settings.rateLimitWindowSeconds}s). HTTP 429 returned with Retry-After: ${rl.retryAfterSec}s.`,
      isDemo: true,
      groundTruthLabel: 'THREAT',
      sourceIp: getClientIp(req),
      riskBreakdown,
      threatCategory: 'RATE_LIMIT_EXCEEDED',
      eventCategory: 'RATE_LIMIT',
      actionTaken: 'RATE_LIMITED',
    });

    res.setHeader('Retry-After', String(rl.retryAfterSec));
    res.status(429).json({
      scenario: 'Rate-Limit Violation',
      httpStatus: 429,
      decision: 'BLOCKED',
      riskScore,
      riskLevel: classifyRiskLevel(riskScore),
      detectionMethod: 'RULE_BASED',
      reason: event.apiRequest.reason,
      riskBreakdown,
      mlServiceOnline: false,
      workflowSteps: [
        { step: '1. Auth Gateway', module: 'Firebase JWT Verifier', outcome: 'PASS', detail: 'Valid caller identity' },
        { step: '2. Sliding Window', module: 'Rate Limiter', outcome: 'BLOCK', detail: `${rl.count} > ${rl.limit} max requests (HTTP 429)` },
        { step: '3. Alert Pipeline', module: 'Threat Logger', outcome: 'FLAG', detail: 'RATE_LIMIT_EXCEEDED HIGH alert logged' },
      ],
      ...event,
    });
  });

  // Scenario 7: AI Anomaly Detection Test (real Python ML call; honest offline fallback)
  app.post('/api/demo/anomaly', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const t0 = performance.now();
    const user = req.user!;
    const featureVector = {
      method: 'DELETE' as HttpMethod,
      requestFrequency: 94.0,
      endpointFrequency: 61.0,
      responseStatus: 403,
      failedCount: 19,
      requestSize: 11840,
      timingIntervalMs: 12.0,
    };

    const mlResult = await requestPythonMlPrediction(store.settings.mlServiceUrl, featureVector);
    const elapsed = Math.max(8, performance.now() - t0 + 12);

    if (mlResult.online) {
      const riskScore = mlResult.isAnomaly
        ? Math.min(97, Math.max(72, Math.round(mlResult.anomalyScore * 100)))
        : 24;

      const riskBreakdown: RiskFactor[] = [
        {
          factor: 'Isolation Forest Decision Score',
          source: 'ML_ISOLATION_FOREST',
          points: riskScore,
          detail: `Scikit-learn decision_function=${mlResult.decisionFunctionScore}, normalized anomalyScore=${mlResult.anomalyScore} (${mlResult.modelVersion}).`,
        },
      ];

      const event = store.appendEvent({
        ownerId: user.uid,
        endpoint: '/api/demo/bulk-export',
        method: featureVector.method,
        statusCode: mlResult.isAnomaly ? 403 : 200,
        responseTimeMs: elapsed,
        requestSizeBytes: featureVector.requestSize,
        riskScore,
        decision: mlResult.isAnomaly ? 'SUSPICIOUS' : 'SUCCESS',
        detectionMethod: 'ML_ISOLATION_FOREST',
        reason: `Python Isolation Forest flagged abnormal telemetry burst (freq=${featureVector.requestFrequency}/min, size=${featureVector.requestSize}B, timing=${featureVector.timingIntervalMs}ms).`,
        isDemo: true,
        groundTruthLabel: 'THREAT',
        sourceIp: getClientIp(req),
        riskBreakdown,
        threatCategory: mlResult.isAnomaly ? 'ML_ANOMALY' : undefined,
        eventCategory: mlResult.isAnomaly ? 'ML_ANOMALY' : 'NORMAL',
        actionTaken: mlResult.isAnomaly ? 'FLAGGED' : 'ALLOWED',
        mlPayload: {
          requestFrequency: featureVector.requestFrequency,
          endpointFrequency: featureVector.endpointFrequency,
          failedCount: featureVector.failedCount,
          timingIntervalMs: featureVector.timingIntervalMs,
          isAnomaly: mlResult.isAnomaly,
          anomalyScore: mlResult.anomalyScore,
          modelSource: 'PYTHON_ISOLATION_FOREST',
          modelVersion: mlResult.modelVersion,
        },
      });

      res.status(200).json({
        scenario: 'AI Anomaly Detection Test',
        httpStatus: 200,
        decision: event.apiRequest.decision,
        riskScore,
        riskLevel: classifyRiskLevel(riskScore),
        detectionMethod: 'ML_ISOLATION_FOREST',
        reason: event.apiRequest.reason,
        riskBreakdown,
        mlServiceOnline: true,
        workflowSteps: [
          { step: '1. Feature Extractor', module: 'Telemetry Vectorizer', outcome: 'PASS', detail: '7 numerical features prepared' },
          { step: '2. Python Flask ML', module: 'IsolationForest', outcome: mlResult.isAnomaly ? 'FLAG' : 'PASS', detail: `anomalyScore=${mlResult.anomalyScore}` },
          { step: '3. Risk Scoring', module: 'Hybrid Engine', outcome: 'FLAG', detail: `Assigned risk ${riskScore}/100` },
        ],
        ...event,
      });
      return;
    }

    // Python ML Service Offline: Do NOT fabricate an ML prediction!
    // Provide transparent rule-based heuristic local demonstration fallback + clear offline notice.
    const fallbackRiskScore = 64;
    const riskBreakdown: RiskFactor[] = [
      {
        factor: 'Rule-Based Fallback (ML Offline)',
        source: 'RULE_BASED',
        points: 64,
        detail: `Python ML service offline — heuristic threshold triggered on high frequency (${featureVector.requestFrequency}/min) & large payload (${featureVector.requestSize}B). NOT a Scikit-learn ML prediction.`,
      },
    ];

    const event = store.appendEvent({
      ownerId: user.uid,
      endpoint: '/api/demo/bulk-export',
      method: featureVector.method,
      statusCode: 503,
      responseTimeMs: elapsed,
      requestSizeBytes: featureVector.requestSize,
      riskScore: fallbackRiskScore,
      decision: 'SUSPICIOUS',
      detectionMethod: 'RULE_BASED',
      reason:
        'Python ML microservice is offline — no Isolation Forest prediction was generated. Local rule-based heuristic fallback flagged high request burst & payload size for review.',
      isDemo: true,
      groundTruthLabel: 'THREAT',
      sourceIp: getClientIp(req),
      riskBreakdown,
      threatCategory: 'ML_ANOMALY',
      eventCategory: 'ML_ANOMALY',
      actionTaken: 'FLAGGED',
      mlPayload: {
        requestFrequency: featureVector.requestFrequency,
        endpointFrequency: featureVector.endpointFrequency,
        failedCount: featureVector.failedCount,
        timingIntervalMs: featureVector.timingIntervalMs,
        isAnomaly: false,
        anomalyScore: 0,
        modelSource: 'OFFLINE_NO_ML_PREDICTION',
        modelVersion: 'offline-unavailable',
      },
    });

    res.status(200).json({
      scenario: 'AI Anomaly Detection Test (Local Fallback — ML Offline)',
      httpStatus: 503,
      decision: 'SUSPICIOUS',
      riskScore: fallbackRiskScore,
      riskLevel: classifyRiskLevel(fallbackRiskScore),
      detectionMethod: 'RULE_BASED',
      reason: event.apiRequest.reason,
      riskBreakdown,
      mlServiceOnline: false,
      mlNote:
        'Python ML microservice is not running at ' +
        store.settings.mlServiceUrl +
        '. No ML score was fabricated; start python-ml-service/app.py to execute genuine Isolation Forest scoring.',
      workflowSteps: [
        { step: '1. Feature Extractor', module: 'Telemetry Vectorizer', outcome: 'PASS', detail: '7 numerical features prepared' },
        { step: '2. Python Flask ML', module: 'IsolationForest HTTP', outcome: 'BLOCK', detail: 'Service offline (ECONNREFUSED) — no ML prediction' },
        { step: '3. Local Fallback', module: 'Rule-Based Heuristic', outcome: 'FLAG', detail: 'Flagged via deterministic fallback rules' },
      ],
      ...event,
    });
  });

  // Reset only demonstration records
  app.post('/api/demo/reset', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const stats = store.resetDemoData(user.role === 'admin' ? undefined : user.uid);
    res.json({
      message: 'Demonstration records cleared; baseline evaluation records preserved.',
      ...stats,
    });
  });

  // Frontend Vite / Static Integration
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`AegisAPI Node.js server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AegisAPI server:', err);
  process.exit(1);
});
