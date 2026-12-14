import { listAssets } from "@/lib/admin/queries";
import { isStorageConfigured } from "@/lib/storage/r2";
import { PageHeader, DataTable, Badge, Card } from "@/components/admin/ui";

export const metadata = { title: "Files" };

function formatSize(bytes: number | null) {
  if (bytes == null) return "—";
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default async function AdminAssetsPage() {
  const assets = await listAssets();

  return (
    <>
      <PageHeader
        title="Files"
        description="Everything uploaded to storage. Files are attached from the journal, issue, book and editor screens rather than here."
      />

      {!isStorageConfigured() && (
        <Card className="mb-6">
          <p className="text-sm">
            <strong>Storage is not configured.</strong> Set the R2 environment
            variables to enable uploads. Images already committed under{" "}
            <code>public/images</code> continue to work without it.
          </p>
        </Card>
      )}

      <DataTable head={["File", "Where", "Type", "Size", "Status"]}>
        {assets.map((a) => (
          <tr key={a.id}>
            <td className="px-4 py-3">
              <span className="block">{a.originalFilename ?? "—"}</span>
              <span className="block font-mono text-xs text-muted-foreground">
                {a.key}
              </span>
            </td>
            <td className="px-4 py-3">
              <Badge tone={a.visibility === "private" ? "warn" : "neutral"}>
                {a.visibility}
              </Badge>
            </td>
            <td className="px-4 py-3 text-muted-foreground">{a.contentType}</td>
            <td className="px-4 py-3 tabular-nums">{formatSize(a.sizeBytes)}</td>
            <td className="px-4 py-3">
              <Badge tone={a.status === "ready" ? "good" : "warn"}>
                {a.status}
              </Badge>
            </td>
          </tr>
        ))}
        {assets.length === 0 && (
          <tr>
            <td
              colSpan={5}
              className="px-4 py-8 text-center text-sm text-muted-foreground"
            >
              Nothing uploaded yet.
            </td>
          </tr>
        )}
      </DataTable>

      <p className="mt-4 text-xs text-muted-foreground">
        Rows stuck on &ldquo;pending&rdquo; are uploads that were started but
        never finished — the file never reached storage. They are harmless.
      </p>
    </>
  );
}
