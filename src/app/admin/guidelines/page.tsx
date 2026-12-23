import { getPageRow } from "@/lib/admin/queries";
import { PageSectionsEditor } from "@/components/admin/page-sections-editor";
import { PageHeader, Card, LinkButton } from "@/components/admin/ui";

export const metadata = { title: "Author guidelines" };

export default async function AdminGuidelinesPage() {
  const guidelines = await getPageRow("journal-guidelines");

  return (
    <>
      <PageHeader
        title="Author guidelines"
        description="The Detailed Guidelines for Journal Contributors page. Each section appears in the page's contents list, in order."
        action={
          <LinkButton href="/journals/journal-author-guidelines">
            View page
          </LinkButton>
        }
      />

      <Card className="mb-6">
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
          <li>Separate paragraphs with a blank line.</li>
          <li>
            In a section whose heading starts &ldquo;General information&rdquo;,
            each paragraph is shown as a bullet point.
          </li>
          <li>
            A section headed &ldquo;Citations&rdquo; also shows the button to
            download the formatting and citations style PDF.
          </li>
          <li>
            The phrases &ldquo;Ethics in Social Science and Humanities&rdquo;,
            &ldquo;ESRC framework for research ethics&rdquo; and
            &ldquo;https://home.heinonline.org&rdquo; are linked to their
            sources automatically.
          </li>
        </ul>
      </Card>

      <Card>
        {guidelines ? (
          <PageSectionsEditor
            pageKey="journal-guidelines"
            sections={guidelines.sections}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            This page has not been added to the database yet.
          </p>
        )}
      </Card>
    </>
  );
}
