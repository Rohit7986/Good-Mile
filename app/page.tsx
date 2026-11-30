import type { Metadata } from "next";
import Link from "next/link";
import StaticForm from "@/components/StaticForm";

export const metadata: Metadata = {
  title: "Good Mile Inc. | Freight Brokerage, Refrigerated and Dry Van",
  description: "Full-service freight brokerage with specialized experience in refrigerated and dry van transportation, backed by 20+ years of carrier-side experience.",
  alternates: { canonical: "/" },
};

export default function HomePage() {
  return (
    <>
      <section className="hero">
        <div className="container">
          <div className="stack" style={{ maxWidth: "760px" }}>
            <div className="eyebrow">Refrigerated &amp; dry van freight brokerage</div>
            <h1>Freight transportation <span>backed by 20+ years of carrier experience</span></h1>
            <p className="lede">Full-service freight brokerage with specialized experience in refrigerated and dry van transportation, responsive communication, freight visibility, and carefully vetted carrier capacity.</p>
            <div className="actions">
              <Link className="btn btn-primary" href="/request-a-quote">Request a Quote</Link>
              <Link className="btn btn-ghost" href="/track">Track a Shipment</Link>
              <Link className="text-link" href="/verify" style={{ color: "#fff" }}>Verify Good Mile</Link>
            </div>
          </div>
          <div className="hero-facts">
            <div className="hero-fact">
              <strong>20+</strong>
              <span>Years of carrier-side experience</span>
            </div>
            <div className="hero-fact">
              <strong>2</strong>
              <span>Core modes: refrigerated and dry van</span>
            </div>
            <div className="hero-fact">
              <strong>10</strong>
              <span>Carrier checks before freight is tendered</span>
            </div>
          </div>
        </div>
        <span className="photo-note">Photo: refrigerated trailer on an open highway at dusk (assets/img/hero.jpg)</span>
      </section>
      <section aria-label="Why Good Mile">
        <div className="features">
          <div className="feature">
            <span className="ghost" aria-hidden="true">01</span>
            <span className="icon-circle">
              <svg aria-hidden="true" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M8 21 10 3M16 21 14 3M12 6v2M12 11v2M12 16v3" />
              </svg>
            </span>
            <h3>Carrier-side experience</h3>
            <p>More than 20 years on the carrier side of trucking shapes how every load is quoted, covered and communicated.</p>
          </div>
          <div className="feature">
            <span className="ghost" aria-hidden="true">02</span>
            <span className="icon-circle">
              <svg aria-hidden="true" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3zM9 12l2 2 4-4" />
              </svg>
            </span>
            <h3>Freight security</h3>
            <p>Carrier authority, insurance, safety, identity and fraud indicators are reviewed before your freight is tendered.</p>
          </div>
          <div className="feature">
            <span className="ghost" aria-hidden="true">03</span>
            <span className="icon-circle">
              <svg aria-hidden="true" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11zM12 12.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z" />
              </svg>
            </span>
            <h3>Shipment visibility</h3>
            <p>Every load has a tracking number with status, last reported location, ETA and each milestone.</p>
          </div>
        </div>
      </section>
      <section className="band" aria-label="Track and verify">
        <div className="band-blue">
          <span style={{ color: "#fff" }}>
            <svg aria-hidden="true" width="52" height="52" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11zM12 12.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z" />
            </svg>
          </span>
          <h2>Track your shipment</h2>
          <p>Enter your tracking number and destination ZIP.</p>
          <StaticForm className="stack-sm" notice="This form is not connected to a server yet. Nothing was sent. Please call (916) 743-0050 or email dispatch@goodmile.org for now.">
            <div className="field">
              <label htmlFor="trk">Good Mile tracking number</label>
              <input id="trk" name="tracking" type="text" placeholder="e.g. GM-7K4Q-92XD" required />
            </div>
            <div className="field">
              <label htmlFor="zip">Destination ZIP</label>
              <input id="zip" name="zip" type="text" inputMode="numeric" placeholder="ZIP" required />
            </div>
            <div>
              <button className="btn btn-white" type="submit">Track</button>
            </div>
          </StaticForm>
        </div>
        <div className="band-dark">
          <div className="stack" style={{ maxWidth: "640px" }}>
            <div className="eyebrow">New to Good Mile?</div>
            <h2>Check us on the official FMCSA record</h2>
            <dl className="fact-grid">
              <div>
                <dt>Legal name</dt>
                <dd>Good Mile Inc.</dd>
              </div>
              <div>
                <dt>Role</dt>
                <dd>Freight broker</dd>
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
              <a className="btn btn-primary" href="https://safer.fmcsa.dot.gov/" rel="noopener">Verify with FMCSA</a>
              <Link className="text-link" href="/verify" style={{ color: "#fff" }}>Verify Good Mile</Link>
            </div>
          </div>
          <span className="photo-note">Photo: distribution yard at night (assets/img/band.jpg)</span>
        </div>
      </section>
      <section className="section section-mist">
        <div className="container stack" style={{ gap: "56px" }}>
          <div className="section-head center">
            <div className="eyebrow">What we move</div>
            <h2>Refrigerated and dry van, first</h2>
            <p className="lede">Our strongest experience and carrier relationships are in these two truckload modes.</p>
          </div>
          <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(340px,1fr))", gap: "40px" }}>
            <article className="svc">
              <div className="svc-media">
                <div className="placeholder">Photo: reefer trailer backed into a cold-storage dock</div>
                <span className="svc-icon">
                  <svg aria-hidden="true" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17M12 6l-2-2M12 6l2-2M12 18l-2 2M12 18l2 2" />
                  </svg>
                </span>
              </div>
              <div className="svc-body">
                <span className="badge">Core expertise</span>
                <h3>Refrigerated / Temperature-Controlled</h3>
                <p>Food and beverage, produce, frozen and chilled freight. Temperature requirements are recorded on every quote and load.</p>
                <Link className="more" href="/services#refrigerated">Learn more</Link>
              </div>
            </article>
            <article className="svc">
              <div className="svc-media">
                <div className="placeholder">Photo: dry van trailers lined up at a distribution centre</div>
                <span className="svc-icon">
                  <svg aria-hidden="true" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 8l9-5 9 5v8l-9 5-9-5V8zM3 8l9 5 9-5M12 13v8" />
                  </svg>
                </span>
              </div>
              <div className="svc-body">
                <span className="badge">Core expertise</span>
                <h3>Dry Van</h3>
                <p>General truckload, packaged and palletized goods, manufacturing, distribution, retail and warehouse freight.</p>
                <Link className="more" href="/services#dry-van">Learn more</Link>
              </div>
            </article>
          </div>
          <div className="split" style={{ gap: "20px 40px", justifyContent: "center" }}>
            <p style={{ flex: "0 1 auto", fontWeight: "600", color: "var(--navy)" }}>Also sourced around your needs:</p>
            <ul className="pill-list" style={{ flex: "0 1 auto" }}>
              <li>Flatbed / Open Deck</li>
              <li>Power Only</li>
              <li>Expedited</li>
              <li>LTL</li>
              <li>Specialized Freight</li>
            </ul>
          </div>
        </div>
      </section>
      <section className="why">
        <div className="container">
          <div className="stack" style={{ maxWidth: "780px" }}>
            <div className="eyebrow">Why Good Mile</div>
            <h2>Built from the carrier side</h2>
            <p className="lede">Good Mile is a freight brokerage built by people with more than 20 years on the carrier side of trucking. We know what happens between the rate confirmation and the signed POD, because we have lived it.</p>
            <ul className="check-list ">
              <li>Appointments planned around real pickup and delivery windows</li>
              <li>Clear communication with drivers and docks</li>
              <li>Reefer requirements confirmed before pickup</li>
              <li>Straight answers on detention and accessorials</li>
              <li>Proactive updates when something changes on the road</li>
            </ul>
            <div>
              <Link className="btn btn-primary" href="/about">About Good Mile</Link>
            </div>
          </div>
        </div>
        <span className="photo-note">Photo: driver and dock worker at a loading door (assets/img/why.jpg)</span>
      </section>
      <section className="section">
        <div className="container stack" style={{ gap: "64px" }}>
          <div className="section-head center">
            <div className="eyebrow">How it works</div>
            <h2>From quote to signed POD</h2>
            <p className="lede">Four steps, with a person at Good Mile responsible for each one.</p>
          </div>
          <ol className="steps">
            <li className="step">
              <span className="step-icon">
                <svg aria-hidden="true" width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M7 3h7l4 4v14H7V3zM14 3v4h4M10 12h5M10 16h5" />
                </svg>
                <b>1</b>
              </span>
              <h3>Request a quote</h3>
              <p>Send the lane, equipment and dates. A person reviews every request.</p>
            </li>
            <li className="step">
              <span className="step-icon">
                <svg aria-hidden="true" width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3zM9 12l2 2 4-4" />
                </svg>
                <b>2</b>
              </span>
              <h3>Carrier vetted and booked</h3>
              <p>We screen the carrier and confirm the details before your freight is tendered.</p>
            </li>
            <li className="step">
              <span className="step-icon">
                <svg aria-hidden="true" width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11zM12 12.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z" />
                </svg>
                <b>3</b>
              </span>
              <h3>Pickup and tracking</h3>
              <p>Follow status, last reported location and ETA with your tracking number.</p>
            </li>
            <li className="step">
              <span className="step-icon">
                <svg aria-hidden="true" width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 21a9 9 0 100-18 9 9 0 000 18zM8 12l3 3 5-6" />
                </svg>
                <b>4</b>
              </span>
              <h3>Delivery and documents</h3>
              <p>Your POD and invoice are available to your team in the shipper portal.</p>
            </li>
          </ol>
        </div>
      </section>
      <section className="section section-mist">
        <div className="container split split-top">
          <div className="stack">
            <div className="eyebrow">Freight security</div>
            <h2>Every carrier is reviewed before your freight is tendered</h2>
            <p className="lede">Good Mile reviews carrier authority, insurance, safety information, identity, fraud indicators, and compliance before tendering customer freight. Screening standards are applied alongside shipment visibility and ongoing operational monitoring.</p>
            <div>
              <Link className="btn btn-navy" href="/freight-security">View freight security standards</Link>
            </div>
          </div>
          <ul className="check-list ">
            <li>Operating authority verified against federal records</li>
            <li>Insurance coverage confirmed as valid and appropriate</li>
            <li>Safety and compliance information reviewed</li>
            <li>Carrier identity, contacts and domains checked</li>
            <li>Fraud and double-brokering indicators reviewed</li>
            <li>Carriers reviewed again when their information changes</li>
          </ul>
        </div>
      </section>
      <section className="section">
        <div className="container split split-top">
          <div className="section-head">
            <div className="eyebrow">Good to know</div>
            <h2>Frequently asked questions</h2>
            <p className="lede">Something else on your mind? Call <a href="tel:+19167430050">(916) 743-0050</a>.</p>
          </div>
          <div className="faq">
            <details open>
              <summary>Is Good Mile a carrier or a broker?</summary>
              <p>Good Mile is a freight broker. We arrange transportation with vetted motor carriers and do not operate our own trucks.</p>
            </details>
            <details>
              <summary>What freight do you handle?</summary>
              <p>Our core expertise is refrigerated and dry van truckload freight. Flatbed, power only, expedited, LTL and specialized freight are sourced around your needs and available capacity.</p>
            </details>
            <details>
              <summary>How do you vet carriers?</summary>
              <p>We review operating authority, insurance, safety information, carrier identity and fraud indicators before tendering customer freight. No screening process can remove every risk, and we will not tell you otherwise.</p>
            </details>
            <details>
              <summary>How do I track my load?</summary>
              <p>Enter your Good Mile tracking number and destination ZIP on the Track a Load page. You will see the status, the last reported location and when it was updated, the ETA and each milestone.</p>
            </details>
            <details>
              <summary>Where do I get my POD and invoice?</summary>
              <p>Approved shipment documents are available to your team in the shipper portal. They are never shown on the public tracking page.</p>
            </details>
            <details>
              <summary>How can I verify Good Mile?</summary>
              <p>Search our USDOT or MC number on the official FMCSA systems. The Verify Good Mile page has our details and direct links.</p>
            </details>
          </div>
        </div>
      </section>
      <section className="cta-band">
        <div className="container">
          <div className="stack-sm">
            <h2>Have a load to move?</h2>
            <p>Send us the lane, equipment and dates. A person at Good Mile reviews every request.</p>
          </div>
          <div className="actions">
            <Link className="btn btn-white" href="/request-a-quote">Request a Quote</Link>
            <a className="btn btn-ghost" href="tel:+19167430050">(916) 743-0050</a>
          </div>
        </div>
      </section>
    </>
  );
}
