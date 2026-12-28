"use client";

import { useActionState } from "react";
import { addReader, type AddReaderState } from "@/lib/admin/actions/users";

export function AddReaderForm() {
  const [state, action, pending] = useActionState<AddReaderState, FormData>(
    addReader,
    {},
  );
  return (
    <form action={action}>
      <label htmlFor="reader-email" className="sr-only">
        Email address
      </label>
      <div className="flex flex-wrap gap-2">
        <input
          id="reader-email"
          name="email"
          type="email"
          required
          maxLength={254}
          autoComplete="off"
          placeholder="name@example.com"
          className="h-9 min-w-0 flex-[1_1_16rem] rounded-md border border-border bg-background px-3 text-sm sm:max-w-sm"
        />
        <button
          type="submit"
          disabled={pending}
          className="h-9 rounded-md bg-foreground px-4 text-sm font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {pending ? "Adding…" : "Add reader"}
        </button>
      </div>
      {state.error ? (
        <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">
          {state.error}
        </p>
      ) : (
        <p role="status" className="mt-3 text-sm text-primary empty:hidden">
          {state.done}
        </p>
      )}
    </form>
  );
}
