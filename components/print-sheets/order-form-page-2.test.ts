import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseCsv } from "@/lib/blanks/csv";
import { readShippedCatalog } from "@/lib/blanks/shipped-catalog";
import { FIT_DEFAULTS_RANGE_IN } from "@/lib/fit-defaults-preference";
import { placementRange } from "@/lib/geometry/blank-fit";
import { formatPlacement, placementSlider } from "@/lib/geometry/blank-reasons";
import type { BlankRecord } from "@/lib/geometry/blank";
import { entryRecord, naturalEntryFor, rockerEntries } from "@/lib/geometry/blank-rockers";
import { BOARD_LENGTH_RANGE_IN } from "@/lib/geometry/board";
import { blankDisplayName, formatRockerNote, type BlankRockerSpec } from "@/lib/geometry/custom-rocker";
import { FIN_SETUPS, finRoundingNote } from "@/lib/geometry/fins";
import { FOIL_THICKNESS_RANGE_IN } from "@/lib/geometry/foil";
import { makerStandardRocker } from "@/lib/geometry/maker-default-rockers";
import { columnUnitSuffix, formatMark, formatMarkBare, measureSlider } from "@/lib/geometry/measure-display";
import { planingTable, thinningLine } from "@/lib/geometry/planing";
import { BOARD_PRESETS } from "@/lib/geometry/presets";
import { RAIL_DATA_LABEL_ORDER } from "@/lib/geometry/rail-bands";
import { THINNING_START_MIN_MM, thinningStartRange } from "@/lib/geometry/tip-taper";
import { inchesToMm, mm, mmToInches, UNITS_SYSTEMS, type Mm, type UnitsSystem } from "@/lib/geometry/units";
import { orderFormInput, orderFormTestBoards } from "./__fixtures__/order-form-inputs";
import type { OrderFormSheetInput } from "./order-form-input";
import { ORDER_FORM_LAYOUT } from "./order-form-layout";
import { buildPage2, page2Frame, page2FloorsFor } from "./order-form-page-2";
import {
  finColumns,
  finPlacementContentMm,
  planingContentMm,
  planingMinBoxWidthMm,
  railBandsContentMm,
  railColumns,
  railTableGroups,
} from "./order-form-page-2-tables";
import {
  BOARD_NAME_PLACEHOLDER,
  RAIL_SECTION_TITLES,
  blankLineText,
  finNotesText,
  formatFinValue,
  railCellText,
} from "./order-form-words";
import { flattenItems, type SheetItem } from "./sheet-page";
import { ascentMm, descentMm, textWidthMm } from "./sheet-text";

const L = ORDER_FORM_LAYOUT;
const EPS = 1e-6;

type TextItem = Extract<SheetItem, { kind: "text" }>;

/** Every text item of a page with the given part name, in drawing order. */
function partsNamed(items: readonly SheetItem[], part: string): TextItem[] {
  return flattenItems(items).filter((item): item is TextItem => item.kind === "text" && item.part === part);
}

/** Today's sheet, measured: the sheet's own top-left is the paper's margin in. Positions below are those measurements. */
const SHEET = L.sheet;

/**
 * Within a tenth of a millimetre (today's sheet is 0.06 mm wider than the PDF's, which moves a column by a few hundredths).
 * Where a position follows the width of a word (a column as wide as its heading, a field that starts after its label) the
 * tolerance is a quarter: the browser kerns pairs of letters (`Fo`, `Bo`) and the PDF and the screen page do not, so a word
 * is up to 0.25 mm narrower on today's sheet.
 */
function expectNear(actual: number, expected: number, tolerance = 0.1) {
  expect(Math.abs(actual - expected), `${actual} against ${expected}`).toBeLessThanOrEqual(tolerance);
}

