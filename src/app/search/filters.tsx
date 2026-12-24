import Link from "next/link";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { searchHref, type SearchState } from "@/lib/search/params";
import { hasFilters, type FacetCounts } from "@/lib/search/query";
import {
  KIND_LABEL_PLURAL,
  SEARCH_KINDS,
  type SearchJournal,
  type SearchKind,
} from "@/lib/search/types";

/**
 * The filters beside the results. Every option is a link to the filtered
 * address (the year range is a small GET form), so they work without
 * JavaScript and every view can be shared. Counts say how many results
 * choosing that option would give.
 */
export function SearchFilters({
  state,
  facets,
  journals,
}: {
  state: SearchState;
  facets: FacetCounts;
  journals: SearchJournal[];
}) {
  const toggleKind = (k: SearchKind) =>
    searchHref(state, {
      kinds: state.kinds.includes(k)
        ? state.kinds.filter((x) => x !== k)
        : [...state.kinds, k],
    });

  const years = [
    ...new Set([
      ...facets.years,
      ...(state.from !== undefined ? [state.from] : []),
      ...(state.to !== undefined ? [state.to] : []),
    ]),
  ].sort((a, b) => b - a);

  return (
    <div className="space-y-9" style={{ fontFamily: "var(--font-sans)" }}>
      <Group title="Type">
        {SEARCH_KINDS.map((k) => (
          <Option
            key={k}
            href={toggleKind(k)}
            selected={state.kinds.includes(k)}
            count={facets.kinds[k] ?? 0}
            multi
          >
            {KIND_LABEL_PLURAL[k]}
          </Option>
        ))}
      </Group>

      {journals.length > 1 && (
        <Group title="Journal">
          <Option href={searchHref(state, { journal: undefined })} selected={!state.journal}>
            All journals
          </Option>
          {journals.map((j) => (
            <Option
              key={j.code}
              href={searchHref(state, { journal: j.code })}
              selected={state.journal === j.code}
              count={facets.journals[j.code] ?? 0}
              // A journal's results mix its articles, issues and the journal
              // itself, so a number here could never add up to the Type
              // counts above. Shown greyed out when nothing matches, unnumbered.
              showCount={false}
              title={j.title}
            >
              {j.title}
            </Option>
          ))}
        </Group>
      )}

      <Group title="Year">
        <form action="/search" method="get" className="flex flex-wrap items-end gap-2">
          <Hidden state={state} omit={["from", "to"]} />
          <YearSelect name="from" label="From" years={years} value={state.from} />
          <YearSelect name="to" label="To" years={years} value={state.to} />
          <button
            type="submit"
            className="h-9 rounded-full border border-border-strong px-4 text-sm font-semibold transition-colors hover:bg-surface-muted"
          >
            Apply
          </button>
        </form>
        {(state.from !== undefined || state.to !== undefined) && (
          <Link
            href={searchHref(state, { from: undefined, to: undefined })}
            className="mt-2 inline-block text-sm text-muted-foreground underline underline-offset-4"
          >
            Any year
          </Link>
        )}
      </Group>

      <Group title="Article type" note="Articles only">
        <Option href={searchHref(state, { articleType: undefined })} selected={!state.articleType}>
          Any
        </Option>
        {(
          [
            ["article", "Research articles"],
            ["book-review", "Book reviews"],
            ["editorial", "Editorials"],
          ] as const
        ).map(([value, label]) => (
          <Option
            key={value}
            href={searchHref(state, { articleType: value })}
            selected={state.articleType === value}
            count={facets.articleTypes[value] ?? 0}
          >
            {label}
          </Option>
        ))}
      </Group>

      <Group title="Access" note="Articles only">
        <Option href={searchHref(state, { access: undefined })} selected={!state.access}>
          Any
        </Option>
        <Option
          href={searchHref(state, { access: "open" })}
          selected={state.access === "open"}
          count={facets.access.open ?? 0}
        >
          Open access
        </Option>
        <Option
          href={searchHref(state, { access: "subscriber" })}
          selected={state.access === "subscriber"}
          count={facets.access.subscriber ?? 0}
        >
          Subscribers
        </Option>
      </Group>

      {hasFilters(state) && (
        <Link
          href={searchHref({ ...state, kinds: [] }, {
            journal: undefined,
            from: undefined,
            to: undefined,
            articleType: undefined,
            access: undefined,
          })}
          className="inline-flex h-10 items-center rounded-full border border-border-strong px-5 text-sm font-semibold transition-colors hover:bg-surface-muted"
        >
          Clear filters
        </Link>
      )}
    </div>
  );
}

