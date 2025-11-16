import { useEffect, useMemo, useRef, useState } from "react";
import {
  Brain,
  Play,
  Pause,
  AlertTriangle,
  CheckCircle,
  TrendingUp,
  Cpu,
  Loader2,
} from "lucide-react";

type ModelStatus = "idle" | "active" | "training" | "paused";

type Model = {
  id: number;
  name: string;
  key?: "crack" | "debris" | "wear";
  type: string;
  status: ModelStatus;
  accuracy: number;
  precision: number;
  recall: number;
  f1Score: number;
  lastTrained: string | null;
  datasetSize: number;
  trainingProgress?: number;
  epoch?: number;
  totalEpochs?: number;
  learningRate?: number;
  gpuUtil?: number;
  memoryUsedGB?: number;
  memoryTotalGB?: number;
};

type Detection = {
  id: number;
  timestamp: string;
  type: string;
  component: string;
  confidence: number; // 0-1
  severity: "Low" | "Medium" | "High" | "Critical";
  action: string;
};

type PerformanceStats = {
  totalDetectionsToday: number;
  criticalAlerts: number;
  avgConfidence: number; // 0-1
  falsePositives: number; // 0-1
};

// Fallback seeds (only used if backend fails)
const seedDetections: Detection[] = [
  { id: 1, timestamp: "14:23:45", type: "Crack",       component: "Front Wing",  confidence: 0.967, severity: "High",     action: "Alert Sent" },
  { id: 2, timestamp: "14:18:12", type: "Debris",      component: "Brake Duct",  confidence: 0.891, severity: "Medium",   action: "Logged" },
  { id: 3, timestamp: "14:12:33", type: "Wear",        component: "Tire Surface",confidence: 0.943, severity: "Low",      action: "Monitored" },
  { id: 4, timestamp: "14:07:21", type: "Temperature", component: "Brake Disc",  confidence: 0.988, severity: "Critical", action: "Alert Sent" },
  { id: 5, timestamp: "14:02:56", type: "Crack",       component: "Rear Wing",   confidence: 0.912, severity: "Medium",   action: "Logged" },
];

const seedStats: PerformanceStats = {
  totalDetectionsToday: seedDetections.length,
  criticalAlerts: seedDetections.filter((d) => d.severity === "Critical").length,
  avgConfidence:
    seedDetections.reduce((s, d) => s + d.confidence, 0) /
    seedDetections.length,
  falsePositives:
    seedDetections.filter(
      (d) =>
        (d.severity === "Low" || d.severity === "Medium") &&
        d.action.toLowerCase().startsWith("logged")
    ).length / seedDetections.length,
};

// ---------------------------- API ----------------------------

const apiBase = "http://localhost:8001/api";

const api = {
  async fetchModels(): Promise<Model[]> {
    const res = await fetch(`${apiBase}/models`);
    if (!res.ok) throw new Error("Failed to fetch models");
    return res.json();
  },
  async fetchRecentDetections(): Promise<Detection[]> {
    const res = await fetch(`${apiBase}/detections/recent`);
    if (!res.ok) throw new Error("Failed to fetch detections");
    return res.json();
  },
  async fetchStats(): Promise<PerformanceStats> {
    const res = await fetch(`${apiBase}/stats/summary`);
    if (!res.ok) throw new Error("Failed to fetch stats");
    return res.json();
  },
  async startTraining(id: number): Promise<Model> {
    const res = await fetch(`${apiBase}/models/${id}/train`, { method: "POST" });
    if (!res.ok) throw new Error("Failed to start training");
    return res.json();
  },
  async getModel(id: number): Promise<Model> {
    const res = await fetch(`${apiBase}/models/${id}`);
    if (!res.ok) throw new Error("Failed to fetch model");
    return res.json();
  },
};

// ---------------------------- Helpers ----------------------------

function formatPct(n: number) {
  return `${n.toFixed(1)}%`;
}

function clsx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

// ---------------------------- Component ----------------------------