describe("the Rail Bands table on page 2", () => {
  for (const { label, input } of orderFormTestBoards()) {
    const page = buildPage2(input, 2, 2);

    it(`${label}: its cells are the merged rail table's own values, worded by the same formatter, in order`, () => {
      const expected = railTableGroups(input).flatMap((group) => group.rows.flatMap((row) => row.cells.map((cell) => railCellText(cell, input.system))));
      expect(expected.length).toBe(13 * 3);
      expect(partsNamed(page.items, "rail-bands-cell").map((item) => item.text)).toEqual(expected);
    });

    it(`${label}: its labels and group headings are the table's, in the canonical order`, () => {
      const labels = Object.values(RAIL_DATA_LABEL_ORDER).flat();
      expect(partsNamed(page.items, "rail-bands-label").map((item) => item.text)).toEqual(labels);
      expect(partsNamed(page.items, "rail-bands-group").map((item) => item.text)).toEqual(["RAIL SIDE", "DECK SIDE", "BOTTOM"]);
    });

    it(`${label}: the three headers carry the unit the shaper's system gives them`, () => {
      const suffix = columnUnitSuffix("mark", input.system);
      expect(partsNamed(page.items, "rail-bands-header").map((item) => item.text)).toEqual(
        (["nose", "center", "tail"] as const).map((key) => `${RAIL_SECTION_TITLES[key]}${suffix}`),
      );
    });

    it(`${label}: every label, number and header fits its column on one line, at its size`, () => {
      const frame = page2Frame(page2FloorsFor(input));
      const columns = railColumns(frame.railBands.body);
      const cells = partsNamed(page.items, "rail-bands-cell");
      for (const cell of cells) {
        expect(textWidthMm(cell.text, cell.sizePt, cell.weight), cell.text).toBeLessThanOrEqual(columns.numberWidth + EPS);
      }
      for (const header of partsNamed(page.items, "rail-bands-header")) {
        expect(textWidthMm(header.text, header.sizePt, header.weight), header.text).toBeLessThanOrEqual(columns.numberWidth + EPS);
      }
      for (const name of partsNamed(page.items, "rail-bands-label")) {
        expect(textWidthMm(name.text, name.sizePt, name.weight), name.text).toBeLessThanOrEqual(columns.labelWidth + EPS);
      }
    });

    it(`${label}: everything in the table lies inside the box's body`, () => {
      const frame = page2Frame(page2FloorsFor(input));
      const { body } = frame.railBands;
      for (const item of flattenItems(page.items)) {
        if (item.kind !== "text" || !item.part?.startsWith("rail-bands")) continue;
        expect(item.y, item.text).toBeGreaterThan(body.y);
        expect(item.y, item.text).toBeLessThan(body.y + body.h);
      }
    });
  }

  it("on the Longboard with a 3/8\" belly every cell is the flat Longboard's, its Symmetrical rails marked from the full board: 3\", 2\" and 5 3/8\" at the center (quick 261226-skr, D-03)", () => {
    const cells = (input: OrderFormSheetInput) => partsNamed(buildPage2(input, 2, 2).items, "rail-bands-cell").map((item) => item.text);
    const belly = orderFormInput({ preset: "longboard", bottomPicks: { center: "Continuous Belly / Rolled Mid" } });
    expect(belly.bottom.center.depth).toBeCloseTo(inchesToMm(3 / 8), 9);
    expect(cells(belly)).toEqual(cells(orderFormInput({ preset: "longboard" })));
    // The founder ruled these three readings himself, so they are checked as words.
    const read = (label: string) => {
      const row = railTableGroups(belly).flatMap((group) => group.rows).find((one) => one.label === label)!;
      return railCellText(row.cells[1], "imperial").replace(/\s+/g, " ");
    };
    expect([read("Board Thickness"), read("Rail Mark 1"), read("Bottom Tuck 3")]).toEqual(['3"', '2"', '5 3/8"']);
    // With Symmetrical off at the center the belly still thins that rail before it is marked.
    const rails = BOARD_PRESETS.find((preset) => preset.id === "longboard")!.rails;
    const ordinary = { ...rails, center: { ...rails.center, symmetrical: false } };
    const thinned = orderFormInput({ preset: "longboard", rails: ordinary, bottomPicks: { center: "Continuous Belly / Rolled Mid" } });
    expect(thinned.railBandsOnBottom.center.boardThickness).toBeLessThan(belly.railBandsOnBottom.center.boardThickness);
  });

  it("sits where today's print puts it (measured on the Shortboard with no blank, Imperial)", () => {
    const input = orderFormInput({ blank: false });
    const page = buildPage2(input, 2, 2);
    const cells = partsNamed(page.items, "rail-bands-cell");
    // Board Thickness' three cells: the right edges of Nose, Center and Tail, and the baseline of that row.
    expectNear(cells[0].x, SHEET.x + 135.25);
    expectNear(cells[1].x, SHEET.x + 162.54);
    expectNear(cells[2].x, SHEET.x + 189.82);
    expectNear(cells[0].y, SHEET.y + 36.91);
    // Today's header, group headings and last row.
    expectNear(partsNamed(page.items, "rail-bands-header")[0].y, SHEET.y + 22.93);
    expectNear(partsNamed(page.items, "rail-bands-group")[0].y, SHEET.y + 31.11);
    expectNear(partsNamed(page.items, "rail-bands-group")[1].y, SHEET.y + 72.14);
    expectNear(partsNamed(page.items, "rail-bands-group")[2].y, SHEET.y + 102.05);
    expectNear(cells[cells.length - 1].y, SHEET.y + 118.98);
    const labels = partsNamed(page.items, "rail-bands-label");
    expectNear(labels[0].x, SHEET.x + 63.92);
  });

  for (const system of UNITS_SYSTEMS) {
    it(`${system}: the widest number any rail cell can carry fits its column (the foil's whole thickness range, in half-millimetre steps)`, () => {
      const input = orderFormInput({ system });
      const columns = railColumns(page2Frame(page2FloorsFor(input)).railBands.body);
      const candidates = new Set<string>(["Hard Edge", "—"]);
      for (let v = 0; v <= inchesToMm(FOIL_THICKNESS_RANGE_IN.max); v += 0.5) candidates.add(formatMarkBare(mm(v), system));
      expect(candidates.size).toBeGreaterThan(20);
      for (const text of candidates) {
        expect(textWidthMm(text, L.page2Type.rowPt, 700), text).toBeLessThanOrEqual(columns.numberWidth + EPS);
      }
    });
  }

  it("the longest label and the widest header fit their columns in both systems, with PLANING at its widest", () => {
    for (const system of UNITS_SYSTEMS as readonly UnitsSystem[]) {
      const input = orderFormInput({ system });
      const columns = railColumns(page2Frame(page2FloorsFor(input)).railBands.body);
      const longest = Object.values(RAIL_DATA_LABEL_ORDER)
        .flat()
        .reduce((a, b) => (textWidthMm(a, L.page2Type.rowPt, 400) >= textWidthMm(b, L.page2Type.rowPt, 400) ? a : b));
      expect(textWidthMm(longest, L.page2Type.rowPt, 400)).toBeLessThanOrEqual(columns.labelWidth);
      const header = `${RAIL_SECTION_TITLES.center}${columnUnitSuffix("mark", system)}`;
      expect(textWidthMm(header, L.page2Type.captionPt, 800)).toBeLessThanOrEqual(columns.numberWidth);
    }
  });
});

/* =============================================================================================== shared helpers */

type Extent = { x0: number; x1: number; y0: number; y1: number };

/** Where a run of text draws: its left and right ends, and the letters' top and bottom. */
function extent(item: TextItem): Extent {
  const width = textWidthMm(item.text, item.sizePt, item.weight, item.letterSpacingEm ?? 0);
  const x0 = item.align === "right" ? item.x - width : item.align === "center" ? item.x - width / 2 : item.x;
  return { x0, x1: x0 + width, y0: item.y - ascentMm(item.sizePt, item.weight), y1: item.y + descentMm(item.sizePt, item.weight) };
}

function allTexts(items: readonly SheetItem[]): TextItem[] {
  return flattenItems(items).filter((item): item is TextItem => item.kind === "text");
}

function textsWithPrefix(items: readonly SheetItem[], prefix: string): TextItem[] {
  return allTexts(items).filter((item) => item.part?.startsWith(prefix));
}

function frameFor(input: OrderFormSheetInput) {
  return page2Frame(page2FloorsFor(input));
}

