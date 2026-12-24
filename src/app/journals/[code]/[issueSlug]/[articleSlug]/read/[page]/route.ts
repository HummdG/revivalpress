import { NextResponse } from "next/server";
import { getReaderPages, readerPageUrl } from "@/lib/pdf/pages";
import { loadArticleToRead } from "@/lib/reader";
import { isStorageConfigured } from "@/lib/storage/r2";

/**
 * One page of an article, as an image. Checks access on every request, then
 * redirects to a 60-second signed URL, as the download routes do.
 */

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(
  _request: Request,
  ctx: RouteContext<"/journals/[code]/[issueSlug]/[articleSlug]/read/[page]">,
) {
  const { page: raw, ...params } = await ctx.params;
  const page = /^[1-9]\d{0,3}$/.test(raw) ? Number(raw) : null;
  const loaded = page && (await loadArticleToRead(params));
  if (!page || !loaded || !loaded.asset) {
    return new NextResponse("Not found", { status: 404 });
  }
  if (!loaded.access.allowed) {
    return new NextResponse("Not allowed", { status: 403 });
  }
  if (!isStorageConfigured()) {
    return new NextResponse("File storage is not configured", { status: 503 });
  }
  if (page > (await getReaderPages(loaded.asset)).length) {
    return new NextResponse("Not found", { status: 404 });
  }

  const response = NextResponse.redirect(
    await readerPageUrl(loaded.asset, page),
    { status: 302 },
  );
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  return response;
}
