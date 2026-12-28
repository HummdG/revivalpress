/**
 * Works out each author's institution and country from the notes at the foot
 * of an article's opening page.
 *
 * In the house template an author's name carries a mark (*, a symbol, or i,
 * ii, iii) and the matching note starts at the left margin with the same mark
 * in small type. Ordinary footnotes start with a number, which is what tells
 * the two apart.
 *
 * What comes out is a suggestion: a person checks it before anything is
 * published. Where the note is unclear this returns "" instead of a guess.
 */

type Item = { str: string; transform: number[]; height: number; width: number };

const MARK_MAX = 9;
const NOTE_MAX = 11;
const LEFT_MARGIN = 90;

/** The text of each author's note, in order. */
export function authorNotes(items: Item[]): string[] {
  const visible = items.filter((i) => i.str.trim());
  const marks = visible.filter(
    (i) => i.height <= MARK_MAX && i.transform[4] < LEFT_MARGIN,
  );
  const rows: { y: number; items: Item[] }[] = [];
  for (const item of visible) {
    if (item.height <= MARK_MAX || item.height >= NOTE_MAX) continue;
    const y = item.transform[5];
    const row = rows.find((r) => Math.abs(r.y - y) <= 2);
    if (row) row.items.push(item);
    else rows.push({ y, items: [item] });
  }
  rows.sort((a, b) => b.y - a.y);

  const notes: string[] = [];
  let open = false;
  for (const row of rows) {
    row.items.sort((a, b) => a.transform[4] - b.transform[4]);
    let text = "";
    let end = row.items[0].transform[4];
    for (const item of row.items) {
      if (item.transform[4] - end > 1.5) text += " ";
      text += item.str;
      end = item.transform[4] + item.width;
    }
    text = text.replace(/\s+/g, " ").trim();
    if (/^Volume\s*\d+/i.test(text)) {
      open = false;
      continue;
    }
    // A mark is raised, so it sits a few points above the line it opens.
    const mark = marks.find((m) => {
      const rise = m.transform[5] - row.y;
      return rise >= 0 && rise <= 6 && m.transform[4] < row.items[0].transform[4];
    });
    const typed = /^[*⁎†‡§]+\s*/.exec(text);
    if (mark ? !/^\d/.test(mark.str.trim()) : typed) {
      notes.push(typed ? text.slice(typed[0].length) : text);
      open = true;
    } else if (mark) {
      open = false;
    } else if (open) {
      notes[notes.length - 1] += ` ${text}`;
    }
  }
  return notes;
}

const COUNTRIES: [RegExp, string][] = (() => {
  const names = new Intl.DisplayNames(["en"], { type: "region" });
  const list: [string, string][] = [
    ["UAE", "United Arab Emirates"],
    ["KSA", "Saudi Arabia"],
    ["UK", "United Kingdom"],
    ["USA", "United States"],
    ["Brunei Darussalam", "Brunei Darussalam"],
    ["Brunei", "Brunei Darussalam"],
    ["Turkey", "Türkiye"],
  ];
  for (let a = 65; a <= 90; a++) {
    for (let b = 65; b <= 90; b++) {
      const code = String.fromCharCode(a, b);
      const name = names.of(code);
      if (name && name !== code && !/unknown|pseudo/i.test(name)) {
        list.push([name, name]);
      }
    }
  }
  return list.map(([find, name]) => [
    new RegExp(`(?<![\\p{L}])${find.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}])`, "u"),
    name,
  ]);
})();

/** The country named first in the text. */
function countryIn(text: string): string {
  let best = { at: Infinity, name: "" };
  for (const [find, name] of COUNTRIES) {
    const at = find.exec(text)?.index ?? Infinity;
    if (at < best.at) best = { at, name };
  }
  return best.name;
}

const UNIVERSITY = /\b(universit(y|i|as|é|ät)|INCEIF)\b/i;
const OTHER_BODY =
  /\b(institute|academy|college|centre|center|court|commission|ministry|school)\b/i;

/** Whether a suggestion names a country, so the reviewer can be told if not. */
export const namesCountry = (affiliation: string) => countryIn(affiliation) !== "";

/** "Professor at the University of Sharjah and ..." -> "University of Sharjah" */
function bodyName(text: string, body: RegExp): string {
  let name = text.replace(
    /\sand\s+(?:ex-|(?:Associate|Assistant|Adjunct|Advocate|Licensed|Visiting|Professor|Director|Head)\b).*$/,
    "",
  );
  // Drop the job and department, but never the "in" of "University in Uganda".
  for (;;) {
    const lead = /^(.*?)\b(?:at|from|in|of)\s+(?=(?:the\s+)?\p{Lu})/u.exec(name);
    if (!lead || body.test(lead[1])) break;
    const rest = name.slice(lead[0].length);
    if (!body.test(rest)) break;
    name = rest;
  }
  return name
    .replace(/^\s*the\s+/i, "")
    .replace(/\((?!Deemed)[^)]*\)?/g, "")
    .replace(/\s+/g, " ")
    .replace(/[\s.-]+$/, "")
    .trim();
}

/** "University of Sharjah, United Arab Emirates", or "" if it isn't clear. */
export function proposeAffiliation(note: string): string {
  // Everything after the email address is thanks and acknowledgements.
  const about = note
    .split(/\bE-?mail\b|\S+@\S+/i)[0]
    // "LLM (Lucknow University, India)" is where a degree came from.
    .replace(/\s*\([^)]*universit[^)]*\)/gi, "");
  if (/\bindependent researcher\b/i.test(about)) {
    const country = countryIn(about);
    return country ? `Independent researcher, ${country}` : "Independent researcher";
  }
  // One clause per post or degree; the first with a body in it is the post.
  // The full stop has to follow a word, so "O.P. Jindal" stays whole.
  for (const body of [UNIVERSITY, OTHER_BODY]) {
    for (const clause of about.split(/;|(?<=[\p{Ll})]{2})\.\s/u)) {
      const parts = clause.split(/,|\s[-–]\s|\s&\s(?=\p{Lu}\p{Ll}+ Professor)/u);
      const at = parts.findIndex((p) => body.test(p));
      if (at < 0) continue;
      const name = bodyName(parts[at], body);
      if (!name) continue;
      const country = countryIn(parts.slice(at + 1).join(",") || parts[at]);
      return !country || name.endsWith(country) ? name : `${name}, ${country}`;
    }
  }
  return "";
}
