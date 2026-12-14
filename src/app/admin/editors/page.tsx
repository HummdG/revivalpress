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
} from "@/lib/admin/actions/editors";
import { EDITOR_ROLE_LABEL } from "@/lib/content-types";
import {
  PageHeader,
  Card,
  DataTable,
  Field,
  SubmitButton,
  LinkButton,
  Badge,
} from "@/components/admin/ui";

export const metadata = { title: "Editors" };

export default async function AdminEditorsPage({
  searchParams,
}: PageProps<"/admin/editors">) {
  const sp = await searchParams;
  const journalFilter = typeof sp.journal === "string" ? sp.journal : undefined;

  const [journals, editors, featured] = await Promise.all([
    listJournals(),
    listEditors(journalFilter),
    listFeaturedEditors(),
  ]);

  return (
    <>
      <PageHeader
        title="Editors"
        description="Journal editorial boards, plus the small featured list shown on /editorial-team."
        action={
          <LinkButton
            href={`/admin/editors/new${journalFilter ? `?journal=${journalFilter}` : ""}`}
          >
            Add editor
          </LinkButton>
        }
      />

      <div className="mb-6 flex flex-wrap gap-2 text-sm">
        <Link
          href="/admin/editors"
          className={`rounded-full border px-3 py-1 ${
            !journalFilter
              ? "border-foreground bg-foreground text-background"
              : "border-border"
          }`}
        >
          All ({journalFilter ? "" : editors.length})
        </Link>
        {journals.map((j) => (
          <Link
            key={j.slug}
            href={`/admin/editors?journal=${j.slug}`}
            className={`rounded-full border px-3 py-1 ${
              journalFilter === j.slug
                ? "border-foreground bg-foreground text-background"
                : "border-border"
            }`}
          >
            {j.shortCode}
          </Link>
        ))}
      </div>

      <DataTable head={["Name", "Role", "Affiliation", "Journal"]}>
        {editors.map((e) => (
          <tr key={e.id}>
            <td className="px-4 py-3">
              <Link
                href={`/admin/editors/${encodeURIComponent(e.id)}`}
                className="font-medium underline-offset-4 hover:underline"
              >
                {[e.honorific, e.name].filter(Boolean).join(" ")}
              </Link>
            </td>
            <td className="px-4 py-3 text-muted-foreground">
              {EDITOR_ROLE_LABEL[e.role]}
            </td>
            <td className="px-4 py-3 text-muted-foreground">{e.affiliation}</td>
            <td className="px-4 py-3">
              <Badge>{e.journalSlug.split("-")[0]}</Badge>
            </td>
          </tr>
        ))}
        {editors.length === 0 && (
          <tr>
            <td
              colSpan={4}
              className="px-4 py-8 text-center text-sm text-muted-foreground"
            >
              No editors listed.
            </td>
          </tr>
        )}
      </DataTable>

      <Card className="mt-10">
        <h2 className="text-sm font-semibold">Featured on /editorial-team</h2>
        <p className="mt-1 mb-5 text-sm text-muted-foreground">
          This short list is what the public Editorial Team page shows. It is
          maintained separately from the journal boards above.
        </p>

        <div className="space-y-4">
          {featured.map((f) => {
            const save = updateFeaturedEditor.bind(null, f.id);
            const remove = deleteFeaturedEditor.bind(null, f.id);
            return (
              <div
                key={f.id}
                className="rounded-md border border-border p-4"
              >
                <form action={save} className="grid gap-4 sm:grid-cols-4">
                  <Field label="Name" name="name" defaultValue={f.name} />
                  <Field label="Role" name="role" defaultValue={f.role} />
                  <Field
                    label="Affiliation"
                    name="affiliation"
                    defaultValue={f.affiliation}
                  />
                  <div className="flex items-end gap-2">
                    <SubmitButton>Save</SubmitButton>
                  </div>
                </form>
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
