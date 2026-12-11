import crypto from 'node:crypto';
import type {
  ActionTaken,
  ApiRequestRecord,
  ApplicationSettings,
  DemoItem,
  DetectionMethod,
  GroundTruthLabel,
  HttpMethod,
  MlPredictionRecord,
  MlServiceStatus,
  RiskFactor,
  RiskLevel,
  SecurityDecision,
  SecurityEventCategory,
  SecurityLog,
  ThreatAlert,
  ThreatCategory,
  ThreatStatus,
} from './types.ts';

function generateShortId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

export function classifyRiskLevel(score: number): RiskLevel {
  if (score >= 80) return 'CRITICAL';
  if (score >= 60) return 'HIGH';
  if (score >= 30) return 'MEDIUM';
  return 'LOW';
}

// SQL & NoSQL injection indicator signatures (server-side defensive inspection)
const SQL_INJECTION_PATTERNS: Array<{ name: string; regex: RegExp; weight: number }> = [
  {
    name: 'SQL Boolean Tautology',
    regex: /(?:'|")\s*or\s+(?:'?\d+'?\s*=\s*'?\d+'?|true)/i,
    weight: 45,
  },
  {
    name: 'SQL UNION SELECT Clause',
    regex: /\bunion\s+(?:all\s+)?select\b/i,
    weight: 55,
  },
  {
    name: 'SQL Stacked Query / DDL',
    regex: /;\s*(?:drop|delete|truncate|alter|insert|update|exec)\b/i,
    weight: 60,
  },
  {
    name: 'SQL Comment Termination',
    regex: /(?:--|\/\*|\*\/|#)\s*$/m,
    weight: 30,
  },
  {
    name: 'Time-Based Blind SQLi',
    regex: /\b(?:waitfor\s+delay|sleep\s*\(|benchmark\s*\()\b/i,
    weight: 50,
  },
  {
    name: 'NoSQL Operator Injection',
    regex: /"\$(?:gt|gte|lt|lte|ne|where|regex|expr)"\s*:/i,
    weight: 50,
  },
];

export interface InjectionScanResult {
  detected: boolean;
  indicators: string[];
  scoreContribution: number;
}

export function scanForInjectionIndicators(input: unknown): InjectionScanResult {
  const serialized = typeof input === 'string' ? input : JSON.stringify(input ?? {});
  const indicators: string[] = [];
  let weightSum = 0;

  for (const pattern of SQL_INJECTION_PATTERNS) {
    if (pattern.regex.test(serialized)) {
      indicators.push(pattern.name);
      weightSum += pattern.weight;
    }
  }

  return {
    detected: indicators.length > 0,
    indicators,
    scoreContribution: indicators.length > 0 ? Math.min(92, Math.max(76, weightSum)) : 0,
  };
}

export interface RateLimitEntry {
  timestamps: number[];
}

export interface BruteForceEntry {
  attempts: number[];
  lockedUntilMs: number;
}

export class SecurityPlatformStore {
  public settings: ApplicationSettings;
  public apiRequests: ApiRequestRecord[] = [];
  public threatAlerts: ThreatAlert[] = [];
  public securityLogs: SecurityLog[] = [];
  public mlPredictions: MlPredictionRecord[] = [];
  public demoItems: DemoItem[] = [];

  private rateLimitMap = new Map<string, RateLimitEntry>();
  private bruteForceMap = new Map<string, BruteForceEntry>();
  private endpointCounter = new Map<string, number>();

  constructor(defaultMlUrl: string) {
    const nowIso = new Date().toISOString();
    this.settings = {
      settingId: 'global',
      rateLimitMaxRequests: 25,
      rateLimitWindowSeconds: 60,
      bruteForceMaxAttempts: 5,
      bruteForceLockoutSeconds: 120,
      anomalyContamination: 0.09,
      mlServiceUrl: defaultMlUrl,
      strictBolaEnforcement: true,
      injectionBlockingEnabled: true,
      updatedBy: 'system',
      updatedAt: nowIso,
    };

    this.seedBaselineEvaluationRecords();
  }

  private seedBaselineEvaluationRecords(): void {
    const now = Date.now();
    const baselineSamples: Array<{
      minutesAgo: number;
      endpoint: string;
      method: HttpMethod;
      statusCode: number;
      responseTimeMs: number;
      requestSizeBytes: number;
      riskScore: number;
      decision: SecurityDecision;
      detectionMethod: DetectionMethod;
      reason: string;
      groundTruthLabel: GroundTruthLabel;
      category?: ThreatCategory;
      eventCategory: SecurityEventCategory;
      actionTaken: ActionTaken;
    }> = [
      {
        minutesAgo: 185,
        endpoint: '/api/items/itm_alpha',
        method: 'GET',
        statusCode: 200,
        responseTimeMs: 18,
        requestSizeBytes: 312,
        riskScore: 6,
        decision: 'SUCCESS',
        detectionMethod: 'RULE_BASED',
        reason: 'Valid Firebase token verified; object ownership confirmed.',
        groundTruthLabel: 'NORMAL',
        eventCategory: 'NORMAL',
        actionTaken: 'ALLOWED',
      },
      {
        minutesAgo: 162,
        endpoint: '/api/dashboard/summary',
        method: 'GET',
        statusCode: 200,
        responseTimeMs: 24,
        requestSizeBytes: 240,
        riskScore: 4,
        decision: 'SUCCESS',
        detectionMethod: 'RULE_BASED',
        reason: 'Authenticated telemetry query within normal baseline rate.',
        groundTruthLabel: 'NORMAL',
        eventCategory: 'NORMAL',
        actionTaken: 'ALLOWED',
      },
      {
        minutesAgo: 148,
        endpoint: '/api/items/itm_vault_99',
        method: 'GET',
        statusCode: 403,
        responseTimeMs: 14,
        requestSizeBytes: 290,
        riskScore: 78,
        decision: 'BLOCKED',
        detectionMethod: 'RULE_BASED',
        reason: 'BOLA violation: caller UID does not match resource ownerId.',
        groundTruthLabel: 'THREAT',
        category: 'BOLA_VIOLATION',
        eventCategory: 'BOLA',
        actionTaken: 'BLOCKED',
      },
      {
        minutesAgo: 132,
        endpoint: '/api/search/records',
        method: 'POST',
        statusCode: 400,
        responseTimeMs: 11,
        requestSizeBytes: 540,
        riskScore: 91,
        decision: 'BLOCKED',
        detectionMethod: 'RULE_BASED',
        reason: 'SQL injection indicator detected: SQL UNION SELECT Clause + Boolean Tautology.',
        groundTruthLabel: 'THREAT',
        category: 'INJECTION_INDICATOR',
        eventCategory: 'INJECTION',
        actionTaken: 'BLOCKED',
      },
      {
        minutesAgo: 115,
        endpoint: '/api/requests',
        method: 'GET',
        statusCode: 200,
        responseTimeMs: 21,
        requestSizeBytes: 280,
        riskScore: 8,
        decision: 'SUCCESS',
        detectionMethod: 'RULE_BASED',
        reason: 'Authorized paginated read within rate threshold.',
        groundTruthLabel: 'NORMAL',
        eventCategory: 'NORMAL',
        actionTaken: 'ALLOWED',
      },
      {
        minutesAgo: 98,
        endpoint: '/api/auth/session',
        method: 'POST',
        statusCode: 429,
        responseTimeMs: 9,
        requestSizeBytes: 410,
        riskScore: 84,
        decision: 'BLOCKED',
        detectionMethod: 'RULE_BASED',
        reason: 'Brute-force threshold exceeded: 6 failed authentication attempts in 60s window.',
        groundTruthLabel: 'THREAT',
        category: 'BRUTE_FORCE',
        eventCategory: 'BRUTE_FORCE',
        actionTaken: 'BLOCKED',
      },
      {
        minutesAgo: 84,
        endpoint: '/api/analytics',
        method: 'GET',
        statusCode: 200,
        responseTimeMs: 32,
        requestSizeBytes: 265,
        riskScore: 34,
        decision: 'SUSPICIOUS',
        detectionMethod: 'RULE_BASED',
        reason: 'Elevated burst cadence flagged during automated health poll (false positive evaluation sample).',
        groundTruthLabel: 'NORMAL',
        eventCategory: 'RATE_LIMIT',
        actionTaken: 'FLAGGED',
      },
      {
        minutesAgo: 69,
        endpoint: '/api/admin/audit-export',
        method: 'GET',
        statusCode: 401,
        responseTimeMs: 8,
        requestSizeBytes: 220,
        riskScore: 72,
        decision: 'BLOCKED',
        detectionMethod: 'RULE_BASED',
        reason: 'Missing or invalid Bearer authentication token on protected endpoint.',
        groundTruthLabel: 'THREAT',
        category: 'UNAUTHORIZED_ACCESS',
        eventCategory: 'AUTH',
        actionTaken: 'BLOCKED',
      },
      {
        minutesAgo: 52,
        endpoint: '/api/items/itm_alpha',
        method: 'PUT',
        statusCode: 200,
        responseTimeMs: 29,
        requestSizeBytes: 615,
        riskScore: 9,
        decision: 'SUCCESS',
        detectionMethod: 'RULE_BASED',
        reason: 'Owner-verified resource update passed input sanitization.',
        groundTruthLabel: 'NORMAL',
        eventCategory: 'NORMAL',
        actionTaken: 'ALLOWED',
      },
      {
        minutesAgo: 38,
        endpoint: '/api/telemetry/ingest',
        method: 'POST',
        statusCode: 429,
        responseTimeMs: 10,
        requestSizeBytes: 480,
        riskScore: 68,
        decision: 'BLOCKED',
        detectionMethod: 'RULE_BASED',
        reason: 'Rate limit exceeded: caller surpassed sliding window quota.',
        groundTruthLabel: 'THREAT',
        category: 'RATE_LIMIT_EXCEEDED',
        eventCategory: 'RATE_LIMIT',
        actionTaken: 'RATE_LIMITED',
      },
      {
        minutesAgo: 24,
        endpoint: '/api/security/logs',
        method: 'GET',
        statusCode: 200,
        responseTimeMs: 19,
        requestSizeBytes: 250,
        riskScore: 5,
        decision: 'SUCCESS',
        detectionMethod: 'RULE_BASED',
        reason: 'Authenticated audit log inspection completed.',
        groundTruthLabel: 'NORMAL',
        eventCategory: 'NORMAL',
        actionTaken: 'ALLOWED',
      },
      {
        minutesAgo: 12,
        endpoint: '/api/records/bulk-sync',
        method: 'POST',
        statusCode: 200,
        responseTimeMs: 42,
        requestSizeBytes: 1420,
        riskScore: 14,
        decision: 'SUCCESS',
        detectionMethod: 'RULE_BASED',
        reason: 'Normal authenticated payload within expected size and timing profile.',
        groundTruthLabel: 'NORMAL',
        eventCategory: 'NORMAL',
        actionTaken: 'ALLOWED',
      },
    ];

    baselineSamples.forEach((sample, index) => {
      const ts = new Date(now - sample.minutesAgo * 60_000).toISOString();
      const requestId = `req_base_${String(index + 1).padStart(2, '0')}`;
      const riskLevel = classifyRiskLevel(sample.riskScore);

      this.apiRequests.push({
        requestId,
        ownerId: 'system_eval',
        endpoint: sample.endpoint,
        method: sample.method,
        statusCode: sample.statusCode,
        responseTimeMs: sample.responseTimeMs,
        requestSizeBytes: sample.requestSizeBytes,
        riskScore: sample.riskScore,
        riskLevel,
        decision: sample.decision,
        detectionMethod: sample.detectionMethod,
        reason: sample.reason,
        isDemo: false,
        groundTruthLabel: sample.groundTruthLabel,
        sourceIp: `10.24.0.${10 + index}`,
        createdAt: ts,
      });

      this.securityLogs.push({
        logId: `log_base_${String(index + 1).padStart(2, '0')}`,
        requestId,
        ownerId: 'system_eval',
        endpoint: sample.endpoint,
        eventCategory: sample.eventCategory,
        detectionReason: sample.reason,
        riskScore: sample.riskScore,
        actionTaken: sample.actionTaken,
        isDemo: false,
        createdAt: ts,
      });

      if (sample.category) {
        const alertStatus: ThreatStatus = index < 4 ? 'RESOLVED' : index === 5 ? 'REVIEWED' : 'OPEN';
        this.threatAlerts.push({
          alertId: `alt_base_${String(index + 1).padStart(2, '0')}`,
          requestId,
          ownerId: 'system_eval',
          category: sample.category,
          endpoint: sample.endpoint,
          method: sample.method,
          riskScore: sample.riskScore,
          riskLevel,
          detectionMethod: 'RULE_BASED',
          status: alertStatus,
          reason: sample.reason,
          isDemo: false,
          reviewedBy: alertStatus !== 'OPEN' ? 'security-eval' : undefined,
          createdAt: ts,
          updatedAt: ts,
        });
      }
    });

    this.demoItems.push(
      {
        itemId: 'itm_alpha',
        ownerId: 'demo_owner_primary',
        title: 'VTU Examination Result Ledger',
        department: 'Computer Science & Engineering',
        classification: 'CONFIDENTIAL',
        accountBalance: 45200,
        createdAt: new Date(now - 200 * 60_000).toISOString(),
      },
      {
        itemId: 'itm_vault_99',
        ownerId: 'victim_account_bob_002',
        title: 'Restricted Treasury Payroll Vault',
        department: 'Finance Operations',
        classification: 'RESTRICTED',
        accountBalance: 984500,
        createdAt: new Date(now - 200 * 60_000).toISOString(),
      }
    );
  }

  public recordEndpointHit(endpoint: string): { globalFreq: number; endpointFreq: number } {
    const count = (this.endpointCounter.get(endpoint) ?? 0) + 1;
    this.endpointCounter.set(endpoint, count);
    const total = Array.from(this.endpointCounter.values()).reduce((a, b) => a + b, 0);
    return { globalFreq: total, endpointFreq: count };
  }

  public checkRateLimit(key: string): { allowed: boolean; count: number; limit: number; retryAfterSec: number } {
    const now = Date.now();
    const windowMs = this.settings.rateLimitWindowSeconds * 1000;
    const entry = this.rateLimitMap.get(key) ?? { timestamps: [] };
    entry.timestamps = entry.timestamps.filter((t) => now - t < windowMs);
    entry.timestamps.push(now);
    this.rateLimitMap.set(key, entry);

    const limit = this.settings.rateLimitMaxRequests;
    const allowed = entry.timestamps.length <= limit;
    const oldest = entry.timestamps[0] ?? now;
    const retryAfterSec = allowed ? 0 : Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));

    return {
      allowed,
      count: entry.timestamps.length,
      limit,
      retryAfterSec,
    };
  }

  public recordAuthFailure(key: string): {
    lockedOut: boolean;
    failedCount: number;
    maxAttempts: number;
    remainingLockoutSec: number;
  } {
    const now = Date.now();
    const windowMs = 60_000;
    const entry = this.bruteForceMap.get(key) ?? { attempts: [], lockedUntilMs: 0 };

    if (entry.lockedUntilMs > now) {
      return {
        lockedOut: true,
        failedCount: entry.attempts.length,
        maxAttempts: this.settings.bruteForceMaxAttempts,
        remainingLockoutSec: Math.ceil((entry.lockedUntilMs - now) / 1000),
      };
    }

    entry.attempts = entry.attempts.filter((t) => now - t < windowMs);
    entry.attempts.push(now);

    let lockedOut = false;
    if (entry.attempts.length >= this.settings.bruteForceMaxAttempts) {
      entry.lockedUntilMs = now + this.settings.bruteForceLockoutSeconds * 1000;
      lockedOut = true;
    }

    this.bruteForceMap.set(key, entry);

    return {
      lockedOut,
      failedCount: entry.attempts.length,
      maxAttempts: this.settings.bruteForceMaxAttempts,
      remainingLockoutSec: lockedOut ? this.settings.bruteForceLockoutSeconds : 0,
    };
  }

  public clearRateAndBruteCounters(prefixKey?: string): void {
    if (!prefixKey) {
      this.rateLimitMap.clear();
      this.bruteForceMap.clear();
      return;
    }
    for (const k of this.rateLimitMap.keys()) {
      if (k.startsWith(prefixKey)) this.rateLimitMap.delete(k);
    }
    for (const k of this.bruteForceMap.keys()) {
      if (k.startsWith(prefixKey)) this.bruteForceMap.delete(k);
    }
  }

  public appendEvent(params: {
    ownerId: string;
    endpoint: string;
    method: HttpMethod;
    statusCode: number;
    responseTimeMs: number;
    requestSizeBytes: number;
    riskScore: number;
    decision: SecurityDecision;
    detectionMethod: DetectionMethod;
    reason: string;
    isDemo: boolean;
    groundTruthLabel: GroundTruthLabel;
    sourceIp: string;
    riskBreakdown?: RiskFactor[];
    threatCategory?: ThreatCategory;
    eventCategory: SecurityEventCategory;
    actionTaken: ActionTaken;
    mlPayload?: {
      requestFrequency: number;
      endpointFrequency: number;
      failedCount: number;
      timingIntervalMs: number;
      isAnomaly: boolean;
      anomalyScore: number;
      modelSource: 'PYTHON_ISOLATION_FOREST' | 'OFFLINE_NO_ML_PREDICTION';
      modelVersion: string;
    };
  }): {
    apiRequest: ApiRequestRecord;
    threatAlert?: ThreatAlert;
    securityLog: SecurityLog;
    mlPrediction?: MlPredictionRecord;
  } {
    const nowIso = new Date().toISOString();
    const requestId = generateShortId('req');
    const riskLevel = classifyRiskLevel(params.riskScore);

    const apiRequest: ApiRequestRecord = {
      requestId,
      ownerId: params.ownerId,
      endpoint: params.endpoint,
      method: params.method,
      statusCode: params.statusCode,
      responseTimeMs: Math.round(params.responseTimeMs),
      requestSizeBytes: params.requestSizeBytes,
      riskScore: Math.round(params.riskScore),
      riskLevel,
      decision: params.decision,
      detectionMethod: params.detectionMethod,
      reason: params.reason,
      isDemo: params.isDemo,
      groundTruthLabel: params.groundTruthLabel,
      sourceIp: params.sourceIp,
      createdAt: nowIso,
      riskBreakdown: params.riskBreakdown,
    };
    this.apiRequests.unshift(apiRequest);

    const securityLog: SecurityLog = {
      logId: generateShortId('log'),
      requestId,
      ownerId: params.ownerId,
      endpoint: params.endpoint,
      eventCategory: params.eventCategory,
      detectionReason: params.reason,
      riskScore: Math.round(params.riskScore),
      actionTaken: params.actionTaken,
      isDemo: params.isDemo,
      createdAt: nowIso,
    };
    this.securityLogs.unshift(securityLog);

    let threatAlert: ThreatAlert | undefined;
    if (params.threatCategory) {
      threatAlert = {
        alertId: generateShortId('alt'),
        requestId,
        ownerId: params.ownerId,
        category: params.threatCategory,
        endpoint: params.endpoint,
        method: params.method,
        riskScore: Math.round(params.riskScore),
        riskLevel,
        detectionMethod:
          params.detectionMethod === 'NONE' ? 'RULE_BASED' : params.detectionMethod,
        status: 'OPEN',
        reason: params.reason,
        isDemo: params.isDemo,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      this.threatAlerts.unshift(threatAlert);
    }

    let mlPrediction: MlPredictionRecord | undefined;
    if (params.mlPayload) {
      mlPrediction = {
        predictionId: generateShortId('mlp'),
        requestId,
        ownerId: params.ownerId,
        endpoint: params.endpoint,
        method: params.method,
        requestFrequency: params.mlPayload.requestFrequency,
        endpointFrequency: params.mlPayload.endpointFrequency,
        responseStatus: params.statusCode,
        failedCount: params.mlPayload.failedCount,
        requestSize: params.requestSizeBytes,
        timingIntervalMs: params.mlPayload.timingIntervalMs,
        isAnomaly: params.mlPayload.isAnomaly,
        anomalyScore: params.mlPayload.anomalyScore,
        modelSource: params.mlPayload.modelSource,
        modelVersion: params.mlPayload.modelVersion,
        isDemo: params.isDemo,
        createdAt: nowIso,
      };
      this.mlPredictions.unshift(mlPrediction);
    }

    return { apiRequest, threatAlert, securityLog, mlPrediction };
  }

  public resetDemoData(ownerId?: string): { removedRequests: number; removedAlerts: number; removedLogs: number; removedMl: number } {
    const shouldKeep = (rec: { isDemo: boolean; ownerId: string }) => {
      if (!rec.isDemo) return true;
      if (ownerId && rec.ownerId !== ownerId && rec.ownerId !== 'unauthenticated_demo') return true;
      return false;
    };

    const prevReq = this.apiRequests.length;
    const prevAlt = this.threatAlerts.length;
    const prevLog = this.securityLogs.length;
    const prevMl = this.mlPredictions.length;

    this.apiRequests = this.apiRequests.filter(shouldKeep);
    this.threatAlerts = this.threatAlerts.filter(shouldKeep);
    this.securityLogs = this.securityLogs.filter(shouldKeep);
    this.mlPredictions = this.mlPredictions.filter(shouldKeep);
    this.clearRateAndBruteCounters('demo:');

    return {
      removedRequests: prevReq - this.apiRequests.length,
      removedAlerts: prevAlt - this.threatAlerts.length,
      removedLogs: prevLog - this.securityLogs.length,
      removedMl: prevMl - this.mlPredictions.length,
    };
  }

  public computeSummary(scopedRequests: ApiRequestRecord[], scopedAlerts: ThreatAlert[]) {
    const totalRequests = scopedRequests.length;
    const successfulRequests = scopedRequests.filter((r) => r.decision === 'SUCCESS').length;
    const blockedRequests = scopedRequests.filter((r) => r.decision === 'BLOCKED').length;
    const detectedThreats = scopedRequests.filter(
      (r) => r.decision === 'BLOCKED' || r.decision === 'SUSPICIOUS' || r.decision === 'FAILED'
    ).length;
    const activeAlerts = scopedAlerts.filter((a) => a.status !== 'RESOLVED').length;
    const averageRiskScore =
      totalRequests > 0
        ? Math.round((scopedRequests.reduce((acc, r) => acc + r.riskScore, 0) / totalRequests) * 10) / 10
        : 0;

    return {
      totalRequests,
      successfulRequests,
      blockedRequests,
      detectedThreats,
      activeAlerts,
      averageRiskScore,
    };
  }

  public computeCharts(scopedRequests: ApiRequestRecord[], scopedAlerts: ThreatAlert[]) {
    // 1. Traffic over time (grouped by 30-min intervals or ordered chronologically)
    const sorted = [...scopedRequests].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
    const bucketMap = new Map<string, { bucket: string; total: number; normal: number; suspicious: number }>();

    for (const req of sorted) {
      const dt = new Date(req.createdAt);
      const mins = Math.floor(dt.getMinutes() / 15) * 15;
      const label = `${String(dt.getHours()).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
      const existing = bucketMap.get(label) ?? { bucket: label, total: 0, normal: 0, suspicious: 0 };
      existing.total += 1;
      if (req.decision === 'SUCCESS') {
        existing.normal += 1;
      } else {
        existing.suspicious += 1;
      }
      bucketMap.set(label, existing);
    }

    // 2. Threats by category
    const categoryCounts = new Map<string, number>();
    for (const alert of scopedAlerts) {
      categoryCounts.set(alert.category, (categoryCounts.get(alert.category) ?? 0) + 1);
    }

    // 3. Normal vs Suspicious
    const normalCount = scopedRequests.filter((r) => r.decision === 'SUCCESS').length;
    const suspiciousCount = scopedRequests.length - normalCount;

    // 4. Risk level distribution
    const riskOrder: RiskLevel[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
    const riskLevelDistribution = riskOrder.map((level) => ({
      level,
      count: scopedRequests.filter((r) => r.riskLevel === level).length,
    }));

    // 5. Status code distribution
    const statusMap = new Map<string, number>();
    for (const req of scopedRequests) {
      const code = String(req.statusCode);
      statusMap.set(code, (statusMap.get(code) ?? 0) + 1);
    }

    return {
      trafficOverTime: Array.from(bucketMap.values()),
      threatsByCategory: Array.from(categoryCounts.entries()).map(([category, count]) => ({
        category,
        count,
      })),
      normalVsSuspicious: [
        { name: 'Normal', value: normalCount },
        { name: 'Suspicious / Blocked', value: suspiciousCount },
      ],
      riskLevelDistribution,
      statusCodeDistribution: Array.from(statusMap.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([status, count]) => ({ status, count })),
    };
  }

  public computeAnalytics(scopedRequests: ApiRequestRecord[], scopedAlerts: ThreatAlert[]) {
    const totalAnalyzed = scopedRequests.length;
    const totalThreatsIdentified = scopedRequests.filter((r) => r.decision !== 'SUCCESS').length;

    const labelled = scopedRequests.filter((r) => r.groundTruthLabel !== 'UNLABELLED');
    let tp = 0;
    let fp = 0;
    let fn = 0;
    let tn = 0;

    for (const r of labelled) {
      const predictedThreat = r.decision !== 'SUCCESS';
      const actualThreat = r.groundTruthLabel === 'THREAT';
      if (predictedThreat && actualThreat) tp += 1;
      else if (predictedThreat && !actualThreat) fp += 1;
      else if (!predictedThreat && actualThreat) fn += 1;
      else tn += 1;
    }

    const precision = tp + fp > 0 ? Number((tp / (tp + fp)).toFixed(4)) : 0;
    const recall = tp + fn > 0 ? Number((tp / (tp + fn)).toFixed(4)) : 0;
    const f1Score =
      precision + recall > 0 ? Number(((2 * precision * recall) / (precision + recall)).toFixed(4)) : 0;
    const falsePositiveRate = fp + tn > 0 ? Number((fp / (fp + tn)).toFixed(4)) : 0;

    const avgDetectionLatencyMs =
      totalAnalyzed > 0
        ? Number(
            (scopedRequests.reduce((acc, r) => acc + r.responseTimeMs, 0) / totalAnalyzed).toFixed(2)
          )
        : 0;

    const catMap = new Map<string, { count: number; totalRisk: number }>();
    for (const a of scopedAlerts) {
      const prev = catMap.get(a.category) ?? { count: 0, totalRisk: 0 };
      prev.count += 1;
      prev.totalRisk += a.riskScore;
      catMap.set(a.category, prev);
    }

    const methodMap = new Map<string, { count: number; totalLatency: number }>();
    for (const r of scopedRequests) {
      const prev = methodMap.get(r.method) ?? { count: 0, totalLatency: 0 };
      prev.count += 1;
      prev.totalLatency += r.responseTimeMs;
      methodMap.set(r.method, prev);
    }

    return {
      totalAnalyzed,
      totalThreatsIdentified,
      labelledSampleCount: labelled.length,
      truePositives: tp,
      falsePositives: fp,
      falseNegatives: fn,
      trueNegatives: tn,
      precision,
      recall,
      f1Score,
      falsePositiveRate,
      avgDetectionLatencyMs,
      threatDistribution: Array.from(catMap.entries()).map(([category, v]) => ({
        category,
        count: v.count,
        avgRiskScore: Math.round((v.totalRisk / v.count) * 10) / 10,
      })),
      latencyByMethod: Array.from(methodMap.entries()).map(([method, v]) => ({
        method,
        avgLatencyMs: Math.round((v.totalLatency / v.count) * 10) / 10,
        count: v.count,
      })),
    };
  }
}

export async function checkPythonMlHealth(mlServiceUrl: string): Promise<MlServiceStatus> {
  const cleanUrl = mlServiceUrl.replace(/\/$/, '');
  try {
    const timeoutMs = Number(process.env.ML_SERVICE_TIMEOUT_MS || 2500);
    const res = await fetch(`${cleanUrl}/health`, {
      method: 'GET',
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      return {
        online: false,
        url: cleanUrl,
        algorithm: 'IsolationForest (scikit-learn)',
        modelLoaded: false,
        message: `Python ML service responded with HTTP ${res.status}.`,
      };
    }
    const data = (await res.json()) as {
      status?: string;
      algorithm?: string;
      modelLoaded?: boolean;
      metadata?: {
        modelVersion?: string;
        datasetOrigin?: string;
        sampleCount?: number;
        syntheticEvaluation?: MlServiceStatus['syntheticEvaluation'];
      };
    };
    return {
      online: true,
      url: cleanUrl,
      algorithm: data.algorithm || 'IsolationForest (scikit-learn)',
      modelLoaded: Boolean(data.modelLoaded),
      modelVersion: data.metadata?.modelVersion,
      datasetOrigin: data.metadata?.datasetOrigin,
      sampleCount: data.metadata?.sampleCount,
      syntheticEvaluation: data.metadata?.syntheticEvaluation,
      message: 'Python ML microservice is online and serving Isolation Forest predictions.',
    };
  } catch {
    return {
      online: false,
      url: cleanUrl,
      algorithm: 'IsolationForest (scikit-learn)',
      modelLoaded: false,
      message:
        'Python ML microservice is currently offline. Start python-ml-service/app.py to enable live Scikit-learn Isolation Forest predictions; local rule-based fallback remains active without fabricating ML scores.',
    };
  }
}

export async function requestPythonMlPrediction(
  mlServiceUrl: string,
  features: {
    method: HttpMethod;
    requestFrequency: number;
    endpointFrequency: number;
    responseStatus: number;
    failedCount: number;
    requestSize: number;
    timingIntervalMs: number;
  }
): Promise<
  | {
      online: true;
      isAnomaly: boolean;
      anomalyScore: number;
      decisionFunctionScore: number;
      modelVersion: string;
      datasetOrigin: string;
    }
  | { online: false; reason: string }
> {
  const cleanUrl = mlServiceUrl.replace(/\/$/, '');
  try {
    const timeoutMs = Number(process.env.ML_SERVICE_TIMEOUT_MS || 2500);
    const res = await fetch(`${cleanUrl}/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(features),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      return { online: false, reason: `ML service returned HTTP ${res.status}` };
    }
    const data = (await res.json()) as {
      isAnomaly: boolean;
      anomalyScore: number;
      decisionFunctionScore: number;
      modelVersion: string;
      datasetOrigin: string;
    };
    return {
      online: true,
      isAnomaly: data.isAnomaly,
      anomalyScore: data.anomalyScore,
      decisionFunctionScore: data.decisionFunctionScore,
      modelVersion: data.modelVersion,
      datasetOrigin: data.datasetOrigin,
    };
  } catch {
    return {
      online: false,
      reason: 'Python ML microservice unreachable (connection refused or timeout).',
    };
  }
}
