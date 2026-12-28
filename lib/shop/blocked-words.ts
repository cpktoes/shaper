/**
 * The Community Board Shop's blocked-word filter (Phase 21, R8, D-17, D-25): is this name one a shaper
 * should be asked to change before it is shown to everyone?
 *
 * Pure, and SERVER ONLY. The list in `blocked-words.list.ts` must never reach a browser, so only
 * Server Actions import this file (`blocked-words.test.ts` walks the tree and says so). No React, no
 * browser API, no database.
 *
 * The name is cleaned up, then each word of it is matched whole, so a rude word hiding inside an
 * ordinary one (Classic, Scunthorpe, Spoon, Cockatoo) is left alone while a disguised one (`Sh1t Stick`,
 * `a$$ hat`) is caught. The strongest words are also refused with an ordinary ending on them, and three
 * of them anywhere inside a word (quick 261228-f4z).
 */

import { BLOCKED_WORDS, HONEST_FORMS, STRONG_ANYWHERE, STRONG_WITH_ENDINGS } from "./blocked-words.list";

/** Where the list came from and how it was trimmed, for anything that wants to say so. */
export const BLOCKED_WORD_SOURCE = "LDNOOBW/en, CC-BY-4.0, pruned (D-25)";

/** The number-for-letter tricks undone before matching. */
const LEET: Readonly<Record<string, string>> = {
  "0": "o",
  "1": "i",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
  "@": "a",
  $: "s",
  "!": "i",
};

/** The endings a strong word takes as it is written. */
const ENDINGS_ON_THE_WORD = ["s", "head", "heads", "face", "faces", "faced", "hole", "holes"] as const;

/** The endings that go on a row's other spellings: shitt-er, whor-ing, pussi-es. */
const ENDINGS_ON_A_SPELLING = ["es", "er", "ers", "ed", "y", "ier", "iest", "ing", "in"] as const;

/**
 * The cleaned-up name, before repeated letters are collapsed: NFKD with accents dropped, lowercase,
 * the leet map, everything outside a to z turned into a space, one space between words.
 *
 * Two small rules keep honest names out of trouble. A "!" counts as an "i" only between two
 * characters of a word (`sh!t`), so a name ending in an exclamation mark (`Shit!`) is still read as
 * the word. And a run of digits standing alone is a number, not a disguised word: `717` and `455`
 * (a model number) never read as `tit` and `ass`.
 */
function foldName(value: unknown): string {
  if (typeof value !== "string") return "";
  const lowered = value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
  const inner = lowered.replace(/(?<=[a-z0-9@$])!(?=[a-z0-9@$])/g, "i");
  const words = inner.split(/[^a-z0-9@$]+/).filter((word) => word.length > 0 && !/^[0-9]+$/.test(word));
  return words
    .map((word) => [...word].map((ch) => LEET[ch] ?? ch).join(""))
    .join(" ")
    .replace(/[^a-z]+/g, " ")
    .trim();
}

/** Three or more of one letter in a row become two: `fuuuck` becomes `fuuck`, `ass` stays `ass`. */
function collapseRuns(folded: string): string {
  return folded.replace(/([a-z])\1{2,}/g, "$1$1");
}

/** Every run of one letter becomes one letter, used only against a word that was stretched on purpose. */
function collapseAll(folded: string): string {
  return folded.replace(/([a-z])\1+/g, "$1");
}

/**
 * A name as the filter reads it: lowercase letters a to z in words separated by single spaces, with
 * accents dropped, number-for-letter tricks undone (`0→o 1→i 3→e 4→a 5→s 7→t @→a $→s !→i`) and any
 * letter repeated three or more times cut back to two. Anything that is not a string is the empty
 * string. Exported so the display-name reader can clean a name the same way.
 */
export function normaliseName(value: unknown): string {
  return collapseRuns(foldName(value));
}

/** The list, cleaned the same way as a name: single words in a set, phrases (more than one word) apart. */
function buildIndex(entries: readonly string[]): {
  words: ReadonlySet<string>;
  stretchedWords: ReadonlySet<string>;
  phrases: readonly string[];
} {
  const words = new Set<string>();
  const stretchedWords = new Set<string>();
  const phrases: string[] = [];
  for (const entry of entries) {
    const cleaned = normaliseName(entry);
    if (cleaned === "") continue;
    if (cleaned.includes(" ")) {
      phrases.push(` ${cleaned} `);
    } else {
      words.add(cleaned);
      stretchedWords.add(collapseAll(cleaned));
    }
  }
  return { words, stretchedWords, phrases };
}

/** Every form of the strong words, written out, with the honest ones taken back out. */
function strongForms(): string[] {
  const honest = new Set(HONEST_FORMS);
  return STRONG_WITH_ENDINGS.flatMap(([word, ...spellings]) => [
    word,
    ...ENDINGS_ON_THE_WORD.map((ending) => word + ending),
    ...spellings.flatMap((spelling) => ENDINGS_ON_A_SPELLING.map((ending) => spelling + ending)),
  ]).filter((form) => !honest.has(form));
}

// Both are built once, when the file loads.
const INDEX = buildIndex([...BLOCKED_WORDS, ...strongForms()]);
const SQUEEZED_ANYWHERE = STRONG_ANYWHERE.map(collapseAll);

/**
 * True when a name holds a blocked word or phrase as a whole word, a strong word with an ordinary
 * ending, or one of STRONG_ANYWHERE inside any word. Never throws: a non-string, an empty string and a
 * string of blanks all answer false.
 *
 * A word stretched on purpose (`Shiiit`, `Fuuuuck`) is also tried with every repeat squeezed to one
 * letter; a word that was not stretched is not, so an ordinary word such as `as` or `bob` never
 * collides with an entry squeezed down to match it.
 */
export function isBlockedName(value: unknown): boolean {
  const folded = foldName(value);
  if (folded === "") return false;
  const cleaned = collapseRuns(folded);
  const padded = ` ${cleaned} `;
  for (const phrase of INDEX.phrases) {
    if (padded.includes(phrase)) return true;
  }
  for (const word of folded.split(" ")) {
    const cut = collapseRuns(word);
    if (INDEX.words.has(cut) || STRONG_ANYWHERE.some((strong) => cut.includes(strong))) return true;
    if (/([a-z])\1\1/.test(word)) {
      const squeezed = collapseAll(word);
      if (INDEX.stretchedWords.has(squeezed) || SQUEEZED_ANYWHERE.some((strong) => squeezed.includes(strong))) return true;
    }
  }
  return false;
}
