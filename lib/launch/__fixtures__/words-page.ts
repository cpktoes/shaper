/**
 * Reads the founder's words page for Phase 31, `31-WORDS.md`, for that phase's tests. Every sentence the phase puts in
 * front of a shaper is settled on that page, and each test compares what its screen says with the page's entry of the
 * same key, so a line the founder changes fails a test until the screen follows.
 *
 * The page is found by name anywhere under `.planning/`, because a finished phase moves to the archive.
 *
 * Test-only: it reads files, so no screen may import it. Nothing on the page is smoothed over: a line is handed back
 * character for character. The one thing it takes from the app is the tier table's names, so that no plan name is
 * typed here.
 *
 * The page's shape:
 *
 * - `### KEY · where the line shows`: an entry. The key is capital letters, digits and hyphens.
 * - `> words`: a line of the entry above it; a lone `>` is an empty line of it.
 * - a heading of any level ends the entry before it. Everything else on the page is a note to the founder.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { TIER_NAMES } from "@/lib/entitlements/tier-table";

export const WORDS_PAGE_NAME = "31-WORDS.md";

/** What the page writes where a day, or the email's own link, will stand. */
export const SLOTS = Object.freeze({
  launchDay: "[LAUNCH DAY]",
  lastFreeDay: "[LAST FREE DAY]",
  halfPriceDay: "[HALF PRICE DAY]",
  noticeDay: "[NOTICE DAY]",
  newPrivacyDay: "[NEW PRIVACY DAY]",
  newTermsDay: "[NEW TERMS DAY]",
  unsubscribeLink: "[UNSUBSCRIBE LINK]",
} as const);

const PLANNING = fileURLToPath(new URL("../../../.planning/", import.meta.url));

function findPage(dir: string): string | null {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isFile() && entry.name === WORDS_PAGE_NAME) return path;
    if (entry.isDirectory()) {
      const found = findPage(path);
      if (found) return found;
    }
  }
  return null;
}

function readPage(planning: string): ReadonlyMap<string, string> {
  const path = findPage(planning);
  if (!path) throw new Error(`${WORDS_PAGE_NAME} was not found under .planning`);

  const lines = new Map<string, string[]>();
  let entry: string[] | null = null;
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    if (/^#{1,6} /.test(line)) {
      const key = /^### ([A-Z0-9-]+) · /.exec(line)?.[1];
      entry = null;
      if (key === undefined) continue;
      if (lines.has(key)) throw new Error(`${WORDS_PAGE_NAME} holds the entry ${key} twice`);
      lines.set(key, (entry = []));
    } else if (entry && line.startsWith(">")) {
      entry.push(line.replace(/^> ?/, ""));
    }
  }

  const words = new Map<string, string>();
  for (const [key, quoted] of lines) {
    if (quoted.length === 0) throw new Error(`${WORDS_PAGE_NAME} has no quoted line under the entry ${key}`);
    words.set(key, quoted.join("\n"));
  }
  return words;
}

let kept: ReadonlyMap<string, string> | null = null;

/**
 * Every entry of the page: its key, and its words with the lines joined by line breaks. Read once and kept. It throws,
 * naming the file, when the page is missing, when a key is there twice, or when an entry has no quoted line. (Only the
 * reader's own test hands it another folder.)
 */
export function phase31Words(planning?: string): ReadonlyMap<string, string> {
  if (planning !== undefined) return readPage(planning);
  return (kept ??= readPage(PLANNING));
}

/** One entry's words, by its key. Throws, naming the key, when the page has no such entry. */
export function wordsOf(key: string): string {
  const words = phase31Words().get(key);
  if (words === undefined) throw new Error(`${WORDS_PAGE_NAME} has no entry ${key}`);
  return words;
}

/**
 * The forms a plan's name may stand in (D-01), then a bare name, which is the break: the first five are the list forms,
 * the sixth a name with "plan" or "Plan" after it, and only the last is captured.
 */
const PLAN_NAMES = (() => {
  const { free, low, high } = TIER_NAMES;
  const any = `(?:${free}|${low}|${high})`;
  const forms = [
    `${low} and ${high} plans`,
    `${low} or ${high} plan`,
    `${free} and ${low} plans`,
    `${free} or ${low} plan`,
    `three plans: ${free}, ${low} and ${high}`,
    `${any} [Pp]lan`,
    `(${any})`,
  ];
  // A space in a form is any run of white space, so a line that breaks inside one still reads the same.
  return new RegExp(`\\b(?:${forms.join("|").replaceAll(" ", "\\s+")})\\b`, "g");
})();

/** Every place in a text where a plan's name stands without "plan" after it, each as the name and the words around it. */
export function planNameRuleBreaks(text: string): string[] {
  return [...text.matchAll(PLAN_NAMES)]
    .filter((match) => match[1] !== undefined)
    .map((match) => text.slice(Math.max(0, match.index - 20), match.index + match[0].length + 20));
}

/**
 * Words no text of Phase 31 may hold: the old rule for a plan bought in the free month (it was paid for that day, and
 * the rest of the free month was given up; the founder overturned it on 2026-12-29), and a payment window's old line
 * naming a seller.
 */
export const FORBIDDEN_PHRASES: readonly string[] = [
  "you pay today",
  "start paying now",
  "free month ends today",
  "free month ends that day",
  "free month ends at once",
  "free month ends right away",
  "free month ends when you pay",
  "free month ends the day you",
  "ends your free month",
  "ends the free month",
  "rest of your free month",
  "rest of the free month",
  "sold by",
];

/** The forbidden phrases a text holds, whatever their case and wherever its lines break. */
export function forbiddenPhrasesIn(text: string): string[] {
  const plain = text.toLowerCase().replace(/\s+/g, " ");
  return FORBIDDEN_PHRASES.filter((phrase) => plain.includes(phrase));
}
