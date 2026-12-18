import { site } from "@/lib/site";

/*
 * Google reCAPTCHA (Google Cloud / Enterprise) check for public forms.
 * Needs RECAPTCHA_API_KEY and a project ID (RECAPTCHA_PROJECT_ID or site.recaptcha.projectId).
 * Without them the check is skipped (logged), so forms keep working while keys are being set up.
 */

export type RecaptchaResult = { ok: boolean; score: number | null; skipped: boolean; reason?: string };

export function recaptchaConfigured(): boolean {
  return Boolean(process.env.RECAPTCHA_API_KEY && (process.env.RECAPTCHA_PROJECT_ID || site.recaptcha.projectId));
}

export async function verifyRecaptcha(token: string, expectedAction: string): Promise<RecaptchaResult> {
  const apiKey = process.env.RECAPTCHA_API_KEY;
  const projectId = process.env.RECAPTCHA_PROJECT_ID || site.recaptcha.projectId;
  if (!apiKey || !projectId) {
    console.warn("reCAPTCHA not configured: skipping check");
    return { ok: true, score: null, skipped: true, reason: "not configured" };
  }
  if (!token) return { ok: false, score: null, skipped: false, reason: "missing token" };

  try {
    const res = await fetch(
      `https://recaptchaenterprise.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/assessments?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event: { token, siteKey: site.recaptcha.siteKey, expectedAction } }),
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!res.ok) {
      // Google unreachable or misconfigured: let the person through rather than lose a lead. Logged for review.
      console.error("reCAPTCHA assessment failed", res.status, (await res.text()).slice(0, 300));
      return { ok: true, score: null, skipped: true, reason: `assessment http ${res.status}` };
    }
    const data = (await res.json()) as {
      tokenProperties?: { valid?: boolean; action?: string; invalidReason?: string };
      riskAnalysis?: { score?: number };
    };
    if (!data.tokenProperties?.valid) {
      return { ok: false, score: null, skipped: false, reason: `invalid token: ${data.tokenProperties?.invalidReason ?? "unknown"}` };
    }
    if (data.tokenProperties.action !== expectedAction) {
      return { ok: false, score: null, skipped: false, reason: "action mismatch" };
    }
    const score = typeof data.riskAnalysis?.score === "number" ? data.riskAnalysis.score : null;
    if (score !== null && score < site.recaptcha.minScore) return { ok: false, score, skipped: false, reason: "low score" };
    return { ok: true, score, skipped: false };
  } catch (e) {
    console.error("reCAPTCHA check error", e);
    return { ok: true, score: null, skipped: true, reason: "network error" };
  }
}
