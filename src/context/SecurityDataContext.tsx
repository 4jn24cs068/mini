import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import type {
  AnalyticsMetrics,
  ApiRequestRecord,
  ApplicationSettings,
  DashboardChartsData,
  DashboardSummary,
  DemoExecutionResult,
  MlPredictionRecord,
  MlServiceStatus,
  SecurityLog,
  ThreatAlert,
  ThreatStatus,
} from '../types/security';
import { useAuth } from './AuthContext';

interface SecurityDataContextValue {
  summary: DashboardSummary | null;
  charts: DashboardChartsData | null;
  recentActivity: ApiRequestRecord[];
  recentIncidents: ThreatAlert[];
  analytics: AnalyticsMetrics | null;
  mlStatus: MlServiceStatus | null;
  mlPredictions: MlPredictionRecord[];
  settings: ApplicationSettings | null;
  firestoreAlertCount: number;
  loading: boolean;
  lastRefreshedAt: string | null;
  refreshAll: () => Promise<void>;
  apiFetch: <T>(url: string, init?: RequestInit) => Promise<{ status: number; data: T }>;
  persistDemoResult: (result: DemoExecutionResult) => Promise<void>;
  resetDemoRecords: () => Promise<void>;
  updateAlertStatus: (alertId: string, nextStatus: ThreatStatus) => Promise<void>;
  saveSettings: (nextSettings: Partial<ApplicationSettings>) => Promise<void>;
}

const SecurityDataContext = createContext<SecurityDataContextValue | null>(null);

