/**
 * Copies the settings in .env.local to the linked Vercel project, then
 * deploys to production. Values go over stdin and are never printed.
 *
 *   npm run deploy            copy settings and deploy
 *   npm run deploy -- --dry   only list which settings would be copied
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";

const SITE_URL = process.env.DEPLOY_SITE_URL ?? "https://revivalpress.vercel.app";
const KEYS = [
  "AUTH_SECRET", "ADMIN_EMAILS", "EDITOR_EMAILS",
  "DATABASE_URL", "DATABASE_URL_UNPOOLED",
  "R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY",
  "R2_BUCKET_PUBLIC", "R2_BUCKET_PRIVATE", "R2_PUBLIC_BASE_URL",
  "RESEND_API_KEY", "RESEND_FROM",
  "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET",
  "SUBSCRIPTION_PRICE_PENCE", "ARTICLE_PRICE_PENCE", "ISSUE_PRICE_PENCE",
  "PURCHASE_CURRENCY", "INSTITUTION_PRICE_PENCE",
  "INSTITUTIONS_CONTACT_EMAIL", "CRON_SECRET",
];

const local = parseEnv(readFileSync(".env.local", "utf8"));
const settings = { NEXT_PUBLIC_SITE_URL: SITE_URL };
for (const key of KEYS) if (local[key]) settings[key] = local[key];
const blank = KEYS.filter((k) => !local[k]);

console.log("Copying:", Object.keys(settings).join(", "));
if (blank.length) console.log("Blank, skipped:", blank.join(", "));
if (process.argv.includes("--dry")) process.exit(0);

// Fixed command strings only: no setting ever reaches the shell.
function vercel(args, input) {
  const res = spawnSync(`npx --yes vercel@latest ${args}`, {
    shell: true,
    input,
    encoding: "utf8",
    stdio: input === undefined ? "inherit" : "pipe",
  });
  if (res.status !== 0) {
    console.error(`Failed: vercel ${args}\n${res.stderr ?? ""}`);
    process.exit(1);
  }
}

for (const [key, value] of Object.entries(settings)) {
  vercel(`env add ${key} production --force --yes`, value);
  console.log("  set", key);
}
vercel("deploy --prod --yes");
