import { notFound } from "next/navigation";
import { getArticleRow, getIssueRow } from "@/lib/admin/queries";
import { updateArticle, deleteArticle } from "@/lib/admin/actions/articles";
import {
  PageHeader,
  Card,
  Field,
  TextArea,
  Select,
  SubmitButton,
  LinkButton,
  lastSavedOf,
} from "@/components/admin/ui";
import { articlePath } from "@/lib/urls";

export const metadata = { title: "Edit article" };

export default async function EditArticlePage({
  params,
}: PageProps<"/admin/issues/[id]/articles/[articleId]">) {
  const { id, articleId } = await params;
  const [article, issueRow] = await Promise.all([
    getArticleRow(articleId),
    getIssueRow(id),
  ]);
  if (!article || !issueRow) notFound();

  const save = updateArticle.bind(null, articleId);
  const remove = deleteArticle.bind(null, articleId);

  return (
    <>
      <PageHeader
        title={article.title}
        description={articlePath(issueRow.journalCode, issueRow.issue.slug, article.slug)}
        action={
          <LinkButton href={`/admin/issues/${id}`}>Back to issue</LinkButton>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <form action={save} className="space-y-5">
            <Field
              label="Title"
              name="title"
              defaultValue={article.title}
              required
            />
            <Field
              label="Authors"
              name="authors"
              defaultValue={article.authors.join(", ")}
              hint="Comma-separated."
            />
            <TextArea
              label="Institutions"
              name="affiliations"
              rows={Math.max(2, article.authors.length)}
              defaultValue={article.affiliations.join("\n")}
              hint="One line per author, in the same order as the names, e.g. University of Sharjah, United Arab Emirates. Leave a line empty if an author has none."
            />
            <TextArea
              label="Abstract"
              name="abstract"
              rows={8}
              defaultValue={article.abstract}
            />
            <div className="grid gap-5 sm:grid-cols-3">
              <Field label="Pages" name="pages" defaultValue={article.pages} />
              <Field label="DOI" name="doi" defaultValue={article.doi} />
              <Field
                label="Order"
                name="position"
                type="number"
                defaultValue={article.position}
                hint="Position in the table of contents."
              />
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <Select
                label="Type"
                name="type"
                defaultValue={article.type}
                options={[
                  { value: "article", label: "Article" },
                  { value: "book-review", label: "Book review" },
                  { value: "editorial", label: "Editorial" },
                ]}
              />
              <Select
                label="Access"
                name="accessLevel"
                defaultValue={article.accessLevel}
                options={[
                  { value: "subscriber", label: "Subscribers only" },
                  { value: "open", label: "Open access" },
                ]}
              />
            </div>

            <Field
              label="URL slug"
              name="slug"
              defaultValue={article.slug}
              hint="Changing this breaks any existing link to the article. Editing the title alone leaves it untouched."
            />

            <div className="pt-2">
              <SubmitButton lastSaved={lastSavedOf(article)} />
            </div>
          </form>
        </Card>

        <Card>
          <h2 className="mb-2 text-sm font-semibold text-red-700">
            Delete article
          </h2>
          <p className="mb-3 text-xs text-muted-foreground">
            Removes it from the table of contents and its public URL will 404.
          </p>
          <form action={remove}>
            <button
              type="submit"
              className="inline-flex h-9 items-center rounded-md border border-red-300 px-4 text-sm text-red-700 transition-colors hover:bg-red-50"
            >
              Delete article
            </button>
          </form>
        </Card>
      </div>
    </>
  );
}
