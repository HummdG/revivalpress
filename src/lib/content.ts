import "server-only";
import { unstable_cache } from "next/cache";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { db, schema } from "./db/client";
import { tags, CONTENT_REVALIDATE_SECONDS } from "./cache-tags";
import { articlePath } from "./urls";
import type {
  Journal,
  Issue,
  Article,
  Book,
  Editor,
  FeaturedEditor,
  PrizeMeta,
  PrizeWinner,
  SiteSettings,
  PageContent,
} from "./content-types";
import type { EditorRole } from "./db/schema";

export * from "./content-types";

/**
 * Public content reads.
 *
 * Every getter is wrapped in unstable_cache with tags, so admin edits
 * invalidate precisely what they changed (see src/lib/admin/revalidate.ts).
 * `unstable_cache` is soft-deprecated in favour of the `use cache` directive,
 * but that requires cacheComponents, which this project deliberately does not
 * enable — turning it on removes `export const dynamic`/`revalidate` from
 * every route and is a separate migration. Centralising every call here keeps
 * that door open.
 *
 * Admin screens must NOT read through this module — they use
 * src/lib/admin/queries.ts, which is uncached, so an editor always sees their
 * own writes immediately.
 *
 * ORDER BY is not optional anywhere below. Ordering is load-bearing on this
 * site (featured book, numbered article TOC, editors within a role) and it
 * used to come from array position in the TypeScript modules.
 */

/** Prefers an uploaded R2 asset, falls back to the original /images path. */
function resolveImage(
  path: string | null,
  assetKey: string | null | undefined,
): string | undefined {
  if (assetKey) {
    const base = process.env.R2_PUBLIC_BASE_URL;
    if (base) return `${base.replace(/\/$/, "")}/${assetKey}`;
  }
  return path ?? undefined;
}

const undef = <T,>(v: T | null): T | undefined => v ?? undefined;

// --- Site ----------------------------------------------------------------

export const getSite = (): Promise<SiteSettings> =>
  unstable_cache(
    async () => {
      const [row] = await db
        .select()
        .from(schema.siteSettings)
        .where(eq(schema.siteSettings.id, "default"))
        .limit(1);
      if (!row) throw new Error("site_setting row is missing — run npm run db:seed");
      return {
        name: row.name,
        legalName: row.legalName,
        url: row.url,
        tagline: row.tagline,
        mission: row.mission,
        contact: { submissions: row.contactSubmissions },
      };
    },
    ["site"],
    { tags: [tags.site()], revalidate: CONTENT_REVALIDATE_SECONDS },
  )();

// --- Journals ------------------------------------------------------------

export const getJournals = (): Promise<Journal[]> =>
  unstable_cache(
    async () => {
      const rows = await db
        .select({ j: schema.journals, assetKey: schema.assets.key })
        .from(schema.journals)
        .leftJoin(schema.assets, eq(schema.journals.heroImageAssetId, schema.assets.id))
        .where(eq(schema.journals.published, true))
        .orderBy(asc(schema.journals.position));
      return rows.map(({ j, assetKey }) => toJournal(j, assetKey));
    },
    // "v2": the Journal shape gained `code`. A new key, so no entry cached
    // before that change (without it) can be served to code that needs it.
    ["journals", "v2"],
    { tags: [tags.journals()], revalidate: CONTENT_REVALIDATE_SECONDS },
  )();

export const getJournal = (slug: string): Promise<Journal | undefined> =>
  unstable_cache(
    async () => {
      const [row] = await db
        .select({ j: schema.journals, assetKey: schema.assets.key })
        .from(schema.journals)
        .leftJoin(schema.assets, eq(schema.journals.heroImageAssetId, schema.assets.id))
        .where(eq(schema.journals.slug, slug))
        .limit(1);
      return row ? toJournal(row.j, row.assetKey) : undefined;
    },
    ["journal", "v2", slug],
    {
      tags: [tags.journals(), tags.journal(slug)],
      revalidate: CONTENT_REVALIDATE_SECONDS,
    },
  )();

