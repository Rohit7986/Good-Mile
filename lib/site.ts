// Company details used across the site. Change them here, not in each page.
export const site = {
  name: "Good Mile Inc.",
  url: "https://goodmile.org",
  phone: "(916) 743-0050",
  phoneHref: "tel:+19167430050",
  usdot: "7599195",
  mc: "MC-69812923",
  // Waiting on the client to confirm the public mailing address.
  address: "[MAILING ADDRESS, TO BE CONFIRMED]",
  copyrightYear: 2026,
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
  { href: "/freight-security", label: "Freight Security" },
  { href: "/carriers", label: "Carriers" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
] as const;
