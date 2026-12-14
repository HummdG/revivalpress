import { renderPageAsImage } from "unpdf";

/** Page 1 of an issue PDF is its cover. Returns it as a WebP image. */
export async function renderCover(data: Uint8Array): Promise<Uint8Array> {
  const image = await renderPageAsImage(data, 1, {
    canvasImport: () => import("@napi-rs/canvas"),
    width: 900,
    format: "webp",
    quality: 0.9,
  });
  return new Uint8Array(image);
}
