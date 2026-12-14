/**
 * Every address on the old Framer site, sent to its replacement, so bookmarks,
 * citations and search results survive the domain switch. Used only by
 * next.config.ts. Matching is case-insensitive (the old site mixed LTIMS/ltims
 * and the misspelling "ltmis").
 */
const LTIMS = "/journals/legal-transformation-in-muslim-societies";
const IILGA = "/journals/islamic-international-law-and-global-affairs";

const to = (destination: string, ...sources: string[]) =>
  sources.map((source) => ({ source, destination, permanent: true }));

const ltimsIssues = [
  [1, 1], [1, 2], [1, 3],
  [2, 1], [2, 2], [2, 3], [2, 4],
  [3, 1], [3, 2], [3, 3],
];

export const legacyRedirects = [
  // The old site published Vol 3 Issue 2's articles at this odd address.
  ...to(`${LTIMS}/issues/v3-i2`, "/ltims-vol3-issue1-articles-2"),

  ...ltimsIssues.flatMap(([v, i]) => {
    const names = [`vol${v}-issue${i}`, ...(v === 1 ? [`issue${i}`] : [])];
    return to(
      `${LTIMS}/issues/v${v}-i${i}`,
      ...names.flatMap((n) => [
        ...["ltims", "ltmis"].flatMap((j) => [
          `/${j}-${n}`,
          `/${j}-${n}-articles`,
          `/${j}-${n}-locked`,
        ]),
        `/ed-journal-access-${n}`,
      ]),
    );
  }),

  ...[1, 2, 3, 4].flatMap((i) =>
    to(
      `${IILGA}/issues/v1-i${i}`,
      `/iilga-vol1-issue${i}`,
      `/iilga-issue${i}-articles`,
      `/iilga-issue${i}-locked`,
      `/iilga-ed-journal-access-vol1-issue${i}`,
    ),
  ),

  ...to(
    LTIMS,
    "/ltims",
    "/ltims-subs",
    "/journal-issues",
    "/journal-issues-unlocked",
    "/journal-issues-full-unlocked-2",
    "/ed-journal-access",
  ),
  ...to(IILGA, "/iilga", "/iilga-journal-issues"),
  ...to("/prize", "/imran-ahsan-khan-nyazee-prize"),
  ...to("/author-info", "/journals/journal-author-guidelines"),
  ...to("/sign-in", "/login-info"),
  ...to("/", "/item-unavailable", "/page"),
  // The old slug contained a curly apostrophe.
  ...to(
    "/books/saudi-arabia-vision-2030-shariah-and-contemporary-legal-trends",
    "/books/saudi-arabia:apostrophe([^-]+)-vision-2030-shariah-and-contemporary-legal-trends",
  ),
];
