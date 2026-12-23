import { NextResponse } from "next/server";
import {
  getJournal,
  getJournalByCode,
  findIssueBySlug,
  findArticleBySlug,
  findArticleByPreviousSlug,
} from "@/lib/content";
import { issuePath, articlePath } from "@/lib/urls";

/**
 * The addresses used before the short URLs, answered with a permanent
 * redirect to where the same page lives now:
 *
 *   /journals/<slug>/issues/<issue>                          -> /journals/<code>/<issue>
 *   /journals/<slug>/issues/<issue>/download                 -> .../<issue>/download
 *   /journals/<slug>/issues/<issue>/articles/<old>           -> .../<issue>/<short>
 *   /journals/<slug>/issues/<issue>/articles/<old>/download  -> .../<short>/download
 *
 * These are cited, indexed and printed, so they must keep resolving. Old
 * article slugs are found through article.previousSlugs. One hop, so a
 * search engine moves its ranking straight to the new address.
 */

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  ctx: RouteContext<"/journals/[code]/issues/[...rest]">,
) {
  const { code, rest } = await ctx.params;
  const notFound = () => new NextResponse("Not found", { status: 404 });

  const journal = (await getJournalByCode(code)) ?? (await getJournal(code));
  if (!journal) return notFound();

  const [issueSlug, ...tail] = rest;
  const issue = await findIssueBySlug(journal.slug, issueSlug);
  if (!issue) return notFound();

  let path: string | null = null;
  if (tail.length === 0) {
    path = issuePath(journal.code, issue.slug);
  } else if (tail.length === 1 && tail[0] === "download") {
    path = `${issuePath(journal.code, issue.slug)}/download`;
  } else if (
    tail[0] === "articles" &&
    tail[1] &&
    (tail.length === 2 || (tail.length === 3 && tail[2] === "download"))
  ) {
    const article =
      (await findArticleBySlug(issue.id, tail[1])) ??
      (await findArticleByPreviousSlug(issue.id, tail[1]));
    if (!article) return notFound();
    path =
      articlePath(journal.code, issue.slug, article.slug) +
      (tail.length === 3 ? "/download" : "");
  }
  if (!path) return notFound();

  const target = new URL(path, request.url);
  target.search = new URL(request.url).search;
  return NextResponse.redirect(target, { status: 308 });
}
