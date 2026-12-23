import Link from "next/link";
import { notFound } from "next/navigation";
import { Download, FileText } from "lucide-react";
import {
  getIssueRow,
  listArticlePdfsForIssue,
  listArticlesForIssue,
} from "@/lib/admin/queries";
import {
  updateIssue,
  attachIssuePdf,
  attachIssueCover,
  detachIssuePdf,
  deleteIssue,
} from "@/lib/admin/actions/issues";
import { AssetUpload } from "@/components/admin/asset-upload";
import {
  PageHeader,
  Card,
  Field,
  TextArea,
  Checkbox,
  SubmitButton,
  LinkButton,
  DataTable,
  Badge,
  lastSavedOf,
  SavedCell,
} from "@/components/admin/ui";
import { issuePath } from "@/lib/urls";

export const metadata = { title: "Edit issue" };

export default async function EditIssuePage({
  params,
}: PageProps<"/admin/issues/[id]">) {
  const { id } = await params;
  const row = await getIssueRow(id);
  if (!row) notFound();

  const { issue, pdfStatus, pdfSize, pdfFilename, journalCode } = row;
  const [articles, articlePdfs] = await Promise.all([
    listArticlesForIssue(id),
    listArticlePdfsForIssue(id),
  ]);
  const articlePdfCount = articlePdfs.filter(
    (a) => a.pdfStatus === "ready",
  ).length;

  // Bound server actions: the uploader only knows the assetId, the binding
  // supplies which row it belongs to.
  const attachPdf = attachIssuePdf.bind(null, id);
  const attachCover = attachIssueCover.bind(null, id);
  const save = updateIssue.bind(null, id);
  const removePdf = detachIssuePdf.bind(null, id);
  const remove = deleteIssue.bind(null, id);

  return (
    <>
      <PageHeader
        title={`Vol. ${issue.volume}, Issue ${issue.issue}`}
        description={`${issue.id} · public URL ${issuePath(journalCode, issue.slug)}`}
        action={<LinkButton href="/admin/issues">Back to issues</LinkButton>}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <h2 className="mb-5 text-sm font-semibold">Details</h2>
            <form action={save} className="space-y-5">
              <div className="grid gap-5 sm:grid-cols-3">
                <Field
                  label="Volume"
                  name="volume"
                  type="number"
                  defaultValue={issue.volume}
                  required
                />
                <Field
                  label="Issue"
                  name="issue"
                  type="number"
                  defaultValue={issue.issue}
                  required
                />
                <Field
                  label="Year"
                  name="year"
                  type="number"
                  defaultValue={issue.year}
                  required
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Changing volume or issue also changes this issue&apos;s public
                URL. Existing links to the old address will stop working.
              </p>

              <Field
                label="Published"
                name="publishedAt"
                type="date"
                defaultValue={issue.publishedAt}
              />
              <Field label="Title" name="title" defaultValue={issue.title} />
              <TextArea
                label="Theme blurb"
                name="themeBlurb"
                rows={4}
                defaultValue={issue.themeBlurb}
              />
              <Checkbox
                label="Available"
                name="available"
                defaultChecked={issue.available}
                hint="Uncheck to hide this issue from the public site."
              />
              <div className="pt-2">
                <SubmitButton lastSaved={lastSavedOf(issue)} />
              </div>
            </form>
          </Card>

          <Card>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold">
                Articles ({articles.length})
              </h2>
              <LinkButton href={`/admin/issues/${id}/articles/new`}>
                Add article
              </LinkButton>
            </div>
            <DataTable head={["#", "Title", "Access", "Last saved", ""]}>
              {articles.map((a, i) => (
                <tr key={a.id}>
                  <td className="px-4 py-3 tabular-nums text-muted-foreground">
                    {String(i + 1).padStart(2, "0")}
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/issues/${id}/articles/${a.id}`}
                      className="underline-offset-4 hover:underline"
                    >
                      {a.title}
                    </Link>
                    <span className="block text-xs text-muted-foreground">
                      {a.authors.join(", ")}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={a.accessLevel === "open" ? "good" : "neutral"}>
                      {a.accessLevel}
                    </Badge>
                  </td>
                  <SavedCell row={a} />
                  <td className="px-4 py-3 text-right text-xs text-muted-foreground">
                    /{a.slug}
                  </td>
                </tr>
              ))}
              {articles.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-8 text-center text-sm text-muted-foreground"
                  >
                    No table of contents for this issue yet.
                  </td>
                </tr>
              )}
            </DataTable>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <h2 className="mb-4 text-sm font-semibold">Issue PDF</h2>
            {issue.pdfAssetId ? (
              <div className="mb-4 space-y-2">
                <p className="flex items-center gap-2 text-sm">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  {pdfFilename ?? "issue.pdf"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {pdfSize ? `${(pdfSize / (1024 * 1024)).toFixed(1)} MB` : ""}{" "}
                  <Badge tone={pdfStatus === "ready" ? "good" : "warn"}>
                    {pdfStatus ?? "unknown"}
                  </Badge>
                </p>
                <form action={removePdf}>
                  <button
                    type="submit"
                    className="text-xs text-red-700 underline underline-offset-4"
                  >
                    Remove PDF
                  </button>
                </form>
              </div>
            ) : (
              <p className="mb-4 text-sm text-muted-foreground">
                No PDF yet. Until one is uploaded, the download button does not
                appear on the public issue page.
              </p>
            )}

            <AssetUpload
              kind="issuePdf"
              ownerId={issue.id}
              accept="application/pdf"
              label={issue.pdfAssetId ? "Replace PDF" : "Upload PDF"}
              attachAction={attachPdf}
            />
            <p className="mt-3 text-xs text-muted-foreground">
              Stored in the private bucket. Only subscribers with the right
              tier can download it, through a link that expires after a minute.
            </p>
          </Card>

          <Card>
            <h2 className="mb-4 text-sm font-semibold">Article PDFs</h2>
            {articlePdfCount > 0 ? (
              <>
                {/* A plain link: next/link would try to prefetch the file. */}
                <a
                  href={`/admin/issues/${id}/articles-zip`}
                  download
                  className="inline-flex h-9 items-center gap-2 rounded-md border border-border-strong px-3 text-sm transition-colors hover:bg-surface-muted"
                >
                  <Download className="h-4 w-4" />
                  Download all as zip
                </a>
                <p className="mt-3 text-xs text-muted-foreground">
                  {articlePdfCount === articles.length
                    ? "One PDF for each article in this issue."
                    : `${articlePdfCount} of ${articles.length} articles have a PDF. The others are left out of the zip.`}
                </p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                None of this issue&apos;s articles have a PDF yet.
              </p>
            )}
          </Card>

          <Card>
            <h2 className="mb-4 text-sm font-semibold">Cover image</h2>
            <AssetUpload
              kind="issueCover"
              ownerId={issue.id}
              accept="image/*"
              label={issue.coverImageAssetId ? "Replace cover" : "Upload cover"}
              attachAction={attachCover}
            />
          </Card>

          <Card>
            <h2 className="mb-2 text-sm font-semibold text-red-700">
              Delete issue
            </h2>
            <p className="mb-3 text-xs text-muted-foreground">
              Permanently removes this issue and all {articles.length} of its
              articles.
            </p>
            <form action={remove}>
              <button
                type="submit"
                className="inline-flex h-9 items-center rounded-md border border-red-300 px-4 text-sm text-red-700 transition-colors hover:bg-red-50"
              >
                Delete issue
              </button>
            </form>
          </Card>
        </div>
      </div>
    </>
  );
}
