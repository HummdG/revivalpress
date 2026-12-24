"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";

type Section = { id: string; label: string };

/** Up to this many links fit on one row of the narrowest phone. */
const FITS_ON_A_PHONE = 2;

/**
 * The sticky in-page links under a page's hero: gold capitals at the navbar
 * links' size, with a gold underline drawn in on hover. Used by the journal
 * pages and the prize page, so they stay alike.
 *
 * On phones a longer list folds into one "On this page" button that opens
 * every link at once, so nothing has to be scrolled sideways.
 */
export function SectionNav({ sections }: { sections: readonly Section[] }) {
  const [open, setOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const folds = sections.length > FITS_ON_A_PHONE;

  useEffect(() => {
    if (!open) return;
    // At the top of the page the bar can sit low on the screen: bring the
    // whole list into view.
    listRef.current?.scrollIntoView({ block: "nearest" });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    const onPointerDown = (e: PointerEvent) => {
      if (!navRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  return (
    <nav
      ref={navRef}
      aria-label="Section"
      className="sticky top-[72px] z-30 border-b border-border bg-background/85 backdrop-blur"
    >
      {folds && (
        <div className="md:hidden">
          <button
            ref={buttonRef}
            type="button"
            aria-expanded={open}
            aria-controls="section-menu"
            onClick={() => setOpen((v) => !v)}
            className="eyebrow container-wide flex h-12 w-full items-center justify-between text-[13px]"
            style={{ color: "var(--accent)" }}
          >
            On this page
            <ChevronDown
              aria-hidden
              className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`}
            />
          </button>
          {/* Laid over the page, so closing it does not shift the section
              being jumped to. */}
          <ul
            ref={listRef}
            id="section-menu"
            hidden={!open}
            className="absolute inset-x-0 top-full max-h-[calc(100dvh-121px)] overflow-y-auto border-y border-border bg-background px-6 py-2 shadow-[0_18px_30px_-20px_rgba(26,24,20,0.45)]"
          >
            {sections.map((s) => (
              <li key={s.id} className="border-b border-border last:border-0">
                <a
                  href={`#${s.id}`}
                  onClick={() => setOpen(false)}
                  className="eyebrow flex h-12 items-center text-[13px]"
                  style={{ color: "var(--accent)" }}
                >
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div
        className={`container-wide items-center gap-x-7 text-sm md:gap-x-6 lg:gap-x-8 ${folds ? "hidden md:flex" : "flex"}`}
      >
        {sections.map((s) => (
          <a
            key={s.id}
            href={`#${s.id}`}
            className="eyebrow group relative shrink-0 whitespace-nowrap py-3.5 text-[13px] md:py-4 transition-opacity hover:opacity-70"
            style={{ color: "var(--accent)" }}
          >
            {s.label}
            <span
              aria-hidden
              className="absolute bottom-2 left-0 md:bottom-2.5 h-px w-0 bg-[var(--accent)] transition-all duration-300 group-hover:w-full"
            />
          </a>
        ))}
      </div>
    </nav>
  );
}
