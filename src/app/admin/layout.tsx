import Link from "next/link";
import { requireAdmin } from "@/lib/dal";
import { signOutToHome } from "@/lib/actions/auth";

/**
 * Admin shell.
 *
 * force-dynamic because every admin read must be fresh — an editor who saves
 * a change and then sees the old value will reasonably assume the save failed.
 * The public site is the cached side; this side never is.
 *
 * requireAdmin() here covers page rendering. It is NOT the only check: each
 * Server Action calls it again, because actions are POSTs to their own route
 * and neither this layout nor the proxy matcher stands between a caller and
 * them.
 */
export const dynamic = "force-dynamic";

export const metadata = {
  title: { default: "Admin", template: "%s · Admin" },
  robots: { index: false, follow: false },
};

const NAV = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/journals", label: "Journals" },
  { href: "/admin/issues", label: "Issues" },
  { href: "/admin/books", label: "Books" },
  { href: "/admin/editors", label: "Editors" },
  { href: "/admin/prize", label: "Prize" },
  { href: "/admin/pages", label: "Pages" },
  { href: "/admin/guidelines", label: "Guidelines" },
  { href: "/admin/assets", label: "Files" },
  { href: "/admin/sales", label: "Sales" },
  { href: "/admin/institutions", label: "Institutions" },
  { href: "/admin/users", label: "Users" },
];

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireAdmin();

  return (
    <div
      className="min-h-screen bg-surface-muted/30"
      style={{ fontFamily: "var(--font-sans)" }}
    >
      <header className="border-b border-border bg-background">
        <div className="container-wide flex flex-wrap items-center gap-x-6 gap-y-3 py-4">
          <Link href="/admin" className="text-sm font-semibold tracking-tight">
            Revival Press admin
          </Link>
          <nav className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="transition-colors hover:text-foreground"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-4 text-xs text-muted-foreground">
            <span>{session.email}</span>
            <Link href="/" className="underline underline-offset-4">
              View site
            </Link>
            <form action={signOutToHome}>
              <button
                type="submit"
                className="cursor-pointer underline underline-offset-4"
              >
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="container-wide py-10">{children}</main>
    </div>
  );
}
