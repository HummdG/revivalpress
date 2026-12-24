import Link from "next/link";
import { Logo } from "./logo";
import { MobileNav } from "./mobile-nav";
import { AccountButton } from "./account-button";
import { SiteSearch } from "./site-search";

const nav = [
  { href: "/journals", label: "Journals" },
  { href: "/books", label: "Books" },
  { href: "/prize", label: "Annual Prize" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/65">
      <div className="container-wide flex h-[72px] items-center justify-between">
        <Link
          href="/"
          className="flex items-center"
          aria-label="Revival Press home"
        >
          <Logo />
        </Link>

        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-5 lg:gap-8"
          style={{ fontFamily: "var(--font-sans)" }}
        >
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              // Same capitals, font and gold as the small accent labels
              // (eyebrow + --accent), a touch larger so they read as links.
              className="eyebrow text-[13px] transition-opacity hover:opacity-70"
              style={{ color: "var(--accent)" }}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div
          className="hidden md:flex items-center gap-3"
          style={{ fontFamily: "var(--font-sans)" }}
        >
          <SiteSearch variant="header" />
          <AccountButton />
        </div>

        <MobileNav items={nav} />
      </div>
    </header>
  );
}
