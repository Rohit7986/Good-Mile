"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { primaryNav } from "@/lib/site";

export default function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <header className={open ? "site-header is-open" : "site-header"}>
      <div className="container">
        <Link className="brand" href="/" onClick={close}>
          <Image
            src="/img/good-mile-logo.png"
            alt="Good Mile Freight Brokerage, home"
            width={1400}
            height={319}
            priority
          />
        </Link>
        <button
          className="nav-toggle"
          type="button"
          aria-label="Menu"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <span />
        </button>
        <nav className="site-nav" aria-label="Primary">
          {primaryNav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={pathname === item.href ? "page" : undefined}
              onClick={close}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="header-actions">
          <Link className="btn btn-outline btn-sm" href="/portal/login" onClick={close}>
            Shipper Login
          </Link>
          <Link className="btn btn-primary btn-sm" href="/request-a-quote" onClick={close}>
            Request a Quote
          </Link>
        </div>
      </div>
    </header>
  );
}
