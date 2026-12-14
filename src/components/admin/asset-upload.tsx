"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Upload, Check, AlertCircle } from "lucide-react";
import {
  createUploadUrl,
  finalizeUpload,
  type UploadKind,
} from "@/lib/admin/actions/assets";

type Props = {
  kind: UploadKind;
  /** Slug or id of the row this file belongs to; shapes the storage key. */
  ownerId: string;
  /** Accept attribute for the file input, e.g. "image/*" or "application/pdf". */
  accept: string;
  label: string;
  /** Server action that writes the finished assetId onto the owning row. */
  attachAction: (assetId: string) => Promise<void>;
};

/**
 * Three-step upload: presign, PUT straight to R2, then confirm.
 *
 * XMLHttpRequest rather than fetch, because fetch gives no upload progress and
 * an issue PDF can be tens of megabytes — a form that looks frozen for a
 * minute is a form people click twice.
 */
export function AssetUpload({
  kind,
  ownerId,
  accept,
  label,
  attachAction,
}: Props) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleFile(file: File) {
    setError(null);
    setDone(false);
    setProgress(0);

    const created = await createUploadUrl({
      kind,
      ownerId,
      filename: file.name,
      contentType: file.type || "application/octet-stream",
      sizeBytes: file.size,
    });

    if (!created.ok) {
      setError(created.error);
      setProgress(null);
      return;
    }

    try {
      await putWithProgress(created.uploadUrl, file, setProgress);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Upload failed before reaching storage.",
      );
      setProgress(null);
      return;
    }

    const finalized = await finalizeUpload(created.assetId);
    if (!finalized.ok) {
      setError(finalized.error);
      setProgress(null);
      return;
    }

    await attachAction(created.assetId);
    setProgress(null);
    setDone(true);
    if (inputRef.current) inputRef.current.value = "";
    router.refresh();
  }

  const busy = progress !== null;

  return (
    <div className="space-y-2">
      <label className="block text-xs uppercase tracking-[0.16em] text-muted-foreground">
        {label}
      </label>

      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          className="inline-flex h-9 items-center gap-2 rounded-md border border-border-strong px-3 text-sm transition-colors hover:bg-surface-muted disabled:opacity-50"
        >
          <Upload className="h-3.5 w-3.5" />
          {busy ? `Uploading ${progress}%` : "Choose file"}
        </button>

        {done && (
          <span className="inline-flex items-center gap-1.5 text-sm text-primary">
            <Check className="h-4 w-4" /> Uploaded
          </span>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFile(file);
        }}
      />

      {busy && (
        <div className="h-1 w-full overflow-hidden rounded bg-surface-muted">
          <div
            className="h-full bg-primary transition-[width]"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {error && (
        <p className="inline-flex items-start gap-1.5 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}

function putWithProgress(
  url: string,
  file: File,
  onProgress: (pct: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    // Must match the Content-Type the URL was signed with, exactly.
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) {
        onProgress(Math.round((e.loaded / e.total) * 100));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else
        reject(
          new Error(
            `Storage rejected the upload (HTTP ${xhr.status}). If this keeps ` +
              `happening, check the bucket's CORS rules.`,
          ),
        );
    };
    xhr.onerror = () =>
      reject(
        new Error(
          "Could not reach storage. This is usually a missing CORS rule on " +
            "the R2 bucket for this origin.",
        ),
      );
    xhr.send(file);
  });
}
