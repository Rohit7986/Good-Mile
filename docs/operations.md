# Good Mile: security, backup and recovery

This note covers spec section 10 (security), section 18 ("Admin MFA supported or documented", "Backup/recovery approach documented") and how to recover from common problems. Keep it with the code.

## Where things live

| Part | Service | What it holds |
| --- | --- | --- |
| Website, admin, portal | Vercel (project `good-mile`, team ITS) | Code only. Every push to `main` deploys. Old deployments stay available for instant rollback. |
| Database | Neon PostgreSQL (`DATABASE_URL`) | Shipments, events, customers, users, quotes, audit log, settings. |
| Documents | DigitalOcean Spaces, bucket `goodmile` (Toronto) | BOL, POD, invoices and other files, under `shipments/<load>/<type>/`. Private: no file has a public address. |
| Email | SendGrid | Staff notifications, invite and reset links. |
| Code | GitHub `Rohit7986/Good-Mile` | Full history of every change. |

Secrets (database URL, Spaces keys, SendGrid key, reCAPTCHA key) are set in Vercel environment variables, never in the code.

## Logins and two-step login (MFA)

- Staff sign in at `/admin`. Shippers sign in at `/portal` (old link `/login` forwards there). A staff account cannot open the portal and a shipper account cannot open the admin panel.
- Staff sessions last 12 hours. Sign-in is rate limited. Passwords are at least 12 characters and stored hashed.
- New users never get a password from someone else. They get a one-time email link (invite: 72 hours, reset: 1 hour). Using the link also confirms their email address.
- **Two-step login (staff):** each person turns it on under **My security** with an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password, Authy). They get 10 one-time backup codes. Five wrong codes end the sign-in.
- **Require it for everyone:** a Super Admin turns on **Settings > Staff two-step login**. Staff without it are sent to set it up at their next page. Recommended before launch.
- **Lost phone:** the person signs in with a backup code, or a Super Admin opens **Staff users > the person > Reset two-step login**. That signs them out; they set it up again.
- **Stolen laptop or a leaver:** Super Admin opens **Staff users > the person** and clicks **Sign out everywhere**, or sets the account to Disabled (also signs out at once).
- Shipper portal users: a Good Mile admin (Customers > company > Shipper portal users) or the customer's own Shipper Admin can disable a user. Setting a customer to Inactive blocks the whole company and signs its users out.
- Every sign-in, failed sign-in, code check, user change, document action and settings change is written to the **Audit log**. The log cannot be edited from the app.

## Backups

### Database (Neon)

Neon keeps a rolling change history and can rewind the database to any moment inside it ("instant restore"). The window depends on the plan:

- Free plan: 6 hours only.
- Launch plan: up to 7 days. Scale plan: up to 30 days.

**Before launch:** move the Neon project to the Launch plan and set **Settings > Instant restore > History window** to 7 days. Six hours is not enough for a business system.

**Nightly copy (outside Neon):** the workflow `.github/workflows/db-backup.yml` makes a compressed `pg_dump` every night and stores it in Spaces under `backups/db/`. It does nothing until these GitHub repository secrets exist (GitHub > Settings > Secrets and variables > Actions):

- `BACKUP_DATABASE_URL`: the Neon connection string (a read-only role is best).
- `BACKUP_SPACES_KEY` and `BACKUP_SPACES_SECRET`: a Spaces key with access to the `goodmile` bucket.

Keep at least 30 nightly copies. Delete older ones from the bucket now and then, or add a lifecycle rule.

### Documents (Spaces)

Turn on **versioning** for the `goodmile` bucket, so a deleted or replaced file can be brought back. DigitalOcean allows this only through its API (one command with the AWS CLI, see DigitalOcean's "How to Enable Spaces Versioning").

### Code

GitHub keeps every version. Vercel keeps every deployment.

## Recovery

| Problem | What to do |
| --- | --- |
| A bad website update | Vercel > Deployments > pick the last good one > **Promote to Production**. Takes seconds. Then fix the code. |
| Wrong data saved or deleted by mistake | Find the time in the Audit log. In Neon, use **Restore** to a moment just before it (Neon keeps a backup branch of the current state first). Newer changes after that moment are lost, so for a single record it is often better to re-enter it by hand using the Audit log's before/after values. |
| Database lost or older than the Neon window | Download the newest file from `backups/db/` in Spaces and load it into a new Neon database with `psql` (`gunzip -c file.sql.gz \| psql "$NEW_DATABASE_URL"`). Put the new URL in Vercel and redeploy. |
| A document deleted by mistake | With versioning on, restore the earlier version of the file in Spaces. The record in the app is also gone, so upload it again from the restored copy. |
| A Spaces or SendGrid key leaked | Create a new key, put it in Vercel, redeploy, then delete the old key. |
| Everyone must be signed out (for example a leaked login secret) | Delete the `auth_secret` row in the `app_settings` table (or set a new `BETTER_AUTH_SECRET` in Vercel) and redeploy. Everyone signs in again. Two-step login keeps working: it uses its own key (`mfa_key`). Never delete `mfa_key`, or every staff member must set up two-step login again. |

## Test a restore

Once a quarter: create a Neon branch from a past time, open it with the app locally (`DATABASE_URL=<branch url> npm run dev`) and check that loads, documents list and the audit log are there. Write the date here.

- Last restore test: not done yet.
