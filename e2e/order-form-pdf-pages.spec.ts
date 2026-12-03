import { expect, test, type Browser, type Page } from "@playwright/test";
import { formatDimBare, formatLength } from "../lib/geometry/measure-display";
import type { UnitsSystem } from "../lib/geometry/units";
import { openOnToolBoard, openSummaryForPrint, toolBoards, type ToolBoard } from "./tools/sheets-boards";

/**
 * The printed order form's own pages, on the temporary preview page `/design/summary/pdf-pages` (quick 261202-v6c).
 *
 * Proves, in a real browser: the page is drawn on screen from the description the PDF is drawn from, a word is as wide on
 * screen as the description says it is (so the screen and the paper agree), and Print PDF goes down each device's own
 * path — an invisible print frame on a computer, a tab holding the PDF on an iPhone (never the browser's own print, which
 * a Home Screen app ignores), a download on Android.
 */

const PAGE = "/design/summary/pdf-pages";
const PRINT_BUTTON = { name: /^Print PDF$|^Preparing/ };

/** Waits for the page's own Inter to load (the four weights), so widths are measured in the real face. */
async function fontsReady(page: Page) {
  await page.evaluate(async () => {
    await Promise.all(
      [400, 500, 700, 800].map((weight) => document.fonts.load(`${weight} 16px "Sheet Inter"`)),
    );
    await document.fonts.ready;
  });
}

