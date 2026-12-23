"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Props = {
  itemType: "article" | "issue";
  itemId: string;
  label: string;
  /** Sign-in is required to own a purchase; where to return afterwards. */
  returnTo: string;
  /** Omit on static pages; the server answers 401 and we go to sign-in. */
  signedIn?: boolean;
  variant?: "primary" | "secondary";
};

/**
 * Starts a one-off Stripe Checkout for an article or an issue.
 *
 * The price is never sent from here — the server decides it from the item
 * type, so the amount can't be tampered with in the request.
 */
export function BuyButton({
  itemType,
  itemId,
  label,
  returnTo,
  signedIn,
  variant = "primary",
}: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const className =
    variant === "primary"
      ? "inline-flex h-11 items-center justify-center rounded-full bg-foreground px-6 text-sm font-semibold text-background transition-opacity hover:opacity-90 disabled:opacity-60"
      : "inline-flex h-11 items-center justify-center rounded-full border border-border-strong px-6 text-sm font-semibold text-foreground transition-colors hover:bg-surface-muted disabled:opacity-60";

  async function buy() {
    if (signedIn === false) {
      router.push(`/sign-in?next=${encodeURIComponent(returnTo)}`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/stripe/purchase", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ itemType, itemId }),
      });
      if (res.status === 401) {
        router.push(`/sign-in?next=${encodeURIComponent(returnTo)}`);
        return;
      }
      const data = (await res.json()) as {
        url?: string;
        error?: string;
        alreadyOwned?: boolean;
      };

      if (data.alreadyOwned) {
        // Already paid. An article page re-renders unlocked; a static issue
        // page cannot, so say so as well.
        setError("You already own this. Use the download link.");
        setBusy(false);
        router.refresh();
        return;
      }
      if (!res.ok || !data.url) {
        setError(data.error ?? "Could not start checkout. Please try again.");
        setBusy(false);
        return;
      }
      window.location.href = data.url;
    } catch {
      setError("Could not reach the payment service. Please try again.");
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex flex-col gap-1.5">
      <button
        type="button"
        onClick={buy}
        disabled={busy}
        className={className}
        style={{ fontFamily: "var(--font-sans)" }}
      >
        {busy ? "Redirecting…" : label}
      </button>
      {error && (
        <span className="text-xs text-red-700" role="alert">
          {error}
        </span>
      )}
    </span>
  );
}
