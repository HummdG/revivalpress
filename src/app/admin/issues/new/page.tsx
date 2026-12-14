import { listJournals } from "@/lib/admin/queries";
import { createIssue } from "@/lib/admin/actions/issues";
import {
  PageHeader,
  Card,
  Field,
  TextArea,
  Select,
  Checkbox,
  SubmitButton,
  LinkButton,
} from "@/components/admin/ui";

export const metadata = { title: "New issue" };

export default async function NewIssuePage() {
  const journals = await listJournals();

  return (
    <>
      <PageHeader
        title="New issue"
        action={<LinkButton href="/admin/issues">Cancel</LinkButton>}
      />

      <Card className="max-w-2xl">
        <form action={createIssue} className="space-y-5">
          <Select
            label="Journal"
            name="journalSlug"
            required
            options={journals.map((j) => ({
              value: j.slug,
              label: `${j.shortCode} — ${j.title}`,
            }))}
          />

          <div className="grid gap-5 sm:grid-cols-3">
            <Field label="Volume" name="volume" type="number" required />
            <Field label="Issue" name="issue" type="number" required />
            <Field label="Year" name="year" type="number" required />
          </div>

          <Field
            label="Published"
            name="publishedAt"
            type="date"
            hint="Used for ordering and the sitemap."
          />
          <Field label="Title" name="title" hint="Optional themed title." />
          <TextArea label="Theme blurb" name="themeBlurb" rows={4} />

          <Checkbox
            label="Available"
            name="available"
            defaultChecked
            hint="Uncheck to hide this issue from the public site."
          />

          <div className="pt-2">
            <SubmitButton>Create issue</SubmitButton>
          </div>
        </form>
      </Card>
    </>
  );
}
