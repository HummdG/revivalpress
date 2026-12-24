import Link from "next/link";
import { Search } from "lucide-react";

/**
 * The way into search: "Search publications" beside a magnifying glass in
 * the header (the glass alone below lg), and the same button in the phone
 * menu, under the links and above the account button. Both open /search, where the query
 * box and every filter are.
 */
export function SiteSearch({ variant }: { variant: "header" | "menu" }) {
  if (variant === "menu") {
    // The header button, at the size of the menu's account button.
    return (
      <Link
        href="/search"
        className="mt-6 inline-flex h-12 items-center justify-center gap-2 rounded-full border border-border-strong px-6 text-[15px] font-semibold text-foreground transition-colors hover:bg-surface-muted"
        style={{ fontFamily: "var(--font-sans)" }}
      >
        <Search aria-hidden className="h-4 w-4 shrink-0" />
        Search publications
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
