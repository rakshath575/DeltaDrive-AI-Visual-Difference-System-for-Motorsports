// src/components/TelemetryChart.tsx
import React from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceArea,
  ReferenceLine,
  Legend,
} from "recharts";

interface TelemetryDataPoint {
  timestamp: number;
  value: number;
}

type Severity = "info" | "warning" | "critical";

interface SeveritySegment {
  start: number;
  end: number;
  severity: Severity;
}

interface TelemetryChartProps {
  baselineData: TelemetryDataPoint[];
  currentData: TelemetryDataPoint[];
  label: string;
  unit: string;
  color: string; // main color for "current"
  currentTime: number;
  severitySegments?: SeveritySegment[];
}

// merge baseline + current series into one array for Recharts
const buildChartData = (
  baseline: TelemetryDataPoint[],
  current: TelemetryDataPoint[]
) => {
  const byTimeBaseline = new Map<number, number>();
  const byTimeCurrent = new Map<number, number>();

  baseline.forEach((p) => byTimeBaseline.set(p.timestamp, p.value));
  current.forEach((p) => byTimeCurrent.set(p.timestamp, p.value));

  const allTimestamps = Array.from(
    new Set([
      ...baseline.map((p) => p.timestamp),
      ...current.map((p) => p.timestamp),
    ])
  ).sort((a, b) => a - b);

  return allTimestamps.map((t) => ({
    time: t,
    baseline: byTimeBaseline.get(t) ?? null,
    current: byTimeCurrent.get(t) ?? null,
  }));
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

const severityColor = (severity: Severity) => {
  switch (severity) {
    case "critical":
      return "rgba(248, 113, 113, 0.25)"; // red-400/25
    case "warning":
      return "rgba(251, 191, 36, 0.25)"; // amber-400/25
    case "info":
    default:
      return "rgba(45, 212, 191, 0.18)"; // teal-400/18
  }
};

const TelemetryChart: React.FC<TelemetryChartProps> = ({
  baselineData,
  currentData,
  label,
  unit,
  color,
  currentTime,
  severitySegments = [],
}) => {
  const data = buildChartData(baselineData, currentData);

  // compute Y domain from all values
  let minY = Infinity;
  let maxY = -Infinity;
  data.forEach((d) => {
    if (d.baseline != null) {
      minY = Math.min(minY, d.baseline);
      maxY = Math.max(maxY, d.baseline);
    }
    if (d.current != null) {
      minY = Math.min(minY, d.current);
      maxY = Math.max(maxY, d.current);
    }
  });

  if (!isFinite(minY) || !isFinite(maxY)) {
    // no data yet
    return (
      <div className="w-full h-full flex items-center justify-center text-xs text-gray-500">
        Waiting for telemetry…
      </div>
    );
  }

  // add small padding
  const padding = (maxY - minY || 1) * 0.1;
  const domain: [number, number] = [minY - padding, maxY + padding];

  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
        {/* Severity background bands */}
        {severitySegments.map((seg, idx) => (
          <ReferenceArea
            key={idx}
            x1={seg.start}
            x2={seg.end}
            y1={domain[0]}
            y2={domain[1]}
            fill={severityColor(seg.severity)}
            strokeOpacity={0}
          />
        ))}

        {/* Vertical cursor */}
        <ReferenceLine
          x={currentTime}
          stroke="#ffffff"
          strokeWidth={1}
          strokeDasharray="3 3"
        />

        <XAxis
          dataKey="time"
          type="number"
          domain={["auto", "auto"]}
          tickFormatter={formatTime}
          stroke="#6b7280"
          tick={{ fontSize: 10, fill: "#9ca3af" }}
        />
        <YAxis
          domain={domain}
          stroke="#6b7280"
          tick={{ fontSize: 10, fill: "#9ca3af" }}
          tickFormatter={(v) => v.toFixed(0)}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: "#020617",
            border: "1px solid #374151",
            borderRadius: 8,
            fontSize: 11,
          }}
          labelFormatter={(value) => `Time: ${formatTime(Number(value))}`}
          formatter={(value: any, name) => [
            `${Number(value).toFixed(2)} ${unit}`,
            name === "baseline" ? "Baseline" : "Current",
          ]}
        />
        <Legend
          verticalAlign="top"
          height={24}
          formatter={(val) =>
            val === "baseline" ? `${label} – Baseline` : `${label} – Current`
          }
        />

        {/* Baseline line (subtle) */}
        <Line
          type="monotone"
          dataKey="baseline"
          stroke="#4b5563"
          strokeWidth={1.5}
          dot={false}
          isAnimationActive={false}
          name="baseline"
        />

        {/* Current line (highlighted) */}
        <Line
          type="monotone"
          dataKey="current"
          stroke={color}
          strokeWidth={2}
          dot={false}
          isAnimationActive={false}
          name="current"
        />
      </LineChart>
    </ResponsiveContainer>
  );
};

export default TelemetryChart;
