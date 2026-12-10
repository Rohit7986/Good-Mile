import type { Metadata } from "next";
import Link from "next/link";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Freight Services | Refrigerated, Dry Van and More | Good Mile Inc.",
  description: "Good Mile freight services: refrigerated and dry van truckload as core expertise, plus flatbed, power only, expedited, LTL and specialized freight.",
  alternates: { canonical: "/services" },
};

export default function ServicesPage() {
  return (
    <>
      <section className="page-hero hero-services">
        <div className="container stack">
          <div className="eyebrow">Services</div>
          <h1>Refrigerated and dry van, first</h1>
          <p className="lede">Good Mile is a full-service freight brokerage. Our core expertise is temperature-controlled and dry van truckload freight, with capacity for more when you need it.</p>
        </div>
      </section>
      <section className="section">
        <div className="container stack" style={{ gap: "56px" }}>
          <div className="split" id="refrigerated">
            <img className="photo photo-tall" src="/img/reefer.jpg" alt="Row of refrigerated trailers parked at a facility" width={1200} height={800} loading="lazy" />
            <div className="stack">
              <span className="badge">Core expertise</span>
              <h2>Refrigerated / Temperature-Controlled</h2>
              <p className="lede">Temperature-sensitive freight needs the right equipment, a clear set point and a carrier who understands the load. Temperature requirements are entered on every quote and load record.</p>
              <ul className="check-list ">
                <li>Temperature-sensitive freight</li>
                <li>Food and beverage freight</li>
                <li>Produce</li>
                <li>Frozen and chilled freight</li>
                <li>Appointment-driven loads</li>
              </ul>
              <div>
                <Link className="btn btn-primary" href="/request-a-quote">Quote a refrigerated load</Link>
              </div>
            </div>
          </div>
          <div className="split" id="dry-van">
            <div className="stack">
              <span className="badge">Core expertise</span>
              <h2>Dry Van</h2>
              <p className="lede">Dependable truckload capacity for everyday freight, with communication from pickup to delivery.</p>
              <ul className="check-list ">
                <li>General truckload freight</li>
                <li>Packaged goods</li>
                <li>Manufacturing and distribution freight</li>
                <li>Palletized freight</li>
                <li>Retail and warehouse movements</li>
              </ul>
              <div>
                <Link className="btn btn-primary" href="/request-a-quote">Quote a dry van load</Link>
              </div>
            </div>
            <img className="photo photo-tall" src="/img/dry-van.jpg" alt="Dry van trailers backed into warehouse dock doors" width={1200} height={800} loading="lazy" />
          </div>
        </div>
      </section>
      <section className="section section-mist" id="more">
        <div className="container stack" style={{ gap: "40px" }}>
          <div className="stack-sm narrow">
            <div className="eyebrow">Additional modes</div>
            <h2>Other ways we can move your freight</h2>
            <p className="lede">These modes are sourced based on your needs and available capacity.</p>
          </div>
          <div className="grid cols-5">
            <div className="card">
              <h3>Flatbed / Open Deck</h3>
              <p>Open-deck capacity for freight that loads from the side or top.</p>
            </div>
            <div className="card">
              <h3>Power Only</h3>
              <p>A tractor and driver to move your loaded or pre-loaded trailer.</p>
            </div>
            <div className="card">
              <h3>Expedited</h3>
              <p>Time-critical freight that needs to move sooner than standard transit.</p>
            </div>
            <div className="card">
              <h3>LTL</h3>
              <p>Less-than-truckload shipments that do not need a full trailer.</p>
            </div>
            <div className="card">
              <h3>Specialized Freight</h3>
              <p>Loads with particular equipment or handling needs, reviewed case by case.</p>
            </div>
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
              <a className="btn btn-navy" href={site.fmcsaSnapshot} target="_blank" rel="noopener">Verify with FMCSA</a>
              <Link className="text-link" href="/verify">Verify Good Mile</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