/** The four boxes' parts: the part-name prefix each box's items carry, and its box in the frame. */
const BOXES = [
  { prefix: "planing-", box: (f: ReturnType<typeof page2Frame>) => f.planing.box },
  { prefix: "rail-bands-", box: (f: ReturnType<typeof page2Frame>) => f.railBands.box },
  { prefix: "fin-", box: (f: ReturnType<typeof page2Frame>) => f.finPlacement.box },
  { prefix: "shaper-", box: (f: ReturnType<typeof page2Frame>) => f.shaperUse.box },
] as const;

/** Today's sheet, measured: the PLANING, Fin Placement and Shaper Use Only words are where today's print puts them. */
const MEASURED_BOARD = () => orderFormInput({ blank: false });

/* =================================================================================================== every box */

describe("every box on page 2 holds what it draws", () => {
  const boards = [
    ...orderFormTestBoards(),
    { label: "shortboard on its blank", input: orderFormInput({ boardName: "Daily Driver" }) },
    { label: "longboard quad on its blank, metric", input: orderFormInput({ preset: "longboard", finSetup: "quad", system: "metric" }) },
    { label: "shortboard, metric, 200-character name", input: orderFormInput({ system: "metric", boardName: "N".repeat(200) }) },
  ];
  for (const { label, input } of boards) {
    it(`${label}: every word and rule lies inside its own box, clear of the box's border`, () => {
      const page = buildPage2(input, 2, 2);
      const frame = frameFor(input);
      const border = L.page2.box.borderMm;
      for (const { prefix, box } of BOXES) {
        const rect = box(frame);
        const texts = textsWithPrefix(page.items, prefix);
        expect(texts.length, prefix).toBeGreaterThan(0);
        for (const item of texts) {
          const e = extent(item);
          expect(e.x0, `${item.text} (${item.part})`).toBeGreaterThanOrEqual(rect.x + border - EPS);
          expect(e.x1, `${item.text} (${item.part})`).toBeLessThanOrEqual(rect.x + rect.w - border + EPS);
          expect(e.y0, `${item.text} (${item.part})`).toBeGreaterThanOrEqual(rect.y + border - EPS);
          expect(e.y1, `${item.text} (${item.part})`).toBeLessThanOrEqual(rect.y + rect.h - border + EPS);
        }
        const rules = flattenItems(page.items).filter((item) => item.kind === "line" && item.part?.startsWith(prefix));
        for (const rule of rules) {
          if (rule.kind !== "line") continue;
          expect(Math.min(rule.x1, rule.x2), rule.part).toBeGreaterThanOrEqual(rect.x + border - EPS);
          expect(Math.max(rule.x1, rule.x2), rule.part).toBeLessThanOrEqual(rect.x + rect.w - border + EPS);
          expect(rule.y1, rule.part).toBeLessThanOrEqual(rect.y + rect.h - border + EPS);
        }
      }
    });

    it(`${label}: no two boxes overlap, and every box is at least as tall as what it holds`, () => {
      const frame = frameFor(input);
      const column = frame.finPlacement.box.w;
      expect(frame.railBands.box.h).toBeGreaterThanOrEqual(railBandsContentMm(input) - EPS);
      expect(frame.planing.box.h).toBeGreaterThanOrEqual(planingContentMm(input, frame.planing.box.w) - EPS);
      expect(frame.finPlacement.box.h).toBeGreaterThanOrEqual(finPlacementContentMm(input, column) - EPS);
      // The column's boxes stack without overlap; the last clears the page mark.
      expect(frame.planing.box.y + frame.planing.box.h).toBeLessThan(frame.finPlacement.box.y);
      expect(frame.finPlacement.box.y + frame.finPlacement.box.h).toBeLessThan(frame.shaperUse.box.y);
      expect(frame.planing.box.x + frame.planing.box.w).toBeLessThan(frame.railBands.box.x);
    });
  }
});

/* ================================================================================================ PLANING table */

