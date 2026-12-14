import { listPurchases, getSalesTotals } from "@/lib/admin/queries";
import { formatPrice } from "@/lib/purchases";
import {
  PageHeader,
  Card,
  DataTable,
  Badge,
} from "@/components/admin/ui";

export const metadata = { title: "Sales" };

export default async function AdminSalesPage() {
  const [rows, totals] = await Promise.all([listPurchases(), getSalesTotals()]);

  return (
    <>
      <PageHeader
        title="Sales"
        description="One-off article and issue purchases. Subscriptions are managed in Stripe."
      />

      <div className="mb-8 grid gap-4 sm:grid-cols-4">
        <Card>
          <span className="block text-3xl tabular-nums">
            {formatPrice(totals.grossPence)}
          </span>
          <span className="mt-1 block text-sm text-muted-foreground">
            Gross, all time
          </span>
        </Card>
        <Card>
          <span className="block text-3xl tabular-nums">{totals.articles}</span>
          <span className="mt-1 block text-sm text-muted-foreground">
            Articles sold
          </span>
        </Card>
        <Card>
          <span className="block text-3xl tabular-nums">{totals.issues}</span>
          <span className="mt-1 block text-sm text-muted-foreground">
            Issues sold
          </span>
        </Card>
        <Card>
          <span className="block text-3xl tabular-nums">{totals.refunded}</span>
          <span className="mt-1 block text-sm text-muted-foreground">
            Refunded
          </span>
        </Card>
      </div>

      <DataTable head={["When", "Buyer", "Type", "Item", "Amount", "Status"]}>
        {rows.map(({ purchase, email }) => (
          <tr key={purchase.id}>
            <td className="px-4 py-3 text-muted-foreground">
              {purchase.createdAt.toLocaleDateString("en-GB")}
            </td>
            <td className="px-4 py-3">{email ?? "—"}</td>
            <td className="px-4 py-3">
              <Badge>{purchase.itemType}</Badge>
            </td>
            <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
              {purchase.itemId}
            </td>
            <td className="px-4 py-3 tabular-nums">
              {formatPrice(purchase.amountPence, purchase.currency)}
            </td>
            <td className="px-4 py-3">
              <Badge
                tone={
                  purchase.status === "paid"
                    ? "good"
                    : purchase.status === "refunded"
                      ? "warn"
                      : "neutral"
                }
              >
                {purchase.status}
              </Badge>
            </td>
          </tr>
        ))}
        {rows.length === 0 && (
          <tr>
            <td
              colSpan={6}
              className="px-4 py-8 text-center text-sm text-muted-foreground"
            >
              No purchases yet. Refunds are issued from the Stripe dashboard —
              the webhook revokes access here automatically.
            </td>
          </tr>
        )}
      </DataTable>
    </>
  );
}
