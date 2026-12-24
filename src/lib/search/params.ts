/**
 * The /search page's state lives in its URL, so every filtered view can be
 * linked, bookmarked and reached with the back button. Every value is checked
 * against an allow-list here; nothing from the address reaches the query
 * engine unvalidated.
 */
import type { AccessLevel, ArticleType } from "../db/schema";
import type { SearchFilters, SearchSort } from "./query";
import { SEARCH_KINDS, type SearchKind } from "./types";

export const PAGE_SIZE = 20;
const MAX_QUERY = 200;

export type SearchState = SearchFilters & {
  q: string;
  sort: SearchSort;
  page: number;
};

type Raw = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
const many = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v : v ? [v] : []).flatMap((s) => s.split(","));

const ARTICLE_TYPES: ArticleType[] = ["article", "book-review", "editorial"];
const ACCESS: AccessLevel[] = ["open", "subscriber"];
const SORTS: SearchSort[] = ["relevance", "newest", "oldest"];

const year = (v: string | undefined) => {
  const n = v && /^\d{4}$/.test(v) ? Number(v) : NaN;
  return Number.isFinite(n) ? n : undefined;
};

export function parseSearchParams(raw: Raw): SearchState {
  const kinds = [
    ...new Set(
      many(raw.type).filter((k): k is SearchKind =>
        (SEARCH_KINDS as readonly string[]).includes(k),
      ),
    ),
  ];
  const journal = one(raw.journal);
  const articleType = one(raw.atype) as ArticleType | undefined;
  const access = one(raw.access) as AccessLevel | undefined;
  const sort = one(raw.sort) as SearchSort | undefined;
  let from = year(one(raw.from));
  let to = year(one(raw.to));
  if (from !== undefined && to !== undefined && from > to) [from, to] = [to, from];
  const page = Number(one(raw.page));

  return {
    q: (one(raw.q) ?? "").slice(0, MAX_QUERY),
    kinds,
    // Checked against the corpus's journal list by the page.
    journal: journal && /^[a-z0-9-]{1,40}$/.test(journal) ? journal : undefined,
    from,
    to,
    articleType: articleType && ARTICLE_TYPES.includes(articleType) ? articleType : undefined,
    access: access && ACCESS.includes(access) ? access : undefined,
    sort: sort && SORTS.includes(sort) ? sort : "relevance",
    page: Number.isInteger(page) && page > 1 ? Math.min(page, 1000) : 1,
  };
}

/**
 * The address of a search, with `change` applied. Changing anything but the
 * page goes back to page 1, so a filter never lands on an empty page 7.
 */
export function searchHref(
  state: SearchState,
  change: Partial<SearchState> = {},
): string {
  const s = { ...state, ...change };
  if (!("page" in change)) s.page = 1;
  const p = new URLSearchParams();
  if (s.q) p.set("q", s.q);
  if (s.kinds.length) p.set("type", s.kinds.join(","));
  if (s.journal) p.set("journal", s.journal);
  if (s.from !== undefined) p.set("from", String(s.from));
  if (s.to !== undefined) p.set("to", String(s.to));
  if (s.articleType) p.set("atype", s.articleType);
  if (s.access) p.set("access", s.access);
  if (s.sort !== "relevance") p.set("sort", s.sort);
  if (s.page > 1) p.set("page", String(s.page));
  const qs = p.toString();
  return qs ? `/search?${qs}` : "/search";
}
