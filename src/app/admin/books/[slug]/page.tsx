import Image from "next/image";
import { notFound } from "next/navigation";
import { getBookRow } from "@/lib/admin/queries";
import {
  updateBook,
  attachBookCover,
  deleteBook,
} from "@/lib/admin/actions/books";
import { AssetUpload } from "@/components/admin/asset-upload";
import {
  PageHeader,
  Card,
  Field,
  TextArea,
  Select,
  Checkbox,
  SubmitButton,
  LinkButton,
  lastSavedOf,
} from "@/components/admin/ui";

export const metadata = { title: "Edit book" };

export default async function EditBookPage({
  params,
}: PageProps<"/admin/books/[slug]">) {
  const { slug } = await params;
  const row = await getBookRow(slug);
  if (!row) notFound();

  const { book, coverKey } = row;
  const save = updateBook.bind(null, slug);
  const attachCover = attachBookCover.bind(null, slug);
  const remove = deleteBook.bind(null, slug);

  const base = process.env.R2_PUBLIC_BASE_URL?.replace(/\/$/, "");
  const coverUrl = coverKey && base ? `${base}/${coverKey}` : book.coverImagePath;

  return (
    <>
      <PageHeader
        title={book.title}
        description={`/books/${book.slug}`}
        action={<LinkButton href="/admin/books">Back to books</LinkButton>}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <form action={save} className="space-y-5">
            <Field
              label="Title"
              name="title"
              defaultValue={book.title}
              required
            />
            <Field label="Subtitle" name="subtitle" defaultValue={book.subtitle} />
            <div className="grid gap-5 sm:grid-cols-2">
              <Field
                label="Editors"
                name="editors"
                defaultValue={(book.editors ?? []).join(", ")}
                hint="Comma-separated."
              />
              <Field
                label="Authors"
                name="authors"
                defaultValue={(book.authors ?? []).join(", ")}
                hint="Comma-separated."
              />
            </div>
            <TextArea
              label="Overview"
              name="overview"
              rows={10}
              defaultValue={book.overview}
              required
            />
            <div className="grid gap-5 sm:grid-cols-2">
              <Field
                label="ISBN (eBook)"
                name="isbnEbook"
                defaultValue={book.isbnEbook}
              />
              <Field
                label="ISBN (Print)"
                name="isbnPrint"
                defaultValue={book.isbnPrint}
              />
            </div>
            <div className="grid gap-5 sm:grid-cols-3">
              <Field
                label="Price (£)"
                name="pricePounds"
                type="number"
                defaultValue={book.pricePounds}
                hint="Whole pounds."
              />
              <Field
                label="Pages"
                name="pages"
                type="number"
                defaultValue={book.pages}
              />
              <Field
                label="Published"
                name="publishedAt"
                type="date"
                defaultValue={book.publishedAt}
              />
            </div>
            <Field
              label="Payment link"
              name="buyUrl"
              type="url"
              defaultValue={book.buyUrl}
              hint="Stripe payment link. Its price must match the price above."
            />
            <Field label="Series" name="series" defaultValue={book.series} />
            <div className="grid gap-5 sm:grid-cols-2">
              <Select
                label="Status"
                name="status"
                defaultValue={book.status}
                options={[
                  { value: "available", label: "Available" },
                  { value: "forthcoming", label: "Forthcoming" },
                ]}
              />
              <Field
                label="Order"
                name="position"
                type="number"
                defaultValue={book.position}
              />
            </div>
            <Checkbox
              label="Feature on the homepage"
              name="featured"
              defaultChecked={book.featured}
              hint="Only one book can be featured; selecting this clears the others."
            />
            <div className="pt-2">
              <SubmitButton lastSaved={lastSavedOf(book)} />
            </div>
          </form>
        </Card>

        <div className="space-y-6">
          <Card>
            <h2 className="mb-4 text-sm font-semibold">Cover</h2>
            {coverUrl && (
              <Image
                src={coverUrl}
                alt=""
                width={240}
                height={330}
                className="mb-4 h-auto w-full max-w-[180px] rounded-sm border border-border"
              />
            )}
            <AssetUpload
              kind="bookCover"
              ownerId={book.slug}
              accept="image/*"
              label={coverUrl ? "Replace cover" : "Upload cover"}
              attachAction={attachCover}
            />
          </Card>

          <Card>
            <h2 className="mb-2 text-sm font-semibold text-red-700">
              Delete book
            </h2>
            <form action={remove}>
              <button
                type="submit"
                className="inline-flex h-9 items-center rounded-md border border-red-300 px-4 text-sm text-red-700 transition-colors hover:bg-red-50"
              >
                Delete book
              </button>
            </form>
          </Card>
        </div>
      </div>
    </>
  );
}
