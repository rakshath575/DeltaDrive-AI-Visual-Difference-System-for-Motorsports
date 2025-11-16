// src/components/SimulationPage.tsx
import { useState, useEffect, useRef } from "react";
import {
  Play,
  Flag,
  Trophy,
  Zap,
  Wind,
  Gauge,
  MapPin,
  Clock,
  Users,
  ChevronRight,
  ChevronLeft,
  Circle,
} from "lucide-react";
import { useRaceTelemetry } from "../context/RaceTelemetryContext";
import HaasF1Car3D from "./HaasF1Car3D";

/* ------------------------------------------------------------------ */
/*  SHARED HELPERS                                                     */
/* ------------------------------------------------------------------ */

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

function formatTime(msOrSeconds: number): string {
  if (!isFinite(msOrSeconds) || msOrSeconds < 0) return "--:--.--";

  // If it looks like milliseconds, convert to seconds
  const tSeconds = msOrSeconds > 1000 ? msOrSeconds / 1000 : msOrSeconds;

  const totalMs = Math.floor(tSeconds * 1000);
  const minutes = Math.floor(totalMs / 60000);
  const seconds = Math.floor((totalMs % 60000) / 1000);
  const ms = totalMs % 1000;

  return `${minutes}:${seconds.toString().padStart(2, "0")}.${ms
    .toString()
    .padStart(3, "0")}`;
}

/* ------------------------------------------------------------------ */
/*  MINI MAP + SPEC VIEW (RACING SCREEN)                              */
/* ------------------------------------------------------------------ */

const MAX_SPEED = 320;
const LAPS_TOTAL = 5;
const TRACK_LENGTH = 4800; // metres

interface InputState {
  throttle: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
}

interface CarState {
  speed: number;
  laneX: number;
  steer: number;
  distance: number;
  lap: number;
  lapsTotal: number;
  fuel: number;
  tyreTemp: number;
  tyreWear: number;
  tyrePressure: number;
  elapsedTime: number;
  currentLapTime: number;
  bestLapTime: number | null;
  ersCharge: number;
  brakeTemp: number;
}

interface Rival {
  id: string;
  name: string;
  color: string;
  baseSpeedKmh: number;
  distance: number;
}

interface Point {
  x: number;
  y: number;
}

interface TrackSegment {
  from: Point;
  to: Point;
  length: number;
  start: number;
  end: number;
}

const TRACK_POINTS: Point[] = [
  { x: 40, y: 210 },
  { x: 40, y: 130 },
  { x: 55, y: 90 },
  { x: 90, y: 60 },
  { x: 135, y: 75 },
  { x: 160, y: 120 },
  { x: 150, y: 170 },
  { x: 115, y: 205 },
  { x: 70, y: 220 },
  { x: 40, y: 210 },
];

const TRACK_PATH = (() => {
  const segments: TrackSegment[] = [];
  let totalLength = 0;

  for (let i = 0; i < TRACK_POINTS.length - 1; i++) {
    const from = TRACK_POINTS[i];
    const to = TRACK_POINTS[i + 1];
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const length = Math.sqrt(dx * dx + dy * dy);
    const start = totalLength;
    totalLength += length;
    const end = totalLength;
    segments.push({ from, to, length, start, end });
  }

  return { segments, totalLength };
})();

function getPointOnTrack(progress: number): Point {
  const { segments, totalLength } = TRACK_PATH;
  const p = ((progress % 1) + 1) % 1;
  let d = p * totalLength;

  for (const seg of segments) {
    if (d <= seg.end) {
      const local = (d - seg.start) / seg.length;
      return {
        x: seg.from.x + (seg.to.x - seg.from.x) * local,
        y: seg.from.y + (seg.to.y - seg.from.y) * local,
      };
    }
  }
  return TRACK_POINTS[0];
}

interface MiniTrackMapProps {
  playerProgress: number;
  rivals: { id: string; name: string; color: string; progress: number }[];
}

