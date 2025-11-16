import React from "react";

interface HaasF1Car3DProps {
  modelId?: string;          // Sketchfab model ID
  autostart?: boolean;       // start automatically
  autospin?: number;         // e.g. 0.2
  transparent?: boolean;     // viewer background
  heightPx?: number;         // container height
}

export default function HaasF1Car3D({
  modelId = "90fb9bf749804fbcaf240f6815758e67", // HAAS VF-24
  autostart = true,
  autospin = 0.2,
  transparent = true,
  heightPx = 600,
}: HaasF1Car3DProps) {
  const base = `https://sketchfab.com/models/${modelId}/embed`;

  // ALL UI OFF (only the 3D model remains)
  const params = new URLSearchParams({
    dnt: "1",
    autostart: autostart ? "1" : "0",
    preload: "1",

    ui_theme: "dark",
    ui_infos: "0",
    ui_controls: "0",
    ui_help: "0",
    ui_settings: "0",
    ui_inspector: "0",
    ui_annotations: "0",
    ui_annotations_visible: "0",
    ui_watermark: "0",
    ui_vr: "0",
    ui_stop: "0",
    ui_fullscreen: "0",
  });

  if (transparent) params.set("transparent", "1");
  if (typeof autospin === "number") params.set("autospin", String(autospin));

  const src = `${base}?${params.toString()}`;

  return (
    <div
      className="w-full flex items-center justify-center"
      style={{ height: heightPx, background: "transparent" }}
    >
      <iframe
        title="Haas F1 Car 3D"
        src={src}
        allow="autoplay; fullscreen; xr-spatial-tracking"
        className="w-full h-full rounded-xl"
        style={{
          border: 0,
          background: transparent ? "transparent" : "#000",
        }}
      />
    </div>
  );
}
