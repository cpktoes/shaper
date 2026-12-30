import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { SELLER_COPY } from "../../lib/billing/seller-line";

/**
 * Production-build proof (Phase 30, D-19; T-30-54) that runs against a real `next build`: the seller's name and address
 * stay on the server until a payment window asks for them.
 *
 * `lib/billing/seller-source.test.ts` proves it on the source: one server file reads the two settings, and only the
 * billing actions load that file. This spec proves it on what was built. No file a browser can download names either
 * setting, so the code that reads them was built into the server's files alone, and no page's own HTML holds the block
 * the two are drawn in.
 *
 * The suite that runs this gives its server neither setting and keeps payment closed (`playwright.prod.config.ts`), so
 * no name and no address can show here and none is needed. The settings' names are put together below, so that this file
 * never holds one beside a value.
 */
const SETTING_STEM = ["SHAPER", "SELLER", ""].join("_");
const SETTINGS = [`${SETTING_STEM}NAME`, `${SETTING_STEM}ADDRESS`];

/** What the window's block is marked with, and each line in it (`components/billing/agreement-window.tsx`). */
const BLOCK_MARK = "data-agreement-seller";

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

/** The fixed words around what a sentence is handed: the sentence is built with a mark in each gap and cut at the marks. */
function fixedWords(build: (...gaps: string[]) => string, gaps: number): string[] {
  const mark = "[gap]";
  return build(...Array.from({ length: gaps }, () => mark))
    .split(mark)
    .filter((piece) => piece.trim().length > 3);
}

test.describe("the seller's name and address on the built site (production build)", () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the built files and the pages' own HTML are the same for every device; read them once");
  });

  test("no file a browser can download names either setting, and the search can see the words around them", ({}, testInfo) => {
    test.setTimeout(120_000);
    const root = path.dirname(testInfo.config.configFile ?? path.join(process.cwd(), "playwright.prod.config.ts"));
    const browserFiles = filesUnder(path.join(root, ".next", "static"), [".js", ".mjs", ".map", ".json", ".txt", ".html"]);
    const serverFiles = filesUnder(path.join(root, ".next", "server"), [".js", ".mjs", ".cjs"]);
    expect(browserFiles.length).toBeGreaterThan(10);
    expect(serverFiles.length).toBeGreaterThan(10);
    const textOf = (files: readonly string[]) => files.map((file) => ({ file: path.relative(root, file), text: plain(readFileSync(file, "utf8")) }));
    const inBrowser = textOf(browserFiles);
    const onServer = textOf(serverFiles);
    const holding = (files: typeof inBrowser, words: string) => files.filter(({ text }) => text.includes(words)).map(({ file }) => file);

    // The control: the window's own words around the name and the address are in a file the browser loads. Were they not
    // found, finding no setting below would mean nothing.
    const around = [SELLER_COPY.notSet, ...fixedWords(SELLER_COPY.soldBy, 2), ...fixedWords(SELLER_COPY.byEmail, 1)];
    expect(around.length).toBeGreaterThanOrEqual(3);
    for (const words of around) expect(holding(inBrowser, words).length, `${JSON.stringify(words)} in the browser's files`).toBeGreaterThan(0);

    for (const setting of SETTINGS) {
      // The server reads it, so the name is one a built file keeps and this search can find.
      expect(holding(onServer, setting).length, `${setting} in the server's built files`).toBeGreaterThan(0);
      expect(holding(inBrowser, setting), `${setting} is named in a file the browser downloads`).toEqual([]);
    }
    console.log(`seller line: ${browserFiles.length} browser files and ${serverFiles.length} server files read`);
  });

  test("the HTML of the home page, the pricing page and the terms page holds no seller's block", async ({ request }) => {
    test.setTimeout(120_000);
    for (const [address, status] of [
      ["/", 200],
      // Payment is closed in this suite, and so is the pricing page: what is read is the page that says so.
      ["/pricing", 404],
      ["/terms", 200],
    ] as const) {
      const answer = await request.get(address, { timeout: 60_000 });
      expect(answer.status(), address).toBe(status);
      // A page writes an apostrophe as a code; put it back, so the words below can be found if they are there.
      const html = plain((await answer.text()).replace(/&#(?:x27|39);/g, "'"));
      // A whole page of the app's own came back.
      expect(html, address).toContain("</html>");
      expect(html.length, address).toBeGreaterThan(1_000);
      for (const mark of [BLOCK_MARK, ...SETTINGS]) expect(html, `${address} holds ${mark}`).not.toContain(mark);
      for (const words of [...fixedWords(SELLER_COPY.soldBy, 2), SELLER_COPY.notSet]) expect(html, `${address} says ${JSON.stringify(words)}`).not.toContain(words);
    }
  });
});
