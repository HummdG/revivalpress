import Link from "next/link";
import { Lock } from "lucide-react";
import { BuyButton } from "@/components/billing/buy-button";

type BuyOption = {
  itemType: "article" | "issue";
  itemId: string;
  label: string;
};

export function AccessGate({
  journalShortCode,
  journalTitle,
  subscriptionPrice,
  journalSlug,
  returnTo,
  signedIn,
  buyOptions = [],
  stripeReady = false,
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
}) {
  const subscribeHref = `/account?subscribe=${journalSlug}`;
  const signInHref = `/sign-in?next=${encodeURIComponent(returnTo)}`;
  const showBuy = stripeReady && buyOptions.length > 0;

  return (
    <div className="rounded-2xl border-2 border-accent/30 bg-surface p-8 md:p-10">
      <span
        className="inline-flex items-center gap-2 rounded-full bg-accent/15 px-3 py-1 text-xs"
        style={{ fontFamily: "var(--font-sans)", color: "var(--accent)" }}
      >
        <Lock className="h-3 w-3" />
        Subscribers only
      </span>
      <h2
        className="mt-5 text-2xl md:text-3xl leading-tight tracking-tight"
        style={{ fontFamily: "var(--font-display)" }}
      >
        Continue reading with a {journalShortCode} subscription.
      </h2>
      <p
        className="mt-3 max-w-xl text-base leading-relaxed text-muted-foreground"
        style={{ fontFamily: "var(--font-serif)" }}
      >
        A yearly subscription to {journalTitle} is {subscriptionPrice} and
        includes every issue and article PDF.
      </p>
      <div
        className="mt-7 flex flex-wrap gap-3"
        style={{ fontFamily: "var(--font-sans)" }}
      >
        <Link
          href={subscribeHref}
          className="inline-flex h-11 items-center justify-center rounded-full bg-foreground px-6 text-sm font-medium text-background transition-opacity hover:opacity-90"
        >
          Subscribe ({subscriptionPrice} a year)
        </Link>
        {!signedIn && (
          <Link
            href={signInHref}
            className="inline-flex h-11 items-center justify-center rounded-full border border-border-strong px-6 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted"
          >
            Sign in
          </Link>
        )}
      </div>

      {showBuy && (
        <div className="mt-8 border-t border-border pt-7">
          <p
            className="text-sm text-muted-foreground"
            style={{ fontFamily: "var(--font-serif)" }}
          >
            Not ready to subscribe? Buy this outright instead — a one-off
            payment, yours permanently.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            {buyOptions.map((opt, i) => (
              <BuyButton
                key={`${opt.itemType}-${opt.itemId}`}
                itemType={opt.itemType}
                itemId={opt.itemId}
                label={opt.label}
                returnTo={returnTo}
                signedIn={signedIn}
                variant={i === 0 ? "primary" : "secondary"}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
