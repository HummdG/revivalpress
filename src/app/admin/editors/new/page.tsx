import { listJournals } from "@/lib/admin/queries";
import { createEditor } from "@/lib/admin/actions/editors";
import { EDITOR_ROLE_LABEL, EDITOR_ROLE_ORDER } from "@/lib/content-types";
import {
  PageHeader,
  Card,
  Field,
  TextArea,
  Select,
  SubmitButton,
  LinkButton,
} from "@/components/admin/ui";

export const metadata = { title: "Add editor" };

export default async function NewEditorPage({
  searchParams,
}: PageProps<"/admin/editors/new">) {
  const sp = await searchParams;
  const preselect = typeof sp.journal === "string" ? sp.journal : undefined;
  const journals = await listJournals();

  return (
    <>
      <PageHeader
        title="Add editor"
        action={<LinkButton href="/admin/editors">Cancel</LinkButton>}
      />

      <Card className="max-w-2xl">
        <form action={createEditor} className="space-y-5">
          <Select
            label="Journal"
            name="journalSlug"
            required
            defaultValue={preselect}
            options={journals.map((j) => ({
              value: j.slug,
              label: `${j.shortCode} — ${j.title}`,
            }))}
          />
          <div className="grid gap-5 sm:grid-cols-3">
            <Field label="Honorific" name="honorific" placeholder="Dr" />
            <Field label="Name" name="name" required />
            <Field label="Country" name="country" />
          </div>
          <Field label="Title" name="title" placeholder="Professor of Law" />
          <Field label="Affiliation" name="affiliation" required />
          <Select
            label="Role"
            name="role"
            defaultValue="editorial-board"
            options={EDITOR_ROLE_ORDER.map((r) => ({
              value: r,
              label: EDITOR_ROLE_LABEL[r],
            }))}
          />
          <TextArea label="Bio" name="bio" rows={5} />
          <div className="pt-2">
            <SubmitButton>Add editor</SubmitButton>
          </div>
        </form>
      </Card>
    </>
  );
}
