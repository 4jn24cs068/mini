import React from 'react';
import {
  Activity,
  AlertCircle,
  Cpu,
  Database,
  Lock,
  Shield,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const LoginPage: React.FC = () => {
  const { signInWithGoogle, authError, clearAuthError, loading } = useAuth();
  const [submitting, setSubmitting] = React.useState(false);

  const handleLogin = async () => {
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-[#F8FAFC] flex flex-col justify-between">
      {/* Subtle top header */}
      <header className="w-full border-b border-slate-200 dark:border-slate-800/80 bg-white/80 dark:bg-[#111827]/80 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#6366F1] flex items-center justify-center text-white">
              <Shield className="w-4 h-4" />
            </div>
            <span className="text-base font-bold tracking-tight whitespace-nowrap">
              AegisAPI
            </span>
          </div>
          <span className="text-xs text-slate-500 dark:text-[#94A3B8] hidden sm:inline">
            VTU B.E. Computer Science &amp; Engineering Mini-Project
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left Architectural Briefing */}
          <div className="lg:col-span-7 flex flex-col justify-center space-y-6 pr-0 lg:pr-6">
            <div className="space-y-3">
              <p className="text-xs font-medium tracking-wider text-[#6366F1] uppercase">
                Security Operations &amp; Anomaly Telemetry
              </p>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC] leading-tight [text-wrap:balance]">
                AI-Powered API Security &amp; Intelligent Threat Detection Platform
              </h1>
              <p className="text-sm sm:text-base text-slate-600 dark:text-[#94A3B8] leading-relaxed max-w-xl">
                Full-stack security gateway combining server-side access controls, BOLA ownership
                validation, injection screening, sliding-window rate limiting, and Scikit-learn
                Isolation Forest anomaly detection.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Lock className="w-4 h-4 text-[#6366F1]" />
                  <span>Zero-Trust API Guardrails</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-[#94A3B8] leading-relaxed">
                  Server-verified Firebase JWT tokens, strict RBAC, BOLA object ownership checks,
                  and SQL/NoSQL injection indicator blocking.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Cpu className="w-4 h-4 text-[#22C55E]" />
                  <span>Python Isolation Forest ML</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-[#94A3B8] leading-relaxed">
                  Dedicated Python 3.11 Flask microservice scoring 7 behavioral telemetry features
                  with transparent fallback when offline.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Activity className="w-4 h-4 text-[#F59E0B]" />
                  <span>Explainable Risk Engine</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-[#94A3B8] leading-relaxed">
                  0–100 weighted scoring across LOW, MEDIUM, HIGH, and CRITICAL tiers with explicit
                  rule-based vs. ML attribution.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Database className="w-4 h-4 text-[#6366F1]" />
                  <span>Cloud Firestore Persistence</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-[#94A3B8] leading-relaxed">
                  Hardened Firestore security rules isolating user records, immutable security logs,
                  and administrative thresholds.
                </p>
              </div>
            </div>
          </div>

          {/* Right Authentication Card */}
          <div className="lg:col-span-5 flex items-center">
            <div className="w-full bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 space-y-6 shadow-xl shadow-slate-900/5 dark:shadow-black/30">
              <div className="space-y-2">
                <div className="w-11 h-11 rounded-xl bg-[#6366F1]/10 border border-[#6366F1]/25 flex items-center justify-center text-[#6366F1]">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-[#F8FAFC]">
                  Sign in to SOC Console
                </h2>
                <p className="text-sm text-slate-600 dark:text-[#94A3B8]">
                  Authenticate with your Google account via Firebase Authentication to access live
                  telemetry and the Interactive Demonstration Center.
                </p>
              </div>

              {authError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-lg bg-red-500/10 border border-red-500/25 flex items-start gap-2.5 text-xs text-red-600 dark:text-red-400"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="flex-1 space-y-1">
                    <p className="font-medium">Authentication Notice</p>
                    <p>{authError}</p>
                  </div>
                  <button
                    type="button"
                    onClick={clearAuthError}
                    className="text-xs underline shrink-0"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              <button
                type="button"
                disabled={loading || submitting}
                onClick={handleLogin}
                className="w-full flex items-center justify-center gap-3 px-4 py-3 rounded-xl bg-[#6366F1] hover:bg-indigo-500 disabled:opacity-60 text-white font-medium text-sm transition-colors cursor-pointer"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                  />
                </svg>
                {submitting ? 'Authenticating with Firebase...' : 'Continue with Google'}
              </button>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs text-slate-500 dark:text-[#94A3B8]">
                <p className="font-medium text-slate-700 dark:text-slate-300">
                  Role-Based Access Control (RBAC)
                </p>
                <p>
                  Verified administrator accounts unlock policy threshold configuration, ML model
                  retraining, and system-wide audit visibility. Standard user accounts operate in
                  scoped analyst mode.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800/80 py-4 px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-[#94A3B8]">
          <span>AegisAPI Security Platform</span>
          <span>Firebase Auth · Cloud Firestore · Node.js Express · Python Scikit-learn</span>
        </div>
      </footer>
    </div>
  );
};
