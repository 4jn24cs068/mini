import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Play,
  RefreshCw,
  Terminal,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSecurityData } from '../context/SecurityDataContext';
import { useToast } from '../context/ToastContext';
import type { HttpMethod, MlPredictionRecord } from '../types/security';

export const AiDetectionPage: React.FC = () => {
  const { isAdmin } = useAuth();
  const { mlStatus, mlPredictions, apiFetch, refreshAll } = useSecurityData();
  const { addToast } = useToast();

  const [endpoint, setEndpoint] = useState('/api/orders/bulk-export');
  const [method, setMethod] = useState<HttpMethod>('POST');
  const [requestFrequency, setRequestFrequency] = useState(85);
  const [endpointFrequency, setEndpointFrequency] = useState(48);
  const [responseStatus, setResponseStatus] = useState(403);
  const [failedCount, setFailedCount] = useState(14);
  const [requestSize, setRequestSize] = useState(9600);
  const [timingIntervalMs, setTimingIntervalMs] = useState(18);
  const [submitting, setSubmitting] = useState(false);
  const [training, setTraining] = useState(false);
  const [latestPrediction, setLatestPrediction] = useState<MlPredictionRecord | null>(null);

  const handlePredict = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch<{
        mlServiceOnline: boolean;
        mlPredictionAvailable?: boolean;
        prediction?: MlPredictionRecord;
        message?: string;
      }>('/api/ml/predict', {
        method: 'POST',
        body: JSON.stringify({
          endpoint,
          method,
          requestFrequency,
          endpointFrequency,
          responseStatus,
          failedCount,
          requestSize,
          timingIntervalMs,
        }),
      });

      if (!res.data.mlServiceOnline || res.status === 503) {
        addToast(
          'ML Microservice Offline',
          res.data.message ||
            'Python Isolation Forest service is offline. No prediction was fabricated.',
          'warning'
        );
        return;
      }

      if (res.data.prediction) {
        setLatestPrediction(res.data.prediction);
        addToast(
          res.data.prediction.isAnomaly ? 'Anomaly Detected' : 'Normal Pattern Classified',
          `Anomaly Score: ${res.data.prediction.anomalyScore} (${res.data.prediction.modelVersion})`,
          res.data.prediction.isAnomaly ? 'warning' : 'success'
        );
        await refreshAll();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetrain = async () => {
    setTraining(true);
    try {
      const res = await apiFetch<{ message?: string; error?: string }>('/api/ml/train', {
        method: 'POST',
      });
      if (res.status === 200) {
        addToast('Model Retrained', res.data.message || 'Isolation Forest retrained.', 'success');
        await refreshAll();
      } else {
        addToast('Retraining Unavailable', res.data.error || 'Python ML service offline.', 'warning');
      }
    } finally {
      setTraining(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight">
            AI Anomaly Detection (Isolation Forest)
          </h2>
          <p className="text-sm text-slate-600 dark:text-[#94A3B8]">
            Dedicated Python 3.11 + Scikit-learn microservice analyzing 7 behavioral request features.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void refreshAll()}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Probe ML Health
          </button>
          {isAdmin && (
            <button
              type="button"
              disabled={training || !mlStatus?.online}
              onClick={() => void handleRetrain()}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#6366F1] hover:bg-indigo-500 disabled:opacity-50 text-white cursor-pointer"
            >
              <Cpu className="w-3.5 h-3.5" />
              {training ? 'Retraining...' : 'Retrain Model'}
            </button>
          )}
        </div>
      </div>

      {/* Honest Service Status Banner */}
      <div
        className={`p-5 rounded-xl border space-y-3 ${
          mlStatus?.online
            ? 'bg-emerald-500/5 border-emerald-500/25'
            : 'bg-amber-500/5 border-amber-500/30'
        }`}
      >
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2.5">
            {mlStatus?.online ? (
              <CheckCircle2 className="w-5 h-5 text-[#22C55E]" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-[#F59E0B]" />
            )}
            <h3 className="text-sm font-semibold">
              Python ML Microservice Status:{' '}
              <span
                className={`font-mono ${
                  mlStatus?.online ? 'text-[#22C55E]' : 'text-[#F59E0B]'
                }`}
              >
                {mlStatus?.online ? 'ONLINE' : 'OFFLINE'}
              </span>
            </h3>
          </div>
          <span className="text-xs font-mono text-slate-500 dark:text-[#94A3B8]">
            Endpoint: {mlStatus?.url || 'http://127.0.0.1:5001'}
          </span>
        </div>

        <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
          {mlStatus?.message}
        </p>

        {!mlStatus?.online ? (
          <div className="p-3 rounded-lg bg-slate-900 text-slate-100 font-mono text-xs space-y-1">
            <div className="flex items-center gap-2 text-slate-400">
              <Terminal className="w-3.5 h-3.5" />
              <span>Start the standalone Python 3.11 microservice locally:</span>
            </div>
            <p>cd python-ml-service &amp;&amp; pip install -r requirements.txt &amp;&amp; python train_model.py &amp;&amp; python app.py</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 text-xs">
            <div className="p-2.5 rounded-lg bg-white/70 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
              <span className="text-slate-500 dark:text-[#94A3B8]">Model Version</span>
              <p className="font-mono font-semibold mt-0.5 truncate">{mlStatus.modelVersion}</p>
            </div>
            <div className="p-2.5 rounded-lg bg-white/70 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
              <span className="text-slate-500 dark:text-[#94A3B8]">Dataset Origin</span>
              <p className="font-mono font-semibold mt-0.5 truncate">{mlStatus.datasetOrigin}</p>
            </div>
            <div className="p-2.5 rounded-lg bg-white/70 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
              <span className="text-slate-500 dark:text-[#94A3B8]">Training Samples</span>
              <p className="font-mono font-semibold mt-0.5 tabular-nums">{mlStatus.sampleCount}</p>
            </div>
            <div className="p-2.5 rounded-lg bg-white/70 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800">
              <span className="text-slate-500 dark:text-[#94A3B8]">Synthetic Eval F1</span>
              <p className="font-mono font-semibold mt-0.5 tabular-nums">
                {mlStatus.syntheticEvaluation?.f1Score ?? '—'}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Feature Vector Inference Form & Latest Output */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handlePredict}
          className="lg:col-span-7 p-5 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 space-y-4"
        >
          <div>
            <h3 className="text-sm font-semibold">Feature Vector Inference Probe</h3>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
              Submit a 7-feature request telemetry vector to POST /api/ml/predict
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-medium text-slate-600 dark:text-[#94A3B8]">Endpoint</span>
              <input
                type="text"
                value={endpoint}
                onChange={(e) => setEndpoint(e.target.value)}
                className="w-full px-3 py-2 rounded-lg font-mono bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700"
              />
            </label>

            <label className="space-y-1">
              <span className="font-medium text-slate-600 dark:text-[#94A3B8]">HTTP Method</span>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as HttpMethod)}
                className="w-full px-3 py-2 rounded-lg font-mono bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700"
              >
                <option value="GET">GET</option>
                <option value="POST">POST</option>
                <option value="PUT">PUT</option>
                <option value="PATCH">PATCH</option>
                <option value="DELETE">DELETE</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="font-medium text-slate-600 dark:text-[#94A3B8]">
                Request Frequency (req/min)
              </span>
              <input
                type="number"
                value={requestFrequency}
                onChange={(e) => setRequestFrequency(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg font-mono tabular-nums bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700"
              />
            </label>

            <label className="space-y-1">
              <span className="font-medium text-slate-600 dark:text-[#94A3B8]">
                Endpoint Frequency (hits/min)
              </span>
              <input
                type="number"
                value={endpointFrequency}
                onChange={(e) => setEndpointFrequency(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg font-mono tabular-nums bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700"
              />
            </label>

            <label className="space-y-1">
              <span className="font-medium text-slate-600 dark:text-[#94A3B8]">
                Response Status Code
              </span>
              <input
                type="number"
                value={responseStatus}
                onChange={(e) => setResponseStatus(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg font-mono tabular-nums bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700"
              />
            </label>

            <label className="space-y-1">
              <span className="font-medium text-slate-600 dark:text-[#94A3B8]">
                Failed Request Count
              </span>
              <input
                type="number"
                value={failedCount}
                onChange={(e) => setFailedCount(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg font-mono tabular-nums bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700"
              />
            </label>

            <label className="space-y-1">
              <span className="font-medium text-slate-600 dark:text-[#94A3B8]">
                Request Size (Bytes)
              </span>
              <input
                type="number"
                value={requestSize}
                onChange={(e) => setRequestSize(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg font-mono tabular-nums bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700"
              />
            </label>

            <label className="space-y-1">
              <span className="font-medium text-slate-600 dark:text-[#94A3B8]">
                Inter-Request Timing (ms)
              </span>
              <input
                type="number"
                value={timingIntervalMs}
                onChange={(e) => setTimingIntervalMs(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg font-mono tabular-nums bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700"
              />
            </label>
          </div>

          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setRequestFrequency(4);
                  setEndpointFrequency(2);
                  setResponseStatus(200);
                  setFailedCount(0);
                  setRequestSize(380);
                  setTimingIntervalMs(650);
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                Load Normal Profile
              </button>
              <button
                type="button"
                onClick={() => {
                  setRequestFrequency(110);
                  setEndpointFrequency(72);
                  setResponseStatus(429);
                  setFailedCount(22);
                  setRequestSize(14500);
                  setTimingIntervalMs(11);
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                Load Anomalous Burst
              </button>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-[#6366F1] hover:bg-indigo-500 disabled:opacity-50 text-white cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              {submitting ? 'Scoring...' : 'Run ML Prediction'}
            </button>
          </div>
        </form>

        {/* Latest Prediction Readout */}
        <div className="lg:col-span-5 p-5 rounded-xl bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 space-y-4">
          <h3 className="text-sm font-semibold">Model Output &amp; Feature Specification</h3>
          {latestPrediction ? (
            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <span>Classification</span>
                <span
                  className={`font-mono font-bold ${
                    latestPrediction.isAnomaly ? 'text-[#EF4444]' : 'text-[#22C55E]'
                  }`}
                >
                  {latestPrediction.isAnomaly ? 'ANOMALY (-1)' : 'NORMAL (+1)'}
                </span>
              </div>
              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <span>Normalized Anomaly Score</span>
                <span className="font-mono font-bold tabular-nums">
                  {latestPrediction.anomalyScore}
                </span>
              </div>
              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <span>Model Source</span>
                <span className="font-mono">{latestPrediction.modelSource}</span>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-[#94A3B8] leading-relaxed">
              Submit the feature vector on the left when the Python Flask ML service is running to
              view real-time Isolation Forest anomaly scores. When the Python service is offline,
              no synthetic ML numbers are fabricated.
            </p>
          )}

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5 text-xs text-slate-600 dark:text-[#94A3B8]">
            <p className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
              7-Feature Pipeline
            </p>
            <p>
              request_frequency, method_code, endpoint_frequency, response_status,
              failed_request_count, request_size_bytes, timing_interval_ms (StandardScaler +
              IsolationForest persisted via Joblib).
            </p>
          </div>
        </div>
      </div>

      {/* Logged Predictions Table */}
      <div className="bg-white dark:bg-[#172033] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-sm font-semibold">Prediction History</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
                <th className="py-3 px-4">Prediction ID</th>
                <th className="py-3 px-4">Endpoint</th>
                <th className="py-3 px-4">Freq/min</th>
                <th className="py-3 px-4">Size (B)</th>
                <th className="py-3 px-4">Timing (ms)</th>
                <th className="py-3 px-4">Anomaly Score</th>
                <th className="py-3 px-4">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80 text-xs">
              {mlPredictions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500 dark:text-[#94A3B8]">
                    No ML predictions logged yet. Run Scenario 7 in Demo Center or submit a probe above.
                  </td>
                </tr>
              ) : (
                mlPredictions.map((p) => (
                  <tr key={p.predictionId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-mono">{p.predictionId}</td>
                    <td className="py-3 px-4 font-mono max-w-[180px] truncate">{p.endpoint}</td>
                    <td className="py-3 px-4 font-mono tabular-nums">{p.requestFrequency}</td>
                    <td className="py-3 px-4 font-mono tabular-nums">{p.requestSize}</td>
                    <td className="py-3 px-4 font-mono tabular-nums">{p.timingIntervalMs}</td>
                    <td className="py-3 px-4 font-mono tabular-nums">
                      {p.modelSource === 'OFFLINE_NO_ML_PREDICTION'
                        ? 'N/A (Offline)'
                        : `${p.anomalyScore} (${p.isAnomaly ? 'Anomaly' : 'Normal'})`}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px]">{p.modelSource}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
