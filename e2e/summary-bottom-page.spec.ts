import { expect, test, type Locator, type Page } from "@playwright/test";
import { BOTTOM_COPY, layoutMarkColumnName, layoutMarksNote, referenceRowsNote } from "../components/bottom/bottom-copy";
import { BOTTOM_GUIDE_WORDS, guideHow, guideHowOnPaper, RAIL_ROLL_HOW } from "../components/bottom/bottom-guide-words";
import { ORDER_FORM_LAYOUT } from "../components/print-sheets/order-form-layout";
import { bottomSheetLayout, bottomSheetStationsLine, bottomTopViewBox } from "../components/summary/bottom-sheet-fit";
import { BOTTOM_DATA_DEPTH_SHOWN, bottomDataRows, bottomLayoutMarks, type BottomDataRow } from "../lib/geometry/bottom";
import { columnUnitSuffix, formatBottomDepthBare, formatDimBare, formatMarkBare } from "../lib/geometry/measure-display";
import type { Mm, UnitsSystem } from "../lib/geometry/units";
import { boardWithBottom, openOnBoard, type BoardWithBottom, type BottomPicks } from "./helpers/bottom-print";
import {
  clean,
  dismissChrome,
  expectedMark,
  pageLabels,
  pageMarkOf,
  partTexts,
  partsOn,
  pdfPageCount,
  printedPdf,
  sheetPages,
  tableRows,
} from "./helpers/sheet-pages";

/**
 * The order form's BOTTOM CONTOURS pages (Phase 17, D-29; UI-SPEC §8; rewritten against the printed pages in quick 261202-v6c,
 * plan 08) — the page a shaper takes to the bay to cut the bottom from: the bottom from above, a section at each cut's deepest
 * station, DATA's two tables, and a How to shape note for each cut.
 *
 * What this file proves, on the real pages SUMMARY draws and the PDF Print Order Form builds:
 *
 * - a flat board's order form is the two pages it always was (three with the Rail Band Instructions ticked), with no such page
 *   anywhere, and the PDF holds as many pages as SUMMARY shows;
 * - one cut adds the page, third, numbered with the others, and the Rail Band Instructions follow it;
 * - every number on the page is the board's own, said in the system the shaper picked — in Metric the stations read in
 *   centimetres, the depths and marks in whole millimetres, and not one inch mark is left on the page;
 * - a board whose cuts fill the page prints its two tables whole on a sheet of their own, never dropped;
 * - and a 12'0" board, whose 25 rows will not let the two tables share even that sheet, prints them a sheet each (quick
 *   261113-vya), every row kept from Tail to Nose tip;
 * - seven boards, the fullest bottoms the rule meets, come out with the sheets and tables the fit rule names, every row, every
 *   word inside its sheet and above the page mark, and a PDF of the same number of pages;
 * - a nose concave's How to shape ends with the Rail Roll's line only when there is a roll (quick 261125-v2j).
 *
 * The pages are SVG drawn from the description the PDF is built from; every piece carries a part name
 * (`bottom-depths-station`, `bottom-section-box-center-caption`, `bottom-note-head` ...), read through `helpers/sheet-pages.ts`.
 * Boards with a bottom are opened through `helpers/bottom-print.ts`, which builds them with the BOTTOM screen's own starting
 * numbers; no expected figure below is typed — each is read from the board through the app's own unit rules (CLAUDE.md Rules 1 and
 * 2).
 *
 * Retired with the HTML sheet (plan 08's ledger), beside the unit tests that carry their promises now:
 *
 * - `summary-planing.spec.ts`'s sweep that fitted these pages to a computer's print, to a phone's print at eight widths and to
 *   both papers, measured in the browser's own layout (box clipping, content above the page mark, picture squeeze, smallest
 *   type): carried by `order-form-bottom-pages.test.ts` "nothing on any bottom page runs past its sheet, in both systems (P-10,
 *   S-08)" (the four stock boards with every set of cuts, then the longest boards the layout knows at their narrowest and widest,
 *   then a nose concave rolled to the top, then "the stock layouts decide"), and `order-form-bottom-tables.test.ts` (columns tile
 *   the width). A page has one size now, so a width sweep no longer applies. The browser keeps its own version below, the seven
 *   boards on the real page: every word inside the sheet's border and above the page mark.
 * - "the picture of the bottom is drawn at its full size" (the picture's squeeze measured in dots): carried by the fit rule's own
 *   `topViewRoom`, which the seven-board test below reads for each board (the picture gives room exactly on the boards that
 *   say so), and `bottom-drawings.test.ts`.
 */

const SYSTEMS: UnitsSystem[] = ["imperial", "metric"];

/** The localStorage key and the cookie the server paints its first page from. */
async function selectSystem(page: Page, system: UnitsSystem) {
  if (system === "metric") {
    await page.addInitScript(() => window.localStorage.setItem("shaper-units", "metric"));
    await page.context().addCookies([{ name: "shaper-units", value: "metric", domain: "localhost", path: "/" }]);
  }
}

/**
 * Ticks "Include Rail Band Instructions in Print" under the pages and waits for its page. Retried until the tick lands, because a
 * tap made before React owns the box is lost — and never tapped twice, which would untick it.
 */
