import Link from "next/link";
import { listIssues } from "@/lib/admin/queries";
import {
  PageHeader,
  DataTable,
  Badge,
  LinkButton,
} from "@/components/admin/ui";

export const metadata = { title: "Issues" };

export default async function AdminIssuesPage() {
  const rows = await listIssues();

  return (
    <>
      <PageHeader
        title="Issues"
        description="Journal issues and their PDFs. Uploading a PDF here is what makes the subscriber download work."
        action={
          <div className="flex flex-wrap gap-2">
            <LinkButton href="/admin/issues/import">
              Import issue from PDF
            </LinkButton>
            <LinkButton href="/admin/issues/new">New empty issue</LinkButton>
          </div>
        }
      />

      <DataTable head={["Issue", "Journal", "Year", "PDF", "Status", ""]}>
        {rows.map(({ issue, journalShortCode, pdfStatus }) => (
          <tr key={issue.id}>
            <td className="px-4 py-3">
              <Link
                href={`/admin/issues/${issue.id}`}
                className="font-medium underline-offset-4 hover:underline"
              >
                Vol. {issue.volume}, Issue {issue.issue}
              </Link>
              {issue.title && (
                <span className="block text-xs text-muted-foreground">
                  {issue.title}
                </span>
              )}
            </td>
            <td className="px-4 py-3 text-muted-foreground">
              {journalShortCode}
            </td>
            <td className="px-4 py-3 tabular-nums">{issue.year}</td>
            <td className="px-4 py-3">
              {issue.pdfAssetId ? (
                <Badge tone={pdfStatus === "ready" ? "good" : "warn"}>
                  {pdfStatus === "ready"
                    ? `${((issue.pdfSizeKb ?? 0) / 1024).toFixed(1)} MB`
                    : "incomplete"}
                </Badge>
              ) : (
                <Badge tone="warn">none</Badge>
              )}
            </td>
            <td className="px-4 py-3">
              <Badge tone={issue.available ? "good" : "neutral"}>
                {issue.available ? "published" : "hidden"}
              </Badge>
            </td>
            <td className="px-4 py-3 text-right">
              <Link
                href={`/journals/${issue.journalSlug}/issues/${issue.slug}`}
                className="text-xs text-muted-foreground underline underline-offset-4"
              >
                view
              </Link>
            </td>
          </tr>
        ))}
        {rows.length === 0 && (
          <tr>
            <td
              colSpan={6}
              className="px-4 py-8 text-center text-sm text-muted-foreground"
            >
              No issues yet. Run <code>npm run db:seed</code> to import the
              existing content, or create one.
            </td>
          </tr>
        )}
      </DataTable>
    </>
  );
}