/** The journal at /journals/<code>. */
export const getJournalByCode = (code: string): Promise<Journal | undefined> =>
  unstable_cache(
    async () => {
      const [row] = await db
        .select({ j: schema.journals, assetKey: schema.assets.key })
        .from(schema.journals)
        .leftJoin(schema.assets, eq(schema.journals.heroImageAssetId, schema.assets.id))
        .where(eq(schema.journals.urlCode, code))
        .limit(1);
      return row ? toJournal(row.j, row.assetKey) : undefined;
    },
    ["journal-by-code", code],
    { tags: [tags.journals()], revalidate: CONTENT_REVALIDATE_SECONDS },
  )();

export async function getJournalBySlugOrThrow(slug: string): Promise<Journal> {
  const j = await getJournal(slug);
  if (!j) throw new Error(`Unknown journal: ${slug}`);
  return j;
}

function toJournal(
  j: typeof schema.journals.$inferSelect,
  assetKey: string | null,
): Journal {
  return {
    slug: j.slug,
    code: j.urlCode,
    shortCode: j.shortCode,
    title: j.title,
    tagline: j.tagline,
    printIssn: undef(j.printIssn),
    onlineIssn: undef(j.onlineIssn),
    frequency: undef(j.frequency),
    established: undef(j.established),
    scope: j.scope,
    about: j.about,
    submissionWordRange:
      j.submissionWordMin != null && j.submissionWordMax != null
        ? [j.submissionWordMin, j.submissionWordMax]
        : undefined,
    contactName: j.contactName,
    contactEmail: j.contactEmail,
    heroImagePath: resolveImage(j.heroImagePath, assetKey),
    subscriptionTier: undef(j.subscriptionTier),
  };
}

// --- Issues --------------------------------------------------------------

function toIssue(
  i: typeof schema.issues.$inferSelect,
  coverKey: string | null,
): Issue {
  return {
    id: i.id,
    journalSlug: i.journalSlug,
    slug: i.slug,
    volume: i.volume,
    issue: i.issue,
    year: i.year,
    publishedAt: undef(i.publishedAt),
    title: undef(i.title),
    themeBlurb: undef(i.themeBlurb),
    hasPdf: i.pdfAssetId != null,
    pdfSizeKb: undef(i.pdfSizeKb),
    available: i.available,
    coverImagePath: resolveImage(i.coverImagePath, coverKey),
  };
}

/** Newest first — matches the sort the TypeScript module applied at load. */
export const getIssuesForJournal = (journalSlug: string): Promise<Issue[]> =>
  unstable_cache(
    async () => {
      const rows = await db
        .select({ i: schema.issues, coverKey: schema.assets.key })
        .from(schema.issues)
        .leftJoin(schema.assets, eq(schema.issues.coverImageAssetId, schema.assets.id))
        .where(eq(schema.issues.journalSlug, journalSlug))
        .orderBy(
          desc(schema.issues.year),
          desc(schema.issues.volume),
          desc(schema.issues.issue),
        );
      return rows.map(({ i, coverKey }) => toIssue(i, coverKey));
    },
    ["issues", journalSlug],
    {
      tags: [tags.issues(journalSlug)],
      revalidate: CONTENT_REVALIDATE_SECONDS,
    },
  )();

export async function getLatestIssue(
  journalSlug: string,
): Promise<Issue | undefined> {
  return (await getIssuesForJournal(journalSlug))[0];
}

export const getAllIssues = (): Promise<Issue[]> =>
  unstable_cache(
    async () => {
      const rows = await db
        .select({ i: schema.issues, coverKey: schema.assets.key })
        .from(schema.issues)
        .leftJoin(schema.assets, eq(schema.issues.coverImageAssetId, schema.assets.id))
        .orderBy(
          desc(schema.issues.year),
          desc(schema.issues.volume),
          desc(schema.issues.issue),
        );
      return rows.map(({ i, coverKey }) => toIssue(i, coverKey));
    },
    ["issues-all"],
    { tags: [tags.journals()], revalidate: CONTENT_REVALIDATE_SECONDS },
  )();