async function tickRailInstructions(page: Page, pagesBefore: number) {
  const label = page.getByText("Include Rail Band Instructions in Print", { exact: true });
  await expect(async () => {
    if ((await sheetPages(page).count()) === pagesBefore) await label.click({ timeout: 2_000 });
    await expect(sheetPages(page)).toHaveCount(pagesBefore + 1, { timeout: 2_000 });
  }).toPass({ timeout: 60_000 });
}

/** Opens SUMMARY on a board with a bottom and waits until the kept board — not the stock one drawn first — is up: its page count. */
async function openSummaryOn(page: Page, board: BoardWithBottom, pages: number) {
  await openOnBoard(page, board);
  await page.goto("/design/summary");
  await expect(sheetPages(page)).toHaveCount(pages, { timeout: 60_000 });
}

/**
 * DATA's own cell rules (`bottomDepthCell` in `components/bottom/bottom-copy.ts`), which the printed tables follow word for word —
 * spelled out again here so the page is judged by the rule, not by the function that draws it. Under a quarter of a millimetre
 * nothing is cut and the cell is the dash; a depth that is there reads to the nearest 1/64" (a tenth of a millimetre under a head
 * that carries `mm`) and never a nought (the founder, 2026-11-10; to 1/64" and 0.1 mm, quick 261116-tqs, D-09).
 */
function depthCell(value: Mm, system: UnitsSystem): string {
  return value < BOTTOM_DATA_DEPTH_SHOWN ? BOTTOM_COPY.emptyCell : formatBottomDepthBare(value, system);
}
/** What a depth that is there must never read: a bare nought, as the depth's own formatter would print it. */
function nought(system: UnitsSystem): string {
  return formatBottomDepthBare(0 as Mm, system);
}
function rowLabel(row: BottomDataRow, system: UnitsSystem): string {
  if (row.label === "tail") return BOTTOM_COPY.rowTail;
  if (row.label === "nose") return BOTTOM_COPY.rowNoseTip;
  return formatDimBare(row.station, system);
}

/** A table's heading words as drawn (a heading that wraps is two pieces), run together in drawing order. */
async function headWords(sheet: Locator, table: "bottom-depths" | "bottom-marks"): Promise<string> {
  return (await partTexts(sheet, `${table}-head`)).join(" ");
}

/** The words of a drawn run of lines, joined: wrapped text is drawn a line to a part, split at spaces. */
async function joined(sheet: Locator, part: string): Promise<string> {
  return (await partTexts(sheet, part)).join(" ");
}

/** The How to shape paragraphs: a bold head run into its words, a new paragraph at each head. */
async function howToShapeNotes(sheet: Locator): Promise<string[]> {
  const pieces = await sheet
    .locator('[data-sheet-part="bottom-note-head"], [data-sheet-part="bottom-note"]')
    .evaluateAll((els) => els.map((el) => ({ head: el.getAttribute("data-sheet-part") === "bottom-note-head", text: el.textContent ?? "" })));
  const notes: string[] = [];
  for (const piece of pieces) {
    if (piece.head || notes.length === 0) notes.push(piece.text);
    else notes[notes.length - 1] += ` ${piece.text}`;
  }
  return notes.map(clean);
}

/** Every part name on a page, in drawing order, each once. */
async function partNames(sheet: Locator): Promise<string[]> {
  const names = await sheet.locator("[data-sheet-part]").evaluateAll((els) => els.map((el) => el.getAttribute("data-sheet-part") ?? ""));
  return [...new Set(names)];
}

/** The cuts drawn as sections on a page, by key, in drawing order. */
async function sectionKeys(sheet: Locator): Promise<string[]> {
  return (await partNames(sheet)).flatMap((name) => {
    const match = /^bottom-section-box-(.+)-caption$/.exec(name);
    return match ? [match[1]] : [];
  });
}

/** What a page's foot and `aria-label` say: the third page of three, and so on. */
async function expectPageIs(page: Page, index: number, title: string, of: number) {
  const sheet = sheetPages(page).nth(index);
  expect((await pageLabels(page))[index]).toBe(`Page ${index + 1} of ${of} — ${title}`);
  expect(await pageMarkOf(sheet)).toEqual(expectedMark(title, index + 1, of));
}

