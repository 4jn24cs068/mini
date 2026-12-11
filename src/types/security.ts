export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type SecurityDecision = 'SUCCESS' | 'BLOCKED' | 'SUSPICIOUS' | 'FAILED';

export type DetectionMethod = 'RULE_BASED' | 'ML_ISOLATION_FOREST' | 'HYBRID' | 'NONE';

export type ThreatCategory =
  | 'UNAUTHORIZED_ACCESS'
  | 'BOLA_VIOLATION'
  | 'INJECTION_INDICATOR'
  | 'BRUTE_FORCE'
  | 'RATE_LIMIT_EXCEEDED'
  | 'ML_ANOMALY';

export type ThreatStatus = 'OPEN' | 'REVIEWED' | 'RESOLVED';

export type SecurityEventCategory =
  | 'AUTH'
  | 'AUTHORIZATION'
  | 'BOLA'
  | 'INJECTION'
  | 'BRUTE_FORCE'
  | 'RATE_LIMIT'
  | 'ML_ANOMALY'
  | 'NORMAL';

export type ActionTaken = 'ALLOWED' | 'FLAGGED' | 'BLOCKED' | 'RATE_LIMITED';

export type GroundTruthLabel = 'NORMAL' | 'THREAT' | 'UNLABELLED';

export type UserRole = 'admin' | 'user';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  photoURL?: string;
  lastLoginAt: string;
  createdAt: string;
}

export interface RiskFactor {
  factor: string;
  source: 'RULE_BASED' | 'ML_ISOLATION_FOREST';
  points: number;
  detail: string;
}

export interface ApiRequestRecord {
  requestId: string;
  ownerId: string;
  endpoint: string;
  method: HttpMethod;
  statusCode: number;
  responseTimeMs: number;
  requestSizeBytes: number;
  riskScore: number;
  riskLevel: RiskLevel;
  decision: SecurityDecision;
  detectionMethod: DetectionMethod;
  reason: string;
  isDemo: boolean;
  groundTruthLabel: GroundTruthLabel;
  sourceIp: string;
  createdAt: string;
  riskBreakdown?: RiskFactor[];
}

export interface ThreatAlert {
  alertId: string;
  requestId: string;
  ownerId: string;
  category: ThreatCategory;
  endpoint: string;
  method: HttpMethod;
  riskScore: number;
  riskLevel: RiskLevel;
  detectionMethod: Exclude<DetectionMethod, 'NONE'>;
  status: ThreatStatus;
  reason: string;
  isDemo: boolean;
  reviewedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SecurityLog {
  logId: string;
  requestId: string;
  ownerId: string;
  endpoint: string;
  eventCategory: SecurityEventCategory;
  detectionReason: string;
  riskScore: number;
  actionTaken: ActionTaken;
  isDemo: boolean;
  createdAt: string;
}

export interface DemoItem {
  itemId: string;
  ownerId: string;
  title: string;
  department: string;
  classification: 'INTERNAL' | 'CONFIDENTIAL' | 'RESTRICTED';
  accountBalance: number;
  createdAt: string;
}

export interface MlPredictionRecord {
  predictionId: string;
  requestId: string;
  ownerId: string;
  endpoint: string;
  method: HttpMethod;
  requestFrequency: number;
  endpointFrequency: number;
  responseStatus: number;
  failedCount: number;
  requestSize: number;
  timingIntervalMs: number;
  isAnomaly: boolean;
  anomalyScore: number;
  modelSource: 'PYTHON_ISOLATION_FOREST' | 'OFFLINE_NO_ML_PREDICTION';
  modelVersion: string;
  isDemo: boolean;
  createdAt: string;
}

export interface ApplicationSettings {
  settingId: 'global';
  rateLimitMaxRequests: number;
  rateLimitWindowSeconds: number;
  bruteForceMaxAttempts: number;
  bruteForceLockoutSeconds: number;
  anomalyContamination: number;
  mlServiceUrl: string;
  strictBolaEnforcement: boolean;
  injectionBlockingEnabled: boolean;
  updatedBy: string;
  updatedAt: string;
}

export interface DashboardSummary {
  totalRequests: number;
  successfulRequests: number;
  blockedRequests: number;
  detectedThreats: number;
  activeAlerts: number;
  averageRiskScore: number;
}

export interface DashboardChartsData {
  trafficOverTime: Array<{
    bucket: string;
    total: number;
    normal: number;
    suspicious: number;
  }>;
  threatsByCategory: Array<{
    category: string;
    count: number;
  }>;
  normalVsSuspicious: Array<{
    name: string;
    value: number;
  }>;
  riskLevelDistribution: Array<{
    level: RiskLevel;
    count: number;
  }>;
  statusCodeDistribution: Array<{
    status: string;
    count: number;
  }>;
}

export interface AnalyticsMetrics {
  totalAnalyzed: number;
  totalThreatsIdentified: number;
  labelledSampleCount: number;
  truePositives: number;
  falsePositives: number;
  falseNegatives: number;
  trueNegatives: number;
  precision: number;
  recall: number;
  f1Score: number;
  falsePositiveRate: number;
  avgDetectionLatencyMs: number;
  threatDistribution: Array<{ category: string; count: number; avgRiskScore: number }>;
  latencyByMethod: Array<{ method: string; avgLatencyMs: number; count: number }>;
}

export interface MlServiceStatus {
  online: boolean;
  url: string;
  algorithm: string;
  modelLoaded: boolean;
  modelVersion?: string;
  datasetOrigin?: string;
  sampleCount?: number;
  syntheticEvaluation?: {
    precision: number;
    recall: number;
    f1Score: number;
    truePositives: number;
    falsePositives: number;
    falseNegatives: number;
    trueNegatives: number;
  };
  message: string;
}

export interface DemoExecutionResult {
  scenario: string;
  httpStatus: number;
  decision: SecurityDecision;
  riskScore: number;
  riskLevel: RiskLevel;
  detectionMethod: DetectionMethod;
  reason: string;
  riskBreakdown: RiskFactor[];
  mlServiceOnline: boolean;
  mlNote?: string;
  workflowSteps: Array<{
    step: string;
    module: string;
    outcome: 'PASS' | 'FLAG' | 'BLOCK' | 'SKIPPED';
    detail: string;
  }>;
  apiRequest: ApiRequestRecord;
  threatAlert?: ThreatAlert;
  securityLog: SecurityLog;
  mlPrediction?: MlPredictionRecord;
}
