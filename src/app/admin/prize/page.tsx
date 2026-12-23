import { getPrizeMetaRow, listPrizeWinners } from "@/lib/admin/queries";
import {
  updatePrizeMeta,
  createPrizeWinner,
  updatePrizeWinner,
  deletePrizeWinner,
} from "@/lib/admin/actions/prize";
import {
  PageHeader,
  Card,
  Field,
  TextArea,
  ParagraphsField,
  SubmitButton,
  lastSavedOf,
} from "@/components/admin/ui";

export const metadata = { title: "Prize" };

export default async function AdminPrizePage() {
  const [meta, winners] = await Promise.all([
    getPrizeMetaRow(),
    listPrizeWinners(),
  ]);

  return (
    <>
      <PageHeader
        title="Prize"
        description="The Imran Ahsan Khan Nyazee Prize page."
      />

      <div className="space-y-6">
        <Card>
          <h2 className="mb-5 text-sm font-semibold">About the prize</h2>
          <form action={updatePrizeMeta} className="space-y-5">
            <Field label="Name" name="name" defaultValue={meta?.name} required />
            <div className="grid gap-5 sm:grid-cols-2">
              <Field
                label="Awarded by"
                name="awardedBy"
                defaultValue={meta?.awardedBy}
                required
              />
              <Field
                label="Announced in"
                name="announcedIn"
                defaultValue={meta?.announcedIn}
                placeholder="January"
                required
              />
            </div>
            <ParagraphsField
              label="Description"
              name="description"
              defaultValue={meta?.description}
              rows={12}
            />
            <div className="pt-2">
              <SubmitButton lastSaved={lastSavedOf(meta)} />
            </div>
          </form>
        </Card>

        <Card>
          <h2 className="mb-5 text-sm font-semibold">
            Recipients ({winners.length})
          </h2>

          <div className="space-y-6">
            {winners.map((w) => {
              const save = updatePrizeWinner.bind(null, w.id);
              const remove = deletePrizeWinner.bind(null, w.id);
              return (
                <div key={w.id} className="rounded-md border border-border p-4">
                  <form action={save} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field
                        label="Year"
                        name="year"
                        type="number"
                        defaultValue={w.year}
                      />
                      <Field
                        label="Authors"
                        name="authors"
                        defaultValue={w.authors.join(", ")}
                        hint="Comma-separated."
                      />
                    </div>
                    <Field
                      label="Article title"
                      name="articleTitle"
                      defaultValue={w.articleTitle}
                    />
                    <TextArea
                      label="Citation"
                      name="citation"
                      rows={3}
                      defaultValue={w.citation}
                    />
                    <Field
                      label="Article ID"
                      name="articleId"
                      defaultValue={w.articleId}
                      hint="Optional. The id of the winning article, e.g. ltims-v2-i1-a03 — links the 'Read the article' button."
                    />
                    <SubmitButton lastSaved={lastSavedOf(w)} />
                  </form>
                  <form action={remove} className="mt-3">
                    <button
                      type="submit"
                      className="text-xs text-red-700 underline underline-offset-4"
                    >
                      Remove recipient
                    </button>
                  </form>
                </div>
              );
            })}
          </div>

          <form
            action={createPrizeWinner}
            className="mt-6 space-y-4 border-t border-border pt-6"
          >
            <h3 className="text-sm font-medium">Add a recipient</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Year" name="year" type="number" required />
              <Field label="Authors" name="authors" hint="Comma-separated." />
            </div>
            <Field label="Article title" name="articleTitle" required />
            <TextArea label="Citation" name="citation" rows={3} required />
            <Field label="Article ID" name="articleId" />
            <SubmitButton>Add recipient</SubmitButton>
          </form>
        </Card>
      </div>
    </>
  );
}
