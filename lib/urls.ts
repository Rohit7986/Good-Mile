/** Site address: BETTER_AUTH_URL, else the address Vercel gives this deployment, else localhost. */
export function siteUrls() {
  const https = (h?: string) => (h ? `https://${h}` : undefined);
  const production = https(process.env.VERCEL_PROJECT_PRODUCTION_URL);
  const branch = https(process.env.VERCEL_BRANCH_URL);
  const deployment = https(process.env.VERCEL_URL);
  const base =
    process.env.BETTER_AUTH_URL ||
    (process.env.VERCEL_ENV === "production" ? production : branch || deployment) ||
    "http://localhost:3000";
  const trusted = [base, production, branch, deployment, "https://goodmile.org", "https://www.goodmile.org"].filter(Boolean) as string[];
  return { base, trusted: [...new Set(trusted)] };
}
