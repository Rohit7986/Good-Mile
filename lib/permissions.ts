import { STAFF_ROLES } from "@/lib/db/schema";

/*
 * What each Good Mile staff role may do (spec 8.1).
 * Checked on the server in every action and page. Hiding buttons is only cosmetic.
 */

export type Permission =
  | "shipments.read"
  | "shipments.write"
  | "rates.read" // carrier rate, customer rate, margin
  | "companies.read"
  | "companies.write"
  | "staff.manage"
  | "audit.read";

const MATRIX: Record<(typeof STAFF_ROLES)[number], Permission[]> = {
  super_admin: ["shipments.read", "shipments.write", "rates.read", "companies.read", "companies.write", "staff.manage", "audit.read"],
  dispatch: ["shipments.read", "shipments.write", "rates.read", "companies.read", "companies.write"],
  accounting: ["shipments.read", "rates.read", "companies.read"],
  read_only: ["shipments.read", "companies.read"],
};

export const ROLE_LABELS: Record<string, string> = {
  super_admin: "Super Admin",
  dispatch: "Operations / Dispatch",
  accounting: "Accounting",
  read_only: "Read Only",
  shipper_admin: "Shipper Admin",
  shipper_user: "Shipper User",
};

export function isStaffRole(role: string | null | undefined): role is (typeof STAFF_ROLES)[number] {
  return !!role && (STAFF_ROLES as readonly string[]).includes(role);
}

export function can(role: string | null | undefined, permission: Permission): boolean {
  return isStaffRole(role) && MATRIX[role].includes(permission);
}
