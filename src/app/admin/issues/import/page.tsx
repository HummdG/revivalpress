import { listJournals, listIssues } from "@/lib/admin/queries";
import { PageHeader, LinkButton } from "@/components/admin/ui";
import { IssueImport } from "@/components/admin/issue-import";

export const metadata = { title: "Import issue" };

// Also covers the Server Actions used here. A typical issue takes a few
// seconds to read and a few more to split.
export const maxDuration = 120;

export default async function ImportIssuePage() {
  const [journals, issues] = await Promise.all([listJournals(), listIssues()]);

  return (
    <>
      <PageHeader
        title="Import issue from PDF"
        description="Upload the complete issue. The articles are found for you to check, then you publish."
        action={<LinkButton href="/admin/issues">Back to issues</LinkButton>}
      />
      <IssueImport
        journals={journals.map((j) => ({
          slug: j.slug,
          title: j.title,
          shortCode: j.shortCode,
        }))}
        existing={issues.map(({ issue }) => ({
          id: issue.id,
          journalSlug: issue.journalSlug,
          volume: issue.volume,
          issue: issue.issue,
        }))}
      />
    </>
  );
}
