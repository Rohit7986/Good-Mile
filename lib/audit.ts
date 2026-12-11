import { auditEvents, type DB } from "@/lib/db";

export type Actor = { id: string; email: string; role: string };

/** Fields never copied into the audit log. */
const REDACT = new Set(["password", "token"]);

function clean(value: unknown): unknown {
  if (value === undefined) return null;
  if (value === null || typeof value !== "object") return value ?? null;
  if (value instanceof Date) return value.toISOString();
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .filter(([k]) => !REDACT.has(k))
      .map(([k, v]) => [k, v instanceof Date ? v.toISOString() : v]),
  );
}

/** Only the fields that changed, before and after. */
export function diff(before: Record<string, unknown>, after: Record<string, unknown>) {
  const b: Record<string, unknown> = {};
  const a: Record<string, unknown> = {};
  for (const key of Object.keys(after)) {
    const x = before[key] instanceof Date ? (before[key] as Date).toISOString() : before[key];
    const y = after[key] instanceof Date ? (after[key] as Date).toISOString() : after[key];
    if (key === "updatedAt") continue;
    if ((x ?? null) !== (y ?? null)) {
      b[key] = x ?? null;
      a[key] = y ?? null;
    }
  }
  return { before: b, after: a, changed: Object.keys(a).length > 0 };
}

export async function writeAudit(
  db: DB,
  entry: {
    actor: Actor | null;
    action: string;
    entityType: string;
    entityId?: string | null;
    before?: unknown;
    after?: unknown;
    ipAddress?: string | null;
  },
) {
  await db.insert(auditEvents).values({
    actorUserId: entry.actor?.id ?? null,
    actorEmail: entry.actor?.email ?? null,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId ?? null,
    before: clean(entry.before) as object | null,
    after: clean(entry.after) as object | null,
    ipAddress: entry.ipAddress ?? null,
  });
}
