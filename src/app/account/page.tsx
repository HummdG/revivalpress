import Link from "next/link";
import { CheckCircle2, AlertCircle } from "lucide-react";
import { auth } from "@/lib/auth";
import { signOutToHome } from "@/lib/actions/auth";
import { getJournals, getJournal, findIssueById } from "@/lib/content";
import {
  hasPurchased,
  listOwnedItems,
  PRICES,
  SUBSCRIPTION_PRICE,
  formatPrice,
} from "@/lib/purchases";
import { BuyButton } from "@/components/billing/buy-button";
import { isStaffRole } from "@/lib/roles";
import {
  canTryJournal,
  getActiveGrantsForUser,
  getActiveSubscriptionsForUser,
  getTriedTiers,
} from "@/lib/subscriptions";
import { READER_TRIAL_DAYS, formatDay, readerTrialEnd } from "@/lib/trials";
import { InstitutionPanel } from "@/components/institution/institution-panel";
import { isStripeConfigured } from "@/lib/stripe";
import { SubscribeButton } from "@/components/billing/subscribe-button";
import { SignInForm } from "@/components/auth/sign-in-form";
import { ManageBillingButton } from "@/components/billing/manage-billing-button";
import type {
  AccessGrant,
  Subscription,
  SubscriptionTier,
} from "@/lib/db/schema";
import { issuePath } from "@/lib/urls";

export const metadata = { title: "My account" };
export const dynamic = "force-dynamic";

