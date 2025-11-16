'use client';

import React, { useState, useEffect, useRef } from 'react';

/**
 * ============================================================================
 * PROFESSIONAL F1 HAAS VF-25 RACING GAME - GRAND PRIX QUALITY (REFINED)
 * ============================================================================
 */

// =================== PHYSICS CONSTANTS ===================
const PHYSICS = {
  // Car specs based on real F1 VF-25
  WEIGHT: 800, // kg (with driver)
  POWER: 1050, // bhp
  MAX_SPEED: 340, // km/h
  DOWNFORCE_LEVELS: [0.5, 1.0, 1.5], // Low, Medium, High
  TIRE_COMPOUNDS: ['SOFT', 'MEDIUM', 'HARD'],

  // Aerodynamics
  DRAG_COEFFICIENT: 0.8,
  DOWNFORCE_COEFFICIENT: 2.5,

  // Tire grip model
  TIRE_GRIP_CURVE: {
    optimal_temp: 95, // Celsius
    min_temp: 40,
    max_temp: 120,
    cold_grip: 0.6,
    optimal_grip: 1.0,
    hot_grip: 0.85,
  },

  // Engine
  MAX_RPM: 15000,
  REDLINE_RPM: 14500,
  GEAR_RATIOS: [4.2, 2.8, 2.0, 1.5, 1.2, 1.0, 0.85, 0.7],

  // Braking
  MAX_BRAKE_DECEL: 5.5, // g's (realistic F1)
  TIRE_FRICTION: 1.3,

  // Suspension
  SUSPENSION_STIFFNESS: 0.95,
  ANTI_ROLL_BAR: 0.88,

  // DRS
  DRS_SPEED_GAIN: 45, // km/h
  DRS_ACTIVATION_DISTANCE: 1000, // meters behind car (not used here, but kept for realism)
};

// =================== TRACK PATH GENERATORS ===================
function generateMonacoPath() {
  const points: { x: number; y: number; ideal_speed: number }[] = [];
  const mainPoints = [
    { x: 200, y: 320 },
    { x: 200, y: 150 },
    { x: 420, y: 150 },
    { x: 420, y: 250 },
    { x: 550, y: 250 },
    { x: 550, y: 100 },
    { x: 750, y: 100 },
    { x: 750, y: 300 },
    { x: 950, y: 300 },
    { x: 950, y: 500 },
    { x: 200, y: 500 },
  ];

  for (let i = 0; i < mainPoints.length; i++) {
    const p1 = mainPoints[i];
    const p2 = mainPoints[(i + 1) % mainPoints.length];
    const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const steps = Math.ceil(dist / 20);

    for (let j = 0; j < steps; j++) {
      const t = j / steps;
      points.push({
        x: p1.x + (p2.x - p1.x) * t,
        y: p1.y + (p2.y - p1.y) * t,
        ideal_speed: 150,
      });
    }
  }
  return points;
}

function generateSilverstonePath() {
  const points: { x: number; y: number; ideal_speed: number }[] = [];
  const mainPoints = [
    { x: 200, y: 500 },
    { x: 300, y: 200 },
    { x: 600, y: 150 },
    { x: 900, y: 250 },
    { x: 950, y: 450 },
    { x: 700, y: 550 },
    { x: 400, y: 600 },
  ];

  for (let i = 0; i < mainPoints.length; i++) {
    const p1 = mainPoints[i];
    const p2 = mainPoints[(i + 1) % mainPoints.length];
    const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const steps = Math.ceil(dist / 25);

    for (let j = 0; j < steps; j++) {
      const t = j / steps;
      points.push({
        x: p1.x + (p2.x - p1.x) * t,
        y: p1.y + (p2.y - p1.y) * t,
        ideal_speed: 220,
      });
    }
  }
  return points;
}

function generateMonzaPath() {
  const points: { x: number; y: number; ideal_speed: number }[] = [];
  const mainPoints = [
    { x: 100, y: 500 },
    { x: 150, y: 250 },
    { x: 400, y: 150 },
    { x: 800, y: 100 },
    { x: 950, y: 350 },
    { x: 900, y: 600 },
    { x: 500, y: 650 },
  ];

  for (let i = 0; i < mainPoints.length; i++) {
    const p1 = mainPoints[i];
    const p2 = mainPoints[(i + 1) % mainPoints.length];
    const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const steps = Math.ceil(dist / 30);

    for (let j = 0; j < steps; j++) {
      const t = j / steps;
      points.push({
        x: p1.x + (p2.x - p1.x) * t,
        y: p1.y + (p2.y - p1.y) * t,
        ideal_speed: 250,
      });
    }
  }
  return points;
}

