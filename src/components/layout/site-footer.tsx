import Link from "next/link";
import { getFeaturedBook } from "@/lib/content";

type FooterColumn = { title: string; links: { href: string; label: string }[] };

function footerColumns(featuredBook: { slug: string } | undefined): FooterColumn[] {
  return [
    {
      title: "Journals",
      links: [
        { href: "/journals", label: "All journals" },
        { href: "/journals/ltims", label: "LTIMS" },
        { href: "/journals/iilga", label: "IILGA" },
        { href: "/search", label: "Search articles" },
      ],
    },
    {
      title: "Books",
      links: [
        ...(featuredBook
          ? [{ href: `/books/${featuredBook.slug}`, label: "Featured book" }]
          : []),
        { href: "/books", label: "All books" },
        { href: "/books#publish-a-book", label: "Publish with us" },
      ],
    },
    {
      title: "Online access",
      links: [
        { href: "/sign-in", label: "Log in" },
        { href: "/account", label: "Individual account and subscription" },
        { href: "/institutions", label: "Institutions" },
        { href: "mailto:a.a.ghouri@outlook.com", label: "Contact the editor" },
      ],
    },
  ];
}


export async function SiteFooter() {
  const columns = footerColumns(await getFeaturedBook());
  return (
    <footer className="bg-surface-muted">
      <div className="container-wide grid grid-cols-2 gap-x-4 gap-y-8 py-10 text-center sm:max-w-3xl sm:grid-cols-3 md:gap-12 md:py-16">
        {columns.map((col) => (
          <div key={col.title} className="last:odd:col-span-2 sm:last:odd:col-span-1">
            {/* Same capitals, size and gold as the navbar links. */}
            <h3
              className="eyebrow mb-1 text-[13px] md:mb-4"
              style={{ color: "var(--accent)" }}
            >
              {col.title}
            </h3>
            <ul
              className="text-sm md:space-y-2.5"
              style={{ fontFamily: "var(--font-sans)" }}
            >
              {col.links.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="inline-block py-3 text-foreground/85 transition-colors hover:text-foreground md:inline md:py-0"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="border-t border-border">
        <div
          className="container-wide flex flex-col gap-2 py-6 text-center text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-center"
          style={{ fontFamily: "var(--font-sans)" }}
        >
          <p>
            © {new Date().getFullYear()} Revival Press Limited. All rights
            reserved. Registered in England and Wales, company number 15280723.
          </p>
        </div>
      </div>
    </footer>
  );
}
