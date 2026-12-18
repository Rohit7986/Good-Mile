"use client";

import { site } from "@/lib/site";

/*
 * Loads Google reCAPTCHA (Enterprise, score based, no checkbox) once and returns a token.
 * If Google cannot be reached (blocked script, offline), returns "" and the server decides.
 */

type Grecaptcha = { enterprise: { ready: (cb: () => void) => void; execute: (key: string, opts: { action: string }) => Promise<string> } };
declare global {
  interface Window {
    grecaptcha?: Grecaptcha;
  }
}

let loading: Promise<void> | null = null;

export function loadRecaptcha(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.grecaptcha?.enterprise) return Promise.resolve();
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = `https://www.google.com/recaptcha/enterprise.js?render=${encodeURIComponent(site.recaptcha.siteKey)}`;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => {
        loading = null;
        reject(new Error("reCAPTCHA failed to load"));
      };
      document.head.appendChild(s);
    });
  }
  return loading;
}

export async function getRecaptchaToken(action: string): Promise<string> {
  try {
    await loadRecaptcha();
    const g = window.grecaptcha;
    if (!g?.enterprise) return "";
    await new Promise<void>((r) => g.enterprise.ready(r));
    return await Promise.race([g.enterprise.execute(site.recaptcha.siteKey, { action }), new Promise<string>((r) => setTimeout(() => r(""), 8000))]);
  } catch {
    return "";
  }
}
