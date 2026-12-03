import { expect, test, type Locator, type Page } from "@playwright/test";
import { BOTTOM_COPY, layoutMarkColumnName, layoutMarksNote, referenceRowsNote } from "../components/bottom/bottom-copy";
import { BOTTOM_GUIDE_WORDS, guideHow, guideHowOnPaper, RAIL_ROLL_HOW } from "../components/bottom/bottom-guide-words";
import { bottomSheetLayout, bottomSheetStationsLine } from "../components/summary/bottom-sheet-fit";
import { BOTTOM_DATA_DEPTH_SHOWN, bottomDataRows, bottomLayoutMarks, type BottomDataRow } from "../lib/geometry/bottom";
import { columnUnitSuffix, formatBottomDepthBare, formatDimBare, formatMarkBare } from "../lib/geometry/measure-display";
import type { Mm, UnitsSystem } from "../lib/geometry/units";
import { boardWithBottom, openOnBoard, type BoardWithBottom } from "./helpers/bottom-print";

/**
 * The order form's BOTTOM CONTOURS page (Phase 17, D-29; UI-SPEC §8) — the page a shaper takes to the bay to cut the
 * bottom from: the bottom from above, a section at each cut's deepest station, DATA's two tables, and a How to shape
 * note for each cut.
 *
 * What this file proves, on the real page:
 *
 * - a flat board's order form is the two pages it always was (three with the Rail Band Instructions ticked), with no
 *   such page anywhere;
 * - one cut adds the page, third, numbered with the others, and the Rail Band Instructions follow it;
 * - every number on the page is the board's own, said in the system the shaper picked — in Metric the stations read in
 *   centimetres, the depths and marks in whole millimetres, and not one inch mark is left on the page;
 * - a board whose cuts fill the page prints its two tables whole on a sheet of their own, never dropped;
 * - and a 12'0" board, whose 25 rows will not let the two tables share even that sheet, prints them a sheet each
 *   (quick 261113-vya), every row kept from Tail to Nose tip.
 *
 * Boards with a bottom are opened through `helpers/bottom-print.ts`, which builds them with the BOTTOM screen's own
 * starting numbers; no expected figure below is typed — each is read from the board through the app's own unit rules
 * (CLAUDE.md Rules 1 and 2). Whether the page FITS its sheet, on both papers and on a phone's, is
 * `e2e/summary-planing.spec.ts`'s sweep.
 */

const SYSTEMS: UnitsSystem[] = ["imperial", "metric"];

const BANNER_DISMISSAL_KEY = "shaper-sign-in-banner-dismissed";
const TOOLBAR_TIP_DISMISSAL_KEY = "shaper-toolbar-tip-dismissed";

/** `e2e/summary-planing.spec.ts`'s own, copied per this repo's convention that each spec carries its helpers. */
async function dismissChrome(page: Page) {
  await page.addInitScript((key) => {
    window.sessionStorage.setItem(key, "true");
  }, BANNER_DISMISSAL_KEY);
  await page.addInitScript((key) => {
    window.localStorage.setItem(key, "true");
  }, TOOLBAR_TIP_DISMISSAL_KEY);
}

/** `e2e/summary-planing.spec.ts`'s own: the localStorage key and the cookie the server paints its first page from. */
async function selectSystem(page: Page, system: UnitsSystem) {
  if (system === "metric") {
    await page.addInitScript(() => window.localStorage.setItem("shaper-units", "metric"));
    await page.context().addCookies([{ name: "shaper-units", value: "metric", domain: "localhost", path: "/" }]);
  }
}

function sheets(page: Page): Locator {
  return page.locator("[data-order-form-sheet]");
}

/** A sheet's foot reads its title, the site's address and `Page N of M` — the spaces matched loosely, since a
 * browser may hand back a non-breaking one. */
function pageMark(title: string, page: number, of: number): RegExp {
  return new RegExp(`${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s")}[\\s\\S]*Page\\s${page}\\sof\\s${of}\\s*$`);
}

/**
 * Ticks "Include Rail Band Instructions in Print" under the paper and waits for its sheet. Retried until the tick
 * lands, because a tap made before React owns the box is lost — and never tapped twice, which would untick it.
 */
