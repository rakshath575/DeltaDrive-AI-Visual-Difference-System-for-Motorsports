import React, { createContext, useContext, useState, useRef, useCallback } from "react";

interface Telemetry {
  lap_number: number;
  speed: number;
  rpm: number;
  gear: number;
  throttle: number;
  brake: number;
  steer_angle: number;
  drs_status: string;
  position: number;
  fuel_remaining: number;
  race_clock: number;
}

interface RaceEvent {
  event_type: string;
  description: string;
  lap: number;
}

interface RaceContextType {
  latestTelemetry: Telemetry | null;
  raceEvents: RaceEvent[];
  isConnected: boolean;
  connectToRace: (raceId: string) => Promise<void>;
  disconnect: () => void;
}

const RaceTelemetryContext = createContext<RaceContextType>({
  latestTelemetry: null,
  raceEvents: [],
  isConnected: false,
  connectToRace: async () => {},
  disconnect: () => {},
});

export const RaceTelemetryProvider = ({ children }: { children: React.ReactNode }) => {
  const [latestTelemetry, setLatestTelemetry] = useState<Telemetry | null>(null);
  const [raceEvents, setRaceEvents] = useState<RaceEvent[]>([]);
  const [isConnected, setIsConnected] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);

  const connectToRace = useCallback(async (raceId: string) => {
    try {
      // Close old connection
      if (wsRef.current) wsRef.current.close();

      const url = `wss://dxgnayshtrbettsdrqqc.supabase.co/functions/v1/race_sim/${raceId}`;
      console.log("Connecting to:", url);

      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log("Connected to race telemetry");
        setIsConnected(true);
      };

      ws.onclose = () => {
        console.log("Disconnected from race telemetry");
        setIsConnected(false);
      };

      ws.onerror = (error) => {
        console.log("WebSocket error:", error);
      };

      ws.onmessage = (msg) => {
        try {
          const data = JSON.parse(msg.data);

          if (data.type === "telemetry") {
            setLatestTelemetry(data);
          }

          if (data.type === "event") {
            setRaceEvents((prev) => [...prev, data]);
          }

          if (data.type === "finished") {
            console.log("Race finished", data);
          }
        } catch (err) {
          console.log("Error parsing WS data:", err);
        }
      };
    } catch (err) {
      console.log("Failed to connect:", err);
    }
  }, []);

  const disconnect = () => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setIsConnected(false);
  };

  return (
    <RaceTelemetryContext.Provider
      value={{ latestTelemetry, raceEvents, isConnected, connectToRace, disconnect }}
    >
      {children}
    </RaceTelemetryContext.Provider>
  );
};

export const useRaceTelemetry = () => useContext(RaceTelemetryContext);
