import Link from "next/link";
import { listJournals } from "@/lib/admin/queries";
import { PageHeader, DataTable, Badge, SavedCell } from "@/components/admin/ui";
import { journalPath } from "@/lib/urls";

export const metadata = { title: "Journals" };

export default async function AdminJournalsPage() {
  const journals = await listJournals();

  return (
    <>
      <PageHeader
        title="Journals"
        description="Creating a new journal also needs a Stripe product and price before it can be subscribed to, so it is deliberately not a one-click action here."
      />

      <DataTable head={["Journal", "Code", "Tier", "Status", "Last saved", ""]}>
        {journals.map((j) => (
          <tr key={j.slug}>
            <td className="px-4 py-3">
              <Link
                href={`/admin/journals/${j.slug}`}
                className="font-medium underline-offset-4 hover:underline"
              >
                {j.title}
              </Link>
              <span className="block text-xs text-muted-foreground">
                {j.tagline}
              </span>
            </td>
            <td className="px-4 py-3">{j.shortCode}</td>
            <td className="px-4 py-3">
              {j.subscriptionTier ? (
                <Badge tone="good">{j.subscriptionTier}</Badge>
              ) : (
                <Badge tone="warn">not set</Badge>
              )}
            </td>
            <td className="px-4 py-3">
              <Badge tone={j.published ? "good" : "neutral"}>
                {j.published ? "published" : "hidden"}
              </Badge>
            </td>
            <SavedCell row={j} />
            <td className="px-4 py-3 text-right">
              <Link
                href={journalPath(j.urlCode)}
                className="text-xs text-muted-foreground underline underline-offset-4"
              >
                view
              </Link>
            </td>
          </tr>
        ))}
      </DataTable>
    </>
  );
}
