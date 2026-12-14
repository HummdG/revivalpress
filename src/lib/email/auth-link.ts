/**
 * The emailed link used to sign in, or to choose a password. Tables and inline
 * styles because that is all Outlook reliably supports; Georgia stands in for
 * Fraunces, which email clients won't load. Colours match globals.css.
 */
const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://revivalpress.co.uk"
).replace(/\/$/, "");

const SERIF = "Georgia,'Times New Roman',serif";
const SANS = "-apple-system,'Segoe UI',Helvetica,Arial,sans-serif";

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
const COMPANY =
  "Revival Press Limited. Registered in England and Wales, company number 15280723.";

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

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
  const href = escapeHtml(url);

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>${copy.subject}</title>
</head>
<body style="margin:0;padding:0;background:#faf7f2;">
<div style="display:none;max-height:0;overflow:hidden;">${EXPIRY}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#faf7f2" style="background:#faf7f2;">
<tr><td align="center" style="padding:40px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;">
<tr><td style="padding:0 0 24px;">
<a href="${SITE_URL}" style="text-decoration:none;color:#1a1814;">
<img src="${SITE_URL}/images/logo-mark.png" width="32" height="32" alt="" style="display:inline-block;vertical-align:middle;border:0;">
<span style="display:inline-block;vertical-align:middle;padding-left:10px;font-family:${SERIF};font-size:19px;color:#1a1814;">Revival Press</span>
</a>
</td></tr>
<tr><td bgcolor="#ffffff" style="background:#ffffff;border:1px solid #e5dfd3;border-top:3px solid #b08a3e;padding:40px 36px;">
<p style="margin:0 0 14px;font-family:${SANS};font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#6b6357;">${copy.eyebrow}</p>
<h1 style="margin:0 0 18px;font-family:${SERIF};font-size:30px;line-height:1.2;font-weight:normal;color:#1a1814;">${copy.heading}</h1>
<p style="margin:0 0 28px;font-family:${SERIF};font-size:17px;line-height:1.6;color:#4a4338;">${copy.body}</p>
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td bgcolor="#1a1814" style="background:#1a1814;border-radius:24px;">
<a href="${href}" style="display:inline-block;padding:14px 30px;font-family:${SANS};font-size:15px;font-weight:600;color:#faf7f2;text-decoration:none;">${copy.button}</a>
</td></tr></table>
<p style="margin:28px 0 0;font-family:${SANS};font-size:13px;line-height:1.6;color:#6b6357;">${EXPIRY}</p>
<p style="margin:20px 0 0;padding-top:20px;border-top:1px solid #e5dfd3;font-family:${SANS};font-size:12px;line-height:1.6;color:#6b6357;">Button not working? Copy this address into your browser:<br>
<a href="${href}" style="color:#0f4c3a;word-break:break-all;">${href}</a></p>
</td></tr>
<tr><td style="padding:24px 4px 0;font-family:${SANS};font-size:12px;line-height:1.6;color:#6b6357;">
<p style="margin:0 0 10px;">${IGNORE}</p>
<p style="margin:0;">${COMPANY}</p>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;

  const text = [
    copy.heading,
    copy.body.replace("the button below", "this link"),
    url,
    EXPIRY,
    IGNORE,
    COMPANY,
  ].join("\n\n");

  // Gmail groups emails that share a subject and hides the repeated text behind
  // "...", so a second link can look like an empty message. The time makes each
  // subject distinct (and shows which link is newest); the header covers two
  // requests in the same minute.
  const time = new Date().toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/London",
  });

  return {
    subject: `${copy.subject} (${time})`,
    html,
    text,
    headers: { "X-Entity-Ref-ID": crypto.randomUUID() },
  };
}
