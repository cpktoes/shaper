import { describe, expect, it } from "vitest";
import { bottomDepthsTableText, bottomMarksTableText } from "@/components/summary/bottom-sheet-draw";
import { bottomSheetLayout } from "@/components/summary/bottom-sheet-fit";
import { orderFormInput } from "./__fixtures__/order-form-inputs";
import { autoColumnWidths, tableFrame, tableItems } from "./order-form-bottom-tables";
import { ORDER_FORM_LAYOUT } from "./order-form-layout";
import { flattenItems, type SheetItem } from "./sheet-page";

const T = ORDER_FORM_LAYOUT.bottomPages.table;

describe("autoColumnWidths: columns as wide as their words ask, the spare shared by those widths", () => {
  const columns = [
    { minMm: 10, maxMm: 20 },
    { minMm: 5, maxMm: 10 },
    { minMm: 8, maxMm: 30 },
  ];

  it("with room to spare each column takes its widest and the spare is shared in proportion to it, filling the table exactly", () => {
    const widths = autoColumnWidths(columns, 120);
    expect(widths.reduce((a, b) => a + b, 0)).toBeCloseTo(120, 9);
    // Each is its widest times the same factor.
    expect(widths[0] / 20).toBeCloseTo(widths[1] / 10, 9);
    expect(widths[2] / 30).toBeCloseTo(widths[0] / 20, 9);
    expect(widths[0]).toBeGreaterThan(20);
  });

  it("with exactly enough room each takes its widest", () => {
    expect(autoColumnWidths(columns, 60)).toEqual([20, 10, 30]);
  });

  it("with less room each gives up the same share of what it could, never going under its least", () => {
    const widths = autoColumnWidths(columns, 45);
    expect(widths.reduce((a, b) => a + b, 0)).toBeCloseTo(45, 9);
    widths.forEach((w, i) => {
      expect(w).toBeGreaterThanOrEqual(columns[i].minMm - 1e-9);
      expect(w).toBeLessThanOrEqual(columns[i].maxMm + 1e-9);
    });
  });

  it("with no more room than their least they sit at their least and the table runs over, rather than crush a word", () => {
    expect(autoColumnWidths(columns, 10)).toEqual([10, 5, 8]);
  });
});

describe("a table as today's HTML table lays it out", () => {
  const input = orderFormInput({ bottomPicks: { center: "Deep Single Concave" } });
  const layout = bottomSheetLayout(input.resolvedBottom, input.bottomBoard, "imperial", true);
  const depths = bottomDepthsTableText(layout, "imperial");
  const marks = bottomMarksTableText(layout, "imperial");

  it("the columns tile the width exactly, left to right, the first the station", () => {
    const frame = tableFrame(depths, 10, 126, { beside: true, tight: false });
    expect(frame.columns).toHaveLength(5);
    expect(frame.columns[0].x).toBe(10);
    frame.columns.forEach((c, i) => {
      if (i > 0) expect(c.x).toBeCloseTo(frame.columns[i - 1].x + frame.columns[i - 1].w, 9);
    });
    const last = frame.columns[frame.columns.length - 1];
    expect(last.x + last.w).toBeCloseTo(136, 9);
  });

  it("beside the other table the heading row is held two lines tall; alone it is one line, and grows a line for every wrapped line", () => {
    expect(tableFrame(depths, 0, 126, { beside: true, tight: false }).headMm).toBe(T.headBesideMm);
    expect(tableFrame(depths, 0, 186, { beside: false, tight: false }).headMm).toBe(T.headOneLineMm);
    // The marks table's many headings, squeezed, wrap onto more lines.
    const crowded = tableFrame({ ...marks, head: marks.head.map((h) => `${h} one two three`) }, 0, 60, { beside: false, tight: false });
    expect(crowded.headMm).toBeGreaterThan(T.headOneLineMm);
    expect(crowded.headLines.some((lines) => lines.length > 1)).toBe(true);
  });

  it("every row is the table's row height (the first a hair taller; tight rows two dots shorter) and keeps every cell", () => {
    const loose = tableFrame(depths, 0, 186, { beside: false, tight: false });
    const tight = tableFrame(depths, 0, 186, { beside: false, tight: true });
    expect(loose.rowsMm).toHaveLength(layout.dataRows.length);
    expect(loose.rowsMm[1]).toBe(T.rowMm);
    expect(loose.rowsMm[0]).toBeCloseTo(T.rowMm + T.firstRowExtraMm, 9);
    expect(tight.rowsMm[1]).toBe(T.rowTightMm);
    expect(loose.rowsMm[1] - tight.rowsMm[1]).toBeCloseTo(0.529, 3);
    expect(loose.heightMm).toBeCloseTo(loose.headMm + loose.rowsMm.reduce((a, b) => a + b, 0), 9);
  });

  it("draws one faint rule under every row and a heavy one under the headings, and right-aligns every number to its column", () => {
    const options = { beside: false, tight: false };
    const frame = tableFrame(depths, 5, 186, options);
    const items = tableItems(depths, frame, 20, options, "t");
    const flat = flattenItems(items);
    expect(flat.filter((i) => i.kind === "line" && i.part === "t-row-rule")).toHaveLength(depths.rows.length);
    const head = flat.filter((i): i is Extract<SheetItem, { kind: "line" }> => i.kind === "line" && i.part === "t-head-rule");
    expect(head).toHaveLength(1);
    expect(head[0].widthMm).toBe(T.headRuleMm);
    const cells = flat.filter((i): i is Extract<SheetItem, { kind: "text" }> => i.kind === "text" && i.part === "t-cell");
    expect(cells).toHaveLength(depths.rows.length * 4);
    cells.forEach((cell, n) => {
      const column = frame.columns[1 + (n % 4)];
      expect(cell.align).toBe("right");
      expect(cell.x).toBeCloseTo(column.x + column.w, 9);
    });
    expect(flat.filter((i) => i.kind === "text" && i.part === "t-station")).toHaveLength(depths.rows.length);
  });
});
