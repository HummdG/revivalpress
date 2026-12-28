import { getDocumentProxy } from "unpdf";
import type { ArticleType } from "@/lib/db/schema";
import { authorNotes, namesCountry, proposeAffiliation } from "./affiliations";

/**
 * Reads a complete journal issue PDF and works out where each article starts
 * and ends, with its title, authors and abstract.
 *
 * Rules, not AI: Revival Press issues all follow one Word template. Every
 * article opens with "Volume 3, Issue 3, 2026: 1-15", then title, authors and
 * "Abstract:"; every page is numbered "(12)" at the foot; and the contents
 * pages list title, authors and starting page. The openings and the contents
 * are read separately and compared, so a slip in one shows up as a warning for
 * the person reviewing rather than as a silent mistake.
 */

export type ParsedArticle = {
  type: ArticleType;
  title: string;
  authors: string[];
  /** Institution and country per author, in order; "" where unclear. */
  affiliations: string[];
  abstract: string;
  /** Printed page numbers, e.g. "16-31". */
  pages: string;
  /** 1-based pages of the PDF itself, inclusive. */
  startPage: number;
  endPage: number;
  warnings: string[];
};

export type ParsedIssue = {
  volume: number | null;
  issue: number | null;
  year: number | null;
  journalTitle: string;
  pageCount: number;
  /** Cover, editorial board and contents: pages 1..frontPages. */
  frontPages: number;
  articles: ParsedArticle[];
  warnings: string[];
};

type Line = { x: number; y: number; size: number; text: string };
type Opening = {
  page: number;
  title: string;
  authors: string[];
  abstract: string;
  printedStart: number | null;
  printedEnd: number | null;
};
type ContentsEntry = {
  lines: string[];
  printedStart: number;
  type: ArticleType;
};

const OPENING =
  /Volume\s*(\d+)\s*[,|]?\s*Issue\s*(\d+)\s*[,|]?\s*(\d{4})\s*:\s*(\d+)\s*[-–—]\s*(\d+)/i;
const FOOTER = /^Volume\s*\d+\s*,?\s*Issue\s*\d+\s*\((\d+)\)\s*\d{4}$/i;
const SECTION =
  /^(articles?|book reviews?|editorials?|case (?:notes?|comments?)|commentar(?:y|ies)|special issue.*)\s*:?$/i;
/** Superscript note marks are 8pt; footnotes and headers are 10pt. */
const NOTE_MARK_MAX = 9;
const BODY_MIN = 11;

const tidy = (s: string) =>
  s
    .replace(/[‐‑]/g, "-")
    .replace(/[­​﻿]/g, "")
    .replace(/\s+/g, " ")
    .replace(/\s+([,;:.)\]?!])/g, "$1")
    .trim();

/** Letters and digits only, so two readings of one title can be compared. */
export const fingerprint = (s: string) =>
  s
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

/** A hyphen at a line end is a real one here: Word doesn't split words. */
function joinLines(lines: string[]): string {
  return tidy(
    lines.reduce((all, line) => {
      const next = line.trim();
      return /[-‑]$/.test(all) ? all + next : `${all} ${next}`;
    }, ""),
  );
}

export function splitAuthors(text: string): string[] {
  return tidy(text)
    .replace(/[*†‡§]/g, "")
    .split(/\s*(?:,|;|\s&\s|\band\b)\s*/i)
    .map((a) => a.trim())
    .filter(Boolean);
}

type Item = { str: string; transform: number[]; height: number; width: number };

