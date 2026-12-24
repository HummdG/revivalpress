"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowRight, Lock, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  KIND_LABEL_PLURAL,
  type SuggestionGroup,
} from "@/lib/search/types";

/**
 * The site's search box. In the header from `md` up, at the top of the menu
 * on phones. Suggestions appear as the reader types; Enter, or "See all
 * results", opens /search with its filters.
 *
 * It is a plain GET form to /search underneath, so it works before the
 * JavaScript has loaded, and it never needs the session: results show what
 * exists and where, to everyone.
 */
export function SiteSearch({
  variant,
  onNavigate,
}: {
  variant: "header" | "menu";
  /** Called when the search leaves the page: closes the phone menu. */
  onNavigate?: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const listId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [q, setQ] = useState("");
  // The answer for one term. While it is for an older term, a request is on
  // its way: nothing is said about "no matches" yet.
  const [answer, setAnswer] = useState<{
    term: string;
    groups: SuggestionGroup[];
    total: number;
  }>({ term: "", groups: [], total: 0 });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  // Between md and lg the header has no room for a field: an icon opens one.
  const [expanded, setExpanded] = useState(false);

  // Leaving the page by any route closes everything.
  const [shownPath, setShownPath] = useState(pathname);
  if (pathname !== shownPath) {
    setShownPath(pathname);
    setOpen(false);
    setExpanded(false);
    setActive(-1);
  }

  const term = q.trim();
  const searchable = term.length >= 2;
  const loading = searchable && answer.term !== term;
  const groups = searchable ? answer.groups : [];
  // One list for the arrow keys, in the order the groups show it.
  const results = groups.flatMap((g) => g.items);
  const total = searchable ? answer.total : 0;
  const seeAllHref = `/search?q=${encodeURIComponent(term)}`;
  // The suggestions plus the closing "See all results" row.
  const options = searchable ? [...results.map((r) => r.href), seeAllHref] : [];

  useEffect(() => {
    if (term.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(term)}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(String(res.status));
        const body = (await res.json()) as { groups: SuggestionGroup[]; total: number };
        setAnswer({ term, groups: body.groups, total: body.total });
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setAnswer({ term, groups: [], total: 0 });
      }
      setActive(-1);
    }, 150);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term]);

  // A click anywhere else closes the suggestions.
  useEffect(() => {
    if (!open && !expanded) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current?.contains(e.target as Node)) return;
      setOpen(false);
      if (!term) setExpanded(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open, expanded, term]);

  const leave = (href: string) => {
    setOpen(false);
    setExpanded(false);
    setQ("");
    inputRef.current?.blur();
    onNavigate?.();
    router.push(href);
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!term) return;
    leave(seeAllHref);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" && options.length) {
      e.preventDefault();
      setOpen(true);
      setActive((i) => (i + 1) % options.length);
    } else if (e.key === "ArrowUp" && options.length) {
      e.preventDefault();
      setOpen(true);
      setActive((i) => (i <= 0 ? options.length - 1 : i - 1));
    } else if (e.key === "Enter" && open && active >= 0 && options[active]) {
      e.preventDefault();
      leave(options[active]);
    } else if (e.key === "Escape") {
      // First Escape closes the list, the next one the field. Stopped here
      // so the phone menu, which also listens for Escape, stays open.
      if (open && options.length) {
        e.stopPropagation();
        setOpen(false);
        setActive(-1);
      } else if (variant === "header" && expanded) {
        setExpanded(false);
      }
    }
  };

  const showList = open && searchable;
  const optionId = (i: number) => `${listId}-opt-${i}`;

  const list = showList && (
    <div
      className={cn(
        "rounded-xl border border-border bg-surface text-left",
        variant === "header"
          ? "absolute right-0 top-full z-50 mt-2 max-h-[calc(100dvh-6rem)] w-[min(30rem,calc(100vw-2rem))] overflow-y-auto shadow-[0_12px_32px_-12px_rgba(26,24,20,0.25)]"
          : "mt-3",
      )}
    >
      <ul id={listId} role="listbox" aria-label="Search suggestions" className="pb-1">
        {groups.map((g) => (
          <li key={g.kind} role="presentation">
            <div
              className="flex items-baseline justify-between gap-3 px-4 pb-1 pt-3"
              aria-hidden
            >
              <span className="eyebrow text-[11px]" style={{ color: "var(--accent)" }}>
                {KIND_LABEL_PLURAL[g.kind]}
              </span>
              {g.total > g.items.length && (
                <span className="text-xs text-muted">{g.total} in all</span>
              )}
            </div>
            <ul role="group" aria-label={KIND_LABEL_PLURAL[g.kind]}>
              {g.items.map((r) => {
                const i = results.indexOf(r);
                return (
                  <li key={r.href} id={optionId(i)} role="option" aria-selected={active === i}>
                    <Link
                      href={r.href}
                      onClick={(e) => {
                        e.preventDefault();
                        leave(r.href);
                      }}
                      onMouseEnter={() => setActive(i)}
                      className={cn(
                        "flex items-start gap-3 px-4 py-2.5 transition-colors",
                        active === i && "bg-surface-muted",
                      )}
                    >
                      <span className="min-w-0 flex-1">
                        <span
                          className={cn(
                            "block text-[15px] leading-snug text-foreground",
                            variant === "menu" ? "line-clamp-2" : "truncate",
                          )}
                          style={{ fontFamily: "var(--font-display)" }}
                        >
                          {r.title}
                        </span>
                        {r.where && (
                          <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                            {r.where}
                          </span>
                        )}
                      </span>
                      {r.locked && (
                        <Lock
                          className="mt-1 h-3.5 w-3.5 shrink-0 text-muted"
                          aria-label="Subscribers"
                        />
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
        {!loading && results.length === 0 && (
          <li className="px-4 py-3 text-sm text-muted-foreground" aria-live="polite">
            No matches for “{term}”.
          </li>
        )}
        <li
          id={optionId(results.length)}
          role="option"
          aria-selected={active === results.length}
          className="mt-1 border-t border-border"
        >
          <Link
            href={seeAllHref}
            onClick={(e) => {
              e.preventDefault();
              leave(seeAllHref);
            }}
            onMouseEnter={() => setActive(results.length)}
            className={cn(
              "flex items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-foreground transition-colors",
              active === results.length && "bg-surface-muted",
            )}
          >
            <span className="truncate">
              {total > results.length
                ? `See all ${total} results for “${term}”`
                : `Search with filters for “${term}”`}
            </span>
            <ArrowRight className="h-4 w-4 shrink-0" />
          </Link>
        </li>
      </ul>
    </div>
  );

  const field = (
    <form
      action="/search"
      method="get"
      role="search"
      onSubmit={onSubmit}
      className="relative"
    >
      <Search
        aria-hidden
        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
      />
      <input
        ref={inputRef}
        type="search"
        name="q"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder={
          variant === "header" ? "Search journals, books…" : "Search journals, articles, books…"
        }
        aria-label="Search the site"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={!!showList}
        aria-controls={listId}
        aria-activedescendant={showList && active >= 0 ? optionId(active) : undefined}
        autoComplete="off"
        enterKeyHint="search"
        maxLength={200}
        className={cn(
          "w-full rounded-full border border-border bg-surface pl-10 pr-4 text-foreground outline-none transition-[border-color,box-shadow] placeholder:text-muted focus:border-border-strong focus:ring-2 focus:ring-ring/25 [&::-webkit-search-cancel-button]:hidden",
          variant === "header" ? "h-10 text-[14px]" : "h-12 text-[16px]",
        )}
      />
    </form>
  );

  if (variant === "menu") {
    return (
      <div ref={wrapRef} className="pb-2" style={{ fontFamily: "var(--font-sans)" }}>
        {field}
        {list}
      </div>
    );
  }

  return (
    <div ref={wrapRef} className="relative flex items-center">
      <button
        type="button"
        aria-label={expanded ? "Close search" : "Search"}
        aria-expanded={expanded}
        onClick={() => {
          setExpanded((v) => !v);
          if (!expanded) requestAnimationFrame(() => inputRef.current?.focus());
        }}
        className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border text-foreground transition-colors hover:bg-surface-muted lg:hidden"
      >
        {expanded ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
      </button>
      <div
        className={cn(
          // lg+: always there, widening while in use.
          "lg:static lg:block lg:w-[220px] lg:translate-y-0 lg:transition-[width] lg:focus-within:w-[300px]",
          // md–lg: laid over the nav links, to the left of the icon.
          expanded
            ? "absolute right-12 top-1/2 z-10 block w-[300px] -translate-y-1/2"
            : "hidden",
        )}
      >
        {field}
      </div>
      {list}
    </div>
  );
}