test.describe("the order form's printed pages", () => {
  test("the preview shows two pages, page 1 the order form and page 2 the shaper's reference", async ({ page }) => {
    await page.goto(PAGE);
    const pages = page.locator("svg[data-sheet-page]");
    await expect(pages).toHaveCount(2);
    await expect(pages.nth(0)).toHaveAttribute("aria-label", /Page 1 of 2 — Custom Surfboard Order/);
    await expect(pages.nth(1)).toHaveAttribute("aria-label", /Page 2 of 2 — Shaper Reference/);
    await expect(pages.nth(0).locator('[data-sheet-part="page-mark-title"]')).toHaveText("CUSTOM SURFBOARD ORDER");
    await expect(pages.nth(0).locator('[data-sheet-part="page-mark-page"]')).toHaveText("· Page 1 of 2");
    await expect(pages.nth(0).locator("a")).toHaveCount(1);
  });

  test("page 2 is drawn from the description: border, strip and page mark", async ({ page }) => {
    await page.goto(PAGE);
    const sheet = page.locator("svg[data-sheet-page]").nth(1);
    await expect(sheet).toBeVisible();
    await expect(sheet).toHaveAttribute("aria-label", /Page 2 of 2 — Shaper Reference/);
    await fontsReady(page);

    const strip = sheet.locator('[data-sheet-part="strip-name"]');
    await expect(strip).toHaveText("Unnamed board");
    // The figures are the words module's line: four figures joined with a middle dot, litres last.
    await expect(sheet.locator('[data-sheet-part="strip-figures"]')).toHaveText(/ · .* · .* · \d+\.\d L$/);
    await expect(sheet.locator('[data-sheet-part="page-mark-title"]')).toHaveText("SHAPER REFERENCE");
    await expect(sheet.locator('[data-sheet-part="page-mark-page"]')).toHaveText("· Page 2 of 2");
    const link = sheet.locator("a");
    await expect(link).toHaveCount(1);
    await expect(link).toHaveAttribute("href", "https://www.ShaperAssistant.com");
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  test("every text is as wide on screen as the description says, within half a percent", async ({ page }) => {
    await page.goto(PAGE);
    await expect(page.locator("svg[data-sheet-page]").first()).toBeVisible();
    await fontsReady(page);
    const rows = await page.evaluate(() =>
      [...document.querySelectorAll<SVGTextElement>("svg[data-sheet-page] text[data-sheet-text]")].map((el) => {
        // From the first letter's start to the last letter's end, as the browser actually laid the letters out. (Not
        // getComputedTextLength: WebKit leaves the tracking out of that figure although it draws it. And Chromium counts
        // the tracking after the last letter, WebKit does not — so a run is allowed either figure below.)
        const first = el.getStartPositionOfChar(0);
        const last = el.getEndPositionOfChar(el.getNumberOfChars() - 1);
        return {
          text: el.textContent,
          measured: Math.hypot(last.x - first.x, last.y - first.y),
          expected: Number(el.dataset.sheetWidthMm),
          withTrailing: Number(el.dataset.sheetWidthMm) + Number(el.dataset.sheetTrackingMm),
        };
      }),
    );
    expect(rows.length).toBeGreaterThanOrEqual(5);
    // A run under 3 mm (the one non-breaking space that keeps PLANING's caption row tall) is under the browser's own
    // 1/64-unit rounding of a letter's position, which is more than half a percent of it.
    for (const row of rows.filter((r) => r.expected >= 3)) {
      const off = Math.min(Math.abs(row.measured - row.expected), Math.abs(row.measured - row.withTrailing)) / row.expected;
      expect(off, `${row.text}: ${row.measured} on screen against ${row.expected} described`).toBeLessThanOrEqual(0.005);
    }
  });

  test("Print PDF goes down this device's own path", async ({ page }, testInfo) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __printCalls: number; __blobs: Blob[] };
      w.__printCalls = 0;
      w.__blobs = [];
      window.print = () => {
        w.__printCalls += 1;
      };
      const original = URL.createObjectURL.bind(URL);
      URL.createObjectURL = (object: Blob | MediaSource) => {
        if (object instanceof Blob) w.__blobs.push(object);
        return original(object);
      };
    });
    await page.goto(PAGE);
    const button = page.getByRole("button", PRINT_BUTTON);
    await expect(button).toBeVisible();
    await expect(button).toHaveText("Print PDF");

    if (testInfo.project.name === "android") {
      // Android cannot show a PDF in a tab, so it downloads and prints from the phone's own viewer.
      const [download] = await Promise.all([page.waitForEvent("download"), button.click()]);
      expect(download.suggestedFilename()).toMatch(/-order-form\.pdf$/);
    } else if (testInfo.project.name === "iphone") {
      const [tab] = await Promise.all([page.waitForEvent("popup"), button.click()]);
      await expect.poll(() => tab.url(), { message: "the PDF opens in a tab to print from" }).toMatch(/^blob:/);
      const blobs = await page.evaluate(async () => {
        const recorded = (window as unknown as { __blobs: Blob[] }).__blobs;
        return Promise.all(recorded.map(async (blob) => ({ type: blob.type, head: await blob.slice(0, 5).text() })));
      });
      expect(blobs.some((blob) => blob.type === "application/pdf" && blob.head === "%PDF-")).toBe(true);
      // The browser's own print is never called on an iPhone: a Home Screen app ignores it.
      expect(await page.evaluate(() => (window as unknown as { __printCalls: number }).__printCalls)).toBe(0);
      await tab.close();
    } else {
      await button.click();
      const frame = page.locator("iframe[data-print-pdf]");
      await expect(frame).toHaveCount(1);
      const pdf = await frame.evaluate(async (el) => {
        const bytes = new Uint8Array(await (await fetch((el as HTMLIFrameElement).src)).arrayBuffer());
        return new TextDecoder("latin1").decode(bytes);
      });
      expect(pdf.slice(0, 5)).toBe("%PDF-");
      expect(pdf.match(/\/Type \/Page\b(?!s)/g)).toHaveLength(2);
      expect(pdf).toContain("/FontFile2");
      // One link on each page.
      expect(pdf.match(/\/URI \(https:\/\/www\.ShaperAssistant\.com\)/g)).toHaveLength(2);
      const box = /MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(pdf);
      if (!box) throw new Error("the PDF has no MediaBox");
      expect(Number(box[1])).toBeCloseTo(595.28, 1);
      expect(Number(box[2])).toBeCloseTo(792, 1);
    }
    // The label comes back once the PDF has been handed over.
    await expect(button).toHaveText("Print PDF");
  });

  test("ticking Include Rail Band Instructions in Print adds the instructions page, last, on screen and in the PDF", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the page's own content is the same on every device; one engine is enough");
    // The tick is the shaper's shared preference (the SUMMARY box and RAILS' box write it); set it the way they do.
    await page.addInitScript(() => window.localStorage.setItem("shaper-print-rail-instructions", "true"));
    await page.goto(PAGE);
    const pages = page.locator("svg[data-sheet-page]");
    await expect(pages).toHaveCount(3);
    await expect(pages.nth(2)).toHaveAttribute("aria-label", /Page 3 of 3 — Rail Band Reference/);
    await expect(pages.nth(0).locator('[data-sheet-part="page-mark-page"]')).toHaveText("· Page 1 of 3");
    await expect(pages.nth(2).locator('[data-sheet-part="instructions-heading"]')).toHaveText("RAIL BAND INSTRUCTIONS");
    await expect(pages.nth(2).locator('[data-sheet-part="instructions-thickness"]')).toHaveText(`3 1/2"`);
    // The example rail names its ten marks, and the figure's key its nine lines; the plan view's picture is on the page.
    await expect(pages.nth(2).locator('[data-sheet-part="example-rail-callout"]')).toHaveCount(10);
    await expect(pages.nth(2).locator('[data-sheet-part="rail-figure-key-name"]')).toHaveCount(9);
    await expect(pages.nth(2).locator('image[href="/rail-bands-plan-bg.png"]')).toHaveCount(1);

    await page.getByRole("button", PRINT_BUTTON).click();
    const frame = page.locator("iframe[data-print-pdf]");
    await expect(frame).toHaveCount(1, { timeout: 60_000 });
    const pdf = await frame.evaluate(async (el) => {
      const bytes = new Uint8Array(await (await fetch((el as HTMLIFrameElement).src)).arrayBuffer());
      return new TextDecoder("latin1").decode(bytes);
    });
    expect(pdf.match(/\/Type \/Page\b(?!s)/g)).toHaveLength(3);
    expect(pdf.match(/\/URI \(https:\/\/www\.ShaperAssistant\.com\)/g)).toHaveLength(3);
    // The plan view's picture travels inside the file.
    expect(pdf).toMatch(/\/Subtype \/Image/);
  });
});

