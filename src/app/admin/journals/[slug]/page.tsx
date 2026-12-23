import { notFound } from "next/navigation";
import { getJournalRow, listEditors } from "@/lib/admin/queries";
import {
  updateJournal,
  attachJournalHero,
} from "@/lib/admin/actions/journals";
import { AssetUpload } from "@/components/admin/asset-upload";
import {
  PageHeader,
  Card,
  Field,
  ParagraphsField,
  Select,
  Checkbox,
  SubmitButton,
  LinkButton,
  lastSavedOf,
} from "@/components/admin/ui";
import { journalPath } from "@/lib/urls";

export const metadata = { title: "Edit journal" };

export default async function EditJournalPage({
  params,
}: PageProps<"/admin/journals/[slug]">) {
  const { slug } = await params;
  const journal = await getJournalRow(slug);
  if (!journal) notFound();

  const editors = await listEditors(slug);
  const save = updateJournal.bind(null, slug);
  const attachHero = attachJournalHero.bind(null, slug);

  return (
    <>
      <PageHeader
        title={journal.title}
        description={journalPath(journal.urlCode)}
        action={<LinkButton href="/admin/journals">Back to journals</LinkButton>}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <form action={save} className="space-y-5">
            <Field label="Title" name="title" defaultValue={journal.title} required />
            <div className="grid gap-5 sm:grid-cols-2">
              <Field
                label="Short code"
                name="shortCode"
                defaultValue={journal.shortCode}
                required
              />
              <Field
                label="Established"
                name="established"
                type="number"
                defaultValue={journal.established}
              />
            </div>
            <Field
              label="Tagline"
              name="tagline"
              defaultValue={journal.tagline}
              required
            />
            <ParagraphsField
              label="Scope"
              name="scope"
              defaultValue={journal.scope}
              rows={7}
              hint="One item per paragraph, separated by a blank line."
            />
            <ParagraphsField
              label="About"
              name="about"
              defaultValue={journal.about}
              rows={14}
            />
            <div className="grid gap-5 sm:grid-cols-3">
              <Field
                label="Print ISSN"
                name="printIssn"
                defaultValue={journal.printIssn}
              />
              <Field
                label="Online ISSN"
                name="onlineIssn"
                defaultValue={journal.onlineIssn}
              />
              <Field
                label="Frequency"
                name="frequency"
                defaultValue={journal.frequency}
              />
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field
                label="Min words"
                name="submissionWordMin"
                type="number"
                defaultValue={journal.submissionWordMin}
              />
              <Field
                label="Max words"
                name="submissionWordMax"
                type="number"
                defaultValue={journal.submissionWordMax}
              />
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field
                label="Contact name"
                name="contactName"
                defaultValue={journal.contactName}
                required
              />
              <Field
                label="Contact email"
                name="contactEmail"
                type="email"
                defaultValue={journal.contactEmail}
                required
              />
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <Select
                label="Subscription tier"
                name="subscriptionTier"
                defaultValue={journal.subscriptionTier ?? ""}
                options={[
                  { value: "", label: "None — nothing unlocks this journal" },
                  { value: "ltims", label: "LTIMS" },
                  { value: "iilga", label: "IILGA" },
                  { value: "all", label: "All journals" },
                ]}
                hint="Which Stripe plan grants access to this journal's subscriber content."
              />
              <Field
                label="Order"
                name="position"
                type="number"
                defaultValue={journal.position}
              />
            </div>
            <Checkbox
              label="Published"
              name="published"
              defaultChecked={journal.published}
              hint="Unchecking removes the journal from listings."
            />
            <div className="pt-2">
              <SubmitButton lastSaved={lastSavedOf(journal)} />
            </div>
          </form>
        </Card>

        <div className="space-y-6">
          <Card>
            <h2 className="mb-4 text-sm font-semibold">Hero image</h2>
            <AssetUpload
              kind="journalHero"
              ownerId={journal.slug}
              accept="image/*"
              label={
                journal.heroImageAssetId ? "Replace hero" : "Upload hero"
              }
              attachAction={attachHero}
            />
          </Card>

          <Card>
            <h2 className="mb-2 text-sm font-semibold">Editorial board</h2>
            <p className="text-sm text-muted-foreground">
              {editors.length} people listed on this journal.
            </p>
            <div className="mt-3">
              <LinkButton href={`/admin/editors?journal=${journal.slug}`}>
                Manage editors
              </LinkButton>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
