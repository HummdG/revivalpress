"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { UserRound } from "lucide-react";
import { ACCOUNT_HINT_KEY as HINT_KEY } from "./account-hint";

type SessionUser = { name?: string | null; email?: string | null };

/**
 * The header's account button knows who is signed in only once the browser
 * has asked /api/auth/session (asked here, not on the server, so every
 * public page can stay static). Waiting for that answer made the button
 * appear late on every load, and a long name then pushed the nav aside.
 *
 * So the name last shown is remembered in localStorage, and ACCOUNT_HINT_SCRIPT
 * (./account-hint.ts, inlined in <head> by the root layout) applies it before the first paint:
 * `data-account="in"` on <html> picks which button shows, and the name
 * itself is a CSS variable the button prints with ::before. The server's
 * HTML holds both buttons; CSS shows the right one at once, at its real
 * width. When the session answer arrives it replaces the guess and updates
 * the hint — a stale hint (signed out elsewhere) is corrected then.
 *
 * Only the display name is stored, on the reader's own device. Never the
 * email or anything from the session beyond that.
 */

function rememberAccount(name: string | null) {
  const d = document.documentElement;
  try {
    if (name) localStorage.setItem(HINT_KEY, name);
    else localStorage.removeItem(HINT_KEY);
  } catch {
    // Storage may be disabled; the button still works, it just waits.
  }
  if (name) {
    d.dataset.account = "in";
    d.style.setProperty("--rp-account-name", JSON.stringify(name));
  } else {
    delete d.dataset.account;
    d.style.removeProperty("--rp-account-name");
  }
}

/**
 * Who is signed in, from /api/auth/session (which returns only named
 * fields; see the session callback in src/lib/auth.ts). Re-checked on each
 * navigation. `undefined` means "not known yet", `null` means signed out.
 */
function useSessionUser() {
  const pathname = usePathname();
  const [user, setUser] = useState<SessionUser | null | undefined>(undefined);

  useEffect(() => {
    let current = true;
    fetch("/api/auth/session", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { user?: SessionUser } | null) => {
        if (!current) return;
        const u = data?.user ?? null;
        rememberAccount(u ? displayName(u) : null);
        setUser(u);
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

function SignedIn({ name }: { name?: string }) {
  return (
    <Link href="/account" className={pill} title="Your account">
      <UserRound className="h-4 w-4 shrink-0" />
      {name !== undefined ? (
        <span className="truncate">{name}</span>
      ) : (
        // Before the session answer: the remembered name, printed by CSS.
        <span className="rp-account-name truncate" />
      )}
    </Link>
  );
}

function SignedOut() {
  return (
    <Link href="/sign-in" className={pill}>
      Log in
    </Link>
  );
}

/** Desktop header: "Log in" when signed out, the person's name when in. */
export function AccountButton() {
  const user = useSessionUser();
  if (user) return <SignedIn name={displayName(user)} />;
  if (user === null) return <SignedOut />;
  // Not known yet: both, and the hint on <html> shows one (globals.css).
  return (
    <>
      <span className="rp-account-out contents">
        <SignedOut />
      </span>
      <span className="rp-account-in contents">
        <SignedIn />
      </span>
    </>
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
