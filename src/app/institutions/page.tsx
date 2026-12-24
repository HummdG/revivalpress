import Link from "next/link";
import { INSTITUTIONS_CONTACT_EMAIL } from "@/lib/institutions";
import { INSTITUTION_TRIAL_MONTHS } from "@/lib/trials";

export const metadata = {
  title: "Institutional access",
  description:
    "Give your university or library access to the Revival Press journals, with a free trial for everyone at your institution.",
  alternates: { canonical: "/institutions" },
};

const POINTS = [
  {
    title: "Everyone gets in with their work email",
    body: "Staff and students sign in with their address at your institution. There are no lists to keep and no shared password.",
  },
  {
    title: `Free for ${INSTITUTION_TRIAL_MONTHS} months`,
    body: "Everyone can read every article in our journals on the site. You don't need a card, and nothing is charged when the trial ends.",
  },
  {
    title: "Then a price for your institution",
    body: "We'll email you before the trial ends. The price depends on your institution, and a subscription adds PDF downloads.",
  },
];

export default function InstitutionsPage() {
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
          className="mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground"
          style={{ fontFamily: "var(--font-serif)" }}
        >
          For universities, libraries and other organisations. Start with a free
          trial of {INSTITUTION_TRIAL_MONTHS} months.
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
            href="/sign-in?next=/account"
            className="inline-flex h-11 items-center justify-center rounded-full border border-border-strong px-6 text-sm font-semibold transition-colors hover:bg-surface-muted"
          >
            Sign in with your institution email
          </Link>
        </div>

        <ul className="mt-16 grid gap-10 md:grid-cols-3">
          {POINTS.map((p) => (
            <li key={p.title} className="border-t border-border-strong pt-6">
              <h2
                className="text-xl tracking-tight"
                style={{ fontFamily: "var(--font-display)" }}
              >
                {p.title}
              </h2>
              <p
                className="mt-3 text-base leading-relaxed text-muted-foreground"
                style={{ fontFamily: "var(--font-serif)" }}
              >
                {p.body}
              </p>
            </li>
          ))}
        </ul>

        <p
          className="mt-16 text-sm text-muted-foreground"
          style={{ fontFamily: "var(--font-sans)" }}
        >
          Questions, or already know what you need? Write to{" "}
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
