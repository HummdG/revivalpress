import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import {
  getJournalByCode,
  findIssueBySlug,
  findArticleBySlug,
  findArticleByPreviousSlug,
  getArticlesForIssue,
  issueLabel,
} from "@/lib/content";
import { checkArticleAccess } from "@/lib/access";
import { verifySession } from "@/lib/dal";
import { isStripeConfigured } from "@/lib/stripe";
import { PRICES, SUBSCRIPTION_PRICE, formatPrice } from "@/lib/purchases";
import { canTryJournal, getTriedTiers } from "@/lib/subscriptions";
import { AccessGate } from "@/components/journal/access-gate";
import { requireJournal } from "@/lib/journal-route";
import { issuePath, articlePath } from "@/lib/urls";
import { scholarMeta } from "@/lib/scholar";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{
    code: string;
    issueSlug: string;
    articleSlug: string;
  }>;
}) {
  const { code, issueSlug: iSlug, articleSlug } = await params;
  const journal = await getJournalByCode(code);
  const issue = journal ? await findIssueBySlug(journal.slug, iSlug) : undefined;
  const article =
    journal && issue
      ? await findArticleBySlug(issue.id, articleSlug)
      : undefined;
  if (!journal || !issue || !article) return {};
  const path = articlePath(journal.code, issue.slug, article.slug);
  return {
    title: article.title,
    description: article.abstract ?? `${article.authors.join(", ")}.`,
    alternates: { canonical: path },
    other: scholarMeta(journal, issue, article, `${path}/download`),
  };
}

