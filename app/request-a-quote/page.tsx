import type { Metadata } from "next";
import QuoteForm from "@/components/QuoteForm";

export const metadata: Metadata = {
  title: "Request a Freight Quote | Good Mile Inc.",
  description: "Request a freight quote from Good Mile. Send your lane, equipment and dates, and a person will review your request.",
  alternates: { canonical: "/request-a-quote" },
};

export default function RequestAQuotePage() {
  return (
    <>
      <section className="page-hero hero-quote">
        <div className="container stack">
          <div className="eyebrow">Request a quote</div>
          <h1>Tell us about your load</h1>
          <p className="lede">A person at Good Mile reviews every request and replies with a quote. We do not show automated prices.</p>
        </div>
      </section>
      <section className="section section-mist">
        <div className="container">
          <div className="form-card" style={{ maxWidth: "1040px", margin: "0 auto" }}>
            <QuoteForm />
          </div>
        </div>
      </section>
    </>
  );
}
