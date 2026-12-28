import "server-only";
import { asc, desc, eq, gt, isNotNull, isNull, or, sql } from "drizzle-orm";
import { db, schema } from "../db/client";
import { coveringDomains } from "../email-domains";

/**
 * Admin reads — deliberately UNCACHED.
 *
 * The public site reads through src/lib/content.ts, which is wrapped in
 * unstable_cache. If the admin screens read through the same layer an editor
 * would save a change and then be shown their own stale data, which reads as
 * a bug. Combined with `export const dynamic = "force-dynamic"` on the admin
 * layout, this gives read-your-writes everywhere in /admin, and leaves the
 * actions responsible only for invalidating the public site.
 */

export async function getAdminCounts() {
  const [journals, issues, articles, books, editors, assets, users] =
    await Promise.all([
      db.select({ n: sql<number>`count(*)::int` }).from(schema.journals),
      db.select({ n: sql<number>`count(*)::int` }).from(schema.issues),
      db.select({ n: sql<number>`count(*)::int` }).from(schema.articles),
      db.select({ n: sql<number>`count(*)::int` }).from(schema.books),
      db.select({ n: sql<number>`count(*)::int` }).from(schema.editors),
      db.select({ n: sql<number>`count(*)::int` }).from(schema.assets),
      db.select({ n: sql<number>`count(*)::int` }).from(schema.users),
    ]);
  return {
    journals: journals[0]?.n ?? 0,
    issues: issues[0]?.n ?? 0,
    articles: articles[0]?.n ?? 0,
    books: books[0]?.n ?? 0,
    editors: editors[0]?.n ?? 0,
    assets: assets[0]?.n ?? 0,
    users: users[0]?.n ?? 0,
  };
}

// --- Journals ------------------------------------------------------------

export function listJournals() {
  return db
    .select()
    .from(schema.journals)
    .orderBy(asc(schema.journals.position));
}

export async function getJournalRow(slug: string) {
  const [row] = await db
    .select()
    .from(schema.journals)
    .where(eq(schema.journals.slug, slug))
    .limit(1);
  return row;
}

// --- Issues --------------------------------------------------------------

export function listIssues() {
  return db
    .select({
      issue: schema.issues,
      journalTitle: schema.journals.title,
      journalShortCode: schema.journals.shortCode,
      journalCode: schema.journals.urlCode,
      pdfKey: schema.assets.key,
      pdfStatus: schema.assets.status,
    })
    .from(schema.issues)
    .innerJoin(schema.journals, eq(schema.issues.journalSlug, schema.journals.slug))
    .leftJoin(schema.assets, eq(schema.issues.pdfAssetId, schema.assets.id))
    .orderBy(
      asc(schema.issues.journalSlug),
      desc(schema.issues.year),
      desc(schema.issues.volume),
      desc(schema.issues.issue),
    );
}

export async function getIssueRow(id: string) {
  const [row] = await db
    .select({
      issue: schema.issues,
      pdfKey: schema.assets.key,
      pdfStatus: schema.assets.status,
      pdfSize: schema.assets.sizeBytes,
      pdfFilename: schema.assets.originalFilename,
      journalCode: schema.journals.urlCode,
    })
    .from(schema.issues)
    .innerJoin(schema.journals, eq(schema.issues.journalSlug, schema.journals.slug))
    .leftJoin(schema.assets, eq(schema.issues.pdfAssetId, schema.assets.id))
    .where(eq(schema.issues.id, id))
    .limit(1);
  return row;
}

// --- Articles ------------------------------------------------------------

export function listArticlesForIssue(issueId: string) {
  return db
    .select()
    .from(schema.articles)
    .where(eq(schema.articles.issueId, issueId))
    .orderBy(asc(schema.articles.position));
}

/** Each article's stored PDF, in issue order. Null key where it has none. */
export function listArticlePdfsForIssue(issueId: string) {
  return db
    .select({
      slug: schema.articles.slug,
      pdfKey: schema.assets.key,
      pdfStatus: schema.assets.status,
    })
    .from(schema.articles)
    .leftJoin(schema.assets, eq(schema.articles.pdfAssetId, schema.assets.id))
    .where(eq(schema.articles.issueId, issueId))
    .orderBy(asc(schema.articles.position));
}

export async function getArticleRow(id: string) {
  const [row] = await db
    .select()
    .from(schema.articles)
    .where(eq(schema.articles.id, id))
    .limit(1);
  return row;
}

// --- Books ---------------------------------------------------------------

export function listBooks() {
  return db
    .select({ book: schema.books, coverKey: schema.assets.key })
    .from(schema.books)
    .leftJoin(schema.assets, eq(schema.books.coverImageAssetId, schema.assets.id))
    .orderBy(asc(schema.books.position));
}

export async function getBookRow(slug: string) {
  const [row] = await db
    .select({ book: schema.books, coverKey: schema.assets.key })
    .from(schema.books)
    .leftJoin(schema.assets, eq(schema.books.coverImageAssetId, schema.assets.id))
    .where(eq(schema.books.slug, slug))
    .limit(1);
  return row;
}

