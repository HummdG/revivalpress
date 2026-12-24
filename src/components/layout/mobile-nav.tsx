"use client";

import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Menu, X } from "lucide-react";
import { AccountMenuItem } from "./account-button";
import { SiteSearch } from "./site-search";

type Item = { href: string; label: string };

export function MobileNav({ items }: { items: Item[] }) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;

    // The page behind the menu can be neither scrolled, tabbed to nor read
    // out. The header stays live: it holds the close button.
    const behind = document.querySelectorAll<HTMLElement>(
      "body > main, body > footer",
    );
    behind.forEach((el) => (el.inert = true));
    document.body.style.overflow = "hidden";
    // Focus the menu itself, not its first link: browsers would draw the
    // focus ring around that link even when the menu was opened by touch.
    menuRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    // Any link closes it, including the logo in the header.
    const onClick = (e: MouseEvent) => {
      if ((e.target as Element).closest("a")) setOpen(false);
    };
    // The menu is hidden from `md` up, so do not leave the page locked.
    const desktop = window.matchMedia("(min-width: 768px)");
    const onWiden = () => {
      if (desktop.matches) setOpen(false);
    };

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("click", onClick);
    desktop.addEventListener("change", onWiden);
    return () => {
      behind.forEach((el) => (el.inert = false));
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("click", onClick);
      desktop.removeEventListener("change", onWiden);
    };
  }, [open]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        aria-controls="mobile-menu"
        className="md:hidden inline-flex h-11 w-11 items-center justify-center rounded-md border border-border"
        onClick={() => setOpen((v) => !v)}
      >
        {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>

      {/* Rendered into <body>, not here: the header's backdrop-filter makes
          it the containing block for fixed children, which would squash a
          full-screen menu into the header. */}
      {open &&
        createPortal(
          <nav
            ref={menuRef}
            id="mobile-menu"
            aria-label="Menu"
            tabIndex={-1}
            className="md:hidden fixed inset-x-0 bottom-0 top-[72px] z-[35] overflow-y-auto overscroll-contain bg-background outline-none"
          >
            <div className="container-wide flex flex-col py-4">
              {items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  // The desktop navbar's gold capitals, sized for a finger.
                  className="eyebrow border-b border-border py-5 text-[15px] transition-opacity hover:opacity-70"
                  style={{ color: "var(--accent)" }}
                >
                  {item.label}
                </Link>
              ))}
              {/* Where it sits on the desktop: after the links, beside
                  (here above) the account button. */}
              <SiteSearch variant="menu" />
              <AccountMenuItem
                onNavigate={() => setOpen(false)}
                className="mt-3 inline-flex h-12 items-center justify-center rounded-full bg-foreground px-6 text-[15px] font-semibold text-background transition-opacity hover:opacity-90"
                style={{ fontFamily: "var(--font-sans)" }}
              />
            </div>
          </nav>,
          document.body,
        )}
    </>
  );
}
