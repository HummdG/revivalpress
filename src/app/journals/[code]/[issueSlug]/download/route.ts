import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { getJournalByCode, findIssueBySlug } from "@/lib/content";
import { issuePath } from "@/lib/urls";
import { checkIssuePdfAccess } from "@/lib/access";
import { verifySession } from "@/lib/dal";
import { presignDownload, isStorageConfigured } from "@/lib/storage/r2";

/**
 * Gated issue PDF download.
 *
 * Verifies the visitor's subscription, then redirects to a 60-second presigned
 * R2 URL. The bytes never pass through this function — proxying a 2MB+ PDF
 * would burn execution time and run into response size limits for no benefit.
 *
 * The signed URL is a bearer capability: anyone holding it can fetch the file
 * until it expires, hence the short TTL and no-store.
 */

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  _request: Request,
  ctx: RouteContext<"/journals/[code]/[issueSlug]/download">,
) {
  const { code, issueSlug } = await ctx.params;

  const journal = await getJournalByCode(code);
  const issue = journal
    ? await findIssueBySlug(journal.slug, issueSlug)
    : undefined;
  if (!journal || !issue || !issue.hasPdf) {
    return new NextResponse("Not found", { status: 404 });
  }

  // Authorization is re-checked here, in the handler. The proxy matcher does
  // not cover this route and must never be relied on for it.
  const access = await checkIssuePdfAccess(journal.slug, issue.id);
  if (!access.canDownload) {
    const session = await verifySession();
    if (!session) {
      // Not signed in: send them to sign in and come back.
      const next = issuePath(journal.code, issueSlug);
      return NextResponse.redirect(
        new URL(
          `/sign-in?next=${encodeURIComponent(next)}`,
          process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
        ),
        { status: 302 },
      );
    }
    // Signed in but not entitled: send them to the account page, which offers
    // both the subscription plans and buying this single issue outright. The
    // issue page itself stays statically rendered because of this.
    return NextResponse.redirect(
      new URL(
        `/account?subscribe=${journal.slug}&issue=${encodeURIComponent(issue.id)}${
          access.allowed
            ? `&download=${access.via === "reader" ? "reader" : "trial"}`
            : ""
        }`,
        process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
      ),
      { status: 302 },
    );
  }

  if (!isStorageConfigured()) {
    return new NextResponse("File storage is not configured", { status: 503 });
  }

  // The asset key is read straight from the database rather than the cached
  // content layer, so a freshly replaced PDF is served immediately.
  const [row] = await db
    .select({ key: schema.assets.key, status: schema.assets.status })
    .from(schema.issues)
    .innerJoin(schema.assets, eq(schema.issues.pdfAssetId, schema.assets.id))
    .where(eq(schema.issues.id, issue.id))
    .limit(1);

  if (!row || row.status !== "ready") {
    return new NextResponse("Not found", { status: 404 });
  }

  const url = await presignDownload({
    key: row.key,
    expiresInSeconds: 60,
    downloadFilename: `${journal.shortCode}-${issue.slug}.pdf`,
  });

  const response = NextResponse.redirect(url, { status: 302 });
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  return response;
}
