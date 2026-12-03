import { expect, type Locator, type Page } from "@playwright/test";

/**
 * The one way every SUMMARY browser test reads the order form (quick 261202-v6c, plan 08).
 *
 * SUMMARY draws the order form as the very pages that print: one `svg[data-sheet-page]` per page, stacked, each drawn from the
 * same description the PDF is built from. Every piece of text, rule, box or picture on a page carries a `data-sheet-part`
 * name (`shaper-blank`, `planing-cell`, `bottom-depths-cell` ...), so a test asks "what does this part say" instead of hunting
 * through a layout. Text parts also carry `data-sheet-width-mm`, the width the page measured for them.
 *
 * The PDF Print Order Form builds goes down a computer's invisible print frame (`iframe[data-print-pdf]`); the helpers here
 * read its bytes back as latin1 text. Page objects, links and pictures are greppable in it; words are not (the font is embedded
 * as glyph numbers), so words are asserted on the pages and the PDF is used for counts, links and pictures.
 */

/** Every page SUMMARY draws, in order. */
export const PAGES = "svg[data-sheet-page]";

/** The address every page's mark links to. */
export const SITE_LINK = "https://www.ShaperAssistant.com";

/** The Print Order Form button, in either of its two labels. */
export const PRINT_BUTTON = { name: /^Print Order Form$|^Preparing/ };

export function sheetPages(page: Page): Locator {
  return page.locator(PAGES);
}

/** Whitespace folded to single spaces, a non-breaking one included. */
export function clean(text: string | null | undefined): string {
  return (text ?? "").replace(/[\s ]+/g, " ").trim();
}

/** Every element on a page carrying this part name. */
export function partsOn(sheet: Locator, part: string): Locator {
  return sheet.locator(`[data-sheet-part="${part}"]`);
}

/** The words of every text part with this name on a page, in drawing order, whitespace folded. */
export async function partTexts(sheet: Locator, part: string): Promise<string[]> {
  return partsOn(sheet, part).evaluateAll((els) => els.map((el) => (el.textContent ?? "").replace(/[\s ]+/g, " ").trim()));
}

/** The words of the one text part with this name on a page; fails when there is not exactly one. */
export async function partText(sheet: Locator, part: string): Promise<string> {
  const texts = await partTexts(sheet, part);
  if (texts.length !== 1) throw new Error(`expected one "${part}" on the page, found ${texts.length}`);
  return texts[0];
}

/** What a page's foot says, as drawn: its title (in capitals, as the page mark prints it), and `· Page N of M`. */
export async function pageMarkOf(sheet: Locator): Promise<{ title: string; page: string }> {
  return { title: await partText(sheet, "page-mark-title"), page: await partText(sheet, "page-mark-page") };
}

/** What a page's foot must say for a page of this title, numbered `n` of `of`. */
export function expectedMark(title: string, n: number, of: number): { title: string; page: string } {
  return { title: title.toUpperCase(), page: `· Page ${n} of ${of}` };
}

/** The title and number in every page's `aria-label` (`Page 2 of 3 — Shaper Reference`), in page order. */
export async function pageLabels(page: Page): Promise<string[]> {
  return sheetPages(page).evaluateAll((els) => els.map((el) => el.getAttribute("aria-label") ?? ""));
}

/**
 * Rows of a table drawn on a page: the heading words, and the cells row by row. A table's heading may wrap to two lines, so its
 * headings are returned as drawn pieces; the rows are cut every `columns` cells (the station cell first, then the others), which
 * is the order the page description draws them in.
 */
export async function tableRows(sheet: Locator, tablePart: "bottom-depths" | "bottom-marks", columns: number): Promise<string[][]> {
  const station = await partTexts(sheet, `${tablePart}-station`);
  const cells = await partTexts(sheet, `${tablePart}-cell`);
  const perRow = columns - 1;
  expect(cells.length, `${tablePart}: cells are a whole number of rows`).toBe(station.length * perRow);
  return station.map((label, r) => [label, ...cells.slice(r * perRow, (r + 1) * perRow)]);
}

/** The PDF the computer's print frame holds, as latin1 text. The old frame is dropped first, so the bytes are this press's own. */
export async function printedPdf(page: Page): Promise<string> {
  await page.evaluate(() => document.querySelectorAll("iframe[data-print-pdf]").forEach((frame) => frame.remove()));
  await page.getByRole("button", PRINT_BUTTON).click();
  const frame = page.locator("iframe[data-print-pdf]");
  await expect(frame).toHaveCount(1, { timeout: 60_000 });
  return frame.evaluate(async (el) => {
    const bytes = new Uint8Array(await (await fetch((el as HTMLIFrameElement).src)).arrayBuffer());
    return new TextDecoder("latin1").decode(bytes);
  });
}

/** How many pages a PDF holds. */
export function pdfPageCount(pdf: string): number {
  return pdf.match(/\/Type \/Page\b(?!s)/g)?.length ?? 0;
}

/** The address of every link in a PDF, in file order. */
export function pdfLinks(pdf: string): string[] {
  return [...pdf.matchAll(/\/URI \(([^)]*)\)/g)].map((m) => m[1]);
}

/** Ticks or unticks "Include Rail Band Instructions in Print" before the page loads, the way both boxes keep it. */
export async function instructionsPreference(page: Page, ticked: boolean): Promise<void> {
  await page.addInitScript((value) => window.localStorage.setItem("shaper-print-rail-instructions", value), ticked ? "true" : "false");
}

/** Keeps the one-time sign-in banner and toolbar tip off the page. */
export async function dismissChrome(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.sessionStorage.setItem("shaper-sign-in-banner-dismissed", "true");
    window.localStorage.setItem("shaper-toolbar-tip-dismissed", "true");
  });
}
