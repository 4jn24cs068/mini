import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Search,
} from 'lucide-react';
import { useSecurityData } from '../context/SecurityDataContext';
import { useToast } from '../context/ToastContext';
import type { SecurityLog } from '../types/security';

interface SecurityLogsPageProps {
  globalSearch: string;
}

export const SecurityLogsPage: React.FC<SecurityLogsPageProps> = ({ globalSearch }) => {
  const { apiFetch } = useSecurityData();
  const { addToast } = useToast();

  const [logs, setLogs] = useState<SecurityLog[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState(globalSearch);
  const [category, setCategory] = useState('ALL');
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  useEffect(() => {
    setSearch(globalSearch);
    setPage(1);
  }, [globalSearch]);

  const loadLogs = useCallback(async () => {
    const params = new URLSearchParams({
      page: String(page),
      pageSize: '15',
      search,
      category,
      sortDir,
      dateFrom,
      dateTo,
    });
    const res = await apiFetch<{
      items: SecurityLog[];
      total: number;
      totalPages: number;
    }>(`/api/security/logs?${params.toString()}`);
    if (res.status === 200) {
      setLogs(res.data.items);
      setTotal(res.data.total);
      setTotalPages(res.data.totalPages);
    }
  }, [apiFetch, category, dateFrom, dateTo, page, search, sortDir]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const handleExportCsv = async () => {
    const params = new URLSearchParams({
      page: '1',
      pageSize: '100',
      search,
      category,
      sortDir,
      dateFrom,
      dateTo,
    });
    const res = await apiFetch<{ items: SecurityLog[] }>(
      `/api/security/logs?${params.toString()}`
    );
    if (res.status !== 200) return;

    const escapeCsv = (val: string | number) => {
      const str = String(val).replace(/"/g, '""');
      return `"${str}"`;
    };

    const headers = [
      'Event ID',
      'Timestamp',
      'Request ID',
      'Endpoint',
      'Category',
      'Detection Reason',
      'Risk Score',
      'Action Taken',
    ];
    const rows = res.data.items.map((l) =>
      [
        escapeCsv(l.logId),
        escapeCsv(l.createdAt),
        escapeCsv(l.requestId),
        escapeCsv(l.endpoint),
        escapeCsv(l.eventCategory),
        escapeCsv(l.detectionReason),
        escapeCsv(l.riskScore),
        escapeCsv(l.actionTaken),
      ].join(',')
    );

    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `aegisapi_security_logs_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    addToast('CSV Exported', `Downloaded ${res.data.items.length} security log entries.`, 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Security Audit Logs</h2>
          <p className="text-sm text-slate-600 dark:text-[#94A3B8]">
            Immutable chronological record of authentication, BOLA, injection, rate-limit, and ML events.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleExportCsv()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-[#6366F1] hover:bg-indigo-500 text-white transition-colors cursor-pointer self-start"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="p-4 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search Event ID, Request ID..."
            className="w-full pl-9 pr-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700"
          />
        </div>

        <select
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700"
        >
          <option value="ALL">All Event Categories</option>
          <option value="NORMAL">NORMAL</option>
          <option value="AUTH">AUTH</option>
          <option value="BOLA">BOLA</option>
          <option value="INJECTION">INJECTION</option>
          <option value="BRUTE_FORCE">BRUTE FORCE</option>
          <option value="RATE_LIMIT">RATE LIMIT</option>
          <option value="ML_ANOMALY">ML ANOMALY</option>
        </select>

        <input
          type="date"
          value={dateFrom}
          onChange={(e) => {
            setDateFrom(e.target.value);
            setPage(1);
          }}
          aria-label="Date from"
          className="px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700"
        />

        <input
          type="date"
          value={dateTo}
          onChange={(e) => {
            setDateTo(e.target.value);
            setPage(1);
          }}
          aria-label="Date to"
          className="px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700"
        />

        <button
          type="button"
          onClick={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}
          className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <ArrowUpDown className="w-4 h-4" />
          {sortDir === 'desc' ? 'Newest First' : 'Oldest First'}
        </button>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
                <th className="py-3 px-4">Event ID</th>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Request ID</th>
                <th className="py-3 px-4">Endpoint</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Detection Reason</th>
                <th className="py-3 px-4">Risk</th>
                <th className="py-3 px-4">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80 text-xs">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500 dark:text-[#94A3B8]">
                    No security logs found for the selected filters.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.logId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-mono">{log.logId}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-500 dark:text-[#94A3B8] whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-500 dark:text-[#94A3B8]">
                      {log.requestId}
                    </td>
                    <td className="py-3 px-4 font-mono max-w-[160px] truncate">{log.endpoint}</td>
                    <td className="py-3 px-4 font-medium whitespace-nowrap">
                      {log.eventCategory}
                    </td>
                    <td className="py-3 px-4 max-w-[280px] truncate" title={log.detectionReason}>
                      {log.detectionReason}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums">{log.riskScore}</td>
                    <td className="py-3 px-4 font-mono font-semibold whitespace-nowrap">
                      <span
                        className={
                          log.actionTaken === 'ALLOWED'
                            ? 'text-[#22C55E]'
                            : log.actionTaken === 'FLAGGED'
                            ? 'text-[#F59E0B]'
                            : 'text-[#EF4444]'
                        }
                      >
                        {log.actionTaken}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-[#94A3B8]">
          <span className="tabular-nums">
            Showing {logs.length} of {total} logs (Page {page} of {totalPages})
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
