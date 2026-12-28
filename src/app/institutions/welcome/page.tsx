import Link from "next/link";
import { AutoRefresh } from "@/components/institution/auto-refresh";
import { CopyMessage } from "@/components/institution/dashboard-forms";
import { InstitutionGuide } from "@/components/institution/guide";
import { DASHBOARD, requireManagedInstitution } from "@/lib/institution-admins";
import { institutionGuide, readerMessage } from "@/lib/institution-guide";
import { INSTITUTION_PRICE, formatWholePrice } from "@/lib/purchases";
import { institutionState } from "@/lib/trials";

export const metadata = {
  title: "Your institution's access",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

/** Where Stripe sends an administrator after sign-up. Grants nothing itself. */
export default async function InstitutionWelcomePage() {
  const { institution: i, domains } = await requireManagedInstitution(
    "/institutions/welcome",
  );
  const starting = institutionState(i) === "starting";
  return (
    <section className="border-b border-border">
      <div className="container-wide pt-10 pb-24 md:pt-20">
        <h1
          className="heading-display text-4xl md:text-5xl"
          style={{ fontFamily: "var(--font-display)" }}
        >
          {starting ? "Setting up your access…" : "Your institution has access."}
        </h1>
        <p
          role="status"
          className="mt-6 max-w-2xl text-left text-lg leading-relaxed text-muted-foreground"
          style={{ fontFamily: "var(--font-serif)" }}
        >
          {starting
            ? "This usually takes a few seconds. We'll email you as soon as it's ready, so you can also close this page."
            : `Everyone at ${i.name} can now read both journals. Here's what to do next. We've emailed you these instructions too.`}
        </p>
        {starting ? (
          <AutoRefresh />
        ) : (
          <>
            <div
              className="mt-8 mb-14 flex flex-wrap items-start gap-3"
              style={{ fontFamily: "var(--font-sans)" }}
            >
              <Link
                href={DASHBOARD}
                className="inline-flex h-11 items-center rounded-full bg-foreground px-6 text-sm font-semibold text-background transition-opacity hover:opacity-90"
              >
                Open your dashboard
              </Link>
              <CopyMessage
                text={readerMessage(i.name, domains)}
                label="Copy message for your colleagues"
                secondary
              />
            </div>
            <InstitutionGuide
              steps={institutionGuide({
                price: formatWholePrice(INSTITUTION_PRICE),
                institution: i,
                domains,
              })}
            />
          </>
        )}
      </div>
    </section>
  );
}
