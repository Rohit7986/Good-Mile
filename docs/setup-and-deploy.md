# Good Mile: setup, settings and deployment

Spec section 19, items 5 to 8: admin setup, shipper setup, environment variables, deployment.

## How the code is built

- Next.js 16 (App Router) with React 19 and TypeScript, one app for the public website, `/admin` and `/portal`.
- PostgreSQL through Drizzle ORM. Tables are in `lib/db/schema.ts`; every change has a migration in `drizzle/`.
- Logins through Better Auth (email and password, sign-up turned off).
- Tests: `npm test` (Vitest, runs against an in-memory database, no setup needed).

## Run it on a computer

    npm ci
    npm run dev                 # http://localhost:3000, uses a local database in .data/pglite
    npm test                    # all tests
    npm run build               # production build (also applies migrations when DATABASE_URL is set)

Node.js 20.9 or newer.

## Deployment

1. Every push to the `main` branch on GitHub deploys to Vercel automatically (project `good-mile`).
2. The build first runs `scripts/migrate-on-build.ts`, which brings the database up to date. If a migration fails, the build stops and the live site stays on the previous version.
3. Preview: any other branch gets its own Vercel preview address. Use it as the staging copy for approval, then merge to `main`.
4. Rollback: Vercel > Deployments > a good older deployment > Promote to Production.
5. To connect goodmile.org: Vercel > project > Settings > Domains > add `goodmile.org` and `www.goodmile.org`, then set the DNS records Vercel shows at the domain registrar. After that, set `BETTER_AUTH_URL=https://goodmile.org` and redeploy.

Database changes: edit `lib/db/schema.ts`, run `npx drizzle-kit generate --name short_name`, commit the new file in `drizzle/`. Never edit a migration that has already run.

## Environment variables (Vercel > Settings > Environment Variables)

Secrets are set here only, never in the code. After changing one, redeploy.

| Name | Needed | What it is |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Neon PostgreSQL connection string. |
| `BETTER_AUTH_URL` | Yes after the domain is live | Public address of the site, e.g. `https://goodmile.org`. Without it, Vercel's address is used. |
| `BETTER_AUTH_SECRET` | No | Login signing secret. If empty, one is created and kept in the database (`app_settings.auth_secret`). Changing it signs everyone out. |
| `SPACES_KEY`, `SPACES_SECRET` | Yes | DigitalOcean Spaces key for documents (bucket `goodmile`, Toronto). |
| `SPACES_BUCKET`, `SPACES_ENDPOINT` | No | Only if the bucket or region changes (defaults: `goodmile`, `https://tor1.digitaloceanspaces.com`). |
| `SENDGRID_API_KEY` | Yes | Sends staff notifications, invite and reset links, customer emails. |
| `EMAIL_FROM` | No | Sender address (default `notifications@goodmile.org`). Must be verified in SendGrid. |
| `NOTIFY_ONLY` | Testing only | Comma-separated addresses that receive every notification instead of the real recipients. Remove before launch. |
| `NOTIFY_EXTRA` | No | Comma-separated addresses that get a copy of staff notifications. |
| `RECAPTCHA_API_KEY` | Yes | Google Cloud API key for reCAPTCHA (website forms). |
| `RECAPTCHA_PROJECT_ID` | No | Google Cloud project (default `good-mile-website`). |
| `CLOUDMERSIVE_API_KEY` | Before launch | Virus scan for uploaded documents. Without it files are marked "Not scanned". |
| `DOC_MAX_MB` | No | Largest document upload in MB. |
| `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` | No | Turns on Plausible analytics for the public website, e.g. `goodmile.org`. |
| `BLOB_READ_WRITE_TOKEN`, `BLOB_STORE_ID` | No | Old document storage (Vercel Blob). Used only if the Spaces keys are missing. |

Local and test only: `ALLOW_PGLITE`, `ALLOW_LOCAL_FILES`, `LOCAL_FILES_DIR`, `ALLOW_DEMO_SEED`, `STAFF_PASSWORD`.

GitHub repository secrets (for the nightly backup, see `docs/operations.md`): `BACKUP_DATABASE_URL`, `BACKUP_SPACES_KEY`, `BACKUP_SPACES_SECRET`.

## First admin login

- One time: open `/admin/setup` with an approved email and choose a password. Setup closes after use.
- Or from a computer with the database URL: `STAFF_PASSWORD=... npm run staff:create -- --email you@goodmile.org --name "Your Name" --role super_admin`.
- After that, a Super Admin adds everyone else under **Staff users > Invite**. Each person gets a one-time email link (valid 72 hours) and chooses their own password.
- Roles: Super Admin (everything), Operations / Dispatch (loads, events, documents, quotes, customers), Accounting (view, invoices), Read Only (view).
- Turn on two-step login under **My security**, then require it for all staff under **Settings**.

## Shipper (customer) portal setup

1. **Customers > Add customer**, fill in the company.
2. Open the customer > **Shipper portal users > Invite a portal user**. Choose Shipper Admin (can also invite colleagues) or Shipper User.
3. They get an email link to choose a password, then sign in at `/portal`.
4. Assign loads to the customer on the shipment form. Mark documents **Shipper** so they show in the portal. Rate confirmations always stay internal.
5. To block one person: set the user to Disabled. To block the whole company: set the customer to Inactive.
6. Two-step login is optional for shippers (portal Account page). Staff can reset it for a lost phone from the customer page.
