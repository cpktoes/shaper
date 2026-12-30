import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type TestInfo } from "@playwright/test";
import { OFFERED_PLANS, agreementWords } from "../../lib/billing/billing-copy";
import { LEGAL_DOCUMENTS, termsEffectiveDay } from "../../lib/legal/documents";

/**
 * Production-build proof (Phase 30, D-17; T-30-52, T-30-53) that runs against a real `next build`: the Terms page's own
 * file goes with every page a plan can be sold from, and none of its text goes to a browser.
 *
 * Both payment windows name the Terms by the day on their Effective date line, and the server reads that day from
 * `content/legal/terms.md` under whichever page the shaper pressed Choose on. On this machine the file is always on the
 * disk, so a page that forgot it would still work here and fail only on the live site. What can be read here is the
 * build's own list of the files that travel with each page: `page.js.nft.json` beside the page's built code, whose
 * paths are written from the folder the list is in.
 *
 * A page with no list, or a list without the file, fails by the page's name. That never means "weaken the check": it
 * means no plan could be sold from that page on the live site.
 */

/** The pages looked at, by their built folder under `.next/server/app`: the pricing page, the home page and one design page. */
const PAGES = [
  { name: "the pricing page", built: "pricing" },
  { name: "the home page", built: "" },
  { name: "a design page (TEMPLATE)", built: "design/outline" },
] as const;

/** The checkout this run was started from. */
function rootOf(testInfo: TestInfo): string {
  return path.dirname(testInfo.config.configFile ?? path.join(process.cwd(), "playwright.prod.config.ts"));
}

/** Every file under a folder, however deep, whose name ends one of these ways. */
function filesUnder(dir: string, endings: readonly string[]): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...filesUnder(full, endings));
    else if (entry.isFile() && endings.some((ending) => entry.name.endsWith(ending))) found.push(full);
  }
  return found;
}

/** A text as it can be compared inside built code, where an apostrophe may be written with a backslash before it. */
const plain = (text: string) => text.replace(/\\(['"`])/g, "$1");

/**
 * One long sentence from the middle of the Terms, taken from the file at the time of the run, so new Terms bring a new
 * sentence and nothing here has to change. It is a run of plain words: no heading, no list, and nothing the page's own
 * marks (bold, links) would break up.
 */
function sentenceFromTheMiddle(terms: string): string {
  const sentences = terms
    .split("\n")
    .filter((line) => /^[A-Z]/.test(line) && !/^Effective date:/i.test(line))
    .flatMap((line) => line.split(/(?<=\.)\s+/))
    .map((sentence) => sentence.trim())
    // Plain letters alone: a long dash or a curly mark may be written another way in built code, and would hide the sentence.
    .filter((sentence) => sentence.length >= 60 && /^[\x20-\x7E]+$/.test(sentence) && !/[*_[\]()#`"\\<>]/.test(sentence));
  return sentences[Math.floor(sentences.length / 2)] ?? "";
}

test.describe("the Terms' day on the built site (production build)", () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the built files are the same for every device; read them once");
  });

  test("the Terms file travels with the pricing page, the home page and a design page", ({}, testInfo) => {
    const root = rootOf(testInfo);
    const terms = path.join(root, LEGAL_DOCUMENTS.terms.file);
    // The file itself is there and its day can be read, or being packed would prove nothing.
    expect(termsEffectiveDay(readFileSync(terms, "utf8"))).not.toBeNull();

    const wrong: string[] = [];
    for (const { name, built } of PAGES) {
      const list = path.join(root, ".next", "server", "app", built, "page.js.nft.json");
      if (!existsSync(list)) {
        wrong.push(`${name}: the build wrote no list of packed files (${path.relative(root, list)})`);
        continue;
      }
      const { files } = JSON.parse(readFileSync(list, "utf8")) as { files: string[] };
      // The list is a real one: the server's own code is in it.
      expect(files.length, `${name}'s list of packed files`).toBeGreaterThan(10);
      const packed = files.map((file) => path.resolve(path.dirname(list), file));
      console.log(`terms day: ${name} packs ${files.length} files, the Terms ${packed.includes(terms) ? "among them" : "NOT among them"}`);
      if (!packed.includes(terms)) wrong.push(`${name}: the Terms file is not packed with it (${path.relative(root, list)})`);
    }
    expect(wrong).toEqual([]);
  });

  test("no file a browser can download carries the Terms, and the search can see a sentence when one is there", ({}, testInfo) => {
    test.setTimeout(120_000);
    const root = rootOf(testInfo);
    const terms = readFileSync(path.join(root, LEGAL_DOCUMENTS.terms.file), "utf8");
    const browserFiles = filesUnder(path.join(root, ".next", "static"), [".js", ".mjs", ".map", ".json", ".txt", ".html", ".css"]);
    expect(browserFiles.length).toBeGreaterThan(10);
    const browserText = browserFiles.map((file) => ({ file: path.relative(root, file), text: plain(readFileSync(file, "utf8")) }));
    const holding = (words: string) => browserText.filter(({ text }) => text.includes(words)).map(({ file }) => file);

    // The control. The window's line about the Terms is built in the browser from fixed words around their day, so those
    // words are in a file the browser loads. Were they not found, finding no Terms below would mean nothing.
    const day = termsEffectiveDay(terms)!;
    const { after } = agreementWords(OFFERED_PLANS[0].lookupKey, day)!.terms;
    const pieces = after.split(day);
    expect(pieces, "the window's line about the Terms holds its day once").toHaveLength(2);
    for (const piece of pieces) {
      expect(piece.trim().length, "a fixed piece of the window's line").toBeGreaterThan(3);
      expect(holding(piece).length, `${JSON.stringify(piece)}, a fixed piece of the window's line, in the browser's files`).toBeGreaterThan(0);
    }

    // A sentence of the Terms themselves, in one stretch as the file has it.
    const sentence = sentenceFromTheMiddle(terms);
    expect(sentence.length, "a long sentence from the middle of the Terms").toBeGreaterThanOrEqual(60);
    expect(terms).toContain(sentence);
    console.log(`terms day: ${browserFiles.length} browser files read for a sentence of ${sentence.length} letters`);
    expect(holding(sentence), "a file the browser downloads carries the Terms").toEqual([]);
  });
});
