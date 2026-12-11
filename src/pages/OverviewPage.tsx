import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Ban,
  CheckCircle2,
  FlaskConical,
  Gauge,
  ShieldAlert,
} from 'lucide-react';
import { useSecurityData } from '../context/SecurityDataContext';
import type { NavPageId } from '../components/Layout';
import { AlertStatusBadge, DecisionBadge, RiskBadge } from '../components/StatusBadge';

interface OverviewPageProps {
  onNavigate: (page: NavPageId) => void;
}

const PIE_COLORS = ['#22C55E', '#EF4444'];
const RISK_BAR_COLORS: Record<string, string> = {
  LOW: '#22C55E',
  MEDIUM: '#F59E0B',
  HIGH: '#F97316',
  CRITICAL: '#EF4444',
};

export const OverviewPage: React.FC<OverviewPageProps> = ({ onNavigate }) => {
  const { summary, charts, recentActivity, recentIncidents, loading } = useSecurityData();

  if (loading && !summary) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-28 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-72 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800" />
          <div className="h-72 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800" />
        </div>
      </div>
    );
  }

  const stats = [
    {
      label: 'Total API Requests',
      value: summary?.totalRequests ?? 0,
      icon: Activity,
      tone: 'text-[#6366F1]',
    },
    {
      label: 'Successful Requests',
      value: summary?.successfulRequests ?? 0,
      icon: CheckCircle2,
      tone: 'text-[#22C55E]',
    },
    {
      label: 'Blocked Requests',
      value: summary?.blockedRequests ?? 0,
      icon: Ban,
      tone: 'text-[#EF4444]',
    },
    {
      label: 'Detected Threats',
      value: summary?.detectedThreats ?? 0,
      icon: ShieldAlert,
      tone: 'text-[#F59E0B]',
    },
    {
      label: 'Active Security Alerts',
      value: summary?.activeAlerts ?? 0,
      icon: AlertTriangle,
      tone: 'text-[#EF4444]',
    },
    {
      label: 'Average Risk Score',
      value: summary?.averageRiskScore ?? 0,
      suffix: '/100',
      icon: Gauge,
      tone: 'text-[#6366F1]',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Security Operations Overview</h2>
          <p className="text-sm text-slate-600 dark:text-[#94A3B8]">
            Live metrics computed dynamically from recorded API telemetry and threat detections.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('demo')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6366F1] hover:bg-indigo-500 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FlaskConical className="w-4 h-4" />
          Launch Demo Center
        </button>
      </div>

      {/* 6 Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {stats.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="p-4 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 dark:text-[#94A3B8]">
                  {item.label}
                </span>
                <Icon className={`w-4 h-4 shrink-0 ${item.tone}`} />
              </div>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-[#F8FAFC]">
                {item.value}
                {item.suffix && (
                  <span className="text-xs font-normal text-slate-400 ml-0.5">{item.suffix}</span>
                )}
              </p>
            </div>
          );
        })}
      </div>

      {/* Charts Grid Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* API Request Traffic Over Time */}
        <div className="lg:col-span-8 p-5 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold">API Request Traffic Over Time</h3>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                Chronological request volume segmented into normal and flagged traffic
              </p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts?.trafficOverTime || []}>
                <defs>
                  <linearGradient id="gradNormal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22C55E" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#22C55E" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gradSuspicious" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#EF4444" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#EF4444" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                <XAxis dataKey="bucket" stroke="#94A3B8" fontSize={12} />
                <YAxis stroke="#94A3B8" fontSize={12} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    borderColor: '#334155',
                    borderRadius: '0.5rem',
                    color: '#F8FAFC',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Area
                  type="monotone"
                  dataKey="normal"
                  name="Normal"
                  stroke="#22C55E"
                  fill="url(#gradNormal)"
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="suspicious"
                  name="Suspicious / Blocked"
                  stroke="#EF4444"
                  fill="url(#gradSuspicious)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Normal vs Suspicious Requests */}
        <div className="lg:col-span-4 p-5 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 space-y-4">
          <div>
            <h3 className="text-sm font-semibold">Normal vs. Suspicious Requests</h3>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
              Proportion of clean traffic against detected threats
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={charts?.normalVsSuspicious || []}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={56}
                  outerRadius={84}
                  paddingAngle={4}
                >
                  {(charts?.normalVsSuspicious || []).map((entry, idx) => (
                    <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    borderColor: '#334155',
                    borderRadius: '0.5rem',
                    color: '#F8FAFC',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Grid Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Threat Distribution by Category */}
        <div className="p-5 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 space-y-4">
          <div>
            <h3 className="text-sm font-semibold">Threat Distribution by Category</h3>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
              Alert breakdown by security vector
            </p>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={(charts?.threatsByCategory || []).map((d) => ({
                  ...d,
                  shortLabel: d.category.replace(/_/g, ' '),
                }))}
                layout="vertical"
                margin={{ left: 10, right: 16 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                <XAxis type="number" stroke="#94A3B8" fontSize={11} allowDecimals={false} />
                <YAxis
                  type="category"
                  dataKey="shortLabel"
                  stroke="#94A3B8"
                  fontSize={10}
                  width={110}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    borderColor: '#334155',
                    borderRadius: '0.5rem',
                    color: '#F8FAFC',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" name="Alerts" fill="#6366F1" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Risk-Level Distribution */}
        <div className="p-5 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 space-y-4">
          <div>
            <h3 className="text-sm font-semibold">Risk-Level Distribution</h3>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
              Requests grouped by 0–100 severity tier
            </p>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts?.riskLevelDistribution || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                <XAxis dataKey="level" stroke="#94A3B8" fontSize={11} />
                <YAxis stroke="#94A3B8" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    borderColor: '#334155',
                    borderRadius: '0.5rem',
                    color: '#F8FAFC',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" name="Requests" radius={[4, 4, 0, 0]}>
                  {(charts?.riskLevelDistribution || []).map((entry) => (
                    <Cell
                      key={entry.level}
                      fill={RISK_BAR_COLORS[entry.level] || '#6366F1'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* HTTP Status Code Distribution */}
        <div className="p-5 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 space-y-4">
          <div>
            <h3 className="text-sm font-semibold">HTTP Status Code Distribution</h3>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
              Gateway responses across 2xx and 4xx/5xx codes
            </p>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts?.statusCodeDistribution || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                <XAxis dataKey="status" stroke="#94A3B8" fontSize={11} />
                <YAxis stroke="#94A3B8" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    borderColor: '#334155',
                    borderRadius: '0.5rem',
                    color: '#F8FAFC',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" name="Responses" fill="#F59E0B" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Row: Recent Activity Table + Recent Security Incidents */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Recent Activity Table */}
        <div className="xl:col-span-8 bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold">Recent API Activity</h3>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                Latest requests processed by the security gateway
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('monitoring')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#6366F1] hover:underline cursor-pointer"
            >
              View all
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Endpoint</th>
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Risk Score</th>
                  <th className="py-3 px-4">Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80 text-xs">
                {recentActivity.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500 dark:text-[#94A3B8]">
                      No API requests recorded yet. Run scenarios in the Demo Center to populate telemetry.
                    </td>
                  </tr>
                ) : (
                  recentActivity.map((req) => (
                    <tr
                      key={req.requestId}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-500 dark:text-[#94A3B8] whitespace-nowrap">
                        {new Date(req.createdAt).toLocaleTimeString()}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-900 dark:text-[#F8FAFC] max-w-[200px] truncate">
                        {req.endpoint}
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold">{req.method}</td>
                      <td className="py-3 px-4 font-mono tabular-nums">{req.statusCode}</td>
                      <td className="py-3 px-4">
                        <RiskBadge level={req.riskLevel} score={req.riskScore} />
                      </td>
                      <td className="py-3 px-4">
                        <DecisionBadge decision={req.decision} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Security Incidents */}
        <div className="xl:col-span-4 bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold">Recent Security Incidents</h3>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                Active and recently triaged threats
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('threats')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#6366F1] hover:underline cursor-pointer"
            >
              Manage
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800/80 flex-1">
            {recentIncidents.length === 0 ? (
              <p className="p-6 text-xs text-slate-500 dark:text-[#94A3B8] text-center">
                No security incidents logged yet.
              </p>
            ) : (
              recentIncidents.map((inc) => (
                <div key={inc.alertId} className="p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-[#F8FAFC] truncate">
                      {inc.category.replace(/_/g, ' ')}
                    </span>
                    <AlertStatusBadge status={inc.status} />
                  </div>
                  <p className="text-xs font-mono text-slate-600 dark:text-[#94A3B8] truncate">
                    {inc.method} {inc.endpoint}
                  </p>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#94A3B8] pt-0.5">
                    <span>{inc.detectionMethod.replace(/_/g, ' ')}</span>
                    <span className="font-mono tabular-nums">Risk {inc.riskScore}/100</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
