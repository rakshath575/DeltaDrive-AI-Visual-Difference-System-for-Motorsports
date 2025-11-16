import React, { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, KeyboardControls, StatsGl, Text, useKeyboardControls } from "@react-three/drei";
import { Physics, RigidBody, CuboidCollider } from "@react-three/rapier";

/**
 * Minimal arcade racer inspired by Crazy Grand Prix
 * - WASD / Arrow keys to drive
 * - Space = handbrake, R = reset to start
 * - Simple lap & checkpoint system (3 laps)
 * - Basic track with guard rails
 *
 * This is a compact demo suitable for a Simulation page. You can expand it with
 * better car physics, models, AI, and UI later.
 */

const CONTROL_MAP = [
  { name: "forward", keys: ["ArrowUp", "KeyW"] },
  { name: "backward", keys: ["ArrowDown", "KeyS"] },
  { name: "left", keys: ["ArrowLeft", "KeyA"] },
  { name: "right", keys: ["ArrowRight", "KeyD"] },
  { name: "brake", keys: ["Space"] },
];

function useRafInterval(callback, delayMs) {
  const ref = useRef({ last: 0 });
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime() * 1000;
    if (t - ref.current.last > delayMs) {
      ref.current.last = t;
      callback();
    }
  });
}

function clamp(x, a, b) {
  return Math.min(b, Math.max(a, x));
}

function Car({ onLap, onCheckpoint }) {
  const rb = useRef(null);
  const [speed, setSpeed] = useState(0);
  const [gear, setGear] = useState(1);
  const get = useKeyboardControls((state) => state);

  // Tuning params (arcade-ish)
  const maxEngineForce = 45; // base forward thrust
  const maxReverseForce = 35;
  const maxSteer = 0.9; // radians/sec steering influence
  const drag = 0.995; // linear damping factor per frame
  const lateralFriction = 0.88; // reduce lateral velocity for "grip"
  const brakeFactor = 0.9; // extra damping when braking
  const maxSpeed = 65;

  // Reset helper
  const reset = () => {
    if (!rb.current) return;
    rb.current.setTranslation({ x: -40, y: 0.7, z: 0 });
    rb.current.setLinvel({ x: 0, y: 0, z: 0 });
    rb.current.setAngvel({ x: 0, y: 0, z: 0 });
    rb.current.setRotation({ x: 0, y: Math.PI / 2, z: 0, w: 1 });
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.code === "KeyR") reset();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useFrame((state, delta) => {
    const body = rb.current;
    if (!body) return;

    // Read keys
    const forward = get().forward;
    const backward = get().backward;
    const left = get().left;
    const right = get().right;
    const braking = get().brake;

    // Current velocities in world space
    const lv = body.linvel();
    const av = body.angvel();

    // Get forward/right vectors from orientation
    const rot = body.rotation();
    // Convert quaternion to yaw forward vector (ignore roll/pitch for simplicity)
    // Rapier quats are {x,y,z,w}
    const qx = rot.x, qy = rot.y, qz = rot.z, qw = rot.w;
    // Forward in XZ plane (0, 0, -1) rotated by quaternion
    const fx = 2 * (qx * qz + qw * qy);
    const fz = 1 - 2 * (qx * qx + qy * qy);
    const forwardVec = { x: fx, y: 0, z: -fz };
    const rightVec = { x: -forwardVec.z, y: 0, z: forwardVec.x };

    // Compute local speeds
    const speedForward = lv.x * forwardVec.x + lv.z * forwardVec.z;
    const speedRight = lv.x * rightVec.x + lv.z * rightVec.z;

    // Engine force
    let thrust = 0;
    if (forward) thrust += maxEngineForce;
    if (backward) thrust -= maxReverseForce;
    thrust *= 1 - clamp(Math.abs(speedForward) / maxSpeed, 0, 1);

    // Apply lateral friction (simulate tire grip)
    const newLvX = lv.x * (1 - (1 - lateralFriction) * clamp(Math.abs(speedRight) / 50, 0, 1));
    const newLvZ = lv.z * (1 - (1 - lateralFriction) * clamp(Math.abs(speedRight) / 50, 0, 1));

    // Drag & braking
    const damp = braking ? brakeFactor : 1;
    body.setLinvel({ x: newLvX * drag * damp, y: lv.y, z: newLvZ * drag * damp }, true);

    // Apply thrust in forward direction
    body.applyImpulse({ x: forwardVec.x * thrust * delta, y: 0, z: forwardVec.z * thrust * delta }, true);

    // Steering torque (affects yaw)
    let steer = 0;
    if (left) steer += maxSteer;
    if (right) steer -= maxSteer;
    // Reduce steering at high speed
    steer *= 1 - clamp(Math.abs(speedForward) / (maxSpeed * 0.9), 0, 1);
    body.applyTorqueImpulse({ x: 0, y: steer * clamp(speedForward / 15, -1, 1), z: 0 }, true);

    // Update HUD speed estimate (km/h-ish)
    const v = body.linvel();
    const s = Math.sqrt(v.x * v.x + v.z * v.z) * 3.6; // m/s -> km/h
    setSpeed(s);

    // Naive gear simulation for fun
    const g = s < 15 ? 1 : s < 30 ? 2 : s < 45 ? 3 : s < 60 ? 4 : 5;
    setGear(g);
  });

  // Simple on-collision checkpoint triggers are handled by Track via sensors

  return (
    <>
      {/* Body */}
      <RigidBody
        ref={rb}
        colliders={false}
        mass={900}
        position={[-40, 0.7, 0]}
        restitution={0}
        angularDamping={2}
        linearDamping={0.2}
        friction={1}
      >
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.6, 0.6, 3.4]} />
          <meshStandardMaterial color="#e11d48" metalness={0.2} roughness={0.6} />
        </mesh>
        {/* Wheels (visual only) */}
        {[-1, 1].map((ix) =>
          [-1.3, 1.3].map((iz, i) => (
            <mesh key={`${ix}-${i}`} position={[0.7 * ix, -0.4, iz]} castShadow>
              <cylinderGeometry args={[0.4, 0.4, 0.3, 20]} />
              <meshStandardMaterial color="#111827" />
              <group rotation={[Math.PI / 2, 0, 0]} />
            </mesh>
          ))
        )}
        <CuboidCollider args={[0.8, 0.3, 1.7]} />
      </RigidBody>

      {/* Camera follower */}
      <FollowCam targetRef={rb} />

      {/* HUD */}
      <Hud speedProvider={() => speed} gear={gear} />
    </>
  );
}