test.describe("Summary — the printed BOTTOM CONTOURS page (Phase 17, D-29)", () => {
  test.beforeEach(async ({ page }) => {
    await dismissChrome(page);
  });

  test("a flat board's order form is the two pages it always was — three with the Rail Band Instructions", async ({ page }, testInfo) => {
    test.slow(); // the first draw of SUMMARY on a dev server, then a second layout with the tick
    await page.goto("/design/summary");

    await expect(sheetPages(page)).toHaveCount(2);
    expect(await partTexts(sheetPages(page).nth(0), "page-mark-page")).toEqual(["· Page 1 of 2"]);
    await expectPageIs(page, 1, "Shaper Reference", 2);
    for (let i = 0; i < 2; i += 1) {
      expect((await partNames(sheetPages(page).nth(i))).filter((name) => name.startsWith("bottom-")), `page ${i + 1}: nothing of a bottom`).toEqual([]);
    }
    await expect(page.getByText("Two portrait pages — print double-sided for a front-and-back form.", { exact: true })).toBeVisible();
    if (testInfo.project.name === "desktop") expect(pdfPageCount(await printedPdf(page)), "the PDF holds the pages shown").toBe(2);

    await tickRailInstructions(page, 2);
    expect(await partTexts(sheetPages(page).nth(0), "page-mark-page")).toEqual(["· Page 1 of 3"]);
    await expectPageIs(page, 2, "Rail Band Reference", 3);
    await expect(
      page.getByText("Two portrait pages, printed double-sided — plus a single-sided Rail Band Instructions page.", { exact: true }),
    ).toBeVisible();
    if (testInfo.project.name === "desktop") expect(pdfPageCount(await printedPdf(page)), "the PDF holds the pages shown").toBe(3);
  });

  test("a Deep Single Concave adds the page third, and the Rail Band Instructions follow it", async ({ page }, testInfo) => {
    test.slow(); // two layouts of a four-page form on a dev server
    const board = boardWithBottom("shortboard", { center: "Deep Single Concave" });
    await openSummaryOn(page, board, 3);

    expect(await partTexts(sheetPages(page).nth(0), "page-mark-page")).toEqual(["· Page 1 of 3"]);
    await expectPageIs(page, 1, "Shaper Reference", 3);
    await expectPageIs(page, 2, "Bottom Contours", 3);
    const bottomPage = sheetPages(page).nth(2);

    // Its caption, and the cut's own head over its section.
    await expect(partsOn(bottomPage, "bottom-top-box-caption")).toHaveText("BOTTOM CONTOURS");
    await expect(partsOn(bottomPage, "bottom-section-box-center-caption")).toHaveText("CENTER: DEEP SINGLE CONCAVE");
    expect(await sectionKeys(bottomPage)).toEqual(["center"]);
    await expect(partsOn(bottomPage, "bottom-section-center-height")).toHaveText(/×\s?4/);

    // The four parts, top to bottom: the bottom from above, the section, the tables, how to shape it.
    const tops: number[] = [];
    for (const part of ["bottom-top-box", "bottom-section-box-center", "bottom-depths-box", "bottom-notes-box"]) {
      const top = await partsOn(bottomPage, part).evaluate((el) => el.getBoundingClientRect().top);
      tops.push(top);
    }
    expect([...tops].sort((a, b) => a - b), "the four parts stand in order down the page").toEqual(tops);

    // The top view carries its marks: the wide point and the front fins above, the cut's three stations below.
    expect(await partsOn(bottomPage, "bottom-top-upper-tick").count(), "marks above the board").toBe(2);
    await expect(partsOn(bottomPage, "bottom-top-row-tick")).toHaveCount(3);
    await expect(partsOn(bottomPage, "bottom-top-row-name")).toHaveCount(1);
    expect((await partTexts(bottomPage, "bottom-top-row-label-name")).join(" ")).toMatch(/Start[\s\S]*Deepest[\s\S]*End/i);
    await expect(partsOn(bottomPage, "bottom-top-deepest-center")).toHaveCount(1);
    if (testInfo.project.name === "desktop") expect(pdfPageCount(await printedPdf(page)), "the PDF holds the pages shown").toBe(3);

    await tickRailInstructions(page, 3);
    expect(await partTexts(sheetPages(page).nth(0), "page-mark-page")).toEqual(["· Page 1 of 4"]);
    await expectPageIs(page, 2, "Bottom Contours", 4);
    await expectPageIs(page, 3, "Rail Band Reference", 4);
    if (testInfo.project.name === "desktop") expect(pdfPageCount(await printedPdf(page)), "the PDF holds the pages shown").toBe(4);
  });

  for (const system of SYSTEMS) {
    test(`every number on the page is the board's own, in the shaper's system (${system})`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "desktop", "one computer pass is enough to pin the figures");
      test.slow();
      const board = boardWithBottom("shortboard", { center: "Deep Single Concave", channels: 6 });
      await selectSystem(page, system);
      await openSummaryOn(page, board, 3);
      const bottomPage = sheetPages(page).nth(2);

      // Two cuts, two sections, each with its three stations in words and a gauge reading.
      expect(await sectionKeys(bottomPage)).toEqual(["center", "channels"]);
      await expect(partsOn(bottomPage, "bottom-section-box-channels-caption")).toHaveText("CHANNELS: 6");
      const { center, channels } = board.resolved;
      expect(await joined(bottomPage, "bottom-section-stations-center")).toBe(
        bottomSheetStationsLine("center", { start: center.start, deepest: center.deepest, end: center.end }, board.board, system),
      );
      expect(await joined(bottomPage, "bottom-section-stations-channels")).toBe(
        bottomSheetStationsLine("channels", { start: channels.start, deepest: channels.deepest, end: channels.end }, board.board, system),
      );
      expect(await joined(bottomPage, "bottom-section-readings-center")).toMatch(/^At the deepest:\s\S/);
      expect(await partsOn(bottomPage, "bottom-section-center-gauge-value").count(), "gauge readings on the sections").toBeGreaterThan(0);

      // The depths table: DATA's rows, every one, in this system's units.
      const rows = bottomDataRows(board.resolved, board.board);
      expect(rows.length, "the board has rows to print").toBeGreaterThan(8);
      const columns = BOTTOM_COPY.depthsColumns;
      expect(await headWords(bottomPage, "bottom-depths")).toBe(
        [
          `${columns.station}${columnUnitSuffix("dim", system)}`,
          `${columns.width}${columnUnitSuffix("dim", system)}`,
          `${columns.deepest}${columnUnitSuffix("mark", system)}`,
          `${columns.railLift}${columnUnitSuffix("mark", system)}`,
          `${columns.stringerLeft}${columnUnitSuffix("mark", system)}`,
        ].join(" "),
      );
      const depthRows = await tableRows(bottomPage, "bottom-depths", 5);
      expect(depthRows).toEqual(
        rows.map((row) => [
          rowLabel(row, system),
          row.width === null ? BOTTOM_COPY.emptyCell : formatDimBare(row.width, system),
          depthCell(row.deepest, system),
          depthCell(row.railLift, system),
          row.stringerLeft === null ? BOTTOM_COPY.emptyCell : formatMarkBare(row.stringerLeft, system),
        ]),
      );
      // Non-vacuity: the cut is really in the table — some row carries a depth.
      expect(rows.some((row) => row.deepest >= BOTTOM_DATA_DEPTH_SHOWN), "a row with a depth to cut").toBe(true);
      // A depth that is there never prints as a nought: the Deepest cut and Rail lift cells are a mark, `<1/16"` (`<1`), or the dash.
      for (const cells of depthRows) {
        expect([cells[2], cells[3]], "no depth cell reads a bare nought").not.toContain(nought(system));
      }

      // The layout marks: a column for each line a shaper rules, row for row with the depths.
      const marks = bottomLayoutMarks(board.resolved, board.board);
      expect(marks.columns.length, "the channels give the marks table columns").toBeGreaterThan(1);
      expect(await headWords(bottomPage, "bottom-marks")).toBe(
        [`${columns.station}${columnUnitSuffix("dim", system)}`, ...marks.columns.map((column) => layoutMarkColumnName(column))].join(" "),
      );
      expect(await tableRows(bottomPage, "bottom-marks", marks.columns.length + 1)).toEqual(
        marks.rows.map((markRow, r) => [
          rowLabel(rows[r], system),
          ...markRow.cells.map((value) => (value === null ? BOTTOM_COPY.emptyCell : formatMarkBare(value, system))),
        ]),
      );

      // How to shape: the GUIDE's own note for each cut, word for word (the spacing said this system's way).
      const noteFor = (key: string) => guideHow(BOTTOM_GUIDE_WORDS.find((card) => card.key === key)!, system);
      expect(await howToShapeNotes(bottomPage)).toEqual([
        clean(`Center: Deep Single Concave. ${noteFor("Deep Single Concave")}`),
        clean(`Channels: 6. ${noteFor("Channels")}`),
      ]);

      const words = (await bottomPage.evaluate((svg) => svg.textContent)) ?? "";
      if (system === "metric") {
        // Not one inch mark on a Metric shaper's page (CLAUDE.md Rule 2).
        expect(words, "a Metric page carries no inch mark").not.toMatch(/["″]/);
        expect(words).toMatch(/\bmm\b/);
        expect(words).toMatch(/\bcm\b/);
      } else {
        expect(words, "an Imperial page carries no millimetres").not.toMatch(/\d\s?mm\b/);
        expect(words).toMatch(/\d"/);
      }
    });
  }

  test("a board whose cuts fill the page prints its two tables whole on a sheet of their own", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "one computer pass is enough to pin the page count");
    test.slow();
    const board = boardWithBottom("longboard", {
      nose: "Teardrop Nose Concave",
      center: "Early Double Concave",
      tail: "Spiral Vee",
      channels: 8,
    });
    // Non-vacuity: this really is a board the page cannot hold, by the rule the order form itself asks.
    const layout = bottomSheetLayout(board.resolved, board.board, "imperial", board.frontPair);
    expect(layout.cuts.length, "a cut in every section, and channels").toBe(4);
    expect(layout.tablesOnOwnSheet, "the fit rule sends this board's tables to their own sheet").toBe(true);

    await openSummaryOn(page, board, 4);
    await expectPageIs(page, 2, "Bottom Contours", 4);
    const bottomPage = sheetPages(page).nth(2);
    expect((await sectionKeys(bottomPage)).length).toBe(4);
    expect(await howToShapeNotes(bottomPage)).toHaveLength(4);
    expect((await partNames(bottomPage)).filter((name) => /^bottom-(depths|marks)/.test(name)), "no table on the page itself").toEqual([]);

    await expectPageIs(page, 3, "Bottom Contours · Tables", 4);
    const tablesPage = sheetPages(page).nth(3);
    const rows = bottomDataRows(board.resolved, board.board);
    await expect(partsOn(tablesPage, "bottom-depths-station")).toHaveCount(rows.length);
    await expect(partsOn(tablesPage, "bottom-marks-station")).toHaveCount(rows.length);
    // This board's cuts thin out to almost nothing at some stations — a depth that is there but too small for the tape. Those
    // cells read `<1/16"`, never `0"` (the founder, 2026-11-10); under a quarter of a millimetre the cell is still the dash.
    const depthCells = (await tableRows(tablesPage, "bottom-depths", 5)).map((cells) => [cells[2], cells[3]]);
    expect(depthCells).toEqual(rows.map((row) => [depthCell(row.deepest, "imperial"), depthCell(row.railLift, "imperial")]));
    expect(depthCells.flat(), "no depth cell reads a bare nought").not.toContain(nought("imperial"));
    expect(depthCells.flat().some((cell) => /^\d+\/64"$/.test(cell)), "a depth between sixteenths, read to its 64th, is on this page (non-vacuity)").toBe(true);
    expect(depthCells.flat(), "and a station where nothing is cut still reads the dash").toContain(BOTTOM_COPY.emptyCell);
    const markColumns = bottomLayoutMarks(board.resolved, board.board).columns.length;
    expect((await tableRows(tablesPage, "bottom-marks", markColumns + 1))[0].length).toBe(markColumns + 1);
    // DATA's notes on reading the tables follow them — as many as the sheet has room for, by the rule's own list.
    expect(await joined(tablesPage, "bottom-table-note")).toBe(layout.tableNotes.join(" "));
    // The founder's answer of 2026-11-11, "Make it fit": that is every note DATA has for this board — all three — and to make
    // the room the sheet's rows sit tight (their padding off, the type the same size).
    expect(layout.tableNotes, "every note DATA has prints (non-vacuity: all three)").toEqual([
      BOTTOM_COPY.depthsNote,
      layoutMarksNote(board.resolved.channels, "imperial"),
      referenceRowsNote(board.board, board.frontPair, "imperial"),
    ]);
    expect(layout.tablesTight, "the fit rule tightens the rows").toBe(true);
    const stations = await partsOn(tablesPage, "bottom-depths-station").evaluateAll((els) => els.map((el) => Number(el.getAttribute("y"))));
    expect(stations[2] - stations[1], "rows sit tight: the row pitch the layout gives a tightened sheet").toBeCloseTo(
      ORDER_FORM_LAYOUT.bottomPages.table.rowTightMm,
      3,
    );
    await expect(page.getByText("Two portrait pages, printed double-sided — plus two Bottom Contours pages.", { exact: true })).toBeVisible();
    expect(pdfPageCount(await printedPdf(page)), "the PDF holds the pages shown").toBe(4);

    await tickRailInstructions(page, 4);
    await expectPageIs(page, 3, "Bottom Contours · Tables", 5);
    await expectPageIs(page, 4, "Rail Band Reference", 5);
  });

  // Quick 261113-vya: a 12'0" board has 25 rows a table, and with layout marks the two will not share one sheet — so each takes
  // its own, the depths first. The 9'0" test above stays the pin for the one shared sheet.
  for (const system of SYSTEMS) {
    test(`a 12'0" board too long for its two tables to share a sheet prints them a sheet each, every row kept (${system})`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "desktop", "one computer pass is enough to pin the sheets");
      test.slow();
      const board = boardWithBottom(
        "longboard",
        { nose: "Teardrop Nose Concave", center: "Early Double Concave", tail: "Spiral Vee", channels: 8 },
        { lengthIn: 144, widthIn: 31 },
      );
      // Non-vacuity: this really is a board whose tables the rule splits, with the rows it is meant to keep.
      const layout = bottomSheetLayout(board.resolved, board.board, system, board.frontPair);
      expect(layout.tablesSplit, "the fit rule gives each table a sheet").toBe(true);
      expect(layout.dataRows, "a row every 6 inches and the nose tip, on a 12'0\" board").toHaveLength(25);
      expect(layout.sheets).toBe(3);

      await selectSystem(page, system);
      await openSummaryOn(page, board, 5);
      const rows = bottomDataRows(board.resolved, board.board);
      const marks = bottomLayoutMarks(board.resolved, board.board);

      expect(await partTexts(sheetPages(page).nth(0), "page-mark-page")).toEqual(["· Page 1 of 5"]);
      await expectPageIs(page, 2, "Bottom Contours", 5);
      const pageThree = sheetPages(page).nth(2);
      expect((await partNames(pageThree)).filter((name) => /^bottom-(depths|marks)/.test(name)), "no table on the page itself").toEqual([]);

      await expectPageIs(page, 3, "Bottom Contours · Depths", 5);
      const depthsPage = sheetPages(page).nth(3);
      expect((await partNames(depthsPage)).filter((name) => name.startsWith("bottom-marks")), "only the depths on the depths sheet").toEqual([]);
      const depthRows = await tableRows(depthsPage, "bottom-depths", 5);
      expect(depthRows).toHaveLength(25);
      expect(depthRows[0][0]).toBe(BOTTOM_COPY.rowTail);
      expect(depthRows[24][0]).toBe(BOTTOM_COPY.rowNoseTip);
      expect(depthRows.map((cells) => cells[0])).toEqual(rows.map((row) => rowLabel(row, system)));
      expect(await joined(depthsPage, "bottom-table-note")).toBe(layout.splitNotes.depths.join(" "));

      await expectPageIs(page, 4, "Bottom Contours · Layout Marks", 5);
      const marksPage = sheetPages(page).nth(4);
      expect((await partNames(marksPage)).filter((name) => name.startsWith("bottom-depths")), "only the marks on the marks sheet").toEqual([]);
      const markRows = await tableRows(marksPage, "bottom-marks", marks.columns.length + 1);
      expect(markRows).toHaveLength(25);
      expect(markRows[0][0]).toBe(BOTTOM_COPY.rowTail);
      expect(markRows[24][0]).toBe(BOTTOM_COPY.rowNoseTip);
      expect(markRows).toEqual(
        marks.rows.map((markRow, r) => [
          rowLabel(rows[r], system),
          ...markRow.cells.map((value) => (value === null ? BOTTOM_COPY.emptyCell : formatMarkBare(value, system))),
        ]),
      );
      expect(await joined(marksPage, "bottom-table-note")).toBe(layout.splitNotes.marks.join(" "));
      expect(layout.splitNotes.marks[0], "the marks sheet carries the layout-marks note").toBe(layoutMarksNote(board.resolved.channels, system));

      // Rows as they are everywhere else: nothing tightened to make this fit.
      for (const sheet of [depthsPage, marksPage]) {
        const ys = await partsOn(sheet, "bottom-depths-station").or(partsOn(sheet, "bottom-marks-station")).evaluateAll((els) => els.map((el) => Number(el.getAttribute("y"))));
        expect(ys[2] - ys[1], "the ordinary row pitch").toBeCloseTo(ORDER_FORM_LAYOUT.bottomPages.table.rowMm, 3);
      }
      await expect(page.getByText("Two portrait pages, printed double-sided — plus three Bottom Contours pages.", { exact: true })).toBeVisible();

      if (system === "metric") {
        for (const sheet of [depthsPage, marksPage]) {
          expect((await sheet.evaluate((svg) => svg.textContent)) ?? "", "a Metric sheet carries no inch mark").not.toContain('"');
        }
        expect((await marksPage.evaluate((svg) => svg.textContent)) ?? "", "the marks sheet names its unit").toContain("(mm)");
      }
      expect(pdfPageCount(await printedPdf(page)), "the PDF holds the pages shown").toBe(5);

      // The Rail Band Instructions still print last, and the page marks count the extra sheet.
      await tickRailInstructions(page, 5);
      expect(await partTexts(sheetPages(page).nth(0), "page-mark-page")).toEqual(["· Page 1 of 6"]);
      await expectPageIs(page, 4, "Bottom Contours · Layout Marks", 6);
      await expectPageIs(page, 5, "Rail Band Reference", 6);
      await expect(
        page.getByText("Two portrait pages, printed double-sided — plus three Bottom Contours pages and a Rail Band Instructions page.", { exact: true }),
      ).toBeVisible();
    });
  }
});

