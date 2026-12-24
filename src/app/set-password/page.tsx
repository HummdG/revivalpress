import Link from "next/link";
import { redirect } from "next/navigation";
import {
  EmailLinkForm,
  SetPasswordForm,
} from "@/components/auth/set-password-form";
import { verifySession } from "@/lib/dal";
import { getPasswordStatus } from "@/lib/password-status";
import { destinationFor, safeNext } from "@/lib/safe-next";

export const metadata = { title: "Choose a password" };

export const dynamic = "force-dynamic";

export default async function SetPasswordPage({
  searchParams,
}: PageProps<"/set-password">) {
  const session = await verifySession();
  // Also where an expired or already-used emailed link ends up.
  if (!session) redirect("/sign-in");

  const sp = await searchParams;
  const next = safeNext(sp.next) ?? "";
  const { email, hasPassword, usedLinkRecently } = await getPasswordStatus(
    session.userId,
  );
  const canSet = usedLinkRecently || hasPassword;

  return (
    <section className="flex-1 flex items-center">
      <div className="container-prose py-14 md:py-24">
        <div className="mx-auto max-w-md">
          <p
            className="eyebrow text-center mb-4"
            style={{ fontFamily: "var(--font-sans)" }}
          >
            {email}
          </p>
          <h1
            className="heading-display text-center text-4xl md:text-5xl"
            style={{ fontFamily: "var(--font-display)" }}
          >
            {hasPassword ? "Change your password." : "Choose a password."}
          </h1>
          <p
            className="mt-6 text-center text-base text-muted-foreground"
            style={{ fontFamily: "var(--font-serif)" }}
          >
            {!canSet
              ? "To keep your account safe, we'll email you a link to confirm it's you."
              : hasPassword
                ? "This signs you out on your other devices."
                : "Next time you can sign in with your email and password."}
          </p>

          {canSet && (
            <SetPasswordForm
              email={email ?? ""}
              next={next}
              needsCurrent={!usedLinkRecently}
            />
          )}
          {!usedLinkRecently && (
            <EmailLinkForm
              email={email ?? ""}
              next={next}
              label={
                hasPassword
                  ? "Forgotten it? Email me a link instead"
                  : "Email me a link"
              }
            />
          )}

          <p
            className="mt-8 text-center text-sm"
            style={{ fontFamily: "var(--font-sans)" }}
          >
            <Link
              href={destinationFor(session.role, next)}
              className="tap-target text-muted-foreground hover:text-foreground underline underline-offset-2"
            >
              {hasPassword ? "Cancel" : "Skip for now"}
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