function toLines(items: Item[]): Line[] {
  const rows: { y: number; items: Item[] }[] = [];
  for (const item of items) {
    if (!item.str || (item.str.trim() && item.height <= NOTE_MARK_MAX)) continue;
    const y = item.transform[5];
    const row = rows.find((r) => Math.abs(r.y - y) <= 3);
    if (row) row.items.push(item);
    else if (item.str.trim()) rows.push({ y, items: [item] });
  }
  return rows
    .sort((a, b) => b.y - a.y)
    .map(({ y, items: row }) => {
      row.sort((a, b) => a.transform[4] - b.transform[4]);
      let text = "";
      let end = row[0].transform[4];
      for (const item of row) {
        const x = item.transform[4];
        if (x - end > 1.5 && !/\s$/.test(text) && !/^\s/.test(item.str)) {
          text += " ";
        }
        text += item.str;
        end = Math.max(end, x + item.width);
      }
      const visible = row.filter((i) => i.str.trim());
      return {
        x: visible[0]?.transform[4] ?? 0,
        y,
        size: Math.max(...visible.map((i) => i.height)),
        text: tidy(text),
      };
    })
    .filter((l) => l.text);
}

function readAbstract(pages: Line[][], page: number, fromLine: number): string {
  const collected: string[] = [];
  // Abstracts occasionally run over the page.
  for (let p = page; p < Math.min(page + 2, pages.length); p++) {
    const lines = p === page ? pages[p].slice(fromLine) : pages[p];
    for (const line of lines) {
      if (line.size < BODY_MIN) continue;
      if (/^(key\s?words?)\b/i.test(line.text)) return joinLines(collected);
      if (/^(I|1)\.?\s+INTRODUCTION/i.test(line.text)) {
        return joinLines(collected);
      }
      collected.push(line.text.replace(/^Abstract\s*[:.]?\s*/i, ""));
    }
  }
  // No "Keywords" found: the end is a guess, so leave it for a person.
  return "";
}

function readOpening(pages: Line[][], index: number): Opening | null {
  const lines = pages[index];
  const headerAt = lines.slice(0, 5).findIndex((l) => OPENING.test(l.text));
  if (headerAt < 0) return null;
  const range = OPENING.exec(lines[headerAt].text)!;

  const body = lines.slice(headerAt + 1).filter((l) => l.size >= BODY_MIN);
  const abstractAt = body.findIndex((l) => /^Abstract\b/i.test(l.text));
  const head = abstractAt >= 0 ? body.slice(0, abstractAt) : body.slice(0, 8);

  // Title and authors are separate paragraphs: a wider gap divides them.
  let split = head.length > 1 ? head.length - 1 : head.length;
  for (let i = 1; i < head.length; i++) {
    if (head[i - 1].y - head[i].y > head[i].size * 1.6) {
      split = i;
      break;
    }
  }
  return {
    page: index + 1,
    title: joinLines(head.slice(0, split).map((l) => l.text)),
    authors:
      abstractAt >= 0
        ? splitAuthors(joinLines(head.slice(split).map((l) => l.text)))
        : [],
    abstract:
      abstractAt >= 0
        ? readAbstract(pages, index, lines.indexOf(body[abstractAt]))
        : "",
    printedStart: Number(range[4]),
    printedEnd: Number(range[5]),
  };
}

