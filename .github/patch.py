import re

def rd(p):
    return open(p, encoding="utf-8").read()

def wr(p, s):
    open(p, "w", encoding="utf-8").write(s)

def rep(s, old, new, count=1):
    assert s.count(old) == count, (old, s.count(old))
    return s.replace(old, new)

# Shippers page: cards become links, Freight Security section moves in
p = "app/shippers/page.tsx"
s = rd(p)
cards = [
    ("Reefer and dry van first", "/services", "View services"),
    ("Broad brokerage capability", "/services#more", "See other freight types"),
    ("A person who answers", "/contact", "Contact us"),
    ("Carrier-side experience", "/about", "About Good Mile"),
    ("Freight security", "#freight-security", "See the ten checks"),
    ("Shipment visibility", "/track", "Track a load"),
    ("Exception communication", "/contact", "Talk to dispatch"),
    ("Documents in one place", "/login", "Shipper login"),
    ("Simple quote requests", "/request-a-quote", "Request a quote"),
]
for title, href, cta in cards:
    pat = re.compile(r'<div className="card">\n(\s+)<h3>' + re.escape(title) + r'</h3>\n(\s+<p>.*?</p>)\n(\s+)</div>')
    m = pat.search(s)
    assert m, title
    tag = "a" if href.startswith("#") else "Link"
    new = f'<{tag} className="card card-link" href="{href}">\n{m.group(1)}<h3>{title}</h3>\n{m.group(2)}\n{m.group(1)}<span className="card-cta">{cta}</span>\n{m.group(3)}</{tag}>'
    s = s[:m.start()] + new + s[m.end():]

fs = rd("app/freight-security/page.tsx")
a = fs.index('          <div className="grid cols-5">')
b = fs.index('      <section className="section section-dark">')
grid = fs[a:fs.rindex('</div>\n      </section>', 0, b)]
c = fs.index('      <section className="section">\n        <div className="container grid">')
dark = fs[b:c]
section = (
    '      <section className="section" id="freight-security">\n'
    '        <div className="container stack" style={{ gap: "40px" }}>\n'
    '          <div className="stack-sm narrow">\n'
    '            <div className="eyebrow">Freight security</div>\n'
    '            <h2>Ten checks behind every carrier</h2>\n'
    '            <p className="lede">Good Mile reviews carrier authority, insurance, safety information, identity, fraud indicators, and compliance before tendering customer freight. Screening standards are applied alongside shipment visibility and ongoing operational monitoring.</p>\n'
    '          </div>\n'
    + grid + '        </div>\n      </section>\n' + dark
)
anchor = '      <section className="section">\n        <div className="container">\n          <div className="panel-navy stack">'
s = rep(s, anchor, section + anchor)
s = rep(s, '              <Link className="text-link" href="/freight-security">View Freight Security Standards</Link>\n', "")
s = rep(s, "reefer and dry van expertise, responsive communication, carrier vetting,", "reefer and dry van expertise, responsive communication, the ten carrier vetting checks,")
wr(p, s)

# Old page: fallback redirect (next.config.ts does the real redirect)
wr("app/freight-security/page.tsx", '''import { redirect } from "next/navigation";

// Freight Security now lives on the Shippers page (client feedback, December 2026).
// next.config.ts redirects this path; this file is the fallback.
export default function FreightSecurityPage() {
  redirect("/shippers#freight-security");
}
''')

p = "next.config.ts"
wr(p, rep(rd(p), "  partialPrefetching: true,\n", '''  partialPrefetching: true,
  async redirects() {
    return [
      // Freight Security moved into the Shippers page.
      { source: "/freight-security", destination: "/shippers#freight-security", permanent: false },
    ];
  },
'''))

# Menu, footer, home, sitemap
p = "lib/site.ts"
s = rep(rd(p), '  { href: "/freight-security", label: "Freight Security" },\n', "")
s = rep(s, "  copyrightYear: 2026,", '''  // FMCSA SAFER company search (opens in a new tab). The visitor types the USDOT number shown beside the button.
  // To open Good Mile's own record directly, use:
  // https://safer.fmcsa.dot.gov/query.asp?searchtype=ANY&query_type=queryCarrierSnapshot&query_param=USDOT&query_string=7599195
  // Held back on purpose: on 8 December 2026 that record showed operating authority "Not authorized".
  fmcsaSnapshot: "https://safer.fmcsa.dot.gov/CompanySnapshot.aspx",
  copyrightYear: 2026,''')
wr(p, s)
for p in ["components/Footer.tsx", "app/page.tsx"]:
    wr(p, rep(rd(p), 'href="/freight-security"', 'href="/shippers#freight-security"'))
p = "app/sitemap.ts"
wr(p, rep(rd(p), '  "/freight-security",\n', ""))

# Services: anchor for "Other ways we can move your freight"
p = "app/services/page.tsx"
s = rd(p)
i = s.index("<h2>Other ways we can move your freight</h2>")
j = s.rfind('<section className="section', 0, i)
k = s.index(">", j)
assert "id=" not in s[j:k]
wr(p, s[:k] + ' id="more"' + s[k:])

# FMCSA buttons: company search, new tab
for p in ["app/page.tsx", "app/services/page.tsx", "app/about/page.tsx", "app/verify/page.tsx"]:
    s = rd(p)
    s = rep(s, 'href="https://safer.fmcsa.dot.gov/" rel="noopener"', 'href={site.fmcsaSnapshot} target="_blank" rel="noopener"')
    if "li-public" in s:
        s = rep(s, 'href="https://li-public.fmcsa.dot.gov/" rel="noopener"', 'href="https://li-public.fmcsa.dot.gov/" target="_blank" rel="noopener"')
    if 'from "@/lib/site"' not in s:
        s = rep(s, 'import Link from "next/link";', 'import Link from "next/link";\nimport { site } from "@/lib/site";')
    wr(p, s)

p = "app/globals.css"
wr(p, rd(p) + '''
/* Clickable cards (Shippers page) */
a.card-link { text-decoration: none; color: inherit; cursor: pointer; }
a.card-link h3 { color: var(--navy); }
a.card-link .card-cta { margin-top: auto; padding-top: 6px; font-weight: 700; font-size: 14px; letter-spacing: 0.04em; text-transform: uppercase; color: var(--blue-dark); }
a.card-link .card-cta::after { content: ""; display: inline-block; width: 7px; height: 7px; margin-left: 8px; border-top: 2px solid currentColor; border-right: 2px solid currentColor; transform: rotate(45deg) translateY(-1px); transition: margin-left 0.2s ease; }
a.card-link:hover { border-color: var(--blue); }
a.card-link:hover .card-cta::after { margin-left: 13px; }
a.card-link:focus-visible { outline: 3px solid var(--blue); outline-offset: 3px; }
#freight-security, #more { scroll-margin-top: 96px; }
''')

p = "README.md"
wr(p, rd(p) + '''
## Client feedback, 8 December 2026

- **Freight Security is no longer a separate page.** Its content (the ten checks and "What screening can and cannot do") is a section of the Shippers page, `/shippers#freight-security`. The menu and footer items were removed and `/freight-security` redirects there (`next.config.ts`). `public/img/hero-security.jpg` is now unused.
- **The nine "How we work with shippers" cards are links** to the matching page or section.
- **"Verify with FMCSA" buttons** open the FMCSA SAFER company search in a new tab (`fmcsaSnapshot` in `lib/site.ts`) instead of the SAFER home page. A direct link to Good Mile's own record is noted there but not used, because the record showed "Not authorized" on this date.
''')
print("patch applied")
