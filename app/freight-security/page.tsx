import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Freight Security and Carrier Vetting | Good Mile Inc.",
  description: "How Good Mile vets carriers: authority, insurance, safety, identity and fraud indicator review before customer freight is tendered.",
  alternates: { canonical: "/freight-security" },
};

export default function FreightSecurityPage() {
  return (
    <>
      <section className="page-hero hero-security">
        <div className="container stack">
          <div className="eyebrow">Freight security</div>
          <h1>How we vet the carriers that move your freight</h1>
          <p className="lede">Good Mile reviews carrier authority, insurance, safety information, identity, fraud indicators, and compliance before tendering customer freight.</p>
        </div>
      </section>
      <section className="section">
        <div className="container stack" style={{ gap: "40px" }}>
          <div className="stack-sm narrow">
            <div className="eyebrow">Our standards</div>
            <h2>Ten checks behind every carrier</h2>
            <p className="lede">Screening standards are applied alongside shipment visibility and ongoing operational monitoring.</p>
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
        <div className="container grid">
          <div className="panel-navy stack">
            <h2>Have a load to move?</h2>
            <p className="lede">Send us the lane, equipment and dates. A person at Good Mile reviews every request.</p>
            <div className="actions">
              <Link className="btn btn-primary" href="/request-a-quote">Request a Quote</Link>
              <a className="text-link" href="tel:+19167430050">(916) 743-0050</a>
            </div>
          </div>
          <div className="panel-outline stack">
            <h2>New to Good Mile? Check us first.</h2>
            <p className="lede">Look us up on the official FMCSA record before you send a load.</p>
            <dl className="data">
              <div>
                <dt>Legal name</dt>
                <dd>Good Mile Inc.</dd>
              </div>
              <div>
                <dt>USDOT</dt>
                <dd>7599195</dd>
              </div>
              <div>
                <dt>MC</dt>
                <dd>MC-69812923</dd>
              </div>
            </dl>
            <div className="actions">
              <a className="btn btn-navy" href="https://safer.fmcsa.dot.gov/" rel="noopener">Verify with FMCSA</a>
              <Link className="text-link" href="/verify">Verify Good Mile</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
