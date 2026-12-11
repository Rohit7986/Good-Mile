import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Website Terms of Use | Good Mile Inc.",
  description: "Good Mile Inc. website terms of use.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <>
      <section className="page-hero">
        <div className="container stack">
          <div className="eyebrow">Legal</div>
          <h1>Website Terms of Use</h1>
          <p className="lede">Last updated: [DATE]</p>
        </div>
      </section>
      <section className="section">
        <div className="container narrow stack">
          <p className="notice">[TERMS OF USE TEXT TO BE SUPPLIED AND APPROVED BY GOOD MILE BEFORE LAUNCH]</p>
        </div>
      </section>
    </>
  );
}
