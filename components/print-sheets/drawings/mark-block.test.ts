import { describe, expect, it } from "vitest";
import { WORDMARK_BASELINE, WORDMARK_PATH } from "@/components/wordmark-path";
import { brandFixtureLogo } from "@/lib/brand/__fixtures__/brand-fixture-logos";
import { MARK_LETTER_HEIGHT_MM } from "@/lib/geometry/template";
import { inchesToMm } from "@/lib/geometry/units";
import type { SheetPathCommand } from "../sheet-page";
import { parsePath } from "../sheet-path";
import { WORDMARK_ASCENDER_TOP, markBlockFor, markLogoSlotMm, markPrintScale, wordmarkScaleForLetterHeight } from "./wordmark";
import { markBlockLayout, overviewMarkScale } from "@/lib/geometry/print-mark";

/** The wordmark's shapes (one per `M`), each with its on-curve points' top and bottom. */
function shapes(commands: SheetPathCommand[]): { top: number; bottom: number }[] {
  const out: { top: number; bottom: number }[] = [];
  for (const c of commands) {
    if (c.op === "Z") continue;
    if (c.op === "M") out.push({ top: c.y, bottom: c.y });
    const last = out[out.length - 1];
    last.top = Math.min(last.top, c.y);
    last.bottom = Math.max(last.bottom, c.y);
  }
  return out;
}

describe("the wordmark at the mark's half-inch letters (quick 261209-keo)", () => {
  it("WORDMARK_ASCENDER_TOP is the top of the tallest letter — every shape taller than 50 units, the i's dot aside", () => {
    const tall = shapes(parsePath(WORDMARK_PATH)).filter((s) => s.bottom - s.top > 50);
    expect(Math.min(...tall.map((s) => s.top))).toBeCloseTo(WORDMARK_ASCENDER_TOP, 9);
  });

  it("the drawn h measures exactly half an inch, its top to the baseline", () => {
    const scale = wordmarkScaleForLetterHeight(MARK_LETTER_HEIGHT_MM);
    const drawn = shapes(parsePath(WORDMARK_PATH, { scaleX: scale, scaleY: scale, offsetX: 0, offsetY: 0 }));
    const h = drawn[1];
    expect(WORDMARK_BASELINE * scale - h.top).toBeCloseTo(inchesToMm(0.5), 2);
    expect(Math.abs(WORDMARK_BASELINE * scale - h.top - inchesToMm(0.5))).toBeLessThan(0.01);
  });

  it("the slot is 142.26 x 16.48 mm (5.60 in long)", () => {
    const slot = markLogoSlotMm();
    expect(slot.widthMm).toBeCloseTo(142.26, 2);
    expect(slot.heightMm).toBeCloseTo(16.48, 2);
  });

  it("at the design size (half-inch letters, 1 mm squares): free 175.26 x 33 (row) and 142.26 x 51.71 (column); a 4:1 logo 4 x 1 in", () => {
    const slot = markLogoSlotMm();
    const freeRow = markBlockLayout(slot, "row");
    expect(freeRow.widthMm).toBeCloseTo(175.26, 2);
    expect(freeRow.heightMm).toBeCloseTo(33, 6);
    expect(markBlockLayout(slot, "column").heightMm).toBeCloseTo(51.71, 2);
  });

  // The founder's second look (2026-12-09): "Oh, the logo came out bigger than I expected. how about all of them get only as big
  // as the Overview sheet." Every sheet's block is the design-size block shrunk by the Overview corner's own rule.
  it("markPrintScale is the Overview corner's rule on the design-size column: 0.534 free, 0.495 with an inch-tall logo", () => {
    const slot = markLogoSlotMm();
    expect(markPrintScale(null)).toBe(overviewMarkScale(markBlockLayout(slot, "column")));
    expect(markPrintScale(null)).toBeCloseTo(0.5342, 4);
    expect(markPrintScale(brandFixtureLogo("wide"))).toBeCloseTo(0.4948, 4);
    // A logo up to about 20.9 mm tall at the design size prints at the free size; a taller one a little smaller.
    expect(markPrintScale({ src: "", width: 684, height: 100 })).toBe(markPrintScale(null));
    expect(markPrintScale({ src: "", width: 677, height: 100 })).toBeLessThan(markPrintScale(null));
  });

  it("markBlockFor, at the size every sheet prints: free 93.63 x 17.63 mm (3.69 x 0.69 in) in a row, 76 x 27.62 in the column", () => {
    const freeRow = markBlockFor(null, "row");
    expect(freeRow.widthMm).toBeCloseTo(93.63, 2);
    expect(freeRow.heightMm).toBeCloseTo(17.63, 2);
    expect(freeRow.qr.moduleMm).toBeCloseTo(0.534, 3);
    expect(freeRow.lineSizePt).toBeCloseTo(6.41, 2);
    // The wordmark's tall letters: half an inch at the design size, so about 6.8 mm printed.
    expect(freeRow.logo.h / markLogoSlotMm().heightMm * MARK_LETTER_HEIGHT_MM).toBeCloseTo(6.78, 2);
    const freeColumn = markBlockFor(null, "column");
    expect(freeColumn.widthMm).toBeCloseTo(76, 2);
    expect(freeColumn.heightMm).toBeCloseTo(27.62, 2);
    // The Overview corner draws it as it comes: it already fits the box.
    expect(overviewMarkScale(freeColumn)).toBeCloseTo(1, 9);
    const wide = markBlockFor(brandFixtureLogo("wide"), "row");
    expect(wide.logo.w).toBeCloseTo(50.27, 2);
    expect(wide.logo.h).toBeCloseTo(12.57, 2);
    expect(wide.widthMm).toBeCloseTo(86.71, 2);
    expect(wide.heightMm).toBeCloseTo(17.63, 2);
    expect(wide.qr.moduleMm).toBeCloseTo(0.495, 3);
    expect(markBlockFor(brandFixtureLogo("wide"), "column").heightMm).toBeCloseTo(30, 2);
    const square = markBlockFor(brandFixtureLogo("square"), "row");
    expect(square.logo.w).toBeCloseTo(12.57, 2);
    expect(square.logo.h).toBeCloseTo(12.57, 2);
    const veryWide = markBlockFor(brandFixtureLogo("veryWide"), "row");
    expect(veryWide.logo.w).toBeCloseTo(76, 2);
    expect(veryWide.logo.h).toBeCloseTo(8.83, 2);
    expect(veryWide.heightMm).toBeCloseTo(17.63, 2);
  });
});
