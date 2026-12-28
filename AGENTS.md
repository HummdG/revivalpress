<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Project rules

Things that are easy to get wrong here and expensive to notice later.

## Authorization

**Every admin Server Action and admin route handler must start with
`await requireAdmin()`** (from `src/lib/dal.ts`), before touching its input.

`src/proxy.ts` and `src/app/admin/layout.tsx` also check, but neither is the
boundary. Server Functions are POST requests to whatever route they are used
from, so a matcher change — or moving an action to a different file — silently
removes proxy coverage. The check inside the function is the thing that holds.

## Slugs are live URLs

Public addresses are `/journals/<urlCode>/<issue>/<article.slug>`, built only
by `src/lib/urls.ts`. `journal.urlCode`, `article.slug` and `editor.id` are
persisted columns: never recompute them from a current title or name.
`journal.slug` is the journal's internal identity (editor ids, cache tags,
indexer config) and is not part of any URL.

Every address that has ever been live keeps working. When an article's slug
changes, the old one goes into `article.previousSlugs` and the article page
redirects it. The pre-short-URL form, `/journals/<slug>/issues/...`, is
answered by `src/app/journals/[code]/issues/[...rest]/route.ts`.
`npm run db:verify-urls` checks that every address from the original
`src/content/` import still resolves, and must pass. Issues added later
through `/admin` are listed but are not a failure.

## Ordering is load-bearing

Every content table has a `position` column and every read orders by it. The
featured book, the numbered article table of contents, prev/next article links
and editor order within a role all came from array position originally. A
`SELECT` without `ORDER BY` looks fine in development and goes wrong in
production after the first `UPDATE`.

`article.affiliations` (each author's institution and country) is matched to
`article.authors` by position. Keep blank entries: dropping one gives every
later author the wrong institution.

## Two read paths

- Public pages read `src/lib/content.ts` — cached, tagged.
- Admin screens read `src/lib/admin/queries.ts` — uncached, so editors see
  their own writes.

After a mutation, call the matching function in `src/lib/admin/revalidate.ts`.
Use the `"hard"` mode whenever serving stale content would be *wrong* rather
than merely out of date: deletions, unpublishing, tightening `accessLevel`.

## Roles

`user` < `editor` < `admin` (`src/lib/roles.ts`). Editors and admins are
"staff": they read every article and PDF without paying, which is what replaced
the old site's separate Editor Login and its duplicated page tree.

Staff status is a **read** bypass only. Anything that writes still calls
`requireAdmin()` — `requireStaff()` must never guard a mutation.

Indexing services (Elsevier/Scopus) get the same read bypass by IP address,
per journal, from `src/lib/indexers.ts`. The client IP is trusted only on
Vercel, which overwrites `x-real-ip` / `x-forwarded-for`; anywhere else those
headers are client-controlled, so the check fails closed. Never use an
indexer match for anything but reading.

## Reading and downloading are separate permissions

`checkArticleAccess()` returns `allowed` (may read on the site) and
`canDownload` (may have the PDF). Anyone on a free trial, their own or their
institution's, and any reader added by an admin, gets the first and not the
second. Never send a PDF, or a signed
URL to one, without checking `canDownload`. The on-site reader
(`.../<article>/read`) therefore sends pictures of the pages, drawn by
`src/lib/pdf/pages.ts`, and never the file.

## Institutions

An institution's readers get in by the domain of their email address
(`src/lib/institutions.ts`). That needs `user.emailVerified`: most accounts were
imported with a password and have never proved they own their inbox. The domain
always comes from a confirmed address or an admin, never from a form.

Each has a yearly Stripe subscription with `metadata.kind = "institution"`.
Checkout takes a card, the first 3 months are free, then Stripe charges
`INSTITUTION_PRICE_PENCE`. It starts, renews and ends through the webhook
(`syncInstitution()`), which also makes sure there is never more than one. The
first institutions began on a zero-price subscription without a card
(`pricePence = 0`): they were promised no charge, so never move them to a paid
one yourself. `paidUntil` is set by an admin, for those who pay by invoice.

Institution administrators (`institution_admin`) are not a role. They manage
one institution at `/institutions/dashboard` and get nothing in `/admin`. The
page and each of its actions start with `openDashboard()` or
`requireInstitutionAdmin()`, which want an emailed link used in the last 12
hours. The instructions they are given live only in
`src/lib/institution-guide.ts`.

## Passwords

Hashes live in the `password` table, **never** on `user`: Auth.js loads that
whole row into the session object. The `session` callback in `src/lib/auth.ts`
returns named fields only, because its result is readable at
`/api/auth/session`.

Setting a password always needs proof beyond being signed in: the current
password, or an emailed link used in the last 15 minutes
(`src/lib/password-status.ts`), or the one-time password we emailed them, which
is spent on use (`temporaryUntil`; the row is deleted). Never show a one-time
password to the admin who caused it: only the inbox may have it. Every `?next=` goes through `safeNext()`.

## Payment: access is granted by the webhook, never the browser

`/api/stripe/purchase` only *starts* a Checkout session. Nothing is unlocked
until `checkout.session.completed` arrives at `/api/stripe/webhook` and passes
signature verification. Never grant access from a success URL, a client
callback, or the response of the checkout route — the browser reaching a
success page proves nothing about whether money moved.

Prices are read server-side from `ARTICLE_PRICE_PENCE` / `ISSUE_PRICE_PENCE`.
The client sends only which item it wants, never an amount.

Four independent grants exist and any one is sufficient: an active
subscription covering the journal, a paid `purchase` row, a running
`access_grant` (complimentary access), or an institution with access. Buying an issue includes its articles;
buying an article does **not** include the issue.

Readers added at `/admin/users` (`src/lib/readers.ts`) hold an `access_grant`
with `canDownload = false`: both journals on the site, no PDFs.

`access_grant` rows are created only by admin actions (`requireAdmin()`) and
by `scripts/import-hound-members.ts`, which carried members over from the old
site's membership plugin with their bcrypt password hashes. Those hashes are
upgraded to scrypt on first sign-in. The member export holds password hashes:
it lives outside the repository and is never committed.

## Uploads never go through a Server Action

Action bodies are capped at 1MB and issue PDFs are larger. Uploads are
presign → browser PUT direct to R2 → confirm. See
`src/lib/admin/actions/assets.ts`.

A complete issue can be imported at `/admin/issues/import`
(`src/lib/admin/actions/issue-import.ts`): `src/lib/pdf/` reads the PDF and
proposes the articles, a person checks them, and nothing is public until they
publish. Keep that review step: the parser follows the house Word template and
will misread a PDF that departs from it.

Issue PDFs must stay in the **private** bucket. Anything in the public bucket
is readable by anyone with the URL, no subscription required.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
