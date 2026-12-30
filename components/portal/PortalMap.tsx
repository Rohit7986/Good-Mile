"use client";

import dynamic from "next/dynamic";

const TrackingMap = dynamic(() => import("@/components/TrackingMap"), { ssr: false, loading: () => <div className="track-map" /> });

export default function PortalMap(props: { lat: number; lng: number; label: string }) {
  return <TrackingMap {...props} />;
}
