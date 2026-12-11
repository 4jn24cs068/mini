import React, { useEffect, useState } from 'react';
import { Lock, Save } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSecurityData } from '../context/SecurityDataContext';
import { useToast } from '../context/ToastContext';

export const SettingsPage: React.FC = () => {
  const { isAdmin } = useAuth();
  const { settings, saveSettings } = useSecurityData();
  const { addToast } = useToast();

  const [rateLimitMaxRequests, setRateLimitMaxRequests] = useState(25);
  const [rateLimitWindowSeconds, setRateLimitWindowSeconds] = useState(60);
  const [bruteForceMaxAttempts, setBruteForceMaxAttempts] = useState(5);
  const [bruteForceLockoutSeconds, setBruteForceLockoutSeconds] = useState(120);
  const [anomalyContamination, setAnomalyContamination] = useState(0.09);
  const [mlServiceUrl, setMlServiceUrl] = useState('http://127.0.0.1:5001');
  const [strictBolaEnforcement, setStrictBolaEnforcement] = useState(true);
  const [injectionBlockingEnabled, setInjectionBlockingEnabled] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!settings) return;
    setRateLimitMaxRequests(settings.rateLimitMaxRequests);
    setRateLimitWindowSeconds(settings.rateLimitWindowSeconds);
    setBruteForceMaxAttempts(settings.bruteForceMaxAttempts);
    setBruteForceLockoutSeconds(settings.bruteForceLockoutSeconds);
    setAnomalyContamination(settings.anomalyContamination);
    setMlServiceUrl(settings.mlServiceUrl);
    setStrictBolaEnforcement(settings.strictBolaEnforcement);
    setInjectionBlockingEnabled(settings.injectionBlockingEnabled);
  }, [settings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setSaving(true);
    try {
      await saveSettings({
        rateLimitMaxRequests,
        rateLimitWindowSeconds,
        bruteForceMaxAttempts,
        bruteForceLockoutSeconds,
        anomalyContamination,
        mlServiceUrl,
        strictBolaEnforcement,
        injectionBlockingEnabled,
      });
      addToast('Settings Saved', 'Security thresholds updated and persisted to Firestore.', 'success');
    } catch (err) {
      addToast(
        'Save Failed',
        err instanceof Error ? err.message : 'Unable to save security settings.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight">Security Gateway Settings</h2>
        <p className="text-sm text-slate-600 dark:text-[#94A3B8]">
          Configure rate-limiting quotas, brute-force lockouts, BOLA/injection enforcement, and the
          Python ML microservice URL.
        </p>
      </div>

      {!isAdmin && (
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-3 text-xs text-amber-700 dark:text-[#F59E0B]">
          <Lock className="w-4 h-4 shrink-0 mt-0.5" />
          <p>
            Read-only access: Only verified Administrator accounts can modify global gateway
            thresholds and Firestore security policies.
          </p>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="p-6 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 space-y-6"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <label className="space-y-1.5">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              Rate Limit Max Requests
            </span>
            <input
              type="number"
              min={1}
              max={10000}
              disabled={!isAdmin}
              value={rateLimitMaxRequests}
              onChange={(e) => setRateLimitMaxRequests(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg font-mono tabular-nums bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 disabled:opacity-60"
            />
          </label>

          <label className="space-y-1.5">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              Rate Limit Window (Seconds)
            </span>
            <input
              type="number"
              min={5}
              max={3600}
              disabled={!isAdmin}
              value={rateLimitWindowSeconds}
              onChange={(e) => setRateLimitWindowSeconds(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg font-mono tabular-nums bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 disabled:opacity-60"
            />
          </label>

          <label className="space-y-1.5">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              Brute-Force Max Failed Attempts
            </span>
            <input
              type="number"
              min={2}
              max={50}
              disabled={!isAdmin}
              value={bruteForceMaxAttempts}
              onChange={(e) => setBruteForceMaxAttempts(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg font-mono tabular-nums bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 disabled:opacity-60"
            />
          </label>

          <label className="space-y-1.5">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              Brute-Force Lockout (Seconds)
            </span>
            <input
              type="number"
              min={10}
              max={3600}
              disabled={!isAdmin}
              value={bruteForceLockoutSeconds}
              onChange={(e) => setBruteForceLockoutSeconds(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg font-mono tabular-nums bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 disabled:opacity-60"
            />
          </label>

          <label className="space-y-1.5">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              Isolation Forest Contamination (0.01–0.50)
            </span>
            <input
              type="number"
              step="0.01"
              min={0.01}
              max={0.5}
              disabled={!isAdmin}
              value={anomalyContamination}
              onChange={(e) => setAnomalyContamination(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg font-mono tabular-nums bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 disabled:opacity-60"
            />
          </label>

          <label className="space-y-1.5">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              Python ML Microservice URL
            </span>
            <input
              type="url"
              disabled={!isAdmin}
              value={mlServiceUrl}
              onChange={(e) => setMlServiceUrl(e.target.value)}
              className="w-full px-3 py-2 rounded-lg font-mono bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 disabled:opacity-60"
            />
          </label>
        </div>

        <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <p className="text-sm font-medium">Strict BOLA Ownership Enforcement</p>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                Verify resource ownerId equals authenticated caller UID on protected routes.
              </p>
            </div>
            <input
              type="checkbox"
              disabled={!isAdmin}
              checked={strictBolaEnforcement}
              onChange={(e) => setStrictBolaEnforcement(e.target.checked)}
              className="w-4 h-4 accent-[#6366F1]"
            />
          </label>

          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <p className="text-sm font-medium">SQL / NoSQL Injection Indicator Blocking</p>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                Inspect incoming API query and JSON parameters before query execution.
              </p>
            </div>
            <input
              type="checkbox"
              disabled={!isAdmin}
              checked={injectionBlockingEnabled}
              onChange={(e) => setInjectionBlockingEnabled(e.target.checked)}
              className="w-4 h-4 accent-[#6366F1]"
            />
          </label>
        </div>

        {isAdmin && (
          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-[#6366F1] hover:bg-indigo-500 disabled:opacity-50 text-white cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : 'Save Security Policies'}
            </button>
          </div>
        )}
      </form>
    </div>
  );
};
