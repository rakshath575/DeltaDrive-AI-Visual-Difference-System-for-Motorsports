// src/components/CockpitTrackSim.tsx
import React, { useEffect, useRef, useState } from "react";
import carSpriteSrc from "../assets/hass_front.png";

const MAX_SPEED = 320; // km/h
const LAPS_TOTAL = 5;
const TRACK_LENGTH = 4800; // metres

interface InputState {
  throttle: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
}

interface CarState {
  speed: number; // km/h
  laneX: number;
  steer: number;
  distance: number; // metres along track
  lap: number;
  lapsTotal: number;

  fuel: number; // %
  tyreTemp: number; // °C
  tyreWear: number; // %
  tyrePressure: number; // psi

  elapsedTime: number; // sec
  currentLapTime: number; // sec
  bestLapTime: number | null;

  ersCharge: number; // %
  brakeTemp: number; // °C
}

interface Rival {
  id: string;
  name: string;
  color: string;
  baseSpeedKmh: number;
  distance: number;
}

/* ---------- TRACK LAYOUT FOR MINI MAP ---------- */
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

// Simple closed loop for minimap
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
  { x: 40, y: 210 }, // close loop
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

// sprite
const carSprite = new Image();
carSprite.src = carSpriteSrc;

/* ---------- HELPERS ---------- */
function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

interface MiniTrackMapProps {
  playerProgress: number;
  rivals: { id: string; name: string; color: string; progress: number }[];
}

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

