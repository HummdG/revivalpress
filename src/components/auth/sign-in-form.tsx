"use client";

import { useActionState, useState } from "react";
import {
  sendSignInLink,
  signInWithPassword,
  type AuthFormState,
} from "@/lib/actions/auth";
import { AuthError, AuthField, AuthSubmit } from "./fields";

type Mode = "password" | "reset" | "link";

const LINK_BUTTON =
  "tap-target underline underline-offset-2 text-muted-foreground hover:text-foreground";

export function SignInForm({ next, error }: { next: string; error?: string }) {
  const [mode, setMode] = useState<Mode>("password");
  const [email, setEmail] = useState("");
  const [signInState, signInAction, signingIn] = useActionState<
    AuthFormState,
    FormData
  >(signInWithPassword, {});
  const [linkState, linkAction, sending] = useActionState<
    AuthFormState,
    FormData
  >(sendSignInLink, {});

  const emailField = (
    <AuthField
      label="Email address"
      name="email"
      type="email"
      autoComplete="username"
      value={email}
      onChange={(e) => setEmail(e.target.value)}
    />
  );

  if (mode === "password") {
    return (
      <div style={{ fontFamily: "var(--font-sans)" }}>
        <form action={signInAction} className="mt-10 space-y-4">
          <input type="hidden" name="next" value={next} />
          {emailField}
          <AuthField
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
          />
          <AuthError>{signInState.error ?? error}</AuthError>
          <AuthSubmit pending={signingIn}>Sign in</AuthSubmit>
        </form>
        <div className="mt-6 flex flex-wrap justify-between gap-3 text-sm">
          <button
            type="button"
            className={LINK_BUTTON}
            onClick={() => setMode("reset")}
          >
            Forgot password?
          </button>
          <button
            type="button"
            className={LINK_BUTTON}
            onClick={() => setMode("link")}
          >
            Email me a sign-in link
          </button>
        </div>
        <div className="mt-10 border-t border-border pt-6 text-center text-sm text-muted-foreground">
          New here, or haven&apos;t chosen a password yet?{" "}
          <button
            type="button"
            className="tap-target underline underline-offset-2 text-foreground"
            onClick={() => setMode("reset")}
          >
            Set up a password
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ fontFamily: "var(--font-sans)" }}>
      <form action={linkAction} className="mt-10 space-y-4">
        <input type="hidden" name="next" value={next} />
        <input type="hidden" name="purpose" value={mode} />
        <p className="text-sm text-muted-foreground">
          {mode === "reset"
            ? "Enter your email and we'll send you a link to choose a password. This also works if you're new."
            : "Enter your email and we'll send you a one-time link to sign in."}
        </p>
        {emailField}
        <AuthError>{linkState.error}</AuthError>
        <AuthSubmit pending={sending}>
          {mode === "reset" ? "Email me a link" : "Send sign-in link"}
        </AuthSubmit>
      </form>
      <button
        type="button"
        className={`mt-6 text-sm ${LINK_BUTTON}`}
        onClick={() => setMode("password")}
      >
        ← Sign in with a password
      </button>
    </div>
  );
}