/**
 * The new page 2 says what today's page 2 says (quick 261202-v6c, plan 02): the same board opened on today's SUMMARY and on
 * the preview page, every table cell read from each and compared. This check lives only while today's sheets do (plan 07
 * retires it with them).
 */
const BOARDS: { name: string; systems: UnitsSystem[] }[] = [
  { name: "shortboard-flat", systems: ["imperial", "metric"] },
  { name: "quad", systems: ["imperial", "metric"] },
  { name: "shortboard-blank", systems: ["imperial", "metric"] },
  { name: "shortboard-custom-rocker", systems: ["imperial"] },
];

/**
 * The preview page on a board, in a fresh browser window (the app keeps the board it last showed, so a second visit in the
 * same window could show that one), read once the strip carries the board's own length — the page draws the stock board for
 * a moment before the kept one.
 */
async function openPreview(browser: Browser, entry: ToolBoard, system: UnitsSystem): Promise<Page> {
  const fresh = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  await openOnToolBoard(fresh, entry, system, PAGE);
  const length = system === "metric" ? formatDimBare(entry.board.board.length, system) : formatLength(entry.board.board.length, system);
  await expect(fresh.locator('svg[data-sheet-page] [data-sheet-part="strip-figures"]').first()).toContainText(length, { timeout: 60_000 });
  await fontsReady(fresh);
  return fresh;
}

/** The new page's texts with a part name, in drawing order. */
async function newPartTexts(page: Page, part: string): Promise<string[]> {
  return page.locator(`svg[data-sheet-page] [data-sheet-part="${part}"]`).allTextContents();
}

test.describe("page 2 holds what today's page 2 holds", () => {
  for (const { name, systems } of BOARDS) {
    for (const system of systems) {
      test(`${name} (${system}): the tables, notes and fields are today's, word for word`, async ({ page, browser }, testInfo) => {
        test.skip(testInfo.project.name !== "desktop", "reads two layouts of the same board; one engine is enough");
        const entry = toolBoards().find((b) => b.name === name);
        if (!entry) throw new Error(`no board ${name}`);

        await openSummaryForPrint(page, entry, system);
        const today = await page.evaluate(() => {
          const text = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();
          // Today's rail table: the rows under the Rail Bands box (`border-b` rows of a label and three numbers).
          const row = document.querySelector("[data-rail-bands-row]");
          // The table itself, not the box's caption row above it.
          const rail = row?.children[1]?.querySelector("[data-print-unfold]");
          if (!rail) throw new Error("no rail table on today's page 2");
          const rows = [...rail.querySelectorAll<HTMLElement>("div.flex.border-b")];

          // PLANING: its two header words, row labels, four cells, footnote and (with a blank) thinning line.
          const planing = document.querySelector("[data-planing]");
          if (!planing) throw new Error("no PLANING table on today's page 2");

          // Fin Placement: each section's heading, then every row's label and number, then the notes.
          const grid = document.querySelector("[data-print-unfold].grid");
          if (!grid) throw new Error("no Fin Placement panel on today's page 2");
          const sections = [...grid.children];
          const finRows = [...grid.querySelectorAll("div.flex.justify-between")];

          // The Shaper Use Only fields: the Board Name box (a typed name, or its prompt) and the Blank line.
          const nameInput = document.querySelector<HTMLInputElement>("[data-order-form-sheet] input[type=text]");
          const blankLabel = [...document.querySelectorAll("label")].find((l) => text(l.firstElementChild) === "Blank:");
          return {
            labels: rows.map((r) => text(r.children[0])),
            cells: rows.flatMap((r) => [...r.children].slice(1).map((c) => text(c))),
            headers: [...(rail.querySelector("div.border-b-2")?.children ?? [])].slice(1).map((c) => text(c)),
            planingHeaders: [...planing.querySelectorAll("[data-planing-header]")].map((c) => text(c)),
            planingLabels: [...planing.querySelectorAll("[data-planing-label]")].map((c) => text(c)),
            planingCells: [...planing.querySelectorAll("[data-planing-cell]")].map((c) => text(c)),
            planingFootnote: text(planing.querySelector("[data-planing-footnote]")),
            planingThinning: text(planing.querySelector("[data-planing-thinning]")),
            finSections: sections.map((s) => text(s.firstElementChild).toUpperCase()),
            finGroups: sections.flatMap((s) => [...s.children].slice(1).map((g) => text(g.firstElementChild).toUpperCase())),
            finLabels: finRows.map((r) => text(r.children[0])),
            finValues: finRows.map((r) => text(r.children[1])),
            finNotes: [...document.querySelectorAll("[data-fin-notes] > div")].map((n) => text(n)),
            boardName: nameInput ? nameInput.value || nameInput.placeholder : "",
            blank: text(blankLabel?.lastElementChild).replace(/ /g, ""),
          };
        });
        expect(today.cells.length).toBe(13 * 3);
        expect(today.planingCells.length).toBe(4);
        expect(today.finValues.length).toBeGreaterThan(3);
        // The flat board has no blank (a ruled line); every other board is on one, so its line says so (and the custom
        // rocker's note shows where `Natural` would be).
        expect(today.blank.length > 0, `${name}: the Blank line`).toBe(name !== "shortboard-flat");
        if (name === "shortboard-custom-rocker") expect(today.blank).toContain(`-1/4"N18" +1/8"T36"`);

        const fresh = await openPreview(browser, entry, system);
        const joined = async (part: string) => (await newPartTexts(fresh, part)).join(" ");
        // Rail Bands.
        expect(await newPartTexts(fresh, "rail-bands-cell")).toEqual(today.cells);
        expect(await newPartTexts(fresh, "rail-bands-label")).toEqual(today.labels);
        expect(await newPartTexts(fresh, "rail-bands-header")).toEqual(today.headers);
        // PLANING: the cells and headers as printed, the footnote and thinning line as running text (the new page wraps its own).
        expect(await newPartTexts(fresh, "planing-header")).toEqual(today.planingHeaders);
        expect(await newPartTexts(fresh, "planing-label")).toEqual(today.planingLabels);
        expect(await newPartTexts(fresh, "planing-cell")).toEqual(today.planingCells);
        expect(await joined("planing-footnote")).toBe(today.planingFootnote);
        expect(await joined("planing-thinning")).toBe(today.planingThinning);
        // Fin Placement: every heading, row and note, in order.
        expect(await newPartTexts(fresh, "fin-section")).toEqual(today.finSections);
        expect(await newPartTexts(fresh, "fin-group")).toEqual(today.finGroups);
        expect(await newPartTexts(fresh, "fin-label")).toEqual(today.finLabels);
        expect(await newPartTexts(fresh, "fin-value")).toEqual(today.finValues);
        expect(await joined("fin-note")).toBe(today.finNotes.join(" "));
        // Shaper Use Only: the Board Name box (typed name or prompt) and the Blank line (empty when no blank).
        const newName = [...(await newPartTexts(fresh, "shaper-name")), ...(await newPartTexts(fresh, "shaper-name-placeholder"))];
        expect(newName).toEqual([today.boardName]);
        expect((await newPartTexts(fresh, "shaper-blank")).join("")).toBe(today.blank);
        await fresh.context().close();
      });
    }
  }
});

