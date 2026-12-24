import type { MetadataRoute } from "next";
import {
  getJournals,
  getBooks,
  getIssuesForJournal,
  getArticlesForIssue,
  issueSlug,
} from "@/lib/content";
import { journalPath, issuePath, articlePath } from "@/lib/urls";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://revivalpress.co.uk";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const [journals, books] = await Promise.all([getJournals(), getBooks()]);
  const entries: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, lastModified: now, changeFrequency: "monthly", priority: 1 },
    { url: `${SITE_URL}/journals`, lastModified: now, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/books`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/author-info`, lastModified: now, changeFrequency: "yearly", priority: 0.6 },
    { url: `${SITE_URL}/institutions`, lastModified: now, changeFrequency: "yearly", priority: 0.6 },
    { url: `${SITE_URL}/prize`, lastModified: now, changeFrequency: "yearly", priority: 0.6 },
    { url: `${SITE_URL}/journals/journal-author-guidelines`, lastModified: now, changeFrequency: "yearly", priority: 0.5 },
  ];

  for (const j of journals) {
    entries.push({
      url: `${SITE_URL}${journalPath(j.code)}`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.85,
    });
    for (const i of await getIssuesForJournal(j.slug)) {
      const lastModified = i.publishedAt ? new Date(i.publishedAt) : now;
      entries.push({
        url: `${SITE_URL}${issuePath(j.code, issueSlug(i))}`,
        lastModified,
        changeFrequency: "yearly",
        priority: 0.7,
      });
      // Articles too: each has its own page with the abstract, which is what
      // search engines and indexers should find.
      for (const a of await getArticlesForIssue(i.id)) {
        entries.push({
          url: `${SITE_URL}${articlePath(j.code, issueSlug(i), a.slug)}`,
          lastModified,
          changeFrequency: "yearly",
          priority: 0.6,
        });
      }
    }
  }

  for (const b of books) {
    entries.push({
      url: `${SITE_URL}/books/${b.slug}`,
      lastModified: b.publishedAt ? new Date(b.publishedAt) : now,
      changeFrequency: "yearly",
      priority: 0.7,
    });
  }

  return entries;
}
