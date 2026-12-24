import "server-only";
import { auth } from "./auth";
import { userHasAccessTo } from "./subscriptions";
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
  allowed: boolean;
  /** Why they got in — drives what the UI offers next. */
  via: "open" | "staff" | "indexer" | "subscription" | "purchase" | "none";
};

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

async function subscriptionGrants(
  userId: string,
  journalSlug: string,
): Promise<boolean> {
  const tier = await tierForJournal(journalSlug);
  if (!tier) return false;
  return userHasAccessTo(userId, tier);
}

/**
 * Full access decision for an article. Routes in: the article is open, the
 * request comes from a whitelisted indexing service (see indexers.ts), the
 * reader is staff, subscribes to the journal, or has bought either the article
 * itself or the issue containing it.
 */
export async function checkArticleAccess(
  input: AccessInput,
): Promise<AccessResult> {
  if (input.accessLevel === "open") return { allowed: true, via: "open" };

  // Checked before the session: indexing crawlers never sign in.
  if (await indexerForJournal(input.journalSlug)) {
    return { allowed: true, via: "indexer" };
  }

  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return { allowed: false, via: "none" };

  // Editorial staff read everything, no subscription and no purchase. This is
  // the replacement for the old site's separate Editor Login.
  if (isStaffRole(session.user.role)) return { allowed: true, via: "staff" };

  if (await subscriptionGrants(userId, input.journalSlug)) {
    return { allowed: true, via: "subscription" };
  }

  if (
    input.articleId &&
    input.issueId &&
    (await hasArticleAccessByPurchase(userId, input.articleId, input.issueId))
  ) {
    return { allowed: true, via: "purchase" };
  }

  return { allowed: false, via: "none" };
}

/** Kept for callers that only need the boolean. */
export async function canAccessArticle(input: AccessInput): Promise<boolean> {
  return (await checkArticleAccess(input)).allowed;
}

/**
 * Whether the current visitor may download a full issue PDF.
 *
 * Always subscriber-or-buyer regardless of any individual article's
 * accessLevel: the issue PDF bundles every article, including gated ones.
 * Buying a single article does NOT unlock the whole issue.
 */
export async function checkIssuePdfAccess(
  journalSlug: string,
  issueId: string,
): Promise<AccessResult> {
  if (await indexerForJournal(journalSlug)) {
    return { allowed: true, via: "indexer" };
  }

  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return { allowed: false, via: "none" };

  if (isStaffRole(session.user.role)) return { allowed: true, via: "staff" };

  if (await subscriptionGrants(userId, journalSlug)) {
    return { allowed: true, via: "subscription" };
  }
  if (await hasPurchased(userId, "issue", issueId)) {
    return { allowed: true, via: "purchase" };
  }
  return { allowed: false, via: "none" };
}

export async function canAccessIssuePdf(
  journalSlug: string,
  issueId: string,
): Promise<boolean> {
  return (await checkIssuePdfAccess(journalSlug, issueId)).allowed;
}

/**
 * Whether the visitor may download one article's PDF. Same rule as reading the
 * article, since the PDF is the full text.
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
  ).allowed;
}
