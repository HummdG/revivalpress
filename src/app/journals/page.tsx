import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import {
  getJournals,
  getLatestIssue,
  issueSlug,
  issueLabel,
} from "@/lib/content";
import { italicizeArabic } from "@/lib/italicize-arabic";

export const metadata = {
  title: "Journals",
  description:
    "Revival Press publishes two peer-reviewed journals on Islamic law and global affairs: LTIMS and IILGA.",
};

export default async function JournalsPage() {
  const journals = await getJournals();
  // Resolved up front: the JSX below maps synchronously and cannot await.
  const latestByJournal = new Map(
    await Promise.all(
      journals.map(
        async (j) => [j.slug, await getLatestIssue(j.slug)] as const,
      ),
    ),
  );
  return (
    <>
      {/* ---------- Hero ---------- */}
      <section className="relative border-b border-border">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-px"
          style={{
            background:
              "linear-gradient(to right, transparent, var(--accent) 20%, var(--accent) 80%, transparent)",
            opacity: 0.5,
          }}
        />
        <div className="container-wide pt-16 pb-14 md:pt-24 md:pb-16">
          <div className="flex items-center gap-3">
            <span
              aria-hidden
              className="block h-px w-10 bg-[var(--accent)]"
            />
            <p
              className="eyebrow"
              style={{ fontFamily: "var(--font-sans)", color: "var(--accent)" }}
            >
              The Journals
            </p>
          </div>

          <h1
            className="heading-display mt-6 text-[clamp(2.5rem,6vw,4.75rem)] max-w-4xl"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Peer-reviewed journals shaping{" "}
            <em
              className="italic"
              style={{ fontVariationSettings: '"opsz" 144, "SOFT" 100' }}
            >
              Islamic legal
            </em>{" "}
            scholarship.
          </h1>

          <p
            className="mt-10 max-w-2xl text-lg leading-[1.7] text-muted-foreground"
            style={{ fontFamily: "var(--font-serif)" }}
          >
            {italicizeArabic(
              "Across Legal Transformation in Muslim Societies and Islamic International Law and Global Affairs, Revival Press publishes original research on the doctrines, institutions, and lived practices that make up Islamic law today — from classical fiqh and siyar to contemporary questions of reform and reinterpretation.",
            )}
          </p>

          <div
            className="mt-12 flex flex-wrap items-center gap-x-8 gap-y-3 text-xs uppercase tracking-[0.18em] text-muted-foreground"
            style={{ fontFamily: "var(--font-sans)" }}
          >
            <span>{journals.length} active titles</span>
            <span aria-hidden className="hidden h-px w-6 bg-border-strong sm:block" />
            <span>Peer reviewed</span>
            <span aria-hidden className="hidden h-px w-6 bg-border-strong sm:block" />
            <span>Open submissions</span>
          </div>
        </div>
      </section>

      {/* ---------- Journals ---------- */}
      <section>
        <div className="container-wide pb-8">
          {journals.map((j) => {
            const latest = latestByJournal.get(j.slug);
            return (
              <article
                key={j.slug}
                className="grid gap-10 border-b border-border py-16 last:border-0 md:grid-cols-12 md:gap-x-14 md:py-20"
              >
                {j.heroImagePath && (
                  <Link
                    href={`/journals/${j.slug}`}
                    aria-hidden
                    tabIndex={-1}
                    className="relative block aspect-[4/3] overflow-hidden rounded-sm bg-[var(--surface-muted)] md:col-span-5 md:aspect-auto"
                  >
                    <Image
                      src={j.heroImagePath}
                      alt=""
                      fill
                      sizes="(min-width: 768px) 40vw, 100vw"
                      className="scale-[1.04] object-cover"
                    />
                  </Link>
                )}

                <div
                  className={
                    j.heroImagePath ? "md:col-span-7" : "md:col-span-12"
                  }
                >
                  <p
                    className="text-xs uppercase tracking-[0.18em] text-muted-foreground"
                    style={{ fontFamily: "var(--font-sans)" }}
                  >
                    {[j.shortCode, j.frequency, j.established && `Est. ${j.established}`]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>

                  <h2
                    className="mt-4 text-balance text-[2rem] leading-[1.08] tracking-tight md:text-[2.5rem]"
                    style={{ fontFamily: "var(--font-display)" }}
                  >
                    <Link href={`/journals/${j.slug}`}>{j.title}</Link>
                  </h2>

                  <p
                    className="mt-4 text-lg italic leading-relaxed text-muted-foreground"
                    style={{ fontFamily: "var(--font-serif)" }}
                  >
                    {italicizeArabic(j.tagline)}
                  </p>

                  <p
                    className="mt-6 text-[1.0625rem] leading-[1.7] text-foreground/90"
                    style={{ fontFamily: "var(--font-serif)" }}
                  >
                    {italicizeArabic(j.about[0])}
                  </p>

                  <div style={{ fontFamily: "var(--font-sans)" }}>
                    <h3 className="eyebrow mt-8">Scope</h3>
                    <ul className="mt-3 grid gap-x-8 gap-y-2 text-sm leading-relaxed text-foreground/90 sm:grid-cols-2">
                      {j.scope.map((s) => (
                        <li key={s} className="flex gap-3">
                          <span
                            aria-hidden
                            className="mt-[0.7rem] block h-px w-3 shrink-0 bg-foreground/35"
                          />
                          <span>{italicizeArabic(s)}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4 border-t border-border pt-6 text-sm">
                      <Link
                        href={`/journals/${j.slug}`}
                        className="inline-flex h-10 items-center gap-1.5 rounded-full bg-foreground px-5 font-medium text-background transition-opacity hover:opacity-90"
                      >
                        Visit the journal
                        <ArrowUpRight className="h-4 w-4" />
                      </Link>
                      {latest && (
                        <Link
                          href={`/journals/${j.slug}/issues/${issueSlug(latest)}`}
                          className="underline-offset-4 hover:underline"
                        >
                          Latest: {issueLabel(latest)}
                        </Link>
                      )}
                    </div>

                    {(j.printIssn || j.onlineIssn) && (
                      <p className="mt-5 flex flex-wrap gap-x-6 gap-y-1 text-xs tabular-nums text-muted-foreground">
                        {j.printIssn && <span>Print ISSN {j.printIssn}</span>}
                        {j.onlineIssn && <span>Online ISSN {j.onlineIssn}</span>}
                      </p>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </>
  );
}
