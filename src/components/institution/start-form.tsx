"use client";

import { startTransition, useActionState } from "react";
import { AuthError, AuthField, AuthSubmit } from "@/components/auth/fields";
import {
  startInstitutionTrial,
  type InstitutionFormState,
} from "@/lib/actions/institutions";
import { INSTITUTION_TYPES, type InstitutionField } from "@/lib/institution-form";

export type InstitutionValues = Record<InstitutionField, string>;

/**
 * Sent by hand rather than through the form's `action`, because React resets
 * a form once its action returns, which would empty it after an error.
 */
export function InstitutionStartForm({
  initial,
  domain,
  price,
  firstPayment,
}: {
  initial: InstitutionValues;
  domain: string;
  price: string;
  firstPayment: string;
}) {
  const [state, action, pending] = useActionState<
    InstitutionFormState,
    FormData
  >(startInstitutionTrial, {});

  const field = (name: InstitutionField) => ({
    name,
    defaultValue: initial[name],
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="grid items-start gap-10 lg:grid-cols-[1fr_22rem]"
      style={{ fontFamily: "var(--font-sans)" }}
    >
      <div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <AuthField
              label="Institution name"
              autoComplete="organization"
              minLength={2}
              maxLength={200}
              {...field("name")}
            />
          </div>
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
              defaultValue={initial.type}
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
            label="Department (optional)"
            required={false}
            maxLength={200}
            {...field("department")}
          />
          <AuthField
            label="Phone (optional)"
            type="tel"
            required={false}
            autoComplete="tel"
            maxLength={50}
            {...field("contactPhone")}
          />
        </div>
        <p className="mt-6 rounded-lg bg-surface-muted px-5 py-4 text-sm leading-relaxed text-muted-foreground">
          Access will open for everyone with an{" "}
          <strong className="break-all font-semibold text-foreground">@{domain}</strong>{" "}
          address, because that&apos;s the address you confirmed.
        </p>
        <label className="mt-6 flex items-start gap-3 text-sm leading-relaxed">
          <input
            type="checkbox"
            name="agree"
            required
            className="mt-0.5 h-5 w-5 shrink-0 accent-primary"
          />
          <span>
            I&apos;m allowed to set this up for my institution, and I understand
            that {price} will be charged each year from {firstPayment} unless we
            cancel.
          </span>
        </label>
        <div className="mt-8 max-w-sm space-y-4">
          <AuthError>{state.error}</AuthError>
          <AuthSubmit pending={pending}>Continue to payment details</AuthSubmit>
        </div>
      </div>

      <aside className="rounded-2xl border border-border bg-surface p-7">
        <h2
          className="text-2xl tracking-tight"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Your order
        </h2>
        <dl className="mt-4 divide-y divide-border border-y border-border text-sm">
          {[
            ["Both journals, whole institution", `${price} a year`],
            ["Free trial", `Until ${firstPayment}`],
            ["First payment", firstPayment],
            ["To pay today", "£0"],
          ].map(([term, detail]) => (
            <div key={term} className="flex justify-between gap-4 py-3">
              <dt className="text-muted-foreground">{term}</dt>
              <dd className="text-right font-medium">{detail}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
          Your card details go to Stripe, our payment provider. We never see
          them.
        </p>
      </aside>
    </form>
  );
}
