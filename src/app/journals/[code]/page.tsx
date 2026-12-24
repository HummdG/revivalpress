import Link from "next/link";
import Image from "next/image";
import { COVER_HEIGHT, COVER_WIDTH } from "@/lib/cover-size";
import { requireJournal } from "@/lib/journal-route";
import { issuePath, articlePath } from "@/lib/urls";
import { ArrowUpRight, Lock } from "lucide-react";
import {
  getJournals,
  getJournalByCode,
  getIssuesForJournal,
  editorsForJournalByRole,
  getArticlesForIssue,
  issueLabel,
  EDITOR_ROLE_LABEL_PLURAL,
  EDITOR_ROLE_ORDER,
} from "@/lib/content";
import { italicizeArabic } from "@/lib/italicize-arabic";
import { MobileMore } from "@/components/mobile-disclosure";
import { PRICES, SUBSCRIPTION_PRICE, formatPrice } from "@/lib/purchases";

const GUIDELINES_PAGE = "/journals/journal-author-guidelines";

export async function generateStaticParams() {
  try {
    const journals = await getJournals();
    return journals.map((j) => ({ code: j.code }));
  } catch (err) {
    console.warn("[build] journals generateStaticParams fell back:", err);
    return [];
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const journal = await getJournalByCode(code);
  if (!journal) return {};
  return {
    title: journal.title,
    description: journal.tagline,
  };
}

const SECTIONS = [
  { id: "about", label: "About" },
  { id: "access", label: "Access" },
  { id: "current-issue", label: "Current issue" },
  { id: "archive", label: "Archive" },
  { id: "editorial", label: "Editorial team" },
  { id: "submissions", label: "Submissions" },
] as const;

function SectionHeader({
  title,
  align = "left",
}: {
  title: string;
  align?: "left" | "center";
}) {
  return (
    <h2
      className={`text-[2rem] leading-[1.1] tracking-tight md:text-[2.5rem] ${align === "center" ? "text-center" : ""}`}
      style={{ fontFamily: "var(--font-display)" }}
    >
      {title}
    </h2>
  );
}

export default async function JournalPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const journal = await requireJournal(code);

  const issuesList = await getIssuesForJournal(journal.slug);
  const [latest, ...rest] = issuesList;
  const [latestArticles, teamByRole] = await Promise.all([
    latest ? getArticlesForIssue(latest.id) : Promise.resolve([]),
    editorsForJournalByRole(journal.slug),
  ]);
  const wordRange = journal.submissionWordRange;
  // The old site named the contact as Editor in Chief only where they are.
  const chiefNames = (teamByRole["editor-in-chief"] ?? []).map((e) =>
    [e.honorific, e.name].filter(Boolean).join(" "),
  );
  const contactIsChief = chiefNames.includes(journal.contactName);
  // The principal editor shown in the journal's details, not the person who
  // receives submissions (they differ on IILGA).
  const editorLabel = chiefNames.length > 1 ? "Editors in Chief" : "Editor in Chief";
  const editorName = chiefNames.length ? chiefNames.join(", ") : journal.contactName;

  return (
    <>
      {/* ---------- Hero ---------- */}
      <section className="relative border-b border-border">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-px"
          style={{
            background:
              "linear-gradient(to right, transparent, var(--accent) 20%, var(--accent) 80%, transparent)",
            opacity: 0.5,
          }}
        />
        <div className="container-wide pt-10 pb-16 md:pt-28 md:pb-20">
          <Link
            href="/journals"
            className="tap-target inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:text-foreground"
            style={{ fontFamily: "var(--font-sans)" }}
          >
            ← All journals
          </Link>

          <div className="mt-12 flex items-center gap-3">
            <span aria-hidden className="block h-px w-10 bg-[var(--accent)]" />
            <p
              className="text-xs font-medium uppercase tracking-[0.16em]"
              style={{
                fontFamily: "var(--font-sans)",
                color: "var(--accent)",
              }}
            >
              {journal.shortCode} · {journal.frequency} · Established{" "}
              {journal.established}
            </p>
          </div>

          <h1
            className="heading-display mt-6 text-4xl md:text-5xl max-w-5xl"
            style={{ fontFamily: "var(--font-display)" }}
          >
            {journal.title}
          </h1>

          <p
            className="mt-8 max-w-2xl text-lg italic leading-[1.7] text-muted-foreground"
            style={{ fontFamily: "var(--font-serif)" }}
          >
            {italicizeArabic(journal.tagline)}
          </p>

          <dl
            className="mt-12 flex flex-wrap gap-x-12 gap-y-5 border-t border-border pt-6"
            style={{ fontFamily: "var(--font-sans)" }}
          >
            {journal.printIssn && (
              <div>
                <dt className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
                  Print ISSN
                </dt>
                <dd className="mt-1 text-sm tabular-nums">
                  {journal.printIssn}
                </dd>
              </div>
            )}
            {journal.onlineIssn && (
              <div>
                <dt className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
                  Online ISSN
                </dt>
                <dd className="mt-1 text-sm tabular-nums">
                  {journal.onlineIssn}
                </dd>
              </div>
            )}
            <div>
              <dt className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
                {editorLabel}
              </dt>
              <dd className="mt-1 text-sm">{editorName}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
                Frequency
              </dt>
              <dd className="mt-1 text-sm">{journal.frequency}</dd>
            </div>
          </dl>
        </div>
      </section>

      {/* ---------- In-page nav ---------- */}
      <nav
        aria-label="Section"
        className="sticky top-[72px] z-30 border-b border-border bg-background/85 backdrop-blur"
      >
        {/* One row at every width: it scrolls sideways on phones, with the
            right edge faded to show there is more. */}
        <div className="container-wide flex items-center gap-x-7 overflow-x-auto text-sm [scrollbar-width:none] max-md:[mask-image:linear-gradient(to_right,#000_calc(100%-2.5rem),transparent)] md:gap-x-8 [&::-webkit-scrollbar]:hidden">
          {SECTIONS.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              // Capitals in the accent gold, like the navbar and the small
              // labels; text-sm keeps the size it had.
              className="eyebrow group relative shrink-0 whitespace-nowrap py-3 text-sm md:py-4 transition-opacity hover:opacity-70"
              style={{ color: "var(--accent)" }}
            >
              {s.label}
              <span
                aria-hidden
                className="absolute bottom-2 left-0 md:bottom-2.5 h-px w-0 bg-[var(--accent)] transition-all duration-300 group-hover:w-full"
              />
            </a>
          ))}
        </div>
      </nav>

      {/* ---------- About ---------- */}
      <section id="about" className="scroll-mt-32 border-b border-border">
        <div className="container-wide grid gap-14 py-14 md:py-20 md:grid-cols-12 md:gap-x-16">
          <div className="md:col-span-7">
            <SectionHeader title="About" />
            <div
              className="mt-6 space-y-6 md:mt-10 text-[1.0625rem] leading-[1.8] text-foreground/90"
              style={{ fontFamily: "var(--font-serif)" }}
            >
              <p>{italicizeArabic(journal.about[0])}</p>
              {journal.about.length > 1 && (
                <MobileMore label="Read more about the journal">
                  <div className="space-y-6">
                    {journal.about.slice(1).map((p, i) => (
                      <p key={i}>{italicizeArabic(p)}</p>
                    ))}
                  </div>
                </MobileMore>
              )}
            </div>
          </div>

          <aside className="md:col-span-4 md:col-start-9">
            <div className="md:sticky md:top-32">
              <div className="flex items-center gap-3">
                <span
                  aria-hidden
                  className="block h-px w-8 bg-[var(--accent)]"
                />
                <p
                  className="text-xs font-medium uppercase tracking-[0.16em]"
                  style={{
                    fontFamily: "var(--font-sans)",
                    color: "var(--accent)",
                  }}
                >
                  Scope
                </p>
              </div>
              <ul
                className="mt-6 space-y-4 border-l border-border pl-5 text-sm leading-relaxed text-foreground/90"
                style={{ fontFamily: "var(--font-sans)" }}
              >
                {journal.scope.map((s, i) => (
                  <li key={s} className="flex gap-4">
                    <span
                      className="shrink-0 text-xs tabular-nums uppercase tracking-[0.16em] text-muted-foreground"
                      style={{ paddingTop: "0.15rem" }}
                    >
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span>{italicizeArabic(s)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      </section>

      {/* ---------- Access ---------- */}
      <section id="access" className="scroll-mt-32 border-b border-border">
        <div className="container-wide py-14 md:py-20">
          <SectionHeader title="Access the journal" />
          <ul className="mt-8 grid gap-10 md:mt-12 md:grid-cols-3">
            {[
              ...(journal.subscriptionTier
                ? [
                    {
                      title: "Subscribe",
                      price: `${formatPrice(SUBSCRIPTION_PRICE)} a year`,
                      body: `Every issue and article of ${journal.title}.`,
                      href: `/account?subscribe=${journal.slug}`,
                      cta: "Subscribe",
                    },
                  ]
                : []),
              {
                title: "Buy an issue",
                price: formatPrice(PRICES.issue),
                body: "A one-time purchase of any issue of your choice.",
                href: "#archive",
                cta: "Choose an issue",
              },
              {
                title: "Buy an article",
                price: formatPrice(PRICES.article),
                body: "A one-time purchase of a single article PDF.",
                href: latest
                  ? issuePath(journal.code, latest.slug)
                  : "#archive",
                cta: "Browse articles",
              },
            ].map((o) => (
              <li key={o.title} className="border-t border-border-strong pt-6">
                <h3
                  className="text-xl tracking-tight"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  {o.title}
                </h3>
                <p
                  className="mt-2 text-lg tabular-nums"
                  style={{ fontFamily: "var(--font-sans)" }}
                >
                  {o.price}
                </p>
                <p
                  className="mt-3 text-base leading-relaxed text-muted-foreground"
                  style={{ fontFamily: "var(--font-serif)" }}
                >
                  {o.body}
                </p>
                <Link
                  href={o.href}
                  className="mt-5 inline-flex h-11 items-center rounded-full border border-border-strong px-5 text-sm font-semibold transition-colors hover:bg-surface-muted"
                  style={{ fontFamily: "var(--font-sans)" }}
                >
                  {o.cta}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---------- Current issue ---------- */}
      {latest && (
        <section
          id="current-issue"
          className="scroll-mt-32 border-b border-border"
        >
          <div className="container-wide py-14 md:py-20">
            <SectionHeader title={`Current issue: ${issueLabel(latest)}`} />

            <div className="mt-10 grid gap-12 md:mt-14 md:grid-cols-12 md:items-start md:gap-x-16">
              <div
                className={
                  latest.coverImagePath
                    ? "md:col-span-4"
                    : "hidden"
                }
              >
                {latest.coverImagePath && (
                  <Link
                    href={issuePath(journal.code, latest.slug)}
                    className="relative block transition-transform duration-500 hover:-translate-y-0.5"
                  >
                    <div
                      aria-hidden
                      className="absolute -inset-x-3 -inset-y-3 -z-10 rounded-sm bg-[var(--surface-muted)]"
                    />
                    <Image
                      src={latest.coverImagePath}
                      alt={`Cover of ${journal.shortCode} ${issueLabel(latest)}`}
                      width={COVER_WIDTH}
                      height={COVER_HEIGHT}
                      className="h-auto w-full rounded-sm bg-white shadow-[0_30px_70px_-30px_rgba(26,24,20,0.55)]"
                    />
                  </Link>
                )}
              </div>

              <div
                className={
                  latest.coverImagePath
                    ? "md:col-span-8"
                    : "md:col-span-12"
                }
              >
                {latest.title && (
                  <p
                    className="text-xl italic leading-relaxed text-foreground/85"
                    style={{ fontFamily: "var(--font-serif)" }}
                  >
                    {italicizeArabic(latest.title)}
                  </p>
                )}

                <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
                  <p
                    className="text-xs uppercase tracking-[0.22em] text-muted-foreground"
                    style={{ fontFamily: "var(--font-sans)" }}
                  >
                    {latestArticles.length > 0
                      ? `${String(latestArticles.length).padStart(2, "0")} contributions`
                      : "Contents forthcoming"}
                  </p>
                  <Link
                    href={issuePath(journal.code, latest.slug)}
                    className="tap-target group inline-flex items-center gap-2 text-sm font-semibold"
                    style={{ fontFamily: "var(--font-sans)" }}
                  >
                    <span className="border-b border-foreground pb-0.5 transition-colors group-hover:border-[var(--accent)] group-hover:text-[var(--primary)]">
                      Read the full issue
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </Link>
                </div>

                {latestArticles.length > 0 ? (
                  <ol className="mt-8 divide-y divide-border border-y border-border">
                    {latestArticles.map((a, i) => (
                      <li key={a.id}>
                        <Link
                          href={articlePath(journal.code, latest.slug, a.slug)}
                          className="group grid grid-cols-12 items-baseline gap-4 py-5 transition-colors hover:bg-[var(--surface-muted)] -mx-3 px-3"
                        >
                          <span
                            className="col-span-1 text-xs tabular-nums uppercase tracking-[0.16em] text-muted-foreground"
                            style={{ fontFamily: "var(--font-sans)" }}
                          >
                            {String(i + 1).padStart(2, "0")}
                          </span>
                          <div className="col-span-11 md:col-span-8">
                            <p
                              className="text-base leading-snug text-foreground transition-colors group-hover:text-[var(--primary)] md:text-[1.0625rem]"
                              style={{ fontFamily: "var(--font-display)" }}
                            >
                              {italicizeArabic(a.title)}
                            </p>
                            <p
                              className="mt-1 text-[13px] text-muted-foreground"
                              style={{ fontFamily: "var(--font-sans)" }}
                            >
                              {a.authors.join(" · ")}
                            </p>
                          </div>
                          <div
                            className="col-span-11 col-start-2 flex items-center gap-3 text-xs md:col-span-3 md:col-start-auto md:justify-end"
                            style={{ fontFamily: "var(--font-sans)" }}
                          >
                            {a.type !== "article" && (
                              <span className="text-muted-foreground">
                                {a.type === "book-review"
                                  ? "Review"
                                  : "Editorial"}
                              </span>
                            )}
                            {a.accessLevel === "subscriber" && (
                              <span className="inline-flex items-center gap-1 text-muted-foreground">
                                <Lock className="h-3 w-3" />
                                Subscribers
                              </span>
                            )}
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p
                    className="mt-8 italic text-muted-foreground"
                    style={{ fontFamily: "var(--font-serif)" }}
                  >
                    The table of contents for this issue will be added shortly.
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ---------- Archive ---------- */}
      {rest.length > 0 && (
        <section id="archive" className="scroll-mt-32 border-b border-border bg-[var(--surface-muted)]">
          <div className="container-wide py-14 md:py-20">
            <SectionHeader title="Past issues" />

            <ul className="mt-8 grid md:mt-14 gap-px overflow-hidden rounded-sm border border-border bg-border grid-cols-2 lg:grid-cols-4">
              {rest.map((issue, i) => (
                // Four to a row on wide screens, one volume (year) per row:
                // each volume starts a new row.
                <li
                  key={issue.id}
                  className={`bg-background max-lg:last:odd:col-span-2 ${
                    i > 0 && rest[i - 1].volume !== issue.volume
                      ? "lg:col-start-1"
                      : ""
                  }`}
                >
                  <Link
                    href={issuePath(journal.code, issue.slug)}
                    className="group relative flex h-full flex-col p-4 md:p-7 transition-colors hover:bg-[var(--surface-muted)]"
                  >
                    <div className="flex items-baseline justify-between">
                      <span
                        className="text-xs uppercase tracking-[0.16em] text-muted-foreground"
                        style={{ fontFamily: "var(--font-sans)" }}
                      >
                        {issue.year}
                      </span>
                      <span
                        className="text-xs uppercase tracking-[0.16em] text-muted-foreground"
                        style={{ fontFamily: "var(--font-sans)" }}
                      >
                        Vol. {issue.volume}
                      </span>
                    </div>
                    <p
                      className="mt-4 text-lg leading-tight md:mt-6 md:text-2xl"
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      {issueLabel(issue)}
                    </p>
                    {issue.title && (
                      <p
                        className="mt-3 text-sm italic leading-relaxed text-muted-foreground"
                        style={{ fontFamily: "var(--font-serif)" }}
                      >
                        {italicizeArabic(issue.title)}
                      </p>
                    )}
                    <span
                      className="mt-auto pt-4 inline-flex md:pt-8 items-center gap-1.5 text-xs text-foreground/85 transition-colors group-hover:text-[var(--primary)]"
                      style={{ fontFamily: "var(--font-sans)" }}
                    >
                      <span className="border-b border-transparent pb-0.5 transition-colors group-hover:border-[var(--accent)]">
                        Contents
                      </span>
                      <ArrowUpRight className="h-3 w-3 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* ---------- Editorial team ---------- */}
      <section
        id="editorial"
        className="scroll-mt-32 border-b border-border"
      >
        <div className="container-wide py-14 md:py-20">
          <SectionHeader title="Editorial team" />

          <div className="mt-8 space-y-10 md:mt-14 md:space-y-14">
            {EDITOR_ROLE_ORDER.map((role) => {
              const members = teamByRole[role];
              if (!members || members.length === 0) return null;
              const list = (
              <ul className="grid gap-x-10 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
                {members.map((e) => (
                  <li key={e.id} className="group">
                    <p
                      className="text-base leading-tight text-foreground"
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      {e.honorific ? `${e.honorific} ` : ""}
                      {e.name}
                    </p>
                    <p
                      className="mt-1.5 text-[13px] leading-snug text-muted-foreground"
                      style={{ fontFamily: "var(--font-sans)" }}
                    >
                      {e.title ? `${e.title}, ` : ""}
                      {e.affiliation}
                      {e.country ? `, ${e.country}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
              );
              return (
                <div key={role}>
                  <div className="mb-6 flex items-center gap-4">
                    <h3
                      className="text-xs font-medium uppercase tracking-[0.16em] text-foreground/85"
                      style={{ fontFamily: "var(--font-sans)" }}
                    >
                      {EDITOR_ROLE_LABEL_PLURAL[role]}
                    </h3>
                    <span
                      aria-hidden
                      className="h-px flex-1 bg-border-strong/60"
                    />
                    <span
                      className="text-xs tabular-nums uppercase tracking-[0.16em] text-muted-foreground"
                      style={{ fontFamily: "var(--font-sans)" }}
                    >
                      {String(members.length).padStart(2, "0")}
                    </span>
                  </div>
                  {members.length > 4 ? (
                    <MobileMore label={`Show all ${members.length}`}>
                      {list}
                    </MobileMore>
                  ) : (
                    list
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ---------- Submissions ---------- */}
      <section
        id="submissions"
        className="scroll-mt-32 border-b border-border bg-[var(--surface-muted)]"
      >
        <div className="container-wide grid gap-14 py-14 md:py-20 md:grid-cols-12 md:gap-x-16">
          <div className="md:col-span-7">
            <SectionHeader title={`Submit to ${journal.shortCode}`} />
            <div
              className="mt-6 space-y-5 md:mt-10 text-[1.0625rem] leading-[1.8] text-foreground/90"
              style={{ fontFamily: "var(--font-serif)" }}
            >
              <p>
                The journal welcomes submission of scholarly articles for
                consideration with a view to publication. The normal word
                length for article contributions in the journal
                {wordRange
                  ? ` is between ${wordRange[0].toLocaleString()}–${wordRange[1].toLocaleString()} words`
                  : ""}
                . All submissions are peer reviewed, and it is a requirement
                that they are original and not previously published elsewhere.
                Please take a look at our{" "}
                <Link
                  href={GUIDELINES_PAGE}
                  className="text-[var(--primary)] underline underline-offset-4 decoration-1 hover:decoration-2"
                >
                  Detailed Guidelines for Journal Contributors
                </Link>{" "}
                page for further instructions for authors and an explanation of
                our peer review process.
              </p>
              <p>
                Editorial correspondence, including submissions to the journal,
                should be made electronically to{" "}
                {contactIsChief ? "Editor in Chief of the journal " : ""}
                {journal.contactName} by e-mail:{" "}
                <a
                  href={`mailto:${journal.contactEmail}`}
                  className="text-[var(--primary)] underline underline-offset-4 decoration-1 hover:decoration-2"
                >
                  {journal.contactEmail}
                </a>
                . Receipt of all manuscripts will be acknowledged immediately.
              </p>
            </div>

            <div
              className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3"
              style={{ fontFamily: "var(--font-sans)" }}
            >
              <Link
                href={GUIDELINES_PAGE}
                className="tap-target group inline-flex items-center gap-2 text-sm font-semibold text-foreground"
              >
                <span className="border-b border-foreground pb-0.5 transition-colors group-hover:border-[var(--accent)] group-hover:text-[var(--primary)]">
                  Submission guide
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </Link>
              <span aria-hidden className="h-px w-4 bg-border-strong" />
              <a
                href={`mailto:${journal.contactEmail}?subject=${encodeURIComponent(`Manuscript submission — ${journal.shortCode}`)}`}
                className="tap-target text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                Email the editor
              </a>
            </div>
          </div>

          <aside className="md:col-span-4 md:col-start-9">
            <div className="border-t-2 border-foreground bg-background p-7">
              <p
                className="text-xs font-medium uppercase tracking-[0.16em]"
                style={{
                  fontFamily: "var(--font-sans)",
                  color: "var(--accent)",
                }}
              >
                At a glance
              </p>
              <dl
                className="mt-6 space-y-5 text-sm"
                style={{ fontFamily: "var(--font-sans)" }}
              >
                <div className="flex items-baseline justify-between gap-4 border-b border-border pb-4">
                  <dt className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
                    Length
                  </dt>
                  <dd className="text-right tabular-nums">
                    {wordRange
                      ? `${wordRange[0].toLocaleString()}–${wordRange[1].toLocaleString()} words`
                      : "See guidelines"}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 border-b border-border pb-4">
                  <dt className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
                    Review
                  </dt>
                  <dd className="text-right">Double-anonymous</dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 border-b border-border pb-4">
                  <dt className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
                    {editorLabel}
                  </dt>
                  <dd className="text-right">{editorName}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
                    Submissions
                  </dt>
                  <dd className="text-right">
                    <a
                      href={`mailto:${journal.contactEmail}`}
                      className="text-[var(--primary)] underline underline-offset-4 decoration-1 hover:decoration-2"
                    >
                      Email
                    </a>
                  </dd>
                </div>
              </dl>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
