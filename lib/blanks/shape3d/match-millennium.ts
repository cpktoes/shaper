/**
 * Which Millennium Foam catalogue blank a maker's file belongs to, read from the file's NAME (quick
 * 261218-rkt). Millennium names each file with the very code its printed catalogue uses for the blank —
 * the CSV's catalog_slug column: `65DE`, `710DG`, `83`, `122P` — optionally followed by a space and one
 * revision mark: `(RV)`, `(RV1)`, `(DE)` or a year such as `2026`. The code is digits, then the series
 * letters. Two digits are feet and inches (`65` → 6'5"); three digits starting with 1 are two digits of
 * feet and one of inches (`102` → 10'2", `122` → 12'2"); any other three are one digit of feet and two of
 * inches (`510` → 5'10"). The key is the catalogue's own spelling, the letters straight after the inch
 * mark: `6'5"DE`, and `8'3"` with no letters.
 *
 * Only the NAME is read here — never a file's contents (D-02). The revision mark only ranks files of the
 * same blank, so the newest one the maker sent is read (D-14); nothing of it is ever shown, and no
 * Millennium file is a plug rocker.
 *
 * Pure: no file system, no React, browser or database import.
 */

/** A file name without its folder or its `.s3dx` / `.s3d` extension, trimmed. */
function stem(fileName: string): string {
  const slash = Math.max(fileName.lastIndexOf("/"), fileName.lastIndexOf("\\"));
  return fileName
    .slice(slash + 1)
    .replace(/\.s3dx?$/i, "")
    .trim();
}

/** Feet and inches from the code's digits, or null when they are not a blank's length. */
function feetInchesOf(digits: string): { feet: number; inches: number } | null {
  let feet: number;
  let inches: number;
  if (digits.length === 2) {
    feet = Number(digits[0]);
    inches = Number(digits[1]);
  } else if (digits.length === 3 && digits.startsWith("1")) {
    feet = Number(digits.slice(0, 2));
    inches = Number(digits[2]);
  } else if (digits.length === 3) {
    feet = Number(digits[0]);
    inches = Number(digits.slice(1));
  } else {
    return null;
  }
  return inches <= 11 ? { feet, inches } : null;
}

/**
 * How new a file is, from the mark after its code: a plain name 0, `(RV)` 1, `(RVn)` 1 + n, a year from
 * 1900 to 2099 that year. `(DE)` is 0: its meaning is not in the file, and it is on one file only.
 * Anything else throws, naming only the mark — never the file's name.
 */
export function millenniumRevisionRank(ending: string): number {
  if (ending === "" || ending === "(DE)") return 0;
  if (ending === "(RV)") return 1;
  const rv = ending.match(/^\(RV(\d+)\)$/);
  if (rv) return 1 + Number(rv[1]);
  if (/^(19|20)\d\d$/.test(ending)) return Number(ending);
  throw new Error(`unknown Millennium file ending "${ending}" — add it to the revision rule`);
}

/**
 * The catalogue key of a Millennium Foam file name and its revision rank, or null when the name is not
 * a Millennium code: `65DE.s3dx` → `{ key: 6'5"DE, revision: 0 }`; `102P 2026.s3dx` →
 * `{ key: 10'2"P, revision: 2026 }`. Throws on a revision mark the rule does not know.
 */
export function millenniumKey(fileName: string): { key: string; revision: number } | null {
  const match = stem(fileName).match(/^(\d+)([A-Z]*)(.*)$/);
  if (!match) return null;
  const [, digits, letters, rest] = match;
  const length = feetInchesOf(digits);
  if (!length) return null;
  return { key: `${length.feet}'${length.inches}"${letters}`, revision: millenniumRevisionRank(rest.trim()) };
}

/**
 * Of the entries read for one blank, the newest revision of each rocker name (D-14): among entries of
 * the same rocker name that carry a revision, only those at the highest rank stay — two tied at the top
 * both stay, for the held-for-a-name rule to decide. An entry with no revision (every US Blanks, Arctic
 * Foam and Marko Foam file) always stays. Kept entries keep their order.
 */
export function keepNewestRevisions<T extends { rockerName: string | null; revision?: number }>(
  entries: readonly T[],
): { kept: T[]; superseded: T[] } {
  const newest = new Map<string | null, number>();
  for (const entry of entries) {
    if (entry.revision === undefined) continue;
    const top = newest.get(entry.rockerName);
    if (top === undefined || entry.revision > top) newest.set(entry.rockerName, entry.revision);
  }
  const kept: T[] = [];
  const superseded: T[] = [];
  for (const entry of entries) {
    if (entry.revision === undefined || entry.revision === newest.get(entry.rockerName)) kept.push(entry);
    else superseded.push(entry);
  }
  return { kept, superseded };
}
