import { eq } from "drizzle-orm";
import { db, pool, schema } from "./db";
import { shortArticleSlug } from "../src/lib/urls";
import { uniqueSlug } from "../src/lib/admin/form";

import { journals } from "../src/content/journals";
import { issues, issueSlug } from "../src/content/issues";
import { articles } from "../src/content/articles";
import { books } from "../src/content/books";
import { editors } from "../src/content/editorial-team";
import { editorialTeam } from "../src/content/editorial-team-featured";
import { prizeMeta, prizeWinners } from "../src/content/prize";
import { site } from "../src/content/site";
import { authorInfo } from "../src/content/pages/author-info";
import { journalGuidelines } from "../src/content/pages/journal-guidelines";

/**
 * One-time import of src/content/* into Postgres.
 *
 *   npm run db:seed
 *
 * THE RULE THAT MATTERS: this imports the already-parsed `articles` and
 * `editors` exports, never the `raw` arrays, and never re-implements
 * slugify(). Article slugs are slugify(title).slice(0, 80) computed at module
 * load, and editor ids are `${journalSlug}-${slug(name)}`. Those are live
 * URLs. Recomputing them here — with the diacritic strip and the 80-char
 * truncation — is the fastest way to silently break 23 article URLs.
 *
 * Re-runnable: every insert upserts on its natural key. That also means it
 * will overwrite anything edited in the admin UI, so it refuses to run against
 * production without SEED_FORCE=1.
 */

// Counts as scraped from the live revivalpress.co.uk. These are assertions,
// not documentation: if src/content stops matching them the seed stops rather
// than quietly importing a partial catalogue.
const EXPECTED = {
  journals: 2,
  issues: 14,
  articles: 117,
  books: 2,
  editors: 69,
  featuredEditors: 3,
  prizeWinners: 1,
  authorInfoSections: 5,
};

function tierFor(shortCode: string) {
  if (shortCode === "LTIMS") return "ltims" as const;
  if (shortCode === "IILGA") return "iilga" as const;
  return null;
}

