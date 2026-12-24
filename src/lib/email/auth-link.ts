import { SITE_URL, emailHtml, emailText, type EmailContent } from "./layout";

/** The emailed link used to sign in, or to choose a password. */
const COPY = {
  signIn: {
    subject: "Your Revival Press sign-in link",
    eyebrow: "Your account",
    heading: "Sign in to Revival Press.",
    body: "Use the button below to sign in. It brings you back to where you left off.",
    button: "Sign in",
  },
  password: {
    subject: "Choose your Revival Press password",
    eyebrow: "Your account",
    heading: "Choose your password.",
    body: "Use the button below to choose a new password for your Revival Press account.",
    button: "Choose a password",
  },
};
const EXPIRY = "This link works once and expires in 24 hours.";
const IGNORE =
  "If you didn't ask for this, you can ignore it. Nothing changes unless the link is used.";

/** Password links are the ones that return to /set-password. */
function isPasswordLink(url: string): boolean {
  const callback = new URL(url).searchParams.get("callbackUrl") ?? "";
  return (
    URL.canParse(callback, SITE_URL) &&
    new URL(callback, SITE_URL).pathname === "/set-password"
  );
}

export function authLinkEmail(url: string) {
  const copy = isPasswordLink(url) ? COPY.password : COPY.signIn;
  const email: EmailContent = {
    subject: copy.subject,
    preview: EXPIRY,
    eyebrow: copy.eyebrow,
    heading: copy.heading,
    body: [copy.body],
    button: { label: copy.button, href: url },
    note: EXPIRY,
    footer: IGNORE,
  };

  // Gmail groups emails that share a subject and hides the repeated text behind
  // "...", so a second link can look like an empty message. A unique
  // X-Entity-Ref-ID keeps each one separate.
  return {
    subject: copy.subject,
    html: emailHtml(email),
    text: emailText(email),
    headers: { "X-Entity-Ref-ID": crypto.randomUUID() },
  };
}
