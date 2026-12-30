import type { Metadata } from "next";
import { portalInviteUserAction, portalResetOwnAction, portalSendLinkAction, portalUpdateUserAction } from "@/app/portal/actions";
import { EditUserForm, InviteUserForm, LinkButton } from "@/components/portal/PortalForms";
import { getDb } from "@/lib/db";
import { requireShipper } from "@/lib/portal-session";
import { listCompanyUsers, SHIPPER_ROLE_LABELS, type ShipperRole } from "@/lib/portal-users";
import { formatDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Account and users" };

export default async function PortalAccountPage() {
  const s = await requireShipper();
  const admin = s.role === "shipper_admin";
  const users = await listCompanyUsers(await getDb(), s, s.companyId);
  return (
    <>
      <div className="adm-head">
        <div>
          <h1>Account</h1>
          <p className="sub">
            {s.email} · {SHIPPER_ROLE_LABELS[s.role as ShipperRole]} · {s.companyName}
          </p>
        </div>
      </div>
      <div className="adm-grid">
        <div className="adm-panel" style={{ padding: 0 }}>
          <h2 style={{ padding: "20px 20px 0" }}>Users at {s.companyName}</h2>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Role</th>
                  <th>Status</th>
                  {admin && <th>Manage</th>}
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <strong>{u.name}</strong>
                      {u.id === s.id && <span className="muted"> (you)</span>}
                      <div className="muted">{u.email}</div>
                      <div className="muted" style={{ fontSize: 12 }}>Last sign in {u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "never"}</div>
                    </td>
                    <td>{SHIPPER_ROLE_LABELS[u.role as ShipperRole]}</td>
                    <td>{u.status !== "active" ? "Disabled" : u.hasPassword ? "Active" : "Invited"}</td>
                    {admin && (
                      <td style={{ minWidth: 280 }}>
                        {u.id === s.id ? (
                          <span className="muted">Your own account</span>
                        ) : (
                          <details>
                            <summary style={{ cursor: "pointer", fontWeight: 600 }}>Manage</summary>
                            <div style={{ display: "grid", gap: 14, paddingTop: 10 }}>
                              <EditUserForm action={portalUpdateUserAction.bind(null, u.id)} role={u.role} status={u.status} />
                              {u.status === "active" && <LinkButton action={portalSendLinkAction.bind(null, u.id)} label={u.hasPassword ? "Send password reset link" : "Resend invite"} />}
                            </div>
                          </details>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {admin && (
            <div style={{ padding: 20, borderTop: "1px solid var(--line)" }}>
              <h3 style={{ fontSize: 17, marginBottom: 12 }}>Invite a colleague</h3>
              <InviteUserForm action={portalInviteUserAction} />
            </div>
          )}
        </div>
        <div className="adm-panel">
          <h2>Password</h2>
          <p className="muted" style={{ fontSize: 14, marginBottom: 14 }}>We email you a one-time link to choose a new password.</p>
          <LinkButton action={portalResetOwnAction} label="Send me a reset link" />
          {!admin && <p className="muted" style={{ fontSize: 13, marginTop: 16 }}>To add or remove users, ask your company&apos;s portal admin or Good Mile.</p>}
        </div>
      </div>
    </>
  );
}