function FollowCam({ targetRef }) {
  const group = useRef();
  useFrame(({ camera }) => {
    const target = targetRef.current;
    if (!target) return;
    const t = target.translation();
    const v = target.linvel();
    const lookAt = [t.x, t.y + 0.3, t.z];
    const back = 6 + clamp(Math.sqrt(v.x * v.x + v.z * v.z) * 0.03, 0, 4);
    const camPos = [t.x - back, t.y + 3, t.z + back * 0.5];
    camera.position.lerp({ x: camPos[0], y: camPos[1], z: camPos[2] }, 0.1);
    camera.lookAt(lookAt[0], lookAt[1], lookAt[2]);
  });
  return <group ref={group} />;
}

function Hud({ speedProvider, gear }) {
  const [speed, setSpeed] = useState(0);
  useRafInterval(() => setSpeed(speedProvider()), 80);
  return (
    <group position={[0, 0, 0]}> 
      <Text position={[0, 3.5, -6]} fontSize={0.35} color="white" anchorX="left" anchorY="middle">
        {`SPD ${(speed | 0).toString().padStart(3, " ")}`} km/h  G{gear}
      </Text>
    </group>
  );
}

function Ground() {
  return (
    <RigidBody type="fixed" friction={1} restitution={0}>
      <mesh receiveShadow rotation={[ -Math.PI / 2, 0, 0 ]}>
        <planeGeometry args={[200, 200]} />
        <meshStandardMaterial color="#1f2937" />
      </mesh>
    </RigidBody>
  );
}

