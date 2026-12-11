import React from 'react';
import { Cpu, Database, Lock, Server, Shield } from 'lucide-react';

export const AboutProjectPage: React.FC = () => {
  return (
    <div className="max-w-4xl space-y-6">
      <div className="p-6 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 space-y-3">
        <p className="text-xs font-medium text-[#6366F1] uppercase tracking-wider">
          VTU Bachelor of Engineering · Computer Science &amp; Engineering Mini-Project
        </p>
        <h2 className="text-2xl font-bold tracking-tight">
          AI-Powered API Security &amp; Intelligent Threat Detection Platform
        </h2>
        <p className="text-sm text-slate-600 dark:text-[#94A3B8] leading-relaxed">
          Modern microservice ecosystems expose high-value REST APIs susceptible to Broken Object
          Level Authorization (BOLA), injection payloads, credential brute-forcing, abusive traffic
          bursts, and zero-day behavioral anomalies. This platform integrates deterministic
          gateway enforcement with unsupervised machine learning to protect, score, and audit API
          traffic in real time.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-5 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Shield className="w-4 h-4 text-[#6366F1]" />
            <span>Problem Statement &amp; Objectives</span>
          </div>
          <ul className="text-xs text-slate-600 dark:text-[#94A3B8] space-y-1.5 list-disc pl-4 leading-relaxed">
            <li>Enforce server-side Firebase JWT verification and role-based access control.</li>
            <li>Prevent BOLA (OWASP API1:2023) via strict resource ownership checks.</li>
            <li>Screen payloads for SQL/NoSQL injection indicators prior to persistence.</li>
            <li>Mitigate credential brute-force and volumetric abuse via sliding-window quotas.</li>
            <li>Integrate Scikit-learn Isolation Forest scoring via an isolated Python microservice.</li>
          </ul>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Server className="w-4 h-4 text-[#22C55E]" />
            <span>Four-Tier System Architecture</span>
          </div>
          <ul className="text-xs text-slate-600 dark:text-[#94A3B8] space-y-1.5 list-disc pl-4 leading-relaxed">
            <li>
              <strong>Presentation Tier:</strong> React 19, TypeScript, Tailwind CSS v4, Recharts.
            </li>
            <li>
              <strong>API Security Gateway:</strong> Node.js, Express.js, TypeScript REST APIs.
            </li>
            <li>
              <strong>Database &amp; Identity:</strong> Firebase Authentication + Cloud Firestore
              with hardened security rules.
            </li>
            <li>
              <strong>ML Microservice:</strong> Python 3.11, Flask, Scikit-learn Isolation Forest,
              Pandas, NumPy, Joblib.
            </li>
          </ul>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Cpu className="w-4 h-4 text-[#F59E0B]" />
            <span>Intelligent Risk Scoring (0–100)</span>
          </div>
          <p className="text-xs text-slate-600 dark:text-[#94A3B8] leading-relaxed">
            Every processed request receives an explainable risk score classified into LOW (0–29),
            MEDIUM (30–59), HIGH (60–79), or CRITICAL (80–100), explicitly attributing points
            between rule-based security modules and Python Isolation Forest anomaly outputs.
          </p>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Database className="w-4 h-4 text-[#6366F1]" />
            <span>Cloud Firestore Collections</span>
          </div>
          <p className="text-xs font-mono text-slate-600 dark:text-[#94A3B8] leading-relaxed">
            users · admins · api_requests · threat_alerts · security_logs · demo_items ·
            ml_predictions · application_settings
          </p>
        </div>
      </div>

      <div className="p-5 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 flex items-start gap-3">
        <Lock className="w-5 h-5 text-[#6366F1] shrink-0 mt-0.5" />
        <div className="text-xs text-slate-600 dark:text-[#94A3B8] space-y-1">
          <p className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
            Honest ML Service Telemetry Guarantee
          </p>
          <p className="leading-relaxed">
            Python ML packages execute exclusively inside the standalone Python 3.11 Flask service.
            When the Python microservice is offline, the platform explicitly surfaces an offline
            indicator and operates in deterministic rule-based demonstration mode without
            fabricating machine learning anomaly scores.
          </p>
        </div>
      </div>
    </div>
  );
};
