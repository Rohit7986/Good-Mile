"use server";

import { revalidatePath } from "next/cache";
import type { FormState } from "@/app/admin/actions";
import { getDb } from "@/lib/db";
import { inviteCompanyUser, moveCompanyUser, PortalUserError, sendCompanyUserLink, updateCompanyUser } from "@/lib/portal-users";
import { clientIp, requireStaff } from "@/lib/staff-session";

/* Admin actions for a customer's shipper portal users (spec 8.7). */

function values(fd: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  fd.forEach((v, k) => {
    if (typeof v === "string" && !k.startsWith("$")) out[k] = v;
  });
  return out;
}

function fail(e: unknown, v: Record<string, string> = {}): FormState {
  if (e instanceof PortalUserError) return { error: e.message, fieldErrors: e.fieldErrors, values: v };
  console.error(e);
  return { error: "Something went wrong. Nothing was saved. Please try again.", values: v };
}

export async function inviteCustomerUserAction(companyId: string, _: FormState, fd: FormData): Promise<FormState> {
  const staff = await requireStaff("companies.write");
  const v = values(fd);
  try {
    const r = await inviteCompanyUser(await getDb(), staff, companyId, { name: v.name ?? "", email: v.email ?? "", role: v.role ?? "" }, await clientIp());
    revalidatePath(`/admin/customers/${companyId}`);
    if (r.emailed) return { ok: `Portal invite sent to ${v.email?.trim().toLowerCase()} (link valid 72 hours).`, at: Date.now() };
    return { ok: `User added, but the email could not be sent (${r.emailError}). Send them this one-time link yourself (valid 72 hours):`, link: r.link ?? undefined, at: Date.now() };
  } catch (e) {
    return fail(e, v);
  }
}

export async function updateCustomerUserAction(companyId: string, id: string, _: FormState, fd: FormData): Promise<FormState> {
  const staff = await requireStaff("companies.write");
  const v = values(fd);
  try {
    await updateCompanyUser(await getDb(), staff, id, { role: v.role ?? "", status: v.status ?? "" }, await clientIp());
  } catch (e) {
    return fail(e, v);
  }
  revalidatePath(`/admin/customers/${companyId}`);
  return { ok: "Saved. They were signed out so the change takes effect now.", at: Date.now() };
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function sendCustomerUserLinkAction(id: string, _: FormState): Promise<FormState> {
  const staff = await requireStaff("companies.write");
  try {
    const r = await sendCompanyUserLink(await getDb(), staff, id, await clientIp());
    const what = r.purpose === "invite" ? "invite link (valid 72 hours)" : "password reset link (valid 1 hour)";
    if (r.emailed) return { ok: `Sent a new ${what}.`, at: Date.now() };
    return { ok: `The email could not be sent (${r.emailError}). Give them this ${what} yourself:`, link: r.link ?? undefined, at: Date.now() };
  } catch (e) {
    return fail(e);
  }
}

export async function moveCustomerUserAction(companyId: string, id: string, _: FormState, fd: FormData): Promise<FormState> {
  const staff = await requireStaff("companies.write");
  const v = values(fd);
  try {
    await moveCompanyUser(await getDb(), staff, id, v.toCompanyId ?? "", v.confirm === "on", await clientIp());
  } catch (e) {
    return fail(e, v);
  }
  revalidatePath(`/admin/customers/${companyId}`);
  revalidatePath(`/admin/customers/${v.toCompanyId}`);
  return { ok: "Moved. They are now a Shipper User of the new company and were signed out.", at: Date.now() };
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function resetCustomerMfaAction(companyId: string, id: string, _: FormState): Promise<FormState> {
  const { MfaError, resetCustomerMfa } = await import("@/lib/mfa");
  const staff = await requireStaff("companies.write");
  try {
    await resetCustomerMfa(await getDb(), staff, id, await clientIp());
  } catch (e) {
    if (e instanceof MfaError) return { error: e.message };
    return fail(e);
  }
  revalidatePath(`/admin/customers/${companyId}`);
  return { ok: "Two-step login removed and they were signed out. They can set it up again in the portal.", at: Date.now() };
}
