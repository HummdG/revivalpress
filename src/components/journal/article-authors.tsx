/**
 * An article's authors, each with the institution and country given in the
 * note at the foot of the article's first page. One author to a line, so it
 * stays clear whose institution is whose.
 */
export function ArticleAuthors({
  authors,
  affiliations,
}: {
  authors: string[];
  affiliations: string[];
}) {
  const font = { fontFamily: "var(--font-serif)" };
  if (!affiliations.some(Boolean)) {
    return (
      <p className="mt-5 text-base italic text-muted-foreground" style={font}>
        {authors.join(", ")}
      </p>
    );
  }
  return (
    <ul className="mt-5 space-y-1.5 text-base text-muted-foreground" style={font}>
      {authors.map((author, i) => (
        <li key={i}>
          <span className="italic text-foreground">{author}</span>
          {affiliations[i] ? `, ${affiliations[i]}` : null}
        </li>
      ))}
    </ul>
  );
}