function Group({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    // fieldset defaults to min-width: min-content, which would let a long
    // journal name push out of the column.
    <fieldset className="min-w-0">
      <legend className="eyebrow mb-3" style={{ color: "var(--accent)" }}>
        {title}
        {note && (
          <span className="ml-2 normal-case tracking-normal text-muted">{note}</span>
        )}
      </legend>
      <div className="flex flex-col">{children}</div>
    </fieldset>
  );
}

function Option({
  href,
  selected,
  count,
  multi = false,
  showCount = true,
  title,
  children,
}: {
  href: string;
  selected: boolean;
  count?: number;
  /** A checkbox (several may be chosen) rather than a radio. */
  multi?: boolean;
  /** False: the count only decides whether the option is greyed out. */
  showCount?: boolean;
  title?: string;
  children: React.ReactNode;
}) {
  const empty = count === 0 && !selected;
  const box = (
    <span
      aria-hidden
      className={cn(
        "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center border transition-colors",
        multi ? "rounded-[4px]" : "rounded-full",
        selected ? "border-foreground bg-foreground text-background" : "border-border-strong",
      )}
    >
      {selected &&
        (multi ? (
          <Check className="h-3 w-3" strokeWidth={3} />
        ) : (
          <span className="h-1.5 w-1.5 rounded-full bg-background" />
        ))}
    </span>
  );
  const inner = (
    <>
      {box}
      <span className="min-w-0 flex-1 leading-snug">{children}</span>
      {count !== undefined && showCount && (
        <span className="pt-0.5 tabular-nums text-xs text-muted">{count}</span>
      )}
    </>
  );
  const cls =
    "flex min-h-9 items-start gap-3 rounded-md -mx-2 px-2 py-1.5 text-sm transition-colors";

  // Nothing to find there: shown, so the list does not jump, but not a link.
  if (empty) {
    return (
      <span className={cn(cls, "text-muted opacity-60")} title={title}>
        {inner}
      </span>
    );
  }
  return (
    <Link
      href={href}
      aria-current={selected ? "true" : undefined}
      title={title}
      className={cn(cls, "hover:bg-surface-muted", selected ? "font-semibold text-foreground" : "text-muted-foreground")}
      scroll={false}
    >
      {inner}
    </Link>
  );
}

function YearSelect({
  name,
  label,
  years,
  value,
}: {
  name: string;
  label: string;
  years: number[];
  value?: number;
}) {
  return (
    <label className="flex flex-col gap-1 text-xs text-muted-foreground">
      {label}
      <select
        name={name}
        defaultValue={value ?? ""}
        className="h-9 rounded-md border border-border bg-surface px-2 text-sm text-foreground"
      >
        <option value="">Any</option>
        {years.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>
    </label>
  );
}

/** The current search as hidden fields, so a form changes only its own part. */
export function Hidden({
  state,
  omit = [],
}: {
  state: SearchState;
  omit?: ("q" | "from" | "to")[];
}) {
  const fields: [string, string][] = [];
  if (state.q && !omit.includes("q")) fields.push(["q", state.q]);
  if (state.kinds.length) fields.push(["type", state.kinds.join(",")]);
  if (state.journal) fields.push(["journal", state.journal]);
  if (state.from !== undefined && !omit.includes("from")) fields.push(["from", String(state.from)]);
  if (state.to !== undefined && !omit.includes("to")) fields.push(["to", String(state.to)]);
  if (state.articleType) fields.push(["atype", state.articleType]);
  if (state.access) fields.push(["access", state.access]);
  if (state.sort !== "relevance") fields.push(["sort", state.sort]);
  return (
    <>
      {fields.map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
    </>
  );
}