/**
 * The BOTTOM CONTOURS pages on the boards that fill them most (Phase 17, D-29 — the backstop for the plan's edge E20: "the worst
 * bottom still prints, every table row on paper"; quick 261125-v2j's two boards where the picture gives room).
 *
 * The pages are laid out by arithmetic (`components/summary/bottom-sheet-fit.ts` decides, from the board alone, whether the two
 * tables stay on the page or take a sheet of their own), and arithmetic about a page is only as good as the page agrees with it.
 * Seven boards: the fullest bottom the rule keeps on one page, a long board with three cuts, the worst bottom there is (a cut in
 * every section and eight channels on the longest stock board, nineteen rows under eleven columns of marks), the same worst
 * bottom on the widest stock board, the longest board the app makes (12'0" x 31", 25 rows a table) whose two tables take a sheet
 * each (quick 261113-vya), and two boards whose own parts fill the page once the tables have gone — that same Fish with a Rail
 * Roll on its Teardrop, and a 5'6" x 25" Fish drawn at the picture's cap. On every one, in both systems, on the page SUMMARY
 * draws: the pages the fit rule names, each titled and numbered, the sheets that carry tables carrying every row, every word
 * inside the sheet's border and above the page mark, and the PDF holding as many pages as SUMMARY shows.
 */