export const findIssueBySlug = (
  journalSlug: string,
  slug: string,
): Promise<Issue | undefined> =>
  unstable_cache(
    async () => {
      const [row] = await db
        .select({ i: schema.issues, coverKey: schema.assets.key })
        .from(schema.issues)
        .leftJoin(schema.assets, eq(schema.issues.coverImageAssetId, schema.assets.id))
        .where(
          and(
            eq(schema.issues.journalSlug, journalSlug),
            eq(schema.issues.slug, slug),
          ),
        )
        .limit(1);
      return row ? toIssue(row.i, row.coverKey) : undefined;
    },
    ["issue-by-slug", journalSlug, slug],
    {
      tags: [tags.issues(journalSlug)],
      revalidate: CONTENT_REVALIDATE_SECONDS,
    },
  )();

export const findIssueById = (id: string): Promise<Issue | undefined> =>
  unstable_cache(
    async () => {
      const [row] = await db
        .select({ i: schema.issues, coverKey: schema.assets.key })
        .from(schema.issues)
        .leftJoin(schema.assets, eq(schema.issues.coverImageAssetId, schema.assets.id))
        .where(eq(schema.issues.id, id))
        .limit(1);
      return row ? toIssue(row.i, row.coverKey) : undefined;
    },
    ["issue-by-id", id],
    { tags: [tags.issue(id)], revalidate: CONTENT_REVALIDATE_SECONDS },
  )();

// --- Articles ------------------------------------------------------------

function toArticle(a: typeof schema.articles.$inferSelect): Article {
  return {
    id: a.id,
    slug: a.slug,
    issueId: a.issueId,
    title: a.title,
    authors: a.authors,
    affiliations: a.affiliations,
    abstract: undef(a.abstract),
    pages: undef(a.pages),
    doi: undef(a.doi),
    type: a.type,
    accessLevel: a.accessLevel,
    hasPdf: a.pdfAssetId != null,
  };
}

export const getArticlesForIssue = (issueId: string): Promise<Article[]> =>
  unstable_cache(
    async () => {
      const rows = await db
        .select()
        .from(schema.articles)
        .where(eq(schema.articles.issueId, issueId))
        .orderBy(asc(schema.articles.position));
      return rows.map(toArticle);
    },
    ["articles", "v2", issueId],
    { tags: [tags.articles(issueId)], revalidate: CONTENT_REVALIDATE_SECONDS },
  )();

export const findArticleBySlug = (
  issueId: string,
  slug: string,
): Promise<Article | undefined> =>
  unstable_cache(
    async () => {
      const [row] = await db
        .select()
        .from(schema.articles)
        .where(
          and(
            eq(schema.articles.issueId, issueId),
            eq(schema.articles.slug, slug),
          ),
        )
        .limit(1);
      return row ? toArticle(row) : undefined;
    },
    ["article", "v2", issueId, slug],
    { tags: [tags.articles(issueId)], revalidate: CONTENT_REVALIDATE_SECONDS },
  )();

/**
 * The article that used to live at `slug`, for redirecting an old address.
 * Uncached: only old links reach it, and a stale miss here would 404 a
 * citation.
 */
export async function findArticleByPreviousSlug(
  issueId: string,
  slug: string,
): Promise<Article | undefined> {
  const [row] = await db
    .select()
    .from(schema.articles)
    .where(
      and(
        eq(schema.articles.issueId, issueId),
        sql`${schema.articles.previousSlugs} @> ${JSON.stringify([slug])}::jsonb`,
      ),
    )
    .limit(1);
  return row ? toArticle(row) : undefined;
}

// --- Books ---------------------------------------------------------------

