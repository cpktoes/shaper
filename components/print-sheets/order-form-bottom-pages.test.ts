import { describe, expect, it } from "vitest";
import { BOTTOM_COPY, bottomDepthCell, layoutMarkColumnName, layoutMarksNote, referenceRowsNote } from "@/components/bottom/bottom-copy";
import { BOTTOM_GUIDE_WORDS, guideHow, guideHowOnPaper, RAIL_ROLL_HOW } from "@/components/bottom/bottom-guide-words";
import { BOTTOM_SHEET_COPY } from "@/components/summary/bottom-sheet-draw";
import { bottomSheetLayout, bottomSheetStationsLine } from "@/components/summary/bottom-sheet-fit";
import { widePointWidthRangeIn } from "@/lib/geometry/board-size";
import { BOTTOM_CUT_NAMES, takesRailRoll, type BottomCutName, type BottomSectionKey } from "@/lib/geometry/bottom";
import { BOARD_PRESETS } from "@/lib/geometry/presets";
import { columnUnitSuffix, formatDimBare, formatLength, formatMarkBare } from "@/lib/geometry/measure-display";
import { inchesToMm, mmToInches, type UnitsSystem } from "@/lib/geometry/units";
import { orderFormInput, type BottomPicks } from "./__fixtures__/order-form-inputs";
import type { OrderFormSheetInput } from "./order-form-input";
import { bottomBodyLimitMm, bottomBodyTopMm, bottomLayoutOf, bottomSheetKinds, buildBottomPages } from "./order-form-bottom-pages";
import { ORDER_FORM_LAYOUT } from "./order-form-layout";
import { sheetContentBox } from "./order-form-page-2";
import { buildOrderFormSheets } from "./order-form-sheets";
import { identificationStrip, pageOfText } from "./order-form-words";
import { flattenItems, type SheetItem, type SheetPage } from "./sheet-page";
import { capHeightMm, missingGlyphs, textWidthMm } from "./sheet-text";

const L = ORDER_FORM_LAYOUT;

type TextItem = Extract<SheetItem, { kind: "text" }>;
type RectItem = Extract<SheetItem, { kind: "rect" }>;
type LineItem = Extract<SheetItem, { kind: "line" }>;

function texts(page: SheetPage, part?: string | RegExp): TextItem[] {
  return flattenItems(page.items).filter(
    (item): item is TextItem => item.kind === "text" && (part === undefined || (typeof part === "string" ? item.part === part : !!item.part && part.test(item.part))),
  );
}
function rects(page: SheetPage, part: string | RegExp): RectItem[] {
  return flattenItems(page.items).filter(
    (item): item is RectItem => item.kind === "rect" && !!item.part && (typeof part === "string" ? item.part === part : part.test(item.part)),
  );
}
function lines(page: SheetPage, part: string | RegExp): LineItem[] {
  return flattenItems(page.items).filter(
    (item): item is LineItem => item.kind === "line" && !!item.part && (typeof part === "string" ? item.part === part : part.test(item.part)),
  );
}

/** The bottom pages of a board (everything after page 2 but the Rail Band Instructions, which is the last page when ticked). */
const bottomPages = (input: OrderFormSheetInput) =>
  buildOrderFormSheets(input)
    .pages.slice(2)
    .filter((page) => !page.label.includes("Rail Band Reference"));

/* ------------------------------------------------------------------------------------------------------ boards */

const NAMES = {
  deep: "Deep Single Concave",
  teardrop: "Teardrop Nose Concave",
  early: "Early Double Concave",
  spiral: "Spiral Vee",
  belly: "Continuous Belly / Rolled Mid",
  rolledVee: "Rolled Vee",
} as const;

const SETS: Record<string, BottomPicks> = {
  single: { center: NAMES.deep },
  single6: { center: NAMES.deep, channels: 6 },
  opening: { nose: NAMES.teardrop, center: NAMES.belly, tail: NAMES.rolledVee },
  every8: { nose: NAMES.teardrop, center: NAMES.early, tail: NAMES.spiral, channels: 8 },
  two: { center: NAMES.deep, tail: NAMES.spiral },
  three: { nose: NAMES.teardrop, center: NAMES.early, tail: NAMES.spiral },
  ch4: { channels: 4 },
  ch8: { channels: 8 },
  tail6: { tail: NAMES.spiral, channels: 6 },
};

/** The same board with the system the shaper chose (every figure is stored in millimetres, so only the words change). */
const inSystem = (input: OrderFormSheetInput, system: UnitsSystem): OrderFormSheetInput => ({ ...input, system });

