# Revival Press

The new revivalpress.co.uk — built with Next.js 16, Tailwind CSS v4, TypeScript, NextAuth.js v5, Stripe Checkout, Drizzle + Neon Postgres, and Cloudflare R2 for file storage.

The site replaces the Framer-hosted version. It carries two flagship journals (**LTIMS** — Legal Transformation in Muslim Societies; **IILGA** — Islamic International Law and Global Affairs), a books programme, the editorial team page, the annual Imran Ahsan Khan Nyazee Prize, and an integrated subscription paywall for journal articles and issue PDFs.

## What's in the box

- **App Router** under `src/app` — fully typed pages, dynamic `params: Promise<…>` per Next.js 16 conventions.
- **Content in Postgres**, edited through a private `/admin` dashboard. The original typed TS modules in `src/content/` are kept only as the source for the one-time seed.
- **Auth** via NextAuth.js v5 with database sessions in Postgres. People sign in with a password, or a link emailed through Resend; the emailed link is also how a password is first set or reset. Users carry a `role` of `user` or `admin`.
- **Stripe subscriptions** with three tiers (LTIMS, IILGA, both) via hosted Checkout + Customer Portal + a webhook handler that keeps the `subscription` table in sync.
- **Paywall** centralised in `src/lib/access.ts` — gated server components call `canAccessArticle()` and render `<AccessGate />`. Issue PDFs go through `canAccessIssuePdf()` and are served as short-lived signed R2 URLs.
- **File storage** on Cloudflare R2 — two buckets, public for images and private for issue PDFs. Uploads go from the browser straight to R2, never through a Server Action.
- **Refreshed design** — Fraunces (display) + Newsreader (body) + Inter (UI); a warm paper-and-ink palette in light, ink-and-vellum in dark.

## Quick start

```bash
# 1. Install dependencies
npm install

# 2. Copy env vars and fill them in
cp .env.local.example .env.local
# REQUIRED to boot: DATABASE_URL (a Neon Postgres connection string) and
# AUTH_SECRET (run `openssl rand -base64 32`). Put your own address in
# ADMIN_EMAILS to get access to /admin on first sign-in.
# Stripe, Resend and R2 can be left blank — Subscribe buttons will be
# disabled, magic-link emails won't send and uploads will be off, but every
# other page works.

# 3. Create the schema and import the content
npm run db:migrate
npm run db:seed

# 4. Run
npm run dev
```

### About the database

There is no automatic table creation any more. `npm run db:migrate` applies the
generated SQL in `drizzle/`, and `npm run db:seed` imports the journals,
issues, articles, books and editors from `src/content/` into Postgres. The seed
is idempotent and refuses to run against `NODE_ENV=production` without
`SEED_FORCE=1`, because it would overwrite anything edited in the admin.

`DATABASE_URL` must also be set for the **build**, not just at runtime —
`generateStaticParams` queries Postgres while prerendering. On Vercel, set it
for Production, Preview and Development.

After seeding, `npm run db:verify-urls` rebuilds the full public URL set from
both `src/content/` and the database and diffs them. It should report an exact
match; article slugs are live URLs and this is what proves the import did not
move any of them.

## Project structure

