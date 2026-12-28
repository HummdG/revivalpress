import { listInstitutions } from "@/lib/admin/queries";
import {
  addInstitutionAdministrator,
  addInstitutionDomain,
  endInstitutionTrial,
  removeInstitutionAdministrator,
  removeInstitutionDomain,
  sendInstitutionInstructions,
  setInstitutionPaidAccess,
} from "@/lib/admin/actions/institutions";
import {
  Badge,
  Card,
  Field,
  PageHeader,
  SubmitButton,
  lastSavedOf,
} from "@/components/admin/ui";
import {
  formatDay,
  institutionState,
  paymentSetUp,
  type InstitutionState,
} from "@/lib/trials";
import { formatWholePrice } from "@/lib/purchases";
import type { Institution } from "@/lib/db/schema";

export const metadata = { title: "Institutions" };

const STATE: Record<
  InstitutionState,
  { label: string; tone: "good" | "warn" | "neutral" }
> = {
  paid: { label: "Paid", tone: "good" },
  trial: { label: "Free trial", tone: "good" },
  overdue: { label: "Payment failed", tone: "warn" },
  starting: { label: "Not started", tone: "warn" },
  ended: { label: "Ended", tone: "neutral" },
};

const TIER_OPTIONS = [
  { value: "all", label: "Both" },
  { value: "ltims", label: "LTIMS" },
  { value: "iilga", label: "IILGA" },
];

/** What the card subscription will do next, in a few words. */
function cardPayment(i: Institution): string {
  if (!paymentSetUp(i)) return "Not set up";
  const price = `${formatWholePrice(i.pricePence)} a year`;
  const date = i.currentPeriodEnd ? formatDay(i.currentPeriodEnd) : "";
  if (i.status === "past_due") return `${price}, payment failed`;
  return i.cancelAtPeriodEnd
    ? `${price}, cancelled, ends ${date}`
    : `${price}, next on ${date}`;
}

const SMALL_BUTTON =
  "rounded-md border border-border px-2.5 py-1 text-xs transition-colors hover:bg-surface-muted";

