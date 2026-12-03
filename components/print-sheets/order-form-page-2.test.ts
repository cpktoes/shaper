import { describe, expect, it } from "vitest";
import { FOIL_THICKNESS_RANGE_IN } from "@/lib/geometry/foil";
import { columnUnitSuffix, formatMarkBare } from "@/lib/geometry/measure-display";
import { RAIL_DATA_LABEL_ORDER } from "@/lib/geometry/rail-bands";
import { inchesToMm, mm, UNITS_SYSTEMS, type UnitsSystem } from "@/lib/geometry/units";
import { orderFormInput, orderFormTestBoards } from "./__fixtures__/order-form-inputs";
import { ORDER_FORM_LAYOUT } from "./order-form-layout";
import { buildPage2, page2Frame, page2FloorsFor } from "./order-form-page-2";
import { railColumns, railTableGroups } from "./order-form-page-2-tables";
import { RAIL_SECTION_TITLES, railCellText } from "./order-form-words";
import { flattenItems, type SheetItem } from "./sheet-page";
import { textWidthMm } from "./sheet-text";

const L = ORDER_FORM_LAYOUT;
const EPS = 1e-6;

type TextItem = Extract<SheetItem, { kind: "text" }>;

/** Every text item of a page with the given part name, in drawing order. */
function partsNamed(items: readonly SheetItem[], part: string): TextItem[] {
  return flattenItems(items).filter((item): item is TextItem => item.kind === "text" && item.part === part);
}

/** Today's sheet, measured: the sheet's own top-left is the paper's margin in. Positions below are those measurements. */
const SHEET = L.sheet;

/** Within a tenth of a millimetre (today's sheet is 0.06 mm wider than the PDF's, which moves a column by a few hundredths). */
function expectNear(actual: number, expected: number) {
  expect(Math.abs(actual - expected), `${actual} against ${expected}`).toBeLessThanOrEqual(0.1);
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
