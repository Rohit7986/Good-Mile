"use client";

import { useActionState, useEffect } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { trackAction, type TrackState } from "@/app/(site)/track/actions";
import { formatDate, formatDateTime } from "@/lib/time";
import type { PublicTracking } from "@/lib/tracking";
import { EVENTS, track } from "@/lib/analytics";

const TrackingMap = dynamic(() => import("./TrackingMap"), { ssr: false, loading: () => <div className="track-map" /> });

const STEPS = ["Pickup Scheduled", "At Pickup", "Loaded", "In Transit", "At Delivery", "Delivered"];
const STEP_OF: Record<string, number> = {
  "Pickup Scheduled": 0,
  "En Route to Pickup": 0,
  "At Pickup": 1,
  Loaded: 2,
  "In Transit": 3,
  "Delayed / Exception": 3,
  "At Delivery": 4,
  Delivered: 5,
};

const d = (s: string | null) => (s ? new Date(s) : null);

function windowText(w: { start: string | null; end: string | null }) {
  if (!w.start) return "To be confirmed";
  const a = formatDateTime(d(w.start));
  return w.end ? `${a} to ${formatDateTime(d(w.end))}` : a;
}

function Result({ r }: { r: PublicTracking }) {
  const step = STEP_OF[r.status] ?? -1;
  const exception = r.status === "Delayed / Exception";
  const cancelled = r.status === "Cancelled";
  const loc = r.lastReported;
  const where = loc?.city ? `${loc.city}, ${loc.state}` : null;

  return (
    <div className="track-result" aria-live="polite">
      <div className="track-top">
        <div>
          <div className="eyebrow">Tracking number</div>
          <div className="track-number">{r.trackingNumber}</div>
        </div>
        <span className={`track-status${exception ? " is-exception" : ""}${r.status === "Delivered" ? " is-delivered" : ""}${cancelled ? " is-cancelled" : ""}`}>{r.status}</span>
      </div>

      <div className="track-lane">
        <div>
          <span className="lbl">From</span>
          <strong>
            {r.origin.city}, {r.origin.state}
          </strong>
          <span className="sub">Pickup: {windowText(r.pickupWindow)}</span>
        </div>
        <div className="arrow" aria-hidden="true" />
        <div>
          <span className="lbl">To</span>
          <strong>
            {r.destination.city}, {r.destination.state}
          </strong>
          <span className="sub">Delivery: {windowText(r.deliveryWindow)}</span>
        </div>
      </div>

      {!cancelled && (
        <ol className="track-steps" aria-label="Progress">
          {STEPS.map((s, i) => (
            <li key={s} className={i < step ? "done" : i === step ? (exception ? "current warn" : "current") : ""}>
              <span>{s === "Pickup Scheduled" ? "Scheduled" : s}</span>
            </li>
          ))}
        </ol>
      )}

      {r.notice && (
        <div className={`track-notice${exception ? " warn" : ""}`} role="note">
          {r.notice}
        </div>
      )}

      <div className="track-facts">
        <div>
          <span className="lbl">Last Reported Location</span>
          <strong>{where ?? "Not reported yet"}</strong>
          {loc?.at && <span className="sub">Updated {formatDateTime(d(loc.at))}</span>}
        </div>
        <div>
          <span className="lbl">{r.status === "Delivered" ? "Delivered" : "Estimated delivery"}</span>
          <strong>{r.status === "Delivered" ? formatDate(d(r.events.at(-1)?.at ?? null)) : r.eta ? formatDateTime(d(r.eta)) : "To be confirmed"}</strong>
        </div>
      </div>

      {loc?.lat != null && loc.lng != null && <TrackingMap lat={loc.lat} lng={loc.lng} label={where ?? "the last reported position"} />}

      <h3 className="track-h">Shipment history</h3>
      <ol className="track-timeline">
        {[...r.events].reverse().map((e, i) => (
          <li key={i}>
            <strong>{e.status}</strong>
            {e.city && (
              <span>
                {" "}
                · {e.city}, {e.state}
              </span>
            )}
            <div className="sub">{formatDateTime(d(e.at))}</div>
            {e.note && <div className="note">{e.note}</div>}
          </li>
        ))}
      </ol>
      <p className="track-foot">
        Locations are reported by the Good Mile operations team and are approximate. Last page update {formatDateTime(d(r.updatedAt))}. Shipment documents are in the shipper portal.
      </p>
    </div>
  );
}

export default function TrackLookup({ compact = false }: { compact?: boolean }) {
  const params = useSearchParams();
  const [state, action, pending] = useActionState<TrackState, FormData>(trackAction, null);
  const tracking = state?.tracking ?? params.get("n") ?? "";
  const zip = state?.zip ?? "";
  // Only "found" or "not found": never the tracking number or ZIP.
  useEffect(() => {
    if (state?.result) track(EVENTS.trackLookup, { result: "found" });
    else if (state?.error) track(EVENTS.trackLookup, { result: "not_found" });
  }, [state]);

  return (
    <>
      <form action={action} className={compact ? "stack-sm" : "track-form"} style={compact ? undefined : { border: "1px solid var(--line)" }}>
        {!compact && <h2>Shipment lookup</h2>}
        <div className="row">
          <div className="field grow">
            <label htmlFor="trk">Good Mile tracking number</label>
            <input id="trk" name="tracking" type="text" placeholder="e.g. GM-7K4Q-92XD" required defaultValue={tracking} key={`t${tracking}`} autoComplete="off" autoCapitalize="characters" spellCheck={false} />
          </div>
          <div className="field">
            <label htmlFor="zip">Destination ZIP</label>
            <input id="zip" name="zip" type="text" inputMode="numeric" placeholder="ZIP" required defaultValue={zip} key={`z${zip}`} maxLength={10} autoComplete="off" />
          </div>
          <button className="btn btn-navy" type="submit" disabled={pending}>
            {pending ? "Looking up..." : "Track"}
          </button>
        </div>
        {state?.error && (
          <div className="form-status is-visible" role="alert">
            {state.error}
          </div>
        )}
      </form>
      {state?.result && <Result r={state.result} />}
    </>
  );
}