/**
 * The new page 1 says what today's page 1 says (quick 261202-v6c, plan 03): the dimensions row's seven captions and values and
 * the three rail plots' axis numbers, read from today's SUMMARY at the computer's print size (print media, `beforeprint`, as the
 * measuring tool does) and from the preview page, then compared. This check lives only while today's sheets do (plan 07 retires
 * it with them).
 */
const PAGE_1_BOARDS: { name: string; systems: UnitsSystem[] }[] = [
  // The stock Shortboard carries a signed offset (-1").
  { name: "shortboard-flat", systems: ["imperial", "metric"] },
  // A 12'0" x 31" board: its Imperial length is long enough to step its type down twice.
  { name: "bottom-split-12ft", systems: ["imperial", "metric"] },
];

/**
 * The Color Design & Logos drawings are today's (quick 261202-v6c, plan 04): for a Shortboard, a Fish with its swallow tail, a
 * winged board and a quad, each drawing's fin marks counted, and the widepoint line and every fin mark's centre found as a share
 * of the board's own drawn box, on today's SUMMARY and on the preview page. A share is scale-free, so it holds whatever size each
 * draws at; it must agree to within 0.4% of the board's height, which is half a millimetre on paper.
 */
const DRAWING_BOARDS: { name: string; systems: UnitsSystem[] }[] = [
  { name: "shortboard-flat", systems: ["imperial", "metric"] },
  { name: "fish-swallow", systems: ["imperial"] },
  { name: "winged", systems: ["imperial", "metric"] },
  { name: "quad", systems: ["imperial", "metric"] },
];

interface DrawingFacts {
  /** The board's own drawn box's aspect (width over height), which says both draw it at one shape. */
  aspect: number;
  /** The widepoint line's height as a share of the board's drawn height from its top. */
  widepoint: number;
  /** Each fin mark's centre as shares of the board's drawn width and height. */
  fins: { x: number; y: number }[];
}

