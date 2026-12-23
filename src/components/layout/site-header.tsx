import Link from "next/link";
import { Logo } from "./logo";
import { MobileNav } from "./mobile-nav";
import { AccountButton } from "./account-button";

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
          className="hidden md:flex items-center gap-8"
          style={{ fontFamily: "var(--font-sans)" }}
        >
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-[15px] font-semibold text-foreground/85 transition-colors hover:text-foreground"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div
          className="hidden md:flex items-center gap-3"
          style={{ fontFamily: "var(--font-sans)" }}
        >
          <AccountButton />
        </div>

        <MobileNav items={nav} />
      </div>
    </header>
  );
}
