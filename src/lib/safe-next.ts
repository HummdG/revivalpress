import type { UserRole } from "./db/schema";

/**
 * Returns `value` only if it is a path on this site. `?next=` is attacker
 * controlled, so an unchecked redirect could send someone who just signed in
 * to a look-alike site. Parsed rather than pattern-matched, because browsers
 * also treat "/\evil.com" and "/<tab>/evil.com" as absolute.
 */
export function safeNext(value: unknown): string | null {
  if (typeof value !== "string" || !value.startsWith("/")) return null;
  const base = "http://internal.invalid";
  if (!URL.canParse(value, base)) return null;
  const url = new URL(value, base);
  if (url.origin !== base) return null;
  const path = url.pathname + url.search + url.hash;
  // "/.//evil.com" normalises to "//evil.com".
  if (path.startsWith("//")) return null;
  // Would only bounce straight back here.
  if (url.pathname === "/sign-in" || url.pathname === "/set-password") {
    return null;
  }
  return path;
}

/** Where someone goes once signed in: back to what they were doing, or home. */
export function destinationFor(role: UserRole, next: unknown): string {
  return safeNext(next) ?? (role === "admin" ? "/admin" : "/account");
}

/** `path` with a checked `next` carried along. */
export function withNext(path: string, next: unknown): string {
  const safe = safeNext(next);
  return safe ? `${path}?next=${encodeURIComponent(safe)}` : path;
}
