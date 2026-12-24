import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getBooks, getBook } from "@/lib/content";

export async function generateStaticParams() {
  try {
    const books = await getBooks();
    return books.map((b) => ({ slug: b.slug }));
  } catch (err) {
    // A transient database problem at build time degrades this route to
    // on-demand rendering (dynamicParams defaults to true) instead of
    // failing the whole build.
    console.warn("[build] books generateStaticParams fell back:", err);
    return [];
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const book = await getBook(slug);
  if (!book) return {};
  return {
    title: book.title,
    description: book.overview.slice(0, 160),
    alternates: { canonical: `/books/${book.slug}` },
  };
}

export default async function BookPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const book = await getBook(slug);
  if (!book) notFound();

  // Shown beside the title and again after the text.
  const buyLink = book.buyUrl && book.status === "available" && (
    <a
      href={book.buyUrl}
      className="inline-flex h-11 items-center justify-center rounded-full bg-foreground px-6 text-sm font-semibold text-background transition-opacity hover:opacity-90"
    >
      {book.pricePounds !== undefined
        ? `Buy (£${book.pricePounds.toFixed(2)})`
        : "Buy"}
    </a>
  );

  return (
    <section className="border-b border-border">
      <div className="container-wide pt-10 pb-24 md:pt-28">
        <Link
          href="/books"
          className="tap-target eyebrow inline-flex items-center gap-1.5 hover:text-foreground"
          style={{ fontFamily: "var(--font-sans)" }}
        >
          <ArrowLeft className="h-3 w-3" />
          Books
        </Link>

        {/* On phones: title and price, then cover and details, then the
            text. From `md` the cover column sits beside the other two. */}
        <div className="mt-8 grid gap-10 md:mt-10 md:grid-cols-12 md:grid-rows-[auto_1fr] md:gap-x-12">
          <div className="md:col-span-7 md:col-start-6 md:row-start-1">
            <p
              className="eyebrow"
              style={{ fontFamily: "var(--font-sans)" }}
            >
              {book.status === "forthcoming" ? "Forthcoming" : "Available"}
            </p>
            <h1
              className="heading-display mt-4 text-4xl md:text-5xl"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {book.title}
            </h1>
            {book.subtitle && (
              <p
                className="mt-3 text-xl text-muted-foreground italic"
                style={{ fontFamily: "var(--font-serif)" }}
              >
                {book.subtitle}
              </p>
            )}
            {book.editors && (
              <p
                className="mt-4 text-base italic text-muted-foreground"
                style={{ fontFamily: "var(--font-serif)" }}
              >
                Edited by {book.editors.join(" and ")}
              </p>
            )}
            {buyLink && (
              <div className="mt-6" style={{ fontFamily: "var(--font-sans)" }}>
                {buyLink}
              </div>
            )}
          </div>

          <div className="md:col-span-4 md:col-start-1 md:row-span-2 md:row-start-1">
            {book.coverImagePath ? (
              <Image
                src={book.coverImagePath}
                alt={`Cover of ${book.title}`}
                width={520}
                height={720}
                priority
                className="h-auto w-full max-w-[220px] md:max-w-[360px] rounded-sm shadow-md"
              />
            ) : (
              <div
                aria-hidden
                className="aspect-[3/4] w-full max-w-[320px] rounded-sm bg-primary text-primary-foreground p-6 flex flex-col justify-between shadow-md"
              >
                <span
                  className="text-xs uppercase tracking-[0.16em] opacity-80"
                  style={{ fontFamily: "var(--font-sans)" }}
                >
                  Revival Press
                </span>
                <span
                  className="text-2xl leading-tight"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  {book.title}
                </span>
              </div>
            )}

            <dl
              className="mt-8 space-y-3 text-sm"
              style={{ fontFamily: "var(--font-sans)" }}
            >
              {book.editors && (
                <div className="flex gap-3">
                  <dt className="w-28 shrink-0 uppercase text-xs tracking-[0.16em] text-muted-foreground">
                    Editors
                  </dt>
                  <dd>{book.editors.join(", ")}</dd>
                </div>
              )}
              {book.authors && (
                <div className="flex gap-3">
                  <dt className="w-28 shrink-0 uppercase text-xs tracking-[0.16em] text-muted-foreground">
                    Authors
                  </dt>
                  <dd>{book.authors.join(", ")}</dd>
                </div>
              )}
              {book.isbnEbook && (
                <div className="flex gap-3">
                  <dt className="w-28 shrink-0 uppercase text-xs tracking-[0.16em] text-muted-foreground">
                    ISBN (eBook)
                  </dt>
                  <dd className="tabular-nums">{book.isbnEbook}</dd>
                </div>
              )}
              {book.isbnPrint && (
                <div className="flex gap-3">
                  <dt className="w-28 shrink-0 uppercase text-xs tracking-[0.16em] text-muted-foreground">
                    ISBN (Print)
                  </dt>
                  <dd className="tabular-nums">{book.isbnPrint}</dd>
                </div>
              )}
              {book.pricePounds !== undefined && (
                <div className="flex gap-3">
                  <dt className="w-28 shrink-0 uppercase text-xs tracking-[0.16em] text-muted-foreground">
                    Price
                  </dt>
                  <dd>£{book.pricePounds.toFixed(2)}</dd>
                </div>
              )}
              {book.pages && (
                <div className="flex gap-3">
                  <dt className="w-28 shrink-0 uppercase text-xs tracking-[0.16em] text-muted-foreground">
                    Pages
                  </dt>
                  <dd>{book.pages}</dd>
                </div>
              )}
              {book.publishedAt && (
                <div className="flex gap-3">
                  <dt className="w-28 shrink-0 uppercase text-xs tracking-[0.16em] text-muted-foreground">
                    Published
                  </dt>
                  <dd>
                    {new Date(book.publishedAt).toLocaleDateString("en-GB", {
                      month: "long",
                      year: "numeric",
                    })}
                  </dd>
                </div>
              )}
              {book.series && (
                <div className="flex gap-3">
                  <dt className="w-28 shrink-0 uppercase text-xs tracking-[0.16em] text-muted-foreground">
                    Series
                  </dt>
                  <dd>{book.series}</dd>
                </div>
              )}
            </dl>
          </div>

          <div className="md:col-span-7 md:col-start-6 md:row-start-2">
            <div className="prose-rp">
              {book.overview.split(/\n{2,}/).map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>

            {book.contents && book.contents.length > 0 && (
              <section className="mt-12">
                <h2
                  className="eyebrow mb-4"
                  style={{ fontFamily: "var(--font-sans)" }}
                >
                  Table of contents
                </h2>
                <ol className="divide-y divide-border border-y border-border">
                  {book.contents.map((c, i) => (
                    <li key={i} className="flex gap-4 py-4">
                      <span
                        className="w-6 shrink-0 pt-1 text-xs tabular-nums text-muted-foreground"
                        style={{ fontFamily: "var(--font-sans)" }}
                      >
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <div>
                        <p
                          className="text-base leading-snug"
                          style={{ fontFamily: "var(--font-display)" }}
                        >
                          {c.title}
                        </p>
                        <p
                          className="mt-1 text-[13px] text-muted-foreground"
                          style={{ fontFamily: "var(--font-sans)" }}
                        >
                          {c.authors}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {book.editorBios && book.editorBios.length > 0 && (
              <section className="mt-12">
                <h2
                  className="eyebrow mb-4"
                  style={{ fontFamily: "var(--font-sans)" }}
                >
                  {book.editors && book.editors.length > 1 ? "The editors" : "The editor"}
                </h2>
                <div className="prose-rp">
                  {book.editorBios.map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
                </div>
              </section>
            )}

            <div
              className="mt-10 flex flex-wrap gap-3"
              style={{ fontFamily: "var(--font-sans)" }}
            >
              {buyLink}
              <a
                href="mailto:a.a.ghouri@outlook.com?subject=Book%20enquiry"
                className="inline-flex h-11 items-center justify-center rounded-full border border-border-strong px-6 text-sm font-semibold text-foreground transition-colors hover:bg-surface-muted"
              >
                Enquire
              </a>
              <Link
                href="/books"
                className="inline-flex h-11 items-center justify-center rounded-full border border-border-strong px-6 text-sm font-semibold text-foreground transition-colors hover:bg-surface-muted"
              >
                Back to books
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
