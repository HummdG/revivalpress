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
            To attach a PDF, use &ldquo;Attach a PDF&rdquo; under a section. It
            appears as a download button below that section&apos;s text.
          </li>
          <li>
            To link words in the text, write them as{" "}
            <code className="text-foreground">[the words](https://address)</code>.
            The address can be a website or an attached PDF&apos;s link, shown
            under each attachment.
          </li>
        </ul>
      </Card>

      <Card>
        {guidelines ? (
          <PageSectionsEditor
            pageKey="journal-guidelines"
            sections={guidelines.sections}
            withAttachments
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
