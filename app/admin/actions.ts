"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { writeAudit } from "@/lib/audit";
import { getAuth } from "@/lib/auth";
import { createCompany, updateCompany } from "@/lib/companies";
import { getDb } from "@/lib/db";
import { addShipmentEvent, createShipment, PermissionError, updateShipment, ValidationError } from "@/lib/shipments";
import { clientIp, getStaff, requireStaff } from "@/lib/staff-session";

/*
 * Server actions for the admin panel. Each one checks the signed-in staff member again on the
 * server (lib/staff-session.ts) and the business rules check the role (lib/shipments.ts).
 */

export type FormState = { error?: string; fieldErrors?: Record<string, string>; ok?: string; at?: number; values?: Record<string, string> } | null;

function values(fd: FormData): Record<string, string> {
  // Passwords are never sent back to the browser.
  const out: Record<string, string> = {};
  fd.forEach((v, k) => {
    if (typeof v === "string" && !k.startsWith("$")) out[k] = v;
  });
  return out;
}

function fail(e: unknown, v: Record<string, string>): FormState {
  if (e instanceof ValidationError) return { error: e.message, fieldErrors: e.fieldErrors, values: v };
  if (e instanceof PermissionError) return { error: e.message, values: v };
  console.error(e);
  return { error: "Something went wrong. Nothing was saved. Please try again.", values: v };
}

/* ---------- Sign in / out ---------- */

export async function signInAction(_: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password.", values: { email } };
  const auth = await getAuth();
  const db = await getDb();
  const ip = await clientIp();
  try {
    await auth.api.signInEmail({ body: { email, password }, headers: await headers() });
  } catch {
    await writeAudit(db, { actor: null, action: "auth.login_failed", entityType: "user", after: { email }, ipAddress: ip });
    return { error: "That email and password do not match a Good Mile staff account.", values: { email } };
  }
  const staff = await getStaffAfterSignIn(email);
  if (!staff) {
    await auth.api.signOut({ headers: await headers() }).catch(() => {});
    return { error: "This account cannot use the admin panel.", values: { email } };
  }
  await writeAudit(db, { actor: staff, action: "auth.login", entityType: "user", entityId: staff.id, ipAddress: ip });
  redirect("/admin");
}

// The new session cookie is not readable in this same request, so check the user record directly.
async function getStaffAfterSignIn(email: string) {
  const { eq } = await import("drizzle-orm");
  const { user } = await import("@/lib/db");
  const { isStaffRole } = await import("@/lib/permissions");
  const db = await getDb();
  const [u] = await db.select().from(user).where(eq(user.email, email)).limit(1);
  if (!u || !isStaffRole(u.role) || u.status !== "active" || u.companyId) return null;
  return { id: u.id, email: u.email, role: u.role };
}

export async function signOutAction() {
  const staff = await getStaff();
  const auth = await getAuth();
  await auth.api.signOut({ headers: await headers() }).catch(() => {});
  if (staff) await writeAudit(await getDb(), { actor: staff, action: "auth.logout", entityType: "user", entityId: staff.id, ipAddress: await clientIp() });
  redirect("/admin/login");
}

/* ---------- Shipments ---------- */

export async function createShipmentAction(_: FormState, fd: FormData): Promise<FormState> {
  const staff = await requireStaff("shipments.write");
  const v = values(fd);
  let id: string;
  try {
    id = (await createShipment(await getDb(), staff, v)).id;
  } catch (e) {
    return fail(e, v);
  }
  revalidatePath("/admin", "layout");
  redirect(`/admin/shipments/${id}?created=1`);
}

export async function updateShipmentAction(id: string, _: FormState, fd: FormData): Promise<FormState> {
  const staff = await requireStaff("shipments.write");
  const v = values(fd);
  try {
    await updateShipment(await getDb(), staff, id, v);
  } catch (e) {
    return fail(e, v);
  }
  revalidatePath("/admin", "layout");
  redirect(`/admin/shipments/${id}?saved=1`);
}

export async function addEventAction(id: string, _: FormState, fd: FormData): Promise<FormState> {
  const staff = await requireStaff("shipments.write");
  const v = values(fd);
  try {
    await addShipmentEvent(await getDb(), staff, id, v);
  } catch (e) {
    return fail(e, v);
  }
  revalidatePath("/admin", "layout");
  return { ok: v.visibility === "internal" ? "Internal note added." : "Update saved. Customers see it on the tracking page now.", at: Date.now() };
}

