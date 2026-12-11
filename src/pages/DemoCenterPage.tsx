import React, { useState } from 'react';
import {
  Activity,
  AlertOctagon,
  ArrowRight,
  CheckCircle2,
  Cpu,
  Database,
  Gauge,
  KeyRound,
  Lock,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSecurityData } from '../context/SecurityDataContext';
import { useToast } from '../context/ToastContext';
import type { DemoExecutionResult } from '../types/security';
import { DecisionBadge, RiskBadge } from '../components/StatusBadge';

export const DemoCenterPage: React.FC = () => {
  const { firebaseUser } = useAuth();
  const { apiFetch, persistDemoResult, resetDemoRecords, mlStatus } = useSecurityData();
  const { addToast, confirmDialog } = useToast();

  const [runningKey, setRunningKey] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<DemoExecutionResult | null>(null);
  const [sqliPayload, setSqliPayload] = useState(
    `' OR '1'='1' UNION SELECT username, password_hash FROM users; --`
  );

  const runScenario = async (
    key: string,
    endpoint: string,
    body?: Record<string, unknown>
  ) => {
    setRunningKey(key);
    try {
      const payload = {
        ...(body || {}),
        actorUid: firebaseUser?.uid || 'unauthenticated_demo',
      };
      const res = await apiFetch<DemoExecutionResult>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      setLastResult(res.data);
      await persistDemoResult(res.data);

      const toastVariant =
        res.data.decision === 'SUCCESS'
          ? 'success'
          : res.data.decision === 'SUSPICIOUS'
          ? 'warning'
          : 'error';
      addToast(
        `${res.data.scenario} · HTTP ${res.data.httpStatus}`,
        `Decision: ${res.data.decision} · Risk ${res.data.riskScore}/100 (${res.data.riskLevel})`,
        toastVariant
      );
    } catch (err) {
      addToast(
        'Simulation Error',
        err instanceof Error ? err.message : 'Failed to execute security demonstration.',
        'error'
      );
    } finally {
      setRunningKey(null);
    }
  };

  const handleResetDemo = async () => {
    const confirmed = await confirmDialog({
      title: 'Reset Demonstration Data',
      message:
        'This removes only interactive demonstration records from the server and Cloud Firestore while preserving baseline evaluation data.',
      confirmLabel: 'Reset Demo Data',
      destructive: true,
    });
    if (!confirmed) return;

    setRunningKey('reset');
    try {
      await resetDemoRecords();
      setLastResult(null);
      addToast('Demo Data Reset', 'All demonstration events have been cleared.', 'success');
    } catch (err) {
      addToast(
        'Reset Failed',
        err instanceof Error ? err.message : 'Could not clear demonstration records.',
        'error'
      );
    } finally {
      setRunningKey(null);
    }
  };

  const scenarios = [
    {
      key: 'normal',
      title: '1. Normal API Request',
      subtitle: 'Valid Firebase token, owner-verified read, clean query payload.',
      endpoint: '/api/demo/normal',
      icon: CheckCircle2,
      tone: 'text-[#22C55E]',
    },
    {
      key: 'unauthorized',
      title: '2. Unauthorized Access Test',
      subtitle: 'Requests restricted admin endpoint without valid Bearer token (HTTP 401).',
      endpoint: '/api/demo/unauthorized',
      body: { forceInvalidToken: true },
      icon: Lock,
      tone: 'text-[#EF4444]',
    },
    {
      key: 'bola',
      title: '3. BOLA Ownership Violation',
      subtitle: 'Attempts cross-user read on itm_vault_99 owned by another account (HTTP 403).',
      endpoint: '/api/demo/bola',
      icon: ShieldAlert,
      tone: 'text-[#EF4444]',
    },
    {
      key: 'injection',
      title: '4. Injection Indicator Test',
      subtitle: 'Sends SQL/NoSQL injection payload to test parameterized barrier (HTTP 400).',
      endpoint: '/api/demo/injection',
      body: { payload: sqliPayload },
      icon: Terminal,
      tone: 'text-[#EF4444]',
    },
    {
      key: 'bruteforce',
      title: '5. Brute-Force Pattern Simulation',
      subtitle: 'Simulates repeated auth failures exceeding threshold to trigger lockout (HTTP 429).',
      endpoint: '/api/demo/bruteforce',
      icon: KeyRound,
      tone: 'text-[#F59E0B]',
    },
    {
      key: 'rate-limit',
      title: '6. Rate-Limit Violation',
      subtitle: 'Saturates sliding window quota to enforce HTTP 429 with Retry-After.',
      endpoint: '/api/demo/rate-limit',
      icon: Gauge,
      tone: 'text-[#F59E0B]',
    },
    {
      key: 'anomaly',
      title: '7. AI Anomaly Detection Test',
      subtitle: 'Queries Python Isolation Forest microservice with high-burst 7-feature vector.',
      endpoint: '/api/demo/anomaly',
      icon: Cpu,
      tone: 'text-[#6366F1]',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight">
            Interactive Security Demonstration Center
          </h2>
          <p className="text-sm text-slate-600 dark:text-[#94A3B8]">
            Execute isolated live API requests against the Express security gateway and inspect
            real-time decisions persisted to Cloud Firestore.
          </p>
        </div>

        <button
          type="button"
          disabled={runningKey !== null}
          onClick={() => void handleResetDemo()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-red-500/10 text-red-600 dark:text-[#EF4444] border border-red-500/25 hover:bg-red-500/20 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-4 h-4" />
          Reset Demo Data
        </button>
      </div>

      {/* Visual Request Processing Workflow */}
      <div className="p-5 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h3 className="text-sm font-semibold">Gateway Request Processing Workflow</h3>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
              Sequential server-side inspection stages executed on every API request
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 dark:text-[#94A3B8]">
            Python ML: {mlStatus?.online ? 'ONLINE (IsolationForest)' : 'OFFLINE (Rule Fallback)'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { name: '1. Auth JWT', desc: 'Firebase Verify', icon: Lock },
            { name: '2. BOLA Guard', desc: 'Owner Validation', icon: ShieldCheck },
            { name: '3. Input Scan', desc: 'SQLi / NoSQLi', icon: Terminal },
            { name: '4. Rate & Brute', desc: 'Window Quota', icon: Gauge },
            { name: '5. ML & Risk', desc: '0–100 Scoring', icon: Cpu },
            { name: '6. Firestore', desc: 'Audit Persist', icon: Database },
          ].map((stage, idx) => {
            const Icon = stage.icon;
            const stepMatch = lastResult?.workflowSteps[idx];
            const badgeColor =
              stepMatch?.outcome === 'PASS'
                ? 'border-emerald-500/40 bg-emerald-500/5'
                : stepMatch?.outcome === 'BLOCK'
                ? 'border-red-500/40 bg-red-500/5'
                : stepMatch?.outcome === 'FLAG'
                ? 'border-amber-500/40 bg-amber-500/5'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1120]';

            return (
              <div
                key={stage.name}
                className={`p-3 rounded-lg border space-y-1 transition-colors ${badgeColor}`}
              >
                <div className="flex items-center justify-between">
                  <Icon className="w-4 h-4 text-[#6366F1]" />
                  {stepMatch && (
                    <span className="text-[10px] font-mono font-semibold uppercase">
                      {stepMatch.outcome}
                    </span>
                  )}
                </div>
                <p className="text-xs font-semibold">{stage.name}</p>
                <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] truncate">
                  {stepMatch ? stepMatch.detail : stage.desc}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Split: 7 Scenario Triggers + Live Server Response Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Scenario Trigger Controls */}
        <div className="lg:col-span-6 space-y-3">
          <div className="p-4 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 space-y-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
              Editable Test Input for Scenario 4 (Injection Indicator Test)
            </label>
            <input
              type="text"
              value={sqliPayload}
              onChange={(e) => setSqliPayload(e.target.value)}
              className="w-full px-3 py-2 rounded-lg text-xs font-mono bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-[#F8FAFC]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3">
            {scenarios.map((sc) => {
              const Icon = sc.icon;
              const isRunning = runningKey === sc.key;
              return (
                <button
                  key={sc.key}
                  type="button"
                  disabled={runningKey !== null}
                  onClick={() => void runScenario(sc.key, sc.endpoint, sc.body)}
                  className="w-full text-left p-4 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 hover:border-[#6366F1]/60 disabled:opacity-60 transition-colors flex items-center justify-between gap-4 cursor-pointer"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="p-2 rounded-lg bg-slate-100 dark:bg-[#0B1120] shrink-0">
                      <Icon className={`w-4 h-4 ${sc.tone}`} />
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                        {sc.title}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-[#94A3B8]">{sc.subtitle}</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#6366F1] text-white shrink-0 whitespace-nowrap">
                    {isRunning ? 'Running...' : 'Execute'}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Server Response Inspector */}
        <div className="lg:col-span-6 p-6 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 space-y-5 sticky top-20">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#6366F1]" />
              <h3 className="text-sm font-semibold">Live Server Execution Result</h3>
            </div>
            {lastResult && (
              <span className="font-mono text-xs px-2.5 py-1 rounded-md bg-slate-100 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 tabular-nums">
                HTTP {lastResult.httpStatus}
              </span>
            )}
          </div>

          {!lastResult ? (
            <div className="py-12 text-center space-y-2">
              <AlertOctagon className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Select any scenario to run a live server check
              </p>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8] max-w-sm mx-auto">
                Each button sends an actual HTTP request to the Node.js Express security gateway,
                calculates the risk score, updates Cloud Firestore, and refreshes dashboard metrics.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-base font-bold">{lastResult.scenario}</p>
                <div className="flex items-center gap-2">
                  <RiskBadge level={lastResult.riskLevel} score={lastResult.riskScore} />
                  <DecisionBadge decision={lastResult.decision} />
                </div>
              </div>

              {lastResult.mlNote && (
                <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/25 text-xs text-amber-700 dark:text-[#F59E0B]">
                  {lastResult.mlNote}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
                  <p className="text-slate-500 dark:text-[#94A3B8]">Detection Engine</p>
                  <p className="font-mono font-semibold mt-0.5">
                    {lastResult.detectionMethod.replace(/_/g, ' ')}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
                  <p className="text-slate-500 dark:text-[#94A3B8]">Recorded Request ID</p>
                  <p className="font-mono font-semibold mt-0.5">{lastResult.apiRequest.requestId}</p>
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-medium text-slate-500 dark:text-[#94A3B8]">
                  Server Detection Explanation
                </p>
                <p className="text-sm leading-relaxed p-3.5 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
                  {lastResult.reason}
                </p>
              </div>

              {/* Risk Score Breakdown */}
              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-500 dark:text-[#94A3B8]">
                  Risk Score Attribution (0–100)
                </p>
                <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
                  {lastResult.riskBreakdown.map((factor) => (
                    <div
                      key={factor.factor}
                      className="p-3 bg-slate-50/70 dark:bg-[#0B1120] flex items-start justify-between gap-3 text-xs"
                    >
                      <div className="space-y-0.5">
                        <p className="font-semibold">
                          {factor.factor}{' '}
                          <span className="font-normal text-slate-500 dark:text-[#94A3B8]">
                            ({factor.source === 'ML_ISOLATION_FOREST' ? 'ML' : 'Rule'})
                          </span>
                        </p>
                        <p className="text-slate-600 dark:text-[#94A3B8]">{factor.detail}</p>
                      </div>
                      <span className="font-mono font-semibold tabular-nums shrink-0">
                        +{factor.points}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Step-by-step Trace */}
              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-500 dark:text-[#94A3B8]">
                  Pipeline Trace
                </p>
                <div className="space-y-1.5">
                  {lastResult.workflowSteps.map((ws) => (
                    <div
                      key={ws.step}
                      className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800"
                    >
                      <span className="font-medium">
                        {ws.step} · <span className="text-slate-500 dark:text-[#94A3B8]">{ws.module}</span>
                      </span>
                      <span
                        className={`font-mono font-semibold ${
                          ws.outcome === 'PASS'
                            ? 'text-[#22C55E]'
                            : ws.outcome === 'BLOCK'
                            ? 'text-[#EF4444]'
                            : ws.outcome === 'FLAG'
                            ? 'text-[#F59E0B]'
                            : 'text-slate-400'
                        }`}
                      >
                        {ws.outcome}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
