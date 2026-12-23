import Link from "next/link";
import {
  listEditors,
  listJournals,
  listFeaturedEditors,
} from "@/lib/admin/queries";
import {
  createFeaturedEditor,
  updateFeaturedEditor,
  deleteFeaturedEditor,
  attachFeaturedEditorPhoto,
} from "@/lib/admin/actions/editors";
import { AssetUpload } from "@/components/admin/asset-upload";
import { EDITOR_ROLE_LABEL, EDITOR_ROLE_ORDER } from "@/lib/content-types";
import {
  PageHeader,
  Card,
  DataTable,
  Field,
  SubmitButton,
  LinkButton,
  Badge,
  lastSavedOf,
  SavedCell,
} from "@/components/admin/ui";
import {
  FilterBar,
  JournalFilter,
  filterHref,
  pickJournal,
} from "@/components/admin/journal-filter";

export const metadata = { title: "Editors" };

export default async function AdminEditorsPage({
  searchParams,
}: PageProps<"/admin/editors">) {
  const sp = await searchParams;
  const [journals, allEditors, featured] = await Promise.all([
    listJournals(),
    listEditors(),
    listFeaturedEditors(),
  ]);
  const selected = pickJournal(journals, sp.journal);
  const role = EDITOR_ROLE_ORDER.find((r) => r === sp.role);
  // Each filter's counts allow for the other one, so a number always says how
  // many rows that button would show.
  const inJournal = allEditors.filter(
    (e) => !selected || e.journalSlug === selected.slug,
  );
  const inRole = allEditors.filter((e) => !role || e.role === role);
  const editors = inJournal.filter((e) => !role || e.role === role);
  const journalParam = selected?.shortCode.toLowerCase();
  const acronym = new Map(journals.map((j) => [j.slug, j.shortCode]));
  const savedName = (() => {
    if (!sp.saved) return undefined;
    const e = allEditors.find((x) => x.id === sp.saved);
    if (e) return [e.honorific, e.name].filter(Boolean).join(" ");
    return featured.find((f) => f.id === sp.saved)?.name;
  })();

  return (
    <>
      <PageHeader
        title="Editors"
        description="Journal editorial boards, plus the small featured list shown on /books."
        action={
          <LinkButton
            href={`/admin/editors/new${selected ? `?journal=${selected.slug}` : ""}`}
          >
            Add editor
          </LinkButton>
        }
      />

      {savedName && (
        <p
          role="status"
          className="mb-4 rounded-md border border-green-300 bg-green-50 px-4 py-2.5 text-sm text-green-900"
        >
          Saved changes to {savedName}. The public pages update within a
          minute.
        </p>
      )}

      <p className="mb-4 text-sm text-muted-foreground">
        Click a name or Edit to change someone&apos;s details, role, order,
        bio or photo, or to remove them.
      </p>

      <div className="mb-4 flex flex-wrap gap-3">
        <JournalFilter
          basePath="/admin/editors"
          journals={journals}
          selected={selected}
          rowSlugs={inRole.map((e) => e.journalSlug)}
          keep={{ role }}
        />
        <FilterBar
          label="Filter by role"
          options={[
            {
              label: "All roles",
              href: filterHref("/admin/editors", { journal: journalParam }),
              count: inJournal.length,
              active: !role,
            },
            ...EDITOR_ROLE_ORDER.map((r) => ({
              label: EDITOR_ROLE_LABEL[r],
              href: filterHref("/admin/editors", {
                journal: journalParam,
                role: r,
              }),
              count: inJournal.filter((e) => e.role === r).length,
              active: r === role,
            })),
          ]}
        />
      </div>

      <DataTable head={["Name", "Role", "Affiliation", "Journal", "Last saved", ""]}>
        {editors.map((e) => (
          <tr key={e.id}>
            <td className="px-4 py-3">
              <Link
                href={`/admin/editors/${encodeURIComponent(e.id)}`}
                className="font-medium underline decoration-border underline-offset-4 hover:decoration-foreground"
              >
                {[e.honorific, e.name].filter(Boolean).join(" ")}
              </Link>
            </td>
            <td className="px-4 py-3 text-muted-foreground">
              {EDITOR_ROLE_LABEL[e.role]}
            </td>
            <td className="px-4 py-3 text-muted-foreground">{e.affiliation}</td>
            <td className="px-4 py-3">
              <Badge>{acronym.get(e.journalSlug)}</Badge>
            </td>
            <SavedCell row={e} />
            <td className="px-4 py-3 text-right">
              <Link
                href={`/admin/editors/${encodeURIComponent(e.id)}`}
                className="inline-flex h-8 items-center rounded-md border border-border px-3 text-xs transition-colors hover:bg-surface-muted"
              >
                Edit
              </Link>
            </td>
          </tr>
        ))}
        {editors.length === 0 && (
          <tr>
            <td
              colSpan={6}
              className="px-4 py-8 text-center text-sm text-muted-foreground"
            >
              No editors match.
            </td>
          </tr>
        )}
      </DataTable>

      <div id="featured" />
      <Card className="mt-10">
        <h2 className="text-sm font-semibold">Featured on /books</h2>
        <p className="mt-1 mb-5 text-sm text-muted-foreground">
          This short list is what the Editorial Team section of the public Books page shows. It is
          maintained separately from the journal boards above.
        </p>

        <div className="space-y-4">
          {featured.map((f) => {
            const save = updateFeaturedEditor.bind(null, f.id);
            const remove = deleteFeaturedEditor.bind(null, f.id);
            const attachPhoto = attachFeaturedEditorPhoto.bind(null, f.id);
            return (
              <div
                key={f.id}
                className="rounded-md border border-border p-4"
              >
                <form action={save} className="grid gap-4 sm:grid-cols-6">
                  <div className="sm:col-span-2">
                    <Field label="Name" name="name" defaultValue={f.name} />
                  </div>
                  <Field label="Role" name="role" defaultValue={f.role} />
                  <div className="sm:col-span-2">
                    <Field
                      label="Affiliation"
                      name="affiliation"
                      defaultValue={f.affiliation}
                    />
                  </div>
                  <Field
                    label="Order"
                    name="position"
                    type="number"
                    defaultValue={f.position}
                  />
                  <div className="flex items-end gap-2">
                    <SubmitButton lastSaved={lastSavedOf(f)}>Save</SubmitButton>
                  </div>
                </form>
                <div className="mt-4 max-w-sm">
                  <AssetUpload
                    kind="editorPhoto"
                    ownerId={f.id}
                    accept="image/*"
                    label={f.photoAssetId || f.photoPath ? "Replace photo" : "Upload photo"}
                    attachAction={attachPhoto}
                  />
                </div>
                <form action={remove} className="mt-2">
                  <button
                    type="submit"
                    className="text-xs text-red-700 underline underline-offset-4"
                  >
                    Remove
                  </button>
                </form>
              </div>
            );
          })}
        </div>

        <form
          action={createFeaturedEditor}
          className="mt-6 grid gap-4 border-t border-border pt-6 sm:grid-cols-4"
        >
          <Field label="Name" name="name" required />
          <Field label="Role" name="role" required placeholder="Managing Editor" />
          <Field label="Affiliation" name="affiliation" required />
          <div className="flex items-end">
            <SubmitButton>Add</SubmitButton>
          </div>
        </form>
      </Card>
    </>
  );
}
