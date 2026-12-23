"use client";

const LABEL =
  "block text-xs uppercase tracking-[0.16em] text-muted-foreground";
const INPUT =
  "mt-2 block w-full h-12 rounded-lg border border-border-strong bg-surface px-4 text-base text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-primary";

export function AuthField({
  label,
  hint,
  ...input
}: { label: string; hint?: string } & React.ComponentProps<"input">) {
  return (
    <div>
      <label htmlFor={input.name} className={LABEL}>
        {label}
      </label>
      <input id={input.name} required className={INPUT} {...input} />
      {hint && <p className="mt-2 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function AuthSubmit({
  pending,
  children,
}: {
  pending: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="block w-full h-12 rounded-full bg-foreground text-sm font-semibold text-background transition-opacity hover:opacity-90 disabled:opacity-60"
    >
      {pending ? "Please wait…" : children}
    </button>
  );
}

export function AuthError({ children }: { children?: React.ReactNode }) {
  if (!children) return null;
  return (
    <p
      role="alert"
      className="rounded-lg border border-red-300/40 bg-red-50/50 dark:bg-red-950/20 p-4 text-sm text-red-700 dark:text-red-300"
    >
      {children}
    </p>
  );
}
