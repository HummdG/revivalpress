"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { AlertCircle, AlertTriangle, Check, Loader2 } from "lucide-react";
import { AssetUpload } from "@/components/admin/asset-upload";
import { Badge, Card } from "@/components/admin/ui";
import {
  publishIssue,
  readIssuePdf,
  type PublishIssueResult,
} from "@/lib/admin/actions/issue-import";
import type { ArticleType, AccessLevel } from "@/lib/db/schema";

type Journal = { slug: string; title: string; shortCode: string };
type Existing = {
  id: string;
  journalSlug: string;
  volume: number;
  issue: number;
};

type DraftArticle = {
  key: number;
  type: ArticleType;
  title: string;
  authors: string;
  /** One line per author, in the same order. */
  affiliations: string;
  abstract: string;
  pages: string;
  accessLevel: AccessLevel;
  startPage: string;
  endPage: string;
  warnings: string[];
};

type Draft = {
  assetId: string;
  previewUrl: string;
  pageCount: number;
  /** Journal named on the PDF's cover, to catch a wrong choice. */
  coverJournal: string | null;
  warnings: string[];
  journalSlug: string;
  volume: string;
  issue: string;
  year: string;
  publishedAt: string;
  title: string;
  themeBlurb: string;
  frontPages: string;
  articles: DraftArticle[];
};

const INPUT =
  "mt-1.5 w-full rounded-md border border-border bg-background px-3 text-sm focus:border-border-strong focus:outline-none";

function Labelled({
  label,
  hint,
  className,
  children,
}: {
  label: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={`block ${className ?? ""}`}>
      <span className="block text-xs uppercase tracking-[0.16em] text-muted-foreground">
        {label}
      </span>
      {children}
      {hint && (
        <span className="mt-1 block text-xs text-muted-foreground">{hint}</span>
      )}
    </label>
  );
}

