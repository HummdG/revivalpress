"use client";

import { useEffect, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import type { ReaderPage } from "@/lib/pdf/pages";

const ZOOMS = [60, 80, 100, 130, 160, 200];
const BUTTON =
  "inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-surface-muted disabled:opacity-40";

/** An article's pages, one under another, loaded as the reader reaches them. */
export function PageStack({
  pages,
  imageBase,
  downloadHref,
}: {
  pages: ReaderPage[];
  imageBase: string;
  downloadHref: string | null;
}) {
  const [zoom, setZoom] = useState(100);
  const [current, setCurrent] = useState(1);
  const stack = useRef<HTMLOListElement>(null);

  // The current page is the one crossing the middle of the window.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            setCurrent(Number((e.target as HTMLElement).dataset.page));
          }
        }
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    stack.current
      ?.querySelectorAll("[data-page]")
      .forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [pages.length]);

  const step = ZOOMS.indexOf(zoom);

  return (
    <div className="border-t border-border bg-surface-muted pb-24">
      <div className="overflow-x-auto px-3 py-6 md:px-6 md:py-10">
        <ol
          ref={stack}
          className="mx-auto space-y-4 md:space-y-6"
          style={{ width: `${zoom}%`, maxWidth: `${(56 * zoom) / 100}rem` }}
        >
          {pages.map((p, i) => (
            <PageImage
              key={i}
              page={p}
              number={i + 1}
              total={pages.length}
              src={`${imageBase}/${i + 1}`}
            />
          ))}
        </ol>
      </div>

      <div
        className="fixed inset-x-0 bottom-4 z-30 mx-auto flex w-fit items-center gap-1 rounded-full border border-border-strong bg-surface p-1 text-sm shadow-lg"
        style={{ fontFamily: "var(--font-sans)" }}
      >
        <span className="px-3 tabular-nums">
          {current} / {pages.length}
        </span>
        <button
          type="button"
          className={BUTTON}
          aria-label="Zoom out"
          disabled={step === 0}
          onClick={() => setZoom(ZOOMS[step - 1])}
        >
          <Minus className="h-4 w-4" />
        </button>
        <span className="w-12 text-center tabular-nums" aria-live="polite">
          {zoom}%
        </span>
        <button
          type="button"
          className={BUTTON}
          aria-label="Zoom in"
          disabled={step === ZOOMS.length - 1}
          onClick={() => setZoom(ZOOMS[step + 1])}
        >
          <Plus className="h-4 w-4" />
        </button>
        {downloadHref && (
          <a
            href={downloadHref}
            className="ml-1 inline-flex h-10 items-center rounded-full bg-foreground px-4 font-semibold text-background transition-opacity hover:opacity-90"
          >
            Download
          </a>
        )}
      </div>
    </div>
  );
}

function PageImage({
  page,
  number,
  total,
  src,
}: {
  page: ReaderPage;
  number: number;
  total: number;
  src: string;
}) {
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  return (
    <li
      data-page={number}
      className="relative bg-white shadow-sm"
      style={{ aspectRatio: `${page.width} / ${page.height}` }}
    >
      {failed ? (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-sm text-neutral-600"
          style={{ fontFamily: "var(--font-sans)" }}
        >
          <p>Page {number} didn&apos;t load.</p>
          <button
            type="button"
            className="tap-target underline underline-offset-2"
            onClick={() => {
              setFailed(false);
              setAttempt((n) => n + 1);
            }}
          >
            Try again
          </button>
        </div>
      ) : (
        // Not next/image: the optimiser fetches without the reader's session,
        // and would keep a copy anyone could open.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={attempt}
          src={attempt ? `${src}?try=${attempt}` : src}
          alt={`Page ${number} of ${total}`}
          width={page.width}
          height={page.height}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="h-full w-full"
        />
      )}
      <p className="sr-only">{page.text}</p>
    </li>
  );
}
