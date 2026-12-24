import "server-only";
import { extractText, getDocumentProxy, renderPageAsImage } from "unpdf";
import {
  deleteObject,
  getObjectBytes,
  isMissingObject,
  keys,
  objectExists,
  presignDownload,
  putObject,
} from "@/lib/storage/r2";

/**
 * Page images for the on-site reader.
 *
 * Trial readers may read but not download, and a PDF that reaches a browser
 * can always be saved. So the browser only ever gets pictures of the pages.
 * Each is drawn the first time someone opens it and kept in the private
 * bucket under the PDF's asset id, which changes when the PDF is replaced.
 */

type PdfAsset = { id: string; key: string };

export type ReaderPage = {
  width: number;
  height: number;
  /** For screen readers, which cannot read a picture. */
  text: string;
};

/** Wide enough to stay sharp when zoomed in on a high-density screen. */
const IMAGE_WIDTH = 1600;

export async function getReaderPages(asset: PdfAsset): Promise<ReaderPage[]> {
  const key = keys.readerManifest(asset.id);
  const saved = await readManifest(key);
  if (saved) return saved;

  const pdf = await getDocumentProxy(await getObjectBytes("private", asset.key));
  const { text } = await extractText(pdf, { mergePages: false });
  const pages: ReaderPage[] = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const { width, height } = (await pdf.getPage(n)).getViewport({ scale: 1 });
    pages.push({
      width: Math.round(width),
      height: Math.round(height),
      text: text[n - 1] ?? "",
    });
  }
  await putObject(
    "private",
    key,
    new TextEncoder().encode(JSON.stringify(pages)),
    "application/json",
  );
  return pages;
}

async function readManifest(key: string): Promise<ReaderPage[] | null> {
  try {
    const bytes = await getObjectBytes("private", key);
    return JSON.parse(new TextDecoder().decode(bytes)) as ReaderPage[];
  } catch (err) {
    if (isMissingObject(err)) return null;
    throw err;
  }
}

/** A short-lived address for one page's image, drawing it if need be. */
export async function readerPageUrl(
  asset: PdfAsset,
  page: number,
): Promise<string> {
  const key = keys.readerPage(asset.id, page);
  if (!(await objectExists("private", key))) {
    const image = await renderPageAsImage(
      await getObjectBytes("private", asset.key),
      page,
      {
        canvasImport: () => import("@napi-rs/canvas"),
        width: IMAGE_WIDTH,
        format: "webp",
        quality: 0.85,
      },
    );
    await putObject("private", key, new Uint8Array(image), "image/webp");
  }
  return presignDownload({ key, expiresInSeconds: 60 });
}

export async function deleteReaderPages(assetId: string): Promise<void> {
  const manifestKey = keys.readerManifest(assetId);
  const pages = await readManifest(manifestKey);
  if (!pages) return;
  await Promise.all(
    pages.map((_, i) => deleteObject("private", keys.readerPage(assetId, i + 1))),
  );
  await deleteObject("private", manifestKey);
}
