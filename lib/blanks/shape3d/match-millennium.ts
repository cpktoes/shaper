/**
 * Which Millennium Foam catalogue blank a maker's file belongs to, read from the file's NAME (quick
 * 261218-rkt). Millennium names each file with the very code its printed catalogue uses for the blank —
 * the CSV's catalog_slug column: `65DE`, `710DG`, `83`, `122P` — optionally followed by one revision
 * mark: `(RV)`, `(RV1)`, `(DE)` or a year such as `2026`. The code is digits, then the series letters.
 * Two digits are feet and inches (`65` → 6'5"); three digits starting with 1 are two digits of feet and
 * one of inches (`102` → 10'2", `122` → 12'2"); any other three are one digit of feet and two of inches
 * (`510` → 5'10"). The key is the catalogue's own spelling, the letters straight after the inch mark:
 * `6'5"DE`, and `8'3"` with no letters.
 *
 * Millennium's own naming (quick 261221-uix, the founder's rulings of 2026-12-21). The revised delivery
 * puts the mould in front of the code — `MILL`, the mould number, then a hyphen or a space
 * (`MILL52-103G (RV)`, `MILL54 113P (RV)`) — and the files keep that name in the repo, so the next delivery
 * can be checked against them. The prefix is skipped; the code after it keys the blank. Three new endings:
 * - `(P)`, with or without a space before it, ranks 0 like a plain name: it says what a file is, not how
 *   new it is.
 * - `PLUG` ranks 0 too. It is the blank's own master shape, so it is the blank's Natural, never a plug
 *   rocker: no rocker name, no chooser (D-02, the 6'11"P).
 * - A mould note — a catalogue code in brackets — before a year ranks as that year and never keys the
 *   blank: the LEADING code does. So `69F (611F) 2026` is the 6'9"F, a 6'9" board poured in the 6'11"F's
 *   mould, and never the 6'11"F (D-03). A note before anything but a year throws.
 * Two files of one blank tied at the top are held for the founder by the held-for-a-name rule (Phase 22
 * D-14), whatever endings tied them.
 *
 * Three endings stay loud on purpose, each until the founder rules on it: `(Rev 1)` sits only on files
 * byte-identical to a `2026` file already in the folder; `WS` would make the 5'2"WS's file key a 5'2"DE
 * the catalogue does not have; and `CLASSIC` is an older save of the 8'10"M, which must never become that
 * blank's second file (D-06). If a whole delivery were ever dropped in, the run stops on them, naming only
 * the ending.
 *
 * Only the NAME is read here — never a file's contents (Phase 22 D-02). The revision mark only ranks files
 * of the same blank, so the newest one the maker sent is read (Phase 22 D-14); nothing of it is ever
 * shown, and no Millennium file is a plug rocker.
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
 * 1900 to 2099 that year. `(DE)` is 0: its meaning is not in the file, and it is on one file only. `(P)`
 * and `PLUG` are 0: each says what a file is, not how new it is (quick 261221-uix, D-02). A mould note —
 * a bracketed catalogue code, then one space — before a year ranks as the year (D-03). Anything else
 * throws, naming only the mark — never the file's name.
 */
export function millenniumRevisionRank(ending: string): number {
  if (ending === "" || ending === "(DE)" || ending === "(P)" || ending === "PLUG") return 0;
  if (ending === "(RV)") return 1;
  const rv = ending.match(/^\(RV(\d+)\)$/);
  if (rv) return 1 + Number(rv[1]);
  const year = ending.match(/^(?:\(\d{2,3}[A-Z]*\) )?((?:19|20)\d\d)$/);
  if (year) return Number(year[1]);
  throw new Error(`unknown Millennium file ending "${ending}" — add it to the revision rule`);
}

/**
 * The catalogue key of a Millennium Foam file name and its revision rank, or null when the name is not
 * a Millennium code: `65DE.s3dx` → `{ key: 6'5"DE, revision: 0 }`; `102P 2026.s3dx` →
 * `{ key: 10'2"P, revision: 2026 }`; `MILL52-103G (RV).s3dx` → `{ key: 10'3"G, revision: 1 }` (the mould
 * prefix, quick 261221-uix). Throws on a revision mark the rule does not know.
 */
export function millenniumKey(fileName: string): { key: string; revision: number } | null {
  const match = stem(fileName).match(/^(?:MILL\d+[- ])?(\d+)([A-Z]*)(.*)$/);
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
