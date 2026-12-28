import "server-only";
import { auth } from "./auth";
import { getInstitutionsForUser } from "./institutions";
import {
  getActiveGrantsForUser,
  getActiveSubscriptionsForUser,
} from "./subscriptions";
import { bestEntitlement, institutionState, type Entitlement } from "./trials";
import { getJournal } from "./content";
import { hasPurchased, hasArticleAccessByPurchase } from "./purchases";
import { isStaffRole } from "./roles";
import { indexerForJournal } from "./indexers";

export type AccessInput = {
  journalSlug: string;
  accessLevel: "open" | "subscriber";
  /** Needed to check one-off purchases; omit and only the subscription counts. */
  articleId?: string;
  issueId?: string;
};

export type AccessResult = {
  /** May read it on the site. */
  allowed: boolean;
  /** May also have the PDF file. False on a trial, and for added readers. */
  canDownload: boolean;
  /** Why they got in — drives what the UI offers next. */
  via: "open" | "staff" | "indexer" | Entitlement["via"] | "none";
};

const full = (via: AccessResult["via"]): AccessResult => ({
  allowed: true,
  canDownload: true,
  via,
});
const NONE: AccessResult = { allowed: false, canDownload: false, via: "none" };

/**
 * Which subscription tier unlocks a journal.
 *
 * Reads the journal's own `subscriptionTier` column rather than matching on
 * hardcoded slugs, so a journal created through the admin can be gated.
 * Undefined denies access — failing closed is the right default for a paywall.
 */
async function tierForJournal(journalSlug: string) {
  const journal = await getJournal(journalSlug);
  return journal?.subscriptionTier;
}

/**
 * Everything that lets this reader into the journal. A list rather than the
 * first match, because someone on a trial may also hold something that allows
 * downloads.
 */
async function journalEntitlements(
  userId: string,
  journalSlug: string,
): Promise<Entitlement[]> {
  const tier = await tierForJournal(journalSlug);
  if (!tier) return [];
  const covers = (row: { tier: string }) =>
    row.tier === "all" || row.tier === tier;

  const [subs, grants, institutions] = await Promise.all([
    getActiveSubscriptionsForUser(userId),
    getActiveGrantsForUser(userId),
    getInstitutionsForUser(userId),
  ]);
  return [
    ...subs.filter(covers).map((s) =>
      s.status === "trialing"
        ? { via: "trial" as const, canDownload: false }
        : { via: "subscription" as const, canDownload: true },
    ),
    ...institutions.filter(covers).flatMap((i) => {
      const state = institutionState(i);
      return state === "paid" || state === "trial" || state === "overdue"
        ? [{ via: "institution" as const, canDownload: state === "paid" }]
        : [];
    }),
    ...grants.filter(covers).map((g) =>
      g.canDownload
        ? { via: "subscription" as const, canDownload: true }
        : { via: "reader" as const, canDownload: false },
    ),
  ];
}

function resultFrom(entitlements: Entitlement[]): AccessResult {
  const best = bestEntitlement(entitlements);
  return best ? { allowed: true, ...best } : NONE;
}

/**
 * Full access decision for an article. Routes in: the article is open, the
 * request comes from a whitelisted indexing service (see indexers.ts), the
 * reader is staff, subscribes to the journal or is trying it, belongs to an
 * institution with access, or has bought either the article itself or the issue
 * containing it.
 */
export async function checkArticleAccess(
  input: AccessInput,
): Promise<AccessResult> {
  if (input.accessLevel === "open") return full("open");

  // Checked before the session: indexing crawlers never sign in.
  if (await indexerForJournal(input.journalSlug)) return full("indexer");

  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NONE;

  // Editorial staff read everything, no subscription and no purchase. This is
  // the replacement for the old site's separate Editor Login.
  if (isStaffRole(session.user.role)) return full("staff");

  const entitlements = await journalEntitlements(userId, input.journalSlug);
  if (
    !entitlements.some((e) => e.canDownload) &&
    input.articleId &&
    input.issueId &&
    (await hasArticleAccessByPurchase(userId, input.articleId, input.issueId))
  ) {
    entitlements.push({ via: "purchase", canDownload: true });
  }
  return resultFrom(entitlements);
}

/** Kept for callers that only need the boolean. */
export async function canAccessArticle(input: AccessInput): Promise<boolean> {
  return (await checkArticleAccess(input)).allowed;
}

/**
 * What the current visitor may do with a full issue PDF.
 *
 * Always subscriber-or-buyer regardless of any individual article's
 * accessLevel: the issue PDF bundles every article, including gated ones.
 * Buying a single article does NOT unlock the whole issue.
 */
export async function checkIssuePdfAccess(
  journalSlug: string,
  issueId: string,
): Promise<AccessResult> {
  if (await indexerForJournal(journalSlug)) return full("indexer");

  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NONE;

  if (isStaffRole(session.user.role)) return full("staff");

  const entitlements = await journalEntitlements(userId, journalSlug);
  if (
    !entitlements.some((e) => e.canDownload) &&
    (await hasPurchased(userId, "issue", issueId))
  ) {
    entitlements.push({ via: "purchase", canDownload: true });
  }
  return resultFrom(entitlements);
}

/**
 * Whether the visitor may download one article's PDF. Stricter than reading
 * it: a trial lets someone read on the site but not keep the file.
 */
export async function canDownloadArticlePdf(
  journalSlug: string,
  articleId: string,
  issueId: string,
): Promise<boolean> {
  return (
    await checkArticleAccess({
      journalSlug,
      accessLevel: "subscriber",
      articleId,
      issueId,
    })
  ).canDownload;
}
