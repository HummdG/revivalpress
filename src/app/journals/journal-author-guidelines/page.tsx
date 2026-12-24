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
  alternates: { canonical: "/journals/journal-author-guidelines" },
};

/** Only web addresses and site paths become links; anything else stays text. */
const SAFE_HREF = /^(https?:\/\/|\/(?!\/))/i;
const LINK = /\[([^\]]+)\]\(([^)\s]+)\)|(https?:\/\/[^\s)]+[^\s).,;:])/g;

/** Turns [words](address) and bare web addresses into links. */
function withLinks(text: string): (string | ReactElement)[] {
  const out: (string | ReactElement)[] = [];
  let last = 0;
  for (const m of text.matchAll(LINK)) {
    const [whole, words, href, bare] = m;
    const target = href ?? bare;
    if (!SAFE_HREF.test(target)) continue;
    out.push(text.slice(last, m.index));
    out.push(
      <a
        key={`${m.index}-${target}`}
        href={target}
        target="_blank"
        rel="noopener noreferrer"
      >
        {words ?? bare}
      </a>,
    );
    last = m.index + whole.length;
  }
  out.push(text.slice(last));
  return out;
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
        <div className="container-wide pt-10 pb-12 md:pt-28">
          <Link
            href="/journals"
            className="tap-target eyebrow inline-flex items-center gap-1 hover:text-foreground"
            style={{ fontFamily: "var(--font-sans)" }}
          >
            ← Journals
          </Link>
          <h1
            className="heading-display mt-6 max-w-[20ch] text-4xl md:text-5xl"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Detailed Guidelines for Journal Contributors
          </h1>
          <nav
            aria-label="Sections"
            className="mt-10 flex max-w-4xl flex-wrap gap-x-6 text-sm md:gap-y-2 text-foreground/75"
            style={{ fontFamily: "var(--font-sans)" }}
          >
            {journalGuidelines.map((s) => (
              <a
                key={s.heading}
                href={`#${anchor(s.heading)}`}
                className="py-3 underline-offset-4 hover:text-foreground hover:underline md:py-0"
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
                section.body.map((p, i) => <p key={i}>{withLinks(p)}</p>)
              )}
              {(section.attachments ?? []).length > 0 && (
                <p className="not-prose flex flex-wrap gap-3">
                  {(section.attachments ?? []).map((a) => (
                    <a
                      key={a.url}
                      href={a.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-11 items-center gap-2 rounded-full border border-border-strong px-5 text-sm font-semibold text-foreground no-underline transition-colors hover:bg-surface-muted"
                      style={{ fontFamily: "var(--font-sans)" }}
                    >
                      <FileText className="h-4 w-4" />
                      {a.label}
                    </a>
                  ))}
                </p>
              )}
            </section>
          ))}
        </div>
      </div>
    </article>
  );
}