test.describe("page 1's Color Design & Logos drawings are today's", () => {
  for (const { name, systems } of DRAWING_BOARDS) {
    for (const system of systems) {
      test(`${name} (${system}): fin marks and the widepoint line stand where today's do`, async ({ page, browser }, testInfo) => {
        test.skip(testInfo.project.name !== "desktop", "reads two layouts of the same board; one engine is enough");
        const entry = toolBoards().find((b) => b.name === name);
        if (!entry) throw new Error(`no board ${name}`);

        await openSummaryForPrint(page, entry, system);
        await page.emulateMedia({ media: "print" });
        await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
        await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
        await page.waitForTimeout(400);
        const today: DrawingFacts[] = await page.evaluate(() => {
          const sheet = document.querySelector("[data-order-form-sheet]");
          const svgs = [...(sheet?.querySelectorAll("svg") ?? [])].filter((svg) => svg.querySelector('path[data-board-silhouette="outline"]'));
          return svgs.map((svg) => {
            const board = svg.querySelector('path[data-board-silhouette="outline"]')!.getBoundingClientRect();
            const widepoint = svg.querySelector('line[stroke="var(--outline-widepoint-line)"]')!.getBoundingClientRect();
            return {
              aspect: board.width / board.height,
              widepoint: (widepoint.y - board.y) / board.height,
              fins: [...svg.querySelectorAll("g[data-fin-mark]")].map((g) => {
                const r = g.getBoundingClientRect();
                return { x: (r.x + r.width / 2 - board.x) / board.width, y: (r.y + r.height / 2 - board.y) / board.height };
              }),
            };
          });
        });
        expect(today).toHaveLength(2);
        expect(today[0].fins, "today's DECK has no fin marks").toHaveLength(0);
        expect(today[1].fins.length, "today's BOTTOM has fin marks").toBeGreaterThan(0);

        const fresh = await openPreview(browser, entry, system);
        const facts = (side: "deck" | "bottom"): Promise<DrawingFacts> =>
          fresh.evaluate((which) => {
            const part = (name: string) => document.querySelector(`svg[data-sheet-page] [data-sheet-part="${name}"]`);
            const board = part(`outline-${which}-board`)!.getBoundingClientRect();
            const widepoint = part(`outline-${which}-widepoint`)!.getBoundingClientRect();
            return {
              aspect: board.width / board.height,
              widepoint: (widepoint.y - board.y) / board.height,
              fins: [...document.querySelectorAll('svg[data-sheet-page] [data-sheet-part="fin-mark"]')]
                .filter((g) => which === "bottom" && g.closest('[data-sheet-part="outline-bottom"]'))
                .map((g) => {
                  const r = g.getBoundingClientRect();
                  return { x: (r.x + r.width / 2 - board.x) / board.width, y: (r.y + r.height / 2 - board.y) / board.height };
                }),
            };
          }, side);
        const sides = [await facts("deck"), await facts("bottom")];
        sides.forEach((now, i) => {
          const was = today[i];
          const label = i === 0 ? "DECK" : "BOTTOM";
          expect(now.fins.length, `${label}: fin marks`).toBe(was.fins.length);
          expect(Math.abs(now.aspect - was.aspect), `${label}: board shape ${now.aspect} against ${was.aspect}`).toBeLessThan(0.004);
          expect(Math.abs(now.widepoint - was.widepoint), `${label}: widepoint line at ${now.widepoint} against ${was.widepoint}`).toBeLessThan(0.004);
          now.fins.forEach((fin, n) => {
            expect(Math.abs(fin.x - was.fins[n].x), `${label}: fin ${n} across`).toBeLessThan(0.004);
            expect(Math.abs(fin.y - was.fins[n].y), `${label}: fin ${n} along`).toBeLessThan(0.004);
          });
        });
        await fresh.context().close();
      });
    }
  }
});

test.describe("page 1 holds what today's page 1 holds", () => {
  for (const { name, systems } of PAGE_1_BOARDS) {
    for (const system of systems) {
      test(`${name} (${system}): the dimensions row and the rail plots' numbers are today's`, async ({ page, browser }, testInfo) => {
        test.skip(testInfo.project.name !== "desktop", "reads two layouts of the same board; one engine is enough");
        const entry = toolBoards().find((b) => b.name === name);
        if (!entry) throw new Error(`no board ${name}`);

        await openSummaryForPrint(page, entry, system);
        // At the computer's print size, as a real print settles it: the rail plots' numbers thin themselves against it.
        await page.emulateMedia({ media: "print" });
        await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
        await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
        await page.waitForTimeout(400);
        const today = await page.evaluate(() => {
          const text = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();
          const row = document.querySelector(".order-form-band-dims");
          if (!row) throw new Error("no dimensions row on today's page 1");
          const cells = [...row.children];
          const sheet = document.querySelector("[data-order-form-sheet]");
          const plots = [...(sheet?.querySelectorAll("svg[data-rail-section-plot]") ?? [])];
          return {
            captions: cells.map((c) => text(c.children[0]).toUpperCase()),
            values: cells.map((c) => text(c.children[1])),
            // The Rail Sections svgs' text, in drawing order, plot after plot.
            plotKeys: plots.map((p) => p.getAttribute("data-rail-section-plot")),
            plotLabels: plots.flatMap((p) => [...p.querySelectorAll("text")].map((tx) => text(tx))),
            // The Rocker box's svg text, in drawing order: five thickness readings, then four rocker readings.
            rockerReadings: [...(document.querySelector(".order-form-rocker svg")?.querySelectorAll("text") ?? [])].map((tx) => text(tx)),
          };
        });
        expect(today.values.length).toBe(7);
        expect(today.plotKeys).toEqual(["nose", "center", "tail"]);
        expect(today.plotLabels.length).toBeGreaterThan(10);
        expect(today.rockerReadings.length).toBe(9);

        const fresh = await openPreview(browser, entry, system);
        expect(await newPartTexts(fresh, "dims-caption")).toEqual(today.captions);
        expect(await newPartTexts(fresh, "dims-value")).toEqual(today.values);
        expect(await newPartTexts(fresh, "rail-plot-title")).toEqual(["NOSE", "CENTER", "TAIL"]);
        expect(await newPartTexts(fresh, "rail-plot-label")).toEqual(today.plotLabels);
        // The Rocker box: the same nine readings, in the same order.
        expect(await newPartTexts(fresh, "rocker-reading")).toEqual(today.rockerReadings);
        // The Fin System box prints its caption and a blank ruled line only (LOOK B): no fin setup note under it.
        expect(await newPartTexts(fresh, "box-fin-system-caption")).toEqual(["FIN SYSTEM"]);
        expect(await newPartTexts(fresh, "fin-system-note")).toEqual([]);
        await expect(fresh.locator('svg[data-sheet-page] [data-sheet-part="fin-system-rule"]')).toHaveCount(1);
        await fresh.context().close();
      });
    }
  }
});

