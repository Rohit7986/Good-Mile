"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { getDb } from "@/lib/db";
import { allowLookup, lookupPublicTracking, type PublicTracking } from "@/lib/tracking";

export type TrackState = { result?: PublicTracking; error?: string; tracking?: string; zip?: string } | null;

const NOT_FOUND = "We could not find a shipment with that tracking number and destination ZIP. Check both and try again, or call (916) 743-0050.";

export async function trackAction(_: TrackState, fd: FormData): Promise<TrackState> {
  const tracking = String(fd.get("tracking") ?? "").slice(0, 40);
  const zip = String(fd.get("zip") ?? "").slice(0, 12);
  if (!tracking.trim() || !zip.trim()) return { error: "Enter the tracking number and the destination ZIP.", tracking, zip };

  try {
    const db = await getDb();
    const h = await headers();
    const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
    // Store a hash, not the IP itself.
    const key = "track:" + createHash("sha256").update(ip).digest("hex").slice(0, 32);
    if (!(await allowLookup(db, key, 20, 10))) {
      return { error: "Too many lookups from this connection. Please wait a few minutes, or call (916) 743-0050.", tracking, zip };
    }
    const result = await lookupPublicTracking(db, tracking, zip);
    if (!result) return { error: NOT_FOUND, tracking, zip };
    return { result, tracking, zip };
  } catch (e) {
    console.error("tracking lookup failed", e);
    return { error: "Tracking is temporarily unavailable. Please call (916) 743-0050 or email dispatch@goodmile.org.", tracking, zip };
  }
}
