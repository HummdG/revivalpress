import {
  upsertPageSection,
  deletePageSection,
} from "@/lib/admin/actions/pages";
import { Field, ParagraphsField, SubmitButton } from "@/components/admin/ui";

type Section = { id: string; heading: string; body: string[]; position: number };

/** Edit, reorder, add and remove the sections of one long-form page. */
export function PageSectionsEditor({
  pageKey,
  sections,
  bodyHint,
}: {
  pageKey: string;
  sections: Section[];
  bodyHint?: string;
}) {
  return (
    <div className="space-y-6">
      {sections.map((s) => {
        const save = upsertPageSection.bind(null, pageKey, s.id);
        const remove = deletePageSection.bind(null, pageKey, s.id);
        return (
          <div key={s.id} className="rounded-md border border-border p-4">
            <form action={save} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-4">
                <div className="sm:col-span-3">
                  <Field label="Heading" name="heading" defaultValue={s.heading} />
                </div>
                <Field
                  label="Order"
                  name="position"
                  type="number"
                  defaultValue={s.position}
                />
              </div>
              <ParagraphsField
                label="Body"
                name="body"
                defaultValue={s.body}
                rows={8}
                hint={bodyHint}
              />
              <SubmitButton />
            </form>
            <form action={remove} className="mt-3">
              <button
                type="submit"
                className="text-xs text-red-700 underline underline-offset-4"
              >
                Remove section
              </button>
            </form>
          </div>
        );
      })}

      <form
        action={upsertPageSection.bind(null, pageKey, null)}
        className="space-y-4 border-t border-border pt-6"
      >
        <h3 className="text-sm font-medium">Add a section</h3>
        <Field label="Heading" name="heading" required />
        <ParagraphsField label="Body" name="body" rows={6} hint={bodyHint} />
        <SubmitButton>Add section</SubmitButton>
      </form>
    </div>
  );
}