export default async function ArticlePage({
  params,
}: {
  params: Promise<{
    code: string;
    issueSlug: string;
    articleSlug: string;
  }>;
}) {
  const { code, issueSlug: iSlug, articleSlug } = await params;
  const journal = await requireJournal(code, `/${iSlug}/${articleSlug}`);
  const issue = await findIssueBySlug(journal.slug, iSlug);
  if (!issue) notFound();
  const article = await findArticleBySlug(issue.id, articleSlug);
  if (!article) {
    // An address the article used to have: send it to the current one.
    const moved = await findArticleByPreviousSlug(issue.id, articleSlug);
    if (moved) permanentRedirect(articlePath(journal.code, iSlug, moved.slug));
    notFound();
  }

  const allInIssue = await getArticlesForIssue(issue.id);
  const idx = allInIssue.findIndex((a) => a.id === article.id);
  const prev = idx > 0 ? allInIssue[idx - 1] : null;
  const next = idx >= 0 && idx < allInIssue.length - 1 ? allInIssue[idx + 1] : null;

  const [access, session] = await Promise.all([
    checkArticleAccess({
      journalSlug: journal.slug,
      accessLevel: article.accessLevel,
      articleId: article.id,
      issueId: issue.id,
    }),
    verifySession(),
  ]);
  const stripeReady = isStripeConfigured();
  const tier = journal.subscriptionTier;
  // Signed out, we can't know yet; checkout decides once they sign in.
  const trialOffered =
    !access.allowed &&
    stripeReady &&
    Boolean(tier) &&
    (!session || canTryJournal(await getTriedTiers(session.userId), tier!));
  const returnTo = articlePath(journal.code, iSlug, article.slug);

  return (
    <article className="border-b border-border">
      <div className="container-prose pt-10 pb-24 md:pt-28">
        <Link
          href={issuePath(journal.code, iSlug)}
          className="tap-target eyebrow inline-flex items-center gap-1.5 hover:text-foreground"
          style={{ fontFamily: "var(--font-sans)" }}
        >
          <ArrowLeft className="h-3 w-3" />
          {journal.shortCode} · {issueLabel(issue)}
        </Link>

        <header className="mt-8 border-b border-border pb-10">
          <h1
            className="heading-display text-[clamp(1.875rem,4.5vw,3rem)] leading-[1.1]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            {article.title}
          </h1>
          <p
            className="mt-5 text-base italic text-muted-foreground"
            style={{ fontFamily: "var(--font-serif)" }}
          >
            {article.authors.join(", ")}
          </p>
          <p
            className="mt-2 text-xs text-muted-foreground"
            style={{ fontFamily: "var(--font-sans)" }}
          >
            {issue.year} · {journal.title} · {issueLabel(issue)}
            {article.pages ? ` · pp. ${article.pages}` : null}
          </p>
        </header>

        <div className="mt-10">
          {article.abstract ? (
            <section className="mb-8">
              <p
                className="eyebrow mb-3"
                style={{ fontFamily: "var(--font-sans)" }}
              >
                {article.type === "book-review" ? "Book reviewed" : "Abstract"}
              </p>
              <p
                className="text-lg leading-relaxed text-foreground"
                style={{ fontFamily: "var(--font-serif)" }}
              >
                {article.abstract}
              </p>
            </section>
          ) : null}

          {access.allowed ? (
            <div className="rounded-2xl border border-border bg-surface p-8 text-center">
              {access.via === "staff" && (
                <p
                  className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-accent/15 px-3 py-1 text-xs"
                  style={{
                    fontFamily: "var(--font-sans)",
                    color: "var(--accent)",
                  }}
                >
                  Editorial access — subscribers-only for everyone else
                </p>
              )}
              <p
                className="text-base text-muted-foreground"
                style={{ fontFamily: "var(--font-serif)" }}
              >
                {access.canDownload
                  ? "Read the full article here, or keep it as a PDF."
                  : access.via === "institution"
                    ? "Your institution's free trial lets you read this article on the site. PDF downloads come with a paid subscription."
                    : access.via === "reader"
                      ? "Your account lets you read this article on the site. It doesn't include PDF downloads."
                      : "Your free trial lets you read this article on the site. PDF downloads open when your paid subscription starts."}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                {article.hasPdf && (
                  // Not prefetched: opening it may have to prepare the pages.
                  <Link
                    href={`${returnTo}/read`}
                    prefetch={false}
                    className="inline-flex h-11 items-center justify-center rounded-full bg-foreground px-6 text-sm font-semibold text-background transition-opacity hover:opacity-90"
                    style={{ fontFamily: "var(--font-sans)" }}
                  >
                    Read online
                  </Link>
                )}
                {article.hasPdf && access.canDownload && (
                  <a
                    href={`${returnTo}/download`}
                    className="inline-flex h-11 items-center justify-center rounded-full border border-border-strong px-6 text-sm font-semibold text-foreground transition-colors hover:bg-surface-muted"
                    style={{ fontFamily: "var(--font-sans)" }}
                  >
                    Download this article
                  </a>
                )}
                {/* Buying a single article does not include the whole issue. */}
                {issue.hasPdf && access.canDownload && access.via !== "purchase" && (
                  <a
                    href={`${issuePath(journal.code, iSlug)}/download`}
                    className="inline-flex h-11 items-center justify-center rounded-full border border-border-strong px-6 text-sm font-semibold text-foreground transition-colors hover:bg-surface-muted"
                    style={{ fontFamily: "var(--font-sans)" }}
                  >
                    Open full issue PDF
                  </a>
                )}
              </div>
            </div>
          ) : (
            <AccessGate
              journalShortCode={journal.shortCode}
              journalTitle={journal.title}
              subscriptionPrice={formatPrice(SUBSCRIPTION_PRICE)}
              journalSlug={journal.slug}
              returnTo={returnTo}
              signedIn={Boolean(session)}
              stripeReady={stripeReady}
              trialOffered={trialOffered}
              buyOptions={[
                // Only what can actually be delivered: no PDF, nothing to sell.
                ...(article.hasPdf
                  ? [
                      {
                        itemType: "article" as const,
                        itemId: article.id,
                        label: `Buy this article (${formatPrice(PRICES.article)})`,
                        price: formatPrice(PRICES.article),
                      },
                    ]
                  : []),
                ...(issue.hasPdf
                  ? [
                      {
                        itemType: "issue" as const,
                        itemId: issue.id,
                        label: `Buy the full issue (${formatPrice(PRICES.issue)})`,
                        price: formatPrice(PRICES.issue),
                      },
                    ]
                  : []),
              ]}
            />
          )}
        </div>

        {(prev || next) && (
          <nav
            className="mt-16 grid gap-4 border-t border-border pt-8 sm:grid-cols-2"
            style={{ fontFamily: "var(--font-sans)" }}
          >
            {prev ? (
              <Link
                href={articlePath(journal.code, iSlug, prev.slug)}
                className="group block"
              >
                <span className="eyebrow">← Previous</span>
                <p
                  className="mt-1 text-base text-foreground transition-colors group-hover:text-primary"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  {prev.title}
                </p>
              </Link>
            ) : <span />}
            {next ? (
              <Link
                href={articlePath(journal.code, iSlug, next.slug)}
                className="group block sm:text-right"
              >
                <span className="eyebrow">Next →</span>
                <p
                  className="mt-1 text-base text-foreground transition-colors group-hover:text-primary"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  {next.title}
                </p>
              </Link>
            ) : <span />}
          </nav>
        )}
      </div>
    </article>
  );
}
