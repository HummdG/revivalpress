import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { stripe, isStripeConfigured, ensureStripeCustomer } from "@/lib/stripe";
import { db, schema } from "@/lib/db/client";
import { priceFor, CURRENCY, hasPurchased } from "@/lib/purchases";
import type { PurchaseItemType } from "@/lib/db/schema";
import { issuePath, articlePath } from "@/lib/urls";

export const runtime = "nodejs";

/**
 * Creates a Stripe Checkout session for a one-off purchase: a single article
 * (£20) or a whole issue (£100).
 *
 * `mode: "payment"` rather than "subscription" — these are outright purchases,
 * not recurring. Access is granted by the webhook on
 * `checkout.session.completed`, never here: this handler only knows the
 * customer *intends* to pay.
 *
 * The amount is set server-side from environment config. The client sends only
 * which item it wants, so a tampered request can't change the price.
 */

type Body = { itemType?: PurchaseItemType; itemId?: string };

export async function POST(req: Request) {
  if (!isStripeConfigured()) {
    return NextResponse.json(
      { error: "Stripe is not configured on the server" },
      { status: 503 },
    );
  }

  const session = await auth();
  if (!session?.user?.id || !session.user.email) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const userId = session.user.id;

  let body: Body = {};
  try {
    body = (await req.json()) as Body;
  } catch {
    // handled by the validation below
  }
  const { itemType, itemId } = body;
  if (
    (itemType !== "article" && itemType !== "issue") ||
    typeof itemId !== "string" ||
    itemId.length === 0
  ) {
    return NextResponse.json(
      { error: "itemType must be 'article' or 'issue', with an itemId" },
      { status: 400 },
    );
  }

  // Resolve the item so the Stripe line item carries its real title, and so a
  // request for something that does not exist is rejected before payment.
  const item = await describeItem(itemType, itemId);
  if (!item) {
    return NextResponse.json({ error: "Unknown item" }, { status: 404 });
  }

  if (await hasPurchased(userId, itemType, itemId)) {
    return NextResponse.json(
      { error: "You already own this.", alreadyOwned: true },
      { status: 409 },
    );
  }

  const amount = priceFor(itemType);
  const customerId = await ensureStripeCustomer({
    id: userId,
    email: session.user.email,
    name: session.user.name,
  });

  const origin =
    process.env.NEXT_PUBLIC_SITE_URL ??
    req.headers.get("origin") ??
    "http://localhost:3000";

  const checkout = await stripe.checkout.sessions.create({
    customer: customerId,
    mode: "payment",
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: CURRENCY,
          unit_amount: amount,
          product_data: {
            name: item.name,
            description: item.description,
          },
        },
      },
    ],
    // Back to the thing they bought, which is now unlocked.
    success_url: `${origin}${item.returnPath}?purchase=success`,
    cancel_url: `${origin}${item.returnPath}?purchase=cancelled`,
    // Read back by the webhook to decide who gets what.
    metadata: { userId, itemType, itemId },
    payment_intent_data: {
      metadata: { userId, itemType, itemId },
    },
  });

  return NextResponse.json({ url: checkout.url });
}

type ItemDescription = {
  name: string;
  description: string;
  returnPath: string;
};

async function describeItem(
  itemType: PurchaseItemType,
  itemId: string,
): Promise<ItemDescription | null> {
  if (itemType === "article") {
    const [row] = await db
      .select({
        title: schema.articles.title,
        articleSlug: schema.articles.slug,
        issueSlug: schema.issues.slug,
        journalCode: schema.journals.urlCode,
        volume: schema.issues.volume,
        issue: schema.issues.issue,
        year: schema.issues.year,
        journalTitle: schema.journals.title,
      })
      .from(schema.articles)
      .innerJoin(schema.issues, eq(schema.articles.issueId, schema.issues.id))
      .innerJoin(
        schema.journals,
        eq(schema.issues.journalSlug, schema.journals.slug),
      )
      .where(eq(schema.articles.id, itemId))
      .limit(1);
    if (!row) return null;
    return {
      // Stripe truncates long product names on the receipt; keep it readable.
      name: row.title.length > 120 ? `${row.title.slice(0, 117)}…` : row.title,
      description: `${row.journalTitle}, Vol. ${row.volume} Issue ${row.issue} (${row.year}) — article PDF`,
      returnPath: articlePath(row.journalCode, row.issueSlug, row.articleSlug),
    };
  }

  const [row] = await db
    .select({
      slug: schema.issues.slug,
      journalCode: schema.journals.urlCode,
      volume: schema.issues.volume,
      issue: schema.issues.issue,
      year: schema.issues.year,
      journalTitle: schema.journals.title,
    })
    .from(schema.issues)
    .innerJoin(
      schema.journals,
      eq(schema.issues.journalSlug, schema.journals.slug),
    )
    .where(eq(schema.issues.id, itemId))
    .limit(1);
  if (!row) return null;
  return {
    name: `${row.journalTitle} — Vol. ${row.volume} Issue ${row.issue} (${row.year})`,
    description: "Full issue PDF",
    returnPath: issuePath(row.journalCode, row.slug),
  };
}
