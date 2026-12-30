import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { sendAccessLinkAction, updateStaffAction } from "@/app/admin/actions";
import { resetUserMfaAction, revokeUserSessionsAction } from "@/app/admin/security-actions";
import { ActionButton } from "@/components/admin/SecurityForms";
import { AccessLinkButton, EditStaffForm } from "@/components/admin/StaffForms";
import { getDb } from "@/lib/db";
import { ROLE_LABELS } from "@/lib/permissions";
import { deviceName } from "@/lib/devices";
import { mfaStatus } from "@/lib/mfa";
import { getStaffUser, listSessions } from "@/lib/staff-users";
import { requireStaff } from "@/lib/staff-session";
import { formatDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Staff user" };

export default async function StaffUserPage({ params }: PageProps<"/admin/users/[id]">) {
  const staff = await requireStaff("staff.manage");
  const { id } = await params;
  const db = await getDb();
  const u = await getStaffUser(db, staff, id);
  if (!u) notFound();
  const [mfa, sessions] = await Promise.all([mfaStatus(db, u.id), listSessions(db, staff, u.id)]);
  const self = u.id === staff.id;
  return (
    <>
      <div className="adm-head">
        <div>
          <p className="sub" style={{ marginTop: 0 }}>
            <Link href="/admin/users">Staff users</Link>
          </p>
          <h1>{u.name}</h1>
          <p className="sub">
            {u.email} · {ROLE_LABELS[u.role] ?? u.role}
          </p>
        </div>
      </div>
      <div className="adm-grid">
        <div className="adm-panel">
          <h2>Role and access</h2>
          <EditStaffForm action={updateStaffAction.bind(null, u.id)} role={u.role} status={u.status} self={self} />
        </div>
        <div>
          <div className="adm-panel">
            <h2>Password</h2>
            {u.status !== "active" ? (
              <p className="muted" style={{ fontSize: 14 }}>The account is disabled. Enable it before sending a link.</p>
            ) : (
              <>
                <p className="muted" style={{ fontSize: 14, marginBottom: 14 }}>
                  {u.hasPassword
                    ? "Send a one-time link (valid 1 hour) so they can choose a new password. Their current password keeps working until they use it."
                    : "They have not set a password yet. Send a fresh invite link (valid 72 hours); older links stop working."}
                </p>
                <AccessLinkButton action={sendAccessLinkAction.bind(null, u.id)} label={u.hasPassword ? "Send password reset link" : "Resend invite"} />
              </>
            )}
          </div>
          <div className="adm-panel">
            <h2>Two-step login</h2>
            {mfa.enabled ? (
              <>
                <p style={{ fontSize: 14, marginBottom: 14 }}>On since {formatDateTime(mfa.enabledAt!)}. {mfa.backupLeft} backup codes left.</p>
                {!self && <ActionButton action={resetUserMfaAction.bind(null, u.id)} label="Reset two-step login" busy="Resetting..." confirm="They lost their phone. Remove two-step login and sign them out; they set it up again." />}
              </>
            ) : (
              <p className="muted" style={{ fontSize: 14 }}>Off. {self ? "Turn it on under My security." : "They turn it on under My security."}</p>
            )}
          </div>
          <div className="adm-panel">
            <h2>Signed-in devices</h2>
            {sessions.length === 0 ? (
              <p className="muted" style={{ fontSize: 14 }}>Not signed in anywhere.</p>
            ) : (
              <ul style={{ listStyle: "none", padding: 0, margin: "0 0 14px", fontSize: 14 }}>
                {sessions.map((x) => (
                  <li key={x.id} style={{ padding: "6px 0", borderBottom: "1px solid var(--line)" }}>
                    {deviceName(x.userAgent)} <span className="muted">· last active {formatDateTime(x.updatedAt)}</span>
                  </li>
                ))}
              </ul>
            )}
            {self ? (
              <p className="muted" style={{ fontSize: 14 }}>Manage your own devices under My security.</p>
            ) : (
              sessions.length > 0 && <ActionButton action={revokeUserSessionsAction.bind(null, u.id)} label="Sign out everywhere" busy="Signing out..." />
            )}
          </div>
          <div className="adm-panel">
            <h2>Details</h2>
            <dl className="dl">
              <dt>Status</dt>
              <dd>{u.status === "active" ? (u.hasPassword ? "Active" : "Invited, no password yet") : "Disabled"}</dd>
              <dt>Last sign in</dt>
              <dd>{u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "Never"}</dd>
              <dt>Created</dt>
              <dd>{formatDateTime(u.createdAt)}</dd>
            </dl>
          </div>
        </div>
      </div>
    </>
  );
}
