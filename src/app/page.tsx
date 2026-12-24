import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import {
  getSite,
  getJournals,
  getFeaturedBook,
  getPrize,
} from "@/lib/content";
import { journalPath } from "@/lib/urls";

export const metadata = {
  alternates: { canonical: "/" },
};

export default async function HomePage() {
  const [
    site,
    journals,
    featuredBook,
    prize,
  ] = await Promise.all([
    getSite(),
    getJournals(),
    getFeaturedBook(),
    getPrize(),
  ]);

  const latestPrize = prize.winners[0];

  return (
    <>
      {/* ---------- MISSION ---------- */}
      <section className="border-b border-border">
        <div className="container-wide py-14 md:py-20">
          <div className="grid gap-12 md:grid-cols-12 md:items-center">
            <div className="md:col-span-5">
              <h1
                className="heading-display text-4xl md:text-5xl"
                style={{ fontFamily: "var(--font-display)" }}
              >
                Advancing legal scholarship through measured and deliberate inquiry.
              </h1>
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
        <div className="container-wide py-14 md:py-20">
          <div className="mb-12 flex items-end justify-between gap-8">
            <div>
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
        <div className="container-wide py-14 md:py-20">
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
                      className="tap-target mt-5 inline-flex items-center gap-1.5 text-sm text-foreground underline underline-offset-4 transition-colors hover:text-primary"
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
                    className="tap-target inline-flex items-center gap-1.5 text-sm text-foreground underline underline-offset-4 transition-colors hover:text-primary"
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