const BOTTOM_FIT_BOARDS: {
  name: string;
  preset: string;
  picks: BottomPicks;
  size?: { lengthIn: number; widthIn: number };
  tablesOnOwnSheet: boolean;
  tablesSplit: boolean;
  /** Whether the rule draws the board in the picture a few dots under its natural room so the page fits (quick 261125-v2j). */
  pictureGivesRoom?: boolean;
}[] = [
  {
    name: "the fullest bottom the page holds whole — a Shortboard with a Deep Single Concave and 6 channels",
    preset: "shortboard",
    picks: { center: "Deep Single Concave", channels: 6 },
    tablesOnOwnSheet: false,
    tablesSplit: false,
  },
  {
    name: "a Longboard with a cut in every section",
    preset: "longboard",
    picks: { nose: "Teardrop Nose Concave", center: "Continuous Belly / Rolled Mid", tail: "Rolled Vee" },
    tablesOnOwnSheet: true,
    tablesSplit: false,
  },
  {
    name: "the worst bottom — a Longboard with a cut in every section and 8 channels",
    preset: "longboard",
    picks: { nose: "Teardrop Nose Concave", center: "Early Double Concave", tail: "Spiral Vee", channels: 8 },
    tablesOnOwnSheet: true,
    tablesSplit: false,
  },
  {
    name: "the fullest page of drawings — a Fish with a cut in every section and 8 channels",
    preset: "fish",
    picks: { nose: "Teardrop Nose Concave", center: "Early Double Concave", tail: "Spiral Vee", channels: 8 },
    tablesOnOwnSheet: true,
    tablesSplit: false,
  },
  {
    name: "the longest board — a 12'0\" x 31\" Longboard with a cut in every section and 8 channels",
    preset: "longboard",
    picks: { nose: "Teardrop Nose Concave", center: "Early Double Concave", tail: "Spiral Vee", channels: 8 },
    size: { lengthIn: 144, widthIn: 31 },
    tablesOnOwnSheet: true,
    tablesSplit: true,
  },
  {
    name: "the founder's longer note on the fullest page of drawings — a Fish with a cut in every section, 8 channels and a 1/8\" Rail Roll",
    preset: "fish",
    picks: { nose: "Teardrop Nose Concave", center: "Early Double Concave", tail: "Spiral Vee", channels: 8, noseRailRollIn: 1 / 8 },
    tablesOnOwnSheet: true,
    tablesSplit: false,
    pictureGivesRoom: true,
  },
  {
    name: "a page that ran over before quick 261125-v2j — a 5'6\" x 25\" Fish with a cut in every section and 8 channels",
    preset: "fish",
    picks: { nose: "Teardrop Nose Concave", center: "Early Double Concave", tail: "Spiral Vee", channels: 8 },
    size: { lengthIn: 66, widthIn: 25 },
    tablesOnOwnSheet: true,
    tablesSplit: false,
    pictureGivesRoom: true,
  },
];

