import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "For Shippers | Good Mile Inc. Freight Brokerage",
  description: "Why shippers work with Good Mile: reefer and dry van expertise, responsive communication, carrier vetting, shipment visibility and easy document access.",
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
            <div className="card">
              <h3>Reefer and dry van first</h3>
              <p>Our deepest experience and strongest carrier relationships are in refrigerated and dry van truckload freight.</p>
            </div>
            <div className="card">
              <h3>Broad brokerage capability</h3>
              <p>Flatbed, power only, expedited, LTL and specialized freight are sourced around your needs.</p>
            </div>
            <div className="card">
              <h3>A person who answers</h3>
              <p>You deal with people who pick up the phone and reply to email, not a ticket queue.</p>
            </div>
            <div className="card">
              <h3>Carrier-side experience</h3>
              <p>More than 20 years on the carrier side means we plan loads the way drivers actually run them.</p>
            </div>
            <div className="card">
              <h3>Freight security</h3>
              <p>Carrier authority, insurance, safety, identity and fraud indicators are reviewed before freight is tendered.</p>
            </div>
            <div className="card">
              <h3>Shipment visibility</h3>
              <p>Each load has a tracking number with status, last reported location, ETA and milestones.</p>
            </div>
            <div className="card">
              <h3>Exception communication</h3>
              <p>If a load is running late or something changes, you hear it from us first.</p>
            </div>
            <div className="card">
              <h3>Documents in one place</h3>
              <p>Approved BOLs, PODs and invoices are available to your team in the shipper portal.</p>
            </div>
            <div className="card">
              <h3>Simple quote requests</h3>
              <p>Send the lane, equipment and dates. No account is needed to ask for a quote.</p>
            </div>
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
      <section className="section">
        <div className="container">
          <div className="panel-navy stack">
            <h2>Ready to talk about your freight?</h2>
            <p className="lede">Tell us about your lanes, or call to speak with someone directly.</p>
            <div className="actions">
              <Link className="btn btn-primary" href="/request-a-quote">Request a Quote</Link>
              <Link className="btn btn-white" href="/contact">Talk to Good Mile</Link>
              <Link className="text-link" href="/freight-security">View Freight Security Standards</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
