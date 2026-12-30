import type { Metadata } from "next";
import QRCode from "qrcode";
import {
  portalConfirmMfaAction,
  portalDisableMfaAction,
  portalInviteUserAction,
  portalNewBackupCodesAction,
  portalResetOwnAction,
  portalResetUserMfaAction,
  portalSavePrefsAction,
  portalSendLinkAction,
  portalStartMfaAction,
  portalUpdateUserAction,
} from "@/app/portal/actions";
import { ConfirmMfaForm, DisableMfaForm, NewBackupCodesForm } from "@/components/admin/SecurityForms";
import { mfaStatus, pendingSecret } from "@/lib/mfa";
import { EditUserForm, InviteUserForm, LinkButton, NotifyPrefsForm } from "@/components/portal/PortalForms";
import { NOTIFY_KINDS } from "@/lib/db";
import { customerNotificationsOn, getPrefs, NOTIFY_LABELS } from "@/lib/notifications";
import { getDb } from "@/lib/db";
import { requireShipper } from "@/lib/portal-session";
import { listCompanyUsers, SHIPPER_ROLE_LABELS, type ShipperRole } from "@/lib/portal-users";
import { formatDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Account and users" };

export default async function PortalAccountPage({ searchParams }: PageProps<"/portal/account">) {
  const s = await requireShipper();
  const admin = s.role === "shipper_admin";
  const db = await getDb();
  const sp = await searchParams;
  const [users, prefs, notifyOn, mfa, pending] = await Promise.all([listCompanyUsers(db, s, s.companyId), getPrefs(db, s.id), customerNotificationsOn(db), mfaStatus(db, s.id), pendingSecret(db, s)]);
  const qr = pending ? await QRCode.toString(pending.uri, { type: "svg", margin: 1, width: 180, errorCorrectionLevel: "M" }) : null;
  const backupLeft = typeof sp.backup === "string" ? Number(sp.backup) : null;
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
                              {u.mfa && <LinkButton action={portalResetUserMfaAction.bind(null, u.id)} label="Reset two-step login (lost phone)" />}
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
        <div>
        <div className="adm-panel">
          <h2>Email notifications</h2>
          <p className="muted" style={{ fontSize: 14, marginBottom: 12 }}>Choose which shipment updates we email to {s.email}.</p>
          <NotifyPrefsForm action={portalSavePrefsAction} options={NOTIFY_KINDS.map((k) => ({ value: k, label: NOTIFY_LABELS[k] }))} chosen={prefs} enabled={notifyOn} />
        </div>
        <div className="adm-panel" id="security">
          <h2>Two-step login (optional)</h2>
          {backupLeft != null && <div className="alert alert-ok" style={{ marginBottom: 12 }}>You signed in with a backup code. {backupLeft} left.</div>}
          {mfa.enabled ? (
            <>
              <p style={{ fontSize: 14, marginBottom: 12 }}>
                <strong>On.</strong> {mfa.backupLeft} backup codes left.
              </p>
              <NewBackupCodesForm action={portalNewBackupCodesAction} />
              <div style={{ marginTop: 16 }}>
                <DisableMfaForm action={portalDisableMfaAction} />
              </div>
            </>
          ) : pending ? (
            <>
              <p style={{ fontSize: 14, marginBottom: 10 }}>Scan this with an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password or Authy), then type the 6-digit code.</p>
              <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "center", marginBottom: 14 }}>
                <div style={{ width: 180, height: 180, border: "1px solid var(--line)", borderRadius: 8 }} dangerouslySetInnerHTML={{ __html: qr! }} />
                <code style={{ font: "700 13px ui-monospace, Menlo, monospace", wordBreak: "break-all", color: "var(--navy)", maxWidth: 220 }}>{pending.key.match(/.{1,4}/g)!.join(" ")}</code>
              </div>
              <ConfirmMfaForm action={portalConfirmMfaAction} doneHref="/portal/account#security" />
            </>
          ) : (
            <>
              <p className="muted" style={{ fontSize: 14, marginBottom: 12 }}>Add a code from your phone to every sign in, for extra protection of your shipment documents.</p>
              <form action={portalStartMfaAction}>
                <button type="submit" className="btn btn-outline btn-sm">
                  Set up two-step login
                </button>
              </form>
            </>
          )}
        </div>
        <div className="adm-panel">
          <h2>Password</h2>
          <p className="muted" style={{ fontSize: 14, marginBottom: 14 }}>We email you a one-time link to choose a new password.</p>
          <LinkButton action={portalResetOwnAction} label="Send me a reset link" />
          {!admin && <p className="muted" style={{ fontSize: 13, marginTop: 16 }}>To add or remove users, ask your company&apos;s portal admin or Good Mile.</p>}
        </div>
        </div>
      </div>
    </>
  );
}
