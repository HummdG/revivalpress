import Link from "next/link";
import { AutoRefresh } from "@/components/institution/auto-refresh";
import {
  AddAdministratorForm,
  BillingButtons,
  CopyMessage,
  SetUpPaymentButton,
} from "@/components/institution/dashboard-forms";
import { InstitutionGuide } from "@/components/institution/guide";
import { removeAdministrator } from "@/lib/actions/institutions";
import { listInstitutionAdmins, openDashboard } from "@/lib/institution-admins";
import { institutionGuide, readerMessage } from "@/lib/institution-guide";
import { institutionCard } from "@/lib/institution-trial";
import { INSTITUTIONS_CONTACT_EMAIL, countReaders } from "@/lib/institutions";
import { INSTITUTION_PRICE, formatWholePrice } from "@/lib/purchases";
import type { Institution } from "@/lib/db/schema";
import {
  OVERDUE_GRACE_DAYS,
  firstPaymentDate,
  formatDay,
  institutionState,
  paymentSetUp,
} from "@/lib/trials";

export const metadata = {
  title: "Your institution",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

const SANS = { fontFamily: "var(--font-sans)" };
const SERIF = { fontFamily: "var(--font-serif)" };
const DISPLAY = { fontFamily: "var(--font-display)" };

export default async function InstitutionDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ payment?: string }>;
}) {
  const managed = await openDashboard();
  if (!managed) return <NotAnAdministrator />;
  const { institution: i, domains, email } = managed;
  const hasCard = paymentSetUp(i);
  const [{ payment }, admins, readers, card] = await Promise.all([
    searchParams,
    listInstitutionAdmins(i.id),
    countReaders(domains),
    hasCard ? institutionCard(i) : null,
  ]);
  const state = institutionState(i);
  const reading = state === "trial" || state === "paid" || state === "overdue";
  const price = formatWholePrice(INSTITUTION_PRICE);
  const next = i.currentPeriodEnd ? formatDay(i.currentPeriodEnd) : "—";
  // Paid by invoice: an admin set the date, and there is no card.
  const byInvoice = state === "paid" && !hasCard;
  const confirming = payment === "done" && !hasCard && !byInvoice;
  const message = readerMessage(i.name, domains);

  return (
    <section className="border-b border-border">
      <div className="container-wide space-y-6 pt-10 pb-24 md:pt-16">
        <div className="mb-8">
          <h1
            className="heading-display break-words text-4xl md:text-5xl"
            style={DISPLAY}
          >
            {i.name}
          </h1>
          <p className="mt-3 text-sm text-muted-foreground" style={SANS}>
            Signed in as <span className="break-all">{email}</span>, administrator.
            Only your institution&apos;s administrators and Revival Press can see
            these details.
          </p>
        </div>

        {confirming ? (
          <Banner title="Confirming your payment details…">
            This usually takes a few seconds. You won&apos;t need to enter your
            card again.
            <AutoRefresh />
          </Banner>
        ) : (
          <Status i={i} price={price} hasCard={hasCard} />
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Payment">
            {hasCard ? (
              <>
                <Lines
                  rows={[
                    ["Plan", `Both journals, ${formatWholePrice(i.pricePence)} a year`],
                    i.cancelAtPeriodEnd
                      ? ["Access ends", next]
                      : state === "overdue"
                        ? ["Payment", "Didn't go through"]
                        : ["Next payment", next],
                    ...(card ? [["Card", card] as Line] : []),
                  ]}
                />
                <BillingButtons
                  buttons={[
                    { to: "card", label: "Change card" },
                    { to: "receipts", label: "Receipts" },
                    {
                      to: "cancel",
                      label: i.cancelAtPeriodEnd
                        ? "Restart subscription"
                        : "Cancel subscription",
                    },
                  ]}
                />
              </>
            ) : byInvoice ? (
              <>
                <Lines
                  rows={[
                    ["Plan", "Paid by invoice"],
                    ["Paid until", i.paidUntil ? formatDay(i.paidUntil) : "—"],
                  ]}
                />
                <p className="text-sm text-muted-foreground" style={SANS}>
                  To renew, write to{" "}
                  <a
                    className="break-all underline underline-offset-2"
                    href={`mailto:${INSTITUTIONS_CONTACT_EMAIL}`}
                  >
                    {INSTITUTIONS_CONTACT_EMAIL}
                  </a>
                  .
                </p>
              </>
            ) : (
              <>
                <Lines
                  rows={[
                    ["Plan", state === "trial" ? "Free trial" : "None"],
                    ["Yearly price", price],
                    ["Card", "Not added"],
                    ["Next payment", "None"],
                  ]}
                />
                <p className="text-sm text-muted-foreground" style={SANS}>
                  {state === "trial"
                    ? "If you don't set up payment, access ends with the trial and nothing is charged. "
                    : ""}
                  Need an invoice instead? Write to{" "}
                  <a
                    className="break-all underline underline-offset-2"
                    href={`mailto:${INSTITUTIONS_CONTACT_EMAIL}`}
                  >
                    {INSTITUTIONS_CONTACT_EMAIL}
                  </a>
                  .
                </p>
              </>
            )}
          </Panel>

          <Panel title="Who has access">
            <Lines
              rows={[
                ["Email addresses", domains.map((d) => `@${d}`).join(", ")],
                ["People signed in so far", String(readers)],
                ["Reading online", reading ? "Open" : "Closed"],
                [
                  "PDF downloads",
                  state === "paid"
                    ? "Open"
                    : state === "overdue"
                      ? "Paused"
                      : "After the first payment",
                ],
              ]}
            />
            <a
              href={`mailto:${INSTITUTIONS_CONTACT_EMAIL}?subject=${encodeURIComponent(`Add an email domain for ${i.name}`)}`}
              className="inline-flex min-h-11 items-center rounded-full border border-border-strong px-6 text-sm font-semibold transition hover:bg-surface-muted"
              style={SANS}
            >
              Ask us to add another domain
            </a>
          </Panel>
        </div>

        {reading && (
          <Panel title="Tell your staff and students">
            <p
              className="rounded-lg bg-surface-muted px-6 py-5 text-left text-base leading-relaxed text-muted-foreground"
              style={SERIF}
            >
              {message}
            </p>
            <CopyMessage text={message} />
          </Panel>
        )}

        <Panel title="Administrators">
          <ul className="divide-y divide-border border-y border-border text-sm" style={SANS}>
            {admins.map((a) => (
              <li
                key={a.email}
                className="flex min-h-12 items-center justify-between gap-4 py-2"
              >
                <span className="min-w-0 break-all">{a.email}</span>
                {a.email === email ? (
                  <span className="text-muted-foreground">You</span>
                ) : (
                  <form action={removeAdministrator.bind(null, a.email)}>
                    <button
                      type="submit"
                      className="min-h-9 underline underline-offset-2 hover:text-muted-foreground"
                      aria-label={`Remove ${a.email}`}
                    >
                      Remove
                    </button>
                  </form>
                )}
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted-foreground" style={SANS}>
            Administrators can manage payment, see this page, and add or remove
            other administrators.
          </p>
          <AddAdministratorForm domain={domains[0]} />
        </Panel>

        <div className="pt-10">
          <h2 className="mb-6 text-3xl tracking-tight" style={DISPLAY}>
            Instructions
          </h2>
          <InstitutionGuide steps={institutionGuide({ price, institution: i, domains })} />
        </div>
      </div>
    </section>
  );
}

function Status({
  i,
  price,
  hasCard,
}: {
  i: Institution;
  price: string;
  hasCard: boolean;
}) {
  const state = institutionState(i);
  const trialEnd = i.trialEndsAt ? formatDay(i.trialEndsAt) : "";
  const periodEnd = i.currentPeriodEnd ? formatDay(i.currentPeriodEnd) : "";

  if (state === "paid") {
    const until = hasCard ? periodEnd : i.paidUntil ? formatDay(i.paidUntil) : "";
    return (
      <Banner
        good
        title={hasCard && !i.cancelAtPeriodEnd ? "Your subscription is active" : `Access until ${until}`}
      >
        {hasCard && !i.cancelAtPeriodEnd
          ? `Everyone can read and download. It renews on ${until}.`
          : "Everyone can read and download until then."}
      </Banner>
    );
  }
  if (state === "overdue") {
    const until = i.currentPeriodStart
      ? formatDay(
          new Date(i.currentPeriodStart.getTime() + OVERDUE_GRACE_DAYS * 86_400_000),
        )
      : "";
    return (
      <Banner title="Your payment didn't go through">
        Change your card below and we&apos;ll try again. Everyone can still read
        until {until}, but PDF downloads are paused.
      </Banner>
    );
  }
  if (state === "trial" && hasCard) {
    return i.cancelAtPeriodEnd ? (
      <Banner title={`Your trial ends on ${trialEnd}`}>
        You&apos;ve cancelled, so nothing will be charged. Restart below if you
        change your mind.
      </Banner>
    ) : (
      <Banner good title={`Free trial until ${trialEnd}`}>
        Payment is set up. Access carries on without a break, and PDF downloads
        open with the first payment.
      </Banner>
    );
  }
  if (state === "trial") {
    const first = firstPaymentDate(i);
    return (
      <Banner
        title={`Your trial ends on ${trialEnd}`}
        action={<SetUpPaymentButton label="Set up payment" />}
      >
        Set up payment to keep access and add PDF downloads. It&apos;s {price} a
        year for both journals, renewed yearly until you cancel.
        {first && ` You won't be charged before ${formatDay(first)}.`}
      </Banner>
    );
  }
  if (hasCard) {
    return (
      <Banner title="Your access has stopped">
        We couldn&apos;t take your yearly payment. Change your card below to
        bring access back.
      </Banner>
    );
  }
  if (state === "starting") {
    return (
      <Banner
        title="Your sign-up isn't finished"
        action={
          <Link
            href="/institutions/start"
            className="inline-flex min-h-11 items-center rounded-full bg-foreground px-6 text-sm font-semibold text-background transition hover:opacity-90"
            style={SANS}
          >
            Finish signing up
          </Link>
        }
      >
        Add payment details to start your free trial.
      </Banner>
    );
  }
  return (
    <Banner
      title="Your access has ended"
      action={<SetUpPaymentButton label={`Subscribe for ${price}`} />}
    >
      Subscribe to bring back reading for everyone and add PDF downloads.{" "}
      {price} is charged today, then yearly until you cancel.
    </Banner>
  );
}

function Banner({
  title,
  good = false,
  action,
  children,
}: {
  title: string;
  good?: boolean;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-6 rounded-2xl p-8 ${
        good
          ? "bg-primary text-primary-foreground"
          : "border border-accent/40 bg-accent/15"
      }`}
    >
      <div className="max-w-2xl">
        <h2 className="text-2xl leading-tight tracking-tight md:text-3xl" style={DISPLAY}>
          {title}
        </h2>
        <div className="mt-2 text-lg leading-relaxed" style={SERIF}>
          {children}
        </div>
      </div>
      {action}
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="min-w-0 space-y-5 rounded-2xl border border-border bg-surface p-6 sm:p-8">
      <h2 className="text-2xl tracking-tight" style={DISPLAY}>
        {title}
      </h2>
      {children}
    </section>
  );
}

type Line = [term: string, detail: string];

function Lines({ rows }: { rows: Line[] }) {
  return (
    <dl className="divide-y divide-border border-y border-border text-sm" style={SANS}>
      {rows.map(([term, detail]) => (
        <div key={term} className="flex justify-between gap-4 py-3">
          <dt className="text-muted-foreground">{term}</dt>
          <dd className="min-w-0 break-words text-right">{detail}</dd>
        </div>
      ))}
    </dl>
  );
}

function NotAnAdministrator() {
  return (
    <section className="flex-1">
      <div className="mx-auto w-full max-w-lg px-6 py-14 md:py-24">
        <h1 className="heading-display text-4xl md:text-5xl" style={DISPLAY}>
          This account doesn&apos;t manage an institution.
        </h1>
        <p
          className="mt-6 text-left text-lg leading-relaxed text-muted-foreground"
          style={SERIF}
        >
          If your institution already has access, ask its administrator to add
          you. If not, you can sign it up.
        </p>
        <div className="mt-8 flex flex-wrap gap-3" style={SANS}>
          <Link
            href="/institutions"
            className="inline-flex h-11 items-center rounded-full bg-foreground px-6 text-sm font-semibold text-background transition hover:opacity-90"
          >
            Institutional access
          </Link>
          <Link
            href="/account"
            className="inline-flex h-11 items-center rounded-full border border-border-strong px-6 text-sm font-semibold transition hover:bg-surface-muted"
          >
            Go to my account
          </Link>
        </div>
      </div>
    </section>
  );
}
