import Link from "next/link";
import { Lock } from "lucide-react";
import { READER_TRIAL_DAYS } from "@/lib/trials";
import { BuyButton } from "@/components/billing/buy-button";

type BuyOption = {
  itemType: "article" | "issue";
  itemId: string;
  label: string;
  /** Already formatted, e.g. "£20.00". */
  price: string;
};

const primary =
  "inline-flex h-11 items-center justify-center rounded-full bg-foreground px-6 text-sm font-semibold text-background transition-opacity hover:opacity-90";

/**
 * Shown on a subscriber-only article to anyone who cannot read it yet.
 *
 * Signed out: one way forward, signing in, since every purchase belongs to
 * an account. The options are listed so the price is no surprise.
 * Signed in: the ways to get access — subscribe to the journal, or buy the
 * article or its issue outright. Access itself is granted by the Stripe
 * webhook, never by anything on this page.
 */
export function AccessGate({
  journalShortCode,
  journalTitle,
  subscriptionPrice,
  journalSlug,
  returnTo,
  signedIn,
  buyOptions = [],
  stripeReady = false,
  trialOffered = false,
}: {
  journalShortCode: string;
  journalTitle: string;
  /** Already formatted, e.g. "£150.00". */
  subscriptionPrice: string;
  journalSlug: string;
  returnTo: string;
  signedIn: boolean;
  /** One-off purchases offered alongside subscribing. */
  buyOptions?: BuyOption[];
  stripeReady?: boolean;
  /** Whether this reader could still start a free trial of the journal. */
  trialOffered?: boolean;
}) {
  const subscribeHref = `/account?subscribe=${journalSlug}`;
  const signInHref = `/sign-in?next=${encodeURIComponent(returnTo)}`;
  const buyable = stripeReady ? buyOptions : [];

  return (
    <div className="rounded-2xl border-2 border-accent/30 bg-surface p-8 md:p-10">
      <span
        className="inline-flex items-center gap-2 rounded-full bg-accent/15 px-3 py-1 text-xs"
        style={{ fontFamily: "var(--font-sans)", color: "var(--accent)" }}
      >
        <Lock className="h-3 w-3" />
        Subscribers only
      </span>

      {signedIn ? (
        <>
          <h2
            className="mt-5 text-2xl md:text-3xl leading-tight tracking-tight"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Your account does not include this article yet.
          </h2>
          <p
            className="mt-3 max-w-xl text-base leading-relaxed text-muted-foreground"
            style={{ fontFamily: "var(--font-serif)" }}
          >
            {trialOffered
              ? `Try ${journalTitle} free for ${READER_TRIAL_DAYS} days, then ${subscriptionPrice} a year unless you cancel. You can read every article online during the trial; PDF downloads open when the paid year starts. Or buy just this one.`
              : `Subscribe to ${journalTitle} for ${subscriptionPrice} a year to read every issue and article, or buy just this one.`}
          </p>
          <div
            className="mt-7 flex flex-wrap items-start gap-3"
            style={{ fontFamily: "var(--font-sans)" }}
          >
            <Link href={subscribeHref} className={primary}>
              {trialOffered
                ? `Start a ${READER_TRIAL_DAYS}-day free trial`
                : `Subscribe to ${journalShortCode} (${subscriptionPrice} a year)`}
            </Link>
            {buyable.map((opt) => (
              <BuyButton
                key={`${opt.itemType}-${opt.itemId}`}
                itemType={opt.itemType}
                itemId={opt.itemId}
                label={opt.label}
                returnTo={returnTo}
                signedIn
                variant="secondary"
              />
            ))}
          </div>
          {buyable.length > 0 && (
            <p
              className="mt-5 text-sm text-muted-foreground"
              style={{ fontFamily: "var(--font-serif)" }}
            >
              A one-off purchase is yours permanently. Buying the full issue
              includes this article; buying the article does not include the
              rest of the issue.
            </p>
          )}
        </>
      ) : (
        <>
          <h2
            className="mt-5 text-2xl md:text-3xl leading-tight tracking-tight"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Sign in to read or buy this article.
          </h2>
          <p
            className="mt-3 max-w-xl text-base leading-relaxed text-muted-foreground"
            style={{ fontFamily: "var(--font-serif)" }}
          >
            Purchases are kept in your account, so you can download them
            again at any time. If you already subscribe, signing in unlocks
            this article.
          </p>
          <ul
            className="mt-5 space-y-1.5 text-sm text-foreground"
            style={{ fontFamily: "var(--font-sans)" }}
          >
            <li>
              {journalShortCode} subscription, every issue:{" "}
              <span className="font-semibold">{subscriptionPrice} a year</span>
              {trialOffered &&
                `, with ${READER_TRIAL_DAYS} days free for new subscribers`}
            </li>
            {buyable.map((opt) => (
              <li key={`${opt.itemType}-${opt.itemId}`}>
                {opt.itemType === "article"
                  ? "This article as a PDF"
                  : "The full issue as a PDF"}
                : <span className="font-semibold">{opt.price}</span>
              </li>
            ))}
          </ul>
          <div className="mt-7" style={{ fontFamily: "var(--font-sans)" }}>
            <Link href={signInHref} className={primary}>
              Sign in to purchase
            </Link>
            <p className="mt-3 text-xs text-muted-foreground">
              New here? Signing in with your email creates your account.
            </p>
          </div>
        </>
      )}
      <p
        className="mt-6 border-t border-border pt-5 text-sm text-muted-foreground"
        style={{ fontFamily: "var(--font-sans)" }}
      >
        At a university or library?{" "}
        <Link
          href="/institutions"
          className="underline underline-offset-2 hover:text-foreground"
        >
          Read through your institution
        </Link>
      </p>
    </div>
  );
}