```
src/
  app/                            # App Router
    page.tsx                      # Home
    journals/                     # /journals, /journals/[slug], …/issues/[…], …/articles/[…]
    books/                        # /books, /books/[slug]
    editorial-team/               # /editorial-team
    author-info/                  # /author-info
    prize/                        # /prize
    account/                      # /account (auth + subscriptions)
    sign-in/                      # /sign-in (password, or emailed link)
    verify-request/               # /verify-request (check your email)
    api/
      auth/[...nextauth]/         # NextAuth handler
      stripe/checkout/            # POST → Checkout session
      stripe/portal/              # POST → Billing portal session
      stripe/webhook/             # POST ← Stripe (subscription events)
    sitemap.ts, robots.ts
  components/
    layout/                       # SiteHeader, SiteFooter, MobileNav
    journal/                      # AccessGate
    billing/                      # SubscribeButton, ManageBillingButton
  content/                        # All site copy as typed TS
    schemas.ts                    # Zod schemas (source of truth for shapes)
    journals.ts, issues.ts, articles.ts, books.ts, editorial-team.ts, prize.ts
    site.ts                       # Hero copy, mission, contact
    pages/author-info.ts          # Long-form author info copy
  lib/
    auth.ts                       # NextAuth v5 config (Drizzle adapter, Resend)
    stripe.ts                     # Stripe client + customer helper
    access.ts                     # canAccessArticle() — paywall logic
    subscriptions.ts              # DB lookups for current user's subs
    content.ts                    # Typed getters: getJournal, findIssue, etc.
    db/
      schema.ts                   # Drizzle schema (users, sessions, subscriptions, …)
      client.ts                   # Drizzle client + idempotent table setup
drizzle/                          # Generated migrations (optional — runtime setup is idempotent)
```

## Configuring Stripe

No products or prices need creating in Stripe. Checkout uses the amounts in
`SUBSCRIPTION_PRICE_PENCE` (£150 a year, per journal), `ISSUE_PRICE_PENCE`
(£100) and `ARTICLE_PRICE_PENCE` (£20), so the price shown and the price
charged are always the same number. Books use a Stripe payment link stored on
the book (`/admin/books`) and are fulfilled by hand.

Then point a Stripe webhook at `https://YOUR_HOST/api/stripe/webhook` and listen for:

- `customer.subscription.created`
- `customer.subscription.updated`
- `customer.subscription.deleted`
- `customer.subscription.paused`
- `customer.subscription.resumed`
- `checkout.session.completed` — grants one-off article/issue purchases
- `charge.refunded` — revokes them again on a full refund

### Roles

| Role | Reads paywalled content | Edits content | `/admin` |
|---|---|---|---|
| `user` | only what they subscribe to or buy | no | no |
| `editor` | **everything, free** | no | no |
| `admin` | everything, free | yes | yes |

`editor` replaces the old site's separate "Editor Login" and its parallel
`ed-journal-access-*` page tree — one set of pages now, with the role deciding
what opens. Bootstrap with `EDITOR_EMAILS` / `ADMIN_EMAILS`, or set roles at
`/admin/users`. The last admin cannot be demoted through the UI;
`npm run admin:grant -- <email> <role>` is the escape hatch.

### Two ways to pay

Subscriptions (recurring, per journal) and one-off purchases (£20 an article,
£100 an issue) run side by side; either unlocks content, and the access check
tries both. One-off prices are set in pence via `ARTICLE_PRICE_PENCE` /
`ISSUE_PRICE_PENCE` rather than as Stripe Price objects, so Checkout can name
the actual article on the receipt.

**Access is granted only by the webhook.** The browser landing on a success URL
proves nothing, so nothing is unlocked until `checkout.session.completed`
arrives and is signature-verified. Without the webhook running locally
(`stripe listen`), a test purchase will complete in Stripe and never unlock.

Set `STRIPE_WEBHOOK_SECRET` to the signing secret Stripe shows you when you create the endpoint.

In local dev, use the Stripe CLI:

```bash
stripe listen --forward-to http://localhost:3000/api/stripe/webhook
```

### Free trials

- **Readers** get 7 days free per journal, once. Checkout takes a card and
  Stripe charges it when the trial ends.
- **Institutions** sign up at `/institutions` with a card and get 3 months
  free, then pay `INSTITUTION_PRICE_PENCE` a year. Everyone with a confirmed
  address at the institution's domain can read. Whoever signs up manages it at
  `/institutions/dashboard`. For one that pays by invoice instead, record the
  date at `/admin/institutions`.

Anyone on a trial reads on the site and cannot download. The Stripe key needs
write access to Customers, Subscriptions and the customer portal as well as
Checkout, and read access to payment methods.