function toBook(
  b: typeof schema.books.$inferSelect,
  coverKey: string | null,
): Book {
  return {
    slug: b.slug,
    title: b.title,
    subtitle: undef(b.subtitle),
    editors: undef(b.editors),
    authors: undef(b.authors),
    isbnEbook: undef(b.isbnEbook),
    isbnPrint: undef(b.isbnPrint),
    pricePounds: undef(b.pricePounds),
    buyUrl: undef(b.buyUrl),
    pages: undef(b.pages),
    publishedAt: undef(b.publishedAt),
    series: undef(b.series),
    overview: b.overview,
    contents: undef(b.contents),
    editorBios: undef(b.editorBios),
    coverImagePath: resolveImage(b.coverImagePath, coverKey),
    status: b.status,
  };
}

export const getBooks = (): Promise<Book[]> =>
  unstable_cache(
    async () => {
      const rows = await db
        .select({ b: schema.books, coverKey: schema.assets.key })
        .from(schema.books)
        .leftJoin(schema.assets, eq(schema.books.coverImageAssetId, schema.assets.id))
        .orderBy(asc(schema.books.position));
      return rows.map(({ b, coverKey }) => toBook(b, coverKey));
    },
    ["books"],
    { tags: [tags.books()], revalidate: CONTENT_REVALIDATE_SECONDS },
  )();

export const getBook = (slug: string): Promise<Book | undefined> =>
  unstable_cache(
    async () => {
      const [row] = await db
        .select({ b: schema.books, coverKey: schema.assets.key })
        .from(schema.books)
        .leftJoin(schema.assets, eq(schema.books.coverImageAssetId, schema.assets.id))
        .where(eq(schema.books.slug, slug))
        .limit(1);
      return row ? toBook(row.b, row.coverKey) : undefined;
    },
    ["book", slug],
    {
      tags: [tags.books(), tags.book(slug)],
      revalidate: CONTENT_REVALIDATE_SECONDS,
    },
  )();

/**
 * The homepage's featured book — replaces the old `books[0]`.
 * Falls back to the first by position if nothing is flagged, so the homepage
 * can never end up with an empty slot.
 */
export const getFeaturedBook = (): Promise<Book | undefined> =>
  unstable_cache(
    async () => {
      const rows = await db
        .select({ b: schema.books, coverKey: schema.assets.key })
        .from(schema.books)
        .leftJoin(schema.assets, eq(schema.books.coverImageAssetId, schema.assets.id))
        .orderBy(desc(schema.books.featured), asc(schema.books.position))
        .limit(1);
      return rows[0] ? toBook(rows[0].b, rows[0].coverKey) : undefined;
    },
    ["book-featured"],
    { tags: [tags.books()], revalidate: CONTENT_REVALIDATE_SECONDS },
  )();

// --- Editors -------------------------------------------------------------

function toEditor(
  e: typeof schema.editors.$inferSelect,
  photoKey: string | null,
): Editor {
  return {
    id: e.id,
    name: e.name,
    honorific: undef(e.honorific),
    title: undef(e.title),
    affiliation: e.affiliation,
    country: undef(e.country),
    role: e.role,
    journalSlug: e.journalSlug,
    bio: undef(e.bio),
    photoPath: resolveImage(e.photoPath, photoKey),
  };
}

export const getEditorsForJournal = (journalSlug: string): Promise<Editor[]> =>
  unstable_cache(
    async () => {
      const rows = await db
        .select({ e: schema.editors, photoKey: schema.assets.key })
        .from(schema.editors)
        .leftJoin(schema.assets, eq(schema.editors.photoAssetId, schema.assets.id))
        .where(eq(schema.editors.journalSlug, journalSlug))
        .orderBy(asc(schema.editors.position));
      return rows.map(({ e, photoKey }) => toEditor(e, photoKey));
    },
    ["editors", journalSlug],
    {
      tags: [tags.editors(journalSlug)],
      revalidate: CONTENT_REVALIDATE_SECONDS,
    },
  )();

