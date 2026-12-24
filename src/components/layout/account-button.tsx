"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { UserRound } from "lucide-react";

type SessionUser = { name?: string | null; email?: string | null };

/**
 * Who is signed in, read in the browser from /api/auth/session (which
 * returns only named fields; see the session callback in src/lib/auth.ts).
 *
 * Asked here rather than on the server so the header, and with it every
 * public page, can stay static. Re-checked on each navigation, so signing in
 * or out shows up as soon as the next page loads. `undefined` means "not
 * known yet", `null` means signed out.
 */
function useSessionUser() {
  const pathname = usePathname();
  const [user, setUser] = useState<SessionUser | null | undefined>(undefined);

  useEffect(() => {
    let current = true;
    fetch("/api/auth/session", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { user?: SessionUser } | null) => {
        if (current) setUser(data?.user ?? null);
      })
      .catch(() => {
        if (current) setUser(null);
      });
    return () => {
      current = false;
    };
  }, [pathname]);

  return user;
}

/** What to call someone in the header: their name, else their email. */
function displayName(user: SessionUser) {
  return user.name?.trim() || user.email?.split("@")[0] || "Account";
}

const pill =
  "inline-flex max-w-[9rem] lg:max-w-[14rem] items-center gap-2 rounded-full bg-foreground px-5 py-2.5 text-[15px] font-semibold text-background transition-opacity hover:opacity-90";

/** Desktop header: "Log in" when signed out, the person's name when in. */
export function AccountButton() {
  const user = useSessionUser();

  if (user) {
    return (
      <Link href="/account" className={pill} title="Your account">
        <UserRound className="h-4 w-4 shrink-0" />
        <span className="truncate">{displayName(user)}</span>
      </Link>
    );
  }
  return (
    <Link
      href="/sign-in"
      className={pill}
      // Kept in place but hidden until the session is known, so a signed-in
      // reader does not see "Log in" flash before their name.
      style={user === undefined ? { visibility: "hidden" } : undefined}
    >
      Log in
    </Link>
  );
}

/** The same choice for the mobile menu. */
export function AccountMenuItem({
  className,
  style,
  onNavigate,
}: {
  className: string;
  style?: React.CSSProperties;
  onNavigate: () => void;
}) {
  const user = useSessionUser();
  return (
    <Link
      href={user ? "/account" : "/sign-in"}
      onClick={onNavigate}
      className={className}
      style={style}
    >
      {user ? `Account · ${displayName(user)}` : "Log in"}
    </Link>
  );
}
