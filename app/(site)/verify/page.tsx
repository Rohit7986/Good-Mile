import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { getDb } from "@/lib/db";
import { publicVerifyStatus } from "@/lib/settings";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Verify Good Mile Inc. | USDOT and MC Details",
  description: "Verify Good Mile Inc. using official FMCSA records. Legal name, USDOT and MC numbers, and contact details.",
  alternates: { canonical: "/verify" },
};

/*
 * Spec 2 and 7.7: no hard-coded "Active Authority". The wording comes from Admin > Settings and shows
 * only after a Super Admin has checked the FMCSA record and approved it for display.
 */
async function LiveStatusRows() {
  await connection();
  let v: Awaited<ReturnType<typeof publicVerifyStatus>> = { authority: null, bond: null, checkedOn: null };
  try {
    v = await publicVerifyStatus(await getDb());
  } catch (e) {
    console.error("Verify status could not be read:", e);
  }
  return <StatusRows {...v} />;
}

function formatChecked(d: string) {
  const [y, m, day] = d.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, day)).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
}

function StatusRows({ authority, bond, checkedOn }: { authority: string | null; bond: string | null; checkedOn: string | null }) {
  return (
    <>
      <tr>
        <th scope="row">Authority status</th>
        <td>
          {authority ? (
            <>
              {authority}
              {checkedOn && (
                <>
                  <br />
                  <span style={{ color: "var(--muted)", fontSize: 14 }}>Checked on the FMCSA record on {formatChecked(checkedOn)}. Always confirm the current status with FMCSA.</span>
                </>
              )}
            </>
          ) : (
            "Please check our current status on the official FMCSA record, using the buttons on this page."
          )}
        </td>
      </tr>
      {bond && (
        <tr>
          <th scope="row">Bond / financial security</th>
          <td>{bond}</td>
        </tr>
      )}
    </>
  );
}

export default function VerifyPage() {
  return (
    <>
      <section className="page-hero hero-verify">
        <div className="container stack">
          <div className="eyebrow">Verify Good Mile</div>
          <h1>Check who we are before you send a load</h1>
          <p className="lede">Due diligence should be easy. Use the details below to look up Good Mile on the official FMCSA systems.</p>
        </div>
      </section>
      <section className="section">
        <div className="container split split-top">
          <div>
            <table className="detail-table">
              <tbody>
                <tr>
                  <th scope="row">Legal name</th>
                  <td>Good Mile Inc.</td>
                </tr>
                <tr>
                  <th scope="row">USDOT number</th>
                  <td>7599195</td>
                </tr>
                <tr>
                  <th scope="row">MC number</th>
                  <td>MC-69812923</td>
                </tr>
                <tr>
                  <th scope="row">Role</th>
                  <td>Freight broker. Good Mile arranges transportation and does not operate its own trucks.</td>
                </tr>
                <Suspense fallback={<StatusRows authority={null} bond={null} checkedOn={null} />}>
                  <LiveStatusRows />
                </Suspense>
                <tr>
                  <th scope="row">Main phone</th>
                  <td>
                    <a href="tel:+19167430050">(916) 743-0050</a>
                  </td>
                </tr>
                <tr>
                  <th scope="row">Email</th>
                  <td>
                    <a href="mailto:info@goodmile.org">info@goodmile.org</a>
                    <br />
                    <a href="mailto:dispatch@goodmile.org">dispatch@goodmile.org</a>
                    <br />
                    <a href="mailto:accounting@goodmile.org">accounting@goodmile.org</a>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="stack">
            <div className="panel stack">
              <h2 style={{ fontSize: "28px" }}>Verify with official sources</h2>
              <p style={{ color: "var(--muted)" }}>Do not rely on our word alone. Search our USDOT or MC number on the federal systems.</p>
              <a className="btn btn-navy" href="https://li-public.fmcsa.dot.gov/" target="_blank" rel="noopener">Verify with FMCSA Licensing &amp; Insurance</a>
              <a className="btn btn-outline" href={site.fmcsaSnapshot} target="_blank" rel="noopener">View FMCSA SAFER record</a>
              <Link className="btn btn-outline" href="/contact">Contact Good Mile</Link>
            </div>
            <p className="notice"><strong>Shipper packet.</strong> Our company profile, W&#8209;9 and authority documents are available to shippers on request at <a href="mailto:info@goodmile.org">info@goodmile.org</a>. Payment details are shared directly with approved customers only.</p>
          </div>
        </div>
      </section>
    </>
  );
}
