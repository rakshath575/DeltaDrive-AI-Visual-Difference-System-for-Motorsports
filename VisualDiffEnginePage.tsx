import { useState, useRef, useEffect } from "react";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  Maximize,
  AlertTriangle,
  Eye,
  Activity,
  Layers,
  TrendingUp,
  Zap,
  Gauge,
  Thermometer,
  Battery,
  Fuel,
  Circle,
} from "lucide-react";
import TelemetryChart from "./TelemetryChart";
import {
  alignTelemetryData,
  calculateSeveritySegments,
} from "../utils/telemetryDiff";

interface TelemetryDataPoint {
  timestamp: number;
  value: number;
}

interface TelemetryData {
  speed: TelemetryDataPoint[];
  throttle: TelemetryDataPoint[];
  brake: TelemetryDataPoint[];
  tyreTempFL: TelemetryDataPoint[];
  tyreTempFR: TelemetryDataPoint[];
  tyreTempRL: TelemetryDataPoint[];
  tyreTempRR: TelemetryDataPoint[];
  tyreWearFL: TelemetryDataPoint[];
  tyreWearFR: TelemetryDataPoint[];
  tyreWearRL: TelemetryDataPoint[];
  tyreWearRR: TelemetryDataPoint[];
  ers: TelemetryDataPoint[];
  fuel: TelemetryDataPoint[];
}

interface Event {
  timestamp: number;
  type: "visual" | "telemetry" | "combined";
  severity: "info" | "warning" | "critical";
  description: string;
  metric?: string;
}

/**
 * Events coming from the 3 AI models on the backend
 *  - model: which model produced it (maps to Event.type)
 */
interface AIModelEvent {
  model: "visual" | "telemetry" | "combined";
  severity: "info" | "warning" | "critical";
  description: string;
  metric?: string;
}

/**
 * Live telemetry message format from your telemetry backend.
 * You can sanitize / transform the raw F1 data on the backend
 * and only send derived / safe values here.
 */
interface LiveTelemetryMessage {
  timestamp: number; // ms from session start
  baseline?: Partial<Record<keyof TelemetryData, number>>;
  current?: Partial<Record<keyof TelemetryData, number>>;
  aiEvents?: AIModelEvent[];
}

const MAX_POINTS_PER_SERIES = 600; // keep only last N points per metric
const INITIAL_DURATION = 60000; // default 60s for UI before real data arrives

const createEmptyTelemetry = (): TelemetryData => ({
  speed: [],
  throttle: [],
  brake: [],
  tyreTempFL: [],
  tyreTempFR: [],
  tyreTempRL: [],
  tyreTempRR: [],
  tyreWearFL: [],
  tyreWearFR: [],
  tyreWearRL: [],
  tyreWearRR: [],
  ers: [],
  fuel: [],
});

/**
 * Push new values into telemetry series without mutating old state.
 * partial contains metricName -> value at this timestamp.
 */
const pushTelemetrySeries = (
  prev: TelemetryData,
  timestamp: number,
  partial?: Partial<Record<keyof TelemetryData, number>>
): TelemetryData => {
  if (!partial) return prev;

  const updated: TelemetryData = { ...prev };

  (Object.keys(partial) as (keyof TelemetryData)[]).forEach((key) => {
    const currentSeries = updated[key] ?? [];
    const nextSeries = [
      ...currentSeries,
      { timestamp, value: partial[key]! },
    ];
    // Keep only last MAX_POINTS_PER_SERIES points
    updated[key] = nextSeries.slice(
      Math.max(0, nextSeries.length - MAX_POINTS_PER_SERIES)
    );
  });

  return updated;
};