function generateSpaPath() {
  const points: { x: number; y: number; ideal_speed: number }[] = [];
  const mainPoints = [
    { x: 100, y: 400 },
    { x: 250, y: 150 },
    { x: 600, y: 100 },
    { x: 950, y: 250 },
    { x: 1000, y: 550 },
    { x: 600, y: 650 },
    { x: 200, y: 550 },
  ];

  for (let i = 0; i < mainPoints.length; i++) {
    const p1 = mainPoints[i];
    const p2 = mainPoints[(i + 1) % mainPoints.length];
    const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const steps = Math.ceil(dist / 28);

    for (let j = 0; j < steps; j++) {
      const t = j / steps;
      points.push({
        x: p1.x + (p2.x - p1.x) * t,
        y: p1.y + (p2.y - p1.y) * t,
        ideal_speed: 240,
      });
    }
  }
  return points;
}

function generateSuzukaPath() {
  const points: { x: number; y: number; ideal_speed: number }[] = [];
  const mainPoints = [
    { x: 100, y: 400 },
    { x: 300, y: 150 },
    { x: 700, y: 100 },
    { x: 950, y: 350 },
    { x: 900, y: 650 },
    { x: 400, y: 700 },
    { x: 150, y: 500 },
  ];

  for (let i = 0; i < mainPoints.length; i++) {
    const p1 = mainPoints[i];
    const p2 = mainPoints[(i + 1) % mainPoints.length];
    const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const steps = Math.ceil(dist / 25);

    for (let j = 0; j < steps; j++) {
      const t = j / steps;
      points.push({
        x: p1.x + (p2.x - p1.x) * t,
        y: p1.y + (p2.y - p1.y) * t,
        ideal_speed: 230,
      });
    }
  }
  return points;
}

// =================== TRACK DEFINITIONS ===================
const TRACK_DATABASE = {
  monaco: {
    name: 'Monaco Circuit',
    location: 'Monte Carlo, Monaco',
    length: 3.337,
    turns: 19,
    lapRecordTime: 72909, // 1:12.909 in ms
    trackTemp: 28,
    airTemp: 22,
    difficulty: 10,
    layout: 'street',
    asphaltGrip: 1.1,
    bumps: true,
    description: 'Street circuit, precision required',
    corners: [
      { name: 'Sainte-Dévote', radius: 45, ideal_speed: 95 },
      { name: 'Beau Rivage', radius: 60, ideal_speed: 120 },
      { name: 'Casino Square', radius: 30, ideal_speed: 50 },
      { name: 'Massenet', radius: 45, ideal_speed: 85 },
      { name: 'Casino Hairpin', radius: 25, ideal_speed: 48 },
      { name: 'Portier', radius: 55, ideal_speed: 110 },
      { name: 'Tunnel', radius: 200, ideal_speed: 260 },
      { name: 'Tabac', radius: 40, ideal_speed: 90 },
      { name: 'Swimming Pool', radius: 60, ideal_speed: 125 },
      { name: 'La Rascasse', radius: 35, ideal_speed: 75 },
    ],
    waypoints: generateMonacoPath(),
  },
  silverstone: {
    name: 'Silverstone Circuit',
    location: 'Silverstone, UK',
    length: 5.891,
    turns: 18,
    lapRecordTime: 87097, // 1:27.097
    trackTemp: 32,
    airTemp: 18,
    difficulty: 7,
    layout: 'permanent',
    asphaltGrip: 1.15,
    bumps: false,
    description: 'Fast, flowing, historic',
    corners: [
      { name: 'Copse', radius: 120, ideal_speed: 290 },
      { name: 'Maggotts', radius: 95, ideal_speed: 275 },
      { name: 'Becketts', radius: 85, ideal_speed: 265 },
      { name: 'Chapel', radius: 110, ideal_speed: 280 },
      { name: 'Stowe', radius: 100, ideal_speed: 270 },
      { name: 'Club', radius: 80, ideal_speed: 235 },
    ],
    waypoints: generateSilverstonePath(),
  },
  monza: {
    name: 'Monza Circuit',
    location: 'Monza, Italy',
    length: 5.793,
    turns: 11,
    lapRecordTime: 81046, // 1:21.046
    trackTemp: 36,
    airTemp: 28,
    difficulty: 5,
    layout: 'permanent',
    asphaltGrip: 1.2,
    bumps: false,
    description: 'Temple of Speed, low downforce',
    corners: [
      { name: 'First Chicane', radius: 50, ideal_speed: 140 },
      { name: 'Curva di Lesmo 1', radius: 85, ideal_speed: 220 },
      { name: 'Curva di Lesmo 2', radius: 75, ideal_speed: 210 },
      { name: 'Ascari', radius: 45, ideal_speed: 135 },
      { name: 'Parabolica', radius: 180, ideal_speed: 300 },
    ],
    waypoints: generateMonzaPath(),
  },
  spa: {
    name: 'Spa-Francorchamps',
    location: 'Spa, Belgium',
    length: 7.004,
    turns: 19,
    lapRecordTime: 106286, // 1:46.286
    trackTemp: 22,
    airTemp: 16,
    difficulty: 8,
    layout: 'permanent',
    asphaltGrip: 1.05,
    bumps: true,
    weather: 'variable',
    description: 'Longest track, elevation, weather',
    corners: [
      { name: 'Eau Rouge', radius: 250, ideal_speed: 320 },
      { name: 'Raidillon', radius: 180, ideal_speed: 300 },
      { name: 'Pouhon', radius: 140, ideal_speed: 280 },
      { name: 'Blanchimont', radius: 200, ideal_speed: 310 },
    ],
    waypoints: generateSpaPath(),
  },
  suzuka: {
    name: 'Suzuka Circuit',
    location: 'Suzuka, Japan',
    length: 5.807,
    turns: 18,
    lapRecordTime: 90983, // 1:30.983
    trackTemp: 26,
    airTemp: 20,
    difficulty: 9,
    layout: 'permanent',
    asphaltGrip: 1.12,
    bumps: true,
    description: 'Figure-8, technical, challenging',
    corners: [
      { name: '130R', radius: 130, ideal_speed: 295 },
      { name: 'Spoon Curve', radius: 105, ideal_speed: 275 },
      { name: 'Casio Triangle', radius: 60, ideal_speed: 180 },
      { name: 'Degner', radius: 75, ideal_speed: 215 },
      { name: '1st Sector', radius: 90, ideal_speed: 240 },
    ],
    waypoints: generateSuzukaPath(),
  },
};

