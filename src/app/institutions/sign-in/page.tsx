import Link from "next/link";
import { redirect } from "next/navigation";
import { WorkEmailForm } from "@/components/institution/work-email-form";
import { DASHBOARD, canOpenDashboard } from "@/lib/institution-admins";

export const metadata = {
  title: "Administrator sign-in",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

export default async function InstitutionSignInPage() {
  if (await canOpenDashboard()) redirect(DASHBOARD);
  return (
    <section className="flex-1">
      <div className="mx-auto w-full max-w-lg px-6 py-14 md:py-24">
        <h1
          className="heading-display text-4xl md:text-5xl"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Administrator sign-in
        </h1>
        <p
          className="mt-6 mb-10 text-left text-lg leading-relaxed text-muted-foreground"
          style={{ fontFamily: "var(--font-serif)" }}
        >
          For the person who manages an institution&apos;s access. We&apos;ll
          email you a secure link each time, so only you can open the dashboard.
        </p>
        <WorkEmailForm next={DASHBOARD} label="Email me a sign-in link" />
        <p
          className="mt-10 border-t border-border-strong pt-6 text-sm text-muted-foreground"
          style={{ fontFamily: "var(--font-sans)" }}
        >
          Here to read?{" "}
          <Link
            href="/sign-in"
            className="tap-target text-foreground underline underline-offset-2"
          >
            Use the normal sign-in
          </Link>{" "}
          with your institution email.
        </p>
      </div>
    </section>
  );
}
