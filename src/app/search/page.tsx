import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Search, SlidersHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import { ArticleRow } from "@/components/article-row";
import { getSearchCorpus } from "@/lib/search/corpus";
import {
  PAGE_SIZE,
  parseSearchParams,
  searchHref,
  type SearchState,
} from "@/lib/search/params";
import {
  hasFilters,
  highlight,
  highlightTerms,
  isEmptyQuery,
  search,
  snippet,
  type SearchSort,
} from "@/lib/search/query";
import { KIND_LABEL, KIND_LABEL_PLURAL, SEARCH_KINDS } from "@/lib/search/types";
import { Highlighted } from "./highlighted";
import { Hidden, SearchFilters } from "./filters";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { q } = parseSearchParams(await searchParams);
  return {
    title: q ? `Search: ${q}` : "Search",
    description: "Search Revival Press journals, articles, issues and books.",
    // Endless parameter combinations of pages that already exist elsewhere.
    robots: { index: false, follow: true },
  };
}

const SORTS: [SearchSort, string][] = [
  ["relevance", "Best match"],
  ["newest", "Newest"],
  ["oldest", "Oldest"],
];

export default async function SearchPage({ searchParams }: Props) {
  const corpus = await getSearchCorpus();
  const state = parseSearchParams(await searchParams);
  // Only journals that are on the site; anything else in the address is dropped.
  if (state.journal && !corpus.journals.some((j) => j.code === state.journal)) {
    state.journal = undefined;
  }

  const outcome = search(corpus, state.q, state, state.sort);
  const browsing = isEmptyQuery(outcome.query);
  const idle = browsing && !hasFilters(state);
  const terms = highlightTerms(outcome.query);

  const pages = Math.max(1, Math.ceil(outcome.total / PAGE_SIZE));
  const page = Math.min(state.page, pages);
  const shown = outcome.results.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const activeFilters =
    state.kinds.length +
    (state.journal ? 1 : 0) +
    (state.from !== undefined || state.to !== undefined ? 1 : 0) +
    (state.articleType ? 1 : 0) +
    (state.access ? 1 : 0);

  const filters = (
    <SearchFilters state={state} facets={outcome.facets} journals={corpus.journals} />
  );

  return (
    <>
      {/* ---------- Hero ---------- */}
      <section className="relative border-b border-border">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-px"
          style={{
            background:
              "linear-gradient(to right, transparent, var(--accent) 20%, var(--accent) 80%, transparent)",
            opacity: 0.5,
          }}
        />
        <div className="container-wide pt-10 pb-10 md:pt-20 md:pb-14">
          <p className="eyebrow" style={{ color: "var(--accent)" }}>
            Search
          </p>
          <h1
            className="heading-display mt-4 text-4xl md:text-5xl max-w-4xl"
            style={{ fontFamily: "var(--font-display)" }}
          >
            {state.q ? <>Results for “{state.q}”</> : "Search Revival Press"}
          </h1>

          <form
            action="/search"
            method="get"
            role="search"
            className="mt-8 flex max-w-3xl gap-3"
            style={{ fontFamily: "var(--font-sans)" }}
          >
            <Hidden state={state} omit={["q"]} />
            <div className="relative flex-1">
              <Search
                aria-hidden
                className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted"
              />
              <input
                type="search"
                name="q"
                defaultValue={state.q}
                // Reached from the header's search icon: ready to type.
                autoFocus={!state.q}
                maxLength={200}
                placeholder="Title, author, keyword, DOI…"
                aria-label="Search the site"
                enterKeyHint="search"
                className="h-14 w-full rounded-full border border-border-strong bg-surface pl-12 pr-5 text-[17px] text-foreground outline-none placeholder:text-muted focus:ring-2 focus:ring-ring/25"
              />
            </div>
            <button
              type="submit"
              className="h-14 rounded-full bg-foreground px-7 text-[15px] font-semibold text-background transition-opacity hover:opacity-90"
            >
              Search
            </button>
          </form>
          <p
            className="mt-4 text-sm text-muted-foreground"
            style={{ fontFamily: "var(--font-sans)" }}
          >
            Searches journals, issues, articles and books by title, author and abstract. Put words in
            &ldquo;quotes&rdquo; to find them together.
          </p>
        </div>
      </section>

      {/* ---------- Results ---------- */}
      <section>
        <div className="container-wide py-10 md:py-14 lg:grid lg:grid-cols-[15rem_1fr] lg:gap-14">
          <aside aria-label="Filters" className="hidden lg:block">
            {filters}
          </aside>

          <div className="min-w-0">
            <details className="group mb-6 rounded-xl border border-border lg:hidden">
              <summary
                className="flex h-12 cursor-pointer list-none items-center gap-2 px-4 text-sm font-semibold [&::-webkit-details-marker]:hidden"
                style={{ fontFamily: "var(--font-sans)" }}
              >
                <SlidersHorizontal className="h-4 w-4" />
                Filters{activeFilters > 0 && ` (${activeFilters})`}
                <ChevronRight className="ml-auto h-4 w-4 transition-transform group-open:rotate-90" />
              </summary>
              <div className="border-t border-border px-4 py-6">{filters}</div>
            </details>

            {idle ? (
              <Idle counts={outcome.facets.kinds} state={state} />
            ) : (
              <>
                <div
                  className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4"
                  style={{ fontFamily: "var(--font-sans)" }}
                >
                  <p className="text-sm text-muted-foreground" aria-live="polite">
                    {outcome.total === 0
                      ? "No results"
                      : `${outcome.total} result${outcome.total === 1 ? "" : "s"}`}
                    {pages > 1 && ` · page ${page} of ${pages}`}
                  </p>
                  {outcome.total > 1 && (
                    <nav aria-label="Sort" className="flex items-center gap-1 text-sm">
                      {SORTS.filter(([s]) => !(browsing && s === "relevance")).map(
                        ([s, label]) => {
                          const current =
                            state.sort === s || (browsing && state.sort === "relevance" && s === "newest");
                          return (
                            <Link
                              key={s}
                              href={searchHref(state, { sort: s })}
                              aria-current={current ? "true" : undefined}
                              scroll={false}
                              className={cn(
                                "rounded-full px-3 py-1.5 transition-colors",
                                current
                                  ? "bg-foreground text-background font-semibold"
                                  : "text-muted-foreground hover:bg-surface-muted",
                              )}
                            >
                              {label}
                            </Link>
                          );
                        },
                      )}
                    </nav>
                  )}
                </div>

                {shown.length > 0 ? (
                  <ol className="divide-y divide-border">
                    {shown.map(({ record: r }) => (
                      <li key={`${r.kind}:${r.id}`}>
                        <ArticleRow
                          href={r.href}
                          title={<Highlighted segments={highlight(r.title, terms)} />}
                          authors={
                            r.byline ? (
                              <Highlighted segments={highlight(r.byline, terms)} />
                            ) : undefined
                          }
                          context={r.where}
                          type={r.articleType}
                          accessLevel={r.access}
                          showOpenAccess
                          label={r.kind === "article" ? undefined : KIND_LABEL[r.kind]}
                        >
                          {r.snippetSource && (
                            <div
                              className="mt-3 line-clamp-3 text-sm leading-relaxed text-foreground/80"
                              style={{ fontFamily: "var(--font-serif)" }}
                            >
                              <Highlighted segments={snippet(r.snippetSource, terms)} />
                            </div>
                          )}
                        </ArticleRow>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <div className="mt-8 rounded-xl border border-border bg-surface-muted p-8">
                    <div
                      className="text-base text-muted-foreground"
                      style={{ fontFamily: "var(--font-serif)" }}
                    >
                      Nothing matches{state.q && <> “{state.q}”</>}
                      {hasFilters(state) && " with these filters"}. Try fewer or
                      shorter words
                      {hasFilters(state) && ", or clear the filters"}.
                    </div>
                  </div>
                )}

                {pages > 1 && <Pager state={state} page={page} pages={pages} />}
              </>
            )}
          </div>
        </div>
      </section>
    </>
  );
}

/** Before anything is searched: what there is to search. */
function Idle({
  counts,
  state,
}: {
  counts: Partial<Record<(typeof SEARCH_KINDS)[number], number>>;
  state: SearchState;
}) {
  return (
    <div className="rounded-xl border border-border bg-surface-muted p-8">
      <div
        className="text-base text-muted-foreground"
        style={{ fontFamily: "var(--font-serif)" }}
      >
        Type a title, an author&rsquo;s name or a few keywords above, or browse
        everything of one kind:
      </div>
      <div className="mt-6 flex flex-wrap gap-2" style={{ fontFamily: "var(--font-sans)" }}>
        {SEARCH_KINDS.filter((k) => (counts[k] ?? 0) > 0).map((k) => (
          <Link
            key={k}
            href={searchHref(state, { kinds: [k], sort: "newest" })}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-border-strong bg-background px-4 text-sm font-semibold transition-colors hover:bg-surface"
          >
            {KIND_LABEL_PLURAL[k]}
            <span className="text-xs font-normal text-muted">{counts[k]}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

function Pager({ state, page, pages }: { state: SearchState; page: number; pages: number }) {
  const link =
    "inline-flex h-10 items-center gap-1 rounded-full border border-border-strong px-4 text-sm font-semibold transition-colors hover:bg-surface-muted";
  return (
    <nav
      aria-label="Pages"
      className="mt-10 flex items-center justify-between gap-4"
      style={{ fontFamily: "var(--font-sans)" }}
    >
      {page > 1 ? (
        <Link href={searchHref(state, { page: page - 1 })} className={link} rel="prev">
          <ChevronLeft className="h-4 w-4" /> Previous
        </Link>
      ) : (
        <span />
      )}
      <span className="text-sm text-muted-foreground">
        Page {page} of {pages}
      </span>
      {page < pages ? (
        <Link href={searchHref(state, { page: page + 1 })} className={link} rel="next">
          Next <ChevronRight className="h-4 w-4" />
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