// =================== F1 DRIVER GRID ===================
const F1_2025_GRID = [
  { name: 'Max Verstappen', team: 'Red Bull', number: 1, color: '#1e3050' },
  { name: 'Liam Lawson', team: 'Red Bull', number: 30, color: '#1e3050' },
  { name: 'Charles Leclerc', team: 'Ferrari', number: 16, color: '#dc0000' },
  { name: 'Lewis Hamilton', team: 'Ferrari', number: 44, color: '#dc0000' },
  { name: 'Lando Norris', team: 'McLaren', number: 4, color: '#ff8700' },
  { name: 'Oscar Piastri', team: 'McLaren', number: 81, color: '#ff8700' },
  { name: 'George Russell', team: 'Mercedes', number: 63, color: '#00a19a' },
  { name: 'Kimi Antonelli', team: 'Mercedes', number: 12, color: '#00a19a' },
  { name: 'Fernando Alonso', team: 'Aston Martin', number: 14, color: '#006f62' },
  { name: 'Lance Stroll', team: 'Aston Martin', number: 18, color: '#006f62' },
  { name: 'Pierre Gasly', team: 'Alpine', number: 10, color: '#0082fa' },
  { name: 'Jack Doohan', team: 'Alpine', number: 7, color: '#0082fa' },
  { name: 'Alex Albon', team: 'Williams', number: 23, color: '#005aff' },
  { name: 'Carlos Sainz', team: 'Williams', number: 55, color: '#005aff' },
  { name: 'Yuki Tsunoda', team: 'Racing Bulls', number: 22, color: '#2d826d' },
  { name: 'Isack Hadjar', team: 'Racing Bulls', number: 6, color: '#2d826d' },
  { name: 'Esteban Ocon', team: 'Haas', number: 31, color: '#ffffff' },
  { name: 'Oliver Bearman', team: 'Haas', number: 87, color: '#ffffff' },
  { name: 'Nico Hülkenberg', team: 'Kick Sauber', number: 27, color: '#1e3050' },
  { name: 'Gabriel Bortoleto', team: 'Kick Sauber', number: 5, color: '#1e3050' },
];

// =================== GAME STATE INTERFACE ===================
interface GameCar {
  id: string;
  name: string;
  number: number;
  team: string;

  // Position & Velocity
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;

  // Performance
  speed: number; // km/h
  gear: number;
  rpm: number;
  throttle: number; // 0-1
  brake: number; // 0-1
  steering: number; // -1 to 1

  // Tires
  tire_compound: string;
  tire_temps: number[]; // [FL, FR, RL, RR]
  tire_wear: number; // 0-1
  grip_level: number; // 0-1

  // Engine
  fuel: number;
  drs_available: boolean;
  drs_active: boolean;

  // Status
  lap_time: number; // current lap ms
  best_lap_time: number; // best lap ms
  current_lap: number;
  position: number;
  laps_completed: number;
  last_sector_time: number;

  // Lap detection
  has_crossed_start: boolean;

  // Collision detection
  is_crashed: boolean;
  crash_timer: number;

  // AI specific
  is_player: boolean;
  ai_behavior: string;
}

interface GameState {
  mode: 'menu' | 'track-select' | 'racing' | 'paused' | 'results';
  track: keyof typeof TRACK_DATABASE;
  raceMode: 'race' | 'timeTrial';
  sessionTime: number;
  currentLap: number;
  totalLaps: number;
}

interface InputState {
  throttle: number;
  brake: number;
  steer: number;
  drs: boolean;
}