describe("the PLANING table on page 2", () => {
  it("with no blank picked, every cell is a dash and the footnote says to pick a blank", () => {
    for (const system of UNITS_SYSTEMS) {
      const input = orderFormInput({ blank: false, system });
      const page = buildPage2(input, 2, 2);
      expect(partsNamed(page.items, "planing-cell").map((c) => c.text)).toEqual(["—", "—", "—", "—"]);
      expect(partsNamed(page.items, "planing-footnote").map((c) => c.text).join(" ")).toBe("Pick a blank on ROCKER for the planing numbers.");
      expect(partsNamed(page.items, "planing-thinning")).toEqual([]);
      expect(partsNamed(page.items, "planing-header").map((c) => c.text)).toEqual(["Deck", "Bottom"]);
      expect(partsNamed(page.items, "planing-label").map((c) => c.text)).toEqual(["Foam Off", "Passes"]);
    }
  });

  for (const system of UNITS_SYSTEMS) {
    it(`${system}: with a blank picked, the cells are ROCKER's own foam off and whole passes plus the rest, then the footnote and the thinning line`, () => {
      const input = orderFormInput({ system, preset: "longboard" });
      const table = planingTable(input.sideProfile, input.planerMaxDepth, system);
      const page = buildPage2(input, 2, 2);
      expect(partsNamed(page.items, "planing-cell").map((c) => c.text)).toEqual([
        table.rows[0].deck,
        table.rows[0].bottom,
        table.rows[1].deck,
        table.rows[1].bottom,
      ]);
      expect(partsNamed(page.items, "planing-footnote").map((c) => c.text).join(" ")).toBe(table.footnote);
      expect(table.thinning).not.toBeNull();
      expect(partsNamed(page.items, "planing-thinning").map((c) => c.text).join(" ")).toBe(table.thinning);
      // The footnote's own words, worded by planing.ts: the pass depth is the shaper's Planer Max Depth.
      expect(table.footnote).toContain(formatMark(input.planerMaxDepth, system));
    });
  }

  it("sits where today's print puts it (measured: Shortboard, no blank, Imperial)", () => {
    const page = buildPage2(MEASURED_BOARD(), 2, 2);
    const headers = partsNamed(page.items, "planing-header");
    // `Deck` and `Bottom` stand right-aligned at the columns' edges, on the header's baseline.
    expectNear(headers[0].x, SHEET.x + 44.41, 0.25);
    expectNear(headers[1].x, SHEET.x + 59.16);
    expectNear(headers[0].y, SHEET.y + 22.93);
    const labels = partsNamed(page.items, "planing-label");
    expectNear(labels[0].x, SHEET.x + 10.58);
    expectNear(labels[0].y, SHEET.y + 30.84);
    expectNear(labels[1].y, SHEET.y + 36.41);
    const foot = partsNamed(page.items, "planing-footnote");
    expectNear(foot[0].y, SHEET.y + 42.5);
    expectNear(foot[1].y, SHEET.y + 46.74);
    expect(foot.map((f) => f.text)).toEqual(["Pick a blank on ROCKER for", "the planing numbers."]);
  });

  it("sits where today's print puts it with a blank picked (measured: the quad, Imperial, thinning line under the footnote)", () => {
    const page = buildPage2(orderFormInput({ preset: "fish", finSetup: "quad" }), 2, 2);
    const thinning = partsNamed(page.items, "planing-thinning");
    expectNear(thinning[0].y, SHEET.y + 52.04);
    expectNear(thinning[1].y, SHEET.y + 56.29);
  });

  /** Everything the shaper's controls let a PLANING cell print, built by the app's own `planingTable` (never typed). */
  function sweeps(system: UnitsSystem) {
    const blankProbe = orderFormInput({ system }).sideProfile.blank!;
    const tips = { nose: { fromTip: THINNING_START_MIN_MM }, tail: { fromTip: THINNING_START_MIN_MM } };
    const skins: Mm[] = [];
    for (let v = 0; v <= inchesToMm(FIT_DEFAULTS_RANGE_IN.deckSkin.max); v += 0.5) skins.push(mm(v));
    const gapMin = -inchesToMm(FOIL_THICKNESS_RANGE_IN.max + FIT_DEFAULTS_RANGE_IN.deckSkin.max);
    const gapMax = inchesToMm(thickestCatalogueThicknessIn());
    const gaps: Mm[] = [];
    for (let g = gapMin; g <= gapMax; g += 0.5) gaps.push(mm(g));
    const depths: Mm[] = [];
    if (system === "imperial") {
      for (let k = Math.round(FIT_DEFAULTS_RANGE_IN.planerMaxDepth.min * 16); k <= Math.round(FIT_DEFAULTS_RANGE_IN.planerMaxDepth.max * 16); k++) depths.push(inchesToMm(k / 16));
    } else {
      const view = measureSlider(mm(0), FIT_DEFAULTS_RANGE_IN.planerMaxDepth, FIT_DEFAULTS_RANGE_IN.planerMaxDepth.step, 1, "metric");
      for (let v = view.min; v <= view.max; v += 1) depths.push(mm(v));
    }
    const cell = (skin: Mm, gap: Mm, depth: Mm) =>
      planingTable({ blank: { cut: { deckSkin: skin }, centerGap: gap, tips } }, depth, system);
    return { blankProbe, skins, gaps, depths, cell };
  }

  for (const system of UNITS_SYSTEMS) {
    it(`${system}: with the widest numbers any board can carry every cell fits its column, the box grows to hold them and the rail markings stay one line`, () => {
      const { blankProbe, skins, gaps, depths, cell } = sweeps(system);
      expect(depths.length).toBeGreaterThan(3);
      // The four widest candidates: by the real drawn width, with the arguments that made them.
      let deck = { text: "", width: -1, skin: skins[0], depth: depths[0], gap: mm(0) };
      let bottom = { text: "", width: -1, skin: skins[0], depth: depths[0], gap: gaps[0] };
      for (const skin of skins) {
        for (const depth of depths) {
          const row = cell(skin, mm(0), depth).rows;
          for (const text of [row[0].deck, row[1].deck]) {
            const w = textWidthMm(text, L.page2Type.rowPt, 700);
            if (w > deck.width) deck = { text, width: w, skin, depth, gap: mm(0) };
          }
        }
      }
      for (const gap of gaps) {
        for (const depth of depths) {
          const row = cell(skins[0], gap, depth).rows;
          for (const text of [row[0].bottom, row[1].bottom]) {
            const w = textWidthMm(text, L.page2Type.rowPt, 700);
            if (w > bottom.width) bottom = { text, width: w, skin: skins[0], depth, gap };
          }
        }
      }
      expect(gaps.length).toBeGreaterThan(100);
      // The Passes row counts whole passes plus the rest (`2 + 1/16"`), the widest shape any cell takes.
      expect(`${deck.text} ${bottom.text}`).toContain(" + ");

      const base = orderFormInput({ system });
      for (const arg of [deck, bottom]) {
        const input: OrderFormSheetInput = {
          ...base,
          planerMaxDepth: arg.depth,
          sideProfile: {
            ...base.sideProfile,
            blank: { ...blankProbe, cut: { ...blankProbe.cut, deckSkin: arg.skin }, centerGap: arg.gap },
          },
        };
        const page = buildPage2(input, 2, 2);
        const frame = frameFor(input);
        // The box is never narrower than its table's own minimum.
        expect(frame.planing.box.w).toBeGreaterThanOrEqual(planingMinBoxWidthMm(input) - EPS);
        const cells = partsNamed(page.items, "planing-cell");
        const headers = partsNamed(page.items, "planing-header");
        const labels = partsNamed(page.items, "planing-label");
        // Rows: label, Deck cell, Bottom cell — the label never reaches the Deck cell's left end.
        for (let row = 0; row < 2; row++) {
          const labelEnd = extent(labels[row]).x1;
          const deckStart = extent(cells[row * 2]).x0;
          const bottomStart = extent(cells[row * 2 + 1]).x0;
          const deckEnd = extent(cells[row * 2]).x1;
          expect(labelEnd, `${arg.text}: label meets its Deck cell`).toBeLessThanOrEqual(deckStart + EPS);
          expect(deckEnd, `${arg.text}: Deck cell meets its Bottom cell`).toBeLessThanOrEqual(bottomStart + EPS);
        }
        expect(extent(headers[0]).x1).toBeLessThanOrEqual(extent(headers[1]).x0 + EPS);
        // The rail markings stay one line beside the grown column, and every box holds its content.
        const columns = railColumns(frame.railBands.body);
        for (const c of partsNamed(page.items, "rail-bands-cell")) {
          expect(textWidthMm(c.text, c.sizePt, c.weight), c.text).toBeLessThanOrEqual(columns.numberWidth + EPS);
        }
        for (const c of partsNamed(page.items, "rail-bands-label")) {
          expect(textWidthMm(c.text, c.sizePt, c.weight), c.text).toBeLessThanOrEqual(columns.labelWidth + EPS);
        }
        expect(frame.planing.box.h).toBeGreaterThanOrEqual(planingContentMm(input, frame.planing.box.w) - EPS);
      }
    });

    it(`${system}: the longest thinning line any board can print is two lines, broken before "nose", inside the box`, () => {
      const base = orderFormInput({ system });
      const blank = base.sideProfile.blank!;
      const longestReach = thinningStartRange(inchesToMm(BOARD_LENGTH_RANGE_IN.max)).max;
      let widest = { line: "", width: -1, start: mm(0) };
      for (let v: number = THINNING_START_MIN_MM; v <= longestReach; v += 0.5) {
        const line = thinningLine(mm(v), mm(v), system);
        const w = textWidthMm(line, L.page2Type.microPt, 400);
        if (w > widest.width) widest = { line, width: w, start: mm(v) };
      }
      const input: OrderFormSheetInput = {
        ...base,
        sideProfile: { ...base.sideProfile, blank: { ...blank, tips: { nose: { ...blank.tips.nose, fromTip: widest.start }, tail: { ...blank.tips.tail, fromTip: widest.start } } } },
      };
      const lines = partsNamed(buildPage2(input, 2, 2).items, "planing-thinning").map((t) => t.text);
      expect(lines.join(" ")).toBe(widest.line);
      expect(lines.length).toBe(2);
      expect(lines[0]).toBe("Thinning starts from the tip:");
      const frame = frameFor(input);
      expect(frame.planing.box.h).toBeGreaterThanOrEqual(planingContentMm(input, frame.planing.box.w) - EPS);
    });
  }
});