export default async function AdminInstitutionsPage() {
  const institutions = await listInstitutions();
  return (
    <>
      <PageHeader
        title="Institutions"
        description="Universities and libraries whose people read by signing in with a work email. During a trial they can read but not download. Paying by card opens downloads by itself. To extend a trial, change its end date in Stripe."
      />
      {institutions.length === 0 && (
        <Card>
          <p className="text-sm text-muted-foreground">
            No institutions yet. They sign up at /institutions.
          </p>
        </Card>
      )}
      <div className="space-y-6">
        {institutions.map((i) => {
          const state = institutionState(i);
          return (
            <Card key={i.id}>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="flex flex-wrap items-center gap-2 text-lg font-semibold">
                    {i.name}
                    <Badge tone={STATE[state].tone}>{STATE[state].label}</Badge>
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {[i.type, i.department, i.country].filter(Boolean).join(" · ")}
                    {i.website && (
                      <>
                        {" · "}
                        <a
                          href={i.website}
                          target="_blank"
                          rel="noopener noreferrer nofollow"
                          className="underline underline-offset-2"
                        >
                          Website
                        </a>
                      </>
                    )}
                  </p>
                </div>
                {(state === "trial" || state === "starting") && (
                  <form action={endInstitutionTrial.bind(null, i.id)}>
                    <button type="submit" className={SMALL_BUTTON}>
                      End trial now
                    </button>
                  </form>
                )}
              </div>

              <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-5">
                <Detail term="Contact">
                  {i.contactName}, {i.contactRole}
                  <br />
                  <a
                    href={`mailto:${i.contactEmail}`}
                    className="break-all underline underline-offset-2"
                  >
                    {i.contactEmail}
                  </a>
                  {i.contactPhone && (
                    <>
                      <br />
                      {i.contactPhone}
                    </>
                  )}
                </Detail>
                <Detail term="Trial ends">
                  {i.trialEndsAt ? formatDay(i.trialEndsAt) : "—"}
                </Detail>
                <Detail term="Card payment">{cardPayment(i)}</Detail>
                <Detail term="Paid until (invoice)">
                  {i.paidUntil ? formatDay(i.paidUntil) : "—"}
                </Detail>
                <Detail term="Readers">
                  {i.members} signed in
                  {i.estimatedReaders && `, ${i.estimatedReaders} expected`}
                </Detail>
              </dl>

              <div className="mt-6 grid gap-6 border-t border-border pt-5 lg:grid-cols-2">
                <div>
                  <h3 className="text-sm font-medium">Email domains</h3>
                  <ul className="mt-3 space-y-2">
                    {i.domains.map((d) => (
                      <li key={d} className="flex items-center gap-3 text-sm">
                        @{d}
                        <form action={removeInstitutionDomain.bind(null, i.id, d)}>
                          <button
                            type="submit"
                            className={SMALL_BUTTON}
                            aria-label={`Remove ${d}`}
                          >
                            Remove
                          </button>
                        </form>
                      </li>
                    ))}
                  </ul>
                  <form
                    action={addInstitutionDomain.bind(null, i.id)}
                    className="mt-4 flex flex-wrap items-end gap-3"
                  >
                    <Field
                      label="Add a domain"
                      name="domain"
                      placeholder="soas.ac.uk"
                      required
                    />
                    <SubmitButton>Add</SubmitButton>
                  </form>
                </div>
                <div>
                  <h3 className="text-sm font-medium">Administrators</h3>
                  <ul className="mt-3 space-y-2">
                    {i.admins.map((email) => (
                      <li key={email} className="flex items-center gap-3 text-sm">
                        <span className="break-all">{email}</span>
                        <form
                          action={removeInstitutionAdministrator.bind(null, i.id, email)}
                        >
                          <button
                            type="submit"
                            className={SMALL_BUTTON}
                            aria-label={`Remove ${email}`}
                          >
                            Remove
                          </button>
                        </form>
                      </li>
                    ))}
                  </ul>
                  <form
                    action={addInstitutionAdministrator.bind(null, i.id)}
                    className="mt-4 flex flex-wrap items-end gap-3"
                  >
                    <Field
                      label="Add an administrator"
                      name="email"
                      type="email"
                      placeholder={`name@${i.domains[0] ?? "soas.ac.uk"}`}
                      required
                    />
                    <SubmitButton>Add</SubmitButton>
                  </form>
                  {state !== "starting" && (
                    <form
                      action={sendInstitutionInstructions.bind(null, i.id)}
                      className="mt-4"
                    >
                      <SubmitButton>Email them the instructions</SubmitButton>
                    </form>
                  )}
                </div>
                <form
                  action={setInstitutionPaidAccess.bind(null, i.id)}
                  className="space-y-4"
                >
                  <h3 className="text-sm font-medium">Paid by invoice</h3>
                  {paymentSetUp(i) && (
                    <p className="text-sm text-amber-800">
                      They pay by card, so leave the date empty unless they have
                      also paid an invoice.
                    </p>
                  )}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field
                      label="Paid until"
                      name="paidUntil"
                      type="date"
                      defaultValue={i.paidUntil?.toISOString().slice(0, 10)}
                      hint="Turns on downloads. Leave empty for none."
                    />
                    {/* Not a dropdown: React resets a form after saving, and
                        a dropdown then shows its first option, not the saved
                        one. The next save would change the journals. */}
                    <fieldset>
                      <legend className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
                        Journals
                      </legend>
                      <div className="mt-1.5 flex h-9 flex-wrap items-center gap-x-4 text-sm">
                        {TIER_OPTIONS.map((o) => (
                          <label key={o.value} className="flex items-center gap-1.5">
                            <input
                              type="radio"
                              name="tier"
                              value={o.value}
                              defaultChecked={o.value === i.tier}
                            />
                            {o.label}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  </div>
                  <SubmitButton lastSaved={lastSavedOf(i)}>Save paid access</SubmitButton>
                </form>
              </div>
            </Card>
          );
        })}
      </div>
    </>
  );
}

function Detail({
  term,
  children,
}: {
  term: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
        {term}
      </dt>
      <dd className="mt-1">{children}</dd>
    </div>
  );
}
