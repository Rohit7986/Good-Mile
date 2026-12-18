"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { getDb } from "@/lib/db";
import { submitCarrier, submitContact, submitQuote } from "@/lib/leads";
import { verifyRecaptcha } from "@/lib/recaptcha";
import { ValidationError } from "@/lib/shipments";
import { site } from "@/lib/site";
import { allowLookup } from "@/lib/tracking";

export type PublicFormState = { ok?: boolean; error?: string; fieldErrors?: Record<string, string> } | null;

type Kind = "quote" | "contact" | "carrier";

const FALLBACK: Record<Kind, string> = {
  quote: `Sorry, your request could not be sent. Please call ${site.phone} or email ${site.email.dispatch}.`,
  contact: `Sorry, your message could not be sent. Please call ${site.phone} or email ${site.email.general}.`,
  carrier: `Sorry, your inquiry could not be sent. Please call ${site.phone} or email ${site.email.dispatch}.`,
};

async function handle(kind: Kind, fd: FormData): Promise<PublicFormState> {
  // Honeypot: people never fill this hidden field. Bots get a fake success and nothing is saved.
  if (String(fd.get("_honey") ?? "") !== "") return { ok: true };

  const data: Record<string, string> = {};
  fd.forEach((v, k) => {
    if (typeof v === "string" && !k.startsWith("$") && k !== "_honey" && k !== "g-token") data[k] = v;
  });

  try {
    const db = await getDb();
    const h = await headers();
    const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
    const key = `form:${createHash("sha256").update(ip).digest("hex").slice(0, 32)}`;
    if (!(await allowLookup(db, key, 8, 10))) {
      return { error: `Too many submissions from this connection. Please wait a few minutes or call ${site.phone}.` };
    }
    const check = await verifyRecaptcha(String(fd.get("g-token") ?? ""), kind);
    if (!check.ok) {
      console.warn(`reCAPTCHA rejected ${kind} form:`, check.reason, check.score);
      return { error: `We could not confirm this was sent by a person. Please try again, or call ${site.phone}.` };
    }
    const meta = { recaptchaScore: check.score };
    if (kind === "quote") await submitQuote(db, data, meta);
    else if (kind === "contact") await submitContact(db, data, meta);
    else await submitCarrier(db, data, meta);
    return { ok: true };
  } catch (e) {
    if (e instanceof ValidationError) return { error: "Please fix the highlighted fields.", fieldErrors: e.fieldErrors };
    console.error(`${kind} form failed`, e);
    return { error: FALLBACK[kind] };
  }
}

export async function submitQuoteAction(fd: FormData) {
  return handle("quote", fd);
}
export async function submitContactAction(fd: FormData) {
  return handle("contact", fd);
}
export async function submitCarrierAction(fd: FormData) {
  return handle("carrier", fd);
}
