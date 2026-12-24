/**
 * Site search: matching, scoring, filtering and snippets over the corpus
 * from ./corpus.ts. Pure functions, no I/O, so the same code serves the
 * /search page and the header's dropdown.
 *
 * Matching is word-prefix based, after folding accents and the marks used in
 * transliteration (ʿ ʾ ā ḥ ’), so "shaybani" finds "Al-Shaybānī" and "ijti"
 * finds "ijtihad" while it is still being typed. Every word of the query must
 * be found somewhere in the record; words in "double quotes" must appear
 * together, in that order.
 */
import { FILLER } from "../urls";
import type { AccessLevel, ArticleType } from "../db/schema";
import type { SearchCorpus, SearchKind, SearchRecord } from "./types";

// --- Text -----------------------------------------------------------------

/** Lowercase, accents and transliteration marks folded, punctuation to spaces. */
export function normalize(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[ʿʾʼ'’‘`]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** A normalised text with a space at each end, ready for word matching. */
export const toHay = (text: string) => ` ${normalize(text)} `;

export type ParsedQuery = {
  /** Single words, each matched as a word or the start of one. */
  words: string[];
  /** Quoted phrases, normalised, matched as whole consecutive words. */
  phrases: string[];
  /** Everything typed, normalised, for the "whole query in the title" bonus. */
  full: string;
};

export function parseQuery(q: string): ParsedQuery {
  const phrases: string[] = [];
  const rest = q.replace(/"([^"]*)"/g, (_, p: string) => {
    const n = normalize(p);
    if (n) phrases.push(n);
    return " ";
  });
  const all = normalize(rest).split(" ").filter(Boolean);
  const meaningful = all.filter((w) => !FILLER.has(w));
  // A query of nothing but filler ("the") still searches for what was typed.
  const words = meaningful.length > 0 ? meaningful : phrases.length ? [] : all;
  return { words, phrases, full: normalize(q) };
}

export const isEmptyQuery = (p: ParsedQuery) =>
  p.words.length === 0 && p.phrases.length === 0;

/** How well one word matches a field: whole word 1, start of a word 0.6. */
function wordMatch(hay: string, word: string): number {
  if (hay.includes(` ${word} `)) return 1;
  // One letter would start half the words in an abstract.
  if (word.length >= 2 && hay.includes(` ${word}`)) return 0.6;
  return 0;
}

/** The record's score for the query, or 0 when it does not match. */
export function scoreRecord(r: SearchRecord, p: ParsedQuery): number {
  let score = 0;
  for (const word of p.words) {
    let best = 0;
    for (const f of r.fields) {
      const m = wordMatch(f.hay, word) * f.w;
      if (m > best) best = m;
    }
    if (best === 0) return 0;
    score += best;
  }
  for (const phrase of p.phrases) {
    let best = 0;
    for (const f of r.fields) {
      if (f.hay.includes(` ${phrase} `) && f.w * 2 > best) best = f.w * 2;
    }
    if (best === 0) return 0;
    score += best;
  }
  // The whole query, as typed, in the title: what someone pasting a title
  // or typing its opening words is looking for.
  if (p.full && r.titleHay.includes(` ${p.full}`)) {
    score += r.titleHay.startsWith(` ${p.full}`) ? 12 : 8;
  } else if (p.words.length > 1 && p.words.every((w) => wordMatch(r.titleHay, w))) {
    score += 4;
  }
  return score * (KIND_BOOST[r.kind] ?? 1);
}

/**
 * There are a few journals and books and a great many articles, so a
 * journal or book that matches as well as an article is the likelier thing
 * to be looking for, and is lifted above it.
 */
const KIND_BOOST: Partial<Record<SearchKind, number>> = {
  journal: 1.5,
  book: 1.4,
};

// --- Highlighting ----------------------------------------------------------

export type Segment = { text: string; hit: boolean };

/** The terms to highlight: every query word and every word of each phrase. */
export function highlightTerms(p: ParsedQuery): string[] {
  const set = new Set(p.words);
  for (const phrase of p.phrases) for (const w of phrase.split(" ")) set.add(w);
  return [...set];
}

function isHit(word: string, terms: string[]): boolean {
  if (terms.length === 0) return false;
  const parts = normalize(word).split(" ").filter(Boolean);
  return parts.some((part) =>
    terms.some((t) => part === t || (t.length >= 2 && part.startsWith(t))),
  );
}

/** Splits text into plain and highlighted runs, for <mark> in the page. */
export function highlight(text: string, terms: string[]): Segment[] {
  const pieces = text.split(/(\s+)/).filter(Boolean);
  const space = pieces.map((p) => /^\s+$/.test(p));
  const hits = pieces.map((p, i) => !space[i] && isHit(p, terms));
  // A space between two matching words joins them into one mark.
  pieces.forEach((_, i) => {
    if (space[i] && hits[i - 1] && hits[i + 1]) hits[i] = true;
  });
  const out: Segment[] = [];
  pieces.forEach((text, i) => {
    const last = out[out.length - 1];
    if (last && last.hit === hits[i]) last.text += text;
    else out.push({ text, hit: hits[i] });
  });
  return out;
}

