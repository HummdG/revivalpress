"use client";

import { startTransition, useActionState, useRef, useState } from "react";
import { AuthError, AuthField, AuthSubmit } from "@/components/auth/fields";
import {
  startInstitutionTrial,
  type InstitutionFormState,
} from "@/lib/actions/institutions";
import { INSTITUTION_TYPES, type InstitutionField } from "@/lib/institution-form";

export type InstitutionValues = Record<InstitutionField, string>;

const STEPS = ["Your institution", "Your details", "Check and start"];

/**
 * One form in three steps. Every field stays in the page throughout, so it is
 * sent as a whole at the end. Sent by hand rather than through the form's
 * `action`, because React resets a form once its action returns, and that
 * empties the dropdown even though its value is held here.
 */
export function InstitutionStartForm({
  initial,
  domain,
  endsOn,
}: {
  initial: InstitutionValues;
  domain: string;
  endsOn: string;
}) {
  const [values, setValues] = useState(initial);
  const [step, setStep] = useState(0);
  const [state, action, pending] = useActionState<
    InstitutionFormState,
    FormData
  >(startInstitutionTrial, {});
  const form = useRef<HTMLFormElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  function go(to: number) {
    setStep(to);
    requestAnimationFrame(() => heading.current?.focus());
  }

  function next() {
    const inputs = form.current?.querySelectorAll<
      HTMLInputElement | HTMLSelectElement
    >(`[data-step="${step}"] :is(input, select)`);
    for (const input of inputs ?? []) if (!input.reportValidity()) return;
    go(step + 1);
  }

  const field = (name: InstitutionField) => ({
    name,
    value: values[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
      setValues((v) => ({ ...v, [name]: e.target.value })),
  });

  return (
    <form
      ref={form}
      onSubmit={(e) => {
        e.preventDefault();
        // Enter in an early step moves on instead of sending the form.
        if (step < STEPS.length - 1) return next();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      noValidate
      style={{ fontFamily: "var(--font-sans)" }}
    >
      <p className="text-xs text-muted-foreground">
        Step {step + 1} of {STEPS.length}
      </p>
      <h2
        ref={heading}
        tabIndex={-1}
        className="mt-2 text-2xl tracking-tight focus:outline-none"
        style={{ fontFamily: "var(--font-display)" }}
      >
        {STEPS[step]}
      </h2>

      <div data-step={0} hidden={step !== 0} className="mt-6 space-y-5">
        <AuthField
          label="Institution name"
          autoComplete="organization"
          minLength={2}
          maxLength={200}
          {...field("name")}
        />
        <div>
          <label
            htmlFor="type"
            className="block text-xs uppercase tracking-[0.16em] text-muted-foreground"
          >
            Type of institution
          </label>
          <select
            id="type"
            name="type"
            required
            value={values.type}
            onChange={(e) => setValues((v) => ({ ...v, type: e.target.value }))}
            className="mt-2 block h-12 w-full rounded-lg border border-border-strong bg-surface px-4 text-base text-foreground focus:border-primary focus:outline-none"
          >
            <option value="" disabled>
              Choose one
            </option>
            {INSTITUTION_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
        <AuthField
          label="Country"
          autoComplete="country-name"
          minLength={2}
          maxLength={100}
          {...field("country")}
        />
        <AuthField
          label="Department (optional)"
          required={false}
          maxLength={200}
          {...field("department")}
        />
        <AuthField
          label="Website (optional)"
          required={false}
          maxLength={300}
          inputMode="url"
          autoComplete="off"
          {...field("website")}
        />
      </div>

      <div data-step={1} hidden={step !== 1} className="mt-6 space-y-5">
        <AuthField
          label="Your name"
          autoComplete="name"
          minLength={2}
          maxLength={200}
          {...field("contactName")}
        />
        <AuthField
          label="Job title"
          autoComplete="organization-title"
          minLength={2}
          maxLength={200}
          {...field("contactRole")}
        />
        <AuthField
          label="Phone (optional)"
          type="tel"
          required={false}
          autoComplete="tel"
          maxLength={50}
          {...field("contactPhone")}
        />
        <AuthField
          label="Expected number of readers (optional)"
          required={false}
          inputMode="numeric"
          pattern="[0-9]{0,7}"
          title="Digits only"
          hint="A rough figure is fine. It helps us suggest a price later."
          {...field("estimatedReaders")}
        />
      </div>

      <div data-step={2} hidden={step !== 2} className="mt-6">
        <dl className="divide-y divide-border border-y border-border text-sm">
          {[
            ["Institution", values.name],
            ["Contact", `${values.contactName}, ${values.contactRole}`],
            ["Who gets access", `Anyone with an @${domain} address`],
            ["What they can read", "Every article in our journals, on the site"],
            ["PDF downloads", "Not during the trial"],
            ["Trial ends", endsOn],
            ["Cost", "Free. No card, and nothing is charged when it ends."],
          ].map(([term, detail]) => (
            <div key={term} className="grid gap-1 py-3 sm:grid-cols-[11rem_1fr]">
              <dt className="text-muted-foreground">{term}</dt>
              <dd className="min-w-0 break-words">{detail}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="mt-8 space-y-4">
        <AuthError>{state.error}</AuthError>
        {step < STEPS.length - 1 ? (
          <AuthSubmit pending={false}>Continue</AuthSubmit>
        ) : (
          <AuthSubmit pending={pending}>Start free trial</AuthSubmit>
        )}
        {step > 0 && (
          <button
            type="button"
            className="tap-target text-sm text-muted-foreground underline underline-offset-2 hover:text-foreground"
            onClick={() => go(step - 1)}
          >
            ← Back
          </button>
        )}
      </div>
    </form>
  );
}
