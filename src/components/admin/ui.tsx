import Link from "next/link";
import { cn } from "@/lib/utils";
import { formatSavedAt } from "@/lib/admin/saved-at";

/**
 * Small shared pieces for the admin screens. Plain Tailwind — the admin is
 * internal, so it does not need the care the public site's typography gets,
 * but it should still be quiet and legible.
 */

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && (
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      {action}
    </div>
  );
}

export function Card({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-lg border border-border bg-background p-6",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Field({
  label,
  name,
  defaultValue,
  type = "text",
  required,
  placeholder,
  hint,
  disabled,
}: {
  label: string;
  name: string;
  defaultValue?: string | number | null;
  type?: string;
  required?: boolean;
  placeholder?: string;
  hint?: string;
  disabled?: boolean;
}) {
  return (
    <label className="block">
      <span className="block text-xs uppercase tracking-[0.16em] text-muted-foreground">
        {label}
        {required && <span className="text-red-600"> *</span>}
      </span>
      <input
        name={name}
        type={type}
        defaultValue={defaultValue ?? undefined}
        required={required}
        placeholder={placeholder}
        disabled={disabled}
        className="mt-1.5 h-9 w-full rounded-md border border-border bg-background px-3 text-sm focus:border-border-strong focus:outline-none disabled:opacity-60"
      />
      {hint && <span className="mt-1 block text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}

export function TextArea({
  label,
  name,
  defaultValue,
  rows = 5,
  required,
  hint,
}: {
  label: string;
  name: string;
  defaultValue?: string | null;
  rows?: number;
  required?: boolean;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className="block text-xs uppercase tracking-[0.16em] text-muted-foreground">
        {label}
        {required && <span className="text-red-600"> *</span>}
      </span>
      <textarea
        name={name}
        rows={rows}
        required={required}
        defaultValue={defaultValue ?? undefined}
        className="mt-1.5 w-full rounded-md border border-border bg-background p-3 text-sm leading-relaxed focus:border-border-strong focus:outline-none"
      />
      {hint && <span className="mt-1 block text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}

/**
 * Multi-paragraph and list fields are stored as jsonb string arrays. Editing
 * them as one textarea split on blank lines keeps the form simple and matches
 * how the prose actually reads.
 */
export function ParagraphsField({
  label,
  name,
  defaultValue,
  rows = 10,
  hint = "Separate entries with a blank line.",
}: {
  label: string;
  name: string;
  defaultValue?: string[] | null;
  rows?: number;
  hint?: string;
}) {
  return (
    <TextArea
      label={label}
      name={name}
      rows={rows}
      hint={hint}
      defaultValue={(defaultValue ?? []).join("\n\n")}
    />
  );
}

export function Select({
  label,
  name,
  options,
  defaultValue,
  required,
  hint,
}: {
  label: string;
  name: string;
  options: { value: string; label: string }[];
  defaultValue?: string | null;
  required?: boolean;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className="block text-xs uppercase tracking-[0.16em] text-muted-foreground">
        {label}
        {required && <span className="text-red-600"> *</span>}
      </span>
      <select
        name={name}
        defaultValue={defaultValue ?? undefined}
        required={required}
        className="mt-1.5 h-9 w-full rounded-md border border-border bg-background px-3 text-sm focus:border-border-strong focus:outline-none"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {hint && <span className="mt-1 block text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}

export function Checkbox({
  label,
  name,
  defaultChecked,
  hint,
}: {
  label: string;
  name: string;
  defaultChecked?: boolean;
  hint?: string;
}) {
  return (
    <label className="flex items-start gap-2.5">
      <input
        type="checkbox"
        name={name}
        defaultChecked={defaultChecked}
        className="mt-0.5 h-4 w-4 rounded border-border"
      />
      <span>
        <span className="text-sm">{label}</span>
        {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
      </span>
    </label>
  );
}

export { SubmitButton } from "./submit-button";

/**
 * Just the two fields SubmitButton's `lastSaved` needs, so a whole row is
 * not serialised into the page for the client component.
 */
export function lastSavedOf(
  row: { updatedAt: Date | null; updatedBy: string | null } | undefined,
) {
  return row && { updatedAt: row.updatedAt, updatedBy: row.updatedBy };
}

/** A table cell saying when a row was last saved from /admin, and by whom. */
export function SavedCell({
  row,
}: {
  row: { updatedAt: Date | null; updatedBy: string | null };
}) {
  return (
    <td className="px-4 py-3 text-xs text-muted-foreground">
      {row.updatedAt ? (
        <>
          <time dateTime={row.updatedAt.toISOString()} className="whitespace-nowrap">
            {formatSavedAt(row.updatedAt)}
          </time>
          {row.updatedBy && <span className="block">{row.updatedBy}</span>}
        </>
      ) : (
        "—"
      )}
    </td>
  );
}

export function LinkButton({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="inline-flex h-9 items-center rounded-md border border-border-strong px-4 text-sm transition-colors hover:bg-surface-muted"
    >
      {children}
    </Link>
  );
}

export function DataTable({
  head,
  children,
}: {
  head: string[];
  children: React.ReactNode;
}) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-background">
      <table className="w-full min-w-[36rem] text-sm">
        <thead>
          <tr className="border-b border-border text-left">
            {head.map((h) => (
              <th
                key={h}
                className="px-4 py-3 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">{children}</tbody>
      </table>
    </div>
  );
}

export function Badge({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "good" | "warn";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-xs",
        tone === "good" && "bg-primary/10 text-primary",
        tone === "warn" && "bg-amber-100 text-amber-800",
        tone === "neutral" && "bg-surface-muted text-muted-foreground",
      )}
    >
      {children}
    </span>
  );
}

// Form parsing helpers live in src/lib/admin/form.ts so that "use server"
// modules do not have to import this JSX-heavy file.
export {
  str,
  num,
  bool,
  parseParagraphs,
  parseList,
} from "@/lib/admin/form";
