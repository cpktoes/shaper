import { describe, expect, it } from "vitest";
import { WORDMARK_BASELINE, WORDMARK_PATH } from "@/components/wordmark-path";
import { brandFixtureLogo } from "@/lib/brand/__fixtures__/brand-fixture-logos";
import { MARK_LETTER_HEIGHT_MM } from "@/lib/geometry/template";
import { inchesToMm } from "@/lib/geometry/units";
import type { SheetPathCommand } from "../sheet-page";
import { parsePath } from "../sheet-path";
import { WORDMARK_ASCENDER_TOP, markBlockFor, markLogoSlotMm, wordmarkScaleForLetterHeight } from "./wordmark";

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

  it("markBlockFor: free 175.26 x 33 (row) and 142.26 x 51.71 (column); the wide premium logo 4 x 1 in, block 175.26 x 35.63", () => {
    const freeRow = markBlockFor(null, "row");
    expect(freeRow.widthMm).toBeCloseTo(175.26, 2);
    expect(freeRow.heightMm).toBeCloseTo(33, 6);
    const freeColumn = markBlockFor(null, "column");
    expect(freeColumn.widthMm).toBeCloseTo(142.26, 2);
    expect(freeColumn.heightMm).toBeCloseTo(51.71, 2);
    const wide = markBlockFor(brandFixtureLogo("wide"), "row");
    expect(wide.logo.w).toBeCloseTo(101.6, 2);
    expect(wide.logo.h).toBeCloseTo(25.4, 2);
    expect(wide.widthMm).toBeCloseTo(175.26, 2);
    expect(wide.heightMm).toBeCloseTo(35.63, 2);
    expect(markBlockFor(brandFixtureLogo("wide"), "column").heightMm).toBeCloseTo(60.63, 2);
    const square = markBlockFor(brandFixtureLogo("square"), "row");
    expect(square.logo.w).toBeCloseTo(25.4, 2);
    expect(square.logo.h).toBeCloseTo(25.4, 2);
    const veryWide = markBlockFor(brandFixtureLogo("veryWide"), "row");
    expect(veryWide.logo.w).toBeCloseTo(142.26, 2);
    expect(veryWide.logo.h).toBeCloseTo(16.53, 2);
    expect(veryWide.heightMm).toBeCloseTo(33, 6);
  });
});
