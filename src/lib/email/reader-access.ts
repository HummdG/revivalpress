import { formatDay } from "../trials";
import { SITE_URL, type EmailContent } from "./layout";

/** To someone an admin has added as a reader. Null if they have a password. */
export function readerAccessEmail(
  email: string,
  oneTime: { password: string; until: Date } | null,
): EmailContent {
  const access =
    "You can now read every article in both Revival Press journals on our website. PDF downloads aren't included.";
  const shared = {
    subject: "Your Revival Press reading access",
    eyebrow: "Your account",
    heading: "You can now read our journals.",
    button: { label: "Sign in", href: `${SITE_URL}/sign-in` },
    footer:
      "You're getting this because Revival Press gave this address reading access. If you weren't expecting it, you can ignore it.",
  };
  if (!oneTime) {
    return {
      ...shared,
      preview: "Sign in with your usual password.",
      body: [access, "You already have an account, so sign in with your usual password."],
    };
  }
  return {
    ...shared,
    preview: "Here is how to sign in for the first time.",
    body: [
      access,
      "Sign in with the details below. We'll then ask you to choose your own password.",
    ],
    details: [
      { label: "Email", value: email },
      { label: "One-time password", value: oneTime.password },
    ],
    note: `This password works once, until ${formatDay(oneTime.until)}. After that, choose "Forgot password?" on the sign-in page to get a link instead.`,
  };
}
