import Link from "next/link";
import { Search } from "lucide-react";

/**
 * The way into search: "Search publications" beside a magnifying glass in
 * the header (the glass alone below lg), a search-shaped
 * link at the top of the phone menu. Both open /search, where the query
 * box and every filter are.
 */
export function SiteSearch({ variant }: { variant: "header" | "menu" }) {
  if (variant === "menu") {
    return (
      <Link
        href="/search"
        className="mb-2 flex h-12 items-center gap-3 rounded-full border border-border bg-surface px-4 text-[16px] text-muted transition-colors hover:border-border-strong"
        style={{ fontFamily: "var(--font-sans)" }}
      >
        <Search aria-hidden className="h-4 w-4" />
        Search journals, articles, books…
      </Link>
    );
  }
  return (
    <Link
      href="/search"
      className="inline-flex h-10 items-center gap-2 rounded-full border border-border px-3 text-[14px] font-medium text-foreground transition-colors hover:bg-surface-muted lg:px-4"
      style={{ fontFamily: "var(--font-sans)" }}
    >
      <Search aria-hidden className="h-4 w-4 shrink-0" />
      {/* Below lg the header has room for the icon only. */}
      <span className="sr-only lg:not-sr-only">Search publications</span>
    </Link>
  );
}
