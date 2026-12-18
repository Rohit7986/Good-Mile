import type { Metadata } from "next";
import Link from "next/link";
import { inviteStaffAction } from "@/app/admin/actions";
import { InviteForm } from "@/components/admin/StaffForms";
import { getDb } from "@/lib/db";
import { emailConfigured } from "@/lib/email";
import { ROLE_LABELS } from "@/lib/permissions";
import { listStaff } from "@/lib/staff-users";
import { requireStaff } from "@/lib/staff-session";
import { formatDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Staff users" };

export default async function UsersPage() {
  const staff = await requireStaff("staff.manage");
  const rows = await listStaff(await getDb(), staff);
  return (
    <>
      <div className="adm-head">
        <div>
          <h1>Staff users</h1>
          <p className="sub">Good Mile employees who can sign in to this admin panel.</p>
        </div>
      </div>
      <div className="adm-grid">
        <div className="adm-panel">
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Last sign in</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <Link href={`/admin/users/${u.id}`}>{u.name}</Link>
                      <div className="muted">{u.email}</div>
                    </td>
                    <td>{ROLE_LABELS[u.role] ?? u.role}</td>
                    <td>
                      {u.status !== "active" ? (
                        <span className="adm-badge s-cancelled">Disabled</span>
                      ) : !u.hasPassword ? (
                        <span className="adm-badge s-exception">Invited</span>
                      ) : (
                        <span className="adm-badge s-delivered">Active</span>
                      )}
                    </td>
                    <td className="muted">{u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "Never"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="adm-panel">
          <h2>Invite a staff user</h2>
          <p className="muted" style={{ fontSize: 14, marginBottom: 14 }}>
            They get an email with a one-time link to choose their own password. No one else ever sees it.
          </p>
          {!emailConfigured() && <p className="alert alert-err" style={{ marginBottom: 14 }}>Email is not set up, so you will get the link to pass on yourself.</p>}
          <InviteForm action={inviteStaffAction} />
          <dl className="dl" style={{ marginTop: 22, fontSize: 13 }}>
            <dt>Super Admin</dt>
            <dd>Everything, including staff users and the audit log.</dd>
            <dt>Dispatch</dt>
            <dd>Shipments, tracking, customers, leads and all documents.</dd>
            <dt>Accounting</dt>
            <dd>Views shipments, rates and leads. Uploads and manages invoices.</dd>
            <dt>Read Only</dt>
            <dd>Views and downloads. Changes nothing.</dd>
          </dl>
        </div>
      </div>
    </>
  );
}
