import { notFound } from "next/navigation";
import { getIssueRow } from "@/lib/admin/queries";
import { createArticle } from "@/lib/admin/actions/articles";
import {
  PageHeader,
  Card,
  Field,
  TextArea,
  Select,
  SubmitButton,
  LinkButton,
} from "@/components/admin/ui";

export const metadata = { title: "New article" };

export default async function NewArticlePage({
  params,
}: PageProps<"/admin/issues/[id]/articles/new">) {
  const { id } = await params;
  const row = await getIssueRow(id);
  if (!row) notFound();

  const create = createArticle.bind(null, id);

  return (
    <>
      <PageHeader
        title="New article"
        description={`Vol. ${row.issue.volume}, Issue ${row.issue.issue}`}
        action={<LinkButton href={`/admin/issues/${id}`}>Cancel</LinkButton>}
      />

      <Card className="max-w-2xl">
        <form action={create} className="space-y-5">
          <Field
            label="Title"
            name="title"
            required
            hint="The URL slug is generated from this and then fixed — later title edits will not move the article."
          />
          <Field
            label="Authors"
            name="authors"
            required
            hint="Comma-separated."
          />
          <TextArea
            label="Institutions"
            name="affiliations"
            rows={3}
            hint="One line per author, in the same order as the names, e.g. University of Sharjah, United Arab Emirates. Leave a line empty if an author has none."
          />
          <TextArea label="Abstract" name="abstract" rows={6} />
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Pages" name="pages" placeholder="38–61" />
            <Field label="DOI" name="doi" />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <Select
              label="Type"
              name="type"
              defaultValue="article"
              options={[
                { value: "article", label: "Article" },
                { value: "book-review", label: "Book review" },
                { value: "editorial", label: "Editorial" },
              ]}
            />
            <Select
              label="Access"
              name="accessLevel"
              defaultValue="subscriber"
              options={[
                { value: "subscriber", label: "Subscribers only" },
                { value: "open", label: "Open access" },
              ]}
            />
          </div>
          <div className="pt-2">
            <SubmitButton>Create article</SubmitButton>
          </div>
        </form>
      </Card>
    </>
  );
}
