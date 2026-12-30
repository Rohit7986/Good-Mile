import Footer from "@/components/Footer";
import Header from "@/components/Header";
import Analytics from "@/components/Analytics";
import { site } from "@/lib/site";

// Spec 12: Organization structured data. Only confirmed public facts: no address, no authority status.
const ORG = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: site.name,
  url: site.url,
  logo: `${site.url}/img/good-mile-logo.png`,
  telephone: "+1-916-743-0050",
  email: site.email.general,
  description: "Freight brokerage arranging refrigerated and dry van truckload transportation across the United States.",
  contactPoint: [
    { "@type": "ContactPoint", contactType: "customer service", telephone: "+1-916-743-0050", email: site.email.general, areaServed: "US", availableLanguage: "English" },
    { "@type": "ContactPoint", contactType: "dispatch", email: site.email.dispatch, areaServed: "US" },
    { "@type": "ContactPoint", contactType: "billing support", email: site.email.accounting, areaServed: "US" },
  ],
};

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to main content
      </a>
      <Header />
      <main id="main">{children}</main>
      <Footer />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ORG).replace(/</g, "\\u003c") }} />
      <Analytics />
    </>
  );
}
