import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import { useSecurityData } from '../context/SecurityDataContext';
import { useToast } from '../context/ToastContext';

export const AnalyticsReportsPage: React.FC = () => {
  const { analytics, summary } = useSecurityData();
  const { addToast } = useToast();

  const handleDownloadReport = () => {
    if (!analytics) return;

    const lines = [
      '# AegisAPI Security Analysis & Evaluation Report',
      `Generated At: ${new Date().toISOString()}`,
      '',
      '## 1. Traffic Summary',
      `- Total Requests Analysed: ${analytics.totalAnalyzed}`,
      `- Total Threats Identified: ${analytics.totalThreatsIdentified}`,
      `- Active Alerts: ${summary?.activeAlerts ?? 0}`,
      `- Average Risk Score: ${summary?.averageRiskScore ?? 0}/100`,
      '',
      '## 2. Labelled Evaluation Metrics',
      `- Labelled Sample Count: ${analytics.labelledSampleCount}`,
      `- True Positives (TP): ${analytics.truePositives}`,
      `- False Positives (FP): ${analytics.falsePositives}`,
      `- False Negatives (FN): ${analytics.falseNegatives}`,
      `- True Negatives (TN): ${analytics.trueNegatives}`,
      `- Precision: ${(analytics.precision * 100).toFixed(2)}%`,
      `- Recall: ${(analytics.recall * 100).toFixed(2)}%`,
      `- F1-Score: ${(analytics.f1Score * 100).toFixed(2)}%`,
      `- False-Positive Rate: ${(analytics.falsePositiveRate * 100).toFixed(2)}%`,
      `- Average Detection Latency: ${analytics.avgDetectionLatencyMs} ms`,
      '',
      '## 3. Threat Distribution by Category',
      ...analytics.threatDistribution.map(
        (t) => `- ${t.category}: ${t.count} incidents (Avg Risk Score: ${t.avgRiskScore}/100)`
      ),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aegisapi_security_report_${new Date().toISOString().slice(0, 10)}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    addToast('Report Downloaded', 'Security analysis report saved as Markdown.', 'success');
  };

  if (!analytics) {
    return (
      <div className="p-8 text-center text-sm text-slate-500 dark:text-[#94A3B8]">
        Calculating security analytics from stored telemetry...
      </div>
    );
  }

  const metricCards = [
    { label: 'Total Requests Analysed', value: String(analytics.totalAnalyzed) },
    { label: 'Total Threats Identified', value: String(analytics.totalThreatsIdentified) },
    { label: 'Precision', value: `${(analytics.precision * 100).toFixed(1)}%` },
    { label: 'Recall', value: `${(analytics.recall * 100).toFixed(1)}%` },
    { label: 'F1-Score', value: `${(analytics.f1Score * 100).toFixed(1)}%` },
    { label: 'False-Positive Rate', value: `${(analytics.falsePositiveRate * 100).toFixed(1)}%` },
    { label: 'Avg Detection Latency', value: `${analytics.avgDetectionLatencyMs} ms` },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Analytics &amp; Evaluation Reports</h2>
          <p className="text-sm text-slate-600 dark:text-[#94A3B8]">
            Classification metrics derived strictly from {analytics.labelledSampleCount} labelled
            ground-truth samples recorded in the platform store.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadReport}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-[#6366F1] hover:bg-indigo-500 text-white transition-colors cursor-pointer self-start"
        >
          <Download className="w-3.5 h-3.5" />
          Download Security Report
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-4">
        {metricCards.map((m) => (
          <div
            key={m.label}
            className="p-4 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 space-y-2"
          >
            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">{m.label}</p>
            <p className="text-xl font-bold font-mono tabular-nums">{m.value}</p>
          </div>
        ))}
      </div>

      {/* Confusion Matrix + Threat Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 p-5 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 space-y-4">
          <div>
            <h3 className="text-sm font-semibold">Evaluation Confusion Matrix</h3>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
              Calculated from {analytics.labelledSampleCount} ground-truth labelled API requests
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="p-4 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
              <p className="text-xs text-slate-600 dark:text-[#94A3B8]">True Positives (TP)</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#22C55E] mt-1">
                {analytics.truePositives}
              </p>
            </div>
            <div className="p-4 rounded-lg bg-amber-500/10 border border-amber-500/20">
              <p className="text-xs text-slate-600 dark:text-[#94A3B8]">False Positives (FP)</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#F59E0B] mt-1">
                {analytics.falsePositives}
              </p>
            </div>
            <div className="p-4 rounded-lg bg-red-500/10 border border-red-500/20">
              <p className="text-xs text-slate-600 dark:text-[#94A3B8]">False Negatives (FN)</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#EF4444] mt-1">
                {analytics.falseNegatives}
              </p>
            </div>
            <div className="p-4 rounded-lg bg-indigo-500/10 border border-indigo-500/20">
              <p className="text-xs text-slate-600 dark:text-[#94A3B8]">True Negatives (TN)</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#6366F1] mt-1">
                {analytics.trueNegatives}
              </p>
            </div>
          </div>
        </div>

        {/* Threat Category & Avg Risk Chart */}
        <div className="lg:col-span-7 p-5 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 space-y-4">
          <div>
            <h3 className="text-sm font-semibold">Threat Category Volume &amp; Average Risk</h3>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
              Incident count and mean risk score per category
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={analytics.threatDistribution.map((t) => ({
                  ...t,
                  name: t.category.replace(/_/g, ' '),
                }))}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                <XAxis dataKey="name" stroke="#94A3B8" fontSize={10} />
                <YAxis stroke="#94A3B8" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    borderColor: '#334155',
                    borderRadius: '0.5rem',
                    color: '#F8FAFC',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" name="Threats" fill="#6366F1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="avgRiskScore" name="Avg Risk" fill="#F59E0B" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Latency by HTTP Method */}
      <div className="p-5 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 space-y-4">
        <div>
          <h3 className="text-sm font-semibold">Average Detection Latency by HTTP Method (ms)</h3>
          <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
            Mean server processing overhead across gateway endpoints
          </p>
        </div>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={analytics.latencyByMethod}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
              <XAxis dataKey="method" stroke="#94A3B8" fontSize={12} />
              <YAxis stroke="#94A3B8" fontSize={12} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0F172A',
                  borderColor: '#334155',
                  borderRadius: '0.5rem',
                  color: '#F8FAFC',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="avgLatencyMs" name="Avg Latency (ms)" fill="#22C55E" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
