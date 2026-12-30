import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "For Shippers | Good Mile Inc. Freight Brokerage",
  description: "Why shippers work with Good Mile: reefer and dry van expertise, responsive communication, the ten carrier vetting checks, shipment visibility and easy document access.",
  alternates: { canonical: "/shippers" },
};

export default function ShippersPage() {
  return (
    <>
      <section className="page-hero hero-shippers">
        <div className="container stack">
          <div className="eyebrow">For shippers</div>
          <h1>We know both sides of the dock</h1>
          <p className="lede">Refrigerated and dry van freight, arranged by people with more than 20 years of carrier-side trucking experience.</p>
        </div>
      </section>
      <section className="section">
        <div className="container stack" style={{ gap: "40px" }}>
          <div className="stack-sm narrow">
            <div className="eyebrow">What you get</div>
            <h2>How we work with shippers</h2>
          </div>
          <div className="grid cols-3">
            <Link className="card card-link" href="/services">
              <h3>Reefer and dry van first</h3>
              <p>Our deepest experience and strongest carrier relationships are in refrigerated and dry van truckload freight.</p>
              <span className="card-cta">View services</span>
            </Link>
            <Link className="card card-link" href="/services#more">
              <h3>Broad brokerage capability</h3>
              <p>Flatbed, power only, expedited, LTL and specialized freight are sourced around your needs.</p>
              <span className="card-cta">See other freight types</span>
            </Link>
            <Link className="card card-link" href="/contact">
              <h3>A person who answers</h3>
              <p>You deal with people who pick up the phone and reply to email, not a ticket queue.</p>
              <span className="card-cta">Contact us</span>
            </Link>
            <Link className="card card-link" href="/about">
              <h3>Carrier-side experience</h3>
              <p>More than 20 years on the carrier side means we plan loads the way drivers actually run them.</p>
              <span className="card-cta">About Good Mile</span>
            </Link>
            <a className="card card-link" href="#freight-security">
              <h3>Freight security</h3>
              <p>Carrier authority, insurance, safety, identity and fraud indicators are reviewed before freight is tendered.</p>
              <span className="card-cta">See the ten checks</span>
            </a>
            <Link className="card card-link" href="/track">
              <h3>Shipment visibility</h3>
              <p>Each load has a tracking number with status, last reported location, ETA and milestones.</p>
              <span className="card-cta">Track a load</span>
            </Link>
            <Link className="card card-link" href="/contact">
              <h3>Exception communication</h3>
              <p>If a load is running late or something changes, you hear it from us first.</p>
              <span className="card-cta">Talk to dispatch</span>
            </Link>
            <Link className="card card-link" href="/portal/login">
              <h3>Documents in one place</h3>
              <p>Approved BOLs, PODs and invoices are available to your team in the shipper portal.</p>
              <span className="card-cta">Shipper login</span>
            </Link>
            <Link className="card card-link" href="/request-a-quote">
              <h3>Simple quote requests</h3>
              <p>Send the lane, equipment and dates. No account is needed to ask for a quote.</p>
              <span className="card-cta">Request a quote</span>
            </Link>
          </div>
        </div>
      </section>
      <section className="section section-mist">
        <div className="container split">
          <div className="stack">
            <div className="eyebrow">Built from the carrier side</div>
            <h2>We plan for what really happens on the road</h2>
            <p className="lede">The Good Mile team brings more than 20 years of carrier-side trucking experience. That shapes how every load is quoted, covered and communicated.</p>
          </div>
          <ul className="check-list ">
            <li>Appointment realities</li>
            <li>Dock delays</li>
            <li>Driver communication</li>
            <li>Reefer requirements</li>
            <li>Detention and accessorial issues</li>
            <li>On-road disruptions</li>
            <li>Proactive updates before you have to ask</li>
          </ul>
        </div>
      </section>
      <section className="section" id="freight-security">
        <div className="container stack" style={{ gap: "40px" }}>
          <div className="stack-sm narrow">
            <div className="eyebrow">Freight security</div>
            <h2>Ten checks behind every carrier</h2>
            <p className="lede">Good Mile reviews carrier authority, insurance, safety information, identity, fraud indicators, and compliance before tendering customer freight. Screening standards are applied alongside shipment visibility and ongoing operational monitoring.</p>
          </div>
          <div className="grid cols-5">
            <div className="card">
              <span className="badge">01</span>
              <h3>Operating authority verification</h3>
              <p>We confirm the carrier holds the operating authority required for the load.</p>
            </div>
            <div className="card">
              <span className="badge">02</span>
              <h3>Insurance verification</h3>
              <p>We verify that required coverage is valid and appropriate before freight is tendered.</p>
            </div>
            <div className="card">
              <span className="badge">03</span>
              <h3>Safety and compliance review</h3>
              <p>Safety and compliance information is reviewed as part of carrier approval.</p>
            </div>
            <div className="card">
              <span className="badge">04</span>
              <h3>Carrier identity verification</h3>
              <p>We confirm we are dealing with the carrier itself, not someone using its name.</p>
            </div>
            <div className="card">
              <span className="badge">05</span>
              <h3>Fraud indicator review</h3>
              <p>Carriers are checked for known signs of freight fraud.</p>
            </div>
            <div className="card">
              <span className="badge">06</span>
              <h3>Double-brokering risk review</h3>
              <p>We look for signs that a load may be re-brokered without authorization.</p>
            </div>
            <div className="card">
              <span className="badge">07</span>
              <h3>Contact and domain consistency</h3>
              <p>Phone numbers, email domains and contacts are checked against the carrier’s records.</p>
            </div>
            <div className="card">
              <span className="badge">08</span>
              <h3>Shipment tracking</h3>
              <p>Tracking is required where practical, and exceptions are documented.</p>
            </div>
            <div className="card">
              <span className="badge">09</span>
              <h3>Ongoing re-evaluation</h3>
              <p>Carriers are reviewed again when material information about them changes.</p>
            </div>
            <div className="card">
              <span className="badge">10</span>
              <h3>Higher scrutiny for higher risk</h3>
              <p>High-value and high-risk freight receives additional review where appropriate.</p>
            </div>
          </div>
                </div>
      </section>
      <section className="section section-dark">
        <div className="container split split-top">
          <div className="stack">
            <div className="eyebrow">Straight talk</div>
            <h2>What screening can and cannot do</h2>
            <p className="lede">Careful vetting lowers risk. No screening process can remove every possibility of theft, delay, fraud or loss, and we will not tell you otherwise.</p>
          </div>
          <div className="stack">
            <h3>Sources we rely on</h3>
            <ul className="check-list ">
              <li>Federal FMCSA records for authority, safety and insurance filings</li>
              <li>Direct verification of insurance coverage</li>
              <li>Carrier identity and contact checks</li>
              <li>Shipment tracking and documented exceptions</li>
            </ul>
          </div>
        </div>
      </section>
      <section className="section">
        <div className="container">
          <div className="panel-navy stack">
            <h2>Ready to talk about your freight?</h2>
            <p className="lede">Tell us about your lanes, or call to speak with someone directly.</p>
            <div className="actions">
              <Link className="btn btn-primary" href="/request-a-quote">Request a Quote</Link>
              <Link className="btn btn-white" href="/contact">Talk to Good Mile</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
