"use client";

import { useActionState, useState } from "react";
import { AuthError, AuthField, AuthSubmit } from "@/components/auth/fields";
import { sendSignInLink, type AuthFormState } from "@/lib/actions/auth";

/** Sends the usual sign-in link, which also proves the address is theirs. */
export function WorkEmailForm({
  next,
  email: fixed,
  label = "Email me a link",
}: {
  next: string;
  /** Set when they are signed in and only need to confirm this address. */
  email?: string;
  label?: string;
}) {
  const [email, setEmail] = useState(fixed ?? "");
  const [state, action, pending] = useActionState<AuthFormState, FormData>(
    sendSignInLink,
    {},
  );
  return (
    <form
      action={action}
      className="space-y-4"
      style={{ fontFamily: "var(--font-sans)" }}
    >
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="purpose" value="link" />
      <AuthField
        label="Work email"
        name="email"
        type="email"
        autoComplete="email"
        value={email}
        readOnly={Boolean(fixed)}
        onChange={(e) => setEmail(e.target.value)}
        hint="Use the address your institution gave you, not a personal one."
      />
      <AuthError>{state.error}</AuthError>
      <AuthSubmit pending={pending}>{label}</AuthSubmit>
    </form>
  );
}
