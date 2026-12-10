import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { getDb, schema, type DB } from "@/lib/db";

/*
 * Login for Good Mile staff (and, in the next milestone, shipper users).
 * Public sign-up is off: staff and shipper accounts are created by a Good Mile admin.
 * Created on first use so the site can build without secrets.
 */

function buildAuth(db: DB) {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret && process.env.NODE_ENV === "production") {
    throw new Error("BETTER_AUTH_SECRET is not set.");
  }
  return betterAuth({
    appName: "Good Mile",
    secret: secret || "dev-only-secret-change-me-dev-only-secret",
    baseURL: process.env.BETTER_AUTH_URL || "http://localhost:3000",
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
    globalForAuth.__goodMileAuth = getDb().then(buildAuth);
  }
  return globalForAuth.__goodMileAuth;
}

export function resetAuthForTests() {
  globalForAuth.__goodMileAuth = undefined;
}
