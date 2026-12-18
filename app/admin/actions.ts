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
import { StaffError } from "@/lib/staff-users";

/*
 * Server actions for the admin panel. Each one checks the signed-in staff member again on the
 * server (lib/staff-session.ts) and the business rules check the role (lib/shipments.ts).
 */

export type FormState = { error?: string; fieldErrors?: Record<string, string>; ok?: string; at?: number; values?: Record<string, string>; link?: string } | null;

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
  const { recordLogin } = await import("@/lib/staff-users");
  await recordLogin(db, staff.id);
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

/* ---------- Shipment documents ---------- */

export async function setDocumentVisibilityAction(docId: string, shipmentId: string, fd: FormData) {
  const { DocumentError, setDocumentVisibility } = await import("@/lib/documents");
  const staff = await requireStaff("documents.read");
  try {
    await setDocumentVisibility(await getDb(), staff, docId, String(fd.get("visibility") ?? ""), await clientIp());
  } catch (e) {
    if (!(e instanceof DocumentError)) throw e;
    redirect(`/admin/shipments/${shipmentId}?docError=${encodeURIComponent(e.message)}#documents`);
  }
  revalidatePath(`/admin/shipments/${shipmentId}`);
  redirect(`/admin/shipments/${shipmentId}#documents`);
}

export async function deleteDocumentAction(docId: string, shipmentId: string) {
  const { DocumentError, deleteDocument } = await import("@/lib/documents");
  const staff = await requireStaff("documents.read");
  try {
    await deleteDocument(await getDb(), staff, docId, await clientIp());
  } catch (e) {
    if (!(e instanceof DocumentError)) throw e;
    redirect(`/admin/shipments/${shipmentId}?docError=${encodeURIComponent(e.message)}#documents`);
  }
  revalidatePath(`/admin/shipments/${shipmentId}`);
  redirect(`/admin/shipments/${shipmentId}?docDeleted=1#documents`);
}

/* ---------- Staff users (Super Admin) ---------- */

function staffFail(e: unknown, v: Record<string, string>): FormState {
  if (e instanceof StaffError) return { error: e.message, fieldErrors: e.fieldErrors, values: v };
  console.error(e);
  return { error: "Something went wrong. Nothing was saved. Please try again.", values: v };
}

export async function inviteStaffAction(_: FormState, fd: FormData): Promise<FormState> {
  const { inviteStaff } = await import("@/lib/staff-users");
  const staff = await requireStaff("staff.manage");
  const v = values(fd);
  let r;
  try {
    r = await inviteStaff(await getDb(), staff, { name: v.name ?? "", email: v.email ?? "", role: v.role ?? "" }, await clientIp());
  } catch (e) {
    return staffFail(e, v);
  }
  revalidatePath("/admin/users");
  if (r.emailed) return { ok: `Invite sent to ${v.email?.trim().toLowerCase()}. They choose their own password from the link (valid 72 hours).`, at: Date.now() };
  return {
    ok: `User created, but the invite email could not be sent (${r.emailError}). Send them this one-time link yourself (valid 72 hours):`,
    link: r.link ?? undefined,
    at: Date.now(),
  };
}

export async function updateStaffAction(id: string, _: FormState, fd: FormData): Promise<FormState> {
  const { updateStaff } = await import("@/lib/staff-users");
  const staff = await requireStaff("staff.manage");
  const v = values(fd);
  try {
    await updateStaff(await getDb(), staff, id, { role: v.role ?? "", status: v.status ?? "" }, await clientIp());
  } catch (e) {
    return staffFail(e, v);
  }
  revalidatePath("/admin/users");
  return { ok: "Saved. If the role or status changed, they were signed out everywhere.", at: Date.now() };
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function sendAccessLinkAction(id: string, _: FormState): Promise<FormState> {
  const { sendAccessLink } = await import("@/lib/staff-users");
  const staff = await requireStaff("staff.manage");
  try {
    const r = await sendAccessLink(await getDb(), staff, id, await clientIp());
    const what = r.purpose === "invite" ? "invite link (valid 72 hours)" : "password reset link (valid 1 hour)";
    if (r.emailed) return { ok: `Sent a new ${what}.`, at: Date.now() };
    return { ok: `The email could not be sent (${r.emailError}). Give them this ${what} yourself:`, link: r.link ?? undefined, at: Date.now() };
  } catch (e) {
    return staffFail(e, {});
  }
}

export async function forgotPasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const { createHash } = await import("node:crypto");
  const { requestPasswordReset } = await import("@/lib/staff-users");
  const { allowLookup } = await import("@/lib/tracking");
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const db = await getDb();
  const ip = (await clientIp()) ?? "unknown";
  if (!(await allowLookup(db, "forgot:" + createHash("sha256").update(ip).digest("hex").slice(0, 32), 5, 15))) {
    return { error: "Too many requests. Please wait 15 minutes.", values: { email } };
  }
  if (!email) return { error: "Enter your email.", fieldErrors: { email: "Required" }, values: { email } };
  try {
    await requestPasswordReset(db, email, ip);
  } catch (e) {
    console.error(e);
  }
  return { ok: "If that email belongs to an active Good Mile staff account, a reset link is on its way. It works for 1 hour.", at: Date.now() };
}

export async function setPasswordAction(token: string, _: FormState, fd: FormData): Promise<FormState> {
  const { setPasswordWithLink } = await import("@/lib/staff-users");
  const password = String(fd.get("password") ?? "");
  const confirm = String(fd.get("confirm") ?? "");
  if (password.length >= 12 && password !== confirm) return { error: "Please fix the highlighted fields.", fieldErrors: { confirm: "Passwords do not match" } };
  try {
    await setPasswordWithLink(await getDb(), token, password, await clientIp());
  } catch (e) {
    return staffFail(e, {});
  }
  redirect("/admin/login?password=1");
}
