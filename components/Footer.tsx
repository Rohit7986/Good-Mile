import Image from "next/image";
import Link from "next/link";
import { site } from "@/lib/site";

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="cols">
          <div className="about">
            <Link href="/" aria-label="Good Mile home" style={{ alignSelf: "flex-start", lineHeight: 0 }}>
              <Image
                src="/img/good-mile-logo-reversed.png"
                alt="Good Mile Freight Brokerage"
                width={1400}
                height={319}
              />
            </Link>
            <a href={site.phoneHref}>
              <strong>{site.phone}</strong>
            </a>
            <a href={`mailto:${site.email.general}`}>{site.email.general}</a>
            <div>
              USDOT {site.usdot} · {site.mc}
            </div>
          </div>
          <nav aria-label="Shippers">
            <h2>Shippers</h2>
            <Link href="/request-a-quote">Request a Quote</Link>
            <Link href="/track">Track a Load</Link>
            <Link href="/portal/login">Shipper Login</Link>
            <Link href="/shippers#freight-security">Freight Security</Link>
            <Link href="/verify">Verify Good Mile</Link>
          </nav>
          <nav aria-label="Carriers">
            <h2>Carriers</h2>
            <Link href="/carriers#become-a-carrier">Become a Carrier</Link>
            <Link href="/carriers#setup">Carrier Setup</Link>
            <Link href="/carriers#support">Load Support</Link>
            <Link href="/carriers#accounting">Accounting</Link>
          </nav>
          <div>
            <h2>Departments</h2>
            <a href={`mailto:${site.email.dispatch}`}>Dispatch: {site.email.dispatch}</a>
            <a href={`mailto:${site.email.accounting}`}>Accounting: {site.email.accounting}</a>
            <a href={`mailto:${site.email.general}`}>General: {site.email.general}</a>
          </div>
        </div>
        <div className="legal">
          <div>
            © {site.copyrightYear} {site.name} Good Mile is a freight broker and does not operate its own
            trucks.
          </div>
          <nav aria-label="Legal">
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
            <Link href="/privacy#accessibility">Accessibility</Link>
          </nav>
        </div>
        <div className="credit">
          Powered by{" "}
          <a href="https://itsinc.ca/" target="_blank" rel="noopener">
            Impeccable Technology Solutions Inc
          </a>
        </div>
      </div>
    </footer>
  );
}
