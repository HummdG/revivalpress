/**
 * Shapes shared by the search corpus (built on the server, cached as JSON),
 * the query engine and the result pages.
 */
import type { AccessLevel, ArticleType } from "../db/schema";

/**
 * Publications only: what Revival Press publishes. Editors and prize winners
 * have their own pages and are not search results.
 */
export const SEARCH_KINDS = ["article", "issue", "journal", "book"] as const;
export type SearchKind = (typeof SEARCH_KINDS)[number];

export const KIND_LABEL: Record<SearchKind, string> = {
  article: "Article",
  issue: "Issue",
  journal: "Journal",
  book: "Book",
};

export const KIND_LABEL_PLURAL: Record<SearchKind, string> = {
  article: "Articles",
  issue: "Issues",
  journal: "Journals",
  book: "Books",
};

/** One searchable text, already normalised, padded with spaces at both ends. */
export type SearchField = { w: number; hay: string };

export type SearchRecord = {
  kind: SearchKind;
  id: string;
  title: string;
  href: string;
  /** Where it lives: "LTIMS · Vol. 3, Issue 4 · 2023". */
  where?: string;
  /** Authors, or a book's editors. */
  byline?: string;
  /** The text a snippet is cut from: an abstract, overview or citation. */
  snippetSource?: string;
  fields: SearchField[];
  /** Normalised title, padded, for the phrase bonus. */
  titleHay: string;
  /** journal.urlCode, the public identifier used by the journal filter. */
  journal?: string;
  year?: number;
  articleType?: ArticleType;
  access?: AccessLevel;
  /** Corpus order, so ties keep the site's own ordering. */
  order: number;
};

export type SearchJournal = { code: string; title: string; shortCode: string };

export type SearchCorpus = {
  records: SearchRecord[];
  journals: SearchJournal[];
};
