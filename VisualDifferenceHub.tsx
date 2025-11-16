import { useEffect, useMemo, useState, type CSSProperties } from "react";
import {
  Eye,
  Upload,
  Zap,
  TrendingUp,
  AlertCircle,
  CheckCircle,
  Loader2,
} from "lucide-react";

// --------------------------------------------------
// Backend base (match your FastAPI server)
// --------------------------------------------------
const BACKEND_BASE = "http://127.0.0.1:8001";
const API_BASE = `${BACKEND_BASE}/api`;

// ---------- Types aligned with backend (tolerant) ----------

type InspectionStatus =
  | "NORMAL"
  | "WARNING"
  | "CRITICAL"
  | "normal"
  | "warning"
  | "critical";

type AnalysisState = "pending" | "running" | "done" | "error";

type InspectionSummary = {
  id: string | number;
  title: string;
  subsystem: string;
  createdAt: string;
  status: InspectionStatus;
  diffScore: number;
};

type Anomaly = {
  type: string; // "Crack" | "Debris" | "Wear" | etc
  confidence: number; // 0-1
  bbox?: [number, number, number, number] | null; // [x, y, w, h] OR YOLO normalised centre/w/h
};

type InspectionDetail = {
  id: string | number;
  title: string;
  subsystem: string;
  component?: string | null;
  createdAt: string;
  status: InspectionStatus;
  diffScore: number;
  baselineImageUrl?: string;
  currentImageUrl?: string;
  anomalyCount: number;
  anomalies: Anomaly[];
  analysisStatus: AnalysisState;
};

type NewInspectionForm = {
  title: string;
  subsystem: string;
  component: string;
  baselineFile: File | null;
  currentFile: File | null;
};

// ---------- Small helpers ----------

function clsx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

function formatTime(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function formatDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString();
}

function statusPillClasses(status?: InspectionStatus) {
  const normalized = (status || "").toString().toUpperCase();
  switch (normalized) {
    case "NORMAL":
      return "bg-green-500/20 text-green-300 border-green-500/40";
    case "WARNING":
      return "bg-yellow-500/20 text-yellow-300 border-yellow-500/40";
    case "CRITICAL":
      return "bg-red-500/20 text-red-300 border-red-500/40";
    default:
      return "bg-gray-500/20 text-gray-300 border-gray-500/40";
  }
}

function severityFromAnomaly(
  a: Anomaly,
  diffScore: number
): "Critical" | "High" | "Medium" {
  const c = a.confidence;
  if (c > 0.85 && diffScore >= 30) return "Critical";
  if (c > 0.7) return "High";
  return "Medium";
}

// safely turn any path into a usable image URL
function resolveImageUrl(path?: string) {
  if (!path) return "";
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  if (path.startsWith("/")) return `${BACKEND_BASE}${path}`;
  return `${BACKEND_BASE}/${path}`;
}

// ---------- API abstraction ----------

