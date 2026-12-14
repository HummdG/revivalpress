import Link from "next/link";
import { listIssues, listJournals } from "@/lib/admin/queries";
import { cn } from "@/lib/utils";
import {
  PageHeader,
  DataTable,
  Badge,
  LinkButton,
} from "@/components/admin/ui";

export const metadata = { title: "Issues" };

export default async function AdminIssuesPage({
  searchParams,
}: PageProps<"/admin/issues">) {
  const [{ journal }, journals, all] = await Promise.all([
    searchParams,
    listJournals(),
    listIssues(),
  ]);
  // ?journal=ltims. Anything unrecognised shows every issue.
  const selected = journals.find((j) => j.shortCode.toLowerCase() === journal);
  const rows = selected
    ? all.filter(({ issue }) => issue.journalSlug === selected.slug)
    : all;
  const filters = [
    { label: "All", title: "All journals", href: "/admin/issues", count: all.length, active: !selected },
    ...journals.map((j) => ({
      label: j.shortCode,
      title: j.title,
      href: `/admin/issues?journal=${j.shortCode.toLowerCase()}`,
      count: all.filter(({ issue }) => issue.journalSlug === j.slug).length,
      active: j === selected,
    })),
  ];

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

      <nav
        aria-label="Filter by journal"
        className="mb-4 inline-flex flex-wrap gap-1 rounded-lg border border-border bg-background p-1"
      >
        {filters.map((f) => (
          <Link
            key={f.href}
            href={f.href}
            title={f.title}
            scroll={false}
            aria-current={f.active ? "page" : undefined}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm transition-colors",
              f.active
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:bg-surface-muted hover:text-foreground",
            )}
          >
            {f.label}{" "}
            <span className="tabular-nums opacity-70">{f.count}</span>
          </Link>
        ))}
      </nav>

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
              No issues yet. Import one from a PDF to get started.
            </td>
          </tr>
        )}
      </DataTable>
    </>
  );
}
