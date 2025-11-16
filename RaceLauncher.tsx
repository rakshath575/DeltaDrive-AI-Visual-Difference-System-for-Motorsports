import { useEffect, useMemo, useRef, useState } from "react";
import { Play, Loader, MapPin, Users, User } from "lucide-react";

export interface RaceLauncherProps {
  onRaceStart: (raceId: string, circuit: string, driver: string) => void;
  isLoading?: boolean;
}

type Driver = {
  id: string;
  name: string;
  team: string;
  number: string;
  color: string; // tailwind gradient label
};

type Circuit = {
  id: string;
  name: string;
  country: string;
  laps: number;
};

export default function RaceLauncher({ onRaceStart, isLoading }: RaceLauncherProps) {
  const [selectedDriver, setSelectedDriver] = useState<string>(() => localStorage.getItem("rl.driver") || "kmagnussen");
  const [selectedCircuit, setSelectedCircuit] = useState<string>(() => localStorage.getItem("rl.circuit") || "bahrain");
  const [starting, setStarting] = useState(false);
  const [lightsOn, setLightsOn] = useState(0); // 0..5
  const [showStartLights, setShowStartLights] = useState(false);
  const raceStartedRef = useRef(false); // guard against double starts

  const drivers: Driver[] = useMemo(
    () => [
      { id: "kmagnussen", name: "Kevin Magnussen", team: "MoneyGram Haas F1", number: "20", color: "from-gray-600 to-gray-800" },
      { id: "nhulkenberg", name: "Nico Hulkenberg", team: "MoneyGram Haas F1", number: "27", color: "from-gray-600 to-gray-800" },
      { id: "lnorris", name: "Lando Norris", team: "McLaren F1", number: "4",  color: "from-orange-600 to-orange-800" },
      { id: "opiasti", name: "Oscar Piastri",  team: "McLaren F1", number: "81", color: "from-orange-600 to-orange-800" },
      { id: "cleclerc", name: "Charles Leclerc", team: "Ferrari", number: "16", color: "from-red-700 to-red-900" },
      { id: "csainz", name: "Carlos Sainz", team: "Ferrari", number: "55", color: "from-red-700 to-red-900" },
    ],
    []
  );

  const circuits: Circuit[] = useMemo(
    () => [
      { id: "bahrain", name: "Bahrain International Circuit", country: "Bahrain", laps: 57 },
      { id: "jeddah", name: "Jeddah Corniche Circuit",       country: "Saudi Arabia", laps: 50 },
      { id: "melbourne", name: "Albert Park Circuit",         country: "Australia", laps: 58 },
      { id: "suzuka", name: "Suzuka International Racing Course", country: "Japan", laps: 53 },
      { id: "silverstone", name: "Silverstone Circuit",       country: "United Kingdom", laps: 52 },
      { id: "monza", name: "Autodromo Nazionale di Monza",    country: "Italy", laps: 53 },
    ],
    []
  );

  const currentDriver = drivers.find((d) => d.id === selectedDriver);
  const currentCircuit = circuits.find((c) => c.id === selectedCircuit);

  useEffect(() => { localStorage.setItem("rl.driver", selectedDriver); }, [selectedDriver]);
  useEffect(() => { localStorage.setItem("rl.circuit", selectedCircuit); }, [selectedCircuit]);

  const runStartSequenceThenLaunch = async () => {
    if (!currentDriver || !currentCircuit) return;
    if (raceStartedRef.current) return;
    raceStartedRef.current = true;

    setShowStartLights(true);
    setStarting(true);

    // 5 red lights -> random green
    for (let i = 1; i <= 5; i++) {
      setLightsOn(i);
      // eslint-disable-next-line no-await-in-loop
      await new Promise((r) => setTimeout(r, 600));
    }
    await new Promise((r) => setTimeout(r, 300 + Math.random() * 700)); // green
    setLightsOn(0);

    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/race_management`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
          },
          body: JSON.stringify({
            circuit: selectedCircuit.name,
            driver: selectedCar.driver,
            // add whatever else your function expects
          }),
        },
      );


      const data = await response.json().catch(() => ({} as any));
      if (data?.race_id) {
        onRaceStart(data.race_id, currentCircuit.name, currentDriver.name);
      } else if (data?.race?.id) {
        onRaceStart(data.race.id, currentCircuit.name, currentDriver.name);
      } else {
        onRaceStart(crypto.randomUUID(), currentCircuit.name, currentDriver.name);
      }
    } catch {
      onRaceStart(crypto.randomUUID(), currentCircuit.name, currentDriver.name);
    } finally {
      setStarting(false);
      // keep lights overlay hidden now that we switched view
    }
  };

  const handleStartRace = async () => {
    if (starting || isLoading || !currentDriver || !currentCircuit) return;
    await runStartSequenceThenLaunch();
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-black via-gray-900 to-black pt-20 pb-8 px-6 relative">
      {/* START LIGHTS OVERLAY */}
      {showStartLights && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-3xl mx-auto text-center select-none">
            <h2 className="text-3xl md:text-5xl font-extrabold mb-8 tracking-tight bg-gradient-to-r from-red-500 via-cyan-400 to-red-500 bg-clip-text text-transparent">
              Get Ready
            </h2>
            <div className="flex items-center justify-center gap-6">
              {[0,1,2,3,4].map((i) => (
                <div
                  key={i}
                  className={`w-16 h-16 md:w-24 md:h-24 rounded-full border-4 ${
                    lightsOn > i ? "bg-red-600 border-red-300 shadow-[0_0_40px_rgba(239,68,68,0.9)]" : "bg-red-900/20 border-red-800"
                  } transition-colors duration-200`}
                />
              ))}
            </div>
            {lightsOn === 0 && <p className="mt-8 text-green-400 text-2xl font-bold animate-pulse">GO!</p>}
          </div>
        </div>
      )}

      <div className="container mx-auto max-w-6xl">
        <div className="mb-8 text-center">
          <h1 className="text-5xl font-bold bg-gradient-to-r from-red-500 via-cyan-400 to-red-500 bg-clip-text text-transparent mb-2 tracking-tight animate-gradient">
            Race Launcher
          </h1>
          <p className="text-cyan-400 text-lg">Select driver and circuit to begin live simulation</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          {/* Drivers */}
          <div className="bg-gradient-to-br from-gray-900 to-black rounded-2xl border border-red-500/30 p-8 shadow-2xl">
            <div className="flex items-center space-x-3 mb-6">
              <div className="w-12 h-12 bg-gradient-to-br from-cyan-600 to-blue-800 rounded-lg flex items-center justify-center">
                <Users className="w-6 h-6 text-white" />
              </div>
              <h2 className="text-white font-bold text-2xl">Select Driver</h2>
            </div>

            <div className="space-y-3 mb-6 max-h-96 overflow-y-auto pr-1">
              {drivers.map((driver) => (
                <button
                  key={driver.id}
                  onClick={() => setSelectedDriver(driver.id)}
                  disabled={starting || showStartLights}
                  className={`w-full text-left p-4 rounded-lg transition-all duration-300 border-2 ${
                    selectedDriver === driver.id
                      ? "bg-gradient-to-r from-red-600 to-red-700 border-red-400 shadow-lg shadow-red-500/30 scale-105"
                      : "bg-gray-800/50 border-gray-700 hover:border-red-500/50 hover:scale-102"
                  } disabled:opacity-50 disabled:cursor-not-allowed`}
                >
                  <div className="flex items-center space-x-4">
                    <div className={`w-16 h-16 bg-gradient-to-br ${driver.color} rounded-full flex items-center justify-center border-2 ${
                      selectedDriver === driver.id ? "border-white" : "border-gray-600"
                    } transition-all duration-300`}>
                      <User className="w-8 h-8 text-white" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-2">
                        <div>
                          <p className="text-white font-bold text-lg">{driver.name}</p>
                          <p className="text-gray-400 text-sm">{driver.team}</p>
                        </div>
                        <div className="text-3xl font-bold text-cyan-400">#{driver.number}</div>
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Circuits */}
          <div className="bg-gradient-to-br from-gray-900 to-black rounded-2xl border border-red-500/30 p-8 shadow-2xl">
            <div className="flex items-center space-x-3 mb-6">
              <div className="w-12 h-12 bg-gradient-to-br from-purple-600 to-pink-800 rounded-lg flex items-center justify-center">
                <MapPin className="w-6 h-6 text-white" />
              </div>
              <h2 className="text-white font-bold text-2xl">Select Circuit</h2>
            </div>

            <div className="space-y-3 mb-6 max-h-96 overflow-y-auto pr-1">
              {circuits.map((circuit) => (
                <button
                  key={circuit.id}
                  onClick={() => setSelectedCircuit(circuit.id)}
                  disabled={starting || showStartLights}
                  className={`w-full text-left p-4 rounded-lg transition-all duration-300 border-2 ${
                    selectedCircuit === circuit.id
                      ? "bg-gradient-to-r from-purple-600 to-purple-700 border-purple-400 shadow-lg shadow-purple-500/30 scale-105"
                      : "bg-gray-800/50 border-gray-700 hover:border-purple-500/50 hover:scale-102"
                  } disabled:opacity-50 disabled:cursor-not-allowed`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center space-x-3">
                      <MapPin className="w-6 h-6 text-purple-400" />
                      <div>
                        <p className="text-white font-bold text-lg">{circuit.name}</p>
                        <p className="text-gray-400 text-sm">{circuit.country}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-cyan-400 font-bold text-xl">{circuit.laps}</p>
                      <p className="text-gray-500 text-xs">Laps</p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="bg-gradient-to-r from-red-600 to-red-700 rounded-2xl p-8 shadow-2xl shadow-red-500/30">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              {currentDriver && (
                <div className={`w-16 h-16 bg-gradient-to-br ${currentDriver.color} rounded-full flex items-center justify-center border-2 border-white ${starting ? "" : "animate-pulse"}`}>
                  <User className="w-8 h-8 text-white" />
                </div>
              )}
              <div>
                <h3 className="text-white font-bold text-2xl mb-2">Ready to Race?</h3>
                <p className="text-red-100">
                  {currentDriver?.name} @ {currentCircuit?.name} ({currentCircuit?.laps} laps)
                </p>
              </div>
            </div>
            <button
              onClick={handleStartRace}
              disabled={starting || isLoading || !currentDriver || !currentCircuit}
              className="px-12 py-4 bg-white hover:bg-red-50 text-red-700 font-bold text-lg rounded-lg transition-all duration-300 flex items-center space-x-3 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg hover:scale-105"
            >
              {starting || isLoading ? (
                <>
                  <Loader className="w-6 h-6 animate-spin" />
                  <span>Starting…</span>
                </>
              ) : (
                <>
                  <Play className="w-6 h-6" />
                  <span>Start Race</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
