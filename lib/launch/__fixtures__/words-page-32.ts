/**
 * Reads the founder's words page for Phase 32, `32-WORDS.md`, for that phase's tests, as `words-page.ts` beside it reads
 * Phase 31's: the same shape, found by name anywhere under `.planning/`, and handed back character for character.
 *
 * - `### KEY · where the line shows`: an entry. The key is capital letters, digits and hyphens.
 * - `> words`: a line of the entry above it.
 * - a heading of any level ends the entry before it. Everything else on the page is a note to the founder.
 *
 * Test-only: it reads files, so no screen may import it.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const WORDS_PAGE_32_NAME = "32-WORDS.md";

const PLANNING = fileURLToPath(new URL("../../../.planning/", import.meta.url));

function findPage(dir: string): string | null {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isFile() && entry.name === WORDS_PAGE_32_NAME) return path;
    const found = entry.isDirectory() ? findPage(path) : null;
    if (found) return found;
  }
  return null;
}

/** A page's text as its entries, in order. It throws for a key that is there twice and for an entry with no quoted line. */
export function entriesOf(page: string): ReadonlyMap<string, string> {
  const lines = new Map<string, string[]>();
  let entry: string[] | null = null;
  for (const line of page.split(/\r?\n/)) {
    if (/^#{1,6} /.test(line)) {
      const key = /^### ([A-Z0-9-]+) · /.exec(line)?.[1];
      entry = null;
      if (key === undefined) continue;
      if (lines.has(key)) throw new Error(`${WORDS_PAGE_32_NAME} holds the entry ${key} twice`);
      lines.set(key, (entry = []));
    } else if (entry && line.startsWith(">")) {
      entry.push(line.replace(/^> ?/, ""));
    }
  }
  const words = new Map<string, string>();
  for (const [key, quoted] of lines) {
    if (quoted.length === 0) throw new Error(`${WORDS_PAGE_32_NAME} has no quoted line under the entry ${key}`);
    words.set(key, quoted.join("\n"));
  }
  return words;
}

let kept: ReadonlyMap<string, string> | null = null;

/** Every entry of the page, by its key. Read once and kept. It throws, naming the file, when the page is missing. */
export function phase32Words(): ReadonlyMap<string, string> {
  if (kept !== null) return kept;
  const path = findPage(PLANNING);
  if (path === null) throw new Error(`${WORDS_PAGE_32_NAME} was not found under .planning`);
  return (kept = entriesOf(readFileSync(path, "utf8")));
}

/** One entry's words, by its key. Throws, naming the key, when the page has no such entry. */
export function wordsOf32(key: string): string {
  const words = phase32Words().get(key);
  if (words === undefined) throw new Error(`${WORDS_PAGE_32_NAME} has no entry ${key}`);
  return words;
}
