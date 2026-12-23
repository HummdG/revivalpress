"use client";

import { useActionState } from "react";
import {
  sendSignInLink,
  setPassword,
  type AuthFormState,
} from "@/lib/actions/auth";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/lib/password-rules";
import { AuthError, AuthField, AuthSubmit } from "./fields";

export function SetPasswordForm({
  email,
  next,
  needsCurrent,
}: {
  email: string;
  next: string;
  needsCurrent: boolean;
}) {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(
    setPassword,
    {},
  );
  return (
    <form
      action={action}
      className="mt-10 space-y-4"
      style={{ fontFamily: "var(--font-sans)" }}
    >
      <input type="hidden" name="next" value={next} />
      {/* Lets password managers file the new password under this address. */}
      <input
        type="text"
        name="username"
        value={email}
        autoComplete="username"
        readOnly
        hidden
      />
      {needsCurrent && (
        <AuthField
          label="Current password"
          name="current"
          type="password"
          autoComplete="current-password"
        />
      )}
      <AuthField
        label="New password"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={PASSWORD_MIN}
        maxLength={PASSWORD_MAX}
        hint={`At least ${PASSWORD_MIN} characters. A few unrelated words work well.`}
      />
      <AuthField
        label="New password again"
        name="confirm"
        type="password"
        autoComplete="new-password"
        maxLength={PASSWORD_MAX}
      />
      <AuthError>{state.error}</AuthError>
      <AuthSubmit pending={pending}>Save password</AuthSubmit>
    </form>
  );
}

export function EmailLinkForm({
  email,
  next,
  label,
}: {
  email: string;
  next: string;
  label: string;
}) {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(
    sendSignInLink,
    {},
  );
  return (
    <form
      action={action}
      className="mt-6 space-y-4"
      style={{ fontFamily: "var(--font-sans)" }}
    >
      <input type="hidden" name="email" value={email} />
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="purpose" value="reset" />
      <AuthError>{state.error}</AuthError>
      <button
        type="submit"
        disabled={pending}
        className="block w-full h-12 rounded-full border border-border-strong text-sm font-semibold transition-colors hover:bg-surface-muted disabled:opacity-60"
      >
        {pending ? "Please wait…" : label}
      </button>
    </form>
  );
}
