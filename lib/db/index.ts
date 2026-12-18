import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { schema } from "./schema";

/*
 * One database handle for the whole app.
 *
 * Production: DATABASE_URL points at PostgreSQL (Neon or any Postgres).
 * Local development and tests: without DATABASE_URL, an embedded Postgres (PGlite) is used,
 * stored in .data/pglite. DATABASE_URL=pglite://memory gives a throwaway in-memory database.
 *
 * The handle is created on first use, so building the site never needs a database.
 */

export type DB = PgDatabase<PgQueryResultHKT, typeof schema>;

const globalForDb = globalThis as unknown as { __goodMileDb?: Promise<DB> };

async function createDb(): Promise<DB> {
  const url = process.env.DATABASE_URL;

  if (!url || url.startsWith("pglite://")) {
    if (process.env.NODE_ENV === "production" && process.env.ALLOW_PGLITE !== "1") {
      throw new Error("DATABASE_URL is not set. The portal and tracking need a PostgreSQL database in production.");
    }
    const { PGlite } = await import("@electric-sql/pglite");
    const { drizzle } = await import("drizzle-orm/pglite");
    const target = url === "pglite://memory" ? undefined : (url?.replace("pglite://", "") || ".data/pglite");
    if (target) {
      const { mkdirSync } = await import("node:fs");
      const { dirname } = await import("node:path");
      mkdirSync(dirname(target), { recursive: true });
    }
    const client = target ? new PGlite(target) : new PGlite();
    return drizzle(client, { schema }) as unknown as DB;
  }

  const { Pool } = await import("pg");
  const { drizzle } = await import("drizzle-orm/node-postgres");
  // Neon closes idle connections; drop ours first so a request never gets a dead one,
  // and never let a connection dropped in the background crash the server.
  const pool = new Pool({ connectionString: url, max: 5, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 10_000, keepAlive: true });
  pool.on("error", (err) => console.error("Database connection dropped (will reconnect):", err.message));
  return drizzle(pool, { schema }) as unknown as DB;
}

export function getDb(): Promise<DB> {
  if (!globalForDb.__goodMileDb) globalForDb.__goodMileDb = createDb();
  return globalForDb.__goodMileDb;
}

/** Tests only: start from a fresh database. */
export function resetDbForTests() {
  globalForDb.__goodMileDb = undefined;
}

export * from "./schema";