function Warning({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

function ErrorText({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="flex items-start gap-1.5 text-sm text-red-700">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

function JournalSelect({
  journals,
  value,
  disabled,
  onChange,
}: {
  journals: Journal[];
  value: string;
  disabled?: boolean;
  onChange: (slug: string) => void;
}) {
  return (
    <Labelled label="Journal">
      <select
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className={`${INPUT} h-9`}
      >
        {journals.map((j) => (
          <option key={j.slug} value={j.slug}>
            {j.shortCode} — {j.title}
          </option>
        ))}
      </select>
    </Labelled>
  );
}

/** PDF pages that belong to no article, e.g. ["12", "40-43"]. */
function uncovered(draft: Draft): string[] {
  const covered = new Set<number>();
  for (const a of draft.articles) {
    const end = Math.min(Number(a.endPage), draft.pageCount);
    for (let p = Math.max(1, Number(a.startPage)); p <= end; p++) {
      covered.add(p);
    }
  }
  const gaps: string[] = [];
  let from = 0;
  for (let p = Number(draft.frontPages) + 1; p <= draft.pageCount + 1; p++) {
    const missing = p <= draft.pageCount && !covered.has(p);
    if (missing && !from) from = p;
    if (!missing && from) {
      gaps.push(from === p - 1 ? `${from}` : `${from}-${p - 1}`);
      from = 0;
    }
  }
  return gaps;
}

export function IssueImport({
  journals,
  existing,
}: {
  journals: Journal[];
  existing: Existing[];
}) {
  const [journalSlug, setJournalSlug] = useState(journals[0]?.slug ?? "");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Extract<
    PublishIssueResult,
    { ok: true }
  > | null>(null);
  const [publishing, startPublishing] = useTransition();

  async function read(assetId: string) {
    setError(null);
    setReading(true);
    try {
      const res = await readIssuePdf(assetId);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      const { parsed } = res;
      const thisYear = new Date().getFullYear();
      setDraft({
        assetId,
        previewUrl: res.previewUrl,
        pageCount: parsed.pageCount,
        coverJournal: res.journalSlug,
        warnings: parsed.warnings,
        journalSlug,
        volume: String(parsed.volume ?? ""),
        issue: String(parsed.issue ?? ""),
        year: String(parsed.year ?? thisYear),
        // Right for a new issue; a back issue's real date isn't in the PDF.
        publishedAt:
          parsed.year === thisYear ? new Date().toISOString().slice(0, 10) : "",
        title: "",
        themeBlurb: "",
        frontPages: String(parsed.frontPages),
        articles: parsed.articles.map((a, key) => ({
          key,
          type: a.type,
          title: a.title,
          authors: a.authors.join(", "),
          affiliations: a.affiliations.join("\n"),
          abstract: a.abstract,
          pages: a.pages,
          accessLevel: "subscriber",
          startPage: String(a.startPage),
          endPage: String(a.endPage),
          warnings: a.warnings,
        })),
      });
    } catch {
      setError("The PDF could not be read. Please try again.");
    } finally {
      setReading(false);
    }
  }

  function startAgain() {
    setDraft(null);
    setDone(null);
    setError(null);
  }

  if (done) {
    return (
      <Card className="max-w-2xl">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Check className="h-5 w-5 text-primary" /> Published
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The issue is live with {done.articleCount}{" "}
          {done.articleCount === 1 ? "article" : "articles"}, each with its own
          PDF.{" "}
          {done.hasCover
            ? "Its cover was taken from page 1 of the PDF."
            : "The cover could not be made from the PDF, so please add one."}
        </p>
        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <Link href={done.url} className="underline underline-offset-4">
            View on the website
          </Link>
          <Link
            href={`/admin/issues/${done.issueId}`}
            className="underline underline-offset-4"
          >
            Edit issue or change the cover
          </Link>
        </div>
      </Card>
    );
  }

  if (!draft) {
    return (
      <Card className="max-w-2xl space-y-6">
        <JournalSelect
          journals={journals}
          value={journalSlug}
          disabled={reading}
          onChange={setJournalSlug}
        />
        <AssetUpload
          kind="issuePdf"
          ownerId={`${journalSlug}-import`}
          accept="application/pdf"
          label="Complete issue PDF"
          attachAction={read}
        />
        {reading && (
          <p role="status" className="flex items-center gap-2 text-sm">
            <Loader2 className="h-4 w-4 animate-spin" /> Finding the articles…
          </p>
        )}
        {error && <ErrorText>{error}</ErrorText>}
        <p className="text-xs text-muted-foreground">
          Nothing appears on the website until you have checked the articles and
          chosen Publish. Use the usual Revival Press layout, saved from Word as
          a PDF. Scanned pages can&apos;t be read.
        </p>
      </Card>
    );
  }

  const set = (change: Partial<Draft>) => setDraft({ ...draft, ...change });
  const setArticle = (key: number, change: Partial<DraftArticle>) =>
    set({
      articles: draft.articles.map((a) =>
        a.key === key ? { ...a, ...change } : a,
      ),
    });
  const addArticle = () =>
    set({
      articles: [
        ...draft.articles,
        {
          key: Math.max(-1, ...draft.articles.map((a) => a.key)) + 1,
          type: "article",
          title: "",
          authors: "",
          affiliations: "",
          abstract: "",
          pages: "",
          accessLevel: "subscriber",
          startPage: "",
          endPage: "",
          warnings: [],
        },
      ],
    });

  const duplicate = existing.find(
    (e) =>
      e.journalSlug === draft.journalSlug &&
      e.volume === Number(draft.volume) &&
      e.issue === Number(draft.issue),
  );
  const coverName = journals.find((j) => j.slug === draft.coverJournal)?.title;
  const gaps = uncovered(draft);
  const toCheck = draft.articles.filter((a) => a.warnings.length).length;

  function publish() {
    if (!draft) return;
    setError(null);
    startPublishing(async () => {
      try {
        const res = await publishIssue({
          assetId: draft.assetId,
          journalSlug: draft.journalSlug,
          volume: Number(draft.volume),
          issue: Number(draft.issue),
          year: Number(draft.year),
          publishedAt: draft.publishedAt,
          title: draft.title,
          themeBlurb: draft.themeBlurb,
          frontPages: Number(draft.frontPages),
          // Page order is the order readers see. Articles added by hand sit
          // at the end of this screen's list, so sort here.
          articles: [...draft.articles]
            .sort((a, b) => Number(a.startPage) - Number(b.startPage))
            .map((a) => ({
              type: a.type,
              title: a.title,
              authors: a.authors
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean),
              affiliations: a.affiliations.trimEnd().split("\n"),
              abstract: a.abstract,
              pages: a.pages,
              accessLevel: a.accessLevel,
              startPage: Number(a.startPage),
              endPage: Number(a.endPage),
            })),
        });
        if (res.ok) setDone(res);
        else setError(res.error);
      } catch {
        setError(
          "The connection dropped while publishing. Look at the Issues page before trying again, because the issue may already be there.",
        );
      }
    });
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        publish();
      }}
    >
      <fieldset disabled={publishing} className="min-w-0 space-y-6">
        <Card className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold">Issue</h2>
            <button
              type="button"
              onClick={startAgain}
              className="text-xs text-muted-foreground underline underline-offset-4"
            >
              Use a different PDF
            </button>
          </div>

          {draft.warnings.map((w) => (
            <Warning key={w}>{w}</Warning>
          ))}
          {coverName && draft.coverJournal !== draft.journalSlug && (
            <Warning>
              The cover says this is <strong>{coverName}</strong>, but a
              different journal is selected.
            </Warning>
          )}
          {duplicate && (
            <Warning>
              This volume and issue is already on the website.{" "}
              <Link
                href={`/admin/issues/${duplicate.id}`}
                className="underline underline-offset-4"
              >
                Open it
              </Link>
            </Warning>
          )}

          <JournalSelect
            journals={journals}
            value={draft.journalSlug}
            onChange={(slug) => set({ journalSlug: slug })}
          />
          <div className="grid gap-5 sm:grid-cols-4">
            {(["volume", "issue", "year"] as const).map((name) => (
              <Labelled key={name} label={name}>
                <input
                  name={name}
                  type="number"
                  min={1}
                  required
                  value={draft[name]}
                  onChange={(e) => set({ [name]: e.target.value })}
                  className={`${INPUT} h-9`}
                />
              </Labelled>
            ))}
            <Labelled label="Published" hint="Optional">
              <input
                type="date"
                value={draft.publishedAt}
                onChange={(e) => set({ publishedAt: e.target.value })}
                className={`${INPUT} h-9`}
              />
            </Labelled>
          </div>
          <Labelled label="Issue title" hint="Optional, for themed issues">
            <input
              value={draft.title}
              maxLength={300}
              onChange={(e) => set({ title: e.target.value })}
              className={`${INPUT} h-9`}
            />
          </Labelled>
          <Labelled label="Theme description" hint="Optional">
            <textarea
              rows={2}
              value={draft.themeBlurb}
              onChange={(e) => set({ themeBlurb: e.target.value })}
              className={`${INPUT} py-2`}
            />
          </Labelled>
          <Labelled
            label="Front pages"
            className="sm:max-w-xs"
            hint="Cover, editorial board and contents. They open every article's PDF."
          >
            <input
              type="number"
              min={0}
              max={draft.pageCount}
              required
              value={draft.frontPages}
              onChange={(e) => set({ frontPages: e.target.value })}
              className={`${INPUT} h-9`}
            />
          </Labelled>
        </Card>

        <div>
          <h2 className="text-lg font-semibold">
            {draft.articles.length}{" "}
            {draft.articles.length === 1 ? "article" : "articles"}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {toCheck > 0 &&
              `${toCheck} marked below ${toCheck === 1 ? "needs" : "need"} a closer look. `}
            Article web addresses are made from these titles, so correct any
            mistakes before publishing.
          </p>
        </div>

        {gaps.length > 0 && (
          <Warning>
            These PDF pages are not part of any article: {gaps.join(", ")}.
          </Warning>
        )}

        {draft.articles.map((a, i) => (
          <Card key={a.key} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="flex items-center gap-3 text-sm font-semibold">
                <span className="tabular-nums">
                  {String(i + 1).padStart(2, "0")}
                </span>
                {a.warnings.length > 0 && <Badge tone="warn">check</Badge>}
              </h3>
              <div className="flex gap-4 text-xs text-muted-foreground">
                <a
                  href={`${draft.previewUrl}#page=${Number(a.startPage) || 1}`}
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-4"
                >
                  Open in PDF
                </a>
                <button
                  type="button"
                  onClick={() =>
                    set({
                      articles: draft.articles.filter((x) => x.key !== a.key),
                    })
                  }
                  className="text-red-700 underline underline-offset-4"
                >
                  Remove
                </button>
              </div>
            </div>
            {a.warnings.map((w) => (
              <Warning key={w}>{w}</Warning>
            ))}
            <Labelled label="Title">
              <textarea
                rows={2}
                required
                maxLength={600}
                value={a.title}
                onChange={(e) => setArticle(a.key, { title: e.target.value })}
                className={`${INPUT} py-2`}
              />
            </Labelled>
            <Labelled label="Authors" hint="Separate names with commas">
              <input
                value={a.authors}
                onChange={(e) => setArticle(a.key, { authors: e.target.value })}
                className={`${INPUT} h-9`}
              />
            </Labelled>
            <Labelled
              label="Institutions"
              hint="One line per author, in the same order as the names. Leave a line empty if an author has none"
            >
              <textarea
                rows={Math.max(2, a.authors.split(",").length)}
                value={a.affiliations}
                onChange={(e) =>
                  setArticle(a.key, { affiliations: e.target.value })
                }
                className={`${INPUT} py-2`}
              />
            </Labelled>
            <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
              <Labelled label="Type">
                <select
                  value={a.type}
                  onChange={(e) =>
                    setArticle(a.key, { type: e.target.value as ArticleType })
                  }
                  className={`${INPUT} h-9`}
                >
                  <option value="article">Article</option>
                  <option value="book-review">Book review</option>
                  <option value="editorial">Editorial</option>
                </select>
              </Labelled>
              <Labelled label="Access">
                <select
                  value={a.accessLevel}
                  onChange={(e) =>
                    setArticle(a.key, {
                      accessLevel: e.target.value as AccessLevel,
                    })
                  }
                  className={`${INPUT} h-9`}
                >
                  <option value="subscriber">Paid</option>
                  <option value="open">Free to read</option>
                </select>
              </Labelled>
              <Labelled label="Printed pages">
                <input
                  value={a.pages}
                  maxLength={30}
                  onChange={(e) => setArticle(a.key, { pages: e.target.value })}
                  className={`${INPUT} h-9`}
                />
              </Labelled>
              {(["startPage", "endPage"] as const).map((name) => (
                <Labelled
                  key={name}
                  label={
                    name === "startPage" ? "First PDF page" : "Last PDF page"
                  }
                >
                  <input
                    type="number"
                    min={1}
                    max={draft.pageCount}
                    required
                    value={a[name]}
                    onChange={(e) =>
                      setArticle(a.key, { [name]: e.target.value })
                    }
                    className={`${INPUT} h-9`}
                  />
                </Labelled>
              ))}
            </div>
            <Labelled label="Abstract">
              <textarea
                rows={4}
                value={a.abstract}
                onChange={(e) => setArticle(a.key, { abstract: e.target.value })}
                className={`${INPUT} py-2 leading-relaxed`}
              />
            </Labelled>
          </Card>
        ))}

        <button
          type="button"
          onClick={addArticle}
          className="inline-flex h-9 items-center rounded-md border border-border-strong px-4 text-sm transition-colors hover:bg-surface-muted"
        >
          Add a missing article
        </button>

        <Card className="space-y-3">
          {error && <ErrorText>{error}</ErrorText>}
          <button
            type="submit"
            disabled={publishing || !!duplicate || !draft.articles.length}
            className="inline-flex h-9 items-center gap-2 rounded-md bg-foreground px-4 text-sm font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {publishing && <Loader2 className="h-4 w-4 animate-spin" />}
            {publishing ? "Publishing…" : "Publish issue"}
          </button>
          <p className="text-xs text-muted-foreground">
            This puts the issue on the public website straight away, with a
            separate PDF for each article. Page 1 of the PDF becomes the cover
            image.
          </p>
        </Card>
      </fieldset>
    </form>
  );
}