/* ---------------------------------------------------------------------------------------------- the stack of pages */

describe("which pages a bottom adds, titled and numbered (D-01)", () => {
  it("a flat board is two pages, three with the Rail Band Instructions ticked, and prints no Bottom Contours page", () => {
    expect(buildOrderFormSheets(orderFormInput()).pages).toHaveLength(2);
    const ticked = buildOrderFormSheets(orderFormInput({ printRailInstructions: true })).pages;
    expect(ticked).toHaveLength(3);
    expect(ticked[2].label).toBe(`${pageOfText(3, 3)} — Rail Band Reference`);
    expect(bottomLayoutOf(orderFormInput())).toBeNull();
    expect(buildBottomPages(orderFormInput(), 3, 3)).toEqual([]);
  });

  it("a Deep Single Concave adds page 3, Bottom Contours, and the Rail Band Instructions count after it", () => {
    const input = orderFormInput({ bottomPicks: SETS.single, printRailInstructions: true });
    const doc = buildOrderFormSheets(input);
    expect(doc.pages).toHaveLength(4);
    expect(doc.pages[2].label).toBe(`${pageOfText(3, 4)} — ${BOTTOM_SHEET_COPY.pageTitle}`);
    expect(texts(doc.pages[2], "page-mark-title")[0].text).toBe("BOTTOM CONTOURS");
    // Every page counts the bottom's sheet and the instructions' sheet, which comes last.
    expect(doc.pages[3].label).toBe(`${pageOfText(4, 4)} — Rail Band Reference`);
    expect(doc.pages.map((p) => texts(p, "page-mark-page")[0].text)).toEqual(["· Page 1 of 4", "· Page 2 of 4", "· Page 3 of 4", "· Page 4 of 4"]);
  });

  it("without the instructions the same board counts three pages", () => {
    const doc = buildOrderFormSheets(orderFormInput({ bottomPicks: SETS.single }));
    expect(doc.pages.map((p) => texts(p, "page-mark-page")[0].text)).toEqual(["· Page 1 of 3", "· Page 2 of 3", "· Page 3 of 3"]);
  });

  it("every sheet carries the board's strip, the border and one link on its page mark, like a loose back page", () => {
    const input = orderFormInput({ bottomPicks: SETS.single, boardName: "Daily Driver" });
    const strip = identificationStrip({
      boardName: input.boardName,
      length: input.outline.length,
      widePointWidth: input.outline.widePointWidth,
      thickness: input.boardThickness,
      volume: input.quotedVolumeLitres,
      system: input.system,
    });
    for (const page of bottomPages(input)) {
      expect(texts(page, "strip-name")[0].text).toBe(strip.name);
      expect(texts(page, "strip-figures")[0].text).toBe(strip.figures);
      expect(texts(page, "strip-name")[0].sizePt).toBe(L.bottomPages.strip.valuePt);
      expect(flattenItems(page.items).some((item) => item.kind === "rect" && item.part === "sheet-border")).toBe(true);
      expect(texts(page, "page-mark-site")).toHaveLength(1);
    }
  });

  it("the sheets and their titles follow bottomSheetLayout: the tables stay, take a sheet, are split or have their notes moved", () => {
    const cases: { what: string; picks: BottomPicks; size?: { lengthIn: number; widthIn: number }; titles: string[] }[] = [
      { what: "one cut", picks: SETS.single, titles: [BOTTOM_SHEET_COPY.pageTitle] },
      { what: "a Longboard with a cut in every section", picks: SETS.every8, size: { lengthIn: 108, widthIn: 22.5 }, titles: [BOTTOM_SHEET_COPY.pageTitle, BOTTOM_SHEET_COPY.tablesPageTitle] },
      {
        what: "a 9'10\" Longboard with 8 channels",
        picks: SETS.every8,
        size: { lengthIn: 118, widthIn: 23 },
        titles: [BOTTOM_SHEET_COPY.pageTitle, BOTTOM_SHEET_COPY.tablesPageTitle, BOTTOM_SHEET_COPY.notesPageTitle],
      },
      {
        what: "the 12'0\" x 31\" board with every cut",
        picks: SETS.every8,
        size: { lengthIn: 144, widthIn: 31 },
        titles: [BOTTOM_SHEET_COPY.pageTitle, BOTTOM_SHEET_COPY.depthsPageTitle, BOTTOM_SHEET_COPY.marksPageTitle],
      },
    ];
    for (const { what, picks, size, titles } of cases) {
      const input = orderFormInput({ bottomPicks: picks, size, printRailInstructions: true });
      const layout = bottomLayoutOf(input)!;
      expect(bottomSheetKinds(layout).map((s) => s.title), what).toEqual(titles);
      const pages = bottomPages(input);
      expect(pages, what).toHaveLength(titles.length);
      expect(layout.sheets, what).toBe(titles.length);
      const total = 2 + titles.length + 1;
      pages.forEach((page, i) => {
        expect(page.label, what).toBe(`${pageOfText(3 + i, total)} — ${titles[i]}`);
        expect(texts(page, "page-mark-title")[0].text, what).toBe(titles[i].toUpperCase());
      });
    }
  });
});

