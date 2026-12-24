import { z } from "zod";

/** The sign-up form's fields, shared by the form and the action that checks it. */

export const INSTITUTION_TYPES = [
  "University",
  "College or school",
  "Library",
  "Research institute",
  "Law firm or chambers",
  "Government or court",
  "Charity or NGO",
  "Other",
] as const;

const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => v || null);

export const institutionInput = z.object({
  name: z.string().trim().min(2, "Enter your institution's name.").max(200),
  type: z.enum(INSTITUTION_TYPES, { error: "Choose a type of institution." }),
  country: z.string().trim().min(2, "Enter your country.").max(100),
  // Shown as a link in /admin, so only ever a web address.
  website: optional(300).transform((v, ctx) => {
    if (!v) return null;
    const url = /^https?:\/\//i.test(v) ? v : `https://${v}`;
    if (URL.canParse(url) && new URL(url).hostname.includes(".")) return url;
    ctx.addIssue({ code: "custom", message: "Check the website address." });
    return z.NEVER;
  }),
  department: optional(200),
  contactName: z.string().trim().min(2, "Enter your name.").max(200),
  contactRole: z.string().trim().min(2, "Enter your job title.").max(200),
  contactPhone: optional(50),
  estimatedReaders: z
    .string()
    .trim()
    .regex(/^\d{0,7}$/, "Enter the number of readers in digits.")
    .transform((v) => (v ? Number(v) : null)),
});

export type InstitutionField = keyof z.input<typeof institutionInput>;