/**
 * The new Bottom Contours pages say what today's say (quick 261202-v6c, plan 05): for one board of each shape the page count,
 * the page titles, every depth and layout-mark cell, the headings, the How to shape notes, the tables' notes, the stations and
 * readings under each cross-section, every gauge value and the words on the bottom from above — read from today's SUMMARY at
 * the computer's print size and from the preview page, then compared word for word. This check lives only while today's sheets
 * do (plan 07 retires it with them).
 *
 * Today's sheets are the ones carrying `order-form-sheet-bottom`; the new pages are the ones the preview labels
 * `... — Bottom Contours ...` (the Rail Band Instructions sheet is plan 06's).
 */
const BOTTOM_BOARDS: { name: string; systems: UnitsSystem[]; shape: string }[] = [
  { name: "bottom-one-cut", systems: ["imperial", "metric"], shape: "one cut: the tables beside each other on the page" },
  { name: "bottom-tables-own-sheet", systems: ["imperial"], shape: "the tables on a sheet of their own" },
  { name: "bottom-notes-own-sheet", systems: ["imperial"], shape: "the tables' notes on a sheet of their own" },
  { name: "bottom-split-12ft", systems: ["imperial", "metric"], shape: "the tables split over two sheets" },
];

/** The words both layouts have, read the same way from each (every run in the order it stands, whitespace folded). */
interface SharedBottomFacts {
  title: string;
  depthsHead: string;
  marksHead: string;
  notes: string;
  tableNotes: string;
  stations: string[];
  readings: string[];
  heights: string[];
  gaugeValues: string[];
  topLabels: string[];
}

/** Today's sheet: its tables as rows (a station, then its cells). */
interface TodayBottomFacts extends SharedBottomFacts {
  depthsRows: string[][];
  marksRows: string[][];
  marksColumns: number;
}

/** The new page: its tables as the stations and cells it draws, to be cut into rows. */
interface NewBottomFacts extends SharedBottomFacts {
  depthsStations: string[];
  depthsCells: string[];
  marksStations: string[];
  marksCells: string[];
}