export async function editorsForJournalByRole(
  journalSlug: string,
): Promise<Record<EditorRole, Editor[]>> {
  const list = await getEditorsForJournal(journalSlug);
  return list.reduce(
    (acc, e) => {
      (acc[e.role] ||= []).push(e);
      return acc;
    },
    {} as Record<EditorRole, Editor[]>,
  );
}

export const getFeaturedEditors = (): Promise<FeaturedEditor[]> =>
  unstable_cache(
    async () => {
      const rows = await db
        .select({ f: schema.featuredEditors, photoKey: schema.assets.key })
        .from(schema.featuredEditors)
        .leftJoin(
          schema.assets,
          eq(schema.featuredEditors.photoAssetId, schema.assets.id),
        )
        .orderBy(asc(schema.featuredEditors.position));
      return rows.map(({ f, photoKey }) => ({
        id: f.id,
        name: f.name,
        role: f.role,
        affiliation: f.affiliation,
        photoPath: resolveImage(f.photoPath, photoKey),
      }));
    },
    ["featured-editors"],
    {
      tags: [tags.featuredEditors()],
      revalidate: CONTENT_REVALIDATE_SECONDS,
    },
  )();

// --- Prize ---------------------------------------------------------------

export const getPrize = (): Promise<{
  meta: PrizeMeta;
  winners: PrizeWinner[];
}> =>
  unstable_cache(
    async () => {
      const [meta] = await db
        .select()
        .from(schema.prizeMeta)
        .where(eq(schema.prizeMeta.id, "default"))
        .limit(1);
      if (!meta) throw new Error("prize_meta row is missing — run npm run db:seed");

      const winnerRows = await db
        .select({
          w: schema.prizeWinners,
          articleSlug: schema.articles.slug,
          issueSlugValue: schema.issues.slug,
          journalCode: schema.journals.urlCode,
        })
        .from(schema.prizeWinners)
        .leftJoin(schema.articles, eq(schema.prizeWinners.articleId, schema.articles.id))
        .leftJoin(schema.issues, eq(schema.articles.issueId, schema.issues.id))
        .leftJoin(schema.journals, eq(schema.issues.journalSlug, schema.journals.slug))
        .orderBy(desc(schema.prizeWinners.year));

      return {
        meta: {
          name: meta.name,
          awardedBy: meta.awardedBy,
          announcedIn: meta.announcedIn,
          description: meta.description,
        },
        winners: winnerRows.map(
          ({ w, articleSlug, issueSlugValue, journalCode }) => ({
            year: w.year,
            authors: w.authors,
            articleTitle: w.articleTitle,
            citation: w.citation,
            // Built from the FK join, so it cannot rot the way the previously
            // hand-assembled path could.
            articleHref:
              articleSlug && issueSlugValue && journalCode
                ? articlePath(journalCode, issueSlugValue, articleSlug)
                : undefined,
          }),
        ),
      };
    },
    ["prize"],
    { tags: [tags.prize()], revalidate: CONTENT_REVALIDATE_SECONDS },
  )();

// --- Long-form pages -----------------------------------------------------

export const getPage = (key: string): Promise<PageContent | undefined> =>
  unstable_cache(
    async () => {
      const [page] = await db
        .select()
        .from(schema.pages)
        .where(eq(schema.pages.key, key))
        .limit(1);
      if (!page) return undefined;
      const sections = await db
        .select()
        .from(schema.pageSections)
        .where(eq(schema.pageSections.pageKey, key))
        .orderBy(asc(schema.pageSections.position));
      return {
        key: page.key,
        intro: page.intro,
        sections: sections.map((s) => ({
          heading: s.heading,
          body: s.body,
          attachments: s.attachments,
        })),
      };
    },
    ["page", key],
    { tags: [tags.page(key)], revalidate: CONTENT_REVALIDATE_SECONDS },
  )();
