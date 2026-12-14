import { getSiteSettingsRow, getPageRow } from "@/lib/admin/queries";
import { updateSiteSettings } from "@/lib/admin/actions/pages";
import {
  updatePageIntro,
  upsertPageSection,
  deletePageSection,
} from "@/lib/admin/actions/pages";
import {
  PageHeader,
  Card,
  Field,
  TextArea,
  ParagraphsField,
  SubmitButton,
} from "@/components/admin/ui";

export const metadata = { title: "Pages" };

export default async function AdminPagesPage() {
  const [site, authorInfo] = await Promise.all([
    getSiteSettingsRow(),
    getPageRow("author-info"),
  ]);

  const saveIntro = updatePageIntro.bind(null, "author-info");

  return (
    <>
      <PageHeader
        title="Pages"
        description="Site-wide copy and the long-form Author Information page."
      />

      <div className="space-y-6">
        <Card>
          <h2 className="mb-5 text-sm font-semibold">Site</h2>
          <form action={updateSiteSettings} className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Name" name="name" defaultValue={site?.name} required />
              <Field
                label="Legal name"
                name="legalName"
                defaultValue={site?.legalName}
                required
              />
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="URL" name="url" defaultValue={site?.url} required />
              <Field
                label="Submissions email"
                name="contactSubmissions"
                type="email"
                defaultValue={site?.contactSubmissions}
                required
              />
            </div>
            <Field
              label="Tagline"
              name="tagline"
              defaultValue={site?.tagline}
              required
            />
            <ParagraphsField
              label="Mission"
              name="mission"
              defaultValue={site?.mission}
              rows={12}
            />
            <div className="pt-2">
              <SubmitButton />
            </div>
          </form>
        </Card>

        <Card>
          <h2 className="mb-5 text-sm font-semibold">Author Information</h2>
          <form action={saveIntro} className="space-y-5">
            <TextArea
              label="Intro"
              name="intro"
              rows={4}
              defaultValue={authorInfo?.page.intro}
              required
            />
            <SubmitButton>Save intro</SubmitButton>
          </form>

          <div className="mt-8 space-y-6 border-t border-border pt-6">
            {(authorInfo?.sections ?? []).map((s) => {
              const save = upsertPageSection.bind(null, "author-info", s.id);
              const remove = deletePageSection.bind(null, "author-info", s.id);
              return (
                <div key={s.id} className="rounded-md border border-border p-4">
                  <form action={save} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-4">
                      <div className="sm:col-span-3">
                        <Field
                          label="Heading"
                          name="heading"
                          defaultValue={s.heading}
                        />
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
              action={upsertPageSection.bind(null, "author-info", null)}
              className="space-y-4 border-t border-border pt-6"
            >
              <h3 className="text-sm font-medium">Add a section</h3>
              <Field label="Heading" name="heading" required />
              <ParagraphsField label="Body" name="body" rows={6} />
              <SubmitButton>Add section</SubmitButton>
            </form>
          </div>
        </Card>
      </div>
    </>
  );
}
