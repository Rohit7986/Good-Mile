import { eq } from "drizzle-orm";
import { writeAudit, type Actor } from "@/lib/audit";
import { appSettings, type DB } from "@/lib/db";
import { can } from "@/lib/permissions";

/*
 * Settings a Super Admin controls from the admin panel.
 *
 * Verify page wording (spec 2 and 7.7): never hard-code "Active Authority". The authority and bond lines
 * appear on the public Verify page only after a Super Admin has checked the official FMCSA record,
 * typed the approved wording and ticked "Show on the website". Every change goes to the audit log.
 */

export class SettingsError extends Error {
  constructor(
    message: string,
    public fieldErrors?: Record<string, string>,
  ) {
    super(message);
  }
}

export type VerifyStatus = {
  authorityText: string;
  authorityShow: boolean;
  bondText: string;
  bondShow: boolean;
  checkedOn: string; // YYYY-MM-DD, the day the FMCSA record was checked
};

export const VERIFY_DEFAULTS: VerifyStatus = { authorityText: "", authorityShow: false, bondText: "", bondShow: false, checkedOn: "" };

const KEY = "verify_status";

export async function getVerifyStatus(db: DB): Promise<VerifyStatus> {
  const [row] = await db.select().from(appSettings).where(eq(appSettings.key, KEY)).limit(1);
  if (!row) return { ...VERIFY_DEFAULTS };
  try {
    return { ...VERIFY_DEFAULTS, ...(JSON.parse(row.value) as Partial<VerifyStatus>) };
  } catch {
    return { ...VERIFY_DEFAULTS };
  }
}

/** What the public Verify page may show. Nothing unless approved for display. */
export async function publicVerifyStatus(db: DB) {
  const v = await getVerifyStatus(db);
  return {
    authority: v.authorityShow && v.authorityText ? v.authorityText : null,
    bond: v.bondShow && v.bondText ? v.bondText : null,
    checkedOn: v.authorityShow && v.authorityText && v.checkedOn ? v.checkedOn : null,
  };
}

export async function saveVerifyStatus(db: DB, actor: Actor, input: Record<string, string | undefined>, ip?: string | null) {
  if (!can(actor.role, "settings.manage")) throw new SettingsError("Only a Super Admin can change the Verify page.");
  const next: VerifyStatus = {
    authorityText: (input.authorityText ?? "").trim().slice(0, 300),
    authorityShow: input.authorityShow === "on",
    bondText: (input.bondText ?? "").trim().slice(0, 300),
    bondShow: input.bondShow === "on",
    checkedOn: (input.checkedOn ?? "").trim(),
  };
  const fieldErrors: Record<string, string> = {};
  if (next.authorityShow && !next.authorityText) fieldErrors.authorityText = "Type the wording to show";
  if (next.authorityShow && !next.checkedOn) fieldErrors.checkedOn = "Enter the day you checked the FMCSA record";
  if (next.checkedOn && !/^\d{4}-\d{2}-\d{2}$/.test(next.checkedOn)) fieldErrors.checkedOn = "Use a date";
  if (next.bondShow && !next.bondText) fieldErrors.bondText = "Type the wording to show";
  if (Object.keys(fieldErrors).length) throw new SettingsError("Please fix the highlighted fields.", fieldErrors);

  const before = await getVerifyStatus(db);
  if (JSON.stringify(before) === JSON.stringify(next)) return next;
  await db
    .insert(appSettings)
    .values({ key: KEY, value: JSON.stringify(next) })
    .onConflictDoUpdate({ target: appSettings.key, set: { value: JSON.stringify(next) } });
  // Spec 8.8: authority/bond public status changes are audited.
  await writeAudit(db, { actor, action: "settings.verify_status", entityType: "settings", entityId: KEY, before, after: next, ipAddress: ip });
  return next;
}
