import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { appSettings, getDb, schema, type DB } from "@/lib/db";

/*
 * Login for Good Mile staff (and, in the next milestone, shipper users).
 * Public sign-up is off: staff and shipper accounts are created by a Good Mile admin.
 * Created on first use so the site can build without secrets.
 */

/**
 * Signing secret for sessions. BETTER_AUTH_SECRET wins when set.
 * Otherwise a random secret is created once and kept in the database (app_settings),
 * so no one has to copy a secret by hand. Rotating it signs everyone out.
 */
async function loadSecret(db: DB): Promise<string> {
  if (process.env.BETTER_AUTH_SECRET) return process.env.BETTER_AUTH_SECRET;
  await db
    .insert(appSettings)
    .values({ key: "auth_secret", value: randomBytes(48).toString("hex") })
    .onConflictDoNothing();
  const [row] = await db.select().from(appSettings).where(eq(appSettings.key, "auth_secret")).limit(1);
  return row.value;
}

/** Site address: BETTER_AUTH_URL, else the address Vercel gives this deployment, else localhost. */
function siteUrls() {
  const https = (h?: string) => (h ? `https://${h}` : undefined);
  const production = https(process.env.VERCEL_PROJECT_PRODUCTION_URL);
  const branch = https(process.env.VERCEL_BRANCH_URL);
  const deployment = https(process.env.VERCEL_URL);
  const base =
    process.env.BETTER_AUTH_URL ||
    (process.env.VERCEL_ENV === "production" ? production : branch || deployment) ||
    "http://localhost:3000";
  const trusted = [base, production, branch, deployment, "https://goodmile.org", "https://www.goodmile.org"].filter(Boolean) as string[];
  return { base, trusted: [...new Set(trusted)] };
}

function buildAuth(db: DB, secret: string) {
  const urls = siteUrls();
  return betterAuth({
    appName: "Good Mile",
    secret,
    baseURL: urls.base,
    trustedOrigins: urls.trusted,
    database: drizzleAdapter(db, { provider: "pg", schema }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 12,
    },
    user: {
      additionalFields: {
        role: { type: "string", required: false, defaultValue: "shipper_user", input: false },
        companyId: { type: "string", required: false, input: false },
        status: { type: "string", required: false, defaultValue: "active", input: false },
      },
    },
    session: {
      expiresIn: 60 * 60 * 12, // 12 hours (spec: staff sessions shorter than usual)
      updateAge: 60 * 60,
    },
    rateLimit: {
      enabled: true,
      storage: "database",
      window: 60,
      max: 60,
      customRules: {
        "/sign-in/email": { window: 300, max: 10 },
      },
    },
    plugins: [nextCookies()],
  });
}

type Auth = ReturnType<typeof buildAuth>;
const globalForAuth = globalThis as unknown as { __goodMileAuth?: Promise<Auth> };

export function getAuth(): Promise<Auth> {
  if (!globalForAuth.__goodMileAuth) {
    globalForAuth.__goodMileAuth = getDb().then(async (db) => buildAuth(db, await loadSecret(db)));
  }
  return globalForAuth.__goodMileAuth;
}

export function resetAuthForTests() {
  globalForAuth.__goodMileAuth = undefined;
}
