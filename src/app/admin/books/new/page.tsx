import { createBook } from "@/lib/admin/actions/books";
import {
  PageHeader,
  Card,
  Field,
  TextArea,
  Select,
  SubmitButton,
  LinkButton,
} from "@/components/admin/ui";

export const metadata = { title: "New book" };

export default function NewBookPage() {
  return (
    <>
      <PageHeader
        title="New book"
        action={<LinkButton href="/admin/books">Cancel</LinkButton>}
      />

      <Card className="max-w-2xl">
        <form action={createBook} className="space-y-5">
          <Field label="Title" name="title" required />
          <Field
            label="URL slug"
            name="slug"
            hint="Leave blank to generate from the title. This becomes /books/<slug> and should not change afterwards."
          />
          <Field label="Subtitle" name="subtitle" />
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Editors" name="editors" hint="Comma-separated." />
            <Field label="Authors" name="authors" hint="Comma-separated." />
          </div>
          <TextArea label="Overview" name="overview" rows={8} required />
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="ISBN (eBook)" name="isbnEbook" />
            <Field label="ISBN (Print)" name="isbnPrint" />
          </div>
          <div className="grid gap-5 sm:grid-cols-3">
            <Field
              label="Price (£)"
              name="pricePounds"
              type="number"
              hint="Whole pounds."
            />
            <Field label="Pages" name="pages" type="number" />
            <Field label="Published" name="publishedAt" type="date" />
          </div>
          <Field label="Series" name="series" />
          <Select
            label="Status"
            name="status"
            defaultValue="available"
            options={[
              { value: "available", label: "Available" },
              { value: "forthcoming", label: "Forthcoming" },
            ]}
          />
          <p className="text-xs text-muted-foreground">
            Add the cover image after creating the book.
          </p>
          <div className="pt-2">
            <SubmitButton>Create book</SubmitButton>
          </div>
        </form>
      </Card>
    </>
  );
}