const api = {
  async listInspections(): Promise<InspectionSummary[]> {
    const res = await fetch(`${API_BASE}/inspections`);
    if (!res.ok) throw new Error("Failed to fetch inspections");

    const raw = await res.json();
    if (!Array.isArray(raw)) return [];

    const list: InspectionSummary[] = raw.map((i: any) => ({
      id: i.id,
      title: i.title ?? i.name ?? "Untitled inspection",
      subsystem: i.subsystem ?? i.component ?? "Unknown subsystem",
      createdAt: i.createdAt ?? i.date ?? new Date().toISOString(),
      status: (i.status ?? "NORMAL") as InspectionStatus,
      diffScore: i.diffScore ?? i.differenceScore ?? 0,
    }));

    return list;
  },

  async getInspection(id: string | number): Promise<InspectionDetail> {
    const res = await fetch(`${API_BASE}/inspections/${id}`);
    if (!res.ok) throw new Error("Failed to fetch inspection");
    const data = await res.json();

    const baselinePath: string | undefined =
      data.baselineImageUrl ?? data.beforeImage ?? data.baseline ?? undefined;
    const currentPath: string | undefined =
      data.currentImageUrl ?? data.afterImage ?? data.current ?? undefined;

    const anomalies: Anomaly[] = Array.isArray(data.anomalies)
      ? data.anomalies
      : [];

    return {
      id: data.id,
      title: data.title ?? data.name ?? "Untitled inspection",
      subsystem: data.subsystem ?? data.component ?? "Unknown subsystem",
      component: data.component ?? null,
      createdAt: data.createdAt ?? data.date ?? new Date().toISOString(),
      status: (data.status ?? "NORMAL") as InspectionStatus,
      diffScore: data.diffScore ?? data.differenceScore ?? 0,
      baselineImageUrl: baselinePath,
      currentImageUrl: currentPath,
      anomalyCount: data.anomalyCount ?? anomalies.length,
      anomalies,
      analysisStatus: (data.analysisStatus ?? "done") as AnalysisState,
    };
  },

  async createInspection(form: NewInspectionForm): Promise<InspectionDetail> {
    const fd = new FormData();
    fd.append("title", form.title);
    fd.append("subsystem", form.subsystem);
    if (form.component) fd.append("component", form.component);
    if (!form.baselineFile || !form.currentFile) {
      throw new Error("Missing baseline/current files");
    }
    fd.append("baseline", form.baselineFile);
    fd.append("current", form.currentFile);

    const res = await fetch(`${API_BASE}/inspections`, {
      method: "POST",
      body: fd,
    });

    if (!res.ok) {
      const text = await res.text();
      console.error("API error:", text);
      throw new Error("Failed to create inspection");
    }

    const data = await res.json();
    return api.getInspection(data.id);
  },
};

// ---------- Component ----------