/* ------------------------------------------------------------------------------------------------- the depths table */

describe("the depths table: every row from Tail to Nose tip, every cell as BOTTOM's DATA prints it (S-02)", () => {
  for (const system of ["imperial", "metric"] as const) {
    it(`${system}: the cells are DATA's own, row for row`, () => {
      const input = inSystem(orderFormInput({ bottomPicks: SETS.single6 }), system);
      const layout = bottomLayoutOf(input)!;
      const page = bottomPages(input)[0];
      const stations = texts(page, "bottom-depths-station").map((t) => t.text);
      expect(stations).toEqual(layout.dataRows.map((row) => (row.label === "tail" ? "Tail" : row.label === "nose" ? "Nose tip" : formatDimBare(row.station, system))));
      expect(stations[0]).toBe("Tail");
      expect(stations[stations.length - 1]).toBe("Nose tip");
      const expected = layout.dataRows.flatMap((row) => [
        row.width === null ? BOTTOM_COPY.emptyCell : formatDimBare(row.width, system),
        bottomDepthCell(row.deepest, system),
        bottomDepthCell(row.railLift, system),
        row.stringerLeft === null ? BOTTOM_COPY.emptyCell : formatMarkBare(row.stringerLeft, system),
      ]);
      expect(texts(page, "bottom-depths-cell").map((t) => t.text)).toEqual(expected);
      // The headings are DATA's, the units where DATA puts them.
      const columns = BOTTOM_COPY.depthsColumns;
      expect(texts(page, "bottom-depths-head").map((t) => t.text).join(" ")).toContain(`${columns.deepest}${columnUnitSuffix("mark", system)}`.split(" ")[0]);
    });
  }

  it("the rows a shaper measures from print bold in full ink, the others muted, and each row has its faint rule", () => {
    const input = orderFormInput({ bottomPicks: SETS.single });
    const layout = bottomLayoutOf(input)!;
    const page = bottomPages(input)[0];
    const cells = texts(page, "bottom-depths-cell");
    layout.dataRows.forEach((row, r) => {
      for (const cell of cells.slice(r * 4, r * 4 + 4)) {
        expect(cell.weight, `row ${r}`).toBe(row.reference !== null ? 700 : 400);
        expect(cell.color, `row ${r}`).toBe(row.reference !== null ? L.palette.ink : L.palette.inkMuted);
      }
    });
    expect(lines(page, "bottom-depths-row-rule")).toHaveLength(layout.dataRows.length);
    expect(lines(page, "bottom-depths-head-rule")).toHaveLength(1);
  });

  it("the table's columns stand where today's page puts them, to a fraction of a millimetre (Shortboard, one cut, Imperial)", () => {
    // Measured on today's printed page (261202-v6c-MEASUREMENTS.md, Bottom Contours): the right edge of each number column, in
    // millimetres from the sheet's left edge — Width 56.01, Deepest 84.62, Rail lift 101.77, Stringer left 130.14.
    const input = orderFormInput({ bottomPicks: SETS.single });
    const page = bottomPages(input)[0];
    const rights = texts(page, "bottom-depths-head").filter((t) => t.align === "right").map((t) => t.x - L.sheet.x);
    expect(rights).toHaveLength(4);
    [56.01, 84.62, 101.77, 130.14].forEach((measured, i) => expect(Math.abs(rights[i] - measured), `column ${i + 1}`).toBeLessThan(0.3));
    const box = rects(page, "bottom-depths-box")[0];
    expect(Math.abs(box.w + L.page1.box.borderMm - 130.14)).toBeLessThan(0.1);
  });
});

/* ------------------------------------------------------------------------------------------------- the marks table */

