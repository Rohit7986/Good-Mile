import type { Metadata } from "next";
import PublicForm from "@/components/PublicForm";
import { EVENTS } from "@/lib/analytics";
import { submitCarrierAction } from "@/app/(site)/form-actions";

export const metadata: Metadata = {
  title: "For Carriers | Haul With Good Mile Inc.",
  description: "Carriers: start the setup process with Good Mile, reach dispatch for load support, and contact accounting.",
  alternates: { canonical: "/carriers" },
};

export default function CarriersPage() {
  return (
    <>
      <section className="page-hero hero-carriers">
        <div className="container stack">
          <div className="eyebrow">For carriers</div>
          <h1>Haul with people who have been in your seat</h1>
          <p className="lede">Good Mile was built by a team with more than 20 years on the carrier side of trucking. We know what a clear rate confirmation and a straight answer are worth.</p>
        </div>
      </section>
      <section className="section">
        <div className="container split split-top">
          <div className="stack" id="become-a-carrier">
            <div className="eyebrow">Become a carrier</div>
            <h2>Start your setup</h2>
            <p className="lede">Send the details below to begin screening. Our team reviews every inquiry and replies with secure onboarding instructions.</p>
            <p className="notice" id="setup"><strong>Do not send bank details or tax ID numbers through this form.</strong> Those are collected later through a secure onboarding process.</p>
            <div className="stack-sm" id="support">
              <h3>Load support</h3>
              <p style={{ color: "var(--muted)" }}>On a Good Mile load and need help? Call <a href="tel:+19167430050">(916) 743-0050</a> or email <a href="mailto:dispatch@goodmile.org">dispatch@goodmile.org</a>.</p>
            </div>
            <div className="stack-sm" id="accounting">
              <h3>Accounting</h3>
              <p style={{ color: "var(--muted)" }}>Payment questions: <a href="mailto:accounting@goodmile.org">accounting@goodmile.org</a>. Requests to change banking or payment details are never accepted by web form or email alone. They are confirmed through a separate verification step.</p>
            </div>
          </div>
          <div className="form-card">
            <PublicForm trackEvent={EVENTS.carrierSubmit} action={submitCarrierAction} recaptchaAction="carrier" success="Thank you. Your inquiry was received. Our team will review it and contact you with next steps.">
              <fieldset>
                <legend>Carrier inquiry</legend>
                <div className="fields">
                  <div className="field wide">
                    <label htmlFor="legal-name">Legal company name</label>
                    <input id="legal-name" name="legal-name" type="text" required />
                  </div>
                  <div className="field">
                    <label htmlFor="dba">DBA <span className="optional">(optional)</span></label>
                    <input id="dba" name="dba" type="text" />
                  </div>
                  <div className="field">
                    <label htmlFor="mc">MC number</label>
                    <input id="mc" name="mc" type="text" required />
                  </div>
                  <div className="field">
                    <label htmlFor="usdot">USDOT number</label>
                    <input id="usdot" name="usdot" type="text" required />
                  </div>
                  <div className="field">
                    <label htmlFor="c-contact">Contact name</label>
                    <input id="c-contact" name="c-contact" type="text" required />
                  </div>
                  <div className="field">
                    <label htmlFor="c-email">Email</label>
                    <input id="c-email" name="c-email" type="email" required />
                  </div>
                  <div className="field">
                    <label htmlFor="c-phone">Phone</label>
                    <input id="c-phone" name="c-phone" type="tel" required />
                  </div>
                  <div className="field wide">
                    <label htmlFor="c-equipment">Equipment types</label>
                    <input id="c-equipment" name="c-equipment" type="text" required />
                    <span className="hint">For example: 53 ft reefer, dry van, flatbed.</span>
                  </div>
                  <div className="field wide">
                    <label htmlFor="areas">Primary service areas</label>
                    <input id="areas" name="areas" type="text" required />
                  </div>
                  <div className="field wide">
                    <label htmlFor="c-notes">Notes <span className="optional">(optional)</span></label>
                    <textarea id="c-notes" name="c-notes"></textarea>
                  </div>
                </div>
              </fieldset>
              <div>
                <button className="btn btn-primary" type="submit">Send carrier inquiry</button>
              </div>
            </PublicForm>
          </div>
        </div>
      </section>
    </>
  );
}
