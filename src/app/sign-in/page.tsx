import Link from "next/link";
import { redirect } from "next/navigation";
import { SignInForm } from "@/components/auth/sign-in-form";
import { verifySession } from "@/lib/dal";
import { getPasswordStatus } from "@/lib/password-status";
import { destinationFor, safeNext, withNext } from "@/lib/safe-next";

export const metadata = {
  title: "Sign in",
};

export const dynamic = "force-dynamic";

export default async function SignInPage({
  searchParams,
}: PageProps<"/sign-in">) {
  const [session, sp] = await Promise.all([verifySession(), searchParams]);

  // Emailed links land here too, so this is the one place that decides where
  // a signed-in person goes.
  if (session) {
    const { hasPassword, usedLinkRecently } = await getPasswordStatus(
      session.userId,
    );
    if (!hasPassword && usedLinkRecently) {
      redirect(withNext("/set-password", sp.next));
    }
    redirect(destinationFor(session.role, sp.next));
  }

  const error =
    sp.error === "TooManyLinks"
      ? "Too many links requested. Wait 15 minutes, then try again."
      : sp.error === "Verification"
        ? "That link has expired or was already used. Ask for a new one below."
        : sp.error
          ? "We couldn't sign you in. Please try again."
          : undefined;

  return (
    <section className="flex-1 flex items-center">
      <div className="container-prose py-14 md:py-24">
        <div className="mx-auto max-w-md">
          <h1
            className="heading-display text-center text-4xl md:text-5xl"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Welcome back.
          </h1>

          <SignInForm next={safeNext(sp.next) ?? ""} error={error} />

          <p
            className="mt-6 text-center text-sm text-muted-foreground"
            style={{ fontFamily: "var(--font-sans)" }}
          >
            At a university or library?{" "}
            <Link
              href="/institutions"
              className="tap-target text-foreground underline underline-offset-2"
            >
              Institutional access
            </Link>
          </p>

          <p
            className="mt-8 text-center text-xs"
            style={{ fontFamily: "var(--font-sans)" }}
          >
            <Link
              href="/"
              className="tap-target text-muted-foreground hover:text-foreground underline underline-offset-2"
            >
              ← Back to home
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