const MiniTrackMap: React.FC<MiniTrackMapProps> = ({
  playerProgress,
  rivals,
}) => {
  const { totalLength, segments } = TRACK_PATH;
  const playerPt = getPointOnTrack(playerProgress);

  const pathString =
    "M " + TRACK_POINTS.map((p) => `${p.x},${p.y}`).join(" L ");

  return (
    <div className="relative rounded-2xl overflow-hidden bg-slate-950/95 border border-cyan-500/60 backdrop-blur-md px-5 py-4 w-full h-full shadow-[0_0_30px_rgba(0,0,0,0.9)]">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-white/10 to-transparent" />
      <p className="text-[11px] text-slate-200 tracking-[0.25em] mb-3 z-10 relative">
        TRACK MAP
      </p>

      <div className="w-full h-[90%] rounded-2xl bg-slate-950 flex items-center justify-center relative overflow-hidden">
        <svg
          viewBox="0 0 200 240"
          className="w-[98%] h-[96%]"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="trackFill" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0f172a" />
              <stop offset="40%" stopColor="#020617" />
              <stop offset="100%" stopColor="#020617" />
            </linearGradient>
            <linearGradient id="sector1" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#22c55e" />
              <stop offset="100%" stopColor="#4ade80" />
            </linearGradient>
            <linearGradient id="sector2" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#facc15" />
              <stop offset="100%" stopColor="#f97316" />
            </linearGradient>
            <linearGradient id="sector3" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#22d3ee" />
            </linearGradient>
          </defs>

          {/* shadow */}
          <path
            d={pathString}
            fill="none"
            stroke="#020617"
            strokeWidth={24}
            strokeLinecap="round"
            opacity={0.9}
          />

          {/* main track */}
          <path
            d={pathString}
            fill="url(#trackFill)"
            fillOpacity={0.35}
            stroke="#a5f3fc"
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* double dotted edges */}
          {segments.map((seg, i) => {
            const dx = seg.to.x - seg.from.x;
            const dy = seg.to.y - seg.from.y;
            const len = Math.sqrt(dx * dx + dy * dy) || 1;
            const nx = -dy / len;
            const ny = dx / len;
            const offset = 6;

            const leftFrom = {
              x: seg.from.x + nx * offset,
              y: seg.from.y + ny * offset,
            };
            const leftTo = {
              x: seg.to.x + nx * offset,
              y: seg.to.y + ny * offset,
            };
            const rightFrom = {
              x: seg.from.x - nx * offset,
              y: seg.from.y - ny * offset,
            };
            const rightTo = {
              x: seg.to.x - nx * offset,
              y: seg.to.y - ny * offset,
            };

            return (
              <g key={`edge-${i}`}>
                <line
                  x1={leftFrom.x}
                  y1={leftFrom.y}
                  x2={leftTo.x}
                  y2={leftTo.y}
                  stroke="#22c55e"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeDasharray="6 5"
                  opacity={0.95}
                />
                <line
                  x1={rightFrom.x}
                  y1={rightFrom.y}
                  x2={rightTo.x}
                  y2={rightTo.y}
                  stroke="#22c55e"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeDasharray="6 5"
                  opacity={0.95}
                />
              </g>
            );
          })}

          {/* sector-coloured racing line */}
          {segments.map((seg, i) => {
            const mid = (seg.start + seg.end) / 2;
            const s1End = totalLength / 3;
            const s2End = (2 * totalLength) / 3;

            let stroke = "url(#sector1)";
            if (mid > s1End && mid <= s2End) stroke = "url(#sector2)";
            else if (mid > s2End) stroke = "url(#sector3)";

            return (
              <line
                key={`sector-line-${i}`}
                x1={seg.from.x}
                y1={seg.from.y}
                x2={seg.to.x}
                y2={seg.to.y}
                stroke={stroke}
                strokeWidth={2.6}
                strokeLinecap="round"
                strokeDasharray="7 5"
                opacity={0.85}
              />
            );
          })}

          {/* start / finish line */}
          <line
            x1={TRACK_POINTS[0].x - 6}
            y1={TRACK_POINTS[0].y}
            x2={TRACK_POINTS[0].x + 6}
            y2={TRACK_POINTS[0].y}
            stroke="#f9fafb"
            strokeWidth={3.5}
          />

          {/* rivals */}
          {rivals.map((r) => {
            const pt = getPointOnTrack(r.progress);
            return (
              <g key={r.id}>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={5.5}
                  fill={r.color}
                  stroke="#020617"
                  strokeWidth={2}
                />
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={9}
                  fill="none"
                  stroke={r.color}
                  strokeWidth={1.5}
                  opacity={0.55}
                />
              </g>
            );
          })}

          {/* player */}
          {(() => {
            const pt = playerPt;
            return (
              <g>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={6.5}
                  fill="#22d3ee"
                  stroke="#0f172a"
                  strokeWidth={2.6}
                />
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={10}
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth={1.8}
                  opacity={0.9}
                />
                <polygon
                  points={`${pt.x},${pt.y - 12} ${pt.x - 4},${
                    pt.y - 5
                  } ${pt.x + 4},${pt.y - 5}`}
                  fill="#22d3ee"
                  opacity={0.95}
                />
              </g>
            );
          })()}
        </svg>
      </div>

      <div className="mt-2 flex items-center justify-between text-[9px] text-slate-400">
        <div className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-cyan-300" />
          <span>YOU</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-orange-400" />
          <span>RIVALS</span>
        </div>
        <span className="uppercase tracking-[0.16em] text-slate-500">
          S1 / S2 / S3
        </span>
      </div>
    </div>
  );
};

