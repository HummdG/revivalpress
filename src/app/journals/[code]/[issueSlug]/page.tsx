import Link from "next/link";
import Image from "next/image";
import { COVER_HEIGHT, COVER_WIDTH } from "@/lib/cover-size";
import { notFound } from "next/navigation";
import { Lock, FileText } from "lucide-react";
import {
  getJournals,
  getJournalByCode,
  getIssuesForJournal,
  getArticlesForIssue,
  findIssueBySlug,
  issueLabel,
} from "@/lib/content";
import { italicizeArabic } from "@/lib/italicize-arabic";
import { requireJournal } from "@/lib/journal-route";
import { journalPath, issuePath, articlePath } from "@/lib/urls";
import { isStripeConfigured } from "@/lib/stripe";
import { PRICES, formatPrice } from "@/lib/purchases";
import { MobileAbstract } from "@/components/mobile-disclosure";
import { BuyButton } from "@/components/billing/buy-button";

export async function generateStaticParams() {
  try {
    const journals = await getJournals();
    const perJournal = await Promise.all(
      journals.map(async (j) =>
        (await getIssuesForJournal(j.slug)).map((i) => ({
          code: j.code,
          issueSlug: i.slug,
        })),
      ),
    );
    return perJournal.flat();
  } catch (err) {
    console.warn("[build] issues generateStaticParams fell back:", err);
    return [];
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string; issueSlug: string }>;
}) {
  const { code, issueSlug: iSlug } = await params;
  const journal = await getJournalByCode(code);
  const issue = journal ? await findIssueBySlug(journal.slug, iSlug) : undefined;
  if (!journal || !issue) return {};
  return {
    title: `${journal.shortCode} ${issueLabel(issue)} (${issue.year})`,
    description: `Contents of ${journal.title}, ${issueLabel(issue)}, ${issue.year}.`,
    alternates: { canonical: issuePath(journal.code, issue.slug) },
  };
}

