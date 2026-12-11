import React from 'react';
import { AlertOctagon, AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import type { RiskLevel, SecurityDecision, ThreatStatus } from '../types/security';

export const DecisionBadge: React.FC<{ decision: SecurityDecision }> = ({ decision }) => {
  switch (decision) {
    case 'SUCCESS':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-medium bg-emerald-500/10 text-emerald-600 dark:text-[#22C55E] border border-emerald-500/20 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5" />
          SUCCESS
        </span>
      );
    case 'BLOCKED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-medium bg-red-500/10 text-red-600 dark:text-[#EF4444] border border-red-500/20 whitespace-nowrap">
          <AlertOctagon className="w-3.5 h-3.5" />
          BLOCKED
        </span>
      );
    case 'SUSPICIOUS':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-medium bg-amber-500/10 text-amber-600 dark:text-[#F59E0B] border border-amber-500/20 whitespace-nowrap">
          <AlertTriangle className="w-3.5 h-3.5" />
          SUSPICIOUS
        </span>
      );
    case 'FAILED':
    default:
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-medium bg-slate-500/10 text-slate-600 dark:text-slate-300 border border-slate-500/20 whitespace-nowrap">
          <Info className="w-3.5 h-3.5" />
          FAILED
        </span>
      );
  }
};

export const RiskBadge: React.FC<{ level: RiskLevel; score?: number }> = ({ level, score }) => {
  const styles: Record<RiskLevel, string> = {
    LOW: 'bg-emerald-500/10 text-emerald-600 dark:text-[#22C55E] border-emerald-500/20',
    MEDIUM: 'bg-amber-500/10 text-amber-600 dark:text-[#F59E0B] border-amber-500/20',
    HIGH: 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20',
    CRITICAL: 'bg-red-500/10 text-red-600 dark:text-[#EF4444] border-red-500/20',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-medium border whitespace-nowrap tabular-nums ${styles[level]}`}
    >
      <ShieldAlert className="w-3.5 h-3.5" />
      {score !== undefined ? `${score} · ${level}` : level}
    </span>
  );
};

export const AlertStatusBadge: React.FC<{ status: ThreatStatus }> = ({ status }) => {
  if (status === 'RESOLVED') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-medium bg-emerald-500/10 text-emerald-600 dark:text-[#22C55E] border border-emerald-500/20 whitespace-nowrap">
        RESOLVED
      </span>
    );
  }
  if (status === 'REVIEWED') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-medium bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 whitespace-nowrap">
        REVIEWED
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-medium bg-red-500/10 text-red-600 dark:text-[#EF4444] border border-red-500/20 whitespace-nowrap">
      OPEN
    </span>
  );
};
