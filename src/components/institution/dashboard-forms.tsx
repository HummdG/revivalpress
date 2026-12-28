"use client";

import { useActionState, useState } from "react";
import {
  addAdministrator,
  openInstitutionBilling,
  setUpInstitutionPayment,
  type InstitutionFormState,
} from "@/lib/actions/institutions";

const BASE =
  "inline-flex min-h-11 items-center justify-center rounded-full px-6 text-sm font-semibold transition disabled:opacity-60";
export const PRIMARY = `${BASE} bg-foreground text-background hover:opacity-90`;
export const SECONDARY = `${BASE} border border-border-strong hover:bg-surface-muted`;

function Message({ state }: { state: InstitutionFormState }) {
  if (state.error) {
    return (
      <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300" style={SANS}>
        {state.error}
      </p>
    );
  }
  return (
    <p role="status" className="mt-3 text-sm text-primary empty:hidden" style={SANS}>
      {state.done}
    </p>
  );
}

const SANS = { fontFamily: "var(--font-sans)" };

export function SetUpPaymentButton({ label }: { label: string }) {
  const [state, action, pending] = useActionState<InstitutionFormState>(
    setUpInstitutionPayment,
    {},
  );
  return (
    <form action={action} style={SANS}>
      <button type="submit" disabled={pending} className={PRIMARY}>
        {pending ? "Please wait…" : label}
      </button>
      <Message state={state} />
    </form>
  );
}

/** Each opens Stripe's own page for that job. */
export function BillingButtons({
  buttons,
}: {
  buttons: { to: "card" | "receipts" | "cancel"; label: string }[];
}) {
  const [state, action, pending] = useActionState<InstitutionFormState, FormData>(
    openInstitutionBilling,
    {},
  );
  return (
    <form action={action} style={SANS}>
      <div className="flex flex-wrap gap-2.5">
        {buttons.map((b) => (
          <button
            key={b.to}
            type="submit"
            name="to"
            value={b.to}
            disabled={pending}
            className={SECONDARY}
          >
            {b.label}
          </button>
        ))}
      </div>
      <Message state={state} />
    </form>
  );
}

export function AddAdministratorForm({ domain }: { domain: string }) {
  const [state, action, pending] = useActionState<InstitutionFormState, FormData>(
    addAdministrator,
    {},
  );
  return (
    <form action={action} style={SANS}>
      <label htmlFor="admin-email" className="block text-sm font-semibold">
        Add an administrator
      </label>
      <div className="mt-2 flex flex-wrap gap-2.5">
        <input
          id="admin-email"
          name="email"
          type="email"
          required
          maxLength={254}
          placeholder={`name@${domain}`}
          className="h-11 min-w-0 flex-[1_1_16rem] rounded-lg border border-border-strong bg-surface px-4 text-base focus:border-primary focus:outline-none sm:max-w-sm"
        />
        <button type="submit" disabled={pending} className={SECONDARY}>
          {pending ? "Adding…" : "Add"}
        </button>
      </div>
      <Message state={state} />
    </form>
  );
}

export function CopyMessage({
  text,
  label = "Copy message",
  secondary = false,
}: {
  text: string;
  label?: string;
  secondary?: boolean;
}) {
  const [result, setResult] = useState("");
  return (
    <div style={SANS}>
      <button
        type="button"
        className={secondary ? SECONDARY : PRIMARY}
        onClick={() =>
          navigator.clipboard.writeText(text).then(
            () => setResult("Copied. Paste it into an email."),
            () => setResult("Your browser blocked copying. Select the text instead."),
          )
        }
      >
        {label}
      </button>
      <p role="status" className="mt-3 text-sm text-muted-foreground empty:hidden" style={SANS}>
        {result}
      </p>
    </div>
  );
}
