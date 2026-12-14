import { PDFDocument } from "pdf-lib";

export async function countPages(data: Uint8Array): Promise<number> {
  return (await PDFDocument.load(data, { updateMetadata: false })).getPageCount();
}

/**
 * Cuts one PDF per article out of an issue. Each opens with the issue's front
 * pages (cover, editorial board, contents), as every article PDF sold so far
 * does. Pages are 1-based and inclusive.
 */
export async function splitIssuePdf(
  data: Uint8Array,
  frontPages: number,
  articles: {
    startPage: number;
    endPage: number;
    title: string;
    authors: string[];
  }[],
): Promise<Uint8Array[]> {
  const source = await PDFDocument.load(data, { updateMetadata: false });
  const files: Uint8Array[] = [];
  for (const { startPage, endPage, title, authors } of articles) {
    const doc = await PDFDocument.create();
    const wanted: number[] = [];
    for (let p = 0; p < frontPages; p++) wanted.push(p);
    for (let p = startPage - 1; p < endPage; p++) wanted.push(p);
    for (const page of await doc.copyPages(source, wanted)) doc.addPage(page);
    doc.setTitle(title);
    doc.setAuthor(authors.join(", "));
    files.push(await doc.save());
  }
  return files;
}
