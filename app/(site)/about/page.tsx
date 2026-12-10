import type { Metadata } from "next";
import Link from "next/link";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "About Good Mile Inc. | Brokerage Built on Carrier Experience",
  description: "Good Mile is a freight brokerage built by people with more than 20 years of experience on the carrier side of trucking.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <>
      <section className="page-hero hero-about">
        <div className="container stack">
          <div className="eyebrow">About</div>
          <h1>Brokerage built on carrier experience</h1>
          <p className="lede">Good Mile is a freight brokerage built by people with more than 20 years of experience on the carrier side of trucking.</p>
        </div>
      </section>
      <section className="section">
        <div className="container split">
          <img className="photo photo-tall" src="/img/hero.jpg" alt="Two trucks on an open highway at dusk" width={2000} height={1000} loading="lazy" />
          <div className="stack">
            <div className="eyebrow">Our story</div>
            <h2>We learned this business from the road up</h2>
            <p className="lede">Before Good Mile, our team spent more than two decades on the carrier side: dispatching trucks, working with drivers, meeting appointments and solving problems at the dock.</p>
            <p className="lede">Good Mile brings that operating knowledge to brokerage. We know what a shipper needs to hear and when, and we know what a carrier needs to do the job well.</p>
          </div>
        </div>
      </section>
      <section className="section section-mist">
        <div className="container stack" style={{ gap: "40px" }}>
          <div className="stack-sm narrow">
            <div className="eyebrow">What that means for you</div>
            <h2>What we bring to every load</h2>
          </div>
          <div className="grid cols-5">
            <div className="card">
              <h3>Real trucking background</h3>
              <p>Decisions are made by people who have managed freight from the carrier’s side.</p>
            </div>
            <div className="card">
              <h3>Respect for drivers</h3>
              <p>We understand driver hours, dock time and what makes a load run smoothly.</p>
            </div>
            <div className="card">
              <h3>Appointments that hold</h3>
              <p>We plan around pickup and delivery windows, and tell you early if anything changes.</p>
            </div>
            <div className="card">
              <h3>Reefer and dry van depth</h3>
              <p>Our strongest experience and relationships are in these two modes.</p>
            </div>
            <div className="card">
              <h3>Modern visibility</h3>
              <p>Tracking, milestones and documents are available to your team online.</p>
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
