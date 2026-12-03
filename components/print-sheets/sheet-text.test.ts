import { describe, expect, it } from "vitest";
import {
  capHeightMm,
  fitWithEllipsis,
  missingGlyphs,
  textWidthMm,
  wrapToWidth,
} from "./sheet-text";
import type { SheetWeight } from "./sheet-page";

const WEIGHTS: SheetWeight[] = [400, 500, 700, 800];

describe("textWidthMm", () => {
  it("an empty string is 0 wide", () => {
    for (const weight of WEIGHTS) expect(textWidthMm("", 10, weight)).toBe(0);
  });

  it("scales exactly with the type size", () => {
    for (const weight of WEIGHTS) {
      const small = textWidthMm("Shaper Reference 8'2\"", 8, weight);
      const big = textWidthMm("Shaper Reference 8'2\"", 16, weight);
      expect(big / small).toBeCloseTo(2, 10);
    }
  });

  it("tracking adds (n - 1) letter-spacings", () => {
    const plain = textWidthMm("SHAPING DATA", 10, 800);
    const tracked = textWidthMm("SHAPING DATA", 10, 800, 0.15);
    const spacingMm = textWidthMm("M", 10, 800) * 0 + ((10 * 0.15) / 72) * 25.4;
    expect(tracked - plain).toBeCloseTo(11 * spacingMm, 9);
  });

  it("a bolder weight is never narrower than a lighter one", () => {
    const text = "Thruster · from the fins screen";
    expect(textWidthMm(text, 10, 700)).toBeGreaterThan(textWidthMm(text, 10, 400));
    expect(textWidthMm(text, 10, 800)).toBeGreaterThan(textWidthMm(text, 10, 700));
  });
});

describe("missingGlyphs", () => {
  it("the fractions, approx and arrow the fin notes use are in all four weights", () => {
    for (const weight of WEIGHTS) expect(missingGlyphs("⅛ ≈ →", weight)).toEqual([]);
  });

  it("a character outside the font is reported once", () => {
    expect(missingGlyphs("Board 日本 日", 400)).toEqual(["日", "本"]);
  });

  it("plain board words are all present", () => {
    for (const weight of WEIGHTS) expect(missingGlyphs("Unnamed board 188.0 · 51.4 · 6.7 cm · 34.0 L", weight)).toEqual([]);
  });
});

describe("fitWithEllipsis and wrapToWidth", () => {
  it("text that fits comes back whole", () => {
    expect(fitWithEllipsis("Mini", 100, 10, 700)).toBe("Mini");
  });

  it("text that does not fit ends in an ellipsis and then fits", () => {
    const cut = fitWithEllipsis("A very long board name that runs on and on", 30, 10, 700);
    expect(cut.endsWith("…")).toBe(true);
    expect(textWidthMm(cut, 10, 700)).toBeLessThanOrEqual(30);
  });

  it("wrapped lines never run wider than the box", () => {
    const lines = wrapToWidth("one two three four five six seven eight nine ten eleven twelve", 25, 10, 400);
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) expect(textWidthMm(line, 10, 400)).toBeLessThanOrEqual(25);
    expect(lines.join(" ")).toBe("one two three four five six seven eight nine ten eleven twelve");
  });

  it("an empty string wraps to no lines", () => {
    expect(wrapToWidth("", 25, 10, 400)).toEqual([]);
  });
});

describe("capHeightMm", () => {
  it("is a sensible share of the type size", () => {
    // Inter's capitals stand about 0.73 em tall: 10 pt is 3.527 mm of em.
    const ratio = capHeightMm(10, 400) / ((10 / 72) * 25.4);
    expect(ratio).toBeGreaterThan(0.7);
    expect(ratio).toBeLessThan(0.76);
  });
});
