import { expect, test, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { UnitsSystem } from "../../lib/geometry/units";
import { dismissChrome, openOnToolBoard, openSummaryForPrint, toolBoards, type ToolBoard } from "./sheets-boards";

/** The shaper's "Include Rail Band Instructions in Print" preference, as the app stores it in the browser. */
const PRINT_RAIL_INSTRUCTIONS_STORAGE_KEY = "shaper-print-rail-instructions";

/**
 * Today's printed page beside the new PDF's page, in one picture (quick 261202-v6c, S-09).
 *
 * For a board: (a) TODAY — SUMMARY's own print saved with `page.pdf`, as Letter and as A4, the way
 * `e2e/summary-logo.spec.ts` saves it (background graphics on, so the spine's shade shows); (b) NEW — the preview page
 * `/design/summary/pdf-pages` for the same board with Print PDF pressed and the print frame's PDF read back. Each PDF is split
 * into pages, every page drawn at the same dots per millimetre, and one picture per page is composed: today on Letter, today on
 * A4, the new PDF, side by side at one scale, a caption over each.
 *
 *     SHEETS_NN=01 SHEETS_BOARDS=shortboard-flat:imperial,quad:metric SHEETS_FIRST_NEW_PAGE=2 \
 *       PW_PORT=3141 npx playwright test -c e2e/tools/playwright.sheets.config.ts compare.sheets.ts
 *
 * - `SHEETS_NN` — the plan's number, the picture's first two characters (default 01).
 * - `SHEETS_BOARDS` — `board:system` pairs from `sheets-boards.ts` (default: the Shortboard and the quad, Imperial).
 * - `SHEETS_FIRST_NEW_PAGE` — which printed page the new PDF's first page is (2 while only page 2 is built; 1 once page 1 is).
 * - `SHEETS_PAGES` — only write the pictures for these printed pages, e.g. `3,4,5` (default: every page the new PDF has).
 * - `SHEETS_UNTICK` — with a board whose Rail Band Instructions are ticked: untick these plan/side lines first (`;`-separated names,
 *   e.g. `Deck Mark 3;Rail Mark 1`) on today's SUMMARY, and read the new PDF from the same window (a client-side step to the preview
 *   page, so the session's ticks carry across, as they do between RAILS and SUMMARY). The pictures are named `...-unticked-pageN`.
 * - `SHEETS_OUT` — where the pictures go (default: the plan folder's `pictures/`).
 *
 * The PDF splitting and drawing is a small helper outside the repository (pypdf for the pages, `sips` for the pictures),
 * kept as `pictures/shoot-source-NN.tar.gz` beside the pictures it made.
 */

const PLAN_FOLDER = join(__dirname, "../../.planning/quick/261202-v6c-summary-s-order-form-prints-as-a-pdf-and");
const NN = process.env.SHEETS_NN ?? "01";
const FIRST_NEW_PAGE = Number(process.env.SHEETS_FIRST_NEW_PAGE ?? 2);
/** The printed pages to make pictures of, or every page when unset. */
const ONLY_PAGES = process.env.SHEETS_PAGES?.split(",").map(Number);
/** Plan/side lines to untick before shooting, or none. */
const UNTICK = (process.env.SHEETS_UNTICK ?? "").split(";").filter((name) => name.length > 0);
const OUT = process.env.SHEETS_OUT ?? join(PLAN_FOLDER, "pictures");
/** Where the page-splitting helper lives (outside the repository). */
const HELPER = process.env.SHEETS_HELPER ?? join(tmpdir(), "sheets-shoot", "split_scale.py");
/** Every page is drawn at this many times its size in points (sips draws a PDF at 72 dots per inch). */
const SCALE = 1.5;

const wanted: { name: string; system: UnitsSystem }[] = (process.env.SHEETS_BOARDS ?? "shortboard-flat:imperial,shortboard-flat:metric,quad:imperial")
  .split(",")
  .map((pair) => {
    const [name, system] = pair.split(":");
    return { name, system: system as UnitsSystem };
  });

/** A PDF's pages as PNG files: split, scaled, drawn. Returns the pictures in page order. */
function rasterise(pdfPath: string, folder: string): string[] {
  mkdirSync(folder, { recursive: true });
  const pages = Number(execFileSync("python3", [HELPER, pdfPath, folder, String(SCALE)]).toString().trim());
  const pictures: string[] = [];
  for (let i = 1; i <= pages; i++) {
    const png = join(folder, `p${i}.png`);
    execFileSync("sips", ["-s", "format", "png", join(folder, `p${i}.pdf`), "--out", png], { stdio: "ignore" });
    pictures.push(png);
  }
  return pictures;
}

/** The PDF SUMMARY prints today, on a paper. */
async function todaysPdf(page: Page, format: "Letter" | "A4"): Promise<Buffer> {
  return page.pdf({ format, printBackground: true });
}

/** The new PDF: the preview page's Print PDF pressed, the print frame's file read back. */
async function newPdf(page: Page): Promise<Buffer> {
  await page.getByRole("button", { name: /^Print PDF$/ }).click();
  const frame = page.locator("iframe[data-print-pdf]");
  await expect(frame).toHaveCount(1, { timeout: 60_000 });
  const base64 = await frame.evaluate(async (el) => {
    const bytes = new Uint8Array(await (await fetch((el as HTMLIFrameElement).src)).arrayBuffer());
    let binary = "";
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(binary);
  });
  return Buffer.from(base64, "base64");
}

const dataUri = (path: string) => `data:image/png;base64,${readFileSync(path).toString("base64")}`;

async function compose(page: Page, panels: { caption: string; png: string }[], out: string) {
  const html = `<body style="margin:0;background:#8a8f98;font:600 22px Helvetica,Arial,sans-serif;color:#fff">
    <div style="display:flex;gap:24px;padding:24px;align-items:flex-start">${panels
      .map(
        (p) => `<figure style="margin:0"><div style="padding:0 0 10px">${p.caption}</div><img src="${dataUri(p.png)}" style="display:block;background:#fff"></figure>`,
      )
      .join("")}</div></body>`;
  await page.setViewportSize({ width: 3200, height: 1500 });
  await page.setContent(html);
  await page.locator("img").last().evaluate((img) => (img as HTMLImageElement).decode());
  await page.screenshot({ path: out, fullPage: true });
}

test.describe("today's printed page beside the new PDF's", () => {
  test.beforeEach(async ({ page }) => {
    await dismissChrome(page);
  });

  for (const { name, system } of wanted) {
    test(`${name} (${system})`, async ({ page, browser }) => {
      const entry: ToolBoard | undefined = toolBoards().find((b) => b.name === name);
      if (!entry) throw new Error(`no board named ${name} in sheets-boards.ts`);
      const scratch = mkdtempSync(join(tmpdir(), `sheets-${name}-${system}-`));

      // TODAY: SUMMARY's own print, Letter and A4.
      await openSummaryForPrint(page, entry, system);
      for (const label of UNTICK) {
        await page.locator("[data-print-hide]").getByText(label, { exact: true }).click();
      }
      const letter = join(scratch, "letter.pdf");
      const a4 = join(scratch, "a4.pdf");
      writeFileSync(letter, await todaysPdf(page, "Letter"));
      writeFileSync(a4, await todaysPdf(page, "A4"));

      // NEW: the preview page for the same board (a second page, so the first one's print media is not carried over). The
      // Rail Band Instructions tick is the shared preference, so a board that ticks it gets it in that window too.
      const created = join(scratch, "new.pdf");
      if (UNTICK.length > 0) {
        // Today's window carries the session's ticks; step to the preview page client-side so the new pages read the same ticks.
        await page.evaluate(() => (window as unknown as { next: { router: { push: (href: string) => void } } }).next.router.push("/design/summary/pdf-pages"));
        await expect(page.locator("svg[data-sheet-page]").first()).toBeVisible({ timeout: 60_000 });
        await expect(page.locator('svg[data-sheet-page] [data-sheet-part="rail-figure-key-name"]')).toHaveCount(9 - UNTICK.length, { timeout: 60_000 });
        writeFileSync(created, await newPdf(page));
      } else {
        const fresh = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
        await dismissChrome(fresh);
        if (entry.instructions) await fresh.addInitScript((key) => window.localStorage.setItem(key, "true"), PRINT_RAIL_INSTRUCTIONS_STORAGE_KEY);
        await openOnToolBoard(fresh, entry, system, "/design/summary/pdf-pages");
        await expect(fresh.locator("svg[data-sheet-page]").first()).toBeVisible();
        writeFileSync(created, await newPdf(fresh));
        await fresh.context().close();
      }

      const todayLetter = rasterise(letter, join(scratch, "letter"));
      const todayA4 = rasterise(a4, join(scratch, "a4"));
      const fromNew = rasterise(created, join(scratch, "new"));
      expect(fromNew.length).toBeGreaterThan(0);

      mkdirSync(OUT, { recursive: true });
      for (let i = 0; i < fromNew.length; i++) {
        const pageNumber = FIRST_NEW_PAGE + i;
        if (ONLY_PAGES && !ONLY_PAGES.includes(pageNumber)) continue;
        const out = join(OUT, `${NN}-${name}-${system}${UNTICK.length > 0 ? "-unticked" : ""}-page${pageNumber}.png`);
        await compose(
          page,
          [
            { caption: `Today, printed on Letter — page ${pageNumber}`, png: todayLetter[pageNumber - 1] },
            { caption: `Today, printed on A4 — page ${pageNumber}`, png: todayA4[pageNumber - 1] },
            { caption: `The new PDF — page ${pageNumber}`, png: fromNew[i] },
          ],
          out,
        );
        expect(readdirSync(OUT)).toContain(`${NN}-${name}-${system}${UNTICK.length > 0 ? "-unticked" : ""}-page${pageNumber}.png`);
      }
    });
  }
});
