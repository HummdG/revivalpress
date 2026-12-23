import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import {
  getSite,
  getJournals,
  getFeaturedBook,
  getPrize,
  getLatestIssue,
  issueSlug,
  issueLabel,
  type Issue,
} from "@/lib/content";
import { journalPath, issuePath } from "@/lib/urls";

export default async function HomePage() {
  const [
    site,
    journals,
    featuredBook,
    prize,
    ltimsLatest,
    iilgaLatest,
  ] = await Promise.all([
    getSite(),
    getJournals(),
    getFeaturedBook(),
    getPrize(),
    getLatestIssue("legal-transformation-in-muslim-societies"),
    getLatestIssue("islamic-international-law-and-global-affairs"),
  ]);

  const latestPrize = prize.winners[0];
  const latestIssues = [ltimsLatest, iilgaLatest].filter(Boolean) as Issue[];

  return (
    <>
      {/* ---------- LATEST ISSUES STRIP ---------- */}
      {latestIssues.length > 0 && (
        <section className="border-b border-border bg-surface-muted">
          <div className="container-wide py-5">
            <div
              className="flex flex-wrap items-baseline gap-x-10 gap-y-3"
              style={{ fontFamily: "var(--font-sans)" }}
            >
              <p className="eyebrow shrink-0">Latest issues</p>
              {latestIssues.map((issue) => {
                const journal = journals.find(
                  (j) => j.slug === issue.journalSlug,
                )!;
                return (
                  <Link
                    key={issue.id}
                    href={issuePath(journal.code, issueSlug(issue))}
                    className="group inline-flex items-baseline gap-2.5 text-sm text-foreground/85 transition-colors hover:text-foreground"
                  >
                    <span className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
                      {journal.shortCode}
                    </span>
                    <span
                      className="text-foreground"
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      {issueLabel(issue)}
                    </span>
                    <span className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
                      {issue.year}
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground" />
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ---------- MISSION ---------- */}
      <section className="border-b border-border">
        <div className="container-wide py-20">
          <div className="grid gap-12 md:grid-cols-12">
            <div className="md:col-span-5">
              <p className="eyebrow mb-4">What we offer</p>
              <h2
                className="heading-display text-4xl md:text-5xl"
                style={{ fontFamily: "var(--font-display)" }}
              >
                Advancing legal scholarship through measured and deliberate inquiry.
              </h2>
            </div>
            <div className="md:col-span-7 prose-rp">
              {site.mission.slice(1).map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ---------- JOURNALS ---------- */}
      <section className="border-b border-border bg-surface-muted">
        <div className="container-wide py-20">
          <div className="mb-12 flex items-end justify-between gap-8">
            <div>
              <p className="eyebrow mb-3">The journals</p>
              <h2
                className="heading-display text-4xl md:text-5xl"
                style={{ fontFamily: "var(--font-display)" }}
              >
                Flagship titles.
              </h2>
            </div>
            <Link
              href="/journals"
              className="hidden sm:inline-flex items-center gap-1 text-sm text-foreground/80 underline underline-offset-4 transition-colors hover:text-foreground"
              style={{ fontFamily: "var(--font-sans)" }}
            >
              View all
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid gap-8 md:grid-cols-2">
            {journals.map((j) => (
              <Link
                key={j.slug}
                href={journalPath(j.code)}
                className="group flex flex-col rounded-xl border border-border bg-surface p-8 transition-colors hover:border-border-strong"
              >
                <div
                  className="mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs uppercase tracking-[0.16em] text-muted-foreground"
                  style={{ fontFamily: "var(--font-sans)" }}
                >
                  <span>{j.shortCode} · {j.frequency}</span>
                  <span>
                    ISSN {j.printIssn}
                  </span>
                </div>
                <h3
                  className="text-3xl leading-tight tracking-tight"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  {j.title}
                </h3>
                <p className="mt-4 text-base leading-relaxed text-muted-foreground">
                  {j.tagline}
                </p>
                <span
                  className="mt-8 inline-flex items-center gap-1 text-sm text-foreground/85 transition-colors group-hover:text-primary"
                  style={{ fontFamily: "var(--font-sans)" }}
                >
                  Read more
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- FEATURED BOOK + PRIZE ---------- */}
      <section className="border-b border-border">
        <div className="container-wide py-20">
          <div className="grid gap-12 md:grid-cols-2 md:gap-16">
            {featuredBook && (
              <div className="flex flex-col">
                <p className="eyebrow mb-5">Featured book</p>
                <div className="grid gap-6 sm:grid-cols-[140px_1fr] items-start">
                  {featuredBook.coverImagePath && (
                    <Link
                      href={`/books/${featuredBook.slug}`}
                      className="block overflow-hidden rounded-sm transition-transform hover:scale-[1.02]"
                    >
                      <Image
                        src={featuredBook.coverImagePath}
                        alt={`Cover of ${featuredBook.title}`}
                        width={280}
                        height={400}
                        className="h-auto w-full"
                      />
                    </Link>
                  )}
                  <div>
                    <h3
                      className="text-2xl leading-tight tracking-tight md:text-3xl"
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      {featuredBook.title}
                    </h3>
                    {featuredBook.editors && (
                      <p className="mt-2 text-sm italic text-muted-foreground">
                        Edited by {featuredBook.editors.join(" and ")}
                      </p>
                    )}
                    <p className="mt-4 line-clamp-4 text-sm leading-relaxed text-muted-foreground">
                      {featuredBook.overview}
                    </p>
                    <Link
                      href={`/books/${featuredBook.slug}`}
                      className="mt-5 inline-flex items-center gap-1.5 text-sm text-foreground underline underline-offset-4 transition-colors hover:text-primary"
                      style={{ fontFamily: "var(--font-sans)" }}
                    >
                      Read about the book
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            )}

            {latestPrize && (
              <div className="flex flex-col md:border-l md:border-border md:pl-16">
                <p
                  className="eyebrow mb-5"
                  style={{ color: "var(--accent)" }}
                >
                  {latestPrize.year} prize winner
                </p>
                <h3
                  className="text-2xl leading-snug tracking-tight md:text-3xl"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  {latestPrize.articleTitle}
                </h3>
                <p className="mt-3 text-base italic text-muted-foreground">
                  {latestPrize.authors.join(" and ")}
                </p>
                <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                  Recognised by the Imran Ahsan Khan Nyazee Prize for
                  exceptional scholarship in Islamic legal theory and the
                  evolving role of law in Muslim societies.
                </p>
                <div className="mt-auto pt-8">
                  <Link
                    href="/prize"
                    className="inline-flex items-center gap-1.5 text-sm text-foreground underline underline-offset-4 transition-colors hover:text-primary"
                    style={{ fontFamily: "var(--font-sans)" }}
                  >
                    About the prize
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
