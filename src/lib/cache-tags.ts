/**
 * Cache tag vocabulary, shared by the public read layer (src/lib/content.ts)
 * and admin invalidation (src/lib/admin/revalidate.ts).
 *
 * Kept in one file so a reader and a writer can never disagree about a tag
 * name — a typo on either side means an edit that silently never appears.
 */
export const tags = {
  site: () => "site",
  journals: () => "journals",
  journal: (slug: string) => `journal:${slug}`,
  issues: (journalSlug: string) => `issues:${journalSlug}`,
  issue: (id: string) => `issue:${id}`,
  articles: (issueId: string) => `articles:${issueId}`,
  books: () => "books",
  book: (slug: string) => `book:${slug}`,
  editors: (journalSlug: string) => `editors:${journalSlug}`,
  featuredEditors: () => "featured-editors",
  prize: () => "prize",
  page: (key: string) => `page:${key}`,
  /** The whole site-search corpus: every admin change bumps it. */
  search: () => "search",
} as const;

/** Safety net for a missed invalidation; correctness comes from the tags. */
export const CONTENT_REVALIDATE_SECONDS = 3600;