test.describe("the Bottom Contours pages hold what today's hold", () => {
  for (const { name, systems, shape } of BOTTOM_BOARDS) {
    for (const system of systems) {
      test(`${name} (${system}) — ${shape}: the same pages, tables, notes, readings and labels`, async ({ page, browser }, testInfo) => {
        test.skip(testInfo.project.name !== "desktop", "reads two layouts of the same board; one engine is enough");
        test.setTimeout(240_000);
        const entry = toolBoards().find((b) => b.name === name);
        if (!entry) throw new Error(`no board ${name}`);

        await openSummaryForPrint(page, entry, system);
        await page.emulateMedia({ media: "print" });
        await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
        await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
        await page.waitForTimeout(400);
        const today: TodayBottomFacts[] = await page.evaluate(() => {
          const text = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();
          const all = (root: Element, selector: string) => [...root.querySelectorAll(selector)];
          const sheets = [...document.querySelectorAll("[data-order-form-sheet]")].filter((sheet) => sheet.classList.contains("order-form-sheet-bottom"));
          return sheets.map((sheet) => {
            const marksHead = all(sheet, "table[data-bottom-sheet-marks] thead th").map(text);
            return {
              // The page mark is the sheet's last child; its first span is the title.
              title: text(sheet.lastElementChild?.firstElementChild),
              depthsHead: all(sheet, "table[data-bottom-sheet-depths] thead th").map(text).join(" "),
              depthsRows: all(sheet, "table[data-bottom-sheet-depths] tbody tr").map((tr) => [...tr.children].map(text)),
              marksHead: marksHead.join(" "),
              marksRows: all(sheet, "table[data-bottom-sheet-marks] tbody tr").map((tr) => [...tr.children].map(text)),
              marksColumns: marksHead.length,
              notes: all(sheet, '[data-bottom-sheet-part="notes"] p').map(text).join(" "),
              tableNotes: all(sheet, '[data-bottom-sheet-part="table-notes"] p').map(text).join(" "),
              stations: all(sheet, "[data-bottom-sheet-stations]").map(text),
              readings: all(sheet, "[data-bottom-sheet-readings]").map(text),
              heights: all(sheet, "[data-bottom-sheet-height]").map(text),
              gaugeValues: all(sheet, "[data-bottom-sheet-gauge-value]").map(text),
              topLabels: all(sheet, "svg[data-bottom-sheet-top-view] text").map(text),
            };
          });
        });
        expect(today.length, "today's bottom sheets").toBeGreaterThan(0);

        const fresh = await openPreview(browser, entry, system);
        const now: NewBottomFacts[] = await fresh.evaluate(() => {
          const fold = (value: string | null | undefined) => (value ?? "").replace(/\s+/g, " ").trim();
          const pages = [...document.querySelectorAll("svg[data-sheet-page]")].filter((svg) => /— Bottom Contours/.test(svg.getAttribute("data-sheet-label") ?? ""));
          return pages.map((svg) => {
            const matching = (selector: string) => [...svg.querySelectorAll(selector)].map((el) => fold(el.textContent));
            const exact = (part: string) => matching(`[data-sheet-part="${part}"]`);
            // Words that stand per cut (stations, readings): the lines of each cut's own part, joined.
            const perCut = (prefix: string) => {
              const groups = new Map<string, string[]>();
              for (const el of svg.querySelectorAll(`[data-sheet-part^="${prefix}"]`)) {
                const key = el.getAttribute("data-sheet-part") ?? "";
                groups.set(key, [...(groups.get(key) ?? []), el.textContent ?? ""]);
              }
              return [...groups.values()].map((lines) => fold(lines.join(" ")));
            };
            // The bottom from above's words in drawing order: an upper label whole, a row's name, a mark's name run with its value run.
            const topLabels: string[] = [];
            for (const el of svg.querySelectorAll(
              '[data-sheet-part="bottom-top-upper-label"], [data-sheet-part="bottom-top-row-name"], [data-sheet-part="bottom-top-row-label-name"], [data-sheet-part="bottom-top-row-label-value"]',
            )) {
              if (el.getAttribute("data-sheet-part") === "bottom-top-row-label-value") topLabels[topLabels.length - 1] += el.textContent ?? "";
              else topLabels.push(el.textContent ?? "");
            }
            return {
              title: fold((svg.getAttribute("data-sheet-label") ?? "").split("— ")[1]),
              depthsHead: exact("bottom-depths-head").join(" "),
              marksHead: exact("bottom-marks-head").join(" "),
              notes: fold(matching('[data-sheet-part="bottom-note-head"], [data-sheet-part="bottom-note"]').join(" ")),
              tableNotes: exact("bottom-table-note").join(" "),
              stations: perCut("bottom-section-stations-"),
              readings: perCut("bottom-section-readings-"),
              heights: matching('[data-sheet-part$="-height"]'),
              gaugeValues: matching('[data-sheet-part$="-gauge-value"]'),
              topLabels: topLabels.map(fold),
              depthsStations: exact("bottom-depths-station"),
              depthsCells: exact("bottom-depths-cell"),
              marksStations: exact("bottom-marks-station"),
              marksCells: exact("bottom-marks-cell"),
            };
          });
        });
        // Rows: a station, then its cells (today's depths table has four number columns; the marks table one per mark).
        const rowsOf = (stations: string[], cells: string[], columns: number) => stations.map((station, r) => [station, ...cells.slice(r * columns, (r + 1) * columns)]);

        expect(now.map((sheet) => sheet.title), "the same pages, in the same order, with the same titles").toEqual(today.map((sheet) => sheet.title));
        today.forEach((was, i) => {
          const sheet = now[i];
          const label = `sheet ${i + 1} (${was.title})`;
          if (was.depthsRows.length > 0) {
            expect(sheet.depthsHead, `${label}: the depths' headings`).toBe(was.depthsHead);
            expect(rowsOf(sheet.depthsStations, sheet.depthsCells, 4), `${label}: every depths row, cell for cell`).toEqual(was.depthsRows);
            // Tail to Nose tip, none dropped.
            expect(sheet.depthsStations[0]).toBe("Tail");
            expect(sheet.depthsStations.at(-1)).toBe("Nose tip");
          } else {
            expect(sheet.depthsStations, `${label}: no depths table here`).toEqual([]);
          }
          if (was.marksRows.length > 0) {
            expect(sheet.marksHead, `${label}: the layout marks' headings`).toBe(was.marksHead);
            expect(rowsOf(sheet.marksStations, sheet.marksCells, was.marksColumns - 1), `${label}: every layout-mark row, cell for cell`).toEqual(was.marksRows);
          } else {
            expect(sheet.marksStations, `${label}: no layout marks here`).toEqual([]);
          }
          expect(sheet.notes, `${label}: How to shape`).toBe(was.notes);
          expect(sheet.tableNotes, `${label}: the tables' notes`).toBe(was.tableNotes);
          expect(sheet.stations, `${label}: each section's stations`).toEqual(was.stations);
          expect(sheet.readings, `${label}: each section's readings`).toEqual(was.readings);
          expect(sheet.heights, `${label}: each section's height`).toEqual(was.heights);
          expect(sheet.gaugeValues, `${label}: every gauge value`).toEqual(was.gaugeValues);
          expect(sheet.topLabels, `${label}: the words on the bottom from above`).toEqual(was.topLabels);
        });
        await fresh.context().close();
      });
    }
  }
});