test.describe("Summary — the BOTTOM CONTOURS pages on the boards that fill them most (Phase 17, D-29)", () => {
  test.beforeEach(async ({ page }) => {
    await dismissChrome(page);
  });

  for (const fit of BOTTOM_FIT_BOARDS) {
    for (const system of SYSTEMS) {
      test(`${fit.name}: the pages the rule names, every row, every word inside its sheet, and the PDF's page count (${system})`, async ({ page }, testInfo) => {
        test.skip(testInfo.project.name !== "desktop", "one computer pass is enough; the PDF is read from the computer's print frame");
        test.slow(); // a four-to-six page form, then a PDF

        const board = boardWithBottom(fit.preset, fit.picks, fit.size);
        const layout = bottomSheetLayout(board.resolved, board.board, system, board.frontPair);
        const rows = bottomDataRows(board.resolved, board.board).length;
        const markColumns = bottomLayoutMarks(board.resolved, board.board).columns.length;
        // Non-vacuity: the board is the case its name says, by the rule the order form itself asks.
        expect(layout.tablesOnOwnSheet, `${fit.name}: the fit rule's answer`).toBe(fit.tablesOnOwnSheet);
        expect(layout.tablesSplit, `${fit.name}: the fit rule's answer on a sheet each`).toBe(fit.tablesSplit);
        // The picture gives room exactly on the boards that say so; the five boards before quick 261125-v2j keep theirs whole.
        expect(layout.topViewRoom < bottomTopViewBox(board.board, layout.cuts.length).room, `${fit.name}: the picture gives room`).toBe(
          fit.pictureGivesRoom ?? false,
        );
        expect(rows, `${fit.name}: rows to print`).toBeGreaterThan(10);
        const pageCount = 2 + layout.sheets;

        await selectSystem(page, system);
        await openSummaryOn(page, board, pageCount);

        // The page after the reference is the BOTTOM CONTOURS page, with the parts the rule names.
        await expectPageIs(page, 2, "Bottom Contours", pageCount);
        const bottomPage = sheetPages(page).nth(2);
        const names = await partNames(bottomPage);
        expect(await sectionKeys(bottomPage), `${fit.name}: a section for every cut`).toEqual(layout.cuts.map((cut) => cut.key));
        expect(names.includes("bottom-top-box"), "the bottom from above").toBe(true);
        expect(names.includes("bottom-notes-box"), "how to shape").toBe(true);
        expect(names.includes("bottom-depths-box"), "the tables stay on the page exactly when the rule keeps them").toBe(!fit.tablesOnOwnSheet);
        expect(await howToShapeNotes(bottomPage), "a How to shape note for each cut").toHaveLength(layout.cuts.length);

        // The tables' sheets: none (they stay on the page), one, or — on a board too long for both — one each.
        const tablesPages = fit.tablesSplit ? [3, 4] : fit.tablesOnOwnSheet ? [3] : [];
        const tableRowCounts: number[] = [];
        if (!fit.tablesOnOwnSheet) {
          tableRowCounts.push(await partsOn(bottomPage, "bottom-depths-station").count());
          if (markColumns > 0) tableRowCounts.push(await partsOn(bottomPage, "bottom-marks-station").count());
        }
        for (const [k, index] of tablesPages.entries()) {
          const sheet = sheetPages(page).nth(index);
          const title = fit.tablesSplit ? (k === 0 ? "Bottom Contours · Depths" : "Bottom Contours · Layout Marks") : "Bottom Contours · Tables";
          await expectPageIs(page, index, title, pageCount);
          tableRowCounts.push(await partsOn(sheet, "bottom-depths-station").count());
          tableRowCounts.push(await partsOn(sheet, "bottom-marks-station").count());
          // DATA's notes on reading the tables follow them only where the rule found room.
          const notes = fit.tablesSplit ? (k === 0 ? layout.splitNotes.depths : layout.splitNotes.marks) : layout.tableNotes;
          expect(await joined(sheet, "bottom-table-note"), `tables sheet ${k + 1}'s notes`).toBe(notes.join(" "));
        }
        // Both tables, every row (a split gives each its own sheet, so the other count on each sheet is zero).
        const kept = tableRowCounts.filter((count) => count > 0);
        expect(kept, `${fit.name}: both tables, every row`).toEqual(markColumns > 0 ? [rows, rows] : [rows]);

        // The sheet after the tables (when the notes need their own) and the Rail Band Instructions' absence: the count is the rule's.
        expect(await sheetPages(page).count()).toBe(pageCount);

        // Every word of every page stands inside the sheet's border, and the body stops above the page mark.
        for (let i = 0; i < pageCount; i += 1) {
          const sheet = sheetPages(page).nth(i);
          const fitCheck = await sheet.evaluate((svg) => {
            const border = svg.querySelector('[data-sheet-part="sheet-border"]')!.getBoundingClientRect();
            const mark = svg.querySelector('[data-sheet-part="page-mark-title"]')!.getBoundingClientRect();
            let outside = 0;
            let lowestBody = -Infinity;
            for (const text of svg.querySelectorAll("text[data-sheet-text]")) {
              const r = text.getBoundingClientRect();
              if (r.left < border.left - 0.5 || r.right > border.right + 0.5 || r.top < border.top - 0.5 || r.bottom > border.bottom + 0.5) outside += 1;
              const part = text.getAttribute("data-sheet-part") ?? "";
              if (!part.startsWith("page-mark-")) lowestBody = Math.max(lowestBody, r.bottom);
            }
            return { outside, clearOfMark: mark.top - lowestBody };
          });
          console.log(`[bottom-fit] ${fit.preset} ${system} page ${i + 1}: words outside ${fitCheck.outside}, clear of the mark ${fitCheck.clearOfMark.toFixed(1)} dots`);
          expect(fitCheck.outside, `${fit.name} (${system}): page ${i + 1} has words outside its border`).toBe(0);
          expect(fitCheck.clearOfMark, `${fit.name} (${system}): page ${i + 1}'s words run into the page mark`).toBeGreaterThanOrEqual(-0.5);
        }

        // The PDF holds exactly as many pages as the form has pages.
        expect(pdfPageCount(await printedPdf(page)), `${fit.name} (${system}): one PDF page for each page shown`).toBe(pageCount);
      });
    }
  }
});

