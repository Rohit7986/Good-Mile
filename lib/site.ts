// Company details used across the site. Change them here, not in each page.
export const site = {
  name: "Good Mile Inc.",
  url: "https://goodmile.org",
  phone: "(916) 743-0050",
  phoneHref: "tel:+19167430050",
  usdot: "7599195",
  mc: "MC-69812923",
  // FMCSA SAFER company search (opens in a new tab). The visitor types the USDOT number shown beside the button.
  // To open Good Mile's own record directly, use:
  // https://safer.fmcsa.dot.gov/query.asp?searchtype=ANY&query_type=queryCarrierSnapshot&query_param=USDOT&query_string=7599195
  // Held back on purpose: on 8 December 2026 that record showed operating authority "Not authorized".
  fmcsaSnapshot: "https://safer.fmcsa.dot.gov/CompanySnapshot.aspx",
  copyrightYear: 2026,
  // Google reCAPTCHA (Google Cloud). The site key is public. The server also needs
  // RECAPTCHA_API_KEY (Vercel env, secret) and the project ID below.
  recaptcha: {
    // Google Cloud project good-mile-website, key "Good Mile website" (score based, no checkbox).
    siteKey: "6LdUXEouAAAAAGetkvZjpwQXdZ0l24VDr8enrS68",
    projectId: process.env.RECAPTCHA_PROJECT_ID || "good-mile-website",
    minScore: 0.5,
  },
  // Who gets the staff notification emails (spec 7.4 and 7.11).
  // NOTIFY_EXTRA (comma separated, Vercel env) adds a copy, e.g. for testing.
  notify: {
    quote: ["dispatch@goodmile.org", "info@goodmile.org"],
    carrier: ["dispatch@goodmile.org"],
    contact: {
      "Shipping a load": ["dispatch@goodmile.org"],
      "Dispatch / Operations": ["dispatch@goodmile.org"],
      Accounting: ["accounting@goodmile.org"],
      "Carrier setup": ["dispatch@goodmile.org"],
      General: ["info@goodmile.org"],
    } as Record<string, string[]>,
  },
  email: {
    general: "info@goodmile.org",
    dispatch: "dispatch@goodmile.org",
    accounting: "accounting@goodmile.org",
  },
} as const;

export const primaryNav = [
  { href: "/shippers", label: "Shippers" },
  { href: "/services", label: "Services" },
  { href: "/track", label: "Track a Load" },
  { href: "/carriers", label: "Carriers" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
] as const;