const FullMapRacingView: React.FC = () => {
  const [, setTick] = useState(0);

  const lastTimeRef = useRef<number | null>(null);
  const frameRef = useRef<number | null>(null);

  const inputRef = useRef<InputState>({
    throttle: false,
    brake: false,
    left: false,
    right: false,
  });

  const carRef = useRef<CarState>({
    speed: 0,
    laneX: 0,
    steer: 0,
    distance: 0,
    lap: 1,
    lapsTotal: LAPS_TOTAL,
    fuel: 100,
    tyreTemp: 85,
    tyreWear: 0,
    tyrePressure: 21,
    elapsedTime: 0,
    currentLapTime: 0,
    bestLapTime: null,
    ersCharge: 90,
    brakeTemp: 350,
  });

  const rivalsRef = useRef<Rival[]>([
    {
      id: "r1",
      name: "Car 22",
      color: "#f97316",
      baseSpeedKmh: 225,
      distance: 400,
    },
    {
      id: "r2",
      name: "Car 44",
      color: "#22c55e",
      baseSpeedKmh: 230,
      distance: 1100,
    },
    {
      id: "r3",
      name: "Car 81",
      color: "#eab308",
      baseSpeedKmh: 220,
      distance: 2100,
    },
    {
      id: "r4",
      name: "Car 55",
      color: "#a855f7",
      baseSpeedKmh: 228,
      distance: 3000,
    },
  ]);

  // keyboard controls
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === "w" || k === "arrowup") inputRef.current.throttle = true;
      if (k === "s" || k === "arrowdown") inputRef.current.brake = true;
      if (k === "a" || k === "arrowleft") inputRef.current.left = true;
      if (k === "d" || k === "arrowright") inputRef.current.right = true;
    };
    const up = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === "w" || k === "arrowup") inputRef.current.throttle = false;
      if (k === "s" || k === "arrowdown") inputRef.current.brake = false;
      if (k === "a" || k === "arrowleft") inputRef.current.left = false;
      if (k === "d" || k === "arrowright") inputRef.current.right = false;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  // physics loop driving the specs + map
  useEffect(() => {
    const loop = (time: number) => {
      const last = lastTimeRef.current;
      lastTimeRef.current = time;
      if (last == null) {
        frameRef.current = requestAnimationFrame(loop);
        return;
      }

      const dt = (time - last) / 1000;
      const car = carRef.current;
      const input = inputRef.current;

      const throttle = input.throttle ? 1 : 0;
      const brake = input.brake ? 1 : 0;

      const accel = 190;
      const brakeForce = 260;
      const drag = 0.992;

      car.speed += (accel * throttle - brakeForce * brake) * dt;
      car.speed *= drag;
      car.speed = clamp(car.speed, 0, MAX_SPEED);

      const steerInput = input.left ? -1 : input.right ? 1 : 0;
      const steerSensitivity = 1 - clamp(car.speed / 260, 0, 0.7);
      const targetSteer = steerInput * 22 * steerSensitivity;
      car.steer += (targetSteer - car.steer) * 10 * dt;

      const lateralSpeed = 420 + car.speed * 0.8;
      car.laneX += steerInput * lateralSpeed * dt;
      car.laneX -= car.laneX * 0.9 * dt;

      const mps = (car.speed * 1000) / 3600;
      car.distance += mps * dt;

      car.elapsedTime += dt;
      car.currentLapTime += dt;

      const lapLength = TRACK_LENGTH;
      const laps = Math.floor(car.distance / lapLength) + 1;
      if (laps !== car.lap && laps <= car.lapsTotal + 1) {
        if (car.lap >= 1 && car.currentLapTime > 1) {
          if (
            car.bestLapTime == null ||
            car.currentLapTime < car.bestLapTime
          ) {
            car.bestLapTime = car.currentLapTime;
          }
        }
        car.lap = laps;
        car.currentLapTime = 0;
      }

      // simple tyre / fuel / ERS / brake modelling
      car.fuel = clamp(car.fuel - (0.6 * throttle + 0.15) * dt, 0, 100);

      const baseTemp = 80;
      const heatFromSpeed = (car.speed / MAX_SPEED) * 45;
      const heatFromBraking = brake * 35;
      const targetTemp = baseTemp + heatFromSpeed + heatFromBraking;
      car.tyreTemp += (targetTemp - car.tyreTemp) * 2 * dt;
      car.tyreTemp = clamp(car.tyreTemp, 70, 135);

      const wearRate = (car.speed / MAX_SPEED) * 0.4 + brake * 0.8;
      car.tyreWear = clamp(car.tyreWear + wearRate * dt, 0, 100);

      const idealTemp = 100;
      const tempDelta = car.tyreTemp - idealTemp;
      const basePressure = 21;
      const pressureFromTemp = tempDelta * 0.03;
      car.tyrePressure +=
        (basePressure + pressureFromTemp - car.tyrePressure) * 1.5 * dt +
        (Math.random() - 0.5) * 0.02;
      car.tyrePressure = clamp(car.tyrePressure, 18, 25);

      const ersDrain = throttle * 28;
      const ersRegen = brake * 55 + (car.speed < 40 ? 10 : 3);
      car.ersCharge = clamp(car.ersCharge + (ersRegen - ersDrain) * dt, 0, 100);

      const baseBrake = 250;
      const brakeHeat = brake * 500 + (car.speed / MAX_SPEED) * 150;
      const brakeCool = 260;
      const targetBrakeTemp = baseBrake + brakeHeat;
      car.brakeTemp += (targetBrakeTemp - car.brakeTemp) * 3 * dt;
      car.brakeTemp -= brakeCool * dt * (1 - brake);
      car.brakeTemp = clamp(car.brakeTemp, 150, 950);

      // AI rivals
      const rivals = rivalsRef.current;
      for (const rival of rivals) {
        const aiMps = (rival.baseSpeedKmh * 1000) / 3600;
        const jitter = 0.9 + Math.random() * 0.25;
        rival.distance += aiMps * jitter * dt;
      }

      setTick((t) => t + 1);
      frameRef.current = requestAnimationFrame(loop);
    };

    frameRef.current = requestAnimationFrame(loop);

    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    };
  }, []);

  const car = carRef.current;
  const speed = car.speed;
  const lap = Math.min(car.lap, car.lapsTotal);
  const gear = Math.max(1, Math.min(8, Math.floor(speed / 40) + 1));
  const rpm = 4000 + (speed / MAX_SPEED) * 8000;

  const fuel = car.fuel;
  const tyreTemp = car.tyreTemp;
  const tyreWear = car.tyreWear;
  const tyrePressure = car.tyrePressure;

  const sessionTime = car.elapsedTime;
  const lapTime = car.currentLapTime;
  const bestLapTime = car.bestLapTime;
  const distanceKm = car.distance / 1000;
  const avgSpeedKmh = sessionTime > 0 ? distanceKm / (sessionTime / 3600) : 0;

  const ers = car.ersCharge;
  const brakeTemp = car.brakeTemp;

  const tyreTempColor =
    tyreTemp < 90
      ? "text-blue-400"
      : tyreTemp < 110
      ? "text-emerald-400"
      : "text-red-400";
  const tyreWearColor =
    tyreWear < 40
      ? "text-emerald-400"
      : tyreWear < 75
      ? "text-yellow-300"
      : "text-red-400";
  const brakeTempColor =
    brakeTemp < 550
      ? "text-emerald-400"
      : brakeTemp < 800
      ? "text-yellow-300"
      : "text-red-400";
  const ersColor =
    ers > 60
      ? "text-emerald-400"
      : ers > 25
      ? "text-yellow-300"
      : "text-red-400";

  const playerProgress =
    ((car.distance % TRACK_LENGTH) + TRACK_LENGTH) / TRACK_LENGTH;
  const rivalsForMap = rivalsRef.current.map((r) => ({
    id: r.id,
    name: r.name,
    color: r.color,
    progress: ((r.distance % TRACK_LENGTH) + TRACK_LENGTH) / TRACK_LENGTH,
  }));

  return (
    <div className="fixed inset-0 bg-black text-white flex">
      {/* LEFT – specs panel */}
      <div className="w-80 p-4 border-r border-red-500/40 bg-black/95 text-xs md:text-sm flex flex-col gap-4">
        {/* SPEED */}
        <div>
          <p className="text-[10px] md:text-xs text-red-400 tracking-[0.2em] mb-1">
            SPEED
          </p>
          <div className="flex items-end gap-2">
            <span className="text-4xl md:text-5xl font-black text-red-500">
              {speed.toFixed(0)}
            </span>
            <span className="text-[10px] mb-1 text-gray-400">km/h</span>
          </div>
          <div className="mt-2 h-1.5 w-full bg-gray-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-400 via-yellow-300 to-red-500"
              style={{ width: `${(speed / MAX_SPEED) * 100}%` }}
            />
          </div>
        </div>

        {/* RPM & GEAR */}
        <div className="flex justify-between items-end">
          <div>
            <p className="text-[10px] text-gray-400">GEAR</p>
            <p className="text-2xl md:text-3xl font-black">{gear}</p>
          </div>
          <div className="flex-1 ml-4">
            <p className="text-[10px] text-gray-400">RPM</p>
            <div className="flex items-end justify-between">
              <p className="text-lg md:text-xl font-mono text-red-400">
                {rpm.toFixed(0)}
              </p>
              <div className="ml-2 flex-1 h-1.5 bg-gray-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-400 via-yellow-300 to-red-500"
                  style={{ width: `${clamp(rpm / 12000, 0, 1) * 100}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* LAPS / DISTANCE / SESSION / AVG SPEED */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-[10px] text-gray-400 mb-1">LAP</p>
            <p className="text-lg md:text-2xl font-black">
              {lap}/{LAPS_TOTAL}
            </p>
            <p className="text-[11px] text-gray-400 mt-1">
              Distance:{" "}
              <span className="text-gray-200">{distanceKm.toFixed(2)} km</span>
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-gray-400 mb-1">SESSION</p>
            <p className="text-[13px] md:text-sm font-mono">
              {formatTime(sessionTime)}
            </p>
            <p className="text-[11px] text-gray-400 mt-1">
              Avg:{" "}
              <span className="text-gray-200">
                {avgSpeedKmh.toFixed(1)} km/h
              </span>
            </p>
          </div>
        </div>

        {/* LAP TIMES */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-[10px] text-gray-400 mb-1">CURRENT LAP</p>
            <p className="text-[13px] md:text-sm font-mono text-emerald-400">
              {formatTime(lapTime)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-gray-400 mb-1">BEST LAP</p>
            <p className="text-[13px] md:text-sm font-mono text-yellow-300">
              {bestLapTime != null ? formatTime(bestLapTime) : "--:--.---"}
            </p>
          </div>
        </div>

        {/* FUEL */}
        <div>
          <p className="text-[10px] text-gray-400 mb-1">FUEL REMAINING</p>
          <div className="flex items-center justify-between">
            <p
              className={
                "text-base md:text-lg font-bold " +
                (fuel > 50
                  ? "text-emerald-400"
                  : fuel > 20
                  ? "text-yellow-300"
                  : "text-red-400")
              }
            >
              {fuel.toFixed(1)}%
            </p>
            <div className="w-32 h-1.5 bg-gray-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-red-500 via-yellow-300 to-emerald-400"
                style={{ width: `${fuel}%`, transform: "scaleX(-1)" }}
              />
            </div>
          </div>
        </div>

        {/* TYRES */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-[10px] text-gray-400 mb-1">TYRE TEMP</p>
            <p className={`text-base md:text-lg font-bold ${tyreTempColor}`}>
              {tyreTemp.toFixed(1)}°C
            </p>
            <div className="mt-1 h-1.5 bg-gray-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-500 via-emerald-400 to-red-500"
                style={{
                  width: `${clamp((tyreTemp - 70) / 60, 0, 1) * 100}%`,
                }}
              />
            </div>
          </div>
          <div>
            <p className="text-[10px] text-gray-400 mb-1">TYRE WEAR</p>
            <p className={`text-base md:text-lg font-bold ${tyreWearColor}`}>
              {tyreWear.toFixed(1)}%
            </p>
            <div className="mt-1 h-1.5 bg-gray-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-400 via-yellow-300 to-red-500"
                style={{ width: `${tyreWear}%` }}
              />
            </div>
          </div>
        </div>

        {/* ERS & BRAKES */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-[10px] text-gray-400 mb-1">ERS BATTERY</p>
            <p className={`text-base md:text-lg font-bold ${ersColor}`}>
              {ers.toFixed(1)}%
            </p>
            <div className="mt-1 h-1.5 bg-gray-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-red-500 via-yellow-300 to-emerald-400"
                style={{ width: `${ers}%` }}
              />
            </div>
          </div>
          <div>
            <p className="text-[10px] text-gray-400 mb-1">BRAKE TEMP</p>
            <p className={`text-base md:text-lg font-bold ${brakeTempColor}`}>
              {brakeTemp.toFixed(0)}°C
            </p>
            <div className="mt-1 h-1.5 bg-gray-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-400 via-yellow-300 to-red-500"
                style={{
                  width: `${clamp((brakeTemp - 200) / 600, 0, 1) * 100}%`,
                }}
              />
            </div>
          </div>
        </div>

        {/* TYRE PRESSURE + CONTROLS */}
        <div>
          <p className="text-[10px] text-gray-400 mb-1">TYRE PRESSURE</p>
          <p className="text-base md:text-lg font-bold text-cyan-300">
            {tyrePressure.toFixed(2)} psi
          </p>
        </div>

        <div className="mt-1 text-[11px] text-gray-400">
          <p className="font-semibold text-red-400 mb-1">CONTROLS</p>
          <p>W / ↑ – Throttle</p>
          <p>S / ↓ – Brake</p>
          <p>A / ← – Steer Left</p>
          <p>D / → – Steer Right</p>
        </div>
      </div>

      {/* RIGHT – full track map */}
      <div className="flex-1 flex items-center justify-center bg-gradient-to-b from-slate-900 to-black px-6 py-4">
        <div className="w-full max-w-[1200px] h-[80vh]">
          <MiniTrackMap
            playerProgress={playerProgress}
            rivals={rivalsForMap}
          />
        </div>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  ORIGINAL CAR / CIRCUIT / FLOW LOGIC                               */
/* ------------------------------------------------------------------ */

const HAAS_CARS = [
  {
    id: "haas_vf25",
    name: "Haas VF-25",
    number: 27,
    driver: "Nico Hulkenberg",
    power: 1000,
    topSpeed: 345,
    acceleration: 2.4,
    handling: 94,
    livery: "moneygram_2025",
  },
  {
    id: "haas_vf25_mag",
    name: "Haas VF-25",
    number: 20,
    driver: "Kevin Magnussen",
    power: 1000,
    topSpeed: 345,
    acceleration: 2.4,
    handling: 94,
    livery: "moneygram_2025",
  },
];

const CIRCUITS = [
  {
    id: "bahrain",
    name: "Bahrain International Circuit",
    country: "Bahrain",
    flag: "🇧🇭",
    laps: 57,
    length: 5.412,
    corners: 15,
    topSpeed: 345,
    difficulty: "Medium",
    description: "Desert night race with hard braking zones",
    weather: "Clear",
    temperature: 28,
  },
  {
    id: "jeddah",
    name: "Jeddah Corniche Circuit",
    country: "Saudi Arabia",
    flag: "🇸🇦",
    laps: 50,
    length: 6.174,
    corners: 27,
    topSpeed: 352,
    difficulty: "Hard",
    description: "High-speed street circuit",
    weather: "Clear",
    temperature: 32,
  },
  {
    id: "melbourne",
    name: "Albert Park Circuit",
    country: "Australia",
    flag: "🇦🇺",
    laps: 58,
    length: 5.278,
    corners: 14,
    topSpeed: 330,
    difficulty: "Medium",
    description: "Fast and flowing street circuit",
    weather: "Partly Cloudy",
    temperature: 24,
  },
  {
    id: "suzuka",
    name: "Suzuka International Racing Course",
    country: "Japan",
    flag: "🇯🇵",
    laps: 53,
    length: 5.807,
    corners: 18,
    topSpeed: 320,
    difficulty: "Hard",
    description: "Technical figure-8 layout",
    weather: "Clear",
    temperature: 22,
  },
  {
    id: "monaco",
    name: "Circuit de Monaco",
    country: "Monaco",
    flag: "🇲🇨",
    laps: 78,
    length: 3.337,
    corners: 19,
    topSpeed: 290,
    difficulty: "Expert",
    description: "The ultimate street circuit challenge",
    weather: "Sunny",
    temperature: 26,
  },
  {
    id: "silverstone",
    name: "Silverstone Circuit",
    country: "United Kingdom",
    flag: "🇬🇧",
    laps: 52,
    length: 5.891,
    corners: 18,
    topSpeed: 340,
    difficulty: "Medium",
    description: "High-speed British Grand Prix",
    weather: "Cloudy",
    temperature: 18,
  },
];

type GameState = "car-select" | "circuit-select" | "countdown" | "racing" | "finished";

export default function SimulationPage() {
  const [gameState, setGameState] = useState<GameState>("car-select");
  const [selectedCar, setSelectedCar] = useState(HAAS_CARS[0]);
  const [selectedCircuit, setSelectedCircuit] = useState(CIRCUITS[0]);
  const [countdown, setCountdown] = useState(5);
  const [raceProgress, setRaceProgress] = useState(0);

  const {
    latestTelemetry,
    isConnected,
    connectToRace,
    disconnect,
  } = useRaceTelemetry();

  const [carIndex, setCarIndex] = useState(0);
  const [circuitIndex, setCircuitIndex] = useState(0);

  const handleStartRace = async () => {
    setGameState("countdown");
    setCountdown(5);

    const countdownInterval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(countdownInterval);
          initiateRace();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const initiateRace = async () => {
    try {
      const response = await fetch(
        `https://dxgnayshtrbettsdrqqc.functions.supabase.co/race_management`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
          },
          body: JSON.stringify({
            circuit: selectedCircuit.name,
            driver: selectedCar.driver,
          }),
        }
      );

      if (response.ok) {
        const data = await response.json();
        await connectToRace(data.race_id);
      }
      // Regardless of telemetry, show our racing view
      setGameState("racing");
    } catch (error) {
      console.error("Failed to start race:", error);
      setGameState("circuit-select");
    }
  };

  useEffect(() => {
    if (latestTelemetry?.lap_number && selectedCircuit.laps) {
      setRaceProgress((latestTelemetry.lap_number / selectedCircuit.laps) * 100);

      if (latestTelemetry.lap_number >= selectedCircuit.laps) {
        setTimeout(() => {
          setGameState("finished");
          disconnect();
        }, 2000);
      }
    }
  }, [latestTelemetry, selectedCircuit, disconnect]);

  /* ---------------- CAR SELECT ---------------- */

  if (gameState === "car-select") {
    const currentCar = HAAS_CARS[carIndex];

    return (
      <div className="min-h-screen carbon-fiber overflow-hidden relative">
        <div className="absolute inset-0 haas-gradient opacity-10"></div>
        <div className="absolute top-0 left-0 right-0 h-1 haas-gradient"></div>

        <div className="relative pt-12 pb-12 px-8 flex items-center justify-center min-h-screen">
          <div className="max-w-7xl mx-auto w-full">
            <div className="flex items-center justify-between gap-8">
              <button
                onClick={() =>
                  setCarIndex((carIndex - 1 + HAAS_CARS.length) % HAAS_CARS.length)
                }
                className="p-6 carbon-fiber rounded-2xl border-2 border-red-600/50 hover:border-red-500 transition-all duration-300 hover:scale-110 haas-glow"
              >
                <ChevronLeft className="w-16 h-16 text-red-500" />
              </button>

              <div className="flex-1 max-w-5xl">
                <div className="carbon-fiber rounded-3xl border-4 border-red-600/60 shadow-2xl haas-glow relative overflow-hidden slide-in">
                  <div className="absolute inset-0 haas-gradient opacity-5"></div>

                  <div className="relative p-12">
                    <div className="grid grid-cols-2 gap-12 mb-8">
                      <div>
                        <div className="mb-8">
                          <p className="text-cyan-400 text-lg font-bold mb-3 tracking-wider">
                            DRIVER #{currentCar.number}
                          </p>
                          <h2 className="text-7xl font-black text-white mb-3 leading-none">
                            {currentCar.driver.split(" ")[0]}
                          </h2>
                          <h2 className="text-7xl font-black text-gradient mb-4 leading-none">
                            {currentCar.driver.split(" ")[1]}
                          </h2>
                          <p className="text-cyan-400 text-2xl font-bold tracking-wide">
                            #{currentCar.number} • MONEYGRAM
                          </p>
                          <p className="text-cyan-400 text-2xl font-bold tracking-wide">
                            HAAS F1 TEAM
                          </p>
                        </div>

                        <div className="space-y-6">
                          <div className="bg-black/60 rounded-2xl p-6 border border-red-500/40">
                            <p className="text-red-400 text-lg font-bold mb-3 tracking-wider">
                              AERO EFFICIENCY
                            </p>
                            <div className="w-full bg-gray-800 rounded-full h-4 mb-2 overflow-hidden">
                              <div
                                className="bg-gradient-to-r from-red-600 to-cyan-500 h-full rounded-full"
                                style={{ width: "88%" }}
                              ></div>
                            </div>
                            <p className="text-white text-2xl font-black">88%</p>
                          </div>

                          <div className="bg-black/60 rounded-2xl p-6 border border-cyan-500/40">
                            <p className="text-cyan-400 text-lg font-bold mb-3 tracking-wider">
                              POWER UNIT
                            </p>
                            <div className="w-full bg-gray-800 rounded-full h-4 mb-2 overflow-hidden">
                              <div
                                className="bg-gradient-to-r from-cyan-600 to-cyan-400 h-full rounded-full"
                                style={{ width: "92%" }}
                              ></div>
                            </div>
                            <p className="text-white text-2xl font-black">92%</p>
                          </div>

                          <div className="bg-black/60 rounded-2xl p-6 border border-yellow-500/40">
                            <p className="text-yellow-400 text-lg font-bold mb-3 tracking-wider">
                              HANDLING
                            </p>
                            <div className="w-full bg-gray-800 rounded-full h-4 mb-2 overflow-hidden">
                              <div
                                className="bg-gradient-to-r from-yellow-600 via-orange-500 to-red-500 h-full rounded-full"
                                style={{ width: "85%" }}
                              ></div>
                            </div>
                            <p className="text-white text-2xl font-black">85%</p>
                          </div>
                        </div>
                      </div>

                      <div>
                        <div className="bg-black/60 rounded-2xl p-8 border border-cyan-500/40 mb-8">
                          <h3 className="text-cyan-400 text-2xl font-black mb-6 tracking-wider text-center">
                            2025 SPECIFICATIONS
                          </h3>
                          <div className="space-y-4">
                            <div className="flex justify-between items-center border-b border-gray-700 pb-3">
                              <span className="text-gray-400 text-lg font-bold">
                                Engine:
                              </span>
                              <span className="text-white text-xl font-black">
                                Ferrari V6 Turbo
                              </span>
                            </div>
                            <div className="flex justify-between items-center border-b border-gray-700 pb-3">
                              <span className="text-gray-400 text-lg font-bold">
                                Power:
                              </span>
                              <span className="text-red-400 text-xl font-black">
                                {currentCar.power} HP
                              </span>
                            </div>
                            <div className="flex justify-between items-center border-b border-gray-700 pb-3">
                              <span className="text-gray-400 text-lg font-bold">
                                Weight:
                              </span>
                              <span className="text-cyan-400 text-xl font-black">
                                798 kg
                              </span>
                            </div>
                            <div className="flex justify-between items-center border-b border-gray-700 pb-3">
                              <span className="text-gray-400 text-lg font-bold">
                                Top Speed:
                              </span>
                              <span className="text-green-400 text-xl font-black">
                                {currentCar.topSpeed} km/h
                              </span>
                            </div>
                            <div className="flex justify-between items-center">
                              <span className="text-gray-400 text-lg font-bold">
                                0-100:
                              </span>
                              <span className="text-yellow-400 text-xl font-black">
                                {currentCar.acceleration} sec
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-4 gap-3">
                          <div className="bg-black/60 rounded-xl p-4 border border-red-500/40 text-center">
                            <Zap className="w-6 h-6 text-red-400 mx-auto mb-2" />
                            <p className="text-red-400 text-xs font-bold mb-1">
                              POWER
                            </p>
                            <p className="text-white text-2xl font-black">
                              {currentCar.power}
                            </p>
                            <p className="text-gray-400 text-xs">HP</p>
                          </div>
                          <div className="bg-black/60 rounded-xl p-4 border border-cyan-500/40 text-center">
                            <Gauge className="w-6 h-6 text-cyan-400 mx-auto mb-2" />
                            <p className="text-cyan-400 text-xs font-bold mb-1">
                              SPEED
                            </p>
                            <p className="text-white text-2xl font-black">
                              {currentCar.topSpeed}
                            </p>
                            <p className="text-gray-400 text-xs">km/h</p>
                          </div>
                          <div className="bg-black/60 rounded-xl p-4 border border-green-500/40 text-center">
                            <Wind className="w-6 h-6 text-green-400 mx-auto mb-2" />
                            <p className="text-green-400 text-xs font-bold mb-1">
                              0-100
                            </p>
                            <p className="text-white text-2xl font-black">
                              {currentCar.acceleration}
                            </p>
                            <p className="text-gray-400 text-xs">sec</p>
                          </div>
                          <div className="bg-black/60 rounded-xl p-4 border border-yellow-500/40 text-center">
                            <Circle className="w-6 h-6 text-yellow-400 mx-auto mb-2" />
                            <p className="text-yellow-400 text-xs font-bold mb-1">
                              GRIP
                            </p>
                            <p className="text-white text-2xl font-black">
                              {currentCar.handling}
                            </p>
                            <p className="text-gray-400 text-xs">%</p>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="mb-8">
                      <HaasF1Car3D
                        carNumber={currentCar.number}
                        driver={currentCar.driver}
                        autoRotate={true}
                      />
                    </div>

                    <button
                      onClick={() => {
                        setSelectedCar(currentCar);
                        setGameState("circuit-select");
                      }}
                      className="w-full py-6 haas-gradient rounded-2xl font-black text-3xl text-white shadow-2xl border-2 border-red-400/50 hover:scale-105 transition-all duration-300 relative overflow-hidden group"
                    >
                      <div className="absolute inset-0 metal-shine"></div>
                      <div className="relative flex items-center justify-center space-x-4">
                        <Play className="w-8 h-8" />
                        <span>SELECT DRIVER & CONTINUE</span>
                        <ChevronRight className="w-8 h-8" />
                      </div>
                    </button>
                  </div>
                </div>
              </div>

              <button
                onClick={() => setCarIndex((carIndex + 1) % HAAS_CARS.length)}
                className="p-6 carbon-fiber rounded-2xl border-2 border-red-600/50 hover:border-red-500 transition-all duration-300 hover:scale-110 haas-glow"
              >
                <ChevronRight className="w-16 h-16 text-red-500" />
              </button>
            </div>
          </div>
        </div>

        <div className="absolute bottom-8 left-0 right-0 text-center">
          <p className="text-gray-500 text-sm font-bold tracking-wider">
            USE ARROW KEYS OR BUTTONS TO SELECT YOUR DRIVER
          </p>
        </div>
      </div>
    );
  }

  /* ---------------- CIRCUIT SELECT ---------------- */

  if (gameState === "circuit-select") {
    return (
      <div className="min-h-screen carbon-fiber overflow-hidden relative">
        <div className="absolute inset-0 haas-gradient opacity-10"></div>

        <div className="relative pt-24 pb-12 px-8">
          <div className="text-center mb-12 scale-in">
            <h1 className="text-7xl font-black text-gradient mb-4 tracking-tight">
              SELECT CIRCUIT
            </h1>
            <p className="text-2xl text-cyan-400 font-bold tracking-widest">
              2025 FIA FORMULA ONE WORLD CHAMPIONSHIP
            </p>
          </div>

          <div className="max-w-7xl mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
              {CIRCUITS.map((circuit, idx) => (
                <button
                  key={circuit.id}
                  onClick={() => {
                    setCircuitIndex(idx);
                    setSelectedCircuit(circuit);
                  }}
                  className={`carbon-fiber rounded-2xl p-6 border-2 transition-all duration-300 text-left hover:scale-105 ${
                    circuitIndex === idx
                      ? "border-red-600 haas-glow shadow-2xl shadow-red-600/50"
                      : "border-gray-700 hover:border-red-600/50"
                  }`}
                  style={{ animationDelay: `${idx * 0.1}s` }}
                >
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <p className="text-4xl mb-2">{circuit.flag}</p>
                      <h3 className="text-2xl font-black text-white mb-1">
                        {circuit.name}
                      </h3>
                      <p className="text-cyan-400 font-bold">
                        {circuit.country}
                      </p>
                    </div>
                    {circuitIndex === idx && (
                      <div className="w-8 h-8 bg-red-600 rounded-full flex items-center justify-center">
                        <Flag className="w-5 h-5 text-white" />
                      </div>
                    )}
                  </div>

                  <p className="text-gray-400 text-sm mb-4">
                    {circuit.description}
                  </p>

                  <div className="grid grid-cols-2 gap-3 mb-4">
                    <div className="carbon-fiber rounded-lg p-3 border border-cyan-500/30">
                      <p className="text-cyan-400 text-xs mb-1 font-bold">
                        LENGTH
                      </p>
                      <p className="text-white text-lg font-bold">
                        {circuit.length} km
                      </p>
                    </div>
                    <div className="carbon-fiber rounded-lg p-3 border border-green-500/30">
                      <p className="text-green-400 text-xs mb-1 font-bold">
                        LAPS
                      </p>
                      <p className="text-white text-lg font-bold">
                        {circuit.laps}
                      </p>
                    </div>
                    <div className="carbon-fiber rounded-lg p-3 border border-yellow-500/30">
                      <p className="text-yellow-400 text-xs mb-1 font-bold">
                        CORNERS
                      </p>
                      <p className="text-white text-lg font-bold">
                        {circuit.corners}
                      </p>
                    </div>
                    <div className="carbon-fiber rounded-lg p-3 border border-red-500/30">
                      <p className="text-red-400 text-xs mb-1 font-bold">
                        TOP SPEED
                      </p>
                      <p className="text-white text-lg font-bold">
                        {circuit.topSpeed}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-bold ${
                        circuit.difficulty === "Expert"
                          ? "bg-red-600/20 text-red-400 border border-red-600"
                          : circuit.difficulty === "Hard"
                          ? "bg-orange-600/20 text-orange-400 border border-orange-600"
                          : "bg-yellow-600/20 text-yellow-400 border border-yellow-600"
                      }`}
                    >
                      {circuit.difficulty}
                    </span>
                    <div className="flex items-center space-x-2">
                      <span className="text-gray-400 text-xs">
                        {circuit.weather}
                      </span>
                      <span className="text-cyan-400 text-xs font-bold">
                        {circuit.temperature}°C
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>

            <div className="flex items-center justify-center space-x-6">
              <button
                onClick={() => setGameState("car-select")}
                className="px-8 py-4 carbon-fiber rounded-xl border-2 border-gray-700 hover:border-red-600/50 text-white font-bold text-lg transition-all duration-300"
              >
                <ChevronLeft className="w-6 h-6 inline mr-2" />
                BACK TO CAR SELECT
              </button>

              <button
                onClick={handleStartRace}
                className="px-12 py-6 haas-gradient rounded-2xl font-black text-2xl text-white shadow-2xl border-2 border-red-400/50 hover:scale-105 transition-all duration-300 relative overflow-hidden group"
              >
                <div className="absolute inset-0 metal-shine"></div>
                <div className="relative flex items-center space-x-4">
                  <Flag className="w-8 h-8" />
                  <span>START RACE</span>
                </div>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ---------------- COUNTDOWN ---------------- */

  if (gameState === "countdown") {
    return (
      <div className="min-h-screen carbon-fiber flex items-center justify-center relative overflow-hidden">
        <div className="absolute inset-0 haas-gradient opacity-20 animate-pulse"></div>

        <div className="relative text-center scale-in">
          <div className="mb-12">
            <h2 className="text-5xl font-black text-white mb-4">GET READY</h2>
            <p className="text-2xl text-cyan-400 font-bold">
              {selectedCircuit.name}
            </p>
          </div>

          <div className="relative w-96 h-96 mx-auto mb-12">
            <div className="absolute inset-0 haas-gradient rounded-full blur-3xl opacity-50 animate-pulse"></div>
            <div className="relative w-full h-full carbon-fiber rounded-full border-8 border-red-600 flex items-center justify-center haas-glow">
              {countdown > 0 ? (
                <span className="text-[200px] font-black text-white drop-shadow-[0_0_30px_rgba(220,20,60,1)] scale-in">
                  {countdown}
                </span>
              ) : (
                <span className="text-8xl font-black text-green-400 drop-shadow-[0_0_30px_rgba(74,222,128,1)] scale-in">
                  GO!
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center justify-center space-x-4">
            {[1, 2, 3, 4, 5].map((light) => (
              <div
                key={light}
                className={`w-16 h-24 rounded-lg transition-all duration-300 ${
                  countdown < light
                    ? "bg-red-600 shadow-2xl shadow-red-600/80 border-2 border-red-400"
                    : "bg-gray-800 border-2 border-gray-700"
                }`}
              ></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  /* ---------------- RACING SCREEN ---------------- */

  if (gameState === "racing") {
    // show ONLY the new specs + full track map view
    return <FullMapRacingView />;
  }

  /* ---------------- FINISHED ---------------- */

  if (gameState === "finished") {
    return (
      <div className="min-h-screen carbon-fiber flex items-center justify-center relative overflow-hidden">
        <div className="absolute inset-0 haas-gradient opacity-20"></div>

        <div className="relative text-center max-w-4xl scale-in">
          <div className="mb-12">
            <Trophy className="w-32 h-32 text-yellow-400 mx-auto mb-6 drop-shadow-[0_0_30px_rgba(234,179,8,1)] animate-pulse" />
            <h1 className="text-8xl font-black text-gradient mb-4">
              RACE COMPLETE!
            </h1>
            <p className="text-3xl text-cyan-400 font-bold">
              {selectedCircuit.name}
            </p>
          </div>

          <div className="carbon-fiber rounded-3xl border-4 border-red-600/60 p-12 shadow-2xl haas-glow mb-8">
            <div className="grid grid-cols-3 gap-8">
              <div>
                <p className="text-gray-400 text-sm mb-2 font-bold">
                  FINAL POSITION
                </p>
                <p className="text-6xl font-black text-white">
                  P{latestTelemetry?.position || 3}
                </p>
              </div>
              <div>
                <p className="text-gray-400 text-sm mb-2 font-bold">
                  TOTAL TIME
                </p>
                <p className="text-3xl font-mono font-black text-cyan-400">
                  {formatTime(latestTelemetry?.race_clock || 0)}
                </p>
              </div>
              <div>
                <p className="text-gray-400 text-sm mb-2 font-bold">
                  LAPS COMPLETED
                </p>
                <p className="text-6xl font-black text-white">
                  {selectedCircuit.laps}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-center space-x-6">
            <button
              onClick={() => {
                setGameState("car-select");
                setRaceProgress(0);
              }}
              className="px-12 py-6 haas-gradient rounded-2xl font-black text-2xl text-white shadow-2xl border-2 border-red-400/50 hover:scale-105 transition-all duration-300 relative overflow-hidden group"
            >
              <div className="absolute inset-0 metal-shine"></div>
              <div className="relative flex items-center space-x-4">
                <Play className="w-8 h-8" />
                <span>RACE AGAIN</span>
              </div>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
