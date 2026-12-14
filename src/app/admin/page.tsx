import Link from "next/link";
import { getAdminCounts } from "@/lib/admin/queries";
import { isStorageConfigured } from "@/lib/storage/r2";
import { isStripeConfigured } from "@/lib/stripe";
import { PageHeader, Card } from "@/components/admin/ui";

export const metadata = { title: "Overview" };

const TILES = [
  { key: "journals", label: "Journals", href: "/admin/journals" },
  { key: "issues", label: "Issues", href: "/admin/issues" },
  { key: "articles", label: "Articles", href: "/admin/issues" },
  { key: "books", label: "Books", href: "/admin/books" },
  { key: "editors", label: "Editors", href: "/admin/editors" },
  { key: "assets", label: "Files", href: "/admin/assets" },
  { key: "users", label: "Users", href: "/admin/users" },
] as const;

export default async function AdminOverviewPage() {
  const counts = await getAdminCounts();
  const storage = isStorageConfigured();
  const stripe = isStripeConfigured();

  return (
    <>
      <PageHeader
        title="Overview"
        description="Everything on the public site is edited from here."
      />

      <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {TILES.map((t) => (
          <Link
            key={t.key}
            href={t.href}
            className="rounded-lg border border-border bg-background p-5 transition-colors hover:bg-surface-muted"
          >
            <span className="block text-3xl tabular-nums">
              {counts[t.key as keyof typeof counts]}
            </span>
            <span className="mt-1 block text-sm text-muted-foreground">
              {t.label}
            </span>
          </Link>
        ))}
      </div>

      {(!storage || !stripe) && (
        <Card className="mt-8">
          <h2 className="text-sm font-semibold">Configuration</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            {!storage && (
              <li>
                <strong className="text-foreground">File storage is off.</strong>{" "}
                Uploads and issue PDF downloads will not work until the R2
                variables are set. Existing images under /images still display.
              </li>
            )}
            {!stripe && (
              <li>
                <strong className="text-foreground">Stripe is off.</strong>{" "}
                Subscribe buttons are disabled until the Stripe keys are set.
              </li>
            )}
          </ul>
        </Card>
      )}
    </>
  );
}
