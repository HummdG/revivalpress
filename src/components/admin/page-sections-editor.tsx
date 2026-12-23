import {
  upsertPageSection,
  deletePageSection,
  renameSectionAttachment,
  removeSectionAttachment,
} from "@/lib/admin/actions/pages";
import { SectionAttachmentUpload } from "@/components/admin/section-attachment-upload";
import type { PageAttachment } from "@/lib/db/schema";
import { Field, ParagraphsField, SubmitButton, lastSavedOf } from "@/components/admin/ui";

type Section = {
  id: string;
  heading: string;
  body: string[];
  position: number;
  attachments: PageAttachment[];
  updatedAt: Date | null;
  updatedBy: string | null;
};

/** Edit, reorder, add and remove the sections of one long-form page. */
export function PageSectionsEditor({
  pageKey,
  sections,
  bodyHint,
  withAttachments = false,
}: {
  pageKey: string;
  sections: Section[];
  bodyHint?: string;
  /** Lets each section carry PDF download buttons. */
  withAttachments?: boolean;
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
              <SubmitButton lastSaved={lastSavedOf(s)} />
            </form>
            {withAttachments && (
              <div className="mt-5 space-y-3 border-t border-border pt-4">
                <h4 className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  Downloads in this section
                </h4>
                {s.attachments.map((a, i) => (
                  <div
                    key={`${a.url}-${i}`}
                    className="flex flex-wrap items-end gap-3 rounded-md bg-surface-muted p-3"
                  >
                    <form
                      action={renameSectionAttachment.bind(null, pageKey, s.id, i)}
                      className="flex flex-1 flex-wrap items-end gap-2"
                    >
                      <div className="min-w-[16rem] flex-1">
                        <Field label="Button text" name="label" defaultValue={a.label} />
                      </div>
                      <SubmitButton>Rename</SubmitButton>
                    </form>
                    <a
                      href={a.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-9 content-center text-sm underline underline-offset-4"
                    >
                      Open PDF
                    </a>
                    <form action={removeSectionAttachment.bind(null, pageKey, s.id, i)}>
                      <button
                        type="submit"
                        className="h-9 text-xs text-red-700 underline underline-offset-4"
                      >
                        Remove
                      </button>
                    </form>
                    <p className="w-full break-all text-xs text-muted-foreground">
                      Link to it in the text with [your words]({a.url})
                    </p>
                  </div>
                ))}
                <SectionAttachmentUpload pageKey={pageKey} sectionId={s.id} />
              </div>
            )}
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
