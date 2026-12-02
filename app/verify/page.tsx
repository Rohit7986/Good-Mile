import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Verify Good Mile Inc. | USDOT and MC Details",
  description: "Verify Good Mile Inc. using official FMCSA records. Legal name, USDOT and MC numbers, and contact details.",
  alternates: { canonical: "/verify" },
};

export default function VerifyPage() {
  return (
    <>
      <section className="page-hero">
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
                <tr>
                  <th scope="row">Authority status</th>
                  <td>[AUTHORITY STATUS: TO BE CONFIRMED AGAINST THE FMCSA LICENSING &amp; INSURANCE RECORD BEFORE LAUNCH]</td>
                </tr>
                <tr>
                  <th scope="row">Bond / financial security</th>
                  <td>[BOND DETAILS: TO BE SUPPLIED AND APPROVED BY GOOD MILE]</td>
                </tr>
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
                <tr>
                  <th scope="row">Mailing address</th>
                  <td>[MAILING ADDRESS, TO BE CONFIRMED]</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="stack">
            <div className="panel stack">
              <h2 style={{ fontSize: "28px" }}>Verify with official sources</h2>
              <p style={{ color: "var(--muted)" }}>Do not rely on our word alone. Search our USDOT or MC number on the federal systems.</p>
              <a className="btn btn-navy" href="https://li-public.fmcsa.dot.gov/" rel="noopener">Verify with FMCSA Licensing &amp; Insurance</a>
              <a className="btn btn-outline" href="https://safer.fmcsa.dot.gov/" rel="noopener">View FMCSA SAFER record</a>
              <Link className="btn btn-outline" href="/contact">Contact Good Mile</Link>
            </div>
            <p className="notice"><strong>Shipper packet.</strong> Our company profile, W&#8209;9 and authority documents are available to shippers on request at <a href="mailto:info@goodmile.org">info@goodmile.org</a>. Payment details are shared directly with approved customers only.</p>
          </div>
        </div>
      </section>
    </>
  );
}
