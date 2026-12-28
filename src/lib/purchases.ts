import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db, schema } from "./db/client";
import type { PurchaseItemType } from "./db/schema";
import { issuePath, articlePath } from "./urls";

/**
 * One-off purchases: a single article or a single full issue, bought outright
 * rather than by subscription. Mirrors what the old Framer site sold through
 * Stripe payment links (£20 an article, £100 an issue).
 *
 * Prices live in environment variables rather than the database so they can be
 * changed without a migration, and are read in pence to avoid floating point
 * ever touching money.
 */

export const PRICES = {
  article: Number(process.env.ARTICLE_PRICE_PENCE ?? 2000),
  issue: Number(process.env.ISSUE_PRICE_PENCE ?? 10000),
} satisfies Record<PurchaseItemType, number>;

/**
 * Yearly subscription to one journal. Like the one-off prices, Checkout is
 * created from this number directly, so the price shown on the site and the
 * price charged cannot drift apart.
 */
export const SUBSCRIPTION_PRICE = Number(
  process.env.SUBSCRIPTION_PRICE_PENCE ?? 15000,
);

/** Yearly, for both journals and everyone at one institution. */
export const INSTITUTION_PRICE = Number(
  process.env.INSTITUTION_PRICE_PENCE ?? 300000,
);

export const CURRENCY = (process.env.PURCHASE_CURRENCY ?? "gbp").toLowerCase();

export function priceFor(itemType: PurchaseItemType): number {
  const price = PRICES[itemType];
  if (!Number.isFinite(price) || price <= 0) {
    throw new Error(
      `Invalid price for ${itemType}. Check ARTICLE_PRICE_PENCE / ISSUE_PRICE_PENCE.`,
    );
  }
  return price;
}

export function formatPrice(pence: number, currency = CURRENCY): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(pence / 100);
}

/** "£3,000" rather than "£3,000.00", for prices in whole pounds. */
export function formatWholePrice(pence: number): string {
  return formatPrice(pence).replace(/\.00$/, "");
}

/** Has this user bought this exact item? */
export async function hasPurchased(
  userId: string,
  itemType: PurchaseItemType,
  itemId: string,
): Promise<boolean> {
  const [row] = await db
    .select({ id: schema.purchases.id })
    .from(schema.purchases)
    .where(
      and(
        eq(schema.purchases.userId, userId),
        eq(schema.purchases.itemType, itemType),
        eq(schema.purchases.itemId, itemId),
        eq(schema.purchases.status, "paid"),
      ),
    )
    .limit(1);
  return Boolean(row);
}

/**
 * Buying a whole issue includes every article in it, so an article is unlocked
 * by either purchase. One query rather than two round trips.
 */
export async function hasArticleAccessByPurchase(
  userId: string,
  articleId: string,
  issueId: string,
): Promise<boolean> {
  const rows = await db
    .select({
      itemType: schema.purchases.itemType,
      itemId: schema.purchases.itemId,
    })
    .from(schema.purchases)
    .where(
      and(
        eq(schema.purchases.userId, userId),
        eq(schema.purchases.status, "paid"),
        inArray(schema.purchases.itemId, [articleId, issueId]),
      ),
    );
  return rows.some(
    (r) =>
      (r.itemType === "article" && r.itemId === articleId) ||
      (r.itemType === "issue" && r.itemId === issueId),
  );
}

export async function listPurchasesForUser(userId: string) {
  return db
    .select()
    .from(schema.purchases)
    .where(
      and(
        eq(schema.purchases.userId, userId),
        eq(schema.purchases.status, "paid"),
      ),
    );
}

export type OwnedItem = {
  id: string;
  itemType: PurchaseItemType;
  title: string;
  context: string;
  href: string;
  downloadHref: string | null;
  purchasedAt: Date;
};

/**
 * Everything the reader has bought, with enough detail to list and link it on
 * their account page. Two queries rather than a union, because articles and
 * issues need different joins.
 */
export async function listOwnedItems(userId: string): Promise<OwnedItem[]> {
  const rows = await listPurchasesForUser(userId);
  if (rows.length === 0) return [];

  const articleIds = rows.filter((r) => r.itemType === "article").map((r) => r.itemId);
  const issueIds = rows.filter((r) => r.itemType === "issue").map((r) => r.itemId);

  const articleRows = articleIds.length
    ? await db
        .select({
          id: schema.articles.id,
          title: schema.articles.title,
          slug: schema.articles.slug,
          hasPdf: schema.articles.pdfAssetId,
          issueSlug: schema.issues.slug,
          journalCode: schema.journals.urlCode,
          volume: schema.issues.volume,
          issue: schema.issues.issue,
          year: schema.issues.year,
          shortCode: schema.journals.shortCode,
        })
        .from(schema.articles)
        .innerJoin(schema.issues, eq(schema.articles.issueId, schema.issues.id))
        .innerJoin(schema.journals, eq(schema.issues.journalSlug, schema.journals.slug))
        .where(inArray(schema.articles.id, articleIds))
    : [];

  const issueRows = issueIds.length
    ? await db
        .select({
          id: schema.issues.id,
          slug: schema.issues.slug,
          journalCode: schema.journals.urlCode,
          volume: schema.issues.volume,
          issue: schema.issues.issue,
          year: schema.issues.year,
          hasPdf: schema.issues.pdfAssetId,
          shortCode: schema.journals.shortCode,
        })
        .from(schema.issues)
        .innerJoin(schema.journals, eq(schema.issues.journalSlug, schema.journals.slug))
        .where(inArray(schema.issues.id, issueIds))
    : [];

  const out: OwnedItem[] = [];
  for (const p of rows) {
    if (p.itemType === "article") {
      const a = articleRows.find((r) => r.id === p.itemId);
      if (!a) continue;
      const href = articlePath(a.journalCode, a.issueSlug, a.slug);
      out.push({
        id: p.id,
        itemType: "article",
        title: a.title,
        context: `${a.shortCode} Vol. ${a.volume}, Issue ${a.issue} (${a.year})`,
        href,
        downloadHref: a.hasPdf ? `${href}/download` : null,
        purchasedAt: p.createdAt,
      });
    } else {
      const i = issueRows.find((r) => r.id === p.itemId);
      if (!i) continue;
      const href = issuePath(i.journalCode, i.slug);
      out.push({
        id: p.id,
        itemType: "issue",
        title: `Vol. ${i.volume}, Issue ${i.issue} (${i.year})`,
        context: `${i.shortCode} — full issue`,
        href,
        downloadHref: i.hasPdf ? `${href}/download` : null,
        purchasedAt: p.createdAt,
      });
    }
  }
  return out.sort((a, b) => b.purchasedAt.getTime() - a.purchasedAt.getTime());
}