function readContents(pages: Line[][], before: number): ContentsEntry[] {
  const entries: ContentsEntry[] = [];
  const first = pages
    .slice(0, before)
    .findIndex((ls) => ls.some((l) => /^(table of )?contents\s*:?$/i.test(l.text)));
  if (first < 0) return entries;

  let type: ArticleType = "article";
  let pending: string[] = [];
  for (let p = first; p < before; p++) {
    let lines = pages[p].filter((l) => !FOOTER.test(l.text));
    if (p === first) {
      const at = lines.findIndex((l) => /^(table of )?contents\s*:?$/i.test(l.text));
      lines = lines.slice(at + 1);
    }
    for (const line of lines) {
      if (line.size < BODY_MIN) continue;
      if (SECTION.test(line.text)) {
        type = /review/i.test(line.text)
          ? "book-review"
          : /editorial/i.test(line.text)
            ? "editorial"
            : "article";
        pending = [];
        continue;
      }
      const numbered = /^(.*?)[\s.]+(\d{1,4})$/.exec(line.text);
      // Page numbers sit in a right-hand column; a year inside a title doesn't.
      if (numbered && !/[[(]/.test(line.text) && !/^(19|20)\d\d$/.test(numbered[2])) {
        pending.push(numbered[1]);
        entries.push({ lines: pending, printedStart: Number(numbered[2]), type });
        pending = [];
      } else {
        pending.push(line.text);
      }
    }
  }
  return entries;
}

/** Uses the opening's title to find where title ends and authors begin. */
function splitEntry(entry: ContentsEntry, title: string) {
  const target = fingerprint(title);
  for (let n = entry.lines.length - 1; n > 0; n--) {
    if (fingerprint(joinLines(entry.lines.slice(0, n))) === target) {
      return {
        exact: true,
        title: joinLines(entry.lines.slice(0, n)),
        authors: splitAuthors(joinLines(entry.lines.slice(n))),
      };
    }
  }
  return {
    exact: false,
    title: joinLines(entry.lines.slice(0, -1)),
    authors: splitAuthors(entry.lines.at(-1) ?? ""),
  };
}

/**
 * Contents pages list a review as a full citation. Where the book's author and
 * publisher can be told apart from its title they are dropped, to match the
 * reviews already on the site: "Book Review: The Taliban Courts in ...".
 */
function reviewTitle(raw: string): string {
  let name = raw
    .replace(/^book review\s*[:.-]?\s*/i, "")
    .replace(/\s*\[[^\]]*(?:\d{4}|pp|ISBN).*$/i, "");
  // ", Oxford: Oxford University Press 2023, iv + 296 pp, ISBN ..."
  name = name.replace(
    /,\s*[^,:]+(?::\s*[^,:]*)?,?\s*(?:[^,]{0,20},\s*)?(?:19|20)\d\d,.*\bpp\b.*$/,
    "",
  );
  name = name.replace(/,\s*[^,]+\((?:eds?|trans)\.?\).*$/i, "");
  // "Adam Baczko, The Taliban Courts" / "Youcef L. Soufi. The Rise of ..."
  const byline =
    /^((?:\p{Lu}[\p{L}'’-]*\.?\s+){1,4}\p{Lu}[\p{L}'’-]+)[.,]\s+(?=\p{Lu})(.{12,})$/u.exec(name);
  if (byline) name = byline[2];
  return `Book Review: ${name.replace(/[\s.,]+$/, "")}`;
}

const sameAuthors = (a: string[], b: string[]) =>
  fingerprint(a.join("")) === fingerprint(b.join(""));

export async function parseIssuePdf(data: Uint8Array): Promise<ParsedIssue> {
  const doc = await getDocumentProxy(data);
  const pages: Line[][] = [];
  const notesOn = new Map<number, string[]>();
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const { items } = await page.getTextContent();
    pages.push(toLines(items as Item[]));
    if (readOpening(pages, n - 1)) notesOn.set(n, authorNotes(items as Item[]));
    page.cleanup();
  }
  const pageCount = doc.numPages;
  await doc.loadingTask.destroy();

  const warnings: string[] = [];
  const openings = pages
    .map((_, i) => readOpening(pages, i))
    .filter((o): o is Opening => o !== null);

  // Printed page number -> PDF page, from the "(12)" at the foot of each page.
  const printed = new Map<number, number>();
  pages.forEach((lines, i) => {
    for (const line of lines.slice(-3)) {
      const m = FOOTER.exec(line.text);
      if (m && !printed.has(Number(m[1]))) printed.set(Number(m[1]), i + 1);
    }
  });

  const firstArticle = openings[0]?.page ?? printed.get(1) ?? pageCount + 1;
  const contents = readContents(pages, firstArticle - 1);
  const unused = new Set(contents);

  const drafts = openings.map((o) => {
    const notes: string[] = [];
    const target = fingerprint(o.title);
    const entry =
      [...unused].find((e) => printed.get(e.printedStart) === o.page) ??
      [...unused].find(
        (e) => target && fingerprint(e.lines.join(" ")).startsWith(target),
      );
    if (!entry) {
      notes.push("Not found in the contents page. Check the title and authors.");
      return { ...o, type: "article" as ArticleType, notes };
    }
    unused.delete(entry);

    const listed = splitEntry(entry, o.title);
    let { title, authors } = o;
    if (entry.type === "book-review") {
      title = reviewTitle(listed.title);
      authors = listed.authors;
      notes.push("Book review: check that the title is the book's title.");
    } else if (listed.exact) {
      title = o.title;
      if (!sameAuthors(listed.authors, authors)) {
        if (authors.length) {
          notes.push(
            `The contents page lists the authors as "${listed.authors.join(", ")}", ` +
              `the article as "${authors.join(", ")}".`,
          );
        }
        authors = listed.authors;
      } else if (listed.authors.length > authors.length) {
        // On the article itself the commas are often superscript, lost along
        // with the note marks they sit between.
        authors = listed.authors;
      }
    } else {
      notes.push(
        `The contents page words this differently: "${joinLines(entry.lines)}".`,
      );
      if (!title) title = listed.title;
      if (!authors.length) authors = listed.authors;
    }
    const type: ArticleType =
      entry.type === "article" && /^(editorial|introduction to the special issue)\b/i.test(title)
        ? "editorial"
        : entry.type;
    return { ...o, title, authors, type, notes };
  });

  // Listed in the contents, but no recognisable opening page.
  for (const entry of unused) {
    const page = printed.get(entry.printedStart);
    const listed = splitEntry(entry, "");
    if (!page) {
      warnings.push(
        `The contents page lists "${listed.title}" on page ${entry.printedStart}, ` +
          `but that page could not be found.`,
      );
      continue;
    }
    drafts.push({
      page,
      title: entry.type === "book-review" ? reviewTitle(listed.title) : listed.title,
      authors: listed.authors,
      abstract: "",
      printedStart: entry.printedStart,
      printedEnd: null,
      type: entry.type,
      notes: [
        "Found through the contents page only. Check the title, authors and first page.",
      ],
    });
  }
  drafts.sort((a, b) => a.page - b.page);

  const printedAt = new Map([...printed].map(([num, page]) => [page, num]));
  const articles = drafts.map((d, i): ParsedArticle => {
    const endPage = Math.max(d.page, (drafts[i + 1]?.page ?? pageCount + 1) - 1);
    const notes = [...d.notes];
    const from = printedAt.get(d.page) ?? d.printedStart;
    const to = printedAt.get(endPage) ?? d.printedEnd;
    if (!d.title) notes.push("No title found.");
    if (!d.authors.length) notes.push("No authors found.");
    const people = notesOn.get(d.page) ?? [];
    // Matched by order, so only when there is one note for each author.
    const affiliations =
      people.length === d.authors.length ? people.map(proposeAffiliation) : [];
    if (d.authors.length && (!affiliations.length || !affiliations.every(namesCountry))) {
      notes.push(
        "An author's institution or country is missing. Check the notes at the foot of the first page.",
      );
    }
    if (d.type === "article" && !d.abstract) {
      notes.push("No abstract found. Add one if the article has it.");
    }
    return {
      type: d.type,
      title: d.title,
      authors: d.authors,
      affiliations,
      abstract: d.abstract,
      pages: from && to ? `${from}-${to}` : "",
      startPage: d.page,
      endPage,
      warnings: notes,
    };
  });

  const cover = pages
    .slice(0, 2)
    .flatMap((ls) => ls.map((l) => l.text))
    .join(" ");
  const stamp =
    /Volume\s*(\d+)\D{0,5}Issue\s*(\d+)\D{0,5}(\d{4})/i.exec(cover) ??
    (openings[0]
      ? OPENING.exec(
          pages[openings[0].page - 1].map((l) => l.text).join(" "),
        )
      : null);

  if (!articles.length) {
    warnings.push(
      "No articles were recognised. The PDF may be a scan, or use a different layout.",
    );
  }
  return {
    volume: stamp ? Number(stamp[1]) : null,
    issue: stamp ? Number(stamp[2]) : null,
    year: stamp ? Number(stamp[3]) : null,
    journalTitle: pages[0]?.[0]?.text ?? "",
    pageCount,
    frontPages: Math.max(0, (articles[0]?.startPage ?? 1) - 1),
    articles,
    warnings,
  };
}