/** The thickest blank in the four committed catalogues, in inches: the widest centre gap a blank can leave under a board. */
function thickestCatalogueThicknessIn(): number {
  const dir = join(process.cwd(), "db", "seed", "blanks");
  let thickest = 0;
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".csv"))) {
    const [header, ...rows] = parseCsv(readFileSync(join(dir, file), "utf8"));
    const col = header.indexOf("thickness_in");
    expect(col, `${file} has a thickness_in column`).toBeGreaterThanOrEqual(0);
    for (const row of rows) {
      const value = Number.parseFloat(row[col] ?? "");
      if (Number.isFinite(value)) thickest = Math.max(thickest, value);
    }
  }
  return thickest;
}

/* ============================================================================================ Fin Placement */

describe("the Fin Placement panel on page 2", () => {
  const FIN_BOARDS: { label: string; input: OrderFormSheetInput }[] = [];
  for (const system of UNITS_SYSTEMS) {
    for (const preset of ["shortboard", "fish", "longboard"] as const) {
      for (const finSetup of FIN_SETUPS.map((s) => s.value)) {
        FIN_BOARDS.push({ label: `${preset} ${finSetup} ${system}`, input: orderFormInput({ preset, finSetup, system }) });
      }
    }
  }

  it("one column per fin section, three at most, and some board needs three", () => {
    const counts = new Set(FIN_BOARDS.map((b) => b.input.finPlacement.sections.length));
    expect(counts.has(1)).toBe(true);
    expect(counts.has(2)).toBe(true);
    for (const { label, input } of FIN_BOARDS) {
      const page = buildPage2(input, 2, 2);
      expect(partsNamed(page.items, "fin-section").length, label).toBe(input.finPlacement.sections.length);
      expect(finColumns(input, frameFor(input).finPlacement.body).count, label).toBe(Math.min(input.finPlacement.sections.length, 3));
    }
  });

  for (const { label, input } of FIN_BOARDS) {
    it(`${label}: every section, group, row and Full Spread is there with the number worded by its own family`, () => {
      const page = buildPage2(input, 2, 2);
      const wantedSections = input.finPlacement.sections.map((s) => s.label.toUpperCase());
      expect(partsNamed(page.items, "fin-section").map((t) => t.text)).toEqual(wantedSections);
      const groups = input.finPlacement.sections.flatMap((s) => s.groups.map((g) => g.heading.toUpperCase()));
      expect(partsNamed(page.items, "fin-group").map((t) => t.text)).toEqual(groups);
      const rows = input.finPlacement.sections.flatMap((s) =>
        s.groups.flatMap((g) => [
          ...g.rows.map((r) => ({ label: r.label, value: formatFinValue(r.value, r.family, input.system) })),
          ...(g.fullSpread !== null ? [{ label: "Full Spread", value: formatFinValue(g.fullSpread, g.fullSpreadFamily ?? "mark", input.system) }] : []),
        ]),
      );
      expect(partsNamed(page.items, "fin-label").map((t) => t.text)).toEqual(rows.map((r) => r.label));
      expect(partsNamed(page.items, "fin-value").map((t) => t.text)).toEqual(rows.map((r) => r.value));
    });

    it(`${label}: every number clears its label, and the last row clears the notes and the Shaper Use Only box`, () => {
      const page = buildPage2(input, 2, 2);
      const frame = frameFor(input);
      const labels = partsNamed(page.items, "fin-label");
      const values = partsNamed(page.items, "fin-value");
      labels.forEach((labelItem, i) => {
        // A label may be cut with an ellipsis, as today's is, but never reaches its number.
        expect(extent(labelItem).x1, `${labelItem.text}`).toBeLessThanOrEqual(extent(values[i]).x0 - L.page2.finTable.labelGapMm + EPS);
      });
      const lastRowBottom = Math.max(...values.map((v) => v.y + (L.page2.finTable.rowMm - L.page2.finTable.rowBaselineMm)));
      const notes = partsNamed(page.items, "fin-note");
      expect(notes.length).toBeGreaterThan(0);
      expect(lastRowBottom).toBeLessThan(notes[0].y - L.page2.finTable.noteBaselineMm);
      // The panel's content fits its box, so the box never runs into the next one.
      expect(frame.finPlacement.box.h).toBeGreaterThanOrEqual(finPlacementContentMm(input, frame.finPlacement.box.w) - EPS);
      expect(frame.finPlacement.box.y + frame.finPlacement.box.h).toBeLessThan(frame.shaperUse.box.y);
    });

    it(`${label}: the notes end with the rounding line worded for the system`, () => {
      const page = buildPage2(input, 2, 2);
      const lines = partsNamed(page.items, "fin-note").map((t) => t.text);
      const joined = lines.join(" ");
      expect(joined).toBe(finNotesText(input.finPlacement.notes, input.system).join(" "));
      expect(joined.endsWith(finRoundingNote(input.system))).toBe(true);
    });
  }

  for (const system of UNITS_SYSTEMS) {
    it(`${system}: the longest row label, beside the widest number the app's own fin boards give it, is never cut even in a third of the panel`, () => {
      const rows = FIN_BOARDS.filter((b) => b.input.system === system).flatMap((b) => {
        const page = buildPage2(b.input, 2, 2);
        const labels = partsNamed(page.items, "fin-label");
        const values = partsNamed(page.items, "fin-value");
        return labels.map((label, i) => ({ label: label.text, value: values[i].text }));
      });
      expect(new Set(rows.map((r) => r.label)).size).toBeGreaterThan(5);
      const w = (text: string, weight: 400 | 700) => textWidthMm(text, L.page2Type.rowPt, weight);
      const longest = rows.reduce((a, b) => (w(a.label, 400) >= w(b.label, 400) ? a : b)).label;
      const widest = rows.filter((r) => r.label === longest).reduce((a, b) => (w(a.value, 700) >= w(b.value, 700) ? a : b)).value;
      const body = frameFor(FIN_BOARDS[0].input).finPlacement.body;
      const t = L.page2.finTable;
      const third = (body.w - 2 * t.padMm - (t.maxColumns - 1) * t.columnGapMm) / t.maxColumns;
      expect(w(longest, 400) + t.labelGapMm + w(widest, 700), `${longest} + ${widest}`).toBeLessThanOrEqual(third);
    });
  }

  it("sits where today's print puts it (measured: the Shortboard's Thruster, Imperial)", () => {
    const page = buildPage2(MEASURED_BOARD(), 2, 2);
    const sections = partsNamed(page.items, "fin-section");
    expectNear(sections[0].x, SHEET.x + 11.64);
    expectNear(sections[1].x, SHEET.x + 103.91);
    expectNear(sections[0].y, SHEET.y + 150.96);
    const groups = partsNamed(page.items, "fin-group");
    expectNear(groups[0].y, SHEET.y + 157.02);
    const labels = partsNamed(page.items, "fin-label");
    expectNear(labels[0].y, SHEET.y + 161.58);
    const values = partsNamed(page.items, "fin-value");
    expectNear(values[0].x, SHEET.x + 97.56);
    expectNear(values[1].x, SHEET.x + 97.56);
    expectNear(values[2].x, SHEET.x + 189.82);
    expectNear(partsNamed(page.items, "fin-note")[0].y, SHEET.y + 204.46);
    expectNear(partsNamed(page.items, "fin-note")[2].y, SHEET.y + 214.63);
  });

  it("a quad's Full Spread row is drawn where today's print puts it (measured: the Fish quad, Imperial)", () => {
    const page = buildPage2(orderFormInput({ preset: "fish", finSetup: "quad" }), 2, 2);
    const labels = partsNamed(page.items, "fin-label");
    const spread = labels.find((l) => l.text === "Full Spread");
    expect(spread).toBeDefined();
    expectNear(spread!.y, SHEET.y + 170.59);
    expectNear(partsNamed(page.items, "fin-note")[0].y, SHEET.y + 199.37);
    expect(partsNamed(page.items, "fin-note").length).toBe(4);
  });

  it("a label too long for its row is cut with an ellipsis, never run into its number", () => {
    const base = orderFormInput({ preset: "fish", finSetup: "quad" });
    const sections = base.finPlacement.sections.map((s, si) =>
      si === 0
        ? { ...s, groups: s.groups.map((g, gi) => (gi === 0 ? { ...g, rows: g.rows.map((r, ri) => (ri === 0 ? { ...r, label: "A fin row label far too long to ever fit beside its number" } : r)) } : g)) }
        : s,
    );
    const input: OrderFormSheetInput = { ...base, finPlacement: { ...base.finPlacement, sections } };
    const page = buildPage2(input, 2, 2);
    const cut = partsNamed(page.items, "fin-label")[0];
    expect(cut.text.endsWith("…")).toBe(true);
    expect(extent(cut).x1).toBeLessThanOrEqual(extent(partsNamed(page.items, "fin-value")[0]).x0 - L.page2.finTable.labelGapMm + EPS);
  });
});

