import type { Article, Issue, Journal } from "./content-types";

/**
 * Google Scholar's bibliographic meta tags (Highwire Press style) for one
 * article page. Scholar reads these, not the page body, to list an article
 * and match citations to it: https://scholar.google.com/intl/en/scholar/inclusion.html
 *
 * citation_pdf_url is emitted only for open articles. Scholar's crawler is
 * not signed in, so a gated PDF link would send it to the sign-in page, and
 * Scholar treats a PDF link it cannot fetch as a broken record. Gated
 * articles are listed from their abstract instead.
 */
export function scholarMeta(
  journal: Journal,
  issue: Issue,
  article: Article,
  pdfPath: string,
): Record<string, string | string[]> {
  const tags: Record<string, string | string[]> = {
    citation_title: article.title,
    citation_journal_title: journal.title,
    citation_publisher: "Revival Press",
    citation_publication_date: publicationDate(issue),
    citation_volume: String(issue.volume),
    citation_issue: String(issue.issue),
    citation_language: "en",
  };

  if (article.authors.length) tags.citation_author = article.authors;

  const issns = [journal.printIssn, journal.onlineIssn].filter(
    (v): v is string => Boolean(v),
  );
  if (issns.length) tags.citation_issn = issns;

  const [first, last] = pageRange(article.pages);
  if (first) tags.citation_firstpage = first;
  if (last) tags.citation_lastpage = last;

  if (article.doi) tags.citation_doi = article.doi;
  if (article.abstract) tags.citation_abstract = article.abstract;
  if (article.accessLevel === "open" && article.hasPdf) {
    // `other` tags are not composed with metadataBase, so make it absolute.
    tags.citation_pdf_url = new URL(
      pdfPath,
      process.env.NEXT_PUBLIC_SITE_URL || "https://revivalpress.co.uk",
    ).toString();
  }

  return tags;
}

/** Scholar wants YYYY/MM/DD, or the year alone when that is all we know. */
function publicationDate(issue: Issue): string {
  const m = issue.publishedAt?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[1]}/${m[2]}/${m[3]}` : String(issue.year);
}

/** "40-58" or "40–58" → ["40", "58"]; a single page → ["40"]. */
function pageRange(pages?: string): [string?, string?] {
  if (!pages) return [];
  const parts = pages.split(/\s*[-–—]\s*/).filter(Boolean);
  return [parts[0], parts[1]];
}
