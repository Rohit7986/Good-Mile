import type { Metadata } from "next";
import Link from "next/link";
import StaticForm from "@/components/StaticForm";

export const metadata: Metadata = {
  title: "Contact Good Mile Inc.",
  description: "Contact Good Mile: main phone, dispatch and operations, accounting and general inquiries.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return (
    <>
      <section className="page-hero">
        <div className="container stack">
          <div className="eyebrow">Contact</div>
          <h1>Talk to the right person the first time</h1>
          <p className="lede">Call the main line, or email the department you need.</p>
        </div>
      </section>
      <section className="section">
        <div className="container split split-top">
          <div className="stack">
            <table className="detail-table">
              <tbody>
                <tr>
                  <th scope="row">Main phone</th>
                  <td>
                    <a href="tel:+19167430050">(916) 743-0050</a>
                  </td>
                </tr>
                <tr>
                  <th scope="row">General</th>
                  <td>
                    <a href="mailto:info@goodmile.org">info@goodmile.org</a>
                  </td>
                </tr>
                <tr>
                  <th scope="row">Dispatch / Operations</th>
                  <td>
                    <a href="mailto:dispatch@goodmile.org">dispatch@goodmile.org</a>
                  </td>
                </tr>
                <tr>
                  <th scope="row">Accounting</th>
                  <td>
                    <a href="mailto:accounting@goodmile.org">accounting@goodmile.org</a>
                  </td>
                </tr>
                <tr>
                  <th scope="row">Mailing address</th>
                  <td>[MAILING ADDRESS, TO BE CONFIRMED]</td>
                </tr>
              </tbody>
            </table>
            <p className="notice">Need a price on a load? The <Link href="/request-a-quote">quote form</Link> gets the details to dispatch fastest.</p>
          </div>
          <div className="form-card">
            <StaticForm className="form" notice="This form is not connected to a server yet. Nothing was sent. Please call (916) 743-0050 or email info@goodmile.org for now.">
              <fieldset>
                <legend>Send a message</legend>
                <div className="fields">
                  <div className="field">
                    <label htmlFor="name">Name</label>
                    <input id="name" name="name" type="text" required />
                  </div>
                  <div className="field">
                    <label htmlFor="m-company">Company</label>
                    <input id="m-company" name="m-company" type="text" required />
                  </div>
                  <div className="field">
                    <label htmlFor="m-email">Email</label>
                    <input id="m-email" name="m-email" type="email" required />
                  </div>
                  <div className="field">
                    <label htmlFor="m-phone">Phone <span className="optional">(optional)</span></label>
                    <input id="m-phone" name="m-phone" type="tel" />
                  </div>
                  <div className="field wide">
                    <label htmlFor="department">Department / reason</label>
                    <select id="department" name="department" required>
                      <option value="">Select</option>
                      <option>Shipping a load</option>
                      <option>Dispatch / Operations</option>
                      <option>Accounting</option>
                      <option>Carrier setup</option>
                      <option>General</option>
                    </select>
                  </div>
                  <div className="field wide">
                    <label htmlFor="message">Message</label>
                    <textarea id="message" name="message" required></textarea>
                  </div>
                </div>
              </fieldset>
              <div>
                <button className="btn btn-primary" type="submit">Send message</button>
              </div>
            </StaticForm>
          </div>
        </div>
      </section>
    </>
  );
}