/**
 * The new Rail Band Instructions page says what today's says (quick 261202-v6c, plan 06): with two plan/side lines unticked on
 * today's SUMMARY (the session's ticks, shared with RAILS), the key on today's sheet and the new page list the same names in the
 * same order; the example's thickness line reads the same; and the example rail's axis numbers and mark names are the same words
 * in the same order. The new page is read in the same window after a client-side step to the preview page, so the ticks carry
 * across. This check lives only while today's sheets do (plan 07 retires it with them).
 */
test.describe("the Rail Band Instructions page holds what today's holds", () => {
  for (const system of ["imperial", "metric"] as const) {
    test(`bottom-one-cut (${system}): the key, the thickness line and the example rail's words are today's, with two lines unticked`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "desktop", "reads two layouts of the same board; one engine is enough");
      const entry = toolBoards().find((b) => b.name === "bottom-one-cut");
      if (!entry || !entry.instructions) throw new Error("no instructions board");

      await openSummaryForPrint(page, entry, system);
      for (const label of ["Deck Mark 3", "Rail Mark 1"]) await page.locator("[data-print-hide]").getByText(label, { exact: true }).click();
      await page.emulateMedia({ media: "print" });
      await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
      await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
      await page.waitForTimeout(400);
      const today = await page.evaluate(() => {
        const text = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();
        const sheets = [...document.querySelectorAll("[data-order-form-sheet]")];
        const sheet = sheets[sheets.length - 1];
        const plot = sheet.querySelector("svg[data-rail-section-plot]");
        const heading = [...sheet.querySelectorAll("div")].find((d) => text(d) === "Rail Band Instructions");
        const subline = heading?.nextElementSibling;
        return {
          heading: text(heading),
          subline: [...(subline?.children ?? [])].map((c) => text(c)),
          key: [...sheet.querySelectorAll("[data-rail-line-key] li")].map((li) => text(li)),
          plotWords: [...(plot?.querySelectorAll("text") ?? [])].map((t) => text(t)),
          stations: [...sheet.querySelectorAll("[data-rail-figure] .absolute.inset-x-0")].map((s) => text(s)),
        };
      });
      expect(today.heading).toBe("Rail Band Instructions");
      expect(today.key).toHaveLength(7);
      expect(today.plotWords.length).toBeGreaterThan(20);

      // Step to the preview page without a reload, so the ticks (and the board) carry over.
      await page.emulateMedia({ media: "screen" });
      await page.evaluate(() => (window as unknown as { next: { router: { push: (href: string) => void } } }).next.router.push("/design/summary/pdf-pages"));
      const sheet = page.locator("svg[data-sheet-page]").last();
      await expect(sheet.locator('[data-sheet-part="rail-figure-key-name"]')).toHaveCount(7, { timeout: 60_000 });
      await fontsReady(page);
      const words = async (part: string) => sheet.locator(`[data-sheet-part="${part}"]`).allTextContents();
      expect(await words("rail-figure-key-name")).toEqual(today.key);
      expect((await words("instructions-heading"))[0].toLowerCase()).toBe(today.heading.toLowerCase());
      expect([(await words("instructions-subline"))[0], (await words("instructions-thickness"))[0]]).toEqual(today.subline);
      // The example rail: its axis numbers then its mark names, in drawing order (the viewer draws them in that order too).
      const plotWords = await sheet.evaluate((svg) =>
        [...svg.querySelectorAll('[data-sheet-part="example-rail-label"], [data-sheet-part="example-rail-callout"]')].map((t) => (t.textContent ?? "").trim()),
      );
      expect(plotWords).toEqual(today.plotWords);
      // The station labels: the 12" station above and below, @Center between.
      expect([...(await words("rail-figure-station")), ...(await words("rail-figure-center"))].sort()).toEqual([...today.stations.filter((s) => s !== "" && !s.startsWith("Taper"))].sort());
    });
  }
});