/**
 * The Rail Roll's line on paper (the founder, 2026-11-25, quick 261125-v2j): a nose concave's How to shape on the printed page
 * ends with the founder's line only when the board's nose concave has a Rail Roll above 0; with none, the page prints the note it
 * always did. Every expected word comes from the GUIDE's words module.
 */
test.describe("Summary — the printed nose concave's How to shape carries the Rail Roll's line only with a roll (quick 261125-v2j)", () => {
  test.beforeEach(async ({ page }) => {
    await dismissChrome(page);
  });

  const picks = { nose: "Blended Nose Concave", center: "Deep Single Concave" } as const;
  const card = BOTTOM_GUIDE_WORDS.find((c) => c.key === picks.nose)!;

  /** The printed note of the board's nose cut, and the head the page runs in before it. */
  async function noseNote(page: Page, board: BoardWithBottom, system: UnitsSystem) {
    const layout = bottomSheetLayout(board.resolved, board.board, system, board.frontPair);
    const index = layout.cuts.findIndex((cut) => cut.key === "nose");
    expect(index, "the board has a nose cut").toBeGreaterThanOrEqual(0);
    const notes = await howToShapeNotes(sheetPages(page).nth(2));
    expect(notes).toHaveLength(layout.cuts.length);
    return { note: notes[index], head: layout.notes[index].head };
  }

  for (const system of SYSTEMS) {
    test(`a Blended Nose Concave with a 1/8" Rail Roll ends its note with the founder's line (${system})`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "desktop", "one computer pass is enough to read the words");
      test.slow();
      const board = boardWithBottom("shortboard", { ...picks, noseRailRollIn: 1 / 8 });
      expect(board.resolved.nose.railRoll, "the board's nose concave has a roll").toBeGreaterThan(0);
      await selectSystem(page, system);
      await openSummaryOn(page, board, 3);
      const { note, head } = await noseNote(page, board, system);
      expect(note).toBe(clean(`${head}. ${guideHow(card, system)}`));
      expect(note.endsWith(clean(RAIL_ROLL_HOW)), "the note ends with the line").toBe(true);
    });
  }

  test("the same board with no Rail Roll prints the note without the line (imperial)", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "one computer pass is enough to read the words");
    test.slow();
    const board = boardWithBottom("shortboard", picks);
    expect(board.resolved.nose.railRoll, "the board's nose concave has no roll").toBe(0);
    await openSummaryOn(page, board, 3);
    const { note, head } = await noseNote(page, board, "imperial");
    expect(note).toBe(clean(`${head}. ${guideHowOnPaper(card, "imperial", 0)}`));
    expect(note.endsWith(clean(RAIL_ROLL_HOW)), "no line without a roll").toBe(false);
    expect(note).not.toContain(clean(RAIL_ROLL_HOW));
  });
});
