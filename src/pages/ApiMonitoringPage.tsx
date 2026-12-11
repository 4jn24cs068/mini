import React, { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, RefreshCw, Search, X } from 'lucide-react';
import { useSecurityData } from '../context/SecurityDataContext';
import type { ApiRequestRecord } from '../types/security';
import { DecisionBadge, RiskBadge } from '../components/StatusBadge';

interface ApiMonitoringPageProps {
  globalSearch: string;
}

export const ApiMonitoringPage: React.FC<ApiMonitoringPageProps> = ({ globalSearch }) => {
  const { apiFetch } = useSecurityData();

  const [items, setItems] = useState<ApiRequestRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState(globalSearch);
  const [endpointFilter, setEndpointFilter] = useState('ALL');
  const [decisionFilter, setDecisionFilter] = useState('ALL');
  const [loading, setLoading] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<ApiRequestRecord | null>(null);

  useEffect(() => {
    setSearch(globalSearch);
    setPage(1);
  }, [globalSearch]);

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: '12',
        search,
        endpoint: endpointFilter,
        decision: decisionFilter,
      });
      const res = await apiFetch<{
        items: ApiRequestRecord[];
        total: number;
        totalPages: number;
      }>(`/api/requests?${params.toString()}`);
      if (res.status === 200) {
        setItems(res.data.items);
        setTotal(res.data.total);
        setTotalPages(res.data.totalPages);
      }
    } finally {
      setLoading(false);
    }
  }, [apiFetch, decisionFilter, endpointFilter, page, search]);

  useEffect(() => {
    void fetchRequests();
  }, [fetchRequests]);

  const uniqueEndpoints = Array.from(new Set(items.map((i) => i.endpoint)));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Live API Monitoring</h2>
          <p className="text-sm text-slate-600 dark:text-[#94A3B8]">
            Inspect endpoint latency, payload size, HTTP response status, and gateway enforcement decisions.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void fetchRequests()}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer self-start"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Stream
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="p-4 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="relative md:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by endpoint, request ID, or reason..."
            className="w-full pl-9 pr-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#6366F1]"
          />
        </div>

        <select
          value={endpointFilter}
          onChange={(e) => {
            setEndpointFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-[#F8FAFC]"
        >
          <option value="ALL">All Endpoints</option>
          {uniqueEndpoints.map((ep) => (
            <option key={ep} value={ep}>
              {ep}
            </option>
          ))}
        </select>

        <select
          value={decisionFilter}
          onChange={(e) => {
            setDecisionFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-[#F8FAFC]"
        >
          <option value="ALL">All Decisions</option>
          <option value="SUCCESS">SUCCESS</option>
          <option value="BLOCKED">BLOCKED</option>
          <option value="SUSPICIOUS">SUSPICIOUS</option>
          <option value="FAILED">FAILED</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
                <th className="py-3 px-4">Endpoint</th>
                <th className="py-3 px-4">Method</th>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Latency</th>
                <th className="py-3 px-4">Size</th>
                <th className="py-3 px-4">Risk Score</th>
                <th className="py-3 px-4">Decision</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80 text-xs">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500 dark:text-[#94A3B8]">
                    No API request records match the selected filters.
                  </td>
                </tr>
              ) : (
                items.map((req) => (
                  <tr
                    key={req.requestId}
                    onClick={() => setSelectedRequest(req)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-4 font-mono text-slate-900 dark:text-[#F8FAFC] max-w-[220px] truncate">
                      {req.endpoint}
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold">{req.method}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-500 dark:text-[#94A3B8] whitespace-nowrap">
                      {new Date(req.createdAt).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums">{req.statusCode}</td>
                    <td className="py-3 px-4 font-mono tabular-nums">{req.responseTimeMs} ms</td>
                    <td className="py-3 px-4 font-mono tabular-nums">{req.requestSizeBytes} B</td>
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

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-[#94A3B8]">
          <span className="tabular-nums">
            Showing {items.length} of {total} requests (Page {page} of {totalPages})
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Previous page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Next page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Request Inspection Modal */}
      {selectedRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70">
          <div className="max-w-lg w-full bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-700 rounded-xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold">Request Telemetry Inspection</h3>
                <p className="text-xs font-mono text-slate-500 dark:text-[#94A3B8]">
                  {selectedRequest.requestId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRequest(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
                <p className="text-slate-500 dark:text-[#94A3B8]">Endpoint</p>
                <p className="font-mono font-medium mt-0.5 break-all">{selectedRequest.endpoint}</p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
                <p className="text-slate-500 dark:text-[#94A3B8]">Method &amp; Status</p>
                <p className="font-mono font-medium mt-0.5">
                  {selectedRequest.method} · HTTP {selectedRequest.statusCode}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
                <p className="text-slate-500 dark:text-[#94A3B8]">Detection Source</p>
                <p className="font-mono font-medium mt-0.5">
                  {selectedRequest.detectionMethod.replace(/_/g, ' ')}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
                <p className="text-slate-500 dark:text-[#94A3B8]">Source IP</p>
                <p className="font-mono font-medium mt-0.5">{selectedRequest.sourceIp}</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-slate-500 dark:text-[#94A3B8]">
                Security Evaluation Reason
              </p>
              <p className="text-sm leading-relaxed p-3 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
                {selectedRequest.reason}
              </p>
            </div>

            <div className="flex items-center justify-between pt-2">
              <div className="flex items-center gap-2">
                <RiskBadge level={selectedRequest.riskLevel} score={selectedRequest.riskScore} />
                <DecisionBadge decision={selectedRequest.decision} />
              </div>
              <button
                type="button"
                onClick={() => setSelectedRequest(null)}
                className="px-4 py-2 rounded-lg text-xs font-medium bg-[#6366F1] text-white hover:bg-indigo-500"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