// --- Editors -------------------------------------------------------------

export function listEditors(journalSlug?: string) {
  if (journalSlug) {
    return db
      .select()
      .from(schema.editors)
      .where(eq(schema.editors.journalSlug, journalSlug))
      .orderBy(asc(schema.editors.position));
  }
  return db
    .select()
    .from(schema.editors)
    .orderBy(asc(schema.editors.journalSlug), asc(schema.editors.position));
}

export async function getEditorRow(id: string) {
  const [row] = await db
    .select()
    .from(schema.editors)
    .where(eq(schema.editors.id, id))
    .limit(1);
  return row;
}

export function listFeaturedEditors() {
  return db
    .select()
    .from(schema.featuredEditors)
    .orderBy(asc(schema.featuredEditors.position));
}

// --- Prize / site / pages ------------------------------------------------

export async function getPrizeMetaRow() {
  const [row] = await db
    .select()
    .from(schema.prizeMeta)
    .where(eq(schema.prizeMeta.id, "default"))
    .limit(1);
  return row;
}

export function listPrizeWinners() {
  return db
    .select()
    .from(schema.prizeWinners)
    .orderBy(desc(schema.prizeWinners.year));
}

export async function getSiteSettingsRow() {
  const [row] = await db
    .select()
    .from(schema.siteSettings)
    .where(eq(schema.siteSettings.id, "default"))
    .limit(1);
  return row;
}

export async function getPageRow(key: string) {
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
  return { page, sections };
}

// --- Assets --------------------------------------------------------------

export function listAssets() {
  return db
    .select()
    .from(schema.assets)
    .orderBy(desc(schema.assets.createdAt))
    .limit(200);
}

// --- Sales ---------------------------------------------------------------

/** Recent one-off purchases, newest first, with who bought what. */
export function listPurchases() {
  return db
    .select({
      purchase: schema.purchases,
      email: schema.users.email,
    })
    .from(schema.purchases)
    .leftJoin(schema.users, eq(schema.purchases.userId, schema.users.id))
    .orderBy(desc(schema.purchases.createdAt))
    .limit(200);
}

export async function getSalesTotals() {
  const rows = await db
    .select({
      itemType: schema.purchases.itemType,
      amountPence: schema.purchases.amountPence,
      status: schema.purchases.status,
    })
    .from(schema.purchases);
  const paid = rows.filter((r) => r.status === "paid");
  return {
    articles: paid.filter((r) => r.itemType === "article").length,
    issues: paid.filter((r) => r.itemType === "issue").length,
    refunded: rows.filter((r) => r.status === "refunded").length,
    grossPence: paid.reduce((sum, r) => sum + r.amountPence, 0),
  };
}

// --- Users ---------------------------------------------------------------

export async function listUsers() {
  const [users, grants] = await Promise.all([
    db
      .select({
        id: schema.users.id,
        email: schema.users.email,
        name: schema.users.name,
        role: schema.users.role,
        /** Set while they have yet to use the one-time password we sent. */
        invitedUntil: schema.passwords.temporaryUntil,
      })
      .from(schema.users)
      .leftJoin(schema.passwords, eq(schema.passwords.userId, schema.users.id))
      .orderBy(asc(schema.users.email))
      .limit(1000),
    db
      .select({
        id: schema.accessGrants.id,
        userId: schema.accessGrants.userId,
        tier: schema.accessGrants.tier,
        canDownload: schema.accessGrants.canDownload,
        source: schema.accessGrants.source,
      })
      .from(schema.accessGrants)
      .where(
        or(
          isNull(schema.accessGrants.endsAt),
          gt(schema.accessGrants.endsAt, new Date()),
        ),
      ),
  ]);
  return users.map((u) => ({
    ...u,
    grants: grants.filter((g) => g.userId === u.id),
  }));
}

/** Newest first, each with its domains and how many confirmed readers it has. */
export async function listInstitutions() {
  const [institutions, domains, readers, admins] = await Promise.all([
    db
      .select()
      .from(schema.institutions)
      .orderBy(desc(schema.institutions.createdAt)),
    db
      .select()
      .from(schema.institutionDomains)
      .orderBy(asc(schema.institutionDomains.domain)),
    db
      .select({ email: schema.users.email })
      .from(schema.users)
      .where(isNotNull(schema.users.emailVerified)),
    db
      .select()
      .from(schema.institutionAdmins)
      .orderBy(asc(schema.institutionAdmins.createdAt), asc(schema.institutionAdmins.email)),
  ]);
  const covering = readers.map((r) => coveringDomains(r.email ?? ""));
  return institutions.map((i) => {
    const own = domains
      .filter((d) => d.institutionId === i.id)
      .map((d) => d.domain);
    return {
      ...i,
      domains: own,
      admins: admins.filter((a) => a.institutionId === i.id).map((a) => a.email),
      members: covering.filter((c) => c.some((d) => own.includes(d))).length,
    };
  });
}
