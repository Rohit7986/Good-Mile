import type { Metadata } from "next";
import Link from "next/link";
import StaticForm from "@/components/StaticForm";

export const metadata: Metadata = {
  title: "Shipper Login | Good Mile Inc.",
  description: "Sign in to the Good Mile shipper portal.",
  alternates: { canonical: "/login" },
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return (
    <>
      <section className="section section-mist">
        <div className="container">
          <div className="form-card" style={{ maxWidth: "480px", margin: "0 auto" }}>
            <StaticForm className="form" notice="The shipper portal is not live yet. For shipment updates, call (916) 743-0050 or email dispatch@goodmile.org.">
              <fieldset>
                <legend>Shipper portal sign in</legend>
                <p style={{ color: "var(--muted)" }}>View your active loads, shipment history and documents.</p>
                <div className="field">
                  <label htmlFor="login-email">Email</label>
                  <input id="login-email" name="login-email" type="email" required autoComplete="username" />
                </div>
                <div className="field">
                  <label htmlFor="login-password">Password</label>
                  <input id="login-password" name="login-password" type="password" required autoComplete="current-password" />
                </div>
              </fieldset>
              <div className="actions">
                <button className="btn btn-primary" type="submit">Sign in</button>
                <Link className="text-link" href="/contact">Need access?</Link>
              </div>
            </StaticForm>
          </div>
        </div>
      </section>
    </>
  );
}