/* ---------- Customers ---------- */

export async function createCompanyAction(_: FormState, fd: FormData): Promise<FormState> {
  const staff = await requireStaff("companies.write");
  const v = values(fd);
  let id: string;
  try {
    id = (await createCompany(await getDb(), staff, v)).id;
  } catch (e) {
    return fail(e, v);
  }
  revalidatePath("/admin", "layout");
  redirect(`/admin/customers/${id}?created=1`);
}

export async function updateCompanyAction(id: string, _: FormState, fd: FormData): Promise<FormState> {
  const staff = await requireStaff("companies.write");
  const v = values(fd);
  try {
    await updateCompany(await getDb(), staff, id, v);
  } catch (e) {
    return fail(e, v);
  }
  revalidatePath("/admin", "layout");
  return { ok: "Saved.", at: Date.now() };
}

/* ---------- One-time admin setup ---------- */

export async function setupAdminAction(_: FormState, fd: FormData): Promise<FormState> {
  const { createHash } = await import("node:crypto");
  const { setupAdmin, setupAvailableFor } = await import("@/lib/setup");
  const { allowLookup } = await import("@/lib/tracking");
  const name = String(fd.get("name") ?? "").trim();
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  const confirm = String(fd.get("confirm") ?? "");
  const v = { name, email };
  const db = await getDb();
  const ip = (await clientIp()) ?? "unknown";
  if (!(await allowLookup(db, "setup:" + createHash("sha256").update(ip).digest("hex").slice(0, 32), 5, 10))) {
    return { error: "Too many attempts. Please wait 10 minutes.", values: v };
  }
  const fieldErrors: Record<string, string> = {};
  if (!name) fieldErrors.name = "Your name is required";
  if (password.length < 12) fieldErrors.password = "At least 12 characters";
  else if (password !== confirm) fieldErrors.confirm = "Passwords do not match";
  if (Object.keys(fieldErrors).length) return { error: "Please fix the highlighted fields.", fieldErrors, values: v };
  if (!(await setupAvailableFor(email))) {
    return { error: "Admin setup is not available for this email. If you already set it up, sign in instead.", values: v };
  }
  try {
    await setupAdmin({ name, email, password });
  } catch (e) {
    console.error(e);
    return { error: "Could not create the account. Please try again.", values: v };
  }
  redirect("/admin/login?setup=1");
}

/* ---------- Quotes, carrier inquiries, messages ---------- */

export async function updateQuoteAction(id: string, _: FormState, fd: FormData): Promise<FormState> {
  const { updateQuote } = await import("@/lib/leads");
  const staff = await requireStaff("leads.write");
  const v = values(fd);
  try {
    await updateQuote(await getDb(), staff, id, v);
  } catch (e) {
    return fail(e, v);
  }
  revalidatePath("/admin", "layout");
  return { ok: "Saved.", at: Date.now() };
}

export async function convertQuoteAction(id: string, _: FormState, fd: FormData): Promise<FormState> {
  const { convertQuoteToShipment } = await import("@/lib/leads");
  const staff = await requireStaff("shipments.write");
  const v = values(fd);
  let shipmentId: string;
  try {
    shipmentId = (await convertQuoteToShipment(await getDb(), staff, id, v.companyId || null)).id;
  } catch (e) {
    return fail(e, v);
  }
  revalidatePath("/admin", "layout");
  redirect(`/admin/shipments/${shipmentId}/edit`);
}

export async function updateCarrierInquiryAction(id: string, _: FormState, fd: FormData): Promise<FormState> {
  const { updateCarrierInquiry } = await import("@/lib/leads");
  const staff = await requireStaff("leads.write");
  const v = values(fd);
  try {
    await updateCarrierInquiry(await getDb(), staff, id, v);
  } catch (e) {
    return fail(e, v);
  }
  revalidatePath("/admin", "layout");
  return { ok: "Saved.", at: Date.now() };
}

export async function updateMessageAction(id: string, _: FormState, fd: FormData): Promise<FormState> {
  const { updateMessage } = await import("@/lib/leads");
  const staff = await requireStaff("leads.write");
  const v = values(fd);
  try {
    await updateMessage(await getDb(), staff, id, v);
  } catch (e) {
    return fail(e, v);
  }
  revalidatePath("/admin", "layout");
  return { ok: "Saved.", at: Date.now() };
}