function Rail({ position = [0, 0, 0], scale = [1, 1, 1], color = "#9ca3af" }) {
  return (
    <RigidBody type="fixed">
      <mesh position={position} scale={scale} receiveShadow castShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <CuboidCollider args={[0.5 * scale[0], 0.5 * scale[1], 0.5 * scale[2]]} />
    </RigidBody>
  );
}

function Track({ onLap, onCheckpoint, laps = 3 }) {
  // Simple S-shaped track built from rails. Start/finish at x=-40, z=0.
  const rails = useMemo(() => {
    const r = [];
    // Outer boundary boxes
    for (let i = -50; i < 60; i += 5) {
      r.push({ position: [i, 0.5, -25], scale: [5, 1, 1] });
      r.push({ position: [i, 0.5, 25], scale: [5, 1, 1] });
    }
    for (let k = -25; k <= 25; k += 5) {
      r.push({ position: [-55, 0.5, k], scale: [1, 1, 5] });
      r.push({ position: [60, 0.5, k], scale: [1, 1, 5] });
    }
    // Inner guide rails to form S path
    // Segment 1: left lane
    for (let i = -50; i <= -10; i += 5) {
      r.push({ position: [i, 0.5, -10], scale: [5, 1, 1], color: "#adb5bd" });
      r.push({ position: [i, 0.5, 10], scale: [5, 1, 1], color: "#adb5bd" });
    }
    // Curve mid
    for (let z = -10; z <= 10; z += 5) {
      r.push({ position: [-5, 0.5, z], scale: [1, 1, 5], color: "#bfc5cc" });
    }
    // Segment 2: right lane
    for (let i = 0; i <= 45; i += 5) {
      r.push({ position: [i, 0.5, -15], scale: [5, 1, 1], color: "#adb5bd" });
      r.push({ position: [i, 0.5, 15], scale: [5, 1, 1], color: "#adb5bd" });
    }
    // Chicane near finish
    r.push({ position: [-35, 0.5, -7], scale: [5, 1, 1], color: "#94a3b8" });
    r.push({ position: [-30, 0.5, 7], scale: [5, 1, 1], color: "#94a3b8" });
    return r;
  }, []);

  const [checkpointIndex, setCheckpointIndex] = useState(0);
  const [lap, setLap] = useState(1);
  const [startTime] = useState(() => performance.now());
  const [bestLap, setBestLap] = useState(null);
  const [lapStart, setLapStart] = useState(() => performance.now());

  const checkpoints = useMemo(() => {
    // 4 checkpoints in order around the course
    return [
      { pos: [-10, 0.2, -12], size: [2.5, 2.5, 2.5] },
      { pos: [35, 0.2, 0], size: [2.5, 2.5, 2.5] },
      { pos: [-5, 0.2, 12], size: [2.5, 2.5, 2.5] },
      { pos: [-40, 0.2, 0], size: [2.8, 2.5, 2.8], finish: true },
    ];
  }, []);

  const [raceOver, setRaceOver] = useState(false);

  const onHitCheckpoint = (idx) => () => {
    if (raceOver) return;
    if (idx === checkpointIndex) {
      const next = (idx + 1) % checkpoints.length;
      setCheckpointIndex(next);
      if (next === 0) {
        // crossed finish in order -> new lap
        const now = performance.now();
        const lapTime = now - lapStart;
        setBestLap((b) => (b == null || lapTime < b ? lapTime : b));
        setLap((L) => {
          const n = L + 1;
          if (n > laps) setRaceOver(true);
          return n;
        });
        setLapStart(now);
      }
    }
  };

  return (
    <group>
      {/* Ground */}
      <Ground />

      {/* Painted road centerline */}
      <group>
        {Array.from({ length: 22 }).map((_, i) => (
          <mesh key={i} position={[-45 + i * 4.2, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}> 
            <boxGeometry args={[2, 0.02, 0.3]} />
            <meshStandardMaterial color="#fbbf24" />
          </mesh>
        ))}
      </group>

      {/* Rails */}
      {rails.map((d, i) => (
        <Rail key={i} position={d.position} scale={d.scale} color={d.color} />
      ))}

      {/* Start/Finish banner */}
      <RigidBody type="fixed">
        <mesh position={[-40, 3, 0]}>
          <boxGeometry args={[0.5, 6, 8]} />
          <meshStandardMaterial color="#111827" />
        </mesh>
        <mesh position={[-37, 3, 0]}>
          <boxGeometry args={[0.5, 6, 8]} />
          <meshStandardMaterial color="#111827" />
        </mesh>
        <mesh position={[-38.5, 5.2, 0]}>
          <boxGeometry args={[3, 0.6, 8]} />
          <meshStandardMaterial color="#ef4444" />
        </mesh>
      </RigidBody>

      {/* Checkpoints (invisible sensors) */}
      {checkpoints.map((c, i) => (
        <RigidBody key={i} type="fixed" sensor onCollisionEnter={() => onHitCheckpoint(i)()}>
          <mesh position={c.pos} visible={false}>
            <boxGeometry args={c.size} />
            <meshBasicMaterial color="white" wireframe />
          </mesh>
          <CuboidCollider args={c.size} position={c.pos} sensor />
        </RigidBody>
      ))}

      {/* UI text */}
      <Text position={[-46, 1.1, -2]} fontSize={0.6} color="white">START</Text>
      <RaceOverlay lap={lap} laps={laps} raceOver={raceOver} bestLap={bestLap} lapStart={lapStart} />
    </group>
  );
}

function RaceOverlay({ lap, laps, raceOver, bestLap, lapStart }) {
  const [now, setNow] = useState(() => performance.now());
  useRafInterval(() => setNow(performance.now()), 60);
  const fmt = (ms) => {
    const m = Math.floor(ms / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    const cs = Math.floor((ms % 1000) / 10);
    return `${m}:${s.toString().padStart(2, "0")}.${cs.toString().padStart(2, "0")}`;
  };
  const currentLap = fmt(now - lapStart);
  const best = bestLap == null ? "--:--.--" : fmt(bestLap);
  return (
    <group>
      <Text position={[20, 8, -30]} fontSize={0.8} color="white" anchorX="left">Lap {Math.min(lap, laps)}/{laps}</Text>
      <Text position={[20, 7.2, -30]} fontSize={0.5} color="#fbbf24" anchorX="left">Lap Time: {currentLap}</Text>
      <Text position={[20, 6.5, -30]} fontSize={0.5} color="#93c5fd" anchorX="left">Best: {best}</Text>
      {raceOver && (
        <Text position={[0, 3, -8]} fontSize={1.2} color="#22c55e" anchorX="center">FINISH!</Text>
      )}
      <HelpText />
    </group>
  );
}

function HelpText() {
  return (
    <Text position={[0, 1.5, -8]} fontSize={0.35} color="#e5e7eb" anchorX="center">
      WASD/Arrows Drive • Space Brake • R Reset
    </Text>
  );
}

function Lights() {
  return (
    <>
      <hemisphereLight intensity={0.2} groundColor={"#222"} />
      <directionalLight position={[10, 20, 10]} intensity={1.2} castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048} />
      <ambientLight intensity={0.15} />
    </>
  );
}

export default function CrazyGrandPrixMiniClone() {
  const [ready, setReady] = useState(true);
  return (
    <div className="w-full h-full min-h-[520px] bg-black rounded-2xl overflow-hidden">
      <KeyboardControls map={CONTROL_MAP}>
        <Canvas shadows camera={{ fov: 60, position: [-46, 5, 10] }}>
          <color attach="background" args={["#0b0f19"]} />
          <Environment preset="sunset" />
          <Lights />
          <Physics gravity={[0, -9.81, 0]} timeStep="vary">
            <Track laps={3} />
            <Car />
          </Physics>
          <StatsGl />
        </Canvas>
      </KeyboardControls>
      {!ready && (
        <div className="absolute inset-0 grid place-items-center text-white">Loading…</div>
      )}
    </div>
  );
}
