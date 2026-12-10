import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy | Good Mile Inc.",
  description: "Good Mile Inc. privacy policy.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <>
      <section className="page-hero">
        <div className="container stack">
          <div className="eyebrow">Legal</div>
          <h1>Privacy Policy</h1>
          <p className="lede">Last updated: [DATE]</p>
        </div>
      </section>
      <section className="section">
        <div className="container narrow stack">
          <p className="notice">[PRIVACY POLICY TEXT TO BE SUPPLIED AND APPROVED BY GOOD MILE BEFORE LAUNCH]</p>
          <h2 id="cookies" style={{ fontSize: "28px" }}>Cookies and analytics</h2>
          <p className="notice">[COOKIE AND ANALYTICS NOTICE TO BE SUPPLIED]</p>
          <h2 id="accessibility" style={{ fontSize: "28px" }}>Accessibility</h2>
          <p className="lede">Good Mile wants this website to be usable by everyone. If you have trouble using any part of it, email <a href="mailto:info@goodmile.org">info@goodmile.org</a> or call <a href="tel:+19167430050">(916) 743-0050</a> and we will help.</p>
        </div>
      </section>
    </>
  );
}