async function main() {
  if (process.env.NODE_ENV === "production" && !process.env.SEED_FORCE) {
    throw new Error(
      "Refusing to seed with NODE_ENV=production — this overwrites admin " +
        "edits. Set SEED_FORCE=1 if that is genuinely what you want.",
    );
  }

  // Check the source data before writing anything.
  assertEqual("journals", journals.length, EXPECTED.journals);
  assertEqual("issues", issues.length, EXPECTED.issues);
  assertEqual("articles", articles.length, EXPECTED.articles);
  assertEqual("books", books.length, EXPECTED.books);
  assertEqual("editors", editors.length, EXPECTED.editors);
  assertEqual("featuredEditors", editorialTeam.length, EXPECTED.featuredEditors);
  assertEqual("prizeWinners", prizeWinners.length, EXPECTED.prizeWinners);
  assertEqual(
    "authorInfo.sections",
    authorInfo.sections.length,
    EXPECTED.authorInfoSections,
  );

  await db.transaction(async (tx) => {
    // --- journals ---
    for (const [i, j] of journals.entries()) {
      const values = {
        slug: j.slug,
        shortCode: j.shortCode,
        title: j.title,
        tagline: j.tagline,
        printIssn: j.printIssn ?? null,
        onlineIssn: j.onlineIssn ?? null,
        frequency: j.frequency ?? null,
        established: j.established ?? null,
        scope: [...j.scope],
        about: [...j.about],
        submissionWordMin: j.submissionWordRange?.[0] ?? null,
        submissionWordMax: j.submissionWordRange?.[1] ?? null,
        contactName: j.contactName,
        contactEmail: j.contactEmail,
        heroImagePath: j.heroImagePath ?? null,
        subscriptionTier: tierFor(j.shortCode),
        published: true,
        position: i,
        updatedAt: new Date(),
      };
      // urlCode is set once, on insert: it is part of every live address.
      await tx
        .insert(schema.journals)
        .values({ ...values, urlCode: j.shortCode.toLowerCase() })
        .onConflictDoUpdate({ target: schema.journals.slug, set: values });
    }
    log("journals", journals.length);

    // --- issues --- (pdfPath deliberately not carried over: /pdfs/* never
    // existed on disk. PDFs arrive via admin upload into the private bucket.)
    for (const [i, iss] of issues.entries()) {
      const values = {
        id: iss.id,
        journalSlug: iss.journalSlug,
        slug: issueSlug(iss),
        volume: iss.volume,
        issue: iss.issue,
        year: iss.year,
        publishedAt: iss.publishedAt ?? null,
        title: iss.title ?? null,
        themeBlurb: iss.themeBlurb ?? null,
        pdfSizeKb: iss.pdfSizeKb ?? null,
        coverImagePath: iss.coverImagePath ?? null,
        available: iss.available,
        position: i,
        updatedAt: new Date(),
      };
      await tx
        .insert(schema.issues)
        .values(values)
        .onConflictDoUpdate({ target: schema.issues.id, set: values });
    }
    log("issues", issues.length);

    // --- articles ---
    // The parsed export's slug was the article's address on the first import.
    // A new row gets the short slug, with that one kept in previousSlugs so it
    // redirects. An existing row keeps its slug and history: they are live
    // URLs, and an upsert must never move them.
    let articleIndex = 0;
    let lastIssueId = "";
    let takenInIssue = new Set<string>();
    for (const a of articles) {
      if (a.issueId !== lastIssueId) {
        articleIndex = 0;
        lastIssueId = a.issueId;
        takenInIssue = new Set(
          articles.filter((x) => x.issueId === a.issueId).map((x) => x.slug),
        );
      }
      takenInIssue.delete(a.slug); // its own old slug is no clash
      const slug = uniqueSlug(shortArticleSlug(a.title), takenInIssue);
      takenInIssue.add(a.slug);
      takenInIssue.add(slug);
      const values = {
        id: a.id,
        issueId: a.issueId,
        title: a.title,
        authors: [...a.authors],
        abstract: a.abstract ?? null,
        pages: a.pages ?? null,
        doi: a.doi ?? null,
        type: a.type,
        accessLevel: a.accessLevel,
        position: articleIndex++,
        updatedAt: new Date(),
      };
      await tx
        .insert(schema.articles)
        .values({
          ...values,
          slug,
          previousSlugs: slug === a.slug ? [] : [a.slug],
        })
        .onConflictDoUpdate({ target: schema.articles.id, set: values });
    }
    log("articles", articles.length);

    // --- books --- (featured replaces the homepage's books[0])
    for (const [i, b] of books.entries()) {
      const values = {
        slug: b.slug,
        title: b.title,
        subtitle: b.subtitle ?? null,
        editors: b.editors ? [...b.editors] : null,
        authors: b.authors ? [...b.authors] : null,
        isbnEbook: b.isbnEbook ?? null,
        isbnPrint: b.isbnPrint ?? null,
        pricePounds: b.pricePounds ?? null,
        buyUrl: b.buyUrl ?? null,
        pages: b.pages ?? null,
        publishedAt: b.publishedAt ?? null,
        series: b.series ?? null,
        overview: b.overview,
        contents: b.contents ?? null,
        editorBios: b.editorBios ?? null,
        coverImagePath: b.coverImagePath ?? null,
        status: b.status,
        featured: i === 0,
        position: i,
        updatedAt: new Date(),
      };
      await tx
        .insert(schema.books)
        .values(values)
        .onConflictDoUpdate({ target: schema.books.slug, set: values });
    }
    log("books", books.length);

    // --- editors --- (id taken verbatim; position preserves within-role order)
    for (const [i, e] of editors.entries()) {
      const values = {
        id: e.id,
        journalSlug: e.journalSlug,
        name: e.name,
        honorific: e.honorific ?? null,
        title: e.title ?? null,
        affiliation: e.affiliation,
        country: e.country ?? null,
        role: e.role,
        bio: e.bio ?? null,
        photoPath: e.photoPath ?? null,
        position: i,
      };
      await tx
        .insert(schema.editors)
        .values(values)
        .onConflictDoUpdate({ target: schema.editors.id, set: values });
    }
    log("editors", editors.length);

    // --- featured editors (/editorial-team) ---
    await tx.delete(schema.featuredEditors);
    await tx.insert(schema.featuredEditors).values(
      editorialTeam.map((e, i) => ({
        name: e.name,
        role: e.role,
        affiliation: e.affiliation,
        position: i,
      })),
    );
    log("featured editors", editorialTeam.length);

    // --- prize ---
    const prizeMetaValues = {
      id: "default",
      name: prizeMeta.name,
      awardedBy: prizeMeta.awardedBy,
      announcedIn: prizeMeta.announcedIn,
      description: [...prizeMeta.description],
    };
    await tx
      .insert(schema.prizeMeta)
      .values(prizeMetaValues)
      .onConflictDoUpdate({
        target: schema.prizeMeta.id,
        set: prizeMetaValues,
      });

    for (const [i, w] of prizeWinners.entries()) {
      let articleId: string | null = null;
      if (w.articleSlug) {
        const [match] = await tx
          .select({ id: schema.articles.id })
          .from(schema.articles)
          .where(eq(schema.articles.slug, w.articleSlug))
          .limit(1);
        if (!match) {
          // Loud on purpose: the prize page currently hand-builds this URL,
          // so a stale slug would 404 silently.
          throw new Error(
            `Prize winner ${w.year}: no article with slug "${w.articleSlug}".`,
          );
        }
        articleId = match.id;
      }
      const values = {
        year: w.year,
        authors: [...w.authors],
        articleTitle: w.articleTitle,
        citation: w.citation,
        articleId,
        position: i,
      };
      await tx
        .insert(schema.prizeWinners)
        .values(values)
        .onConflictDoUpdate({ target: schema.prizeWinners.year, set: values });
    }
    log("prize winners", prizeWinners.length);

    // --- site settings ---
    const siteValues = {
      id: "default",
      name: site.name,
      legalName: site.legalName,
      url: site.url,
      tagline: site.tagline,
      mission: [...site.mission],
      contactSubmissions: site.contact.submissions,
    };
    await tx
      .insert(schema.siteSettings)
      .values(siteValues)
      .onConflictDoUpdate({ target: schema.siteSettings.id, set: siteValues });

    // --- author-info page ---
    await tx
      .insert(schema.pages)
      .values({ key: "author-info", intro: authorInfo.intro })
      .onConflictDoUpdate({
        target: schema.pages.key,
        set: { intro: authorInfo.intro },
      });
    await tx
      .delete(schema.pageSections)
      .where(eq(schema.pageSections.pageKey, "author-info"));
    await tx.insert(schema.pageSections).values(
      authorInfo.sections.map((s, i) => ({
        pageKey: "author-info",
        heading: s.heading,
        body: [...s.body],
        position: i,
      })),
    );
    log("author-info sections", authorInfo.sections.length);

    // --- journal author guidelines page ---
    await tx
      .insert(schema.pages)
      .values({ key: "journal-guidelines", intro: "" })
      .onConflictDoNothing({ target: schema.pages.key });
    await tx
      .delete(schema.pageSections)
      .where(eq(schema.pageSections.pageKey, "journal-guidelines"));
    await tx.insert(schema.pageSections).values(
      journalGuidelines.map((s, i) => ({
        pageKey: "journal-guidelines",
        heading: s.heading,
        body: [...s.body],
        attachments: s.attachments ?? [],
        position: i,
      })),
    );
    log("journal-guidelines sections", journalGuidelines.length);
  });

  await verifyCounts();
  console.log("\nSeed complete.");
}

