import Link from "next/link";
import Image from "next/image";
import { getPrize } from "@/lib/content";

export async function generateMetadata() {
  const { meta } = await getPrize();
  return {
    title: meta.name,
    description: meta.description[0],
    alternates: { canonical: "/prize" },
  };
}

export default async function PrizePage() {
  const { meta, winners } = await getPrize();
  return (
    <>
      <section className="border-b border-border">
        <div className="container-wide pt-10 pb-16 md:pt-28 grid gap-10 md:grid-cols-12 md:items-center">
          <div className="md:col-span-7">
            <h1
              className="heading-display text-4xl md:text-5xl"
              style={{ fontFamily: "var(--font-display)" }}
            >
              The Imran Ahsan Khan Nyazee Prize.
            </h1>
            <p
              className="mt-8 max-w-xl text-lg leading-relaxed text-muted-foreground"
              style={{ fontFamily: "var(--font-serif)" }}
            >
              Awarded annually for the most outstanding article published in
              Legal Transformation in Muslim Societies during the previous
              volume year.
            </p>
            <div
              className="mt-8 flex flex-wrap gap-3"
              style={{ fontFamily: "var(--font-sans)" }}
            >
              <a
                href="#about"
                className="inline-flex h-11 items-center justify-center rounded-full bg-foreground px-6 text-sm font-semibold text-background transition-opacity hover:opacity-90"
              >
                About
              </a>
              <a
                href="#past-winners"
                className="inline-flex h-11 items-center justify-center rounded-full border border-border-strong px-6 text-sm font-semibold text-foreground transition-colors hover:bg-surface-muted"
              >
                Past winners
              </a>
            </div>
          </div>
          {/* Shown on phones too, below the text. */}
          <div className="md:col-span-5">
            <div className="overflow-hidden rounded-2xl border border-border">
              <Image
                src="/images/mosque-dome-square.jpeg"
                alt="Watercolour of a mosque dome and minaret in soft light"
                width={760}
                height={760}
                priority
                className="h-auto w-full"
              />
            </div>
          </div>
        </div>
      </section>

      <section id="about" className="scroll-mt-24 border-b border-border">
        <div className="container-prose py-16 prose-rp">
          {meta.description.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      </section>

      <section id="past-winners" className="scroll-mt-24">
        <div className="container-wide py-16">
          {/* Same capitals, size and gold as the navbar links. */}
          <h2 className="eyebrow text-[13px]" style={{ color: "var(--accent)" }}>
            Past winners
          </h2>

          <ol className="mt-12 space-y-10">
            {winners.map((w) => (
              <li
                key={w.year}
                className="grid gap-6 md:grid-cols-12 border-b border-border pb-10 last:border-0"
              >
                <div className="md:col-span-2">
                  <span
                    className="block text-5xl tabular-nums"
                    style={{ fontFamily: "var(--font-display)", color: "var(--accent)" }}
                  >
                    {w.year}
                  </span>
                </div>
                <div className="md:col-span-9 md:col-start-4">
                  <h3
                    className="text-xl md:text-2xl leading-snug tracking-tight"
                    style={{ fontFamily: "var(--font-display)" }}
                  >
                    {w.articleTitle}
                  </h3>
                  <p
                    className="mt-2 text-base italic text-muted-foreground"
                    style={{ fontFamily: "var(--font-serif)" }}
                  >
                    {w.authors.join(" and ")}
                  </p>
                  <p
                    className="mt-4 text-sm text-muted-foreground leading-relaxed"
                    style={{ fontFamily: "var(--font-serif)" }}
                  >
                    Citation: {w.citation}
                  </p>
                  {w.articleHref && (
                    <Link
                      href={w.articleHref}
                      className="tap-target mt-4 inline-block text-sm text-foreground underline underline-offset-4 hover:text-primary"
                      style={{ fontFamily: "var(--font-sans)" }}
                    >
                      Read the article →
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