export default async function IssuePage({
  params,
}: {
  params: Promise<{ code: string; issueSlug: string }>;
}) {
  const { code, issueSlug: iSlug } = await params;
  const journal = await requireJournal(code, `/${iSlug}`);
  const issue = await findIssueBySlug(journal.slug, iSlug);
  if (!issue) notFound();

  const articles = await getArticlesForIssue(issue.id);
  const stripeReady = isStripeConfigured();
  const issueHref = issuePath(journal.code, iSlug);

  return (
    <>
      <section className="border-b border-border">
        <div className="container-wide pt-10 pb-12 md:pt-28">
          <Link
            href={journalPath(journal.code)}
            className="tap-target eyebrow inline-flex items-center gap-1 hover:text-foreground"
            style={{ fontFamily: "var(--font-sans)" }}
          >
            ← {journal.shortCode}
          </Link>

          <div className="mt-8 grid gap-10 md:grid-cols-12 md:items-center">
            <div
              className={
                issue.coverImagePath ? "md:col-span-8" : "md:col-span-12"
              }
            >
              <h1
                className="heading-display mt-3 text-4xl md:text-5xl"
                style={{ fontFamily: "var(--font-display)" }}
              >
                {issueLabel(issue)}{" "}
                <span className="text-muted-foreground">· {issue.year}</span>
              </h1>
              {issue.title && (
                <p
                  className="mt-4 max-w-2xl text-lg italic text-muted-foreground"
                  style={{ fontFamily: "var(--font-serif)" }}
                >
                  {italicizeArabic(issue.title)}
                </p>
              )}
              {issue.themeBlurb && (
                <p
                  className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground"
                  style={{ fontFamily: "var(--font-serif)" }}
                >
                  {italicizeArabic(issue.themeBlurb)}
                </p>
              )}

              {issue.hasPdf && (
                <div
                  className="mt-10 flex flex-wrap items-center gap-4"
                  style={{ fontFamily: "var(--font-sans)" }}
                >
                  {/* Always links to the download route, for everyone. The
                      route checks the subscription and either redirects to a
                      signed URL or sends the visitor to subscribe. Deciding
                      here instead would make this page dynamic for every
                      visitor just to change one button. */}
                  <Link
                    href={`${issueHref}/download`}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-border-strong px-5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-muted"
                  >
                    <FileText className="h-4 w-4" />
                    Download full issue
                    {issue.pdfSizeKb &&
                      ` (${(issue.pdfSizeKb / 1024).toFixed(1)} MB)`}
                  </Link>
                  <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Lock className="h-3 w-3" /> subscribers and buyers
                  </span>
                  {stripeReady && (
                    <BuyButton
                      itemType="issue"
                      itemId={issue.id}
                      label={`Buy Full Issue (${formatPrice(PRICES.issue)})`}
                      returnTo={issueHref}
                    />
                  )}
                </div>
              )}
            </div>

            {issue.coverImagePath && (
              <div className="md:col-span-4">
                <Image
                  src={issue.coverImagePath}
                  alt={`Cover of ${journal.shortCode} ${issueLabel(issue)}`}
                  width={COVER_WIDTH}
                  height={COVER_HEIGHT}
                  preload
                  fetchPriority="high"
                  className="h-auto w-full max-w-[220px] rounded-sm md:ml-auto md:max-w-[320px] bg-white shadow-sm"
                />
              </div>
            )}
          </div>
        </div>
      </section>

      <section>
        <div className="container-wide py-16">
          <h2
            className="text-2xl md:text-3xl tracking-tight"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Contents
          </h2>

          {articles.length > 0 ? (
            <ol className="mt-10 divide-y divide-border border-t border-border">
              {articles.map((a, i) => (
                <li key={a.id}>
                  {/* The title's link is stretched over the whole row, so the
                      abstract's button can sit above it: a button cannot
                      nest inside an anchor. */}
                  <div className="relative grid grid-cols-12 gap-x-6 gap-y-1 py-6 -mx-4 px-4 rounded-lg transition-colors hover:bg-surface-muted md:gap-6">
                    <span
                      className="col-span-1 text-sm text-muted-foreground tabular-nums pt-1"
                      style={{ fontFamily: "var(--font-sans)" }}
                    >
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <div className="col-span-11 md:col-span-8">
                      <p
                        className="text-lg md:text-xl leading-snug"
                        style={{ fontFamily: "var(--font-display)" }}
                      >
                        <Link
                          href={articlePath(journal.code, iSlug, a.slug)}
                          className="after:absolute after:inset-0 after:rounded-lg"
                        >
                          {italicizeArabic(a.title)}
                        </Link>
                      </p>
                      <p
                        className="mt-1 text-sm text-muted-foreground"
                        style={{ fontFamily: "var(--font-sans)" }}
                      >
                        {a.authors.join(", ")}
                      </p>
                      {a.abstract && (
                        <MobileAbstract>
                          {italicizeArabic(a.abstract)}
                        </MobileAbstract>
                      )}
                    </div>
                    <div
                      className="col-span-11 col-start-2 flex items-start gap-3 md:col-span-3 md:col-start-auto md:justify-end text-xs"
                      style={{ fontFamily: "var(--font-sans)" }}
                    >
                      {a.type !== "article" && (
                        <span className="rounded-full border border-border px-2 py-0.5 text-muted-foreground">
                          {a.type === "book-review" ? "Book review" : "Editorial"}
                        </span>
                      )}
                      {a.accessLevel === "subscriber" && (
                        <span className="inline-flex items-center gap-1 text-muted-foreground">
                          <Lock className="h-3 w-3" />
                          Subscribers
                        </span>
                      )}
                    </div>
                  </div>
                  {stripeReady && a.hasPdf && a.accessLevel === "subscriber" && (
                    <div className="grid grid-cols-12 gap-6 pb-6">
                      <div className="col-span-11 col-start-2">
                        <BuyButton
                          itemType="article"
                          itemId={a.id}
                          label={`Buy Article PDF (${formatPrice(PRICES.article)})`}
                          returnTo={articlePath(journal.code, iSlug, a.slug)}
                          variant="secondary"
                        />
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ol>
          ) : (
            <div className="mt-10 rounded-xl border border-border bg-surface-muted p-8">
              <p
                className="text-base text-muted-foreground"
                style={{ fontFamily: "var(--font-serif)" }}
              >
                The table of contents for this issue is being prepared and
                will be published shortly. In the meantime, the full issue
                PDF is available to subscribers.
              </p>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
