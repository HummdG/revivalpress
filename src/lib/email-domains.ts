/**
 * Working out which institution an email address belongs to. A plain module,
 * so it can be tested without the server.
 */

/** Anyone can open an address at these, so they never identify an institution. */
const PERSONAL = new Set([
  "gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "live.com",
  "msn.com", "yahoo.com", "ymail.com", "rocketmail.com", "icloud.com",
  "me.com", "mac.com", "aol.com", "proton.me", "protonmail.com", "pm.me",
  "gmx.com", "gmx.net", "gmx.de", "web.de", "mail.com", "zoho.com",
  "yandex.com", "yandex.ru", "mail.ru", "fastmail.com", "tutanota.com",
  "tuta.com", "hey.com", "duck.com", "qq.com", "163.com", "126.com",
  "rediffmail.com", "btinternet.com", "sky.com", "virginmedia.com",
  "talktalk.net", "ntlworld.com", "blueyonder.co.uk", "comcast.net",
  "verizon.net", "att.net", "sbcglobal.net", "orange.fr", "wanadoo.fr",
  "free.fr", "laposte.net", "t-online.de", "libero.it", "mailinator.com",
  "guerrillamail.com", "10minutemail.com", "yopmail.com", "temp-mail.org",
]);

/** yahoo.co.uk, hotmail.fr and so on. */
const PERSONAL_BRANDS = /^(yahoo|hotmail|outlook|live|gmx|yandex)\.([a-z]{2,3}|com?\.[a-z]{2})$/;

/** ac.uk, edu.pk, com.my: shared by many organisations, owned by none. */
const SHARED_SUFFIX = /^(ac|co|com|edu|gov|gob|go|net|nhs|or|org|sch)\.[a-z]{2}$/;

const DOMAIN = /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$/;

export function emailDomain(email: string): string | null {
  const at = email.lastIndexOf("@");
  if (at < 1) return null;
  const domain = email.slice(at + 1).trim().toLowerCase();
  return DOMAIN.test(domain) ? domain : null;
}

export function isPersonalDomain(domain: string): boolean {
  return PERSONAL.has(domain) || PERSONAL_BRANDS.test(domain);
}

/** Whether a domain may stand for one institution. */
export function isInstitutionDomain(domain: string): boolean {
  return (
    DOMAIN.test(domain) && !SHARED_SUFFIX.test(domain) && !isPersonalDomain(domain)
  );
}

/**
 * The domains that would cover this address, most specific first:
 * a@student.soas.ac.uk is covered by student.soas.ac.uk or soas.ac.uk. Whole
 * labels only, so notsoas.ac.uk is never covered by soas.ac.uk.
 */
export function coveringDomains(email: string): string[] {
  const domain = emailDomain(email);
  if (!domain) return [];
  const labels = domain.split(".");
  return labels
    .map((_, i) => labels.slice(i).join("."))
    .filter(isInstitutionDomain);
}
