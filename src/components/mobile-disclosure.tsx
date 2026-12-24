"use client";

import { useId, useState } from "react";

const BUTTON =
  "md:hidden relative inline-flex min-h-11 items-center text-sm font-semibold text-foreground underline underline-offset-4";

/**
 * Hides its children on phones until asked for; from `md` up they are always
 * shown. The content is in the page either way, so search engines read it.
 */
export function MobileMore({
  label,
  children,
}: {
  /** What the button offers, e.g. "Read more about the journal". */
  label: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <>
      <div id={id} className={open ? undefined : "hidden md:block"}>
        {children}
      </div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
        className={BUTTON}
        style={{ fontFamily: "var(--font-sans)" }}
      >
        {open ? "Show less" : label}
      </button>
    </>
  );
}

/** An abstract cut to four lines on phones, with a button for the rest. */
export function MobileAbstract({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <>
      <p
        id={id}
        className={`mt-3 text-sm leading-relaxed text-foreground/80 ${
          open ? "" : "line-clamp-4 md:line-clamp-none"
        }`}
        style={{ fontFamily: "var(--font-serif)" }}
      >
        {children}
      </p>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
        className={BUTTON}
        style={{ fontFamily: "var(--font-sans)" }}
      >
        {open ? "Show less" : "Read abstract"}
      </button>
    </>
  );
}
