"use client";

import Script from "next/script";
import { useEffect } from "react";
import { eventForLink, track } from "@/lib/analytics";

/*
 * Analytics for the public website only (spec 15). One click listener for the whole site,
 * so pages do not need tracking code. Plausible (no cookies) loads only when
 * NEXT_PUBLIC_PLAUSIBLE_DOMAIN is set in Vercel.
 */
const DOMAIN = process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN;

export default function Analytics() {
  useEffect(() => {
    function onClick(e: MouseEvent) {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a) return;
      const ev = eventForLink(a.getAttribute("href") ?? "", a.getAttribute("data-track"));
      if (ev) track(ev.name, ev.props);
    }
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);

  if (!DOMAIN) return null;
  return (
    <>
      <Script id="plausible-queue" strategy="afterInteractive">
        {"window.plausible=window.plausible||function(){(window.plausible.q=window.plausible.q||[]).push(arguments)}"}
      </Script>
      <Script src="https://plausible.io/js/script.js" data-domain={DOMAIN} strategy="afterInteractive" />
    </>
  );
}