// =================== ADVANCED PHYSICS ENGINE ===================
class AdvancedPhysicsEngine {
  static calculateGripLevel(tireTemp: number, _compound: string): number {
    const { optimal_temp, min_temp, max_temp, cold_grip, optimal_grip, hot_grip } =
      PHYSICS.TIRE_GRIP_CURVE;

    if (tireTemp < min_temp) return cold_grip;
    if (tireTemp > max_temp) return cold_grip * 0.7;
    if (tireTemp < optimal_temp) {
      const ratio = (tireTemp - min_temp) / (optimal_temp - min_temp);
      return cold_grip + (optimal_grip - cold_grip) * ratio;
    }
    const ratio = (tireTemp - optimal_temp) / (max_temp - optimal_temp);
    return optimal_grip + (hot_grip - optimal_grip) * ratio;
  }

  static updateCarPhysics(car: GameCar, _input: InputState, _track: any, dt: number) {
    // Tire temperature update
    const loadOnTires = Math.abs(car.steering) + Math.abs(car.throttle) + Math.abs(car.brake);
    car.tire_temps = car.tire_temps.map((temp) => {
      const targetTemp = 60 + loadOnTires * 35;
      return temp + (targetTemp - temp) * 0.05;
    });

    // Calculate grip
    const avgTireTemp = car.tire_temps.reduce((a, b) => a + b) / 4;
    car.grip_level = this.calculateGripLevel(avgTireTemp, car.tire_compound);

    // Engine & RPM
    const speedInRPM = (car.speed / PHYSICS.MAX_SPEED) * PHYSICS.MAX_RPM;
    car.rpm = car.throttle > 0 ? Math.max(speedInRPM, car.rpm - 200 * dt) : speedInRPM;
    car.rpm = Math.min(car.rpm, PHYSICS.MAX_RPM);

    // Gear calculation
    car.gear = Math.max(1, Math.min(8, Math.floor((car.rpm / PHYSICS.MAX_RPM) * 8) + 1));

    // Aerodynamic forces (simplified)
    const airResistance = (car.speed * car.speed) / 1000;

    // Acceleration
    if (car.throttle > 0 && !car.is_crashed) {
      const acceleration = (car.throttle * PHYSICS.POWER) / (car.speed + 50) - airResistance;
      car.speed = Math.min(car.speed + acceleration * dt * 0.01, PHYSICS.MAX_SPEED);
    }

    // Braking
    if (car.brake > 0) {
      const brakingForce = car.brake * PHYSICS.MAX_BRAKE_DECEL * car.grip_level;
      car.speed = Math.max(0, car.speed - brakingForce * dt);
    }

    // Steering & cornering
    if (car.speed > 5) {
      const corneringG = (car.speed * car.speed) / 127; // Simplified
      const maxSteer = Math.max(0.1, 1 - corneringG / 2);
      car.angle += car.steering * maxSteer * (car.speed / PHYSICS.MAX_SPEED) * dt;
    }

    // Position update
    car.vx = Math.cos(car.angle) * car.speed * dt * 0.05;
    car.vy = Math.sin(car.angle) * car.speed * dt * 0.05;
    car.x += car.vx;
    car.y += car.vy;

    // Tire wear
    const wearRate =
      (Math.abs(car.steering) + Math.abs(car.throttle) + Math.abs(car.brake)) * 0.0001;
    car.tire_wear = Math.min(1, car.tire_wear + wearRate * dt);

    // Fuel consumption
    car.fuel = Math.max(0, car.fuel - car.throttle * 0.1 * dt);

    // DRS logic
    car.drs_available = car.speed > 280 && car.speed < PHYSICS.MAX_SPEED;

    // Crash recovery
    if (car.is_crashed) {
      car.crash_timer -= dt;
      if (car.crash_timer <= 0) {
        car.is_crashed = false;
      }
    }

    // Track boundary collision
    if (car.x < 50 || car.x > 1230 || car.y < 50 || car.y > 670) {
      car.speed *= 0.5;
      car.is_crashed = true;
      car.crash_timer = 1;
      car.x = Math.max(50, Math.min(1230, car.x));
      car.y = Math.max(50, Math.min(670, car.y));
    }
  }

  static checkCollisions(cars: GameCar[]) {
    for (let i = 0; i < cars.length; i++) {
      for (let j = i + 1; j < cars.length; j++) {
        const dx = cars[j].x - cars[i].x;
        const dy = cars[j].y - cars[i].y;
        const distance = Math.hypot(dx, dy);

        if (distance < 30) {
          cars[i].speed *= 0.7;
          cars[j].speed *= 0.7;
          cars[i].is_crashed = true;
          cars[j].is_crashed = true;
          cars[i].crash_timer = 0.5;
          cars[j].crash_timer = 0.5;
        }
      }
    }
  }
}

