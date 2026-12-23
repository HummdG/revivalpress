import { Zip, ZipPassThrough } from "fflate";
import { requireAdmin } from "@/lib/dal";
import { getIssueRow, listArticlePdfsForIssue } from "@/lib/admin/queries";
import { getObjectBytes, isStorageConfigured } from "@/lib/storage/r2";

/**
 * Every article PDF in an issue, as one zip.
 *
 * Unlike the public downloads this can't redirect to R2, because the zip
 * doesn't exist there. It is streamed one article at a time: Vercel caps a
 * buffered response at 4.5MB, and most issues are larger than that.
 */

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 120;

export async function GET(
  _request: Request,
  ctx: RouteContext<"/admin/issues/[id]/articles-zip">,
) {
  await requireAdmin();

  const { id } = await ctx.params;
  const row = await getIssueRow(id);
  if (!row) return new Response("Not found", { status: 404 });

  if (!isStorageConfigured()) {
    return new Response("File storage is not configured", { status: 503 });
  }

  const files = (await listArticlePdfsForIssue(id)).flatMap((a, i) =>
    a.pdfKey && a.pdfStatus === "ready"
      ? [
          {
            key: a.pdfKey,
            // Numbered as in the admin table, so the files sort in issue order.
            name: `${String(i + 1).padStart(2, "0")}-${a.slug.slice(0, 80)}.pdf`,
          },
        ]
      : [],
  );
  if (files.length === 0) {
    return new Response("This issue has no article PDFs", { status: 404 });
  }

  let next = 0;
  let zip: Zip;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      zip = new Zip((err, chunk, final) => {
        if (err) throw err;
        controller.enqueue(chunk);
        if (final) controller.close();
      });
    },
    // A failure here aborts the response, so the browser reports a failed
    // download rather than saving a zip that is quietly missing articles.
    async pull() {
      const file = files[next++];
      try {
        const bytes = await getObjectBytes("private", file.key);
        // Stored, not deflated: PDFs are already compressed.
        const entry = new ZipPassThrough(file.name);
        zip.add(entry);
        entry.push(bytes, true);
        if (next === files.length) zip.end();
      } catch (err) {
        console.error(`[articles-zip] ${id}: failed on ${file.key}:`, err);
        throw err;
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${id.replace(/[^\w.-]/g, "-")}-articles.zip"`,
      "Cache-Control": "private, no-store, max-age=0",
    },
  });
}