export const SecurityDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { firebaseUser, profile, isAdmin, getIdToken } = useAuth();

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [charts, setCharts] = useState<DashboardChartsData | null>(null);
  const [recentActivity, setRecentActivity] = useState<ApiRequestRecord[]>([]);
  const [recentIncidents, setRecentIncidents] = useState<ThreatAlert[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsMetrics | null>(null);
  const [mlStatus, setMlStatus] = useState<MlServiceStatus | null>(null);
  const [mlPredictions, setMlPredictions] = useState<MlPredictionRecord[]>([]);
  const [settings, setSettings] = useState<ApplicationSettings | null>(null);
  const [firestoreAlertCount, setFirestoreAlertCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string | null>(null);

  const apiFetch = useCallback(
    async <T,>(url: string, init?: RequestInit): Promise<{ status: number; data: T }> => {
      const token = await getIdToken();
      const headers = new Headers(init?.headers || {});
      if (token && !headers.has('Authorization') && !url.includes('/demo/unauthorized')) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      if (init?.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }

      const res = await fetch(url, { ...init, headers });
      const data = (await res.json()) as T;
      return { status: res.status, data };
    },
    [getIdToken]
  );

  const refreshAll = useCallback(async () => {
    if (!firebaseUser) return;
    setLoading(true);
    try {
      const [sumRes, chartRes, analyticsRes, mlRes, settingsRes] = await Promise.all([
        apiFetch<{
          summary: DashboardSummary;
          recentActivity: ApiRequestRecord[];
          recentIncidents: ThreatAlert[];
        }>('/api/dashboard/summary'),
        apiFetch<DashboardChartsData>('/api/dashboard/charts'),
        apiFetch<AnalyticsMetrics>('/api/analytics'),
        apiFetch<{ status: MlServiceStatus; predictions: MlPredictionRecord[] }>('/api/ml/status'),
        apiFetch<{ settings: ApplicationSettings }>('/api/settings'),
      ]);

      if (sumRes.status === 200) {
        setSummary(sumRes.data.summary);
        setRecentActivity(sumRes.data.recentActivity);
        setRecentIncidents(sumRes.data.recentIncidents);
      }
      if (chartRes.status === 200) {
        setCharts(chartRes.data);
      }
      if (analyticsRes.status === 200) {
        setAnalytics(analyticsRes.data);
      }
      if (mlRes.status === 200) {
        setMlStatus(mlRes.data.status);
        setMlPredictions(mlRes.data.predictions);
      }
      if (settingsRes.status === 200) {
        setSettings(settingsRes.data.settings);
      }
      setLastRefreshedAt(new Date().toISOString());
    } finally {
      setLoading(false);
    }
  }, [apiFetch, firebaseUser]);

  // Attach authenticated Firestore listeners for live alert tracking
  useEffect(() => {
    if (!firebaseUser || !profile) return;

    void refreshAll();

    const alertsRef = collection(db, 'threat_alerts');
    const alertsQuery = isAdmin
      ? query(alertsRef, orderBy('createdAt', 'desc'), limit(25))
      : query(alertsRef, where('ownerId', '==', firebaseUser.uid), orderBy('createdAt', 'desc'), limit(25));

    const unsubAlerts = onSnapshot(
      alertsQuery,
      (snap) => {
        const openCount = snap.docs.filter((d) => d.data().status !== 'RESOLVED').length;
        setFirestoreAlertCount(openCount);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'threat_alerts');
      }
    );

    return () => {
      unsubAlerts();
    };
  }, [firebaseUser, profile, isAdmin, refreshAll]);

  const persistDemoResult = useCallback(
    async (result: DemoExecutionResult) => {
      if (!firebaseUser) return;
      const uid = firebaseUser.uid;

      const req = result.apiRequest;
      const reqPath = `api_requests/${req.requestId}`;
      try {
        await setDoc(doc(db, 'api_requests', req.requestId), {
          requestId: req.requestId,
          ownerId: uid,
          endpoint: req.endpoint.slice(0, 256),
          method: req.method,
          statusCode: req.statusCode,
          responseTimeMs: req.responseTimeMs,
          requestSizeBytes: req.requestSizeBytes,
          riskScore: req.riskScore,
          riskLevel: req.riskLevel,
          decision: req.decision,
          detectionMethod: req.detectionMethod,
          reason: req.reason.slice(0, 500),
          isDemo: true,
          groundTruthLabel: req.groundTruthLabel,
          sourceIp: req.sourceIp.slice(0, 64),
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, reqPath);
      }

      const log = result.securityLog;
      const logPath = `security_logs/${log.logId}`;
      try {
        await setDoc(doc(db, 'security_logs', log.logId), {
          logId: log.logId,
          requestId: log.requestId,
          ownerId: uid,
          endpoint: log.endpoint.slice(0, 256),
          eventCategory: log.eventCategory,
          detectionReason: log.detectionReason.slice(0, 600),
          riskScore: log.riskScore,
          actionTaken: log.actionTaken,
          isDemo: true,
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, logPath);
      }

      if (result.threatAlert) {
        const alert = result.threatAlert;
        const alertPath = `threat_alerts/${alert.alertId}`;
        try {
          await setDoc(doc(db, 'threat_alerts', alert.alertId), {
            alertId: alert.alertId,
            requestId: alert.requestId,
            ownerId: uid,
            category: alert.category,
            endpoint: alert.endpoint.slice(0, 256),
            method: alert.method,
            riskScore: alert.riskScore,
            riskLevel: alert.riskLevel,
            detectionMethod: alert.detectionMethod,
            status: 'OPEN',
            reason: alert.reason.slice(0, 600),
            isDemo: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, alertPath);
        }
      }

      if (result.mlPrediction) {
        const mp = result.mlPrediction;
        const mpPath = `ml_predictions/${mp.predictionId}`;
        try {
          await setDoc(doc(db, 'ml_predictions', mp.predictionId), {
            predictionId: mp.predictionId,
            requestId: mp.requestId,
            ownerId: uid,
            endpoint: mp.endpoint.slice(0, 256),
            method: mp.method,
            requestFrequency: mp.requestFrequency,
            endpointFrequency: mp.endpointFrequency,
            responseStatus: mp.responseStatus,
            failedCount: mp.failedCount,
            requestSize: mp.requestSize,
            timingIntervalMs: mp.timingIntervalMs,
            isAnomaly: mp.isAnomaly,
            anomalyScore: mp.anomalyScore,
            modelSource: mp.modelSource,
            modelVersion: mp.modelVersion.slice(0, 64),
            isDemo: true,
            createdAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, mpPath);
        }
      }

      await refreshAll();
    },
    [firebaseUser, refreshAll]
  );

  const resetDemoRecords = useCallback(async () => {
    if (!firebaseUser) return;
    await apiFetch('/api/demo/reset', { method: 'POST' });

    const collectionsToClean = ['api_requests', 'threat_alerts', 'security_logs', 'ml_predictions'];
    for (const colName of collectionsToClean) {
      const q = isAdmin
        ? query(collection(db, colName), where('isDemo', '==', true))
        : query(collection(db, colName), where('ownerId', '==', firebaseUser.uid), where('isDemo', '==', true));

      try {
        const snap = await getDocs(q);
        await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, colName);
      }
    }

    await refreshAll();
  }, [apiFetch, firebaseUser, isAdmin, refreshAll]);

  const updateAlertStatus = useCallback(
    async (alertId: string, nextStatus: ThreatStatus) => {
      if (!firebaseUser) return;
      const res = await apiFetch<{ alert?: ThreatAlert; error?: string }>(`/api/threats/${alertId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.status !== 200) {
        throw new Error(res.data.error || 'Failed to update alert status');
      }

      // Sync to Firestore if this alert document exists in Firestore
      try {
        const ref = doc(db, 'threat_alerts', alertId);
        const snap = await getDocs(query(collection(db, 'threat_alerts'), where('alertId', '==', alertId), limit(1)));
        if (!snap.empty) {
          await updateDoc(ref, {
            status: nextStatus,
            reviewedBy: firebaseUser.email || firebaseUser.uid,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `threat_alerts/${alertId}`);
      }

      await refreshAll();
    },
    [apiFetch, firebaseUser, refreshAll]
  );

  const saveSettings = useCallback(
    async (nextSettings: Partial<ApplicationSettings>) => {
      if (!firebaseUser) return;
      const res = await apiFetch<{ settings?: ApplicationSettings; error?: string }>('/api/settings', {
        method: 'PUT',
        body: JSON.stringify(nextSettings),
      });
      if (res.status !== 200 || !res.data.settings) {
        throw new Error(res.data.error || 'Failed to save settings');
      }

      const saved = res.data.settings;
      setSettings(saved);

      try {
        await setDoc(doc(db, 'application_settings', 'global'), {
          settingId: 'global',
          rateLimitMaxRequests: saved.rateLimitMaxRequests,
          rateLimitWindowSeconds: saved.rateLimitWindowSeconds,
          bruteForceMaxAttempts: saved.bruteForceMaxAttempts,
          bruteForceLockoutSeconds: saved.bruteForceLockoutSeconds,
          anomalyContamination: saved.anomalyContamination,
          mlServiceUrl: saved.mlServiceUrl.slice(0, 256),
          strictBolaEnforcement: saved.strictBolaEnforcement,
          injectionBlockingEnabled: saved.injectionBlockingEnabled,
          updatedBy: firebaseUser.uid,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'application_settings/global');
      }
    },
    [apiFetch, firebaseUser]
  );

  return (
    <SecurityDataContext.Provider
      value={{
        summary,
        charts,
        recentActivity,
        recentIncidents,
        analytics,
        mlStatus,
        mlPredictions,
        settings,
        firestoreAlertCount,
        loading,
        lastRefreshedAt,
        refreshAll,
        apiFetch,
        persistDemoResult,
        resetDemoRecords,
        updateAlertStatus,
        saveSettings,
      }}
    >
      {children}
    </SecurityDataContext.Provider>
  );
};

export function useSecurityData(): SecurityDataContextValue {
  const ctx = useContext(SecurityDataContext);
  if (!ctx) throw new Error('useSecurityData must be used inside SecurityDataProvider');
  return ctx;
}
