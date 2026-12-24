import "server-only";
import { unstable_cache } from "next/cache";
import { asc, desc, eq } from "drizzle-orm";
import { db, schema } from "../db/client";
import { tags, CONTENT_REVALIDATE_SECONDS } from "../cache-tags";
import { articlePath, bookPath, issuePath, journalPath } from "../urls";
import { issueLabel } from "../content-types";
import { toHay } from "./query";
import type { SearchCorpus, SearchField, SearchRecord } from "./types";

/**
 * Every searchable thing on the public site, as one flat list.
 *
 * Publications only: journals, issues, articles and books. Editors and prize
 * winners are not searched.
 *
 * Metadata only: titles, authors, abstracts, overviews. Article and issue
 * PDFs are never read, so a snippet can never show paywalled text.
 *
 * Only journals with `published = true` are included, with their issues and
 * articles. The corpus is cached under the single `search` tag,
 * which every content change in src/lib/admin/revalidate.ts bumps — with the
 * same hard/soft mode, so a deleted or unpublished item leaves results as
 * promptly as it leaves its page.
 */

/** How much a match in each kind of text counts. */
const W = { title: 8, name: 6, sub: 3, body: 1 } as const;

const field = (w: number, ...texts: (string | null | undefined)[]): SearchField[] => {
  const text = texts.filter(Boolean).join(" ");
  return text ? [{ w, hay: toHay(text) }] : [];
};

const firstYear = (s: string | null | undefined) => {
  const m = s ? /\b(1[89]|20)\d{2}\b/.exec(s) : null;
  return m ? Number(m[0]) : undefined;
};

const list = (names: string[] | null | undefined) =>
  names && names.length ? names.join(", ") : undefined;

async function build(): Promise<SearchCorpus> {
  const published = eq(schema.journals.published, true);

  const [journalRows, issueRows, articleRows, bookRows] =
    await Promise.all([
      db
        .select()
        .from(schema.journals)
        .where(published)
        .orderBy(asc(schema.journals.position)),
      db
        .select({ i: schema.issues, j: schema.journals })
        .from(schema.issues)
        .innerJoin(schema.journals, eq(schema.issues.journalSlug, schema.journals.slug))
        .where(published)
        .orderBy(
          asc(schema.journals.position),
          desc(schema.issues.year),
          desc(schema.issues.volume),
          desc(schema.issues.issue),
        ),
      db
        .select({ a: schema.articles, i: schema.issues, j: schema.journals })
        .from(schema.articles)
        .innerJoin(schema.issues, eq(schema.articles.issueId, schema.issues.id))
        .innerJoin(schema.journals, eq(schema.issues.journalSlug, schema.journals.slug))
        .where(published)
        .orderBy(
          asc(schema.journals.position),
          desc(schema.issues.year),
          desc(schema.issues.volume),
          desc(schema.issues.issue),
          asc(schema.articles.position),
        ),
      db
        .select()
        .from(schema.books)
        .orderBy(desc(schema.books.featured), asc(schema.books.position)),
    ]);

  const records: SearchRecord[] = [];
  // `ownTitle`: the record's own name, when its displayed title carries
  // something else (an issue's title starts with its journal's), so typing
  // a journal's name does not lift every one of its issues to the top.
  const add = (
    r: Omit<SearchRecord, "order" | "titleHay">,
    ownTitle: string = r.title,
  ) => records.push({ ...r, titleHay: toHay(ownTitle), order: records.length });

  for (const a of articleRows) {
    const label = issueLabel(a.i);
    add({
      kind: "article",
      id: a.a.id,
      title: a.a.title,
      href: articlePath(a.j.urlCode, a.i.slug, a.a.slug),
      where: `${a.j.title} · ${label} · ${a.i.year}`,
      byline: list(a.a.authors),
      snippetSource: a.a.abstract ?? undefined,
      fields: [
        ...field(W.title, a.a.title),
        ...field(W.name, ...a.a.authors),
        ...field(W.sub, a.a.doi, a.j.shortCode),
        ...field(W.body, a.a.abstract),
      ],
      journal: a.j.urlCode,
      year: a.i.year,
      articleType: a.a.type,
      access: a.a.accessLevel,
    });
  }

  for (const { i, j } of issueRows) {
    const label = issueLabel(i);
    add({
      kind: "issue",
      id: i.id,
      title: i.title ? `${label}: ${i.title}` : `${j.title}, ${label}`,
      href: issuePath(j.urlCode, i.slug),
      where: `${j.title} · ${i.year}`,
      snippetSource: i.themeBlurb ?? undefined,
      fields: [
        ...field(W.title, i.title, label, `volume ${i.volume} issue ${i.issue}`),
        ...field(W.sub, j.title, j.shortCode, String(i.year)),
        ...field(W.body, i.themeBlurb),
      ],
      journal: j.urlCode,
      year: i.year,
    }, i.title ? `${label}: ${i.title}` : label);
  }

  for (const j of journalRows) {
    add({
      kind: "journal",
      id: j.slug,
      title: j.title,
      href: journalPath(j.urlCode),
      where: j.tagline,
      snippetSource: j.about[0],
      fields: [
        ...field(W.title, j.title, j.shortCode),
        ...field(W.sub, j.tagline, j.printIssn, j.onlineIssn),
        ...field(W.body, ...j.scope, ...j.about),
      ],
      journal: j.urlCode,
    });
  }

  for (const b of bookRows) {
    const people = [...(b.authors ?? []), ...(b.editors ?? [])];
    const contents = (b.contents ?? []).flatMap((c) => [c.title, c.authors]);
    add({
      kind: "book",
      id: b.slug,
      title: b.subtitle ? `${b.title}: ${b.subtitle}` : b.title,
      href: bookPath(b.slug),
      where: ["Book", b.series, b.status === "forthcoming" ? "Forthcoming" : firstYear(b.publishedAt)]
        .filter(Boolean)
        .join(" · "),
      byline: list(b.authors) ?? (b.editors?.length ? `Edited by ${list(b.editors)}` : undefined),
      snippetSource: b.overview,
      fields: [
        ...field(W.title, b.title),
        ...field(W.name, ...people),
        ...field(W.sub, b.subtitle, b.series, b.isbnEbook, b.isbnPrint),
        ...field(W.body, b.overview, ...contents),
      ],
      year: firstYear(b.publishedAt),
    });
  }

  return {
    records,
    journals: journalRows.map((j) => ({
      code: j.urlCode,
      title: j.title,
      shortCode: j.shortCode,
    })),
  };
}

export const getSearchCorpus = (): Promise<SearchCorpus> =>
  unstable_cache(build, ["search-corpus", "v2"], {
    tags: [tags.search()],
    revalidate: CONTENT_REVALIDATE_SECONDS,
  })();
