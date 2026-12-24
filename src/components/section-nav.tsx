/**
 * The sticky in-page links under a page's hero: gold capitals at the navbar
 * links' size, with a gold underline drawn in on hover. Used by the journal
 * pages and the prize page, so they stay alike.
 */
export function SectionNav({
  sections,
}: {
  sections: readonly { id: string; label: string }[];
}) {
  return (
    <nav
      aria-label="Section"
      className="sticky top-[72px] z-30 border-b border-border bg-background/85 backdrop-blur"
    >
      {/* One row at every width: it scrolls sideways on phones, with the
          right edge faded to show there is more. */}
      <div className="container-wide flex items-center gap-x-7 overflow-x-auto text-sm [scrollbar-width:none] max-md:[mask-image:linear-gradient(to_right,#000_calc(100%-2.5rem),transparent)] md:gap-x-6 lg:gap-x-8 [&::-webkit-scrollbar]:hidden">
        {sections.map((s) => (
          <a
            key={s.id}
            href={`#${s.id}`}
            className="eyebrow group relative shrink-0 whitespace-nowrap py-3 text-[13px] md:py-4 transition-opacity hover:opacity-70"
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
