/**
 * The look shared by every email we send. Tables and inline styles because
 * that is all Outlook reliably supports; Georgia stands in for Fraunces, which
 * email clients won't load. Colours match globals.css.
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://revivalpress.co.uk"
).replace(/\/$/, "");

const SERIF = "Georgia,'Times New Roman',serif";
const SANS = "-apple-system,'Segoe UI',Helvetica,Arial,sans-serif";
const COMPANY =
  "Revival Press Limited. Registered in England and Wales, company number 15280723.";

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export type EmailContent = {
  subject: string;
  /** Shown after the subject in an inbox list. */
  preview: string;
  eyebrow: string;
  heading: string;
  /** Plain text, one entry per paragraph. */
  body: string[];
  /** Things to copy exactly, such as a one-time password. */
  details?: { label: string; value: string }[];
  /** A numbered list between the paragraphs and the button. */
  steps?: { title: string; body: string }[];
  /** Our sending address takes no replies, so say where they should go. */
  replyTo?: string;
  button: { label: string; href: string };
  /** Small print under the button. */
  note?: string;
  /** Why they are getting this. */
  footer: string;
};

/** Every value is escaped here, so callers pass plain text. */
export function emailHtml(email: EmailContent): string {
  const href = escapeHtml(email.button.href);
  const paragraphs = email.body
    .map(
      (text, i) =>
        `<p style="margin:0 0 ${i === email.body.length - 1 ? 28 : 16}px;font-family:${SERIF};font-size:17px;line-height:1.6;color:#4a4338;">${escapeHtml(text)}</p>`,
    )
    .join("\n");
  const steps = email.steps
    ? `<ol style="margin:0 0 28px;padding-left:24px;font-family:${SERIF};font-size:17px;line-height:1.6;color:#4a4338;">${email.steps
        .map(
          (s) =>
            `<li style="margin:0 0 12px;"><strong style="color:#1a1814;">${escapeHtml(s.title)}.</strong> ${escapeHtml(s.body)}</li>`,
        )
        .join("")}</ol>\n`
    : "";
  const details = email.details
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 28px;background:#faf7f2;border:1px solid #e5dfd3;">${email.details
        .map(
          (d) =>
            `<tr><td style="padding:12px 18px;"><span style="display:block;font-family:${SANS};font-size:12px;color:#6b6357;">${escapeHtml(d.label)}</span><span style="font-family:Consolas,Menlo,monospace;font-size:18px;color:#1a1814;word-break:break-all;">${escapeHtml(d.value)}</span></td></tr>`,
        )
        .join("")}</table>\n`
    : "";
  const note = email.note
    ? `<p style="margin:28px 0 0;font-family:${SANS};font-size:13px;line-height:1.6;color:#6b6357;">${escapeHtml(email.note)}</p>\n`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escapeHtml(email.subject)}</title>
</head>
<body style="margin:0;padding:0;background:#faf7f2;">
<div style="display:none;max-height:0;overflow:hidden;">${escapeHtml(email.preview)}</div>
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
<p style="margin:0 0 14px;font-family:${SANS};font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#6b6357;">${escapeHtml(email.eyebrow)}</p>
<h1 style="margin:0 0 18px;font-family:${SERIF};font-size:30px;line-height:1.2;font-weight:normal;color:#1a1814;">${escapeHtml(email.heading)}</h1>
${paragraphs}
${details}${steps}<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td bgcolor="#1a1814" style="background:#1a1814;border-radius:24px;">
<a href="${href}" style="display:inline-block;padding:14px 30px;font-family:${SANS};font-size:15px;font-weight:600;color:#faf7f2;text-decoration:none;">${escapeHtml(email.button.label)}</a>
</td></tr></table>
${note}<p style="margin:20px 0 0;padding-top:20px;border-top:1px solid #e5dfd3;font-family:${SANS};font-size:12px;line-height:1.6;color:#6b6357;">Button not working? Copy this address into your browser:<br>
<a href="${href}" style="color:#0f4c3a;word-break:break-all;">${href}</a></p>
</td></tr>
<tr><td style="padding:24px 4px 0;font-family:${SANS};font-size:12px;line-height:1.6;color:#6b6357;">
<p style="margin:0 0 10px;">${escapeHtml(email.footer)}</p>
<p style="margin:0;">${COMPANY}</p>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

export function emailText(email: EmailContent): string {
  return [
    email.heading,
    ...email.body.map((p) => p.replace("the button below", "this link")),
    ...(email.details ?? []).map((d) => `${d.label}: ${d.value}`),
    ...(email.steps ?? []).map((s, i) => `${i + 1}. ${s.title}. ${s.body}`),
    email.button.href,
    ...(email.note ? [email.note] : []),
    email.footer,
    COMPANY,
  ].join("\n\n");
}