describe("the layout marks table: a column for each line a shaper rules, beside the depths or under them", () => {
  it("a single concave's one column sits beside the depths, sharing the width 5.5 to 2.5, and prints DATA's cells", () => {
    for (const system of ["imperial", "metric"] as const) {
      const input = inSystem(orderFormInput({ bottomPicks: SETS.single }), system);
      const layout = bottomLayoutOf(input)!;
      expect(layout.tablesBeside).toBe(true);
      const page = bottomPages(input)[0];
      const depths = rects(page, "bottom-depths-box")[0];
      const marks = rects(page, "bottom-marks-box")[0];
      expect(marks.y).toBeCloseTo(depths.y, 9);
      expect(marks.x).toBeGreaterThan(depths.x + depths.w);
      const content = sheetContentBox();
      const room = content.w - L.bottomPages.gapMm;
      expect((depths.w + L.page1.box.borderMm) / room).toBeCloseTo(5.5 / (5.5 + layout.marks.columns.length + 1.5), 9);
      expect(texts(page, "bottom-marks-head").map((t) => t.text)).toEqual([
        `${BOTTOM_COPY.depthsColumns.station}${columnUnitSuffix("dim", system)}`,
        ...layout.marks.columns.map((c) => layoutMarkColumnName(c)),
      ]);
      expect(texts(page, "bottom-marks-cell").map((t) => t.text)).toEqual(
        layout.marks.rows.flatMap((row) => row.cells.map((value) => (value === null ? BOTTOM_COPY.emptyCell : formatMarkBare(value, system)))),
      );
      // Its caption is DATA's heading split at the first dot: the name, then the rest opposite it (with the unit in Metric). In
      // the narrow box beside the depths the rest does not fit beside the name, and — as on today's page, where the note's
      // box shrinks to what is left — it is cut with an ellipsis rather than run into the name.
      const [name, ...rest] = BOTTOM_COPY.marksHeading(system === "metric").split(" · ");
      expect(texts(page, "bottom-marks-box-caption")[0].text).toBe(name.toUpperCase());
      const note = texts(page, "bottom-marks-box-note")[0].text;
      const wanted = rest.join(" · ");
      expect(note === wanted || (note.endsWith("…") && wanted.startsWith(note.slice(0, -1))), `the note "${note}" is DATA's "${wanted}", or its start`).toBe(true);
    }
  });

  it("with many layout-mark columns the tables stand one above the other, each at the page's full width", () => {
    const input = orderFormInput({ bottomPicks: SETS.every8 });
    const layout = bottomLayoutOf(input)!;
    expect(layout.marks.columns.length).toBeGreaterThan(6);
    expect(layout.tablesBeside).toBe(false);
    // Every cut and 8 channels on a Shortboard fills the page, so the tables take the sheet after it, stacked.
    expect(layout.tablesOnOwnSheet).toBe(true);
    const page = bottomPages(input)[1];
    const depths = rects(page, "bottom-depths-box")[0];
    const marks = rects(page, "bottom-marks-box")[0];
    expect(marks.y).toBeGreaterThan(depths.y + depths.h);
    expect(marks.w).toBeCloseTo(depths.w, 9);
    expect(depths.w + L.page1.box.borderMm).toBeCloseTo(sheetContentBox().w, 6);
  });

  it("a board with no layout-mark column prints the depths table alone", () => {
    // A bottom whose cuts have no mark column: the starting Rolled Vee alone has none.
    const input = orderFormInput({ bottomPicks: { tail: NAMES.rolledVee } });
    const layout = bottomLayoutOf(input)!;
    if (layout.marks.columns.length === 0) {
      const page = bottomPages(input)[0];
      expect(rects(page, "bottom-marks-box")).toHaveLength(0);
      expect(rects(page, "bottom-depths-box")).toHaveLength(1);
    } else {
      expect(layout.marks.columns.length).toBeGreaterThan(0);
    }
  });
});

/* ------------------------------------------------------------------------------------------------- sections, notes */

