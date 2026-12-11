import React, { useCallback, useEffect, useState } from 'react';
import { Check, CheckCircle2, Eye, Search, X } from 'lucide-react';
import { useSecurityData } from '../context/SecurityDataContext';
import { useToast } from '../context/ToastContext';
import type { ThreatAlert, ThreatStatus } from '../types/security';
import { AlertStatusBadge, RiskBadge } from '../components/StatusBadge';

interface ThreatIntelligencePageProps {
  globalSearch: string;
}

export const ThreatIntelligencePage: React.FC<ThreatIntelligencePageProps> = ({ globalSearch }) => {
  const { apiFetch, updateAlertStatus } = useSecurityData();
  const { addToast, confirmDialog } = useToast();

  const [alerts, setAlerts] = useState<ThreatAlert[]>([]);
  const [search, setSearch] = useState(globalSearch);
  const [riskFilter, setRiskFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [selectedAlert, setSelectedAlert] = useState<ThreatAlert | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    setSearch(globalSearch);
  }, [globalSearch]);

  const loadThreats = useCallback(async () => {
    const params = new URLSearchParams({
      search,
      riskLevel: riskFilter,
      category: categoryFilter,
      status: statusFilter,
      dateFrom,
    });
    const res = await apiFetch<{ items: ThreatAlert[] }>(`/api/threats?${params.toString()}`);
    if (res.status === 200) {
      setAlerts(res.data.items);
    }
  }, [apiFetch, categoryFilter, dateFrom, riskFilter, search, statusFilter]);

  useEffect(() => {
    void loadThreats();
  }, [loadThreats]);

  const handleStatusChange = async (alert: ThreatAlert, nextStatus: ThreatStatus) => {
    if (nextStatus === 'RESOLVED') {
      const ok = await confirmDialog({
        title: 'Resolve Threat Alert',
        message: `Mark alert ${alert.alertId} (${alert.category.replace(/_/g, ' ')}) as RESOLVED?`,
        confirmLabel: 'Resolve Alert',
      });
      if (!ok) return;
    }

    setUpdatingId(alert.alertId);
    try {
      await updateAlertStatus(alert.alertId, nextStatus);
      addToast('Alert Updated', `Threat ${alert.alertId} marked as ${nextStatus}.`, 'success');
      await loadThreats();
      if (selectedAlert?.alertId === alert.alertId) {
        setSelectedAlert({ ...alert, status: nextStatus });
      }
    } catch (err) {
      addToast(
        'Action Denied',
        err instanceof Error ? err.message : 'Unable to update alert status.',
        'error'
      );
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight">Threat Intelligence &amp; Alert Triage</h2>
        <p className="text-sm text-slate-600 dark:text-[#94A3B8]">
          Investigate flagged API threats, verify rule-based or ML detection origin, and track incident resolution.
        </p>
      </div>

      {/* Filters */}
      <div className="p-4 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Threat ID, endpoint..."
            className="w-full pl-9 pr-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-[#F8FAFC]"
          />
        </div>

        <select
          value={riskFilter}
          onChange={(e) => setRiskFilter(e.target.value)}
          className="px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700"
        >
          <option value="ALL">All Risk Levels</option>
          <option value="LOW">LOW (0–29)</option>
          <option value="MEDIUM">MEDIUM (30–59)</option>
          <option value="HIGH">HIGH (60–79)</option>
          <option value="CRITICAL">CRITICAL (80–100)</option>
        </select>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700"
        >
          <option value="ALL">All Categories</option>
          <option value="UNAUTHORIZED_ACCESS">Unauthorized Access</option>
          <option value="BOLA_VIOLATION">BOLA Violation</option>
          <option value="INJECTION_INDICATOR">Injection Indicator</option>
          <option value="BRUTE_FORCE">Brute Force</option>
          <option value="RATE_LIMIT_EXCEEDED">Rate Limit Exceeded</option>
          <option value="ML_ANOMALY">ML Anomaly</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700"
        >
          <option value="ALL">All Statuses</option>
          <option value="OPEN">OPEN</option>
          <option value="REVIEWED">REVIEWED</option>
          <option value="RESOLVED">RESOLVED</option>
        </select>

        <input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          aria-label="Filter from date"
          className="px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700"
        />
      </div>

      {/* Threats Table */}
      <div className="bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
                <th className="py-3 px-4">Threat ID</th>
                <th className="py-3 px-4">Detection Time</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Endpoint</th>
                <th className="py-3 px-4">Method</th>
                <th className="py-3 px-4">Risk Score</th>
                <th className="py-3 px-4">Detection Method</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80 text-xs">
              {alerts.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-500 dark:text-[#94A3B8]">
                    No threat alerts match the current filters.
                  </td>
                </tr>
              ) : (
                alerts.map((alert) => (
                  <tr
                    key={alert.alertId}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300">
                      {alert.alertId}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-500 dark:text-[#94A3B8] whitespace-nowrap">
                      {new Date(alert.createdAt).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 font-medium whitespace-nowrap">
                      {alert.category.replace(/_/g, ' ')}
                    </td>
                    <td className="py-3 px-4 font-mono max-w-[180px] truncate">{alert.endpoint}</td>
                    <td className="py-3 px-4 font-mono font-semibold">{alert.method}</td>
                    <td className="py-3 px-4">
                      <RiskBadge level={alert.riskLevel} score={alert.riskScore} />
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-[#94A3B8] whitespace-nowrap">
                      {alert.detectionMethod.replace(/_/g, ' ')}
                    </td>
                    <td className="py-3 px-4">
                      <AlertStatusBadge status={alert.status} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedAlert(alert)}
                          className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          title="View incident details"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        {alert.status === 'OPEN' && (
                          <button
                            type="button"
                            disabled={updatingId === alert.alertId}
                            onClick={() => void handleStatusChange(alert, 'REVIEWED')}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/20 cursor-pointer"
                          >
                            <Check className="w-3 h-3" />
                            Review
                          </button>
                        )}
                        {alert.status !== 'RESOLVED' && (
                          <button
                            type="button"
                            disabled={updatingId === alert.alertId}
                            onClick={() => void handleStatusChange(alert, 'RESOLVED')}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium bg-emerald-500/10 text-emerald-600 dark:text-[#22C55E] hover:bg-emerald-500/20 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            Resolve
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Incident Details Modal */}
      {selectedAlert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70">
          <div className="max-w-lg w-full bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-700 rounded-xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold">
                  {selectedAlert.category.replace(/_/g, ' ')}
                </h3>
                <p className="text-xs font-mono text-slate-500 dark:text-[#94A3B8]">
                  Alert {selectedAlert.alertId} · Request {selectedAlert.requestId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAlert(null)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
                <p className="text-slate-500 dark:text-[#94A3B8]">Endpoint</p>
                <p className="font-mono mt-0.5 break-all">
                  {selectedAlert.method} {selectedAlert.endpoint}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
                <p className="text-slate-500 dark:text-[#94A3B8]">Detection Method</p>
                <p className="font-medium mt-0.5">
                  {selectedAlert.detectionMethod.replace(/_/g, ' ')}
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-slate-500 dark:text-[#94A3B8]">
                Detection Explanation
              </p>
              <p className="text-sm leading-relaxed p-3 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
                {selectedAlert.reason}
              </p>
            </div>

            <div className="flex items-center justify-between pt-2">
              <div className="flex items-center gap-2">
                <RiskBadge level={selectedAlert.riskLevel} score={selectedAlert.riskScore} />
                <AlertStatusBadge status={selectedAlert.status} />
              </div>
              <div className="flex items-center gap-2">
                {selectedAlert.status !== 'RESOLVED' && (
                  <button
                    type="button"
                    onClick={() => void handleStatusChange(selectedAlert, 'RESOLVED')}
                    className="px-3.5 py-2 rounded-lg text-xs font-medium bg-[#22C55E] text-white hover:bg-emerald-600"
                  >
                    Mark Resolved
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedAlert(null)}
                  className="px-3.5 py-2 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
