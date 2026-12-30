import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, desc, eq, ne } from "drizzle-orm";
import CompanyForm from "@/components/admin/CompanyForm";
import StatusBadge from "@/components/admin/StatusBadge";
import { updateCompanyAction } from "@/app/admin/actions";
import { inviteCustomerUserAction, moveCustomerUserAction, sendCustomerUserLinkAction, updateCustomerUserAction } from "@/app/admin/customer-user-actions";
import { EditUserForm, InviteUserForm, LinkButton, MoveUserForm } from "@/components/portal/PortalForms";
import { resetCustomerMfaAction } from "@/app/admin/customer-user-actions";
import { listCompanyUsers, SHIPPER_ROLE_LABELS, type ShipperRole } from "@/lib/portal-users";
import { companies, getDb, shipments } from "@/lib/db";
import { can } from "@/lib/permissions";
import { requireStaff } from "@/lib/staff-session";
import { formatDate, formatDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Customer" };

export default async function CustomerPage({ params, searchParams }: PageProps<"/admin/customers/[id]">) {
  const staff = await requireStaff("companies.read");
  const { id } = await params;
  const sp = await searchParams;
  const db = await getDb();
  const [c] = await db.select().from(companies).where(eq(companies.id, id)).limit(1);
  if (!c) notFound();
  const loads = await db
    .select({ id: shipments.id, loadNumber: shipments.loadNumber, status: shipments.status, originCity: shipments.originCity, originState: shipments.originState, destCity: shipments.destCity, destState: shipments.destState, deliveryStart: shipments.deliveryStart })
    .from(shipments)
    .where(eq(shipments.companyId, id))
    .orderBy(desc(shipments.updatedAt))
    .limit(50);
  const canEdit = can(staff.role, "companies.write");
  const [users, others] = await Promise.all([
    listCompanyUsers(db, staff, id),
    canEdit ? db.select({ value: companies.id, label: companies.name }).from(companies).where(ne(companies.id, id)).orderBy(asc(companies.name)) : Promise.resolve([]),
  ]);
  const defaults = Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v == null ? "" : String(v)]));

  return (
    <>
      {sp.created && <div className="alert alert-ok" style={{ marginBottom: 16 }}>Customer added.</div>}
      <div className="adm-head">
        <div>
          <p className="sub" style={{ marginTop: 0 }}>
            <Link href="/admin/customers">Customers</Link>
          </p>
          <h1>{c.name}</h1>
        </div>
      </div>
      <div className="adm-grid">
        <div className="adm-panel" style={{ padding: 0 }}>
          <h2 style={{ padding: "20px 20px 0" }}>Loads</h2>
          {loads.length === 0 ? (
            <p className="empty">No loads for this customer yet.</p>
          ) : (
            <table className="tbl">
              <thead>
                <tr>
                  <th>Load</th>
                  <th>Lane</th>
                  <th>Delivery</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {loads.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <Link href={`/admin/shipments/${s.id}`}>{s.loadNumber}</Link>
                    </td>
                    <td>
                      {s.originCity}, {s.originState} to {s.destCity}, {s.destState}
                    </td>
                    <td>{formatDate(s.deliveryStart)}</td>
                    <td>
                      <StatusBadge status={s.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <div className="adm-panel">
          <h2>Company details</h2>
          <CompanyForm action={updateCompanyAction.bind(null, id)} defaults={defaults} submitLabel="Save" canEdit={canEdit} />
          <p className="muted" style={{ fontSize: 13, marginTop: 12 }}>Setting the status to Inactive blocks the whole customer account from the shipper portal and signs its users out.</p>
        </div>
      </div>
      <div className="adm-panel" style={{ marginTop: 20 }}>
        <h2>Shipper portal users</h2>
        <p className="muted" style={{ fontSize: 14, marginBottom: 16 }}>
          People at {c.name} who can sign in at <Link href="/portal/login">the shipper portal</Link>. They see only this company&apos;s loads and the documents marked Shipper.
        </p>
        {users.length === 0 ? (
          <p className="muted" style={{ fontSize: 14, marginBottom: 16 }}>No portal users yet.</p>
        ) : (
          <div className="tbl-wrap" style={{ marginBottom: 20 }}>
            <table className="tbl">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Last sign in</th>
                  {canEdit && <th>Manage</th>}
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <strong>{u.name}</strong>
                      <div className="muted">{u.email}</div>
                    </td>
                    <td>{SHIPPER_ROLE_LABELS[u.role as ShipperRole]}</td>
                    <td>
                      {u.status !== "active" ? "Disabled" : u.hasPassword ? "Active" : "Invited, no password yet"}
                      {u.mfa && <div className="muted" style={{ fontSize: 12 }}>Two-step login on</div>}
                    </td>
                    <td className="muted">{u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "Never"}</td>
                    {canEdit && (
                      <td style={{ minWidth: 320 }}>
                        <details>
                          <summary style={{ cursor: "pointer", fontWeight: 600 }}>Manage</summary>
                          <div style={{ display: "grid", gap: 18, paddingTop: 12 }}>
                            <EditUserForm action={updateCustomerUserAction.bind(null, id, u.id)} role={u.role} status={u.status} />
                            {u.status === "active" && <LinkButton action={sendCustomerUserLinkAction.bind(null, u.id)} label={u.hasPassword ? "Send password reset link" : "Resend invite"} />}
                            {u.mfa && <LinkButton action={resetCustomerMfaAction.bind(null, id, u.id)} label="Reset two-step login (lost phone)" />}
                            {others.length > 0 && <MoveUserForm action={moveCustomerUserAction.bind(null, id, u.id)} companies={others} />}
                          </div>
                        </details>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {canEdit && c.status === "active" && (
          <>
            <h3 style={{ fontSize: 17, margin: "4px 0 12px" }}>Invite a portal user</h3>
            <InviteUserForm action={inviteCustomerUserAction.bind(null, id)} />
          </>
        )}
      </div>
    </>
  );
}
