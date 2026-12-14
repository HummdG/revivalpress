import Link from "next/link";
import { cn } from "@/lib/utils";

type Journal = { slug: string; shortCode: string; title: string };

/** Reads ?journal=, as a slug or an acronym. Anything else means "all". */
export function pickJournal<T extends Journal>(
  journals: T[],
  param: string | string[] | undefined,
): T | undefined {
  return journals.find(
    (j) => j.slug === param || j.shortCode.toLowerCase() === param,
  );
}

/** `/admin/editors` + { journal: "ltims", role: undefined } */
export function filterHref(
  basePath: string,
  params: Record<string, string | undefined>,
): string {
  const query = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) query.set(k, v);
  return query.size ? `${basePath}?${query}` : basePath;
}

type Option = {
  label: string;
  title?: string;
  href: string;
  count: number;
  active: boolean;
};

/** A row of "label count" buttons above an admin list. */
export function FilterBar({
  label,
  options,
}: {
  label: string;
  options: Option[];
}) {
  return (
    <nav
      aria-label={label}
      className="inline-flex flex-wrap gap-1 rounded-lg border border-border bg-background p-1"
    >
      {options.map((o) => (
        <Link
          key={o.label}
          href={o.href}
          title={o.title}
          scroll={false}
          aria-current={o.active ? "page" : undefined}
          className={cn(
            "rounded-md px-3 py-1.5 text-sm transition-colors",
            o.active
              ? "bg-foreground text-background"
              : "text-muted-foreground hover:bg-surface-muted hover:text-foreground",
          )}
        >
          {o.label} <span className="tabular-nums opacity-70">{o.count}</span>
        </Link>
      ))}
    </nav>
  );
}

/** "All 14 | LTIMS 10 | IILGA 4" */
export function JournalFilter({
  basePath,
  journals,
  selected,
  rowSlugs,
  keep = {},
}: {
  basePath: string;
  journals: Journal[];
  selected: Journal | undefined;
  /** The journal of every row before this filter, for the counts. */
  rowSlugs: string[];
  /** Other filters to carry over. */
  keep?: Record<string, string | undefined>;
}) {
  return (
    <FilterBar
      label="Filter by journal"
      options={[
        {
          label: "All",
          title: "All journals",
          href: filterHref(basePath, keep),
          count: rowSlugs.length,
          active: !selected,
        },
        ...journals.map((j) => ({
          label: j.shortCode,
          title: j.title,
          href: filterHref(basePath, {
            journal: j.shortCode.toLowerCase(),
            ...keep,
          }),
          count: rowSlugs.filter((slug) => slug === j.slug).length,
          active: j.slug === selected?.slug,
        })),
      ]}
    />
  );
}