/* =========================================================================================== Shaper Use Only */

describe("the Shaper Use Only box on page 2", () => {
  it("with no name typed it prints the grey prompt exactly as today's sheet does; with a name, the name in ink", () => {
    const empty = buildPage2(orderFormInput({}), 2, 2);
    const prompt = partsNamed(empty.items, "shaper-name-placeholder");
    expect(prompt.map((t) => t.text)).toEqual([BOARD_NAME_PLACEHOLDER]);
    expect(prompt[0].color).toBe(L.palette.placeholder);
    expect(partsNamed(empty.items, "shaper-name")).toEqual([]);
    const named = buildPage2(orderFormInput({ boardName: "Daily Driver" }), 2, 2);
    expect(partsNamed(named.items, "shaper-name").map((t) => t.text)).toEqual(["Daily Driver"]);
    expect(partsNamed(named.items, "shaper-name")[0].color).toBe(L.palette.ink);
    expect(partsNamed(named.items, "shaper-name-placeholder")).toEqual([]);
  });

  it("the four labels read in capitals as today's do, Board # and Price side by side with the $ beside Price", () => {
    const page = buildPage2(orderFormInput({}), 2, 2);
    expect(partsNamed(page.items, "shaper-name-label").map((t) => t.text)).toEqual(["BOARD NAME:"]);
    expect(partsNamed(page.items, "shaper-blank-label").map((t) => t.text)).toEqual(["BLANK:"]);
    expect(partsNamed(page.items, "shaper-board-number-label").map((t) => t.text)).toEqual(["BOARD #:"]);
    expect(partsNamed(page.items, "shaper-price-label").map((t) => t.text)).toEqual(["PRICE:"]);
    expect(partsNamed(page.items, "shaper-price-prefix").map((t) => t.text)).toEqual(["$"]);
    const number = partsNamed(page.items, "shaper-board-number-label")[0];
    const price = partsNamed(page.items, "shaper-price-label")[0];
    expect(number.y).toBeCloseTo(price.y, 9);
    expect(price.x).toBeGreaterThan(number.x);
  });

  it("sits where today's print puts it (measured: Shortboard, Imperial)", () => {
    const page = buildPage2(MEASURED_BOARD(), 2, 2);
    expectNear(partsNamed(page.items, "shaper-name-label")[0].x, SHEET.x + 11.64);
    expectNear(partsNamed(page.items, "shaper-name-label")[0].y, SHEET.y + 231.88);
    expectNear(partsNamed(page.items, "shaper-name-placeholder")[0].x, SHEET.x + 45.35, 0.25);
    expectNear(partsNamed(page.items, "shaper-blank-label")[0].y, SHEET.y + 240.51);
    expectNear(partsNamed(page.items, "shaper-board-number-label")[0].y, SHEET.y + 249.15);
    expectNear(partsNamed(page.items, "shaper-price-label")[0].x, SHEET.x + 103.91);
    expectNear(partsNamed(page.items, "shaper-price-prefix")[0].x, SHEET.x + 120.47, 0.25);
    const rules = flattenItems(page.items).filter((i): i is Extract<SheetItem, { kind: "line" }> => i.kind === "line" && !!i.part?.startsWith("shaper-") && i.part.endsWith("-rule"));
    expect(rules.length).toBe(4);
    const nameRule = rules.find((r) => r.part === "shaper-name-rule")!;
    expectNear(nameRule.x1, SHEET.x + 45.35, 0.25);
    expectNear(nameRule.x2, SHEET.x + 189.82);
    const priceRule = rules.find((r) => r.part === "shaper-price-rule")!;
    expectNear(priceRule.x1, SHEET.x + 124.26, 0.25);
    const numberRule = rules.find((r) => r.part === "shaper-board-number-rule")!;
    expectNear(numberRule.x1, SHEET.x + 34.72, 0.25);
    expectNear(numberRule.x2, SHEET.x + 97.55);
  });

  it("the box prints white, as today's does on paper", () => {
    const page = buildPage2(orderFormInput({}), 2, 2);
    const box = flattenItems(page.items).find((i) => i.kind === "rect" && i.part === "box-shaper-use");
    expect(box && box.kind === "rect" ? box.fill : null).toBe(L.palette.paper);
  });

  it("with no blank the Blank field is a ruled line; with one it reads vendor, name, rocker and where the board sits, worded by the one words module", () => {
    for (const system of UNITS_SYSTEMS) {
      const none = buildPage2(orderFormInput({ blank: false, system }), 2, 2);
      expect(partsNamed(none.items, "shaper-blank")).toEqual([]);
      const input = orderFormInput({ system });
      const line = partsNamed(buildPage2(input, 2, 2).items, "shaper-blank").map((t) => t.text);
      expect(line).toEqual([blankLineText(input.blank, input.sideProfile.blank, system)]);
      expect(line[0]).toMatch(/ Natural — centered$/);
      expect(line[0].startsWith(`${input.blank!.copy.vendor} `)).toBe(true);
    }
  });

  it("a custom rocker's note is in inches, in both systems, where Natural would be", () => {
    const changes = [
      { end: "nose" as const, amount: inchesToMm(-1 / 4), fromTip: inchesToMm(18) },
      { end: "tail" as const, amount: inchesToMm(1 / 8), fromTip: inchesToMm(36) },
    ];
    for (const system of UNITS_SYSTEMS) {
      const input = orderFormInput({ system, customRocker: { changes } });
      const line = partsNamed(buildPage2(input, 2, 2).items, "shaper-blank")[0].text;
      expect(line).toContain(`-1/4"N18" +1/8"T36"`);
      expect(line).toBe(`${input.blank!.copy.vendor} ${input.blank!.copy.name} -1/4"N18" +1/8"T36" — centered`);
    }
  });

  it("a bend on Arctic's 5'8\" SB names the rocker it is on before the bend, the maker's order code (quick 261218-gxm)", () => {
    const changes = [{ end: "nose" as const, amount: inchesToMm(-1 / 4), fromTip: inchesToMm(18) }];
    for (const system of UNITS_SYSTEMS) {
      const input = orderFormInput({ system, customRocker: { changes } });
      const onHg9 = { ...input.blank!, copy: { ...input.blank!.copy, vendor: "Arctic Foam", name: `5'8" SB`, rockerName: "HG9" } };
      expect(blankLineText(onHg9, input.sideProfile.blank, system)).toBe(`Arctic Foam 5'8" SB HG9 -1/4"N18" — centered`);
      const natural = { ...input.blank!.copy, vendor: "Arctic Foam", name: `5'8" SB` };
      delete natural.rockerName;
      expect(blankLineText({ ...input.blank!, copy: natural }, input.sideProfile.blank, system)).toBe(
        `Arctic Foam 5'8" SB Natural -1/4"N18" — centered`,
      );
      // A US Blanks bend prints exactly as before.
      expect(blankLineText(input.blank, input.sideProfile.blank, system)).toBe(
        `${input.blank!.copy.vendor} ${input.blank!.copy.name} -1/4"N18" — centered`,
      );
    }
  });

  it("a 200-character board name ends in an ellipsis inside its field, never past the box", () => {
    const page = buildPage2(orderFormInput({ boardName: "N".repeat(200) }), 2, 2);
    const name = partsNamed(page.items, "shaper-name")[0];
    expect(name.text.endsWith("…")).toBe(true);
    const rule = flattenItems(page.items).find((i) => i.kind === "line" && i.part === "shaper-name-rule");
    expect(rule && rule.kind === "line" ? extent(name).x1 <= rule.x2 + EPS : false).toBe(true);
  });

  for (const system of UNITS_SYSTEMS) {
    it(`${system}: every blank and every rocker it comes in prints whole in the Blank field with the widest placement note any board can carry`, () => {
      // The catalogue the app ships (the makers' own figures laid over the CSVs), and every rocker
      // entry of every blank — Natural and each plug, by the plug's own name (Phase 22, D-12; UI E05, superseded
      // by the founder's decision of 2026-12-18: a bent board now names its rocker before the bend).
      const names = new Set<string>();
      const catalogue = readShippedCatalog();
      // Each blank's bend base — the rocker Customize Rocker bends (the maker's standard where the maker
      // named one, else the Natural, else the first-listed) — and, on a blank whose maker named a
      // standard, its Natural too: an old bend there prints `Natural -1/4"N18"` (quick 261218-gxm).
      const bendBases: BlankRecord[] = [];
      let longestBlankIn = 0;
      for (const record of catalogue) {
        bendBases.push(naturalEntryFor(record, catalogue)!);
        const entries = rockerEntries(record);
        const naturalAt = entries.findIndex((entry) => entry.name === null);
        if (makerStandardRocker(record.vendor, record.name) !== null && naturalAt >= 0) {
          bendBases.push(entryRecord(record, naturalAt));
        }
        for (let i = 0; i < entries.length; i++) {
          names.add(blankDisplayName(entryRecord(record, i), undefined, { vendor: true }));
          longestBlankIn = Math.max(longestBlankIn, mmToInches(entries[i].lengthMm));
        }
      }
      // Never a vacuous pass: four catalogues hold over two hundred blanks, the longest a long board.
      expect(names.size).toBeGreaterThan(200);
      expect(longestBlankIn).toBeGreaterThan(100);
      // ...and at least one plug's name is among the lines measured.
      expect([...names].some((name) => !name.endsWith(" Natural"))).toBe(true);

      // The widest note comes from the shortest board the app allows on the longest blank: the most room to slide.
      const range = placementRange(inchesToMm(longestBlankIn), inchesToMm(BOARD_LENGTH_RANGE_IN.min));
      const notes = new Set<string>();
      const slider = placementSlider(mm(0), range, system);
      const stops = Math.round((slider.max - slider.min) / slider.step);
      for (let k = 0; k <= stops; k++) {
        const words = formatPlacement(slider.toMm(slider.min + k * slider.step), system);
        notes.add(words === "centered" ? " — centered" : ` — center ${words}`);
      }
      expect(notes.size).toBeGreaterThan(100);
      expect(notes.has(" — centered")).toBe(true);
      const widthOf = (text: string) => textWidthMm(text, L.page2Type.valuePt, 700);
      const widestNote = [...notes].reduce((a, b) => (widthOf(a) >= widthOf(b) ? a : b));

      // The field's room: from where its value starts to the right edge of the box's body.
      const page = buildPage2(orderFormInput({ system }), 2, 2);
      const rule = flattenItems(page.items).find((i) => i.kind === "line" && i.part === "shaper-blank-rule");
      if (!rule || rule.kind !== "line") throw new Error("no Blank rule");
      const room = Math.abs(rule.x2 - rule.x1);
      expect(widthOf(" — centered x".repeat(40)), "the check can fail: a very long line is wider than the field").toBeGreaterThan(room);
      const cut = [...names].filter((name) => widthOf(`${name}${widestNote}`) > room);
      expect(cut, "blanks that would print with an ellipsis").toEqual([]);

      // The founder's own custom note with the board centred prints whole on every blank (261016-mkb).
      const founderSpec: BlankRockerSpec = {
        changes: [
          { end: "nose", amount: inchesToMm(-1 / 4), fromTip: inchesToMm(18) },
          { end: "tail", amount: inchesToMm(1 / 8), fromTip: inchesToMm(36) },
          { end: "tail", amount: inchesToMm(1 / 8), fromTip: inchesToMm(18) },
        ],
      };
      const founders = formatRockerNote(founderSpec);
      expect(founders).toBe(`-1/4"N18" +1/8"T36" +1/8"T18"`);
      // A bend prints on the rocker it is on — the maker's order code, `HG9 -1/4"N18"` (quick 261218-gxm):
      // every blank's bend base, and each named-standard blank's old Natural, with the founder's note.
      const bentLines = new Set(bendBases.map((copy) => blankDisplayName(copy, founderSpec, { vendor: true })));
      expect(bentLines.size).toBeGreaterThan(200);
      expect([...bentLines].some((line) => line.endsWith(` HG9 ${founders}`))).toBe(true);
      expect([...bentLines].some((line) => line.endsWith(` Natural ${founders}`))).toBe(true);
      const tooWide = [...bentLines].filter((line) => widthOf(`${line} — centered`) > room);
      expect(tooWide, "blanks whose custom note would print with an ellipsis").toEqual([]);
    });

    // Phase 22, D-12 and UI E05 — E05 superseded by the founder's decision of 2026-12-18 (quick 261218-gxm).
    it(`${system}: a plug rocker's name prints where Natural would, with room to spare (Phase 22, D-12)`, () => {
      // The longest plug name the generator's rule allows the shape of, on the widest maker and blank name.
      const base = orderFormInput({ system });
      const widthOf = (text: string) => textWidthMm(text, L.page2Type.valuePt, 700);
      const widest = readShippedCatalog().reduce((a, b) =>
        widthOf(`${a.vendor} ${a.name}`) >= widthOf(`${b.vendor} ${b.name}`) ? a : b,
      );
      const copy = { ...base.blank!.copy, vendor: widest.vendor, name: widest.name, rockerName: "Reverse Rocker" };
      const input: OrderFormSheetInput = { ...base, blank: { ...base.blank!, copy } };
      const expected = `${widest.vendor} ${widest.name} Reverse Rocker — centered`;
      expect(blankLineText(input.blank, input.sideProfile.blank, system)).toBe(expected);
      const page = buildPage2(input, 2, 2);
      expect(partsNamed(page.items, "shaper-blank").map((t) => t.text)).toEqual([expected]);
      const rule = flattenItems(page.items).find((i) => i.kind === "line" && i.part === "shaper-blank-rule");
      if (!rule || rule.kind !== "line") throw new Error("no Blank rule");
      const room = Math.abs(rule.x2 - rule.x1);
      expect(room - widthOf(expected)).toBeGreaterThanOrEqual(10);
    });
  }
});