/* ---------- MINI TRACK MAP (same look as earlier) ---------- */
const MiniTrackMap: React.FC<MiniTrackMapProps> = ({
  playerProgress,
  rivals,
}) => {
  const { totalLength, segments } = TRACK_PATH;
  const playerPt = getPointOnTrack(playerProgress);

  const s1End = totalLength / 3;
  const s2End = (2 * totalLength) / 3;

  const pathString =
    "M " + TRACK_POINTS.map((p) => `${p.x},${p.y}`).join(" L ");

  return (
    <div className="relative rounded-2xl overflow-hidden bg-slate-950/95 border border-cyan-500/60 backdrop-blur-md px-5 py-4 w-96 shadow-[0_0_30px_rgba(0,0,0,0.9)]">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-white/10 to-transparent" />
      <p className="text-[11px] text-slate-200 tracking-[0.25em] mb-3 z-10 relative">
        TRACK MAP
      </p>

      <div className="w-full h-52 rounded-2xl bg-slate-950 flex items-center justify-center relative overflow-hidden">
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

          {/* translucent track + solid border */}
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

          {/* sectors */}
          {segments.map((seg, i) => {
            const mid = (seg.start + seg.end) / 2;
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

          {/* S/F + pit */}
          <line
            x1={TRACK_POINTS[0].x - 6}
            y1={TRACK_POINTS[0].y}
            x2={TRACK_POINTS[0].x + 6}
            y2={TRACK_POINTS[0].y}
            stroke="#f9fafb"
            strokeWidth={3.5}
          />
          <line
            x1={TRACK_POINTS[0].x + 6}
            y1={TRACK_POINTS[0].y}
            x2={TRACK_POINTS[0].x + 18}
            y2={TRACK_POINTS[0].y + 18}
            stroke="#6b7280"
            strokeWidth={3}
            strokeLinecap="round"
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

      <div className="mt-3 flex items-center justify-between text-[9px] text-slate-400">
        <div className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-cyan-300" />
          <span>YOU</span>
        </div>
        <div className="flex.items-center gap-1">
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

/* ---------- MAIN TRACK SIM (NO EXTRA UI, JUST CANVAS + MINIMAP) ---------- */
const CockpitTrackSim: React.FC = () => {
  const [, setHudTick] = useState(0);
  const hudLastUpdateRef = useRef<number>(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const frameRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number | null>(null);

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
    { id: "r1", name: "Car 22", color: "#f97316", baseSpeedKmh: 225, distance: 400 },
    { id: "r2", name: "Car 44", color: "#22c55e", baseSpeedKmh: 230, distance: 1100 },
    { id: "r3", name: "Car 81", color: "#eab308", baseSpeedKmh: 220, distance: 2100 },
    { id: "r4", name: "Car 55", color: "#a855f7", baseSpeedKmh: 228, distance: 3000 },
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

  // main loop – runs whenever this component is mounted
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    lastTimeRef.current = null;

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

      // timing / laps
      car.elapsedTime += dt;
      car.currentLapTime += dt;

      const lapLength = TRACK_LENGTH;
      const laps = Math.floor(car.distance / lapLength) + 1;
      if (laps !== car.lap && laps <= car.lapsTotal + 1) {
        if (car.lap >= 1 && car.currentLapTime > 1) {
          if (car.bestLapTime == null || car.currentLapTime < car.bestLapTime) {
            car.bestLapTime = car.currentLapTime;
          }
        }
        car.lap = laps;
        car.currentLapTime = 0;
      }

      // simple “infinite” session – no finished state here

      // telemetry-ish behaviour (for realism, even if not shown)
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

      // trigger React re-render for minimap
      if (time - hudLastUpdateRef.current > 50) {
        hudLastUpdateRef.current = time;
        setHudTick((t) => t + 1);
      }

      drawScene(ctx, canvas.width, canvas.height, car);

      frameRef.current = requestAnimationFrame(loop);
    };

    frameRef.current = requestAnimationFrame(loop);

    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    };
  }, []);

  // derived positions for minimap
  const car = carRef.current;
  const playerProgress =
    ((car.distance % TRACK_LENGTH) + TRACK_LENGTH) / TRACK_LENGTH;
  const rivalsForMap = rivalsRef.current.map((r) => ({
    id: r.id,
    name: r.name,
    color: r.color,
    progress: ((r.distance % TRACK_LENGTH) + TRACK_LENGTH) / TRACK_LENGTH,
  }));

  return (
    <div className="w-full h-full bg-gradient-to-b from-slate-900 to-black flex items-center justify-center">
      <div className="relative w-full h-full max-w-[1400px] max-h-[800px] mx-auto my-4 rounded-2xl border border-red-500/40 overflow-hidden shadow-[0_0_40px_rgba(0,0,0,0.9)] bg-black">
        <canvas
          ref={canvasRef}
          width={1280}
          height={720}
          className="w-full h-full bg-black"
        />
        <div className="absolute left-5 bottom-4">
          <MiniTrackMap playerProgress={playerProgress} rivals={rivalsForMap} />
        </div>
      </div>
    </div>
  );
};

export default CockpitTrackSim;

/* ---------- CANVAS DRAWING ---------- */
function drawScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  car: CarState
) {
  const { speed, steer, laneX, distance } = car;

  ctx.clearRect(0, 0, width, height);

  const horizonY = height * 0.4;
  const usableTrackHeight = height - horizonY;
  const baseCenterX = width / 2;

  const globalCurve = Math.sin(distance / 500) * 200;
  const centerX = baseCenterX + globalCurve * 0.15 - laneX * 0.35;

  // sky
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
  skyGrad.addColorStop(0, "#020617");
  skyGrad.addColorStop(0.4, "#02091f");
  skyGrad.addColorStop(0.75, "#111827");
  skyGrad.addColorStop(1, "#1f2937");
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, horizonY);

  // sun glow
  const sunX = width * 0.78;
  const sunY = height * 0.12;
  const sunGrad = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 140);
  sunGrad.addColorStop(0, "rgba(252,211,77,0.95)");
  sunGrad.addColorStop(0.35, "rgba(252,211,77,0.5)");
  sunGrad.addColorStop(1, "rgba(252,211,77,0)");
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 160, 0, Math.PI * 2);
  ctx.fill();

  // grass
  const grassGrad = ctx.createLinearGradient(0, horizonY, 0, height);
  grassGrad.addColorStop(0, "#064e3b");
  grassGrad.addColorStop(1, "#020617");
  ctx.fillStyle = grassGrad;
  ctx.fillRect(0, horizonY, width, height - horizonY);

  // camera shake
  const shakeAmt = Math.min(speed / 75, 3) + (Math.abs(steer) > 10 ? 1 : 0);
  const shakeX = (Math.random() - 0.5) * shakeAmt;
  const shakeY = (Math.random() - 0.5) * shakeAmt;
  ctx.save();
  ctx.translate(shakeX, shakeY);

  // track geometry
  const roadWidthBottom = width * 0.42;
  const roadWidthTop = width * 0.16;

  const bottomLeft = centerX - roadWidthBottom;
  const bottomRight = centerX + roadWidthBottom;

  const trackGrad = ctx.createLinearGradient(0, horizonY, 0, height);
  trackGrad.addColorStop(0, "#4b5563");
  trackGrad.addColorStop(0.2, "#374151");
  trackGrad.addColorStop(0.6, "#1f2937");
  trackGrad.addColorStop(1, "#020617");
  ctx.fillStyle = trackGrad;

  ctx.beginPath();
  ctx.moveTo(centerX - roadWidthTop, horizonY);
  ctx.lineTo(bottomRight, height);
  ctx.lineTo(bottomLeft, height);
  ctx.closePath();
  ctx.fill();

  // white edges
  ctx.strokeStyle = "#e5e7eb";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(centerX - roadWidthTop * 1.02, horizonY);
  ctx.lineTo(bottomLeft, height);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(centerX + roadWidthTop * 1.02, horizonY);
  ctx.lineTo(bottomRight, height);
  ctx.stroke();

  // kerbs & centre line
  const segments = 18;
  const dashOffset = (distance * 0.45) % 1;

  for (let i = -2; i < segments + 2; i++) {
    const depth = (i + dashOffset) / segments;
    if (depth <= 0 || depth >= 1) continue;

    const y = horizonY + usableTrackHeight * depth;
    const scale = 1 + depth * 5;
    const localCurve = globalCurve * depth * 0.7;
    const w = roadWidthBottom * scale;
    const leftX = centerX + localCurve - w;
    const rightX = centerX + localCurve + w;

    // coloured kerbs
    if (i % 2 === 0) {
      ctx.fillStyle = `rgba(248,113,113,${0.9 * (1 - depth * 0.5)})`;
      ctx.fillRect(leftX - 18 * scale, y, 20 * scale, 18);
      ctx.fillRect(rightX, y, 20 * scale, 18);
    }

    // centre line
    ctx.strokeStyle = `rgba(248,250,252,${0.9 * (1 - depth * 0.5)})`;
    ctx.lineWidth = 3 * scale;
    ctx.setLineDash([38 * scale, 38 * scale]);
    ctx.beginPath();
    ctx.moveTo(centerX + localCurve, y);
    ctx.lineTo(centerX + localCurve, y + 22);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // rubber marks
  ctx.globalAlpha = 0.2;
  ctx.fillStyle = "#020617";
  ctx.beginPath();
  ctx.moveTo(centerX - roadWidthTop * 0.3, horizonY + usableTrackHeight * 0.2);
  ctx.lineTo(centerX - roadWidthTop * 0.15, height);
  ctx.lineTo(centerX - roadWidthTop * 0.05, height);
  ctx.lineTo(centerX - roadWidthTop * 0.25, horizonY + usableTrackHeight * 0.2);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(centerX + roadWidthTop * 0.3, horizonY + usableTrackHeight * 0.2);
  ctx.lineTo(centerX + roadWidthTop * 0.15, height);
  ctx.lineTo(centerX + roadWidthTop * 0.05, height);
  ctx.lineTo(centerX + roadWidthTop * 0.25, horizonY + usableTrackHeight * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  // car sprite
  if (carSprite.complete && carSprite.naturalWidth > 0) {
    const spriteScale = 0.7;
    const carW = carSprite.width * spriteScale;
    const carH = carSprite.height * spriteScale;

    const lateralOffset = laneX * 0.25;
    const carX = centerX + lateralOffset - carW / 2;
    const carY = horizonY + usableTrackHeight * 0.25;

    ctx.drawImage(carSprite, carX, carY, carW, carH);
  }

  ctx.restore();
}
