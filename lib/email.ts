/*
 * Outgoing email through SendGrid (Twilio). Needs SENDGRID_API_KEY in the environment.
 * EMAIL_FROM sets the sender (default notifications@goodmile.org); it must be a verified
 * sender or on the authenticated domain in SendGrid, or SendGrid refuses the email.
 * The provider is only used here, so it can be swapped without touching the rest of the app.
 */

export type EmailResult = { ok: true } | { ok: false; error: string };

export function emailConfigured() {
  return Boolean(process.env.SENDGRID_API_KEY);
}

export async function sendEmail(msg: { to: string[]; subject: string; text: string; replyTo?: string }): Promise<EmailResult> {
  const key = process.env.SENDGRID_API_KEY;
  if (!key) return { ok: false, error: "Email is not set up yet (SENDGRID_API_KEY missing)." };
  const extra = (process.env.NOTIFY_EXTRA || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const to = [...new Set([...msg.to, ...extra].map((e) => e.toLowerCase()))];
  if (to.length === 0) return { ok: false, error: "No recipients." };
  try {
    const res = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        personalizations: [{ to: to.map((email) => ({ email })) }],
        from: { email: process.env.EMAIL_FROM || "notifications@goodmile.org", name: "Good Mile Website" },
        ...(msg.replyTo ? { reply_to: { email: msg.replyTo } } : {}),
        subject: msg.subject,
        content: [{ type: "text/plain", value: msg.text }],
        tracking_settings: { click_tracking: { enable: false }, open_tracking: { enable: false } },
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (res.status === 202 || res.ok) return { ok: true };
    return { ok: false, error: `SendGrid ${res.status}: ${(await res.text()).slice(0, 300)}` };
  } catch (e) {
    return { ok: false, error: `SendGrid unreachable: ${(e as Error).message}` };
  }
}
