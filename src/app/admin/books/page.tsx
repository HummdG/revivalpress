import Link from "next/link";
import { listBooks } from "@/lib/admin/queries";
import {
  PageHeader,
  DataTable,
  Badge,
  LinkButton,
  SavedCell,
} from "@/components/admin/ui";

export const metadata = { title: "Books" };

export default async function AdminBooksPage() {
  const rows = await listBooks();

  return (
    <>
      <PageHeader
        title="Books"
        action={<LinkButton href="/admin/books/new">New book</LinkButton>}
      />

      <DataTable head={["Title", "Contributors", "Price", "Status", "Last saved", ""]}>
        {rows.map(({ book }) => (
          <tr key={book.slug}>
            <td className="px-4 py-3">
              <Link
                href={`/admin/books/${book.slug}`}
                className="font-medium underline-offset-4 hover:underline"
              >
                {book.title}
              </Link>
              {book.featured && (
                <Badge tone="good">
                  <span className="ml-0">featured</span>
                </Badge>
              )}
              {book.subtitle && (
                <span className="block text-xs text-muted-foreground">
                  {book.subtitle}
                </span>
              )}
            </td>
            <td className="px-4 py-3 text-muted-foreground">
              {[...(book.editors ?? []), ...(book.authors ?? [])].join(", ")}
            </td>
            <td className="px-4 py-3 tabular-nums">
              {book.pricePounds != null ? `£${book.pricePounds}` : "—"}
            </td>
            <td className="px-4 py-3">
              <Badge tone={book.status === "available" ? "good" : "neutral"}>
                {book.status}
              </Badge>
            </td>
            <SavedCell row={book} />
            <td className="px-4 py-3 text-right">
              <Link
                href={`/books/${book.slug}`}
                className="text-xs text-muted-foreground underline underline-offset-4"
              >
                view
              </Link>
            </td>
          </tr>
        ))}
        {rows.length === 0 && (
          <tr>
            <td
              colSpan={6}
              className="px-4 py-8 text-center text-sm text-muted-foreground"
            >
              No books yet.
            </td>
          </tr>
        )}
      </DataTable>
    </>
  );
}