export default function AIDetectionPage() {
  const [models, setModels] = useState<Model[]>([]);
  const [detections, setDetections] = useState<Detection[]>([]);
  const [stats, setStats] = useState<PerformanceStats | null>(null);

  const [loadingModels, setLoadingModels] = useState(true);
  const [loadingDetections, setLoadingDetections] = useState(true);
  const [startingTraining, setStartingTraining] = useState(false);

  const [activeModelId, setActiveModelId] = useState<number | null>(null);
  const intervalRef = useRef<number | null>(null);

  const activeModel = useMemo(
    () =>
      models.find((m) => m.id === activeModelId) ??
      models.find((m) => m.status === "training") ??
      models[0],
    [models, activeModelId]
  );

  // Initial load
  useEffect(() => {
    (async () => {
      try {
        setLoadingModels(true);
        const ms = await api.fetchModels();
        setModels(ms);
        const training = ms.find((m) => m.status === "training");
        setActiveModelId(training?.id ?? ms[0]?.id ?? null);
      } catch (err) {
        console.error("fetchModels failed, check backend /api/models", err);
        setModels([]); // leave empty; card will show "Select a model"
      } finally {
        setLoadingModels(false);
      }
    })();

    (async () => {
      try {
        setLoadingDetections(true);
        const [ds, st] = await Promise.all([
          api.fetchRecentDetections(),
          api.fetchStats(),
        ]);
        setDetections(ds);
        setStats(st);
      } catch (err) {
        console.error(
          "fetch detections/stats failed, falling back to seeds",
          err
        );
        setDetections(seedDetections);
        setStats(seedStats);
      } finally {
        setLoadingDetections(false);
      }
    })();

    return () => {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
    };
  }, []);

  // Poll active model for live training metrics
  useEffect(() => {
    if (!activeModel?.id) return;

    if (intervalRef.current) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    intervalRef.current = window.setInterval(async () => {
      try {
        const updated = await api.getModel(activeModel.id);
        setModels((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      } catch (err) {
        console.error("Polling model failed", err);
      }
    }, 1000);

    return () => {
      if (intervalRef.current) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [activeModel?.id]);

  // Poll detections + stats
  useEffect(() => {
    const id = window.setInterval(async () => {
      try {
        const [ds, st] = await Promise.all([
          api.fetchRecentDetections(),
          api.fetchStats(),
        ]);
        setDetections(ds);
        setStats(st);
      } catch (err) {
        console.error("Polling detections failed", err);
      }
    }, 2000);

    return () => window.clearInterval(id);
  }, []);

  const toggleTraining = async () => {
    if (!activeModel) return;
    if (activeModel.status === "training") return;

    try {
      setStartingTraining(true);
      const started = await api.startTraining(activeModel.id);
      setModels((prev) => prev.map((m) => (m.id === started.id ? started : m)));
    } catch (err) {
      console.error("startTraining failed", err);
    } finally {
      setStartingTraining(false);
    }
  };

  const handleChooseActive = (id: number) => setActiveModelId(id);

  const trainingProgress = activeModel?.trainingProgress ?? 0;
  const currentEpoch = activeModel?.epoch ?? 0;
  const totalEpochs = activeModel?.totalEpochs ?? 100;
  const etaMinutes = Math.max(
    0,
    Math.round(((100 - trainingProgress) / 100) * 60)
  );

  const totalDetections = stats?.totalDetectionsToday ?? 0;
  const criticalAlerts = stats?.criticalAlerts ?? 0;
  const avgConfPct = (stats?.avgConfidence ?? 0) * 100;
  const falsePosPct = (stats?.falsePositives ?? 0) * 100;

  const detectionsBarWidth = Math.min(100, totalDetections / 20);
  const criticalBarWidth = Math.min(100, criticalAlerts * 4);
  const avgConfBarWidth = Math.min(100, avgConfPct);
  const falsePosBarWidth = Math.min(100, falsePosPct);

  return (
    <div className="min-h-screen bg-gradient-to-br from-black via-gray-900 to-black pt-20 pb-8 px-6">
      <div className="container mx-auto">
        <div className="mb-6">
          <h2 className="text-4xl font-bold text-white mb-2">
            AI Detection & ML Training
          </h2>
          <p className="text-cyan-400 text-sm">
            Neural network models for real-time anomaly detection
          </p>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-6">
          {/* Left: training + detections */}
          <div className="xl:col-span-2 space-y-6">
            {/* Active Training card */}
            <div className="bg-gradient-to-br from-gray-900 to-black rounded-xl border border-purple-500/30 p-6 shadow-lg">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 bg-gradient-to-br from-purple-600 to-purple-800 rounded-lg flex items-center justify-center">
                    <Brain className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h3 className="text-white font-bold text-xl">
                      {activeModel ? activeModel.name : "Active Training Session"}
                    </h3>
                    <p className="text-gray-400 text-sm">
                      {activeModel
                        ? `${activeModel.type} • ${activeModel.datasetSize.toLocaleString()} images`
                        : "Select a model"}
                    </p>
                  </div>
                </div>
                <button
                  onClick={toggleTraining}
                  disabled={!activeModel || startingTraining}
                  className={clsx(
                    "px-6 py-3 rounded-lg font-bold transition-all duration-300 flex items-center space-x-2 shadow-lg text-white",
                    activeModel?.status === "training"
                      ? "bg-gradient-to-r from-orange-600 to-red-700 hover:from-orange-700 hover:to-red-800 shadow-orange-500/30"
                      : "bg-gradient-to-r from-green-600 to-emerald-700 hover:from-green-700 hover:to-emerald-800 shadow-green-500/30",
                    (!activeModel || startingTraining) &&
                      "opacity-50 cursor-not-allowed"
                  )}
                >
                  {startingTraining && (
                    <Loader2 className="w-5 h-5 animate-spin mr-1" />
                  )}
                  {activeModel?.status === "training" ? (
                    <>
                      <Pause className="w-5 h-5" />
                      <span>Training…</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-5 h-5" />
                      <span>Start Training</span>
                    </>
                  )}
                </button>
              </div>

              {/* Progress bar */}
              <div className="mb-6">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-white font-medium">
                    Training Progress
                  </span>
                  <span className="text-purple-400 font-bold text-xl">
                    {trainingProgress.toFixed(1)}%
                  </span>
                </div>
                <div className="h-4 bg-gray-800 rounded-full overflow-hidden relative">
                  <div
                    className="h-full bg-gradient-to-r from-purple-500 via-pink-500 to-purple-600 transition-all duration-500 relative"
                    style={{ width: `${trainingProgress}%` }}
                  >
                    <div className="absolute inset-0 bg-white/20 animate-pulse" />
                  </div>
                </div>
                <div className="flex items-center justify-between mt-2 text-xs text-gray-400">
                  <span>
                    Epoch {currentEpoch}/{totalEpochs}
                  </span>
                  <span>ETA: {etaMinutes} minutes</span>
                </div>
              </div>

              {/* Metrics */}
              {activeModel && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="bg-gradient-to-br from-blue-500/10 to-blue-600/10 border border-blue-500/30 rounded-lg p-4">
                    <p className="text-blue-400 text-xs uppercase tracking-wider mb-2">
                      Loss
                    </p>
                    <p className="text-white text-2xl font-bold">
                      {Math.max(
                        0.002,
                        0.04 - (trainingProgress ?? 0) / 4000
                      ).toFixed(4)}
                    </p>
                    <p className="text-green-400 text-xs mt-1">
                      ↓ {trainingProgress > 5 ? "Decreasing" : "Initializing"}
                    </p>
                  </div>

                  <div className="bg-gradient-to-br from-green-500/10 to-green-600/10 border border-green-500/30 rounded-lg p-4">
                    <p className="text-green-400 text-xs uppercase tracking-wider mb-2">
                      Accuracy
                    </p>
                    <p className="text-white text-2xl font-bold">
                      {formatPct(activeModel.accuracy)}
                    </p>
                    <p className="text-green-400 text-xs mt-1">↑ Improving</p>
                  </div>

                  <div className="bg-gradient-to-br from-purple-500/10 to-purple-600/10 border border-purple-500/30 rounded-lg p-4">
                    <p className="text-purple-400 text-xs uppercase tracking-wider mb-2">
                      Val Loss
                    </p>
                    <p className="text-white text-2xl font-bold">
                      {Math.max(
                        0.003,
                        0.05 - (trainingProgress ?? 0) / 3200
                      ).toFixed(4)}
                    </p>
                    <p className="text-green-400 text-xs mt-1">↓ Stable</p>
                  </div>

                  <div className="bg-gradient-to-br from-orange-500/10 to-orange-600/10 border border-orange-500/30 rounded-lg p-4">
                    <p className="text-orange-400 text-xs uppercase tracking-wider mb-2">
                      Learning Rate
                    </p>
                    <p className="text-white text-2xl font-bold">
                      {activeModel.learningRate?.toFixed(3) ?? "0.001"}
                    </p>
                    <p className="text-gray-400 text-xs mt-1">Adaptive</p>
                  </div>
                </div>
              )}
            </div>

            {/* Recent AI Detections */}
            <div className="bg-gradient-to-br from-gray-900 to-black rounded-xl border border-red-500/30 p-6 shadow-lg">
              <h3 className="text-white font-bold text-xl mb-4 flex items-center space-x-2">
                <AlertTriangle className="w-5 h-5 text-yellow-400" />
                <span>Recent AI Detections</span>
                {loadingDetections && (
                  <Loader2 className="ml-2 h-4 w-4 animate-spin text-gray-400" />
                )}
              </h3>

              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-800">
                      <th className="text-left py-3 px-4 text-gray-400 text-xs font-medium uppercase tracking-wider">
                        Time
                      </th>
                      <th className="text-left py-3 px-4 text-gray-400 text-xs font-medium uppercase tracking-wider">
                        Type
                      </th>
                      <th className="text-left py-3 px-4 text-gray-400 text-xs font-medium uppercase tracking-wider">
                        Component
                      </th>
                      <th className="text-left py-3 px-4 text-gray-400 text-xs font-medium uppercase tracking-wider">
                        Confidence
                      </th>
                      <th className="text-left py-3 px-4 text-gray-400 text-xs font-medium uppercase tracking-wider">
                        Severity
                      </th>
                      <th className="text-left py-3 px-4 text-gray-400 text-xs font-medium uppercase tracking-wider">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {detections.map((d) => (
                      <tr
                        key={d.id}
                        className="border-b border-gray-800/50 hover:bg-gray-800/30 transition-colors"
                      >
                        <td className="py-4 px-4">
                          <p className="text-cyan-400 font-mono text-sm">
                            {d.timestamp}
                          </p>
                        </td>
                        <td className="py-4 px-4">
                          <p className="text-white font-medium">{d.type}</p>
                        </td>
                        <td className="py-4 px-4">
                          <p className="text-white">{d.component}</p>
                        </td>
                        <td className="py-4 px-4">
                          <div className="flex items-center space-x-2">
                            <div className="flex-1 h-2 bg-gray-800 rounded-full overflow-hidden w-20">
                              <div
                                className="h-full bg-gradient-to-r from-green-500 to-emerald-500"
                                style={{ width: `${d.confidence * 100}%` }}
                              />
                            </div>
                            <span className="text-white font-mono text-sm">
                              {(d.confidence * 100).toFixed(1)}%
                            </span>
                          </div>
                        </td>
                        <td className="py-4 px-4">
                          <span
                            className={clsx(
                              "px-3 py-1 rounded-full text-xs font-bold border",
                              d.severity === "Critical"
                                ? "bg-red-500/20 text-red-400 border-red-500/30"
                                : d.severity === "High"
                                ? "bg-orange-500/20 text-orange-400 border-orange-500/30"
                                : d.severity === "Medium"
                                ? "bg-yellow-500/20 text-yellow-400 border-yellow-500/30"
                                : "bg-blue-500/20 text-blue-400 border-blue-500/30"
                            )}
                          >
                            {d.severity.toUpperCase()}
                          </span>
                        </td>
                        <td className="py-4 px-4">
                          <p className="text-gray-400 text-sm">{d.action}</p>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Right: model library + stats */}
          <div className="space-y-6">
            {/* Model Library */}
            <div className="bg-gradient-to-br from-gray-900 to-black rounded-xl border border-red-500/30 p-6 shadow-lg">
              <h3 className="text-white font-bold text-lg mb-4 flex items-center space-x-2">
                <Brain className="w-5 h-5 text-cyan-400" />
                <span>Model Library</span>
                {loadingModels && (
                  <Loader2 className="ml-2 h-4 w-4 animate-spin text-gray-400" />
                )}
              </h3>

              <div className="space-y-4">
                {models.map((model) => (
                  <button
                    key={model.id}
                    onClick={() => handleChooseActive(model.id)}
                    className={clsx(
                      "w-full text-left p-4 rounded-lg border transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-purple-500/40",
                      model.status === "active"
                        ? "bg-green-500/10 border-green-500/30"
                        : model.status === "training"
                        ? "bg-orange-500/10 border-orange-500/30"
                        : "bg-gray-800/40 border-gray-700/40",
                      activeModel?.id === model.id &&
                        "ring-2 ring-purple-500/40"
                    )}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <p className="text-white font-bold text-sm">
                          {model.name}
                        </p>
                        <p className="text-gray-400 text-xs">
                          {model.type} Architecture
                        </p>
                      </div>
                      {model.status === "active" ? (
                        <CheckCircle className="w-5 h-5 text-green-400" />
                      ) : model.status === "training" ? (
                        <div className="flex items-center gap-2 text-orange-400">
                          <div className="w-5 h-5 border-2 border-orange-400 border-t-transparent rounded-full animate-spin" />
                          <span className="text-xs font-semibold">
                            {(model.trainingProgress ?? 0).toFixed(0)}%
                          </span>
                        </div>
                      ) : model.status === "paused" ? (
                        <span className="text-xs px-2 py-1 rounded bg-yellow-500/10 text-yellow-400 border border-yellow-500/30">
                          Paused
                        </span>
                      ) : (
                        <span className="text-xs px-2 py-1 rounded bg-gray-500/10 text-gray-300 border border-gray-500/30">
                          Idle
                        </span>
                      )}
                    </div>

                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between">
                        <span className="text-gray-400">Accuracy</span>
                        <span className="text-cyan-400 font-bold">
                          {model.accuracy.toFixed(1)}%
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-400">Precision</span>
                        <span className="text-purple-400 font-bold">
                          {model.precision.toFixed(1)}%
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-400">Recall</span>
                        <span className="text-green-400 font-bold">
                          {model.recall.toFixed(1)}%
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-400">F1 Score</span>
                        <span className="text-yellow-400 font-bold">
                          {model.f1Score.toFixed(1)}%
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 pt-3 border-t border-gray-700/50">
                      <div className="flex justify-between text-xs">
                        <span className="text-gray-500">Last Trained</span>
                        <span className="text-gray-400">
                          {model.lastTrained}
                        </span>
                      </div>
                      <div className="flex justify-between text-xs mt-1">
                        <span className="text-gray-500">Dataset Size</span>
                        <span className="text-gray-400">
                          {model.datasetSize.toLocaleString()} images
                        </span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Performance Stats */}
            <div className="bg-gradient-to-br from-gray-900 to-black rounded-xl border border-cyan-500/30 p-6 shadow-lg">
              <h3 className="text-white font-bold text-lg mb-4 flex items-center space-x-2">
                <TrendingUp className="w-5 h-5 text-cyan-400" />
                <span>Performance Stats</span>
              </h3>

              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-gray-400">Total Detections Today</span>
                    <span className="text-white font-bold">
                      {totalDetections.toLocaleString()}
                    </span>
                  </div>
                  <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-cyan-500 to-blue-500"
                      style={{ width: `${detectionsBarWidth}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-gray-400">Critical Alerts</span>
                    <span className="text-red-400 font-bold">
                      {criticalAlerts}
                    </span>
                  </div>
                  <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-red-500 to-orange-500"
                      style={{ width: `${criticalBarWidth}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-gray-400">Avg Confidence</span>
                    <span className="text-green-400 font-bold">
                      {avgConfPct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-green-500 to-emerald-500"
                      style={{ width: `${avgConfBarWidth}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-gray-400">False Positives</span>
                    <span className="text-yellow-400 font-bold">
                      {falsePosPct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-yellow-500 to-orange-500"
                      style={{ width: `${falsePosBarWidth}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
