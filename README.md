# Good Mile Inc. website (Next.js)

Public website for Good Mile Inc. (goodmile.org), a freight brokerage. Built with Next.js (App Router), React and TypeScript.

## Run it

    npm install
    npm run dev        # http://localhost:3000

Production build:

    npm run build
    npm run start

Requires Node.js 20.9 or newer.

## Structure

    app/
      layout.tsx              Shared shell: fonts, header, footer
      globals.css             All styles; brand colours are CSS variables at the top
      page.tsx                Home
      shippers/               For shippers
      services/               Services (refrigerated and dry van as core expertise)
      request-a-quote/        Quote page (uses components/QuoteForm)
      track/                  Shipment lookup form (not indexed)
      freight-security/       Carrier vetting standards
      carriers/               Carrier page and inquiry form
      about/                  Company story
      verify/                 USDOT / MC details and FMCSA links
      contact/                Contact details and form
      login/                  Shipper portal sign in (not indexed)
      privacy/, terms/        Legal pages (text not written yet)
      not-found.tsx           404 page
      robots.ts, sitemap.ts   robots.txt and sitemap.xml
    components/
      Header.tsx              Navigation and mobile menu
      Footer.tsx
      QuoteForm.tsx           Quote form; temperature fields appear for refrigerated equipment
      StaticForm.tsx          Wrapper for forms that have no backend yet
    lib/site.ts               Phone, emails, USDOT, MC and menu links in one place
    public/img/               Logo files and photos

## Brand colours

Sky Blue `#3A82C4` (logo and large elements), a darker blue `#2B6CA8` for buttons, links and small text, navy `#112B4F` for text and dark sections, and road green `#178C46` as an accent. Values are read from the logo file and are approximate until the designer confirms them.

## Photos

Photos are in `public/img/`. They come from Unsplash and are used under the Unsplash License (free for commercial use, no attribution required). Replace them with Good Mile's own photography when it is available.

| File | Where it appears | Unsplash photo ID |
| --- | --- | --- |
| `hero.jpg` | Home page hero, About page | P0bVatS8Jdw |
| `page-hero.jpg` | Top banner of Privacy, Terms and the 404 page | tv53M6u2bAQ |
| `hero-shippers.jpg` | Top banner of the Shippers page | SJGC3NNOqU4 |
| `hero-services.jpg` | Top banner of the Services page | ucuOscdCaO4 |
| `hero-quote.jpg` | Top banner of the Request a Quote page | I-_wYj9yOzw |
| `hero-track.jpg` | Top banner of the Track a Load page | xcrI6CPkkJs |
| `hero-security.jpg` | Top banner of the Freight Security page | jcav1COVvOc |
| `hero-carriers.jpg` | Top banner of the Carriers page | Rhwj3CPwc6o |
| `hero-about.jpg` | Top banner of the About page | 9Ayfcdmu2YE |
| `hero-verify.jpg` | Top banner of the Verify page | OQMZwNd3ThU |
| `hero-contact.jpg` | Top banner of the Contact page | Dkn8-zPIbwo |
| `band.jpg` | Home page FMCSA panel | 44eZ3uxC0VQ |
| `why.jpg` | Home page "Built from the carrier side" section | GAdkOpqbTfo |
| `reefer.jpg` | Refrigerated cards (Home, Services) | QUlrLU1tjV8 |
| `dry-van.jpg` | Dry van cards (Home, Services) | fP4OG67TVes |

## Not done yet

- **Forms have no backend of our own.** Quote, contact and carrier forms are emailed through FormSubmit (see "Forms" below). Tracking and login forms send nothing. Replace with Server Actions or API routes, a database and an email service.
- **Tracking and the shipper portal** are front-end pages only. Remove them from the menu (`lib/site.ts`, `components/Header.tsx`, `components/Footer.tsx`) if the site goes live before those features exist.
- **Text in [SQUARE BRACKETS]** is waiting on the client: authority status, bond details, privacy policy, terms. The mailing address is not shown anywhere yet; add it to the footer, Contact and Verify pages when the client confirms it.
- **Page copy is a draft** and needs client approval. The freight security page must list only the checks Good Mile actually performs.
- **MC number** (MC-69812923) is as supplied and should be rechecked against the FMCSA record.
- **Authority status** must not be shown as active until the FMCSA Licensing and Insurance record confirms it.
- **Logo on dark backgrounds** (footer) is a mock-up made from the Sky Blue logo with the tagline changed to white. Replace it with the designer's official file.

## Forms (temporary email delivery)

