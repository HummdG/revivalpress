import { getSiteSettingsRow, getPageRow } from "@/lib/admin/queries";
import { updateSiteSettings } from "@/lib/admin/actions/pages";
import { updatePageIntro } from "@/lib/admin/actions/pages";
import { PageSectionsEditor } from "@/components/admin/page-sections-editor";
import {
  PageHeader,
  Card,
  Field,
  TextArea,
  ParagraphsField,
  SubmitButton,
  LinkButton,
  lastSavedOf,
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
        action={
          <LinkButton href="/admin/guidelines">
            Edit author guidelines
          </LinkButton>
        }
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
              <SubmitButton lastSaved={lastSavedOf(site)} />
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
            <SubmitButton lastSaved={lastSavedOf(authorInfo?.page)}>Save intro</SubmitButton>
          </form>

          <div className="mt-8 border-t border-border pt-6">
            <PageSectionsEditor
              pageKey="author-info"
              sections={authorInfo?.sections ?? []}
            />
          </div>
        </Card>
      </div>
    </>
  );
}