export default function VisualDiffEnginePage() {
  // Playback + UI state
  const [isPlaying, setIsPlaying] = useState(true); // start in live mode
  const [currentTime, setCurrentTime] = useState(0);
  const [volume, setVolume] = useState(80);
  const [eventFilter, setEventFilter] = useState<
    "all" | "visual" | "telemetry" | "combined"
  >("all");
  const [selectedMetrics, setSelectedMetrics] = useState<Set<string>>(
    new Set(["speed", "throttle", "brake", "tyreTempFL"])
  );

  // Real-time telemetry + events
  const [baselineTelemetry, setBaselineTelemetry] = useState<TelemetryData>(
    () => createEmptyTelemetry()
  );
  const [currentTelemetry, setCurrentTelemetry] = useState<TelemetryData>(
    () => createEmptyTelemetry()
  );
  const [allEvents, setAllEvents] = useState<Event[]>([]);
  const [timelineMax, setTimelineMax] = useState<number>(INITIAL_DURATION);

  // Refs
  const baselineVideoRef = useRef<HTMLVideoElement | null>(null);
  const currentVideoRef = useRef<HTMLVideoElement | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const isPlayingRef = useRef(isPlaying);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  // === REAL-TIME WS CONNECTION TO TELEMETRY BACKEND ===
  useEffect(() => {
    // Put your backend WS URL here or via Vite env
    const wsUrl =
      import.meta.env.VITE_TELEMETRY_WS_URL ||
      "ws://localhost:8020/ws/telemetry";

    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      console.log("[VisualDiffEngine] Telemetry WS connected");
      // Optionally send a "subscribe" message with sessionId / driver / track
      // ws.send(JSON.stringify({ type: "subscribe", sessionId: "abc123" }));
    };

    ws.onmessage = (event) => {
      try {
        const msg: LiveTelemetryMessage = JSON.parse(event.data);

        // Update telemetry series for baseline + current
        setBaselineTelemetry((prev) =>
          pushTelemetrySeries(prev, msg.timestamp, msg.baseline)
        );
        setCurrentTelemetry((prev) =>
          pushTelemetrySeries(prev, msg.timestamp, msg.current)
        );

        // Extend timeline as new data arrives
        setTimelineMax((prev) => Math.max(prev, msg.timestamp, INITIAL_DURATION));

        // Convert AI model outputs into UI events
        if (msg.aiEvents && msg.aiEvents.length > 0) {
          setAllEvents((prev) => {
            const next = [
              ...prev,
              ...msg.aiEvents.map<Event>((ev) => ({
                timestamp: msg.timestamp,
                type: ev.model, // visual | telemetry | combined
                severity: ev.severity,
                description: ev.description,
                metric: ev.metric,
              })),
            ];
            next.sort((a, b) => a.timestamp - b.timestamp);
            return next;
          });
        }

        // If we're in "live" mode, follow the latest timestamp
        setCurrentTime((prev) =>
          isPlayingRef.current ? msg.timestamp : prev
        );
      } catch (err) {
        console.error("[VisualDiffEngine] Bad telemetry message", err);
      }
    };

    ws.onerror = (err) => {
      console.error("[VisualDiffEngine] Telemetry WS error", err);
    };

    ws.onclose = () => {
      console.log("[VisualDiffEngine] Telemetry WS closed");
    };

    return () => {
      ws.close();
      wsRef.current = null;
    };
  }, []);

  const allMetrics = [
    { key: "speed", label: "Speed", unit: "km/h", color: "#22D3EE", icon: Gauge },
    { key: "throttle", label: "Throttle", unit: "%", color: "#10B981", icon: Zap },
    { key: "brake", label: "Brake", unit: "%", color: "#EF4444", icon: Circle },
    {
      key: "tyreTempFL",
      label: "Tyre Temp FL",
      unit: "°C",
      color: "#F59E0B",
      icon: Thermometer,
    },
    {
      key: "tyreTempFR",
      label: "Tyre Temp FR",
      unit: "°C",
      color: "#F59E0B",
      icon: Thermometer,
    },
    {
      key: "tyreTempRL",
      label: "Tyre Temp RL",
      unit: "°C",
      color: "#F59E0B",
      icon: Thermometer,
    },
    {
      key: "tyreTempRR",
      label: "Tyre Temp RR",
      unit: "°C",
      color: "#F59E0B",
      icon: Thermometer,
    },
    {
      key: "tyreWearFL",
      label: "Tyre Wear FL",
      unit: "%",
      color: "#8B5CF6",
      icon: Circle,
    },
    {
      key: "tyreWearFR",
      label: "Tyre Wear FR",
      unit: "%",
      color: "#8B5CF6",
      icon: Circle,
    },
    {
      key: "tyreWearRL",
      label: "Tyre Wear RL",
      unit: "%",
      color: "#8B5CF6",
      icon: Circle,
    },
    {
      key: "tyreWearRR",
      label: "Tyre Wear RR",
      unit: "%",
      color: "#8B5CF6",
      icon: Circle,
    },
    { key: "ers", label: "ERS Charge", unit: "%", color: "#EC4899", icon: Battery },
    { key: "fuel", label: "Fuel Level", unit: "kg", color: "#06B6D4", icon: Fuel },
  ];

  const filteredEvents = allEvents.filter(
    (event) => eventFilter === "all" || event.type === eventFilter
  );

  const handlePlayPause = () => {
    // In this real-time mode, Play = follow live,
    // Pause = freeze the pointer (data still accumulates in the background)
    setIsPlaying((prev) => !prev);
  };

  const handleSeek = (time: number) => {
    const clamped = Math.max(0, Math.min(time, timelineMax));
    setCurrentTime(clamped);
  };

  const handleSkipBack = () => {
    handleSeek(currentTime - 5000);
  };

  const handleSkipForward = () => {
    handleSeek(currentTime + 5000);
  };

  const handleEventClick = (timestamp: number) => {
    setIsPlaying(false); // jumping to an event = review mode
    handleSeek(timestamp);
  };

  const handleMetricToggle = (metricKey: string) => {
    const newSelected = new Set(selectedMetrics);
    if (newSelected.has(metricKey)) {
      if (newSelected.size > 1) {
        newSelected.delete(metricKey);
      }
    } else {
      newSelected.add(metricKey);
    }
    setSelectedMetrics(newSelected);
  };

  const formatTime = (ms: number) => {
    const seconds = Math.floor(ms / 1000);
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    const millis = Math.floor((ms % 1000) / 10);
    return `${mins}:${secs.toString().padStart(2, "0")}.${millis
      .toString()
      .padStart(2, "0")}`;
  };

  return (
    <div className="min-h-screen carbon-fiber pt-20 pb-8 px-6">
      <div className="container mx-auto max-w-[2000px]">
        <div className="mb-6">
          <h2 className="text-4xl font-black text-white mb-2">
            Visual Diff Engine{" "}
            <span className="text-cyan-400">+ Telemetry AI Co-Pilot</span>
          </h2>
          <p className="text-gray-400 text-sm">
            Real-time synchronized video & telemetry with multi-model AI
            deviation analysis
          </p>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Left side: video + charts */}
          <div className="xl:col-span-8 space-y-6">
            {/* Video comparison */}
            <div className="carbon-fiber rounded-2xl border-2 border-red-500/30 p-6 shadow-2xl">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-white font-black text-xl flex items-center space-x-2">
                  <Eye className="w-5 h-5 text-cyan-400" />
                  <span>Video Comparison</span>
                </h3>
                <div className="flex items-center space-x-2">
                  <div className="px-3 py-1 bg-cyan-500/20 border border-cyan-500/30 rounded-lg">
                    <span className="text-cyan-400 text-xs font-bold">
                      BASELINE
                    </span>
                  </div>
                  <div className="px-3 py-1 bg-red-500/20 border border-red-500/30 rounded-lg">
                    <span className="text-red-400 text-xs font-bold">
                      CURRENT
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-4">
                {/* Baseline video placeholder */}
                <div className="relative aspect-video bg-black rounded-xl overflow-hidden border-2 border-cyan-500/40 shadow-lg shadow-cyan-500/20">
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="text-center">
                      <Eye className="w-16 h-16 text-cyan-400 mx-auto mb-2 opacity-40" />
                      <p className="text-cyan-400 text-sm font-bold">
                        BASELINE VIDEO
                      </p>
                      <p className="text-gray-500 text-xs">Lap Reference</p>
                    </div>
                  </div>
                  <div className="absolute top-2 left-2 bg-black/80 backdrop-blur-md px-3 py-1 rounded-lg">
                    <span className="text-cyan-400 text-xs font-bold">
                      {formatTime(currentTime)}
                    </span>
                  </div>
                </div>

                {/* Current video placeholder + alert tag */}
                <div className="relative aspect-video bg-black rounded-xl overflow-hidden border-2 border-red-500/40 shadow-lg shadow-red-500/20">
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="text-center">
                      <Eye className="w-16 h-16 text-red-400 mx-auto mb-2 opacity-40" />
                      <p className="text-red-400 text-sm font-bold">
                        CURRENT VIDEO
                      </p>
                      <p className="text-gray-500 text-xs">Live Session</p>
                    </div>
                  </div>
                  <div className="absolute top-2 left-2 bg-black/80 backdrop-blur-md px-3 py-1 rounded-lg">
                    <span className="text-red-400 text-xs font-bold">
                      {formatTime(currentTime)}
                    </span>
                  </div>
                  {filteredEvents
                    .filter((e) => Math.abs(e.timestamp - currentTime) < 1000)
                    .map((event, idx) => (
                      <div
                        key={idx}
                        className={`absolute top-2 right-2 px-3 py-1 rounded-lg backdrop-blur-md ${
                          event.severity === "critical"
                            ? "bg-red-500/30 border border-red-500/50"
                            : event.severity === "warning"
                            ? "bg-yellow-500/30 border border-yellow-500/50"
                            : "bg-cyan-500/30 border border-cyan-500/50"
                        }`}
                      >
                        <AlertTriangle className="w-4 h-4 text-white inline mr-1" />
                        <span className="text-white text-xs font-bold">
                          {event.type.toUpperCase()}
                        </span>
                      </div>
                    ))}
                </div>
              </div>

              {/* Timeline scrubber */}
              <div className="mb-4">
                <div className="relative h-12 bg-gray-900 rounded-lg overflow-hidden border border-gray-700">
                  <div
                    className="absolute top-0 left-0 h-full bg-gradient-to-r from-cyan-500/20 to-red-500/20"
                    style={{
                      width: `${
                        timelineMax > 0
                          ? (currentTime / timelineMax) * 100
                          : 0
                      }%`,
                    }}
                  ></div>

                  {filteredEvents.map((event, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleEventClick(event.timestamp)}
                      className={`absolute top-0 h-full w-1 hover:w-2 transition-all cursor-pointer ${
                        event.severity === "critical"
                          ? "bg-red-500"
                          : event.severity === "warning"
                          ? "bg-yellow-500"
                          : "bg-cyan-500"
                      }`}
                      style={{
                        left: `${
                          timelineMax > 0
                            ? (event.timestamp / timelineMax) * 100
                            : 0
                        }%`,
                      }}
                      title={event.description}
                    />
                  ))}

                  <input
                    type="range"
                    min="0"
                    max={timelineMax}
                    value={currentTime}
                    onChange={(e) => handleSeek(Number(e.target.value))}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                  />

                  <div
                    className="absolute top-0 h-full w-1 bg-white shadow-lg shadow-white/50 z-20 pointer-events-none"
                    style={{
                      left: `${
                        timelineMax > 0
                          ? (currentTime / timelineMax) * 100
                          : 0
                      }%`,
                    }}
                  ></div>
                </div>
              </div>

              {/* Controls */}
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <button
                    onClick={handleSkipBack}
                    className="p-2 bg-gray-800 hover:bg-gray-700 rounded-lg transition-all"
                  >
                    <SkipBack className="w-5 h-5 text-white" />
                  </button>
                  <button
                    onClick={handlePlayPause}
                    className="p-3 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 rounded-lg transition-all shadow-lg shadow-red-500/30"
                  >
                    {isPlaying ? (
                      <Pause className="w-6 h-6 text-white" />
                    ) : (
                      <Play className="w-6 h-6 text-white" />
                    )}
                  </button>
                  <button
                    onClick={handleSkipForward}
                    className="p-2 bg-gray-800 hover:bg-gray-700 rounded-lg transition-all"
                  >
                    <SkipForward className="w-5 h-5 text-white" />
                  </button>
                  <div className="text-white font-mono text-lg font-bold ml-4">
                    {formatTime(currentTime)} / {formatTime(timelineMax)}
                  </div>
                </div>

                <div className="flex items-center space-x-3">
                  <Volume2 className="w-5 h-5 text-gray-400" />
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={volume}
                    onChange={(e) => setVolume(Number(e.target.value))}
                    className="w-24"
                  />
                  <span className="text-gray-400 text-sm font-bold w-8">
                    {volume}
                  </span>
                  <button className="p-2 bg-gray-800 hover:bg-gray-700 rounded-lg transition-all">
                    <Maximize className="w-5 h-5 text-white" />
                  </button>
                </div>
              </div>
            </div>

            {/* Telemetry diff section */}
            <div className="carbon-fiber rounded-2xl border-2 border-cyan-500/30 p-6 shadow-2xl">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-white font-black text-xl flex items-center space-x-2">
                  <Activity className="w-5 h-5 text-cyan-400" />
                  <span>Time-Series Telemetry Diff</span>
                </h3>
                <div className="flex items-center space-x-2">
                  <div className="px-2 py-1 bg-cyan-500/20 rounded">
                    <span className="text-cyan-400 text-xs font-bold">
                      INFO
                    </span>
                  </div>
                  <div className="px-2 py-1 bg-yellow-500/20 rounded">
                    <span className="text-yellow-400 text-xs font-bold">
                      WARNING
                    </span>
                  </div>
                  <div className="px-2 py-1 bg-red-500/20 rounded">
                    <span className="text-red-400 text-xs font-bold">
                      CRITICAL
                    </span>
                  </div>
                </div>
              </div>

              {/* Metric chips */}
              <div className="mb-4 flex flex-wrap gap-2">
                {allMetrics.map((metric) => {
                  const Icon = metric.icon;
                  return (
                    <button
                      key={metric.key}
                      onClick={() => handleMetricToggle(metric.key)}
                      className={`px-3 py-2 rounded-lg font-bold text-xs transition-all border-2 ${
                        selectedMetrics.has(metric.key)
                          ? "bg-gradient-to-r from-gray-800 to-gray-700 border-cyan-500/50 text-white shadow-lg"
                          : "bg-gray-900/50 border-gray-700 text-gray-400 hover:border-gray-600"
                      }`}
                    >
                      <Icon
                        className="w-4 h-4 inline mr-1"
                        style={{ color: metric.color }}
                      />
                      {metric.label}
                    </button>
                  );
                })}
              </div>

              {/* Charts */}
              <div className="space-y-4">
                {Array.from(selectedMetrics).map((metricKey) => {
                  const metric = allMetrics.find((m) => m.key === metricKey);
                  if (!metric) return null;

                  const baseline =
                    baselineTelemetry[metricKey as keyof TelemetryData] ?? [];
                  const current =
                    currentTelemetry[metricKey as keyof TelemetryData] ?? [];
                  const diffs = alignTelemetryData(baseline, current);
                  const segments = calculateSeveritySegments(diffs, metricKey);

                  return (
                    <div
                      key={metricKey}
                      className="bg-gray-900/50 rounded-xl p-4 border border-gray-700"
                    >
                      <div className="h-48">
                        <TelemetryChart
                          baselineData={baseline}
                          currentData={current}
                          label={metric.label}
                          unit={metric.unit}
                          color={metric.color}
                          currentTime={currentTime}
                          severitySegments={segments}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right side: events + AI summary */}
          <div className="xl:col-span-4 space-y-6">
            {/* Events timeline */}
            <div className="carbon-fiber rounded-2xl border-2 border-red-500/30 p-6 shadow-2xl">
              <h3 className="text-white font-black text-xl mb-4 flex items-center space-x-2">
                <Layers className="w-5 h-5 text-yellow-400" />
                <span>Events Timeline</span>
              </h3>

              <div className="flex space-x-2 mb-4">
                {(["all", "visual", "telemetry", "combined"] as const).map(
                  (filter) => (
                    <button
                      key={filter}
                      onClick={() => setEventFilter(filter)}
                      className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${
                        eventFilter === filter
                          ? "bg-gradient-to-r from-red-600 to-red-700 text-white"
                          : "bg-gray-800 text-gray-400 hover:bg-gray-700"
                      }`}
                    >
                      {filter.toUpperCase()}
                    </button>
                  )
                )}
              </div>

              <div className="space-y-2 max-h-[800px] overflow-y-auto custom-scrollbar">
                {filteredEvents.map((event, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleEventClick(event.timestamp)}
                    className={`w-full text-left p-3 rounded-lg transition-all border-2 ${
                      Math.abs(event.timestamp - currentTime) < 1000
                        ? "bg-gradient-to-r from-red-600/30 to-orange-600/30 border-red-500/50 shadow-lg"
                        : event.severity === "critical"
                        ? "bg-red-500/10 border-red-500/30 hover:bg-red-500/20"
                        : event.severity === "warning"
                        ? "bg-yellow-500/10 border-yellow-500/30 hover:bg-yellow-500/20"
                        : "bg-cyan-500/10 border-cyan-500/30 hover:bg-cyan-500/20"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-white text-xs font-mono font-bold">
                        {formatTime(event.timestamp)}
                      </span>
                      <div className="flex items-center space-x-1">
                        {event.type === "visual" && (
                          <Eye className="w-3 h-3 text-cyan-400" />
                        )}
                        {event.type === "telemetry" && (
                          <Activity className="w-3 h-3 text-yellow-400" />
                        )}
                        {event.type === "combined" && (
                          <TrendingUp className="w-3 h-3 text-red-400" />
                        )}
                        {event.severity === "critical" && (
                          <AlertTriangle className="w-3 h-3 text-red-400" />
                        )}
                      </div>
                    </div>
                    <p className="text-gray-300 text-xs leading-relaxed">
                      {event.description}
                    </p>
                    {event.metric && (
                      <div className="mt-1">
                        <span className="text-gray-500 text-xs font-bold">
                          Metric:{" "}
                          <span className="text-cyan-400">{event.metric}</span>
                        </span>
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* AI Summary */}
            <div className="carbon-fiber rounded-2xl border-2 border-cyan-500/30 p-6 shadow-2xl">
              <h3 className="text-white font-black text-xl mb-4 flex items-center space-x-2">
                <TrendingUp className="w-5 h-5 text-cyan-400" />
                <span>AI Summary</span>
              </h3>

              <div className="space-y-3">
                <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3">
                  <p className="text-red-400 text-xs font-bold mb-1">
                    CRITICAL ALERTS
                  </p>
                  <p className="text-white text-2xl font-black">
                    {
                      filteredEvents.filter((e) => e.severity === "critical")
                        .length
                    }
                  </p>
                </div>

                <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-3">
                  <p className="text-yellow-400 text-xs font-bold mb-1">
                    WARNINGS
                  </p>
                  <p className="text-white text-2xl font-black">
                    {
                      filteredEvents.filter((e) => e.severity === "warning")
                        .length
                    }
                  </p>
                </div>

                <div className="bg-cyan-500/10 border border-cyan-500/30 rounded-lg p-3">
                  <p className="text-cyan-400 text-xs font-bold mb-1">
                    INFO EVENTS
                  </p>
                  <p className="text-white text-2xl font-black">
                    {filteredEvents.filter((e) => e.severity === "info").length}
                  </p>
                </div>
              </div>

              <div className="mt-4 p-3 bg-gradient-to-r from-purple-500/10 to-pink-500/10 border border-purple-500/30 rounded-lg">
                <p className="text-purple-400 text-xs font-bold mb-2">
                  AI RECOMMENDATION
                </p>
                <p className="text-gray-300 text-xs leading-relaxed">
                  Multiple deviations detected by the visual, telemetry and
                  combined AI models. Focus on brake balance, front wing angle
                  and energy deployment strategy. Tyre degradation trends
                  suggest setup optimization is required for long runs.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
