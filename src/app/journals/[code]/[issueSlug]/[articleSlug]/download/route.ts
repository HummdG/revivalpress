import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import {
  getJournalByCode,
  findIssueBySlug,
  findArticleBySlug,
} from "@/lib/content";
import { articlePath } from "@/lib/urls";
import { canDownloadArticlePdf } from "@/lib/access";
import { verifySession } from "@/lib/dal";
import { presignDownload, isStorageConfigured } from "@/lib/storage/r2";

/**
 * Gated single-article PDF download.
 *
 * Unlocked by a journal subscription, by buying the article, or by buying the
 * issue it belongs to. Mirrors the issue-level route: verify, then redirect to
 * a short-lived signed R2 URL rather than proxying the bytes.
 */

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  _request: Request,
  ctx: RouteContext<"/journals/[code]/[issueSlug]/[articleSlug]/download">,
) {
  const { code, issueSlug, articleSlug } = await ctx.params;

  const journal = await getJournalByCode(code);
  const issue = journal
    ? await findIssueBySlug(journal.slug, issueSlug)
    : undefined;
  const article = issue
    ? await findArticleBySlug(issue.id, articleSlug)
    : undefined;
  if (!journal || !issue || !article) {
    return new NextResponse("Not found", { status: 404 });
  }

  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const here = articlePath(journal.code, issueSlug, articleSlug);

  // Re-checked here. The proxy matcher does not cover this route.
  if (
    article.accessLevel !== "open" &&
    !(await canDownloadArticlePdf(journal.slug, article.id, issue.id))
  ) {
    const session = await verifySession();
    const target = session
      ? here // signed in but hasn't paid — the page offers the buy options
      : `/sign-in?next=${encodeURIComponent(here)}`;
    return NextResponse.redirect(new URL(target, site), { status: 302 });
  }

  if (!isStorageConfigured()) {
    return new NextResponse("File storage is not configured", { status: 503 });
  }

  const [row] = await db
    .select({ key: schema.assets.key, status: schema.assets.status })
    .from(schema.articles)
    .innerJoin(schema.assets, eq(schema.articles.pdfAssetId, schema.assets.id))
    .where(eq(schema.articles.id, article.id))
    .limit(1);

  if (!row || row.status !== "ready") {
    return new NextResponse("Not found", { status: 404 });
  }

  const url = await presignDownload({
    key: row.key,
    expiresInSeconds: 60,
    downloadFilename: `${journal.shortCode}-${issue.slug}-${article.slug.slice(0, 60)}.pdf`,
  });

  const response = NextResponse.redirect(url, { status: 302 });
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  return response;
}
