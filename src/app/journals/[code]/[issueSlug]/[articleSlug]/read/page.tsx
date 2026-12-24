import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PageStack } from "@/components/journal/page-stack";
import { getReaderPages } from "@/lib/pdf/pages";
import { loadArticleToRead } from "@/lib/reader";
import { isStorageConfigured } from "@/lib/storage/r2";
import { articlePath } from "@/lib/urls";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export const metadata = {
  title: "Read online",
  robots: { index: false, follow: false },
};

export default async function ReadArticlePage({
  params,
}: PageProps<"/journals/[code]/[issueSlug]/[articleSlug]/read">) {
  const { code, issueSlug, articleSlug } = await params;
  const loaded = await loadArticleToRead({ code, issueSlug, articleSlug });
  // The article page also knows this article's older addresses.
  if (!loaded) redirect(articlePath(code, issueSlug, articleSlug));

  const { journal, issue, article, access, asset } = loaded;
  const here = articlePath(journal.code, issue.slug, article.slug);
  if (!access.allowed) redirect(here);
  if (!asset || !isStorageConfigured()) notFound();

  const pages = await getReaderPages(asset);

  return (
    <article>
      <div className="container-prose pt-10 pb-6 md:pt-28">
        <Link
          href={here}
          className="tap-target eyebrow inline-flex items-center gap-1.5 hover:text-foreground"
          style={{ fontFamily: "var(--font-sans)" }}
        >
          <ArrowLeft className="h-3 w-3" />
          Back to article
        </Link>
        <h1
          className="mt-6 text-2xl leading-tight tracking-tight md:text-3xl"
          style={{ fontFamily: "var(--font-display)" }}
        >
          {article.title}
        </h1>
        <p
          className="mt-3 text-base italic text-muted-foreground"
          style={{ fontFamily: "var(--font-serif)" }}
        >
          {article.authors.join(", ")}
        </p>
      </div>
      <PageStack
        pages={pages}
        imageBase={`${here}/read`}
        downloadHref={access.canDownload ? `${here}/download` : null}
      />
    </article>
  );
}
