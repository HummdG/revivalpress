"use client";

import { useState } from "react";
import { AssetUpload } from "@/components/admin/asset-upload";
import { addSectionAttachment } from "@/lib/admin/actions/pages";

/** Upload a PDF and add it to a page section as a download button. */
export function SectionAttachmentUpload({
  pageKey,
  sectionId,
}: {
  pageKey: string;
  sectionId: string;
}) {
  const [label, setLabel] = useState("");
  return (
    <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
      <label className="block">
        <span className="block text-xs uppercase tracking-[0.16em] text-muted-foreground">
          Button text
        </span>
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Download the style guide"
          className="mt-1.5 h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
        />
      </label>
      <AssetUpload
        kind="pagePdf"
        ownerId={`${pageKey}-${sectionId}`}
        accept="application/pdf"
        label="Attach a PDF"
        attachAction={async (assetId) => {
          await addSectionAttachment(pageKey, sectionId, assetId, label);
          setLabel("");
        }}
      />
    </div>
  );
}