describe("the sections and the How to shape notes", () => {
  it("one cut alone takes the page's width; two or more sit two across, a row as tall as its taller box", () => {
    const content = sheetContentBox();
    const one = bottomPages(orderFormInput({ bottomPicks: SETS.single }))[0];
    const only = rects(one, /^bottom-section-box-/);
    expect(only).toHaveLength(1);
    expect(only[0].w + L.page1.box.borderMm).toBeCloseTo(content.w, 6);

    const three = bottomPages(orderFormInput({ bottomPicks: SETS.three }))[0];
    const boxes = rects(three, /^bottom-section-box-/);
    expect(boxes).toHaveLength(3);
    expect(boxes[0].y).toBeCloseTo(boxes[1].y, 9);
    expect(boxes[0].h).toBeCloseTo(boxes[1].h, 9);
    expect(boxes[2].y).toBeGreaterThan(boxes[0].y + boxes[0].h);
    expect(boxes[2].x).toBeCloseTo(boxes[0].x, 9);
    expect(boxes[0].w).toBeCloseTo((content.w - L.bottomPages.gapMm) / 2 - L.page1.box.borderMm, 6);
  });

  it("each section is captioned by its cut, with the stations and the readings in words under it", () => {
    for (const system of ["imperial", "metric"] as const) {
      const input = inSystem(orderFormInput({ bottomPicks: SETS.every8 }), system);
      const layout = bottomLayoutOf(input)!;
      const page = bottomPages(input)[0];
      for (const cut of layout.cuts) {
        const caption = texts(page, `bottom-section-box-${cut.key}-caption`)[0].text;
        expect(caption.endsWith("…") ? cut.head.toUpperCase().startsWith(caption.slice(0, -1)) : caption === cut.head.toUpperCase(), `${cut.key} caption`).toBe(true);
        const spec = cut.key === "channels" ? input.resolvedBottom.channels : input.resolvedBottom[cut.key];
        const stationsLine = bottomSheetStationsLine(cut.key, { start: spec.start, deepest: spec.deepest, end: spec.end }, input.bottomBoard, system);
        expect(texts(page, `bottom-section-stations-${cut.key}`).map((t) => t.text).join(" "), `${cut.key} stations`).toBe(stationsLine);
        expect(texts(page, `bottom-section-readings-${cut.key}`).map((t) => t.text).join(" "), `${cut.key} readings`).toMatch(
          new RegExp(`^${BOTTOM_SHEET_COPY.atTheDeepest}`),
        );
      }
    }
  });

  it("the How to shape notes are the GUIDE's own words, one per cut, in print order", () => {
    for (const system of ["imperial", "metric"] as const) {
      const input = inSystem(orderFormInput({ bottomPicks: SETS.every8 }), system);
      const layout = bottomLayoutOf(input)!;
      const page = bottomPages(input)[0];
      expect(texts(page, "bottom-notes-box-caption")[0].text).toBe(BOTTOM_SHEET_COPY.howToShape.toUpperCase());
      const joined = texts(page, /^bottom-note(-head)?$/).map((t) => t.text).join(" ");
      expect(joined).toBe(layout.notes.map((note) => `${note.head}. ${note.how}`).join(" "));
      expect(layout.notes).toHaveLength(layout.cuts.length);
    }
  });

  it("a nose concave with a 1/8\" Rail Roll ends its note with the founder's line; with no roll it prints the note it always did", () => {
    const rolling = BOTTOM_CUT_NAMES.nose.filter((name) => takesRailRoll("nose" as BottomSectionKey, name as BottomCutName));
    expect(rolling.length).toBeGreaterThan(0);
    for (const nose of rolling) {
      const card = BOTTOM_GUIDE_WORDS.find((w) => w.key === nose)!;
      const rolled = orderFormInput({ bottomPicks: { nose, center: NAMES.early, noseRailRollIn: 1 / 8 } });
      const flat = orderFormInput({ bottomPicks: { nose, center: NAMES.early } });
      for (const system of ["imperial", "metric"] as const) {
        const withRoll = texts(bottomPages(inSystem(rolled, system))[0], /^bottom-note(-head)?$/).map((t) => t.text).join(" ");
        const without = texts(bottomPages(inSystem(flat, system))[0], /^bottom-note(-head)?$/).map((t) => t.text).join(" ");
        expect(withRoll.includes(` ${RAIL_ROLL_HOW}`), `${nose} ${system}: with a roll`).toBe(true);
        expect(withRoll.includes(guideHow(card, system)), `${nose} ${system}`).toBe(true);
        expect(without.includes(RAIL_ROLL_HOW), `${nose} ${system}: no roll`).toBe(false);
        expect(without.includes(guideHowOnPaper(card, system, 0)), `${nose} ${system}`).toBe(true);
      }
    }
  });
});

/* -------------------------------------------------------------------------------- the other sheets' words and rows */