async function tickRailInstructions(page: Page, sheetsBefore: number) {
  const label = page.getByText("Include Rail Band Instructions in Print", { exact: true });
  await expect(async () => {
    if ((await sheets(page).count()) === sheetsBefore) await label.click({ timeout: 2_000 });
    await expect(sheets(page)).toHaveCount(sheetsBefore + 1, { timeout: 2_000 });
  }).toPass({ timeout: 60_000 });
}

/** Opens SUMMARY on a board with a bottom and waits until the kept board — not the stock one drawn first — is up. */
async function openSummaryOn(page: Page, board: BoardWithBottom) {
  await openOnBoard(page, board);
  await page.goto("/design/summary");
  await expect(page.locator("[data-bottom-sheet]")).toBeVisible({ timeout: 60_000 });
}

/**
 * DATA's own cell rules (`bottomDepthCell` in `components/bottom/bottom-copy.ts`), which the printed tables follow word
 * for word — spelled out again here so the page is judged by the rule, not by the function that draws it. Under a
 * quarter of a millimetre nothing is cut and the cell is the dash; a depth that is there reads to the nearest 1/64" (a
 * tenth of a millimetre under a head that carries `mm`) and never a nought (the founder, 2026-11-10; to 1/64" and 0.1 mm,
 * quick 261116-tqs, D-09).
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

/** A table's body, as rows of cell text. */
async function tableCells(table: Locator): Promise<string[][]> {
  return table.locator("tbody tr").evaluateAll((rows) =>
    rows.map((row) => [...row.children].map((cell) => (cell.textContent ?? "").replace(/\s+/g, " ").trim())),
  );
}
async function tableHeads(table: Locator): Promise<string[]> {
  return table.locator("thead th").evaluateAll((cells) => cells.map((cell) => (cell.textContent ?? "").replace(/\s+/g, " ").trim()));
}

