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
        { href: "/account", label: "My account and subscription" },
        { href: "mailto:a.a.ghouri@outlook.com", label: "Contact the editor" },
      ],
    },
  ];
}


export async function SiteFooter() {
  const columns = footerColumns(await getFeaturedBook());
  return (
    <footer className="bg-surface-muted">
      <div className="container-wide grid gap-12 py-16 text-center sm:grid-cols-3">
        {columns.map((col) => (
          <div key={col.title}>
            <h3
              className="eyebrow mb-4"
              style={{ fontFamily: "var(--font-sans)" }}
            >
              {col.title}
            </h3>
            <ul
              className="space-y-2.5 text-sm"
              style={{ fontFamily: "var(--font-sans)" }}
            >
              {col.links.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="text-foreground/85 transition-colors hover:text-foreground"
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
