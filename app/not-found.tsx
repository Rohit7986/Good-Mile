import Link from "next/link";

export default function NotFound() {
  return (
    <section className="page-hero">
      <div className="container stack">
        <div className="eyebrow">Page not found</div>
        <h1>We could not find that page</h1>
        <p className="lede">The link may be out of date. Try the home page, or call us if you need a hand.</p>
        <div className="actions">
          <Link className="btn btn-primary" href="/">
            Go to the home page
          </Link>
          <Link className="btn btn-white" href="/contact">
            Contact Good Mile
          </Link>
        </div>
      </div>
    </section>
  );
}