/** About `size` words of text around the first match, highlighted. */
export function snippet(text: string, terms: string[], size = 34): Segment[] {
  const words = text.split(/\s+/).filter(Boolean);
  const first = words.findIndex((w) => isHit(w, terms));
  const start =
    first < 0 ? 0 : Math.max(0, Math.min(first - 10, words.length - size));
  const end = Math.min(words.length, start + size);
  const body = words.slice(start, end).join(" ");
  const segs = highlight(body, terms);
  if (start > 0) segs.unshift({ text: "… ", hit: false });
  if (end < words.length) segs.push({ text: " …", hit: false });
  return segs;
}

// --- Filters and search ----------------------------------------------------

export type SearchSort = "relevance" | "newest" | "oldest";

export type SearchFilters = {
  kinds: SearchKind[];
  journal?: string;
  from?: number;
  to?: number;
  articleType?: ArticleType;
  access?: AccessLevel;
};

type FilterName = "kinds" | "journal" | "year" | "articleType" | "access";

/** Whether a record passes every filter, optionally ignoring one of them. */
function passes(r: SearchRecord, f: SearchFilters, except?: FilterName): boolean {
  if (except !== "kinds" && f.kinds.length > 0 && !f.kinds.includes(r.kind)) {
    return false;
  }
  if (except !== "journal" && f.journal && r.journal !== f.journal) return false;
  if (except !== "year" && (f.from !== undefined || f.to !== undefined)) {
    if (r.year === undefined) return false;
    if (f.from !== undefined && r.year < f.from) return false;
    if (f.to !== undefined && r.year > f.to) return false;
  }
  // Article type and access describe articles only, so choosing either
  // narrows the results to articles.
  if (except !== "articleType" && f.articleType && r.articleType !== f.articleType) {
    return false;
  }
  if (except !== "access" && f.access && r.access !== f.access) return false;
  return true;
}

export const hasFilters = (f: SearchFilters) =>
  f.kinds.length > 0 ||
  !!f.journal ||
  f.from !== undefined ||
  f.to !== undefined ||
  !!f.articleType ||
  !!f.access;

export type FacetCounts = {
  kinds: Partial<Record<SearchKind, number>>;
  journals: Record<string, number>;
  articleTypes: Partial<Record<ArticleType, number>>;
  access: Partial<Record<AccessLevel, number>>;
  /** Years present among the matches, newest first. */
  years: number[];
};

export type ScoredRecord = { record: SearchRecord; score: number };

export type SearchOutcome = {
  query: ParsedQuery;
  results: ScoredRecord[];
  total: number;
  facets: FacetCounts;
};

function bump<K extends string>(m: Partial<Record<K, number>>, k: K | undefined) {
  if (k !== undefined) m[k] = (m[k] ?? 0) + 1;
}

/**
 * Runs a search. Facet counts follow the usual rule: each filter's counts
 * apply every other filter but not itself, so they say how many results
 * choosing that option would give.
 */
export function search(
  corpus: SearchCorpus,
  q: string,
  filters: SearchFilters,
  sort: SearchSort = "relevance",
): SearchOutcome {
  const query = parseQuery(q);
  const empty = isEmptyQuery(query);

  const matched: ScoredRecord[] = [];
  for (const record of corpus.records) {
    const score = empty ? 0 : scoreRecord(record, query);
    if (empty || score > 0) matched.push({ record, score });
  }

  const facets: FacetCounts = {
    kinds: {},
    journals: {},
    articleTypes: {},
    access: {},
    years: [],
  };
  const years = new Set<number>();
  const results: ScoredRecord[] = [];
  for (const m of matched) {
    const r = m.record;
    if (passes(r, filters, "kinds")) bump(facets.kinds, r.kind);
    if (passes(r, filters, "journal")) bump(facets.journals, r.journal);
    if (passes(r, filters, "articleType")) bump(facets.articleTypes, r.articleType);
    if (passes(r, filters, "access")) bump(facets.access, r.access);
    if (r.year !== undefined && passes(r, filters, "year")) years.add(r.year);
    if (passes(r, filters)) results.push(m);
  }
  facets.years = [...years].sort((a, b) => b - a);

  const byYear = (a: ScoredRecord, b: ScoredRecord, dir: 1 | -1) => {
    const ya = a.record.year;
    const yb = b.record.year;
    if (ya === yb) return 0;
    // Undated records (journals, editors) go last either way.
    if (ya === undefined) return 1;
    if (yb === undefined) return -1;
    return dir * (ya - yb);
  };
  const byOrder = (a: ScoredRecord, b: ScoredRecord) =>
    a.record.order - b.record.order;

  results.sort((a, b) => {
    if (sort === "newest") return byYear(a, b, -1) || b.score - a.score || byOrder(a, b);
    if (sort === "oldest") return byYear(a, b, 1) || b.score - a.score || byOrder(a, b);
    return b.score - a.score || byYear(a, b, -1) || byOrder(a, b);
  });

  return { query, results, total: results.length, facets };
}
