import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import TrackLookup from "@/components/TrackLookup";

export const metadata: Metadata = {
  title: "Track a Load | Good Mile Inc.",
  description: "Track a Good Mile shipment with your tracking number and destination ZIP.",
  alternates: { canonical: "/track" },
  robots: { index: false, follow: false },
};

export default function TrackPage() {
  return (
    <>
      <section className="page-hero hero-track">
        <div className="container stack">
          <div className="eyebrow">Track a load</div>
          <h1>Track your shipment</h1>
          <p className="lede">Enter the Good Mile tracking number from your load confirmation and the destination ZIP code.</p>
        </div>
      </section>
      <section className="section section-mist">
        <div className="container split split-top">
          <div className="stack">
            <Suspense fallback={<div className="track-form" style={{ minHeight: 160 }} />}>
              <TrackLookup />
            </Suspense>
          </div>
          <div className="stack">
            <h2>What you will see</h2>
            <ul className="check-list ">
              <li>Current shipment status</li>
              <li>Origin and destination city and state</li>
              <li>Pickup and delivery dates</li>
              <li>Last reported location, with the time it was updated</li>
              <li>Estimated delivery</li>
              <li>Each milestone from pickup to delivery</li>
            </ul>
            <p className="notice">Locations are reported by our operations team and shown as the last reported location. Shipment documents such as BOLs and PODs are available only in the <Link href="/portal/login">shipper portal</Link>.</p>
            <p style={{ color: "var(--muted)" }}>Cannot find your tracking number? Call <a href="tel:+19167430050">(916) 743-0050</a> or email <a href="mailto:dispatch@goodmile.org">dispatch@goodmile.org</a>.</p>
          </div>
        </div>
      </section>
    </>
  );
}