// =================== RENDERING ENGINE ===================
class ProfessionalRenderer {
  static drawTrack(ctx: CanvasRenderingContext2D, track: any) {
    // Background
    ctx.fillStyle = '#0a0a0a';
    ctx.fillRect(0, 0, 1280, 720);

    const waypoints = track.waypoints || [];
    if (waypoints.length > 0) {
      // Track surface
      ctx.fillStyle = '#1a1a1a';
      ctx.beginPath();
      ctx.moveTo(waypoints[0].x, waypoints[0].y);

      for (let i = 1; i < waypoints.length; i++) {
        const p = waypoints[i];
        ctx.lineTo(p.x, p.y);
      }
      ctx.closePath();
      ctx.fill();

      // Kerbs
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Inner grass / center decoration
      ctx.fillStyle = '#0d3d0d';
      ctx.beginPath();
      ctx.arc(640, 360, 200, 0, Math.PI * 2);
      ctx.fill();

      // Start/finish line
      ctx.fillStyle = '#FFD700';
      ctx.fillRect(waypoints[0].x - 25, waypoints[0].y - 5, 50, 10);

      // Sector markers
      const sectorPoints = Math.floor(waypoints.length / 3);
      for (let i = 1; i < 3; i++) {
        const idx = sectorPoints * i;
        const p = waypoints[idx];
        ctx.fillStyle = i === 1 ? '#00FF00' : '#FF00FF';
        ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
      }
    }
  }

  static drawCar(ctx: CanvasRenderingContext2D, car: GameCar, isPlayer: boolean) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(-10, -5, 20, 10);

    // Car body
    ctx.fillStyle = isPlayer ? '#E10600' : car.team === 'Haas' ? '#000000' : '#666666';
    ctx.fillRect(-10, -5, 20, 10);

