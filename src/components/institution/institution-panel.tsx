import Link from "next/link";
import {
  INSTITUTIONS_CONTACT_EMAIL,
  findInstitutionsForEmail,
  getUserEmail,
} from "@/lib/institutions";
import { formatDay, institutionState } from "@/lib/trials";
import { WorkEmailForm } from "./work-email-form";

const DAY_MS = 24 * 60 * 60 * 1000;

function daysLeft(until: Date): string {
  const days = Math.ceil((until.getTime() - Date.now()) / DAY_MS);
  return days === 1 ? "1 day left" : `${days} days left`;
}

/** On /account: what someone's institution gives them. Nothing if it has none. */
export async function InstitutionPanel({ userId }: { userId: string }) {
  const { email, confirmed } = await getUserEmail(userId);
  const matches = email ? await findInstitutionsForEmail(email) : [];
  // The one that gives them the most, if several cover the address.
  const rank = { paid: 0, trial: 1, starting: 2, ended: 3 };
  const [best] = matches
    .map((i) => ({ i, state: institutionState(i) }))
    .sort((a, b) => rank[a.state] - rank[b.state]);
  if (!email || !best) return null;
  const { i, state } = best;
  const isContact = confirmed && i.contactUserId === userId;

  // An unconfirmed account has not shown it belongs to anyone there.
  if (!confirmed) {
    if (state !== "paid" && state !== "trial") return null;
    return (
      <Panel title={`Read through ${i.name}`}>
        <p>
          Confirm your email address to use your institution&apos;s access.
          We&apos;ll send you a link.
        </p>
        <div className="mt-6 max-w-md">
          <WorkEmailForm email={email} next="/account" />
        </div>
      </Panel>
    );
  }

  return (
    <Panel title={i.name}>
      {state === "starting" && (
        <p>
          {i.stripeSubscriptionId ? (
            "The free trial is starting. This usually takes a few seconds."
          ) : isContact ? (
            <Link
              href="/institutions/start"
              className="text-foreground underline underline-offset-2"
            >
              Finish setting up the free trial
            </Link>
          ) : (
            "A free trial is being set up."
          )}
        </p>
      )}
      {state === "trial" && i.trialEndsAt && (
        <p>
          Free trial until {formatDay(i.trialEndsAt)} ({daysLeft(i.trialEndsAt)}
          ). You can read every article on the site. PDF downloads come with a
          paid subscription.
        </p>
      )}
      {state === "paid" && i.paidUntil && (
        <p>
          You can read and download through your institution until{" "}
          {formatDay(i.paidUntil)}.
        </p>
      )}
      {state === "ended" && (
        <p>
          Your institution&apos;s access has ended. The price depends on the
          institution, so contact us to agree one.
        </p>
      )}
      {isContact && (state === "trial" || state === "paid") && (
        <p className="mt-3">
          Colleagues and students get in by signing in with their @{i.domain}{" "}
          email address. You don&apos;t need to add them.
        </p>
      )}
      {(state === "ended" || (isContact && state === "trial")) && (
        <a
          href={`mailto:${INSTITUTIONS_CONTACT_EMAIL}?subject=${encodeURIComponent(
            `Revival Press subscription for ${i.name}`,
          )}`}
          className="mt-6 inline-flex h-11 items-center rounded-full border border-border-strong px-5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-muted"
          style={{ fontFamily: "var(--font-sans)" }}
        >
          Contact us for a price
        </a>
      )}
    </Panel>
  );
}

function Panel({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mt-12 rounded-2xl border border-border bg-surface p-8">
      <p className="eyebrow mb-2" style={{ fontFamily: "var(--font-sans)" }}>
        Institutional access
      </p>
      <h2
        className="text-2xl leading-tight tracking-tight"
        style={{ fontFamily: "var(--font-display)" }}
      >
        {title}
      </h2>
      <div
        className="mt-3 max-w-xl text-base text-muted-foreground"
        style={{ fontFamily: "var(--font-serif)" }}
      >
        {children}
      </div>
    </div>
  );
}
