import { notFound } from "next/navigation";
import { getEditorRow, getJournalRow } from "@/lib/admin/queries";
import {
  updateEditor,
  attachEditorPhoto,
  deleteEditor,
} from "@/lib/admin/actions/editors";
import { AssetUpload } from "@/components/admin/asset-upload";
import { EDITOR_ROLE_LABEL, EDITOR_ROLE_ORDER } from "@/lib/content-types";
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

export const metadata = { title: "Edit editor" };

export default async function EditEditorPage({
  params,
}: PageProps<"/admin/editors/[id]">) {
  const { id } = await params;
  const editor = await getEditorRow(decodeURIComponent(id));
  if (!editor) notFound();
  const journal = await getJournalRow(editor.journalSlug);

  const save = updateEditor.bind(null, editor.id);
  const attachPhoto = attachEditorPhoto.bind(null, editor.id);
  const remove = deleteEditor.bind(null, editor.id);

  return (
    <>
      <PageHeader
        title={[editor.honorific, editor.name].filter(Boolean).join(" ")}
        description={journal && `${journal.shortCode} — ${journal.title}`}
        action={
          <LinkButton href={`/admin/editors?journal=${editor.journalSlug}`}>
            Back to editors
          </LinkButton>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <form action={save} className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-3">
              <Field
                label="Honorific"
                name="honorific"
                defaultValue={editor.honorific}
                placeholder="Dr"
              />
              <Field
                label="Name"
                name="name"
                defaultValue={editor.name}
                required
              />
              <Field
                label="Country"
                name="country"
                defaultValue={editor.country}
              />
            </div>
            <Field
              label="Title"
              name="title"
              defaultValue={editor.title}
              placeholder="Professor of Law"
            />
            <Field
              label="Affiliation"
              name="affiliation"
              defaultValue={editor.affiliation}
              required
            />
            <div className="grid gap-5 sm:grid-cols-2">
              <Select
                label="Role"
                name="role"
                defaultValue={editor.role}
                options={EDITOR_ROLE_ORDER.map((r) => ({
                  value: r,
                  label: EDITOR_ROLE_LABEL[r],
                }))}
              />
              <Field
                label="Order"
                name="position"
                type="number"
                defaultValue={editor.position}
                hint="Position within their role group."
              />
            </div>
            <TextArea label="Bio" name="bio" rows={6} defaultValue={editor.bio} />
            <div className="pt-2">
              <SubmitButton lastSaved={lastSavedOf(editor)} />
            </div>
          </form>
        </Card>

        <div className="space-y-6">
          <Card>
            <h2 className="mb-4 text-sm font-semibold">Photo</h2>
            <AssetUpload
              kind="editorPhoto"
              ownerId={editor.id}
              accept="image/*"
              label={editor.photoAssetId ? "Replace photo" : "Upload photo"}
              attachAction={attachPhoto}
            />
          </Card>

          <Card>
            <h2 className="mb-2 text-sm font-semibold text-red-700">Remove</h2>
            <form action={remove}>
              <button
                type="submit"
                className="inline-flex h-9 items-center rounded-md border border-red-300 px-4 text-sm text-red-700 transition-colors hover:bg-red-50"
              >
                Remove from board
              </button>
            </form>
          </Card>
        </div>
      </div>
    </>
  );
}