function log(label: string, n: number) {
  console.log(`  seeded ${String(n).padStart(3)} ${label}`);
}

function assertEqual(label: string, actual: number, expected: number) {
  if (actual !== expected) {
    throw new Error(
      `Expected ${expected} ${label} in src/content, found ${actual}. ` +
        `If the content genuinely changed, update EXPECTED in this script.`,
    );
  }
}

/** Reads back what actually landed, rather than trusting the writes. */
async function verifyCounts() {
  const rows = await Promise.all([
    db.select().from(schema.journals),
    db.select().from(schema.issues),
    db.select().from(schema.articles),
    db.select().from(schema.books),
    db.select().from(schema.editors),
    db.select().from(schema.featuredEditors),
    db.select().from(schema.prizeWinners),
  ]);
  const [j, i, a, b, e, f, p] = rows.map((r) => r.length);
  console.log("\nIn database:");
  console.table({
    journals: j,
    issues: i,
    articles: a,
    books: b,
    editors: e,
    featuredEditors: f,
    prizeWinners: p,
  });
  assertEqual("journals in db", j, EXPECTED.journals);
  assertEqual("issues in db", i, EXPECTED.issues);
  assertEqual("articles in db", a, EXPECTED.articles);
  assertEqual("books in db", b, EXPECTED.books);
  assertEqual("editors in db", e, EXPECTED.editors);
  assertEqual("featured editors in db", f, EXPECTED.featuredEditors);
  assertEqual("prize winners in db", p, EXPECTED.prizeWinners);
}

main()
  .catch((err) => {
    console.error("\nSeed failed:", err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
