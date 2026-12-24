/**
 * Public URLs for journals, issues and articles, in one place.
 *
 *   /journals/ltims
 *   /journals/ltims/v3-i4
 *   /journals/ltims/v3-i4/recovering-non-pecuniary-damages-diyah
 *
 * `code` is journal.urlCode, a persisted column, not journal.slug: the slug
 * stays the journal's internal identity (editor ids, cache tags, indexer
 * config), while the code exists only to make addresses short.
 *
 * Older addresses (/journals/<full-slug>/issues/<issue>/articles/<long-slug>)
 * still work: src/app/journals/[slug]/issues/[...rest] answers them with a
 * permanent redirect, using article.previousSlugs to find renamed articles.
 *
 * No `server-only`: scripts import shortArticleSlug too.
 */

export const journalPath = (code: string) => `/journals/${code}`;

export const issuePath = (code: string, issueSlug: string) =>
  `${journalPath(code)}/${issueSlug}`;

export const articlePath = (
  code: string,
  issueSlug: string,
  articleSlug: string,
) => `${issuePath(code, issueSlug)}/${articleSlug}`;

export const bookPath = (slug: string) => `/books/${slug}`;

/**
 * Words that carry no meaning in an address. Dropped wherever they fall, so
 * "Islamic Law and the Protection Against Enforced Disappearances" becomes
 * islamic-law-protection-against-enforced-disappearances.
 */
export const FILLER: ReadonlySet<string> = new Set([
  "a", "an", "the", "and", "or", "of", "in", "on", "for", "to", "at", "by",
  "with", "from", "into", "under", "as", "its", "is", "are", "be", "via",
  "vs", "s", "toward", "towards", "between", "within", "through",
]);

/** Most words kept, and the longest result allowed. */
const MAX_WORDS = 6;
const MAX_LENGTH = 60;

/**
 * Never the last word: name particles ("ibn Al-Hassan Al-Shaybani" cut after
 * "al") and words that only lead into what follows.
 */
const WEAK_ENDING = new Set([
  "al", "el", "ibn", "bin", "abu", "based", "context", "post",
]);

/** Segments that are routes in their own right under an issue. */
const RESERVED = new Set(["download"]);

/**
 * A short, readable slug for an article. Uses the main title (the part
 * before a colon, when it says enough), drops filler words, and stops at a
 * whole word, so an address never ends mid-word the way the old 80-character
 * cut did.
 *
 * Only for new articles and the one-off migration: an existing slug is a live
 * URL and is never recomputed from a changed title.
 */
export function shortArticleSlug(title: string): string {
  const words = (text: string) =>
    text
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/['’‘`]/g, "")
      .split(/[^a-z0-9]+/)
      .filter((w) => w && !FILLER.has(w));

  // Asides in brackets, "(Blood Money)", are rarely what the article is about.
  const plain = title.replace(/\([^)]*\)/g, " ");
  const main = plain.split(/[:—–]|\s-\s/)[0];
  const mainWords = words(main);
  // "Nikah-Halala in India: Practice, Precept, and Perception" keeps its
  // subtitle; a long main title does not need one.
  const pool = mainWords.length >= 3 ? mainWords : words(plain);

  const kept: string[] = [];
  for (const w of pool) {
    const next = [...kept, w].join("-");
    if (kept.length >= MAX_WORDS || next.length > MAX_LENGTH) break;
    kept.push(w);
  }
  while (kept.length > 1 && WEAK_ENDING.has(kept[kept.length - 1])) kept.pop();
  const slug = kept.join("-") || "article";
  return RESERVED.has(slug) ? `${slug}-article` : slug;
}
