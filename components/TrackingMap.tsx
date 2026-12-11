"use client";

import { useEffect, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";

/*
 * Approximate "Last Reported Location" map. Coordinates arrive already rounded on the server.
 * Map tiles: OpenFreeMap (OpenStreetMap data), no API key needed. Swap the style URL to change provider.
 */
const STYLE = "https://tiles.openfreemap.org/styles/positron";
const WORKER_URL = "/maplibre/maplibre-gl-worker.mjs";

export default function TrackingMap({ lat, lng, label }: { lat: number; lng: number; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let map: import("maplibre-gl").Map | undefined;
    let cancelled = false;
    (async () => {
      try {
        const maplibre = await import("maplibre-gl");
        if (cancelled || !ref.current) return;
        // The bundler does not copy MapLibre's worker, so it is served from /public (copied from node_modules/maplibre-gl/dist).
        maplibre.setWorkerUrl(WORKER_URL);
        const m = new maplibre.Map({
          container: ref.current,
          style: STYLE,
          center: [lng, lat],
          zoom: 6,
          attributionControl: { compact: true },
          cooperativeGestures: true,
        });
        map = m;
        m.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-right");
        m.on("load", () => {
          m.addSource("area", {
            type: "geojson",
            data: { type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [lng, lat] } },
          });
          // A soft circle, not a pin: the position is approximate.
          m.addLayer({ id: "area-halo", type: "circle", source: "area", paint: { "circle-radius": 34, "circle-color": "#3A82C4", "circle-opacity": 0.18 } });
          m.addLayer({ id: "area-dot", type: "circle", source: "area", paint: { "circle-radius": 8, "circle-color": "#2B6CA8", "circle-stroke-width": 3, "circle-stroke-color": "#ffffff" } });
        });
        // Only show the fallback when the map itself cannot start; a single missing tile is not a failure.
        let loaded = false;
        m.on("load", () => (loaded = true));
        m.on("error", () => {
          if (!loaded) setFailed(true);
        });
      } catch {
        setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [lat, lng]);

  return (
    <div className="track-map" role="img" aria-label={`Map showing the approximate last reported location near ${label}`}>
      <div ref={ref} style={{ position: "absolute", inset: 0 }} />
      {failed && <p className="track-map-fallback">Map unavailable. Last reported near {label}.</p>}
    </div>
  );
}