const TIER_LABEL: Record<SubscriptionTier, string> = {
  ltims: "Legal Transformation in Muslim Societies",
  iilga: "Islamic International Law and Global Affairs",
  all: "Both Revival Press journals",
};

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{
    subscribe?: string;
    checkout?: string;
    purchase?: string;
    issue?: string;
    download?: string;
  }>;
}) {
  const session = await auth();
  const sp = await searchParams;
  const user = session?.user ?? null;
  const stripeReady = isStripeConfigured();
  const journals = await getJournals();

  let subscriptions: Subscription[] = [];
  let grants: AccessGrant[] = [];
  let tried = new Set<SubscriptionTier>();
  if (user?.id) {
    [subscriptions, grants, tried] = await Promise.all([
      getActiveSubscriptionsForUser(user.id),
      getActiveGrantsForUser(user.id),
      getTriedTiers(user.id),
    ]);
  }

  // Arriving from a locked issue download: offer that single issue outright as
  // well as the subscription plans below.
  const wantedIssue =
    user?.id && sp.issue ? await findIssueById(sp.issue) : undefined;
  const wantedJournal = wantedIssue
    ? await getJournal(wantedIssue.journalSlug)
    : undefined;
  const alreadyOwnsIssue =
    user?.id && wantedIssue
      ? await hasPurchased(user.id, "issue", wantedIssue.id)
      : false;

  const owned = user?.id ? await listOwnedItems(user.id) : [];

  // Someone who may only read can still subscribe, to get the PDFs.
  const access = [...subscriptions, ...grants.filter((g) => g.canDownload)];
  const hasAll = access.some((s) => s.tier === "all");
  const hasTier = (t: SubscriptionTier) =>
    hasAll || access.some((s) => s.tier === t);

  return (
    <section className="border-b border-border">
      <div className="container-prose pt-10 pb-24 md:pt-28">
        <h1
          className="heading-display text-4xl md:text-5xl"
          style={{ fontFamily: "var(--font-display)" }}
        >
          {user ? "Subscriptions" : "Individual account and subscription"}
        </h1>

        {!user ? (
          // Signed out: what an individual subscription is, the free trial,
          // and the sign-in form itself, so this one page is where a reader
          // starts (the footer's "Individual account and subscription").
          <>
            <p
              className="mt-6 text-lg leading-relaxed text-muted-foreground"
              style={{ fontFamily: "var(--font-serif)" }}
            >
              Read our journals on your own account. Each journal starts with a{" "}
              {READER_TRIAL_DAYS}-day free trial. Sign in below, or create an
              account with your email, and you can start a trial from this page.
            </p>

            <ul
              className="mt-8 divide-y divide-border rounded-2xl border border-border bg-surface px-6"
              style={{ fontFamily: "var(--font-sans)" }}
            >
              {journals
                .filter((j) => j.subscriptionTier)
                .map((j) => (
                  <li key={j.slug} className="py-5">
                    <p
                      className="text-lg tracking-tight"
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      {j.title}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {READER_TRIAL_DAYS} days free, then{" "}
                      {formatPrice(SUBSCRIPTION_PRICE)} a year unless you cancel.
                      Read every article online during the trial; PDF downloads
                      open with the paid year.
                    </p>
                  </li>
                ))}
            </ul>

            <div className="mx-auto mt-4 max-w-md">
              <SignInForm
                next={
                  sp.subscribe
                    ? `/account?subscribe=${encodeURIComponent(sp.subscribe)}`
                    : "/account"
                }
              />
            </div>

            <p
              className="mt-8 text-center text-sm text-muted-foreground"
              style={{ fontFamily: "var(--font-sans)" }}
            >
              At a university or library?{" "}
              <Link
                href="/institutions"
                className="tap-target text-foreground underline underline-offset-2"
              >
                Institutional access
              </Link>
            </p>
          </>
        ) : (
          <>
            <p
              className="mt-4 text-base text-muted-foreground"
              style={{ fontFamily: "var(--font-serif)" }}
            >
              Signed in as{" "}
              <span className="font-medium text-foreground">
                {user.email}
              </span>
              .{" "}
              <Link
                href="/set-password?next=/account"
                className="underline underline-offset-2 hover:text-foreground"
              >
                Change password
              </Link>
            </p>

            {sp.checkout === "success" && (
              <div className="mt-8 flex items-start gap-3 rounded-xl border border-primary/40 bg-primary/5 p-5">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" />
                <div>
                  <p
                    className="text-sm font-medium text-foreground"
                    style={{ fontFamily: "var(--font-sans)" }}
                  >
                    Checkout complete
                  </p>
                  <p
                    className="mt-1 text-sm text-muted-foreground"
                    style={{ fontFamily: "var(--font-serif)" }}
                  >
                    Your subscription is being activated. It may take up to a
                    minute for access to appear here.
                  </p>
                </div>
              </div>
            )}

            {sp.checkout === "cancelled" && (
              <div
                className="mt-8 flex items-start gap-3 rounded-xl border border-border bg-surface-muted p-5"
                style={{ fontFamily: "var(--font-sans)" }}
              >
                <AlertCircle className="h-5 w-5 shrink-0 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  Checkout was cancelled. No changes were made to your account.
                </p>
              </div>
            )}

            {(sp.download === "trial" || sp.download === "reader") && (
              <div
                className="mt-8 flex items-start gap-3 rounded-xl border border-border bg-surface-muted p-5"
                style={{ fontFamily: "var(--font-sans)" }}
              >
                <AlertCircle className="h-5 w-5 shrink-0 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  {sp.download === "reader"
                    ? "Your account"
                    : "A free trial"}{" "}
                  lets you read articles on the site. PDF downloads come with a
                  paid subscription.
                </p>
              </div>
            )}

            <InstitutionPanel userId={user.id} />

            {/* Active subscriptions */}
            {subscriptions.length > 0 && (
              <div className="mt-12">
                <p
                  className="eyebrow mb-4"
                  style={{ fontFamily: "var(--font-sans)" }}
                >
                  Active subscriptions
                </p>
                <ul className="space-y-3">
                  {subscriptions.map((s) => (
                    <li
                      key={s.id}
                      className="flex items-center justify-between gap-4 rounded-xl border border-border bg-surface p-5"
                    >
                      <div>
                        <p
                          className="text-base"
                          style={{ fontFamily: "var(--font-display)" }}
                        >
                          {TIER_LABEL[s.tier]}
                        </p>
                        <p
                          className="mt-1 text-xs text-muted-foreground"
                          style={{ fontFamily: "var(--font-sans)" }}
                        >
                          {s.status === "trialing" ? (
                            <>
                              <span className="text-foreground">
                                Free trial
                              </span>
                              {s.currentPeriodEnd &&
                                (s.cancelAtPeriodEnd
                                  ? ` · Ends ${formatDay(s.currentPeriodEnd)}. You won't be charged.`
                                  : ` · Your card is charged on ${formatDay(s.currentPeriodEnd)} unless you cancel. Downloads open then.`)}
                            </>
                          ) : (
                            <>
                              Status:{" "}
                              <span className="text-foreground">Active</span>
                              {s.currentPeriodEnd &&
                                ` · ${s.cancelAtPeriodEnd ? "Ends" : "Renews"} ${formatDay(s.currentPeriodEnd)}`}
                            </>
                          )}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="mt-6">
                  <ManageBillingButton />
                </div>
              </div>
            )}

            {/* Access given without payment, e.g. carried over from the old site */}
            {grants.length > 0 && (
              <div className="mt-12">
                <p
                  className="eyebrow mb-4"
                  style={{ fontFamily: "var(--font-sans)" }}
                >
                  Complimentary access
                </p>
                <ul className="space-y-3">
                  {grants.map((g) => (
                    <li
                      key={g.id}
                      className="rounded-xl border border-border bg-surface p-5"
                    >
                      <p
                        className="text-base"
                        style={{ fontFamily: "var(--font-display)" }}
                      >
                        {TIER_LABEL[g.tier]}
                      </p>
                      <p
                        className="mt-1 text-xs text-muted-foreground"
                        style={{ fontFamily: "var(--font-sans)" }}
                      >
                        {g.canDownload
                          ? "Every issue and article"
                          : "Read every article online, without PDF downloads"}
                        {g.endsAt
                          ? `, until ${g.endsAt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`
                          : ""}
                        .
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Editorial staff already have everything */}
            {isStaffRole(user?.role) && (
              <div className="mt-12 rounded-2xl border-2 border-accent/30 bg-surface p-8">
                <p
                  className="eyebrow mb-2"
                  style={{
                    fontFamily: "var(--font-sans)",
                    color: "var(--accent)",
                  }}
                >
                  Editorial access
                </p>
                <h2
                  className="text-2xl leading-tight tracking-tight"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  You can read everything.
                </h2>
                <p
                  className="mt-3 max-w-xl text-base text-muted-foreground"
                  style={{ fontFamily: "var(--font-serif)" }}
                >
                  As {user?.role === "admin" ? "an admin" : "an editor"} you
                  have full access to every article and issue PDF across both
                  journals — no subscription needed. The plans below are what
                  readers see.
                </p>
                {user?.role === "admin" && (
                  <Link
                    href="/admin"
                    className="mt-6 inline-flex h-11 items-center rounded-full bg-foreground px-6 text-sm font-semibold text-background hover:opacity-90"
                    style={{ fontFamily: "var(--font-sans)" }}
                  >
                    Open admin dashboard
                  </Link>
                )}
              </div>
            )}

            {/* Things bought outright */}
            {owned.length > 0 && (
              <div className="mt-12">
                <p
                  className="eyebrow mb-4"
                  style={{ fontFamily: "var(--font-sans)" }}
                >
                  Your purchases
                </p>
                <ul className="divide-y divide-border border-t border-b border-border">
                  {owned.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-4 py-4"
                    >
                      <div className="min-w-0">
                        <Link
                          href={item.href}
                          className="text-base underline-offset-4 hover:underline"
                          style={{ fontFamily: "var(--font-serif)" }}
                        >
                          {item.title}
                        </Link>
                        <span
                          className="mt-0.5 block text-xs text-muted-foreground"
                          style={{ fontFamily: "var(--font-sans)" }}
                        >
                          {item.context}
                        </span>
                      </div>
                      {item.downloadHref && (
                        <a
                          href={item.downloadHref}
                          className="inline-flex h-9 shrink-0 items-center rounded-full border border-border-strong px-4 text-sm font-semibold transition-colors hover:bg-surface-muted"
                          style={{ fontFamily: "var(--font-sans)" }}
                        >
                          Download PDF
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* One-off purchase of the issue they were trying to download */}
            {wantedIssue && wantedJournal && stripeReady && !alreadyOwnsIssue && (
              <div className="mt-12 rounded-2xl border-2 border-accent/30 bg-surface p-8">
                <p
                  className="eyebrow mb-2"
                  style={{ fontFamily: "var(--font-sans)" }}
                >
                  Buy this issue
                </p>
                <h2
                  className="text-2xl leading-tight tracking-tight"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  Vol. {wantedIssue.volume}, Issue {wantedIssue.issue} (
                  {wantedIssue.year})
                </h2>
                <p
                  className="mt-3 max-w-xl text-base text-muted-foreground"
                  style={{ fontFamily: "var(--font-serif)" }}
                >
                  A one-off payment for the complete issue PDF, yours
                  permanently — no subscription needed.
                </p>
                <div className="mt-6">
                  <BuyButton
                    itemType="issue"
                    itemId={wantedIssue.id}
                    label={`Buy Full Issue (${formatPrice(PRICES.issue)})`}
                    returnTo={issuePath(wantedJournal.code, wantedIssue.slug)}
                    signedIn={Boolean(user)}
                  />
                </div>
              </div>
            )}

            {/* Available plans */}
            <div className="mt-12 rounded-2xl border border-border bg-surface p-8">
              <p
                className="eyebrow mb-2"
                style={{ fontFamily: "var(--font-sans)" }}
              >
                {subscriptions.length > 0 ? "Add another plan" : "Plans"}
              </p>
              <h2
                className="text-2xl tracking-tight"
                style={{ fontFamily: "var(--font-display)" }}
              >
                Choose your access
              </h2>

              <ul className="mt-6 space-y-6 divide-y divide-border">
                {journals.map((j) => {
                  // Reads the journal's own tier now, rather than inferring it
                  // from the short code, so a journal added in the admin UI
                  // gets the right plan.
                  const tier = j.subscriptionTier;
                  if (!tier) return null;
                  const owned = hasTier(tier);
                  const trial = !owned && canTryJournal(tried, tier);
                  return (
                    <li
                      key={j.slug}
                      className="grid items-center gap-4 pb-6 last:pb-0 sm:grid-cols-[1fr_auto]"
                    >
                      <div>
                        <p
                          className="text-xl tracking-tight"
                          style={{ fontFamily: "var(--font-display)" }}
                        >
                          {j.title}
                        </p>
                        <p
                          className="mt-1 text-sm text-muted-foreground"
                          style={{ fontFamily: "var(--font-sans)" }}
                        >
                          {trial
                            ? `Free for ${READER_TRIAL_DAYS} days, then ${formatPrice(SUBSCRIPTION_PRICE)} a year from ${formatDay(readerTrialEnd())} unless you cancel. A card is needed to start. Read every ${j.shortCode} article online during the trial; PDF downloads open with the paid year.`
                            : `${formatPrice(SUBSCRIPTION_PRICE)} a year. Full access to all ${j.shortCode} issues, articles, and PDFs.`}
                        </p>
                      </div>
                      {owned ? (
                        <span
                          className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-2 text-xs text-primary"
                          style={{ fontFamily: "var(--font-sans)" }}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Active
                        </span>
                      ) : (
                        <SubscribeButton
                          tier={tier}
                          label={trial ? "Start free trial" : "Subscribe"}
                          disabledReason={
                            stripeReady
                              ? undefined
                              : "Stripe is not yet configured on this environment"
                          }
                        />
                      )}
                    </li>
                  );
                })}
              </ul>

              {!stripeReady && (
                <p
                  className="mt-6 text-xs text-muted-foreground"
                  style={{ fontFamily: "var(--font-sans)" }}
                >
                  Subscription checkout will be enabled once Stripe is
                  configured. To purchase a subscription today, email{" "}
                  <a
                    href="mailto:a.a.ghouri@outlook.com"
                    className="underline underline-offset-2 hover:text-foreground"
                  >
                    a.a.ghouri@outlook.com
                  </a>
                  .
                </p>
              )}
            </div>

            <form action={signOutToHome} className="mt-10">
              <button
                type="submit"
                className="text-sm text-muted-foreground underline underline-offset-2 hover:text-foreground"
                style={{ fontFamily: "var(--font-sans)" }}
              >
                Sign out
              </button>
            </form>
          </>
        )}
      </div>
    </section>
  );
}
