"use client";

import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { Check } from "lucide-react";
import { formatSavedAt } from "@/lib/admin/saved-at";


export type LastSaved = { updatedAt?: Date | null; updatedBy?: string | null };

/**
 * The admin forms post straight to Server Actions, so without this nothing on
 * screen changes when a save succeeds. Shows "Saving…" while the action runs
 * and "Saved" for a few seconds once it returns. A failed action throws to
 * the error boundary instead, so "Saved" is never shown for a save that
 * did not happen.
 *
 * Pass `lastSaved` (any row with updatedAt / updatedBy, the row itself is
 * fine) on edit forms to show who saved the record last and when.
 */
export function SubmitButton({
  children = "Save",
  lastSaved,
}: {
  children?: React.ReactNode;
  lastSaved?: LastSaved;
}) {
  const { pending } = useFormStatus();
  const [wasPending, setWasPending] = useState(false);
  const [saved, setSaved] = useState(false);

  // Adjusting state during render when `pending` changes (React's pattern
  // for deriving state from a changing value).
  if (pending !== wasPending) {
    setWasPending(pending);
    setSaved(!pending);
  }

  useEffect(() => {
    if (!saved) return;
    const t = setTimeout(() => setSaved(false), 3000);
    return () => clearTimeout(t);
  }, [saved]);

  return (
    <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-9 items-center rounded-md bg-foreground px-4 text-sm font-medium text-background transition-opacity hover:opacity-90 disabled:cursor-wait disabled:opacity-60"
      >
        {pending ? "Saving…" : children}
      </button>
      <span role="status" aria-live="polite" className="text-sm text-primary">
        {saved && (
          <span className="inline-flex items-center gap-1">
            <Check className="h-4 w-4" />
            Saved
          </span>
        )}
      </span>
      {lastSaved && !saved && !pending && <LastSavedNote {...lastSaved} />}
    </span>
  );
}

function LastSavedNote({ updatedAt, updatedBy }: LastSaved) {
  if (!updatedAt) {
    return (
      <span className="text-xs text-muted-foreground">
        No saves recorded yet
      </span>
    );
  }
  return (
    <span className="text-xs text-muted-foreground">
      Last saved{" "}
      <time dateTime={updatedAt.toISOString()}>
        {formatSavedAt(updatedAt)}
      </time>
      {updatedBy && <> by {updatedBy}</>}
    </span>
  );
}
