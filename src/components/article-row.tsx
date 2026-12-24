import Link from "next/link";
import { Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AccessLevel, ArticleType } from "@/lib/db/schema";

/**
 * One article in a list: an issue's table of contents, or search results.
 *
 * The title's link is stretched over the whole row, so a button inside the
 * row (the abstract's "Read more") can sit above it: a button cannot nest
 * inside an anchor.
 */
export function ArticleRow({
  href,
  title,
  authors,
  number,
  context,
  children,
  type,
  accessLevel,
  showOpenAccess = false,
  label,
}: {
  href: string;
  title: React.ReactNode;
  authors?: React.ReactNode;
  /** The position in an issue's contents, "01". */
  number?: string;
  /** A line above the title saying where the article lives. */
  context?: React.ReactNode;
  /** Abstract or snippet, under the authors. */
  children?: React.ReactNode;
  type?: ArticleType;
  accessLevel?: AccessLevel;
  /** Mark open articles too, not just the locked ones. */
  showOpenAccess?: boolean;
  /** A pill naming what the row is, for lists that mix kinds. */
  label?: string;
}) {
  const numbered = number !== undefined;
  return (
    <div className="relative grid grid-cols-12 gap-x-6 gap-y-1 py-6 -mx-4 px-4 rounded-lg transition-colors hover:bg-surface-muted md:gap-6">
      {numbered && (
        <span
          className="col-span-1 text-sm text-muted-foreground tabular-nums pt-1"
          style={{ fontFamily: "var(--font-sans)" }}
        >
          {number}
        </span>
      )}
      <div className={numbered ? "col-span-11 md:col-span-8" : "col-span-12 md:col-span-9"}>
        {context && (
          <div
            className="mb-1.5 text-xs text-muted-foreground"
            style={{ fontFamily: "var(--font-sans)" }}
          >
            {context}
          </div>
        )}
        <p
          className="text-lg md:text-xl leading-snug"
          style={{ fontFamily: "var(--font-display)" }}
        >
          <Link href={href} className="after:absolute after:inset-0 after:rounded-lg">
            {title}
          </Link>
        </p>
        {authors && (
          <p
            className="mt-1 text-sm text-muted-foreground"
            style={{ fontFamily: "var(--font-sans)" }}
          >
            {authors}
          </p>
        )}
        {children}
      </div>
      <div
        className={cn(
          "flex flex-wrap items-start gap-3 md:justify-end text-xs",
          numbered
            ? "col-span-11 col-start-2 md:col-span-3 md:col-start-auto"
            : "col-span-12 mt-2 md:col-span-3 md:mt-0",
        )}
        style={{ fontFamily: "var(--font-sans)" }}
      >
        {label && (
          <span className="rounded-full border border-accent/30 px-2 py-0.5 font-semibold text-accent">
            {label}
          </span>
        )}
        {type && type !== "article" && (
          <span className="rounded-full border border-border px-2 py-0.5 text-muted-foreground">
            {type === "book-review" ? "Book review" : "Editorial"}
          </span>
        )}
        {accessLevel === "subscriber" && (
          <span className="inline-flex items-center gap-1 text-muted-foreground">
            <Lock className="h-3 w-3" />
            Subscribers
          </span>
        )}
        {showOpenAccess && accessLevel === "open" && (
          <span className="inline-flex items-center gap-1 text-primary">Open access</span>
        )}
      </div>
    </div>
  );
}
