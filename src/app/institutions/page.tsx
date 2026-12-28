import Link from "next/link";
import { InstitutionGuide } from "@/components/institution/guide";
import { institutionGuide } from "@/lib/institution-guide";
import { INSTITUTIONS_CONTACT_EMAIL } from "@/lib/institutions";
import { INSTITUTION_PRICE, formatWholePrice } from "@/lib/purchases";
import { INSTITUTION_TRIAL_MONTHS } from "@/lib/trials";

export const metadata = {
  title: "Institutional access",
  description:
    "Give your university or library access to the Revival Press journals, with a free trial for everyone at your institution.",
  alternates: { canonical: "/institutions" },
};

const POINTS = [
  `${INSTITUTION_TRIAL_MONTHS} months free, with nothing to pay today`,
  "Read every article online during the trial",
  "PDF downloads included from the first payment",
  "Cancel before the trial ends and you won't be charged",
];

export default function InstitutionsPage() {
  const price = formatWholePrice(INSTITUTION_PRICE);
  return (
    <section className="border-b border-border">
      <div className="container-wide pt-10 pb-24 md:pt-28">
        <h1
          className="heading-display max-w-3xl text-4xl md:text-5xl"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Our journals, for your whole institution.
        </h1>
        <p
          className="mt-6 max-w-2xl text-left text-lg leading-relaxed text-muted-foreground"
          style={{ fontFamily: "var(--font-serif)" }}
        >
          One subscription gives all your staff and students both Revival Press
          journals. Start with {INSTITUTION_TRIAL_MONTHS} months free.
        </p>
        <div
          className="mt-8 flex flex-wrap gap-3"
          style={{ fontFamily: "var(--font-sans)" }}
        >
          <Link
            href="/institutions/start"
            className="inline-flex h-11 items-center justify-center rounded-full bg-foreground px-6 text-sm font-semibold text-background transition-opacity hover:opacity-90"
          >
            Start a free trial
          </Link>
          <Link
            href="/institutions/sign-in"
            className="inline-flex h-11 items-center justify-center rounded-full border border-border-strong px-6 text-sm font-semibold transition-colors hover:bg-surface-muted"
          >
            Administrator sign-in
          </Link>
        </div>

        <div className="mt-16 grid items-center gap-8 rounded-2xl bg-primary p-8 text-primary-foreground md:grid-cols-2 md:p-10">
          <div>
            <h2
              className="text-4xl tracking-tight md:text-5xl"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {price} a year
            </h2>
            <p
              className="mt-2 text-left text-lg"
              style={{ fontFamily: "var(--font-serif)" }}
            >
              For both journals and everyone at your institution.
            </p>
          </div>
          <ul
            className="list-disc space-y-1.5 pl-5 text-lg"
            style={{ fontFamily: "var(--font-serif)" }}
          >
            {POINTS.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>

        <h2
          className="mt-20 text-3xl tracking-tight"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Instructions for administrators
        </h2>
        <p
          className="mt-4 mb-8 max-w-2xl text-left text-lg leading-relaxed text-muted-foreground"
          style={{ fontFamily: "var(--font-serif)" }}
        >
          The person who signs up becomes the administrator. They look after
          payment and pass access on to everyone else.
        </p>
        <InstitutionGuide steps={institutionGuide({ price })} />

        <p
          className="mt-12 text-sm text-muted-foreground"
          style={{ fontFamily: "var(--font-sans)" }}
        >
          Need to pay by invoice or purchase order? Contact us before you sign
          up:{" "}
          <a
            href={`mailto:${INSTITUTIONS_CONTACT_EMAIL}`}
            className="underline underline-offset-2 hover:text-foreground"
          >
            {INSTITUTIONS_CONTACT_EMAIL}
          </a>
          .
        </p>
      </div>
    </section>
  );
}
