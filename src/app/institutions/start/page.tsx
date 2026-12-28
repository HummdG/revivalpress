import Link from "next/link";
import { AutoRefresh } from "@/components/institution/auto-refresh";
import {
  InstitutionStartForm,
  type InstitutionValues,
} from "@/components/institution/start-form";
import { WorkEmailForm } from "@/components/institution/work-email-form";
import { signOutToHome } from "@/lib/actions/auth";
import { verifySession } from "@/lib/dal";
import { emailDomain, isInstitutionDomain } from "@/lib/email-domains";
import { DASHBOARD, getManagedInstitution } from "@/lib/institution-admins";
import { findInstitutionsForEmail, getUserEmail } from "@/lib/institutions";
import { INSTITUTION_PRICE, formatWholePrice } from "@/lib/purchases";
import {
  INSTITUTION_TRIAL_MONTHS,
  formatDay,
  institutionState,
  institutionTrialEnd,
} from "@/lib/trials";

export const metadata = {
  title: "Start an institutional trial",
  robots: { index: false },
};
export const dynamic = "force-dynamic";
// Opening the payment page makes several calls to Stripe.
export const maxDuration = 60;

const HERE = "/institutions/start";

export default async function InstitutionStartPage() {
  const session = await verifySession();
  const user = session && (await getUserEmail(session.userId));
  const domain = user?.email && emailDomain(user.email);

  if (!session || !user?.email || !domain) {
    return (
      <Shell
        title="Start your free trial."
        intro={`${INSTITUTION_TRIAL_MONTHS} months of free reading for everyone at your institution. First, confirm your work email: its domain decides who gets access.`}
      >
        <WorkEmailForm next={HERE} />
      </Shell>
    );
  }

  if (!isInstitutionDomain(domain)) {
    return (
      <Shell
        title="Use your work email."
        intro={`You're signed in as ${user.email}, which isn't an institution's address. Sign out, then start again with the address your institution gave you.`}
      >
        <form action={signOutToHome}>
          <button
            type="submit"
            className="block h-12 w-full rounded-full bg-foreground text-sm font-semibold text-background transition-opacity hover:opacity-90"
            style={{ fontFamily: "var(--font-sans)" }}
          >
            Sign out
          </button>
        </form>
      </Shell>
    );
  }

  if (!user.confirmed) {
    return (
      <Shell
        title="Confirm your email."
        intro="We'll send you a link, so we know this address is yours. It brings you back here."
      >
        <WorkEmailForm next={HERE} email={user.email} />
      </Shell>
    );
  }

  const [existing] = await findInstitutionsForEmail(user.email);
  const unfinished =
    existing?.status === "pending" &&
    !existing.stripeSubscriptionId;

  if (existing && !unfinished) {
    const state = institutionState(existing);
    if (state === "starting") {
      return (
        <Shell
          title="Starting your trial…"
          intro="This usually takes a few seconds. We'll email you as soon as it's ready, so you can also close this page."
        >
          <AutoRefresh />
        </Shell>
      );
    }
    const open = state !== "ended";
    const manages = (await getManagedInstitution())?.institution.id === existing.id;
    return (
      <Shell
        title={open ? "Your institution has access." : "Your institution's access has ended."}
        intro={
          open
            ? `Everyone with an @${existing.domain} address can read our journals. They only need to sign in with that address.`
            : manages
              ? `${existing.name} has already had its free trial. You can subscribe from your dashboard.`
              : `${existing.name} has already had its free trial. Ask its administrator to subscribe, or contact us.`
        }
      >
        <div
          className="flex flex-wrap justify-center gap-3"
          style={{ fontFamily: "var(--font-sans)" }}
        >
          {open && (
            <Link
              href="/journals"
              className="inline-flex h-11 items-center rounded-full bg-foreground px-6 text-sm font-semibold text-background transition-opacity hover:opacity-90"
            >
              Start reading
            </Link>
          )}
          <Link
            href={manages ? DASHBOARD : "/account"}
            className="inline-flex h-11 items-center rounded-full border border-border-strong px-6 text-sm font-semibold transition-colors hover:bg-surface-muted"
          >
            {manages ? "Open your dashboard" : "Go to my account"}
          </Link>
        </div>
      </Shell>
    );
  }

  // Begun by a colleague who never finished: keep their details to themselves.
  const mine = existing?.contactUserId === session.userId;
  const initial: InstitutionValues = {
    name: existing?.name ?? "",
    type: existing?.type ?? "",
    country: existing?.country ?? "",
    website: existing?.website ?? "",
    department: existing?.department ?? "",
    contactName: (mine && existing?.contactName) || "",
    contactRole: (mine && existing?.contactRole) || "",
    contactPhone: (mine && existing?.contactPhone) || "",
    estimatedReaders: existing?.estimatedReaders?.toString() ?? "",
  };
  return (
    <section className="border-b border-border">
      <div className="container-wide pt-10 pb-24 md:pt-16">
        <h1
          className="heading-display text-4xl md:text-5xl"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Set up access for your institution.
        </h1>
        <p
          className="mt-4 mb-10 text-left text-lg text-muted-foreground"
          style={{ fontFamily: "var(--font-serif)" }}
        >
          Signed in as {user.email}. You&apos;ll be the administrator, and you
          can add a second one later.
        </p>
        <InstitutionStartForm
          initial={initial}
          domain={existing?.domain ?? domain}
          price={formatWholePrice(INSTITUTION_PRICE)}
          firstPayment={formatDay(institutionTrialEnd(new Date()))}
        />
      </div>
    </section>
  );
}

function Shell({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex-1 flex items-center">
      <div className="container-prose w-full py-14 md:py-24">
        <div className="mx-auto w-full max-w-lg">
          <h1
            className="heading-display text-center text-4xl md:text-5xl"
            style={{ fontFamily: "var(--font-display)" }}
          >
            {title}
          </h1>
          <p
            className="mt-6 break-words text-center text-base text-muted-foreground"
            style={{ fontFamily: "var(--font-serif)" }}
          >
            {intro}
          </p>
          <div className="mt-10">{children}</div>
        </div>
      </div>
    </section>
  );
}
