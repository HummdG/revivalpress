import "server-only";
import { eq } from "drizzle-orm";
import { checkArticleAccess } from "./access";
import { findArticleBySlug, findIssueBySlug, getJournalByCode } from "./content";
import { db, schema } from "./db/client";

/**
 * An article and its PDF for the on-site reader, with whether this visitor may
 * read it. The reader page and every page image go through here, so an image
 * address is never open to someone the page itself would turn away.
 */
export async function loadArticleToRead(params: {
  code: string;
  issueSlug: string;
  articleSlug: string;
}) {
  const journal = await getJournalByCode(params.code);
  const issue = journal && (await findIssueBySlug(journal.slug, params.issueSlug));
  const article = issue && (await findArticleBySlug(issue.id, params.articleSlug));
  if (!journal || !issue || !article) return null;

  const access = await checkArticleAccess({
    journalSlug: journal.slug,
    accessLevel: article.accessLevel,
    articleId: article.id,
    issueId: issue.id,
  });

  // Read from the database, not the cached content, so a replaced PDF shows
  // straight away.
  const [asset] = await db
    .select({
      id: schema.assets.id,
      key: schema.assets.key,
      status: schema.assets.status,
    })
    .from(schema.articles)
    .innerJoin(schema.assets, eq(schema.articles.pdfAssetId, schema.assets.id))
    .where(eq(schema.articles.id, article.id))
    .limit(1);

  return {
    journal,
    issue,
    article,
    access,
    asset: asset?.status === "ready" ? asset : null,
  };
}