    // Haas livery details
    if (isPlayer || car.team === 'Haas') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-8, -4, 3, 8);
      ctx.fillStyle = '#E10600';
      ctx.fillRect(3, -4, 2, 8);
    }

    // DRS wing
    if (car.drs_active) {
      ctx.fillStyle = '#00FF00';
      ctx.fillRect(-12, -3, 4, 6);
      ctx.fillRect(8, -3, 4, 6);
    }

    // Headlights
    ctx.fillStyle = '#FFFF00';
    ctx.fillRect(-8, -2, 1, 1);
    ctx.fillRect(-8, 1, 1, 1);

    ctx.restore();

    // Speed lines
    if (car.speed > 250) {
      ctx.strokeStyle = `rgba(255, 107, 107, ${(car.speed / 340) * 0.5})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(car.x - 20, car.y);
      ctx.lineTo(car.x - 50, car.y);
      ctx.stroke();
    }

    // DRS indicator light
    if (car.drs_available && car.drs_active) {
      ctx.fillStyle = '#00FF00';
      ctx.beginPath();
      ctx.arc(car.x, car.y - 15, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  static drawHUD(ctx: CanvasRenderingContext2D, car: GameCar, track: any) {
    // Telemetry panel - Left
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(10, 10, 280, 160);

    ctx.fillStyle = '#E10600';
    ctx.font = 'bold 14px Arial';

    ctx.fillText(`SPEED: ${Math.round(car.speed)} km/h`, 20, 35);
    ctx.fillText(`RPM: ${Math.round(car.rpm / 100)}x100`, 20, 60);
    ctx.fillText(`GEAR: ${car.gear}`, 20, 85);
    ctx.fillText(`THROTTLE: ${Math.round(car.throttle * 100)}%`, 20, 110);
    ctx.fillText(`BRAKE: ${Math.round(car.brake * 100)}%`, 20, 135);
    ctx.fillText(`POSITION: ${car.position}/20`, 20, 160);

    // Lap times - Right
    ctx.fillRect(1000, 10, 270, 160);
    const lapSec = car.lap_time / 1000;
    const bestLapSec =
      car.best_lap_time === Infinity ? '--.--' : (car.best_lap_time / 1000).toFixed(2);

    ctx.fillText(`LAP TIME: ${lapSec.toFixed(2)}s`, 1010, 35);
    ctx.fillText(`BEST LAP: ${bestLapSec}s`, 1010, 60);
    ctx.fillText(`LAP: ${car.current_lap}`, 1010, 85);
    ctx.fillText(`FUEL: ${Math.round(car.fuel)}L`, 1010, 110);
    ctx.fillText(`TRACK: ${track.name}`, 1010, 135);

    const diffSec =
      car.best_lap_time === Infinity ? null : (car.lap_time - car.best_lap_time) / 1000;
    if (diffSec === null) {
      ctx.fillText('DIFF: --', 1010, 160);
    } else {
      const sign = diffSec > 0 ? '+' : '';
      ctx.fillText(`DIFF: ${sign}${diffSec.toFixed(2)}s`, 1010, 160);
    }

    // Tire status - Bottom Left
    ctx.fillRect(10, 590, 280, 120);

    const tireWearColor =
      car.tire_wear < 0.33 ? '#00FF00' : car.tire_wear < 0.66 ? '#FFFF00' : '#FF0000';
    ctx.fillStyle = tireWearColor;
    ctx.fillText(`TIRE WEAR: ${Math.round(car.tire_wear * 100)}%`, 20, 615);
    ctx.fillText(`COMPOUND: ${car.tire_compound}`, 20, 640);

    // Tire temperatures
    ctx.font = '12px Arial';
    ctx.fillText(`FL: ${Math.round(car.tire_temps[0])}°C`, 20, 660);
    ctx.fillText(`FR: ${Math.round(car.tire_temps[1])}°C`, 80, 660);
    ctx.fillText(`RL: ${Math.round(car.tire_temps[2])}°C`, 140, 660);
    ctx.fillText(`RR: ${Math.round(car.tire_temps[3])}°C`, 200, 660);
    ctx.fillText(`AVG GRIP: ${(car.grip_level * 100).toFixed(1)}%`, 20, 685);

    // DRS status
    ctx.font = 'bold 14px Arial';
    if (car.drs_available && car.drs_active) {
      ctx.fillStyle = '#00FF00';
      ctx.fillText('DRS ACTIVE', 1010, 595);
    } else if (car.drs_available) {
      ctx.fillStyle = '#FFFF00';
      ctx.fillText('DRS READY', 1010, 595);
    } else {
      ctx.fillStyle = '#FF0000';
      ctx.fillText('DRS NOT AVAILABLE', 1010, 595);
    }

    // Minimap
    this.drawMinimap(ctx, car, track);
  }

  static drawMinimap(ctx: CanvasRenderingContext2D, car: GameCar, track: any) {
    const minimapX = 1000;
    const minimapY = 590;
    const minimapW = 270;
    const minimapH = 120;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
    ctx.fillRect(minimapX, minimapY, minimapW, minimapH);

    ctx.strokeStyle = '#E10600';
    ctx.lineWidth = 2;
    ctx.strokeRect(minimapX, minimapY, minimapW, minimapH);

    const waypoints = track.waypoints || [];
    if (waypoints.length > 0) {
      const scaleX = minimapW / 1280;
      const scaleY = minimapH / 720;

      // Track outline
      ctx.strokeStyle = '#444444';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < waypoints.length; i += 5) {
        const p = waypoints[i];
        const x = minimapX + p.x * scaleX;
        const y = minimapY + p.y * scaleY;

        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();

      // Player position
      ctx.fillStyle = '#E10600';
      ctx.beginPath();
      ctx.arc(minimapX + car.x * scaleX, minimapY + car.y * scaleY, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  static drawLeaderboard(ctx: CanvasRenderingContext2D, cars: GameCar[]) {
    const sorted = [...cars].sort((a, b) => a.position - b.position);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(10, 180, 300, 400);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 14px Arial';
    ctx.fillText('LEADERBOARD', 20, 205);

    ctx.font = '12px Arial';
    sorted.slice(0, 15).forEach((car, idx) => {
      const y = 230 + idx * 22;
      const color = car.is_player ? '#E10600' : '#CCCCCC';
      ctx.fillStyle = color;
      ctx.fillText(
        `${car.position}. ${car.name.slice(0, 12)} +${(Math.random() * 2).toFixed(2)}s`,
        20,
        y
      );
    });
  }
}

// =================== MAIN GAME COMPONENT ===================
export default function F1ProRacingGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState<GameState>({
    mode: 'menu',
    track: 'monaco',
    raceMode: 'race',
    sessionTime: 0,
    currentLap: 1,
    totalLaps: 5,
  });

  const inputRef = useRef<InputState>({
    throttle: 0,
    brake: 0,
    steer: 0,
    drs: false,
  });

  const gameRef = useRef<{
    playerCar: GameCar | null;
    aiCars: GameCar[];
    lastFrameTime: number;
  }>({
    playerCar: null,
    aiCars: [],
    lastFrameTime: Date.now(),
  });

  // Keyboard controls
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key;
      if (key === 'ArrowUp' || key === 'w' || key === 'W') inputRef.current.throttle = 1;
      if (key === 'ArrowDown' || key === 's' || key === 'S') inputRef.current.brake = 1;
      if (key === 'ArrowLeft' || key === 'a' || key === 'A') inputRef.current.steer = -1;
      if (key === 'ArrowRight' || key === 'd' || key === 'D') inputRef.current.steer = 1;
      if (key === 'Shift') inputRef.current.drs = true;
      if (key === 'Escape') pauseGame();
      if (key === 'r' || key === 'R') restartRace();
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const key = e.key;
      if (key === 'ArrowUp' || key === 'w' || key === 'W') inputRef.current.throttle = 0;
      if (key === 'ArrowDown' || key === 's' || key === 'S') inputRef.current.brake = 0;
      if (key === 'ArrowLeft' || key === 'a' || key === 'A') inputRef.current.steer = 0;
      if (key === 'ArrowRight' || key === 'd' || key === 'D') inputRef.current.steer = 0;
      if (key === 'Shift') inputRef.current.drs = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  const startRace = (trackKey: keyof typeof TRACK_DATABASE) => {
    const track = TRACK_DATABASE[trackKey];

    // Create player car
    const playerCar: GameCar = {
      id: 'player',
      name: 'You',
      number: 31,
      team: 'Haas',
      x: 200,
      y: 360,
      vx: 0,
      vy: 0,
      angle: 0,
      speed: 0,
      gear: 1,
      rpm: 0,
      throttle: 0,
      brake: 0,
      steering: 0,
      tire_compound: 'SOFT',
      tire_temps: [80, 80, 80, 80],
      tire_wear: 0,
      grip_level: 1,
      fuel: 110,
      drs_available: false,
      drs_active: false,
      lap_time: 0,
      best_lap_time: Infinity,
      current_lap: 1,
      position: 1,
      laps_completed: 0,
      last_sector_time: 0,
      has_crossed_start: false,
      is_crashed: false,
      crash_timer: 0,
      is_player: true,
      ai_behavior: 'player',
    };

    // Create AI cars
    const aiCars: GameCar[] = F1_2025_GRID.slice(0, 19).map((driver, idx) => ({
      id: `ai-${idx}`,
      name: driver.name,
      number: driver.number,
      team: driver.team,
      x: 200 + idx * 30,
      y: 360 + ((idx % 2) * 40 - 20),
      vx: 0,
      vy: 0,
      angle: 0,
      speed: Math.random() * 50 + 150,
      gear: 2,
      rpm: 3000,
      throttle: 0.8,
      brake: 0,
      steering: 0,
      tire_compound: 'MEDIUM',
      tire_temps: [85, 85, 85, 85],
      tire_wear: Math.random() * 0.1,
      grip_level: 0.9,
      fuel: 110,
      drs_available: false,
      drs_active: false,
      lap_time: 0,
      best_lap_time: Math.random() * 5000 + 70000,
      current_lap: 1,
      position: idx + 2,
      laps_completed: 0,
      last_sector_time: 0,
      has_crossed_start: false,
      is_crashed: false,
      crash_timer: 0,
      is_player: false,
      ai_behavior: 'racing',
    }));

    gameRef.current = {
      playerCar,
      aiCars,
      lastFrameTime: Date.now(),
    };

    setGameState({
      mode: 'racing',
      track: trackKey,
      raceMode: 'race',
      sessionTime: 0,
      currentLap: 1,
      totalLaps: 5,
    });
  };

  const pauseGame = () => {
    setGameState((prev) => ({
      ...prev,
      mode: prev.mode === 'racing' ? 'paused' : 'racing',
    }));
  };

  const restartRace = () => {
    startRace(gameState.track);
  };

  // Game loop
  useEffect(() => {
    if (gameState.mode !== 'racing' || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationId: number;

    const gameLoop = () => {
      const now = Date.now();
      const dt = (now - gameRef.current.lastFrameTime) / 1000;
      gameRef.current.lastFrameTime = now;

      const track = TRACK_DATABASE[gameState.track];

      if (gameRef.current.playerCar) {
        const player = gameRef.current.playerCar;

        // Update player inputs
        player.throttle = inputRef.current.throttle;
        player.brake = inputRef.current.brake;
        player.steering = inputRef.current.steer;
        player.drs_active = inputRef.current.drs && player.drs_available;

        // Physics update
        AdvancedPhysicsEngine.updateCarPhysics(player, inputRef.current, track, dt);

        // Lap time
        player.lap_time += dt * 1000;

        // Simple lap detection at start/finish
        const wps = track.waypoints || [];
        if (wps.length > 0) {
          const start = wps[0];
          const distToStart = Math.hypot(player.x - start.x, player.y - start.y);
          const enterRadius = 25;
          const exitRadius = 40;

          if (!player.has_crossed_start && distToStart < enterRadius && player.lap_time > 5000) {
            // Lap completed
            player.laps_completed += 1;
            player.current_lap += 1;
            if (player.lap_time < player.best_lap_time) {
              player.best_lap_time = player.lap_time;
            }
            player.lap_time = 0;
            player.has_crossed_start = true;

            setGameState((prev) => ({
              ...prev,
              currentLap: player.current_lap,
            }));

            if (player.current_lap > gameState.totalLaps) {
              setGameState((prev) => ({ ...prev, mode: 'results' }));
            }
          }

          if (player.has_crossed_start && distToStart > exitRadius) {
            player.has_crossed_start = false;
          }
        }

        // Update AI
        gameRef.current.aiCars.forEach((aiCar) => {
          const aiInput: InputState = {
            throttle: Math.random() > 0.3 ? 1 : Math.random() * 0.5,
            brake: Math.random() > 0.85 ? Math.random() * 0.8 : 0,
            steer: (Math.random() - 0.5) * 0.4,
            drs: Math.random() > 0.95,
          };
          aiCar.throttle = aiInput.throttle;
          aiCar.brake = aiInput.brake;
          aiCar.steering = aiInput.steer;
          aiCar.drs_active = aiInput.drs && aiCar.drs_available;

          AdvancedPhysicsEngine.updateCarPhysics(aiCar, aiInput, track, dt);
          aiCar.lap_time += dt * 1000;
        });

        // Collisions
        AdvancedPhysicsEngine.checkCollisions([player, ...gameRef.current.aiCars]);

        // Update positions (by laps completed, then lap time)
        const allCars = [player, ...gameRef.current.aiCars];
        allCars.sort((a, b) => {
          if (a.laps_completed !== b.laps_completed) {
            return b.laps_completed - a.laps_completed;
          }
          return a.lap_time - b.lap_time;
        });
        allCars.forEach((car, idx) => {
          car.position = idx + 1;
        });

        // Render
        ProfessionalRenderer.drawTrack(ctx, track);

        // AI first
        gameRef.current.aiCars.forEach((aiCar) => {
          ProfessionalRenderer.drawCar(ctx, aiCar, false);
        });

        // Player
        ProfessionalRenderer.drawCar(ctx, player, true);

        // HUD & leaderboard
        ProfessionalRenderer.drawHUD(ctx, player, track);
        ProfessionalRenderer.drawLeaderboard(ctx, allCars);
      }

      animationId = requestAnimationFrame(gameLoop);
    };

    animationId = requestAnimationFrame(gameLoop);

    return () => cancelAnimationFrame(animationId);
  }, [gameState.mode, gameState.track, gameState.totalLaps]);

  // =================== UI RENDERING ===================
  if (gameState.mode === 'menu') {
    return (
      <div className="flex items-center justify-center min-h-screen bg-black">
        <div className="text-center">
          <h1 className="text-7xl font-bold text-red-600 mb-8">F1 PRO RACING</h1>
          <h2 className="text-2xl text-white mb-12">Haas VF-25 | 2025 Season</h2>
          <button
            onClick={() => setGameState((prev) => ({ ...prev, mode: 'track-select' }))}
            className="bg-red-600 hover:bg-red-700 px-12 py-4 rounded-lg text-white font-bold text-xl mb-4 w-96"
          >
            START RACE
          </button>
          <button
            onClick={() => startRace('monaco')}
            className="bg-gray-700 hover:bg-gray-600 px-12 py-4 rounded-lg text-white font-bold text-xl w-96"
          >
            QUICK START (MONACO)
          </button>
        </div>
      </div>
    );
  }

  if (gameState.mode === 'track-select') {
    return (
      <div className="flex items-center justify-center min-h-screen bg-black p-8">
        <div className="text-center">
          <h2 className="text-4xl font-bold text-red-600 mb-12">SELECT A TRACK</h2>
          <div className="grid grid-cols-3 gap-6 max-w-4xl">
            {Object.entries(TRACK_DATABASE).map(([key, track]) => (
              <button
                key={key}
                onClick={() => startRace(key as keyof typeof TRACK_DATABASE)}
                className="bg-gray-900 hover:bg-red-600 border-2 border-red-600 p-6 rounded-lg text-white transition-all"
              >
                <div className="font-bold text-lg">{track.name}</div>
                <div className="text-sm text-gray-300">{track.location}</div>
                <div className="text-xs text-gray-400 mt-2">
                  {track.length} km | {track.turns} corners
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (gameState.mode === 'paused') {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-5xl font-bold text-red-600 mb-8">PAUSED</h2>
          <button
            onClick={pauseGame}
            className="bg-red-600 hover:bg-red-700 px-12 py-4 rounded-lg text-white font-bold text-xl mb-4 w-80"
          >
            RESUME
          </button>
          <button
            onClick={restartRace}
            className="bg-red-600 hover:bg-red-700 px-12 py-4 rounded-lg text-white font-bold text-xl mb-4 w-80"
          >
            RESTART
          </button>
          <button
            onClick={() => setGameState((prev) => ({ ...prev, mode: 'menu' }))}
            className="bg-gray-700 hover:bg-gray-600 px-12 py-4 rounded-lg text-white font-bold text-xl w-80"
          >
            QUIT TO MENU
          </button>
        </div>
      </div>
    );
  }

  // Results mode just shows last frame for now (no overlay yet)
  return (
    <div className="w-screen h-screen bg-black overflow-hidden">
      <canvas ref={canvasRef} width={1280} height={720} className="w-full h-full" />
      <div className="fixed bottom-4 left-4 text-white text-sm bg-black bg-opacity-50 p-3 rounded">
        ↑↓←→ Drive | Shift: DRS | R: Restart | Esc: Pause
      </div>
    </div>
  );
}
