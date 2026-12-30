/*
 * Privacy-safe analytics hooks (spec 15).
 * - Events carry only a name and a few fixed labels. Never shipment, quote, document,
 *   tracking number, name, email or any other customer data.
 * - Events go to window.dataLayer (for Google Tag Manager, if ever added) and to Plausible
 *   when NEXT_PUBLIC_PLAUSIBLE_DOMAIN is set. With neither, nothing leaves the browser.
 * - Only the public website loads this. The admin panel and shipper portal send no events.
 */

export const EVENTS = {
  quoteClick: "Request Quote Click",
  quoteSubmit: "Quote Submitted",
  trackLookup: "Track Shipment",
  loginClick: "Shipper Login Click",
  verifyClick: "Verify Good Mile Click",
  phoneClick: "Phone Click",
  emailClick: "Email Click",
  carrierSubmit: "Carrier Inquiry Submitted",
  contactSubmit: "Contact Form Submitted",
} as const;

export type EventName = (typeof EVENTS)[keyof typeof EVENTS];
type Props = Record<string, string>;

declare global {
  interface Window {
    dataLayer?: unknown[];
    plausible?: ((event: string, options?: { props?: Props }) => void) & { q?: unknown[] };
  }
}

/** Only short, known labels pass through. */
function clean(props?: Props): Props | undefined {
  if (!props) return undefined;
  const out: Props = {};
  for (const [k, v] of Object.entries(props)) {
    if (/^[a-z_]{1,20}$/.test(k) && /^[A-Za-z0-9 _/-]{1,40}$/.test(v)) out[k] = v;
  }
  return Object.keys(out).length ? out : undefined;
}

export function track(name: EventName, props?: Props) {
  if (typeof window === "undefined") return;
  const p = clean(props);
  try {
    (window.dataLayer ??= []).push({ event: name, ...p });
    window.plausible?.(name, p ? { props: p } : undefined);
  } catch {
    // Analytics must never break the page.
  }
}

/** Turns a clicked link into an event, or null. Pure, so it is easy to test. */
export function eventForLink(href: string, label: string | null): { name: EventName; props?: Props } | null {
  if (label && (Object.values(EVENTS) as string[]).includes(label)) return { name: label as EventName };
  if (href.startsWith("tel:")) return { name: EVENTS.phoneClick };
  if (href.startsWith("mailto:")) {
    const box = href.slice(7).split("@")[0].split("?")[0].toLowerCase();
    // Only Good Mile's own public mailboxes are named.
    return { name: EVENTS.emailClick, props: ["info", "dispatch", "accounting"].includes(box) ? { mailbox: box } : undefined };
  }
  let path = href;
  try {
    path = new URL(href, "https://goodmile.org").pathname;
  } catch {
    return null;
  }
  if (path === "/request-a-quote") return { name: EVENTS.quoteClick };
  if (path === "/login" || path === "/portal/login") return { name: EVENTS.loginClick };
  if (path === "/verify") return { name: EVENTS.verifyClick };
  return null;
}