// PARKED (quick 261202-v6c plan 07): SUMMARY now shows the PDF's own pages, so this block's locators on today's HTML sheet no longer
// exist. Plan 261202-v6c-08 rewrites it against the new pages and the PDF and removes the fixme; its promises are kept, not dropped.
test.describe.fixme("Summary — the printed BOTTOM CONTOURS page (Phase 17, D-29)", () => {
  test.beforeEach(async ({ page }) => {
    await dismissChrome(page);
  });

  test("a flat board's order form is the two pages it always was — three with the Rail Band Instructions", async ({ page }) => {
    test.slow(); // the first draw of SUMMARY on a dev server, then a second layout with the tick
    await page.goto("/design/summary");

    await expect(sheets(page)).toHaveCount(2);
    await expect(sheets(page).nth(0)).toHaveText(/Page\s1\sof\s2\s*$/);
    await expect(sheets(page).nth(1)).toHaveText(pageMark("Shaper Reference", 2, 2));
    await expect(page.locator("[data-bottom-sheet]")).toHaveCount(0);
    await expect(page.locator("[data-bottom-tables-sheet]")).toHaveCount(0);
    await expect(page.getByText("Two portrait pages — print double-sided for a front-and-back form.", { exact: true })).toBeVisible();

    await tickRailInstructions(page, 2);
    await expect(sheets(page).nth(0)).toHaveText(/Page\s1\sof\s3\s*$/);
    await expect(sheets(page).nth(2)).toHaveText(pageMark("Rail Band Reference", 3, 3));
    await expect(page.locator("[data-bottom-sheet]")).toHaveCount(0);
    await expect(
      page.getByText("Two portrait pages, printed double-sided — plus a single-sided Rail Band Instructions page.", { exact: true }),
    ).toBeVisible();
  });

  test("a Deep Single Concave adds the page third, and the Rail Band Instructions follow it", async ({ page }) => {
    test.slow(); // two layouts of a four-sheet form on a dev server
    const board = boardWithBottom("shortboard", { center: "Deep Single Concave" });
    await openSummaryOn(page, board);

    await expect(sheets(page)).toHaveCount(3);
    await expect(sheets(page).nth(0)).toHaveText(/Page\s1\sof\s3\s*$/);
    await expect(sheets(page).nth(1)).toHaveText(pageMark("Shaper Reference", 2, 3));
    const bottomSheet = sheets(page).nth(2);
    await expect(bottomSheet.locator("[data-bottom-sheet]")).toHaveCount(1);
    await expect(bottomSheet).toHaveText(pageMark("Bottom Contours", 3, 3));

    // Its caption, and the cut's own head over its section.
    const body = bottomSheet.locator("[data-bottom-sheet]");
    await expect(body.getByText("Bottom Contours", { exact: true })).toBeVisible();
    await expect(body.getByText("Center: Deep Single Concave", { exact: true })).toBeVisible();
    await expect(body.locator('[data-bottom-sheet-section="center"]')).toBeVisible();
    await expect(body.locator("[data-bottom-sheet-section]")).toHaveCount(1);
    await expect(body.locator('[data-bottom-sheet-height="center"]')).toHaveText(/×\s?4/);

    // The four parts, top to bottom: the bottom from above, the section, the tables, how to shape it.
    const tops: number[] = [];
    for (const part of ["top", "sections", "tables", "notes"]) {
      const box = await body.locator(`[data-bottom-sheet-part="${part}"]`).boundingBox();
      expect(box, `the page's ${part} part is drawn`).not.toBeNull();
      expect(box!.height, `the page's ${part} part has a height`).toBeGreaterThan(10);
      tops.push(box!.y);
    }
    expect([...tops].sort((a, b) => a - b), "the four parts stand in order down the page").toEqual(tops);

    // The top view carries its marks: the wide point and the front fins above, the cut's three stations below.
    await expect(body.locator("[data-bottom-sheet-mark]")).toHaveCount(2);
    await expect(body.locator('[data-bottom-sheet-row="center"]')).toHaveText(/Start[\s\S]*Deepest[\s\S]*End/i);
    await expect(body.locator('[data-bottom-sheet-deepest="center"]')).toHaveCount(1);

    await tickRailInstructions(page, 3);
    await expect(sheets(page).nth(0)).toHaveText(/Page\s1\sof\s4\s*$/);
    await expect(sheets(page).nth(2).locator("[data-bottom-sheet]")).toHaveCount(1);
    await expect(sheets(page).nth(2)).toHaveText(pageMark("Bottom Contours", 3, 4));
    await expect(sheets(page).nth(3)).toHaveText(pageMark("Rail Band Reference", 4, 4));
  });

  for (const system of SYSTEMS) {
    test(`every number on the page is the board's own, in the shaper's system (${system})`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "desktop", "one computer pass is enough to pin the figures");
      test.slow();
      const board = boardWithBottom("shortboard", { center: "Deep Single Concave", channels: 6 });
      await selectSystem(page, system);
      await openSummaryOn(page, board);
      const body = page.locator("[data-bottom-sheet]");

      // Two cuts, two sections, each with its three stations in words and a gauge reading.
      await expect(body.locator("[data-bottom-sheet-section]")).toHaveCount(2);
      await expect(body.getByText("Channels: 6", { exact: true })).toBeVisible();
      const { center, channels } = board.resolved;
      await expect(body.locator('[data-bottom-sheet-stations="center"]')).toHaveText(
        bottomSheetStationsLine("center", { start: center.start, deepest: center.deepest, end: center.end }, board.board, system),
      );
      await expect(body.locator('[data-bottom-sheet-stations="channels"]')).toHaveText(
        bottomSheetStationsLine("channels", { start: channels.start, deepest: channels.deepest, end: channels.end }, board.board, system),
      );
      await expect(body.locator('[data-bottom-sheet-readings="center"]')).toHaveText(/^At the deepest:\s\S/);
      expect(await body.locator("[data-bottom-sheet-gauge]").count(), "gauge readings on the sections").toBeGreaterThan(0);

      // The depths table: DATA's rows, every one, in this system's units.
      const rows = bottomDataRows(board.resolved, board.board);
      expect(rows.length, "the board has rows to print").toBeGreaterThan(8);
      const columns = BOTTOM_COPY.depthsColumns;
      const depths = body.locator("table[data-bottom-sheet-depths]");
      expect(await tableHeads(depths)).toEqual([
        `${columns.station}${columnUnitSuffix("dim", system)}`,
        `${columns.width}${columnUnitSuffix("dim", system)}`,
        `${columns.deepest}${columnUnitSuffix("mark", system)}`,
        `${columns.railLift}${columnUnitSuffix("mark", system)}`,
        `${columns.stringerLeft}${columnUnitSuffix("mark", system)}`,
      ]);
      expect(await tableCells(depths)).toEqual(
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
      // A depth that is there never prints as a nought: the Deepest cut and Rail lift cells are a mark, `<1/16"`
      // (`<1`), or the dash.
      for (const cells of await tableCells(depths)) {
        expect([cells[2], cells[3]], "no depth cell reads a bare nought").not.toContain(nought(system));
      }

      // The layout marks: a column for each line a shaper rules, row for row with the depths.
      const marks = bottomLayoutMarks(board.resolved, board.board);
      expect(marks.columns.length, "the channels give the marks table columns").toBeGreaterThan(1);
      const marksTable = body.locator("table[data-bottom-sheet-marks]");
      expect(await tableHeads(marksTable)).toEqual([
        `${columns.station}${columnUnitSuffix("dim", system)}`,
        ...marks.columns.map((column) => layoutMarkColumnName(column)),
      ]);
      expect(await tableCells(marksTable)).toEqual(
        marks.rows.map((markRow, r) => [
          rowLabel(rows[r], system),
          ...markRow.cells.map((value) => (value === null ? BOTTOM_COPY.emptyCell : formatMarkBare(value, system))),
        ]),
      );

      // How to shape: the GUIDE's own note for each cut, word for word (the spacing said this system's way).
      const noteFor = (key: string) => guideHow(BOTTOM_GUIDE_WORDS.find((card) => card.key === key)!, system);
      const notes = body.locator('[data-bottom-sheet-part="notes"] p');
      await expect(notes).toHaveCount(2);
      await expect(notes.nth(0)).toHaveText(`Center: Deep Single Concave. ${noteFor("Deep Single Concave")}`);
      await expect(notes.nth(1)).toHaveText(`Channels: 6. ${noteFor("Channels")}`);

      const words = (await body.textContent()) ?? "";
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
    test.skip(testInfo.project.name !== "desktop", "one computer pass is enough to pin the sheet count");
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

    await openSummaryOn(page, board);
    await expect(sheets(page)).toHaveCount(4);
    const bottomSheet = sheets(page).nth(2);
    await expect(bottomSheet).toHaveText(pageMark("Bottom Contours", 3, 4));
    await expect(bottomSheet.locator("[data-bottom-sheet-section]")).toHaveCount(4);
    await expect(bottomSheet.locator('[data-bottom-sheet-part="notes"] p')).toHaveCount(4);
    await expect(bottomSheet.locator("table")).toHaveCount(0);

    const tablesSheet = sheets(page).nth(3);
    await expect(tablesSheet.locator("[data-bottom-tables-sheet]")).toHaveCount(1);
    await expect(tablesSheet).toHaveText(pageMark("Bottom Contours · Tables", 4, 4));
    const rows = bottomDataRows(board.resolved, board.board);
    await expect(tablesSheet.locator("table[data-bottom-sheet-depths] tbody tr")).toHaveCount(rows.length);
    await expect(tablesSheet.locator("table[data-bottom-sheet-marks] tbody tr")).toHaveCount(rows.length);
    // This board's cuts thin out to almost nothing at some stations — a depth that is there but too small for the
    // tape. Those cells read `<1/16"`, never `0"` (the founder, 2026-11-10); under a quarter of a millimetre the cell
    // is still the dash.
    const depthCells = (await tableCells(tablesSheet.locator("table[data-bottom-sheet-depths]"))).map((cells) => [cells[2], cells[3]]);
    expect(depthCells).toEqual(rows.map((row) => [depthCell(row.deepest, "imperial"), depthCell(row.railLift, "imperial")]));
    expect(depthCells.flat(), "no depth cell reads a bare nought").not.toContain(nought("imperial"));
    expect(depthCells.flat().some((cell) => /^\d+\/64"$/.test(cell)), "a depth between sixteenths, read to its 64th, is on this page (non-vacuity)").toBe(true);
    expect(depthCells.flat(), "and a station where nothing is cut still reads the dash").toContain(BOTTOM_COPY.emptyCell);
    await expect(tablesSheet.locator("table[data-bottom-sheet-marks] thead th")).toHaveCount(
      bottomLayoutMarks(board.resolved, board.board).columns.length + 1,
    );
    // DATA's notes on reading the tables follow them — as many as the sheet has room for, by the rule's own list.
    await expect(tablesSheet.locator('[data-bottom-sheet-part="table-notes"] p')).toHaveText(layout.tableNotes);
    // The founder's answer of 2026-11-11, "Make it fit": that is every note DATA has for this board — all three — and
    // to make the room the sheet's rows sit tight (their padding off, the type the same size).
    expect(layout.tableNotes, "every note DATA has prints (non-vacuity: all three)").toEqual([
      BOTTOM_COPY.depthsNote,
      layoutMarksNote(board.resolved.channels, "imperial"),
      referenceRowsNote(board.board, board.frontPair, "imperial"),
    ]);
    await expect(tablesSheet.locator('[data-bottom-tables-sheet][data-bottom-rows="tight"]')).toHaveCount(1);
    await expect(page.getByText("Two portrait pages, printed double-sided — plus two Bottom Contours pages.", { exact: true })).toBeVisible();

    await tickRailInstructions(page, 4);
    await expect(sheets(page).nth(3)).toHaveText(pageMark("Bottom Contours · Tables", 4, 5));
    await expect(sheets(page).nth(4)).toHaveText(pageMark("Rail Band Reference", 5, 5));
  });

  // Quick 261113-vya: a 12'0" board has 25 rows a table, and with layout marks the two will not share one sheet — so
  // each takes its own, the depths first. The 9'0" test above stays the pin for the one shared sheet.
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
      await openSummaryOn(page, board);
      const rows = bottomDataRows(board.resolved, board.board);
      const marks = bottomLayoutMarks(board.resolved, board.board);

      await expect(sheets(page)).toHaveCount(5);
      await expect(sheets(page).nth(0)).toHaveText(/Page\s1\sof\s5\s*$/);
      const pageThree = sheets(page).nth(2);
      await expect(pageThree).toHaveText(pageMark("Bottom Contours", 3, 5));
      await expect(pageThree.locator("table")).toHaveCount(0);

      const depthsSheet = sheets(page).nth(3);
      await expect(depthsSheet).toHaveText(pageMark("Bottom Contours · Depths", 4, 5));
      await expect(depthsSheet.locator("table")).toHaveCount(1);
      const depths = depthsSheet.locator("table[data-bottom-sheet-depths]");
      await expect(depths.locator("tbody tr")).toHaveCount(25);
      const depthRows = await tableCells(depths);
      expect(depthRows[0][0]).toBe(BOTTOM_COPY.rowTail);
      expect(depthRows[24][0]).toBe(BOTTOM_COPY.rowNoseTip);
      expect(depthRows.map((cells) => cells[0])).toEqual(rows.map((row) => rowLabel(row, system)));
      await expect(depthsSheet.locator('[data-bottom-sheet-part="table-notes"] p')).toHaveText(layout.splitNotes.depths);

      const marksSheet = sheets(page).nth(4);
      await expect(marksSheet).toHaveText(pageMark("Bottom Contours · Layout Marks", 5, 5));
      await expect(marksSheet.locator("table")).toHaveCount(1);
      const marksTable = marksSheet.locator("table[data-bottom-sheet-marks]");
      await expect(marksTable.locator("tbody tr")).toHaveCount(25);
      await expect(marksTable.locator("thead th")).toHaveCount(marks.columns.length + 1);
      const markRows = await tableCells(marksTable);
      expect(markRows[0][0]).toBe(BOTTOM_COPY.rowTail);
      expect(markRows[24][0]).toBe(BOTTOM_COPY.rowNoseTip);
      expect(markRows).toEqual(
        marks.rows.map((markRow, r) => [
          rowLabel(rows[r], system),
          ...markRow.cells.map((value) => (value === null ? BOTTOM_COPY.emptyCell : formatMarkBare(value, system))),
        ]),
      );
      await expect(marksSheet.locator('[data-bottom-sheet-part="table-notes"] p')).toHaveText(layout.splitNotes.marks);
      expect(layout.splitNotes.marks[0], "the marks sheet carries the layout-marks note").toBe(layoutMarksNote(board.resolved.channels, system));

      // Rows as they are everywhere else: nothing tightened to make this fit.
      await expect(page.locator('[data-bottom-rows="tight"]')).toHaveCount(0);
      await expect(page.getByText("Two portrait pages, printed double-sided — plus three Bottom Contours pages.", { exact: true })).toBeVisible();

      if (system === "metric") {
        for (const sheet of [depthsSheet, marksSheet]) {
          expect((await sheet.locator("[data-bottom-tables-sheet]").textContent()) ?? "", "a Metric sheet carries no inch mark").not.toContain('"');
        }
        expect((await marksSheet.locator("[data-bottom-tables-sheet]").textContent()) ?? "").toContain("(mm)");
      }

      // The Rail Band Instructions still print last, and the page marks count the extra sheet.
      await tickRailInstructions(page, 5);
      await expect(sheets(page).nth(0)).toHaveText(/Page\s1\sof\s6\s*$/);
      await expect(sheets(page).nth(4)).toHaveText(pageMark("Bottom Contours · Layout Marks", 5, 6));
      await expect(sheets(page).nth(5)).toHaveText(pageMark("Rail Band Reference", 6, 6));
      await expect(
        page.getByText("Two portrait pages, printed double-sided — plus three Bottom Contours pages and a Rail Band Instructions page.", { exact: true }),
      ).toBeVisible();
    });
  }
});