The Request a Quote, Contact and Carrier inquiry forms are emailed to the address in `lib/site.ts` (`formsTo`) through FormSubmit (formsubmit.co), a third-party service. The first submission sends an activation email to that address; forms deliver only after the link in it is clicked. Attached files are not sent (the email shows the file name only). The Track a Load forms and the Shipper Login form send nothing by design. Replace `lib/sendForm.ts` with our own backend when it exists.

## Client feedback, 8 December 2026

- **Freight Security is no longer a separate page.** Its content (the ten checks and "What screening can and cannot do") is a section of the Shippers page, `/shippers#freight-security`. The menu and footer items were removed and `/freight-security` redirects there (`next.config.ts`). `public/img/hero-security.jpg` is now unused.
- **The nine "How we work with shippers" cards are links** to the matching page or section.
- **"Verify with FMCSA" buttons** open the FMCSA SAFER company search in a new tab (`fmcsaSnapshot` in `lib/site.ts`) instead of the SAFER home page. A direct link to Good Mile's own record is noted there but not used, because the record showed "Not authorized" on this date.

## Admin panel, database and public tracking (milestone 1 of the portal)

Built in the same Next.js app. Spec sections 7.5, 8 and 9.

| Area | Where |
|---|---|
| Staff login | `/admin/login` (no public sign-up) |
| Dashboard, shipments, customers, audit log | `/admin/...` |
| Public tracking | `/track` (tracking number + destination ZIP) |
| Database schema | `lib/db/schema.ts`, SQL migrations in `drizzle/` |
| Business rules and permission checks | `lib/shipments.ts`, `lib/companies.ts`, `lib/permissions.ts` |
| What the public may see | `lib/tracking.ts` (`PublicTracking` is the only shape returned) |
| Tests | `tests/core.test.ts` (`npm test`) |

**Stack:** PostgreSQL + Drizzle ORM, Better Auth (email and password, 12-hour staff sessions, database rate limits), MapLibre with OpenFreeMap tiles (no key). PGlite (embedded Postgres) is used for local development and tests.

**Security rules built in**
- Tracking numbers are random (`GM-XXXX-XXXX`), separate from load numbers, and need the destination ZIP. Lookups are rate limited (20 per 10 minutes per connection, stored hashed).
- Public tracking returns status, city and state, rounded map position, ETA, customer-visible notes and milestones only. Tests check that carrier, driver, rates, internal notes, load number and contacts never appear.
- Roles: Super Admin, Dispatch, Accounting, Read Only. Checked on the server in every page and action. Read Only cannot see rates.
- Every change writes to `audit_events`, which a database trigger makes append only.
- Tracking updates are events. History is never overwritten. Internal notes never move the customer-visible status.
- `proxy.ts` sends visitors without a session cookie to the login page; the real session and role check is in `lib/staff-session.ts`.

**Run locally**
```
npm install
npm run db:seed-demo      # local database in .data/ with DEMO data and a demo admin
npm run dev               # http://localhost:3000/admin/login
npm test
```

**Go live (needs accounts, not yet done)**
1. Create a PostgreSQL database (Neon recommended) and set `DATABASE_URL` in Vercel.
2. Set `BETTER_AUTH_SECRET` (random, 32+ characters) and `BETTER_AUTH_URL` (the site URL).
3. Run `npm run db:migrate` against the database.
4. Create the first admin: `STAFF_PASSWORD=... npm run staff:create -- --email name@goodmile.org --name "Name" --role super_admin`.

The site builds without these variables; the admin panel and tracking need them at run time. Do not run `db:seed-demo` against production.

**Next milestones:** document uploads (private storage, virus scan, visibility flag), staff user management page and MFA, quote and carrier forms saved to the database with the quote workflow, then the shipper portal (company users, dashboard, shipment detail, documents).

**Map worker:** `public/maplibre/maplibre-gl-worker.mjs` is copied from `node_modules/maplibre-gl/dist/`. Copy it again after upgrading `maplibre-gl`, or the tracking map will not load.

## Operations

- [docs/setup-and-deploy.md](docs/setup-and-deploy.md): settings, deployment, first admin, shipper portal setup
- [docs/admin-guide.md](docs/admin-guide.md): how staff use the admin panel
- [docs/operations.md](docs/operations.md): security, two-step login, backups and recovery
- [docs/services-and-costs.md](docs/services-and-costs.md): third-party services, monthly costs, account ownership
- [docs/integrations.md](docs/integrations.md): where a TMS, tracking provider and other systems plug in later