describe("the tables' own sheet, the split sheets and the notes' own sheet carry every row and every note, never dropped", () => {
  it("the tables' own sheet: both tables whole, DATA's notes under them, rows tight only where the layout says", () => {
    const input = orderFormInput({ bottomPicks: SETS.every8, size: { lengthIn: 108, widthIn: 22.5 } });
    const layout = bottomLayoutOf(input)!;
    expect(layout.tablesOnOwnSheet).toBe(true);
    const sheet = bottomPages(input)[1];
    expect(texts(sheet, "bottom-depths-station")).toHaveLength(layout.dataRows.length);
    expect(texts(sheet, "bottom-marks-station")).toHaveLength(layout.dataRows.length);
    expect(texts(sheet, "bottom-table-note").map((t) => t.text).join(" ")).toBe(layout.tableNotes.join(" "));
    // The tables stack on this sheet, each at the page's full width.
    expect(rects(sheet, "bottom-marks-box")[0].y).toBeGreaterThan(rects(sheet, "bottom-depths-box")[0].y + rects(sheet, "bottom-depths-box")[0].h);
    expect(rects(sheet, /^bottom-section-box-/)).toHaveLength(0);
    expect(rects(sheet, "bottom-top-box")).toHaveLength(0);
    // A depth between sixteenths reads to its 64th, as the page always read it (non-vacuity for S-02).
    expect(texts(sheet, "bottom-depths-cell").some((cell) => /^\d+\/64"$/.test(cell.text))).toBe(true);
  });

  it("a Longboard whose notes would not fit tightens the rows two dots and still keeps every row and note", () => {
    // 9'1": the founder's "Make it fit" board — the layout tightens its rows.
    const tight = orderFormInput({ bottomPicks: SETS.every8, size: { lengthIn: 109, widthIn: 22.5 } });
    const loose = orderFormInput({ bottomPicks: SETS.single6, size: { lengthIn: 109, widthIn: 22.5 } });
    for (const input of [tight, loose]) {
      const layout = bottomLayoutOf(input)!;
      if (!layout.tablesOnOwnSheet) continue;
      const sheet = bottomPages(input)[1];
      const rules = lines(sheet, "bottom-depths-row-rule");
      expect(rules).toHaveLength(layout.dataRows.length);
      const pitch = rules[2].y1 - rules[1].y1;
      expect(pitch, layout.tablesTight ? "tight rows" : "today's rows").toBeCloseTo(layout.tablesTight ? L.bottomPages.table.rowTightMm : L.bottomPages.table.rowMm, 6);
    }
  });

  for (const system of ["imperial", "metric"] as const) {
    it(`the split (${system}): a 12'0" board's depths sheet and layout marks sheet each hold one table, Tail to Nose tip, with their notes`, () => {
      const input = inSystem(orderFormInput({ bottomPicks: SETS.every8, size: { lengthIn: 144, widthIn: 31 } }), system);
      const layout = bottomLayoutOf(input)!;
      expect(layout.tablesSplit).toBe(true);
      const [, depths, marks] = bottomPages(input);
      expect(texts(depths, "bottom-depths-station")).toHaveLength(layout.dataRows.length);
      expect(texts(depths, "bottom-marks-station")).toHaveLength(0);
      expect(texts(marks, "bottom-marks-station")).toHaveLength(layout.dataRows.length);
      expect(texts(marks, "bottom-depths-station")).toHaveLength(0);
      expect(texts(depths, "bottom-depths-station")[0].text).toBe("Tail");
      expect(texts(depths, "bottom-depths-station").at(-1)!.text).toBe("Nose tip");
      expect(texts(marks, "bottom-marks-station").at(-1)!.text).toBe("Nose tip");
      expect(texts(depths, "bottom-table-note").map((t) => t.text).join(" ")).toBe(layout.splitNotes.depths.join(" "));
      expect(texts(marks, "bottom-table-note").map((t) => t.text).join(" ")).toBe(layout.splitNotes.marks.join(" "));
      // Every number is the board's own, in the shaper's system.
      expect(texts(depths, "bottom-depths-cell").map((t) => t.text)).toEqual(
        layout.dataRows.flatMap((row) => [
          row.width === null ? BOTTOM_COPY.emptyCell : formatDimBare(row.width, system),
          bottomDepthCell(row.deepest, system),
          bottomDepthCell(row.railLift, system),
          row.stringerLeft === null ? BOTTOM_COPY.emptyCell : formatMarkBare(row.stringerLeft, system),
        ]),
      );
      expect(texts(marks, "bottom-marks-cell").map((t) => t.text)).toEqual(
        layout.marks.rows.flatMap((row) => row.cells.map((value) => (value === null ? BOTTOM_COPY.emptyCell : formatMarkBare(value, system)))),
      );
    });
  }

  it("the notes' own sheet (a 9'10\" board with channels) holds DATA's notes, every one, and nothing else", () => {
    const input = orderFormInput({ bottomPicks: SETS.every8, size: { lengthIn: 118, widthIn: 23 } });
    const layout = bottomLayoutOf(input)!;
    expect(layout.notesOnOwnSheet.length).toBeGreaterThan(0);
    const [, tables, notes] = bottomPages(input);
    expect(texts(tables, "bottom-table-note")).toHaveLength(0);
    expect(texts(notes, "bottom-table-note").map((t) => t.text).join(" ")).toBe(layout.notesOnOwnSheet.join(" "));
    expect(rects(notes, /^bottom-/)).toHaveLength(0);
    // The note words are DATA's: the depths note, the layout marks note and the rows note.
    expect(layout.notesOnOwnSheet[0]).toBe(BOTTOM_COPY.depthsNote);
    expect(layout.notesOnOwnSheet).toContain(layoutMarksNote(input.resolvedBottom.channels, "imperial"));
    expect(layout.notesOnOwnSheet.at(-1)).toBe(referenceRowsNote(input.bottomBoard, input.finPlacement.marks.some((m) => m.role === "front"), "imperial"));
  });
});

/* ------------------------------------------------------------------------------------------------------ the sweep */

/** The extent a text run covers: its measured width along the line, its cap height above the baseline. */
function extent(item: TextItem) {
  const width = textWidthMm(item.text, item.sizePt, item.weight, item.letterSpacingEm);
  const high = capHeightMm(item.sizePt, item.weight);
  const back = item.align === "right" ? width : item.align === "center" ? width / 2 : 0;
  const x0 = item.x - back;
  return { x0, x1: x0 + width, y0: item.y - high, y1: item.y };
}

/** Every box of a bottom sheet (the pieces that must not overlap) with its name. */
function boxesOf(page: SheetPage): { name: string; x0: number; y0: number; x1: number; y1: number }[] {
  return rects(page, /^bottom-(top|section|depths|marks|notes)-box/).map((r) => ({ name: r.part!, x0: r.x, y0: r.y, x1: r.x + r.w, y1: r.y + r.h }));
}

/**
 * Nothing on a bottom sheet runs past its sheet (P-10, S-08): every item lies inside the sheet's content, the parts stand
 * above the page mark and do not overlap one another, and every word inside a box is inside that box.
 */
function expectPageFits(page: SheetPage, what: string): void {
  const content = sheetContentBox();
  const limit = bottomBodyLimitMm();
  const top = bottomBodyTopMm();
  const boxes = boxesOf(page);
  for (const box of boxes) {
    expect(box.x0, `${what}: ${box.name} left`).toBeGreaterThanOrEqual(content.x - 0.2);
    expect(box.x1, `${what}: ${box.name} right`).toBeLessThanOrEqual(content.x + content.w + 0.2);
    expect(box.y0, `${what}: ${box.name} top`).toBeGreaterThanOrEqual(top - 0.2);
    expect(box.y1, `${what}: ${box.name} stands above the page mark`).toBeLessThanOrEqual(limit + 0.2);
  }
  boxes.forEach((a, i) =>
    boxes.slice(i + 1).forEach((b) => {
      const apart = a.x1 <= b.x0 + 0.01 || b.x1 <= a.x0 + 0.01 || a.y1 <= b.y0 + 0.01 || b.y1 <= a.y0 + 0.01;
      expect(apart, `${what}: ${a.name} and ${b.name} overlap`).toBe(true);
    }),
  );
  for (const item of texts(page)) {
    const box = extent(item);
    expect(box.x0, `${what}: "${item.text}" left`).toBeGreaterThanOrEqual(L.sheet.x - 1e-3);
    expect(box.x1, `${what}: "${item.text}" right`).toBeLessThanOrEqual(L.sheet.x + L.sheet.w + 1e-3);
    expect(item.y, `${what}: "${item.text}" baseline`).toBeLessThanOrEqual(L.sheet.y + L.sheet.h);
    if (item.part && /^(strip|page-mark)/.test(item.part)) continue;
    // Body words stand between the strip and the page mark.
    expect(item.y, `${what}: "${item.text}" runs into the page mark`).toBeLessThanOrEqual(limit + 0.2);
    if (item.part === "bottom-table-note") continue;
    const inside = boxes.some((b) => box.x0 >= b.x0 - 0.05 && box.x1 <= b.x1 + 0.05 && box.y0 >= b.y0 - 0.05 && box.y1 <= b.y1 + 0.05);
    expect(inside, `${what}: "${item.text}" is outside every box`).toBe(true);
  }
  for (const item of flattenItems(page.items)) {
    expect(missingGlyphs(item.kind === "text" ? item.text : "", item.kind === "text" ? item.weight : 400), `${what}: a letter Inter lacks`).toEqual([]);
  }
}

/** The tables' notes (not in a box) also stay inside the content width. */
function expectTableNotesFit(page: SheetPage, what: string): void {
  const content = sheetContentBox();
  for (const note of texts(page, "bottom-table-note")) {
    const box = extent(note);
    expect(box.x0, `${what}: a note's left`).toBeGreaterThanOrEqual(content.x - 1e-3);
    expect(box.x1, `${what}: a note's right`).toBeLessThanOrEqual(content.x + content.w + 1e-3);
    expect(note.y, `${what}: a note runs into the page mark`).toBeLessThanOrEqual(bottomBodyLimitMm() + 0.2);
  }
}

describe("nothing on any bottom page runs past its sheet, in both systems (P-10, S-08)", () => {
  it("the four stock boards, every set of cuts, both systems", () => {
    let pages = 0;
    for (const preset of BOARD_PRESETS) {
      for (const [set, picks] of Object.entries(SETS)) {
        const base = orderFormInput({ preset: preset.id, bottomPicks: picks });
        for (const system of ["imperial", "metric"] as const) {
          const input = inSystem(base, system);
          const layout = bottomLayoutOf(input)!;
          const sheets = bottomPages(input);
          expect(sheets, `${preset.id} ${set} ${system}`).toHaveLength(layout.sheets);
          sheets.forEach((page, i) => {
            const what = `${preset.id} ${set} ${system} sheet ${i + 1}`;
            expectPageFits(page, what);
            expectTableNotesFit(page, what);
            pages += 1;
          });
        }
      }
    }
    expect(pages, "pages swept (non-vacuity)").toBeGreaterThan(70);
  }, 180_000);

  it("the longest boards the layout knows: lengths from 4'0\" to 12'0\" at their narrowest and widest, every cut and 8 channels", () => {
    const LENGTHS_IN = [48, 72, 96, 108, 114, 115, 118, 120, 132, 138, 138 + 1 / 16, 141, 144];
    let tables = 0;
    let split = 0;
    let notes = 0;
    let pages = 0;
    for (const lengthIn of LENGTHS_IN) {
      const range = widePointWidthRangeIn(inchesToMm(lengthIn));
      for (const widthIn of [...new Set([range.min, range.max])]) {
        for (const [set, picks] of [["every8", SETS.every8], ["three", SETS.three]] as const) {
          const base = orderFormInput({ preset: "longboard", bottomPicks: picks, size: { lengthIn, widthIn } });
          for (const system of ["imperial", "metric"] as const) {
            const input = inSystem(base, system);
            const layout = bottomLayoutOf(input)!;
            if (layout.tablesOnOwnSheet) tables += 1;
            if (layout.tablesSplit) split += 1;
            if (layout.notesOnOwnSheet.length > 0) notes += 1;
            bottomPages(input).forEach((page, i) => {
              const what = `${lengthIn}" x ${widthIn}" ${set} ${system} sheet ${i + 1}`;
              expectPageFits(page, what);
              expectTableNotesFit(page, what);
              pages += 1;
            });
          }
        }
      }
    }
    expect(tables, "boards whose tables take their own sheet (non-vacuity)").toBeGreaterThan(0);
    expect(split, "boards whose tables split over two sheets (non-vacuity)").toBeGreaterThan(0);
    expect(notes, "boards whose notes take a sheet (non-vacuity)").toBeGreaterThan(0);
    expect(pages).toBeGreaterThan(60);
  }, 240_000);

  it("a nose concave rolled to the slider's top, on every stock board", () => {
    const rolling = BOTTOM_CUT_NAMES.nose.filter((name) => takesRailRoll("nose" as BottomSectionKey, name as BottomCutName));
    for (const preset of BOARD_PRESETS) {
      for (const nose of rolling) {
        const base = orderFormInput({ preset: preset.id, bottomPicks: { ...SETS.every8, nose, noseRailRollIn: 1 / 4 } });
        for (const system of ["imperial", "metric"] as const) {
          bottomPages(inSystem(base, system)).forEach((page, i) => expectPageFits(page, `${preset.id} ${nose} ${system} sheet ${i + 1}`));
        }
      }
    }
  }, 120_000);

  it("the stock layouts decide: bottomSheetLayout's own fields are what the sheets follow", () => {
    const base = orderFormInput({ bottomPicks: SETS.every8, size: { lengthIn: 118, widthIn: 23 } });
    const layout = bottomSheetLayout(base.resolvedBottom, base.bottomBoard, "imperial", base.finPlacement.marks.some((m) => m.role === "front"));
    expect(bottomPages(base)).toHaveLength(layout.sheets);
    expect(mmToInches(base.outline.length)).toBeCloseTo(118, 1);
    expect(formatLength(base.outline.length, "imperial")).toBe("9'10\"");
  });
});
