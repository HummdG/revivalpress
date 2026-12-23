import type { Metadata } from "next";
import Link from "next/link";
import type { ReactElement } from "react";
import { FileText } from "lucide-react";
import { journalGuidelines as fallback } from "@/content/pages/journal-guidelines";
import { getPage } from "@/lib/content";

export const metadata: Metadata = {
  title: "Detailed Guidelines for Journal Contributors",
  description:
    "Peer review, research ethics, submission, proofs and copyright for authors contributing to Revival Press journals.",
};

const STYLE_PDF = "/guidelines/journal-author-guidelines.pdf";

// Phrases the old site linked to their sources.
const LINKS: [string, string][] = [
  [
    "Ethics in Social Science and Humanities",
    "https://ec.europa.eu/research/participants/data/ref/h2020/other/hi/h2020_ethics-soc-science-humanities_en.pdf",
  ],
  ["ESRC framework for research ethics", "https://www.ukri.org/councils/esrc/"],
  ["https://home.heinonline.org", "https://home.heinonline.org"],
];

function withLinks(text: string): (string | ReactElement)[] {
  let parts: (string | ReactElement)[] = [text];
  for (const [phrase, href] of LINKS) {
    parts = parts.flatMap((part): (string | ReactElement)[] => {
      if (typeof part !== "string" || !part.includes(phrase)) return [part];
      return part.split(phrase).flatMap((piece, i) =>
        i === 0
          ? [piece]
          : [
              <a
                key={`${phrase}-${i}-${piece.length}`}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
              >
                {phrase}
              </a>,
              piece,
            ],
      );
    });
  }
  return parts;
}

const anchor = (heading: string) =>
  heading.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

export default async function JournalGuidelinesPage() {
  // Edited at /admin/guidelines. The file is only a fallback for a database
  // that has not been seeded with this page yet.
  const page = await getPage("journal-guidelines");
  const journalGuidelines = page?.sections.length ? page.sections : fallback;
  return (
    <article className="border-b border-border">
      <section className="border-b border-border">
        <div className="container-wide pt-20 pb-12 md:pt-28">
          <Link
            href="/journals"
            className="eyebrow inline-flex items-center gap-1 hover:text-foreground"
            style={{ fontFamily: "var(--font-sans)" }}
          >
            ← Journals
          </Link>
          <h1
            className="heading-display mt-6 max-w-[20ch] text-[clamp(2.5rem,6vw,4.5rem)]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Detailed Guidelines for Journal Contributors
          </h1>
          <nav
            aria-label="Sections"
            className="mt-10 flex max-w-4xl flex-wrap gap-x-6 gap-y-2 text-sm text-foreground/75"
            style={{ fontFamily: "var(--font-sans)" }}
          >
            {journalGuidelines.map((s) => (
              <a
                key={s.heading}
                href={`#${anchor(s.heading)}`}
                className="underline-offset-4 hover:text-foreground hover:underline"
              >
                {s.heading}
              </a>
            ))}
          </nav>
        </div>
      </section>

      <div className="container-prose py-16">
        <div className="prose-rp">
          {journalGuidelines.map((section) => (
            <section
              key={section.heading}
              id={anchor(section.heading)}
              className="scroll-mt-24"
            >
              <h2>{section.heading}</h2>
              {/^general information/i.test(section.heading) ? (
                <ul>
                  {section.body.map((p, i) => (
                    <li key={i}>{withLinks(p)}</li>
                  ))}
                </ul>
              ) : (
                section.body
                  .filter((p) => !p.startsWith("Download "))
                  .map((p, i) => <p key={i}>{withLinks(p)}</p>)
              )}
              {/^citations?$/i.test(section.heading.trim()) && (
                <p className="not-prose">
                  <a
                    href={STYLE_PDF}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-11 items-center gap-2 rounded-full border border-border-strong px-5 text-sm font-medium text-foreground no-underline transition-colors hover:bg-surface-muted"
                    style={{ fontFamily: "var(--font-sans)" }}
                  >
                    <FileText className="h-4 w-4" />
                    Download Journals&apos; Formatting and Citations Style
                  </a>
                </p>
              )}
            </section>
          ))}
        </div>
      </div>
    </article>
  );
}