/**
 * The Rail Roll's line on paper (the founder, 2026-11-25, quick 261125-v2j): a nose concave's How to shape on the printed
 * page ends with the founder's line only when the board's nose concave has a Rail Roll above 0; with none, the page
 * prints the note it always did. Every expected word comes from the GUIDE's words module.
 */
// PARKED (quick 261202-v6c plan 07): SUMMARY now shows the PDF's own pages, so this block's locators on today's HTML sheet no longer
// exist. Plan 261202-v6c-08 rewrites it against the new pages and the PDF and removes the fixme; its promises are kept, not dropped.
test.describe.fixme("Summary — the printed nose concave's How to shape carries the Rail Roll's line only with a roll (quick 261125-v2j)", () => {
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
    const notes = page.locator('[data-bottom-sheet] [data-bottom-sheet-part="notes"] p');
    await expect(notes).toHaveCount(layout.cuts.length);
    return { note: notes.nth(index), head: layout.notes[index].head };
  }

  for (const system of SYSTEMS) {
    test(`a Blended Nose Concave with a 1/8" Rail Roll ends its note with the founder's line (${system})`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "desktop", "one computer pass is enough to read the words");
      test.slow();
      const board = boardWithBottom("shortboard", { ...picks, noseRailRollIn: 1 / 8 });
      expect(board.resolved.nose.railRoll, "the board's nose concave has a roll").toBeGreaterThan(0);
      await selectSystem(page, system);
      await openSummaryOn(page, board);
      const { note, head } = await noseNote(page, board, system);
      await expect(note).toHaveText(`${head}. ${guideHow(card, system)}`);
      expect(((await note.textContent()) ?? "").trim().endsWith(RAIL_ROLL_HOW), "the note ends with the line").toBe(true);
    });
  }

  test("the same board with no Rail Roll prints the note without the line (imperial)", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "one computer pass is enough to read the words");
    test.slow();
    const board = boardWithBottom("shortboard", picks);
    expect(board.resolved.nose.railRoll, "the board's nose concave has no roll").toBe(0);
    await openSummaryOn(page, board);
    const { note, head } = await noseNote(page, board, "imperial");
    await expect(note).toHaveText(`${head}. ${guideHowOnPaper(card, "imperial", 0)}`);
    const text = ((await note.textContent()) ?? "").trim();
    expect(text.endsWith(RAIL_ROLL_HOW), "no line without a roll").toBe(false);
    expect(text).not.toContain(RAIL_ROLL_HOW);
  });
});
