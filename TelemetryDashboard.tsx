import { useState, useEffect } from 'react';
import { Activity, TrendingUp, Zap, Gauge, Clock, Flag, Thermometer, Droplets, Wind, Battery, Cpu, Radio } from 'lucide-react';

export default function TelemetryDashboard() {
  const [telemetryHistory, setTelemetryHistory] = useState<number[]>([]);
  const [rpmHistory, setRpmHistory] = useState<number[]>([]);
  const [speedStats, setSpeedStats] = useState({ min: 0, max: 0, avg: 0 });
  const [rpmStats, setRpmStats] = useState({ min: 0, max: 0, avg: 0 });

  useEffect(() => {
    const interval = setInterval(() => {
      setTelemetryHistory((prev) => {
        const newSpeed = 200 + Math.random() * 140;
        const updated = [...prev.slice(-29), newSpeed];
        if (updated.length > 0) {
          setSpeedStats({
            min: Math.min(...updated),
            max: Math.max(...updated),
            avg: updated.reduce((a, b) => a + b, 0) / updated.length
          });
        }
        return updated;
      });
      setRpmHistory((prev) => {
        const newRpm = 8000 + Math.random() * 6000;
        const updated = [...prev.slice(-29), newRpm];
        if (updated.length > 0) {
          setRpmStats({
            min: Math.min(...updated),
            max: Math.max(...updated),
            avg: updated.reduce((a, b) => a + b, 0) / updated.length
          });
        }
        return updated;
      });
    }, 200);

    return () => clearInterval(interval);
  }, []);

  const sessions = [
    { id: 1, name: 'Race Simulation #4', driver: 'K. Magnussen', track: 'Bahrain', laps: 57, status: 'active', avgSpeed: 217.4, topSpeed: 342.1, duration: '1:34:23' },
    { id: 2, name: 'Qualifying Run #2', driver: 'N. Hulkenberg', track: 'Jeddah', laps: 12, status: 'completed', avgSpeed: 245.8, topSpeed: 351.3, duration: '0:28:15' },
    { id: 3, name: 'Practice Session #1', driver: 'K. Magnussen', track: 'Melbourne', laps: 34, status: 'completed', avgSpeed: 198.2, topSpeed: 312.7, duration: '1:12:45' },
  ];

  const renderSpeedGraph = () => {
    const maxSpeed = 350;
    const height = 120;
    const width = 100;

    const thresholds = [
      { value: 300, label: '300', color: 'rgba(239, 68, 68, 0.3)' },
      { value: 250, label: '250', color: 'rgba(251, 191, 36, 0.3)' },
      { value: 200, label: '200', color: 'rgba(34, 211, 238, 0.3)' },
    ];

    return (
      <svg className="w-full" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
        <defs>
          <linearGradient id="speedGradient" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="rgb(239, 68, 68)" stopOpacity="0.6" />
            <stop offset="100%" stopColor="rgb(239, 68, 68)" stopOpacity="0.05" />
          </linearGradient>
        </defs>

        {thresholds.map((threshold) => {
          const y = height - (threshold.value / maxSpeed) * height;
          return (
            <g key={threshold.value}>
              <line
                x1="0"
                y1={y}
                x2={width}
                y2={y}
                stroke={threshold.color}
                strokeWidth="1"
                strokeDasharray="4,4"
              />
              <text
                x="2"
                y={y - 2}
                fill="rgba(156, 163, 175, 0.8)"
                fontSize="8"
                fontFamily="monospace"
              >
                {threshold.label}
              </text>
            </g>
          );
        })}

        <path
          d={telemetryHistory.map((speed, idx) => {
            const x = (idx / 29) * width;
            const y = height - (speed / maxSpeed) * height;
            return `${idx === 0 ? 'M' : 'L'} ${x} ${y}`;
          }).join(' ')}
          fill="none"
          stroke="rgb(239, 68, 68)"
          strokeWidth="2.5"
          className="drop-shadow-[0_0_8px_rgba(239,68,68,0.6)]"
        />

        <path
          d={`${telemetryHistory.map((speed, idx) => {
            const x = (idx / 29) * width;
            const y = height - (speed / maxSpeed) * height;
            return `${idx === 0 ? 'M' : 'L'} ${x} ${y}`;
          }).join(' ')} L ${width} ${height} L 0 ${height} Z`}
          fill="url(#speedGradient)"
        />

        {telemetryHistory.length > 0 && (
          <circle
            cx={((telemetryHistory.length - 1) / 29) * width}
            cy={height - (telemetryHistory[telemetryHistory.length - 1] / maxSpeed) * height}
            r="3"
            fill="rgb(239, 68, 68)"
            className="animate-pulse"
          />
        )}
      </svg>
    );
  };

  const renderRpmGraph = () => {
    const maxRpm = 15000;
    const height = 120;
    const width = 100;

    const thresholds = [
      { value: 13000, label: '13k', color: 'rgba(239, 68, 68, 0.3)', zone: 'DANGER' },
      { value: 11000, label: '11k', color: 'rgba(251, 191, 36, 0.3)', zone: 'OPTIMAL' },
      { value: 9000, label: '9k', color: 'rgba(34, 211, 238, 0.3)', zone: 'SAFE' },
    ];

    return (
      <svg className="w-full" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
        <defs>
          <linearGradient id="rpmGradient" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="rgb(34, 211, 238)" stopOpacity="0.6" />
            <stop offset="100%" stopColor="rgb(34, 211, 238)" stopOpacity="0.05" />
          </linearGradient>
          <linearGradient id="rpmGradientWarning" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="rgb(251, 191, 36)" stopOpacity="0.6" />
            <stop offset="100%" stopColor="rgb(251, 191, 36)" stopOpacity="0.05" />
          </linearGradient>
          <linearGradient id="rpmGradientDanger" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="rgb(239, 68, 68)" stopOpacity="0.6" />
            <stop offset="100%" stopColor="rgb(239, 68, 68)" stopOpacity="0.05" />
          </linearGradient>
        </defs>

        {thresholds.map((threshold) => {
          const y = height - (threshold.value / maxRpm) * height;
          return (
            <g key={threshold.value}>
              <line
                x1="0"
                y1={y}
                x2={width}
                y2={y}
                stroke={threshold.color}
                strokeWidth="1"
                strokeDasharray="4,4"
              />
              <text
                x="2"
                y={y - 2}
                fill="rgba(156, 163, 175, 0.8)"
                fontSize="8"
                fontFamily="monospace"
              >
                {threshold.label}
              </text>
            </g>
          );
        })}

        {rpmHistory.map((rpm, idx) => {
          const x = (idx / 29) * width;
          const y = height - (rpm / maxRpm) * height;
          let gradientId = 'rpmGradient';
          let strokeColor = 'rgb(34, 211, 238)';

          if (rpm >= 13000) {
            gradientId = 'rpmGradientDanger';
            strokeColor = 'rgb(239, 68, 68)';
          } else if (rpm >= 11000) {
            gradientId = 'rpmGradientWarning';
            strokeColor = 'rgb(251, 191, 36)';
          }

          if (idx === 0) return null;

          const prevX = ((idx - 1) / 29) * width;
          const prevY = height - (rpmHistory[idx - 1] / maxRpm) * height;

          return (
            <g key={idx}>
              <line
                x1={prevX}
                y1={prevY}
                x2={x}
                y2={y}
                stroke={strokeColor}
                strokeWidth="2.5"
                className="drop-shadow-[0_0_8px_rgba(34,211,238,0.6)]"
              />
              <path
                d={`M ${prevX} ${prevY} L ${x} ${y} L ${x} ${height} L ${prevX} ${height} Z`}
                fill={`url(#${gradientId})`}
              />
            </g>
          );
        })}

        {rpmHistory.length > 0 && (
          <circle
            cx={((rpmHistory.length - 1) / 29) * width}
            cy={height - (rpmHistory[rpmHistory.length - 1] / maxRpm) * height}
            r="3"
            fill={rpmHistory[rpmHistory.length - 1] >= 13000 ? 'rgb(239, 68, 68)' : rpmHistory[rpmHistory.length - 1] >= 11000 ? 'rgb(251, 191, 36)' : 'rgb(34, 211, 238)'}
            className="animate-pulse"
          />
        )}
      </svg>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-black via-gray-900 to-black pt-20 pb-8 px-6">
      <div className="container mx-auto">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h2 className="text-4xl font-bold text-white mb-2 flex items-center space-x-3">
              <Activity className="w-10 h-10 text-red-500 animate-pulse" />
              <span>Telemetry Dashboard</span>
            </h2>
            <p className="text-cyan-400 text-sm">Real-time performance metrics & session analytics</p>
          </div>
          <div className="flex items-center space-x-2 bg-green-500/20 border border-green-500/30 rounded-lg px-4 py-2">
            <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
            <span className="text-green-400 font-bold text-sm">LIVE</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <div className="bg-gradient-to-br from-gray-900 to-black rounded-xl border border-red-500/30 p-6 shadow-lg hover:shadow-red-500/20 transition-all duration-300 hover:border-red-500/50">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-gradient-to-br from-red-600 to-red-800 rounded-lg flex items-center justify-center">
                  <TrendingUp className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-white font-bold text-lg">Speed Profile</h3>
                  <p className="text-gray-400 text-xs">Live tracking - Last 6 seconds</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-3xl font-bold text-red-400">
                  {telemetryHistory[telemetryHistory.length - 1]?.toFixed(0) || 0}
                </p>
                <p className="text-cyan-400 text-xs">km/h</p>
              </div>
            </div>
            <div className="h-32">
              {renderSpeedGraph()}
            </div>
            <div className="mt-4">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="text-gray-500">0s</span>
                <span className="text-gray-500">3s</span>
                <span className="text-gray-500">6s</span>
              </div>
              <div className="flex items-center justify-between text-xs pt-2 border-t border-gray-800">
                <div className="flex items-center space-x-1">
                  <span className="text-gray-500">Min:</span>
                  <span className="text-cyan-400 font-mono">{speedStats.min.toFixed(0)}</span>
                </div>
                <div className="flex items-center space-x-1">
                  <span className="text-gray-500">Avg:</span>
                  <span className="text-cyan-400 font-mono">{speedStats.avg.toFixed(0)}</span>
                </div>
                <div className="flex items-center space-x-1">
                  <span className="text-gray-500">Max:</span>
                  <span className="text-red-400 font-mono">{speedStats.max.toFixed(0)}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-gray-900 to-black rounded-xl border border-cyan-500/30 p-6 shadow-lg hover:shadow-cyan-500/20 transition-all duration-300 hover:border-cyan-500/50">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-gradient-to-br from-cyan-600 to-blue-800 rounded-lg flex items-center justify-center">
                  <Activity className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-white font-bold text-lg">RPM Profile</h3>
                  <p className="text-gray-400 text-xs">Engine performance - Last 6 seconds</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-3xl font-bold text-cyan-400">
                  {rpmHistory[rpmHistory.length - 1]?.toFixed(0) || 0}
                </p>
                <p className="text-cyan-400 text-xs">RPM</p>
              </div>
            </div>
            <div className="h-32">
              {renderRpmGraph()}
            </div>
            <div className="mt-4">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="text-gray-500">0s</span>
                <span className="text-gray-500">3s</span>
                <span className="text-gray-500">6s</span>
              </div>
              <div className="flex items-center justify-between text-xs pt-2 border-t border-gray-800">
                <div className="flex items-center space-x-1">
                  <span className="text-gray-500">Min:</span>
                  <span className="text-cyan-400 font-mono">{rpmStats.min.toFixed(0)}</span>
                </div>
                <div className="flex items-center space-x-1">
                  <span className="text-gray-500">Avg:</span>
                  <span className="text-cyan-400 font-mono">{rpmStats.avg.toFixed(0)}</span>
                </div>
                <div className="flex items-center space-x-1">
                  <span className="text-gray-500">Max:</span>
                  <span className={`font-mono ${rpmStats.max >= 13000 ? 'text-red-400' : rpmStats.max >= 11000 ? 'text-yellow-400' : 'text-cyan-400'}`}>{rpmStats.max.toFixed(0)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div className="bg-gradient-to-br from-gray-900 to-black rounded-xl border border-red-500/30 p-6 shadow-lg hover:shadow-red-500/20 transition-all duration-300 hover:border-red-500/50 hover:scale-105 cursor-pointer">
            <div className="flex items-center justify-between mb-2">
              <Gauge className="w-8 h-8 text-red-400 animate-pulse" />
              <span className="text-xs text-gray-500 uppercase tracking-wider">Top Speed</span>
            </div>
            <p className="text-4xl font-bold text-white mb-1">342.1</p>
            <p className="text-cyan-400 text-sm">km/h</p>
            <div className="mt-3 flex items-center space-x-2">
              <div className="flex-1 h-1 bg-gray-800 rounded-full overflow-hidden">
                <div className="h-full w-[95%] bg-gradient-to-r from-red-500 to-orange-500 animate-pulse"></div>
              </div>
              <span className="text-xs text-green-400">+12 km/h</span>
            </div>
          </div>

          <div className="bg-gradient-to-br from-gray-900 to-black rounded-xl border border-green-500/30 p-6 shadow-lg hover:shadow-green-500/20 transition-all duration-300 hover:border-green-500/50 hover:scale-105 cursor-pointer">
            <div className="flex items-center justify-between mb-2">
              <Flag className="w-8 h-8 text-green-400" />
              <span className="text-xs text-gray-500 uppercase tracking-wider">Laps</span>
            </div>
            <p className="text-4xl font-bold text-white mb-1">57</p>
            <p className="text-cyan-400 text-sm">Completed</p>
            <div className="mt-3 flex items-center space-x-2">
              <div className="flex-1 h-1 bg-gray-800 rounded-full overflow-hidden">
                <div className="h-full w-[95%] bg-gradient-to-r from-green-500 to-emerald-500"></div>
              </div>
              <span className="text-xs text-green-400">95%</span>
            </div>
          </div>

          <div className="bg-gradient-to-br from-gray-900 to-black rounded-xl border border-purple-500/30 p-6 shadow-lg hover:shadow-purple-500/20 transition-all duration-300 hover:border-purple-500/50 hover:scale-105 cursor-pointer">
            <div className="flex items-center justify-between mb-2">
              <Zap className="w-8 h-8 text-purple-400 animate-pulse" />
              <span className="text-xs text-gray-500 uppercase tracking-wider">ERS Power</span>
            </div>
            <p className="text-4xl font-bold text-white mb-1">89.4</p>
            <p className="text-cyan-400 text-sm">% Efficiency</p>
            <div className="mt-3 flex items-center space-x-2">
              <div className="flex-1 h-1 bg-gray-800 rounded-full overflow-hidden">
                <div className="h-full w-[89%] bg-gradient-to-r from-purple-500 to-pink-500 animate-pulse"></div>
              </div>
              <span className="text-xs text-purple-400">Optimal</span>
            </div>
          </div>

          <div className="bg-gradient-to-br from-gray-900 to-black rounded-xl border border-cyan-500/30 p-6 shadow-lg hover:shadow-cyan-500/20 transition-all duration-300 hover:border-cyan-500/50 hover:scale-105 cursor-pointer">
            <div className="flex items-center justify-between mb-2">
              <Clock className="w-8 h-8 text-cyan-400" />
              <span className="text-xs text-gray-500 uppercase tracking-wider">Session Time</span>
            </div>
            <p className="text-4xl font-bold text-white mb-1">1:34</p>
            <p className="text-cyan-400 text-sm">Hours</p>
            <div className="mt-3 flex items-center space-x-2">
              <div className="flex-1 h-1 bg-gray-800 rounded-full overflow-hidden">
                <div className="h-full w-[78%] bg-gradient-to-r from-cyan-500 to-blue-500"></div>
              </div>
              <span className="text-xs text-cyan-400">Active</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
          <div className="bg-gradient-to-br from-gray-900 to-black rounded-xl border border-orange-500/30 p-5 shadow-lg hover:shadow-orange-500/20 transition-all duration-300 hover:border-orange-500/50">
            <div className="flex items-center space-x-3 mb-3">
              <Thermometer className="w-6 h-6 text-orange-400" />
              <span className="text-xs text-gray-400 uppercase tracking-wider">Tire Temp</span>
            </div>
            <p className="text-2xl font-bold text-white">94°C</p>
            <p className="text-orange-400 text-xs mt-1">Front Left - Optimal Range</p>
          </div>

          <div className="bg-gradient-to-br from-gray-900 to-black rounded-xl border border-blue-500/30 p-5 shadow-lg hover:shadow-blue-500/20 transition-all duration-300 hover:border-blue-500/50">
            <div className="flex items-center space-x-3 mb-3">
              <Droplets className="w-6 h-6 text-blue-400" />
              <span className="text-xs text-gray-400 uppercase tracking-wider">Brake Fluid</span>
            </div>
            <p className="text-2xl font-bold text-white">98%</p>
            <p className="text-blue-400 text-xs mt-1">Pressure Nominal</p>
          </div>

          <div className="bg-gradient-to-br from-gray-900 to-black rounded-xl border border-emerald-500/30 p-5 shadow-lg hover:shadow-emerald-500/20 transition-all duration-300 hover:border-emerald-500/50">
            <div className="flex items-center space-x-3 mb-3">
              <Wind className="w-6 h-6 text-emerald-400" />
              <span className="text-xs text-gray-400 uppercase tracking-wider">DRS Status</span>
            </div>
            <p className="text-2xl font-bold text-white">Available</p>
            <p className="text-emerald-400 text-xs mt-1">Detection Zone Active</p>
          </div>

          <div className="bg-gradient-to-br from-gray-900 to-black rounded-xl border border-yellow-500/30 p-5 shadow-lg hover:shadow-yellow-500/20 transition-all duration-300 hover:border-yellow-500/50">
            <div className="flex items-center space-x-3 mb-3">
              <Battery className="w-6 h-6 text-yellow-400" />
              <span className="text-xs text-gray-400 uppercase tracking-wider">Battery</span>
            </div>
            <p className="text-2xl font-bold text-white">87.2%</p>
            <p className="text-yellow-400 text-xs mt-1">Charge Level</p>
          </div>

          <div className="bg-gradient-to-br from-gray-900 to-black rounded-xl border border-pink-500/30 p-5 shadow-lg hover:shadow-pink-500/20 transition-all duration-300 hover:border-pink-500/50">
            <div className="flex items-center space-x-3 mb-3">
              <Cpu className="w-6 h-6 text-pink-400" />
              <span className="text-xs text-gray-400 uppercase tracking-wider">ECU Status</span>
            </div>
            <p className="text-2xl font-bold text-white">Optimal</p>
            <p className="text-pink-400 text-xs mt-1">All Systems Green</p>
          </div>

          <div className="bg-gradient-to-br from-gray-900 to-black rounded-xl border border-teal-500/30 p-5 shadow-lg hover:shadow-teal-500/20 transition-all duration-300 hover:border-teal-500/50">
            <div className="flex items-center space-x-3 mb-3">
              <Radio className="w-6 h-6 text-teal-400" />
              <span className="text-xs text-gray-400 uppercase tracking-wider">Telemetry</span>
            </div>
            <p className="text-2xl font-bold text-white">8.2ms</p>
            <p className="text-teal-400 text-xs mt-1">Latency - Excellent</p>
          </div>
        </div>

        <div className="bg-gradient-to-br from-gray-900 to-black rounded-xl border border-red-500/30 p-6 shadow-lg hover:shadow-red-500/20 transition-all duration-300">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-white font-bold text-xl">Recent Sessions</h3>
            <button className="px-4 py-2 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white rounded-lg text-sm font-medium transition-all duration-300 shadow-lg shadow-red-500/30">
              Export Data
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-800">
                  <th className="text-left py-3 px-4 text-gray-400 text-sm font-medium uppercase tracking-wider">Session</th>
                  <th className="text-left py-3 px-4 text-gray-400 text-sm font-medium uppercase tracking-wider">Driver</th>
                  <th className="text-left py-3 px-4 text-gray-400 text-sm font-medium uppercase tracking-wider">Track</th>
                  <th className="text-left py-3 px-4 text-gray-400 text-sm font-medium uppercase tracking-wider">Laps</th>
                  <th className="text-left py-3 px-4 text-gray-400 text-sm font-medium uppercase tracking-wider">Avg Speed</th>
                  <th className="text-left py-3 px-4 text-gray-400 text-sm font-medium uppercase tracking-wider">Top Speed</th>
                  <th className="text-left py-3 px-4 text-gray-400 text-sm font-medium uppercase tracking-wider">Duration</th>
                  <th className="text-left py-3 px-4 text-gray-400 text-sm font-medium uppercase tracking-wider">Status</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((session) => (
                  <tr key={session.id} className="border-b border-gray-800/50 hover:bg-gray-800/30 transition-colors cursor-pointer">
                    <td className="py-4 px-4">
                      <p className="text-white font-medium">{session.name}</p>
                    </td>
                    <td className="py-4 px-4">
                      <p className="text-white">{session.driver}</p>
                    </td>
                    <td className="py-4 px-4">
                      <p className="text-cyan-400">{session.track}</p>
                    </td>
                    <td className="py-4 px-4">
                      <p className="text-white">{session.laps}</p>
                    </td>
                    <td className="py-4 px-4">
                      <p className="text-white font-mono">{session.avgSpeed} km/h</p>
                    </td>
                    <td className="py-4 px-4">
                      <p className="text-red-400 font-mono font-bold">{session.topSpeed} km/h</p>
                    </td>
                    <td className="py-4 px-4">
                      <p className="text-white font-mono">{session.duration}</p>
                    </td>
                    <td className="py-4 px-4">
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-bold ${
                          session.status === 'active'
                            ? 'bg-green-500/20 text-green-400 border border-green-500/30'
                            : 'bg-gray-500/20 text-gray-400 border border-gray-500/30'
                        }`}
                      >
                        {session.status.toUpperCase()}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