export default function VisualDifferenceHub() {
  const [inspections, setInspections] = useState<InspectionSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | number | null>(null);
  const [active, setActive] = useState<InspectionDetail | null>(null);

  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [showModal, setShowModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<NewInspectionForm>({
    title: "",
    subsystem: "",
    component: "",
    baselineFile: null,
    currentFile: null,
  });

  const [pollHandle, setPollHandle] = useState<number | null>(null);

  const selectedSummary = useMemo(
    () => inspections.find((i) => i.id === selectedId) ?? inspections[0],
    [inspections, selectedId]
  );

  // Initial load of inspection list
  useEffect(() => {
    (async () => {
      try {
        setLoadingList(true);
        const list = await api.listInspections();
        setInspections(list);
        if (list.length > 0) {
          setSelectedId(list[0].id);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingList(false);
      }
    })();
  }, []);

  // Load detail when selection changes
  useEffect(() => {
    if (!selectedSummary) return;

    (async () => {
      try {
        setLoadingDetail(true);
        const detail = await api.getInspection(selectedSummary.id);
        setActive(detail);

        if (
          detail.analysisStatus !== "done" &&
          detail.analysisStatus !== "error"
        ) {
          if (pollHandle) window.clearInterval(pollHandle);
          const handle = window.setInterval(async () => {
            try {
              const updated = await api.getInspection(selectedSummary.id);
              setActive(updated);
              if (
                updated.analysisStatus === "done" ||
                updated.analysisStatus === "error"
              ) {
                window.clearInterval(handle);
                setPollHandle(null);
              }
            } catch (err) {
              console.error("Polling inspection failed", err);
            }
          }, 2000);
          setPollHandle(handle);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingDetail(false);
      }
    })();

    return () => {
      if (pollHandle) {
        window.clearInterval(pollHandle);
        setPollHandle(null);
      }
    };
  }, [selectedSummary?.id]);

  const handleCreate = async () => {
    if (
      !form.title ||
      !form.subsystem ||
      !form.baselineFile ||
      !form.currentFile
    )
      return;
    try {
      setCreating(true);
      const created = await api.createInspection(form);

      const list = await api.listInspections();
      setInspections(list);
      setSelectedId(created.id);
      setShowModal(false);

      setForm({
        title: "",
        subsystem: "",
        component: "",
        baselineFile: null,
        currentFile: null,
      });
    } catch (err) {
      console.error("Create inspection failed:", err);
    } finally {
      setCreating(false);
    }
  };

  const current = active;

  const diffPercent = current?.diffScore ?? 0;
  const diffWidth = Math.min(100, diffPercent);

  const anomaliesWithSeverity =
    current?.anomalies.map((a) => ({
      ...a,
      severity: severityFromAnomaly(a, diffPercent),
    })) ?? [];

  // --- Heatmap helper data ---
  const anomaliesWithBBox: Anomaly[] =
    current?.anomalies.filter((a) => a.bbox && a.bbox.length === 4) ?? [];
  const globalAnomalies: Anomaly[] =
    current?.anomalies.filter((a) => !a.bbox || a.bbox.length !== 4) ?? [];

  // Pixel-space image bounds (for bbox like 779,494,181,181 etc)
  let pixelImgW = 0;
  let pixelImgH = 0;
  anomaliesWithBBox.forEach((a) => {
    if (!a.bbox) return;
    const [bx, by, bw, bh] = a.bbox;
    const isNormalized = [bx, by, bw, bh].every((v) => v > 0 && v <= 1);
    if (isNormalized) return;
    pixelImgW = Math.max(pixelImgW, bx + bw);
    pixelImgH = Math.max(pixelImgH, by + bh);
  });

  const hasHeatmap =
    !!current &&
    current.currentImageUrl &&
    (anomaliesWithBBox.length > 0 || globalAnomalies.length > 0);

  return (
    <div className="min-h-screen bg-gradient-to-br from-black via-gray-900 to-black pt-20 pb-8 px-6">
      <div className="container mx-auto">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h2 className="text-4xl font-bold text-white mb-2">
              Visual Difference Hub
            </h2>
            <p className="text-cyan-400 text-sm">
              AI-powered before/after comparison & anomaly analysis
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
          {/* Left: Inspection list */}
          <div className="xl:col-span-1 space-y-4">
            <div className="bg-gradient-to-br from-gray-900 to-black rounded-xl border border-red-500/30 p-4 shadow-lg">
              <h3 className="text-white font-bold mb-4 flex items-center space-x-2">
                <Eye className="w-5 h-5 text-cyan-400" />
                <span>Inspections</span>
                {loadingList && (
                  <Loader2 className="w-4 h-4 ml-2 text-gray-400 animate-spin" />
                )}
              </h3>
              <div className="space-y-2 max-h-[480px] overflow-y-auto pr-1">
                {inspections.map((inspection) => (
                  <button
                    key={inspection.id}
                    onClick={() => setSelectedId(inspection.id)}
                    className={clsx(
                      "w-full text-left p-3 rounded-lg transition-all duration-300 border",
                      selectedSummary?.id === inspection.id
                        ? "bg-gradient-to-r from-red-600 to-red-700 shadow-lg shadow-red-500/30 border-red-500/60"
                        : "bg-gray-800/50 hover:bg-gray-800 border-gray-700/60"
                    )}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-white text-sm font-medium truncate">
                        {inspection.subsystem}
                      </p>
                      {String(inspection.status).toLowerCase() ===
                        "critical" ||
                      String(inspection.status).toUpperCase() ===
                        "CRITICAL" ? (
                        <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
                      ) : (
                        <CheckCircle className="w-4 h-4 text-green-400 flex-shrink-0" />
                      )}
                    </div>
                    <p className="text-gray-400 text-xs truncate">
                      {inspection.title}
                    </p>
                    <div className="mt-2 flex items-center justify-between text-xs">
                      <span className="text-gray-500">
                        {formatTime(inspection.createdAt)}
                      </span>
                      <span
                        className={clsx(
                          "font-bold",
                          inspection.diffScore > 30
                            ? "text-red-400"
                            : inspection.diffScore > 10
                            ? "text-yellow-400"
                            : "text-green-400"
                        )}
                      >
                        Δ {inspection.diffScore.toFixed(1)}%
                      </span>
                    </div>
                  </button>
                ))}
                {!loadingList && inspections.length === 0 && (
                  <p className="text-gray-500 text-sm">
                    No inspections yet. Create one using the button below.
                  </p>
                )}
              </div>
            </div>

            <button
              onClick={() => setShowModal(true)}
              className="w-full bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-700 hover:to-blue-700 text-white font-bold py-3 rounded-lg transition-all duration-300 flex items-center justify-center space-x-2 shadow-lg shadow-cyan-500/30"
            >
              <Upload className="w-5 h-5" />
              <span>New Inspection</span>
            </button>
          </div>

          {/* Right: Main visual diff panel */}
          <div className="xl:col-span-3 space-y-6">
            <div className="bg-gradient-to-br from-gray-900 to-black rounded-xl border border-red-500/30 p-6 shadow-lg min-h-[420px]">
              {current ? (
                <>
                  {/* Header row */}
                  <div className="flex items-center justify-between mb-6">
                    <div>
                      <h3 className="text-white font-bold text-2xl">
                        {current.title}
                      </h3>
                      <p className="text-gray-400 text-sm">
                        {current.component || current.subsystem}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        {formatDate(current.createdAt)} •{" "}
                        {formatTime(current.createdAt)}
                      </p>
                    </div>
                    <div
                      className={clsx(
                        "px-4 py-2 rounded-lg font-bold border text-xs sm:text-sm",
                        statusPillClasses(current.status)
                      )}
                    >
                      {String(current.status).toUpperCase()}
                    </div>
                  </div>

                  {/* Before / After images - FULL SIZE */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                    {/* Before */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-cyan-400 text-sm font-bold uppercase tracking-wider">
                          Before
                        </p>
                        <span className="text-xs text-gray-500">
                          Baseline State
                        </span>
                      </div>
                      <div className="relative w-full h-[260px] sm:h-[320px] lg:h-[360px] rounded-lg overflow-hidden border-2 border-cyan-500/30 shadow-lg shadow-cyan-500/20 bg-black">
                        {current.baselineImageUrl ? (
                          <img
                            src={resolveImageUrl(current.baselineImageUrl)}
                            alt="Before"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-gray-500 text-xs">
                            No baseline image
                          </div>
                        )}
                        <div className="absolute top-2 left-2 bg-black/80 backdrop-blur-md px-3 py-1 rounded-lg">
                          <span className="text-cyan-400 text-xs font-bold">
                            BASELINE
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* After with anomaly overlay */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-red-400 text-sm font-bold uppercase tracking-wider">
                          After
                        </p>
                        <span className="text-xs text-gray-500">
                          {formatDate(current.createdAt)}{" "}
                          {formatTime(current.createdAt)}
                        </span>
                      </div>
                      <div className="relative w-full h-[260px] sm:h-[320px] lg:h-[360px] rounded-lg overflow-hidden border-2 border-red-500/30 shadow-lg shadow-red-500/20 bg-black">
                        {current.currentImageUrl ? (
                          <>
                            <img
                              src={resolveImageUrl(current.currentImageUrl)}
                              alt="After"
                              className="w-full h-full object-cover"
                            />

                            <div className="absolute inset-0 bg-gradient-to-br from-red-500/5 via-transparent to-purple-500/10 pointer-events-none" />

                            {anomaliesWithBBox.map((a, idx) => {
                              const [bx, by, bw, bh] = a.bbox as [
                                number,
                                number,
                                number,
                                number
                              ];
                              const isNormalized = [bx, by, bw, bh].every(
                                (v) => v > 0 && v <= 1
                              );

                              let style: CSSProperties;

                              if (isNormalized) {
                                const left = Math.max(
                                  0,
                                  (bx - bw / 2) * 100
                                );
                                const top = Math.max(
                                  0,
                                  (by - bh / 2) * 100
                                );
                                const width = Math.min(
                                  100 - left,
                                  bw * 100
                                );
                                const height = Math.min(
                                  100 - top,
                                  bh * 100
                                );
                                style = {
                                  left: `${left}%`,
                                  top: `${top}%`,
                                  width: `${width}%`,
                                  height: `${height}%`,
                                };
                              } else if (pixelImgW > 0 && pixelImgH > 0) {
                                const left = (bx / pixelImgW) * 100;
                                const top = (by / pixelImgH) * 100;
                                const width = (bw / pixelImgW) * 100;
                                const height = (bh / pixelImgH) * 100;
                                style = {
                                  left: `${left}%`,
                                  top: `${top}%`,
                                  width: `${width}%`,
                                  height: `${height}%`,
                                };
                              } else {
                                style = {
                                  left: "25%",
                                  top: "25%",
                                  width: "50%",
                                  height: "50%",
                                };
                              }

                              const typeLower = (a.type || "").toLowerCase();
                              const isCrackOrDebris =
                                typeLower === "crack" ||
                                typeLower === "debris";

                              return (
                                <div
                                  key={idx}
                                  className={clsx(
                                    "absolute pointer-events-none",
                                    isCrackOrDebris
                                      ? "border-4 border-red-500 shadow-[0_0_20px_rgba(239,68,68,0.9)]"
                                      : "border-2 border-orange-400 shadow-[0_0_12px_rgba(251,146,60,0.8)]"
                                  )}
                                  style={style}
                                >
                                  <div
                                    className={clsx(
                                      "absolute -top-5 left-0 text-[10px] text-white px-1 rounded",
                                      isCrackOrDebris
                                        ? "bg-red-600/90"
                                        : "bg-orange-500/90"
                                    )}
                                  >
                                    {a.type}{" "}
                                    {(a.confidence * 100).toFixed(0)}%
                                  </div>
                                </div>
                              );
                            })}
                          </>
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-gray-500 text-xs">
                            No current image
                          </div>
                        )}

                        <div className="absolute top-2 left-2 bg-black/80 backdrop-blur-md px-3 py-1 rounded-lg">
                          <span className="text-red-400 text-xs font-bold">
                            CURRENT
                          </span>
                        </div>

                        {current.anomalyCount > 0 && (
                          <div className="absolute top-2 right-2 bg-yellow-500/20 backdrop-blur-md px-3 py-1 rounded-lg border border-yellow-500/30">
                            <span className="text-yellow-400 text-xs font-bold">
                              {current.anomalyCount}{" "}
                              {current.anomalyCount === 1
                                ? "ANOMALY"
                                : "ANOMALIES"}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Difference Score */}
                  <div className="mb-6 bg-gradient-to-r from-red-500/10 to-orange-500/10 border border-red-500/30 rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center space-x-2">
                        <TrendingUp className="w-5 h-5 text-red-400" />
                        <span className="text-white font-bold">
                          Difference Score
                        </span>
                      </div>
                      <span className="text-3xl font-bold text-red-400">
                        {diffPercent.toFixed(1)}%
                      </span>
                    </div>
                    <div className="h-3 bg-gray-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-red-500 to-orange-500 transition-all duration-500 shadow-lg shadow-red-500/50"
                        style={{ width: `${diffWidth}%` }}
                      />
                    </div>
                    <p className="text-xs text-gray-400 mt-1">
                      Combined pixel difference + model anomalies
                    </p>
                  </div>

                  {/* AI Visualization card – REAL-TIME HEATMAP */}
                  <div className="relative aspect-video rounded-lg overflow-hidden border-2 border-purple-500/40 shadow-lg shadow-purple-500/30 bg-black mb-6">
                    {/* Background image + subtle dark overlay */}
                    {current.currentImageUrl && (
                      <>
                        <img
                          src={resolveImageUrl(current.currentImageUrl)}
                          alt="Heatmap background"
                          className="absolute inset-0 w-full h-full object-cover opacity-45"
                        />
                        <div className="absolute inset-0 bg-gradient-to-br from-black/75 via-black/50 to-purple-950/60" />
                      </>
                    )}

                    {/* Heat blobs for ALL anomalies with bbox */}
                    {hasHeatmap &&
                      current.currentImageUrl &&
                      anomaliesWithBBox.map((a, idx) => {
                        const [bx, by, bw, bh] = a.bbox as [
                          number,
                          number,
                          number,
                          number
                        ];

                        const isNormalized = [bx, by, bw, bh].every(
                          (v) => v > 0 && v <= 1
                        );

                        let centerLeft: number;
                        let centerTop: number;
                        let sizePercent: number;

                        if (isNormalized) {
                          // YOLO: [x_center, y_center, w, h] in 0–1
                          centerLeft = bx * 100;
                          centerTop = by * 100;
                          const area = Math.max(bw * bh, 0.0005);
                          const base = Math.sqrt(area);
                          sizePercent = Math.max(
                            10,
                            Math.min(30, base * 120)
                          );
                        } else if (pixelImgW > 0 && pixelImgH > 0) {
                          // Pixel bbox -> relative centre & area
                          const cx = bx + bw / 2;
                          const cy = by + bh / 2;
                          centerLeft = (cx / pixelImgW) * 100;
                          centerTop = (cy / pixelImgH) * 100;
                          const area = (bw * bh) / (pixelImgW * pixelImgH);
                          const base = Math.sqrt(
                            Math.max(area, 0.0003)
                          );
                          sizePercent = Math.max(
                            8,
                            Math.min(28, base * 110)
                          );
                        } else {
                          centerLeft = 50;
                          centerTop = 50;
                          sizePercent = 18;
                        }

                        const typeLower = (a.type || "").toLowerCase();
                        const isCrackOrDebris =
                          typeLower === "crack" || typeLower === "debris";

                        const intensity = 0.6 + 0.4 * a.confidence; // scale alpha
                        const colorCenter = isCrackOrDebris
                          ? `rgba(239,68,68,${intensity})`
                          : `rgba(251,146,60,${intensity})`;
                        const colorMid = isCrackOrDebris
                          ? "rgba(239,68,68,0.18)"
                          : "rgba(251,146,60,0.14)";

                        const blobStyle: CSSProperties = {
                          left: `${centerLeft}%`,
                          top: `${centerTop}%`,
                          width: `${sizePercent}%`,
                          height: `${sizePercent}%`,
                          transform: "translate(-50%, -50%)",
                          background: `radial-gradient(circle, ${colorCenter} 0%, ${colorCenter} 20%, ${colorMid} 50%, rgba(0,0,0,0) 80%)`,
                          animationDelay: `${idx * 0.15}s`,
                        };

                        return (
                          <div
                            key={idx}
                            className="absolute rounded-full mix-blend-screen pointer-events-none animate-pulse"
                            style={blobStyle}
                          />
                        );
                      })}

                    {/* Big soft blob for global pattern-change anomalies */}
                    {hasHeatmap &&
                      globalAnomalies.length > 0 &&
                      current.currentImageUrl && (
                        <div
                          className="absolute rounded-full mix-blend-screen pointer-events-none animate-pulse"
                          style={{
                            left: "50%",
                            top: "50%",
                            width: "80%",
                            height: "80%",
                            transform: "translate(-50%, -50%)",
                            background:
                              "radial-gradient(circle, rgba(239,68,68,0.5) 0%, rgba(239,68,68,0.18) 40%, rgba(0,0,0,0) 80%)",
                          }}
                        />
                      )}

                    {/* Fallback static content if no anomalies */}
                    {!hasHeatmap && (
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <div className="text-center">
                          <Zap className="w-16 h-16 text-purple-400 mx-auto mb-4 animate-pulse" />
                          <p className="text-white font-bold text-lg">
                            AI Anomaly Overlay
                          </p>
                          <p className="text-purple-400 text-sm">
                            Red regions mark high-impact structural changes
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Header badges (always visible) */}
                    <div className="absolute top-0 left-0 right-0 flex justify-between p-4 pointer-events-none">
                      <div className="bg-black/80 backdrop-blur-md px-3 py-1 rounded-lg">
                        <span className="text-purple-400 text-xs font-bold">
                          ML CONFIDENCE:{" "}
                          {Math.min(
                            99.9,
                            diffPercent + (current.anomalyCount || 0) * 2
                          ).toFixed(1)}
                          %
                        </span>
                      </div>
                      <div className="flex space-x-2">
                        <div className="bg-blue-900/70 px-3 py-1 rounded-lg">
                          <span className="text-blue-200 text-xs font-bold">
                            LOW
                          </span>
                        </div>
                        <div className="bg-yellow-900/70 px-3 py-1 rounded-lg">
                          <span className="text-yellow-200 text-xs font-bold">
                            MEDIUM
                          </span>
                        </div>
                        <div className="bg-red-900/70 px-3 py-1 rounded-lg">
                          <span className="text-red-200 text-xs font-bold">
                            HIGH
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Detected Changes / Anomalies */}
                  <div className="bg-gradient-to-br from-gray-900 to-black rounded-xl border border-red-500/30 p-6 shadow-lg">
                    <h3 className="text-white font-bold text-xl mb-4 flex items-center space-x-2">
                      <AlertCircle className="w-5 h-5 text-yellow-400" />
                      <span>Detected Changes</span>
                    </h3>
                    <div className="space-y-3">
                      {anomaliesWithSeverity.length === 0 && (
                        <p className="text-gray-500 text-sm">
                          No anomalies were flagged by the models.
                        </p>
                      )}
                      {anomaliesWithSeverity.map((change: any, idx: number) => {
                        const severity = change.severity as
                          | "Critical"
                          | "High"
                          | "Medium";
                        const severityClass =
                          severity === "Critical"
                            ? "bg-red-500/10 border-red-500/30"
                            : severity === "High"
                            ? "bg-orange-500/10 border-orange-500/30"
                            : "bg-yellow-500/10 border-yellow-500/30";
                        const badgeClass =
                          severity === "Critical"
                            ? "bg-red-500/20 text-red-400"
                            : severity === "High"
                            ? "bg-orange-500/20 text-orange-400"
                            : "bg-yellow-500/20 text-yellow-400";
                        const locationText = change.bbox
                          ? `Localised region (${change.bbox.join(", ")})`
                          : "Global pattern change";

                        return (
                          <div
                            key={idx}
                            className={clsx(
                              "p-4 rounded-lg border flex flex-col sm:flex-row justify-between gap-3",
                              severityClass
                            )}
                          >
                            <div>
                              <p className="text-white font-bold">
                                {change.type}
                              </p>
                              <p className="text-gray-400 text-sm">
                                {locationText}
                              </p>
                            </div>
                            <div className="text-right">
                              <span
                                className={clsx(
                                  "px-3 py-1 rounded-full text-xs font-bold inline-block",
                                  badgeClass
                                )}
                              >
                                {severity.toUpperCase()}
                              </span>
                              <p className="text-red-400 text-lg font-bold mt-1">
                                {(change.confidence * 100).toFixed(1)}%
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : loadingDetail ? (
                <div className="w-full h-full flex items-center justify-center">
                  <Loader2 className="w-6 h-6 text-gray-400 animate-spin" />
                </div>
              ) : (
                <p className="text-gray-500 text-sm">
                  Select an inspection on the left or create a new one.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* New Inspection Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
          <div className="bg-gray-900 rounded-2xl border border-cyan-500/40 w-full max-w-xl p-6 shadow-2xl">
            <h3 className="text-white text-lg font-semibold mb-4">
              New Inspection
            </h3>

            <div className="space-y-3">
              <div>
                <label className="block text-xs text-gray-400 mb-1">
                  Title
                </label>
                <input
                  className="w-full rounded-lg bg-gray-800 border border-gray-700 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  value={form.title}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, title: e.target.value }))
                  }
                  placeholder="Front Wing Analysis"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">
                  Subsystem
                </label>
                <input
                  className="w-full rounded-lg bg-gray-800 border border-gray-700 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  value={form.subsystem}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, subsystem: e.target.value }))
                  }
                  placeholder="Front Wing Endplate"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">
                  Component (optional)
                </label>
                <input
                  className="w-full rounded-lg bg-gray-800 border border-gray-700 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  value={form.component}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, component: e.target.value }))
                  }
                  placeholder="Front Wing"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-gray-400 mb-1">
                    Baseline Image
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    className="w-full text-xs text-gray-300"
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        baselineFile: e.target.files?.[0] ?? null,
                      }))
                    }
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1">
                    Current Image
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    className="w-full text-xs text-gray-300"
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        currentFile: e.target.files?.[0] ?? null,
                      }))
                    }
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => setShowModal(false)}
                className="px-4 py-2 rounded-lg bg-gray-800 text-gray-200 text-sm hover:bg-gray-700"
                disabled={creating}
              >
                Cancel
              </button>
              <button
                onClick={handleCreate}
                disabled={
                  creating ||
                  !form.title ||
                  !form.subsystem ||
                  !form.baselineFile ||
                  !form.currentFile
                }
                className={clsx(
                  "px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2",
                  "bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-700 hover:to-blue-700 text-white",
                  (creating ||
                    !form.title ||
                    !form.subsystem ||
                    !form.baselineFile ||
                    !form.currentFile) &&
                    "opacity-60 cursor-not-allowed"
                )}
              >
                {creating && (
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                )}
                <span>{creating ? "Creating…" : "Create Inspection"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
