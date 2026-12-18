import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { appSettings, getDb, schema, type DB } from "@/lib/db";
import { siteUrls } from "@/lib/urls";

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
  // Errors here are re-thrown without the query parameters, so the secret never reaches the logs.
  const read = async () => (await db.select().from(appSettings).where(eq(appSettings.key, "auth_secret")).limit(1))[0]?.value;
  try {
    const existing = await read();
    if (existing) return existing;
    await db
      .insert(appSettings)
      .values({ key: "auth_secret", value: randomBytes(48).toString("hex") })
      .onConflictDoNothing();
    const created = await read();
    if (!created) throw new Error("auth secret missing after insert");
    return created;
  } catch (e) {
    const cause = (e as { cause?: { message?: string } }).cause?.message ?? (e as Error).message?.split("\n")[0];
    throw new Error(`Could not load the login signing secret: ${cause}`);
  }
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
    const p = getDb().then(async (db) => buildAuth(db, await loadSecret(db)));
    // A failure (for example a dropped database connection) must not be remembered:
    // forget it so the next request tries again.
    p.catch(() => {
      if (globalForAuth.__goodMileAuth === p) globalForAuth.__goodMileAuth = undefined;
    });
    globalForAuth.__goodMileAuth = p;
  }
  return globalForAuth.__goodMileAuth;
}

export function resetAuthForTests() {
  globalForAuth.__goodMileAuth = undefined;
}