`/api/cron/trial-emails` sends the reminders. Vercel runs it daily (see
`vercel.json`) and needs `CRON_SECRET` set. To run it by hand:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/trial-emails
```

## Configuring Resend (magic-link auth)

1. Add and verify your domain in the Resend dashboard.
2. Set `RESEND_API_KEY` and `RESEND_FROM` (e.g. `Revival Press <noreply@revivalpress.co.uk>`).
3. Until both are set, the sign-in form will appear but no email will be sent. The site otherwise works fine without auth — the paywall just stays closed for everyone.

## Configuring Cloudflare R2 (file storage)

Two buckets, because R2 public access is a per-bucket setting and a paywalled
PDF must never be publicly reachable:

| Bucket | Public access | Holds |
|---|---|---|
| `revivalpress-public` | **On** — custom domain or the `r2.dev` URL | book covers, journal heroes, issue covers, editor photos |
| `revivalpress-private` | **Off** — no custom domain, no r2.dev | issue PDFs only |

Create an API token with read/write on both, then fill in the `R2_*` variables.
`R2_PUBLIC_BASE_URL` points at the public bucket and is what `next.config.ts`
registers with `next/image`.

Both buckets need a CORS rule, or browser uploads fail with an untraceable
network error:

```json
[{
  "AllowedOrigins": ["https://revivalpress.co.uk", "http://localhost:3000"],
  "AllowedMethods": ["PUT", "GET", "HEAD"],
  "AllowedHeaders": ["content-type"],
  "ExposeHeaders": ["etag"],
  "MaxAgeSeconds": 3600
}]
```

Verify the private bucket really is private:

```bash
curl -I https://<your-public-base>/issues/<some-key>.pdf   # must NOT be 200
```

## Editing content

Content lives in Postgres and is edited at **`/admin`**. Sign in with
an address listed in `ADMIN_EMAILS` and you land there; after the first admin exists,
`/admin/users` can promote others, as can
`npm run admin:grant -- someone@example.com`.

Two things behave deliberately and are worth knowing:

- **Article slugs do not follow the title.** They are live URLs, generated once
  on creation. Fixing a typo in a title leaves the URL alone; changing the URL
  is a separate, explicit field.
- **New issues are imported from one PDF** at `/admin/issues/import`. It finds
  the articles, you check them, and publishing creates the issue, its articles
  and a separate PDF for each.
- **Issue PDFs are the paywalled download.** Upload one on the issue screen and
  the "Download full issue" button appears on the public page. The file goes to
  the private bucket, and each download is a fresh signed URL valid for sixty
  seconds.

## Known TODOs before production

- **PDFs** — Upload each issue's PDF at `/admin/issues/<id>`. Until one is uploaded, no download button is shown.
- **Editor photos** — Upload on each editor's screen under `/admin/editors`.
- **Subscription pricing** — Pricing isn't displayed yet; the existing Framer site doesn't show it either. Once tiers are priced, surface them on `/account` and the AccessGate.
- **Issue publication dates** — The issues imported from the live site carry a year but no `publishedAt`, because the live site only shows the year. Set real dates in the admin if you have them.

## Useful commands

```bash
npm run dev            # next dev
npm run build          # next build (needs DATABASE_URL — it prerenders from the DB)
npm run start          # next start
npm run typecheck      # tsc --noEmit
npm test               # trial, reminder and email-domain rules
npm run db:generate    # regenerate SQL migrations after a schema change
npm run db:migrate     # apply migrations
npm run db:seed        # import src/content/* into Postgres (one-time)
npm run db:verify-urls # prove the DB produces the same URLs as src/content
npm run db:studio      # drizzle-kit studio
npm run admin:grant -- you@example.com   # make someone an admin
npx tsc --noEmit       # type-check
npx drizzle-kit generate  # regenerate SQL migration after schema change
```

## Built with

- [Next.js 16](https://nextjs.org) (App Router, Turbopack)
- [Tailwind CSS v4](https://tailwindcss.com)
- [NextAuth.js v5](https://authjs.dev) + Resend
- [Drizzle ORM](https://orm.drizzle.team) + better-sqlite3
- [Stripe](https://stripe.com) Checkout + Customer Portal + webhooks
- [Zod](https://zod.dev), [lucide-react](https://lucide.dev)
