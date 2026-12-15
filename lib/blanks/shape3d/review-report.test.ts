import { describe, expect, it } from "vitest";
import { inchesToMm } from "@/lib/geometry/units";
import { figure, renderReviewReport, signedFigure, type ReviewReport } from "./review-report";

function tiny(): ReviewReport {
  return {
    date: "2026-12-14",
    totals: "files 3, matched 1 blanks, new 1",
    extraLengthMm: inchesToMm(2),
    asks: [
      { vendor: "US Blanks", name: `6'2"A`, ask: "a design file — the catalogue lists this blank but no file was received" },
      { vendor: "Arctic Foam", name: `6'4" SBF`, ask: "the Natural rocker's file — only plug rockers came (MO6)" },
    ],
    matches: [
      { vendor: "Arctic Foam", name: `6'4" SBF`, became: "Natural", isDefault: true },
      { vendor: "Arctic Foam", name: `6'4" SBF`, became: "MO6", isDefault: false },
    ],
    newBlanks: [{ vendor: "Marko Foam", name: `9'0" Gun`, link: null, rockers: ["Natural"] }],
    skips: [{ vendor: "Arctic Foam", name: `9'4" G`, reason: "an older file the maker marked OLD" }],
    holds: [{ vendor: "US Blanks", name: `10'6"AX`, what: "the whole blank", reason: "the outline is 9.4 cm narrow" }],
    duplicates: [{ vendor: "Arctic Foam", name: `6'2" MF`, kept: "Natural", dropped: "MO6" }],
    printedLitresKept: [{ vendor: "Arctic Foam", name: `8'8" G`, rocker: "Natural", litres: 60.25 }],
    lengthMoves: [{ vendor: "US Blanks", name: `6'2"A`, printedMm: inchesToMm(74), fileMm: inchesToMm(73.25), stillLongEnough: false }],
    disagreements: [
      { vendor: "US Blanks", name: `6'2"A`, label: "N6", figure: "width", printedMm: inchesToMm(12), fileMm: inchesToMm(12.5) },
    ],
  };
}

describe("renderReviewReport (Phase 22, D-14)", () => {
  const text = renderReviewReport(tiny());

  it("opens with a dated heading and the generator's totals", () => {
    expect(text.startsWith("# The makers' Shape3D files — review, 2026-12-14\n")).toBe(true);
    expect(text).toContain("files 3, matched 1 blanks, new 1");
  });

  it("writes all nine sections with their counts, the asks first", () => {
    expect(text.indexOf("## To ask the makers for (2)")).toBeLessThan(text.indexOf("## Matches (2)"));
    for (const heading of [
      "## To ask the makers for (2)",
      "## Matches (2)",
      "## New blanks (1)",
      "## Skipped (1)",
      "## Held (1)",
      "## Duplicates (1)",
      "## Printed litres kept (1)",
      "## Length moves (1)",
      "## Disagreements over a quarter inch (1)",
    ]) {
      expect(text, heading).toContain(heading);
    }
  });

  it("writes one row of each section in figures and catalogue names", () => {
    expect(text).toContain(`| US Blanks | 6'2"A | a design file — the catalogue lists this blank but no file was received |`);
    expect(text).toContain(`| Arctic Foam 6'4" SBF | MO6 |  |`);
    expect(text).toContain(`| Marko Foam 9'0" Gun | Natural | none yet — founder |`);
    expect(text).toContain(`| Arctic Foam 6'2" MF | Natural | MO6 |`);
    expect(text).toContain(`| Arctic Foam 8'8" G | Natural | 60.25 |`);
    expect(text).toContain(`| US Blanks 6'2"A | 74" (1879.6 mm) | 73 1/4" (1860.6 mm) | -3/4" (-19.1 mm) | no |`);
    expect(text).toContain(`| US Blanks 6'2"A | N6 | width | 12" (304.8 mm) | 12 1/2" (317.5 mm) | +1/2" (+12.7 mm) |`);
  });

  it("writes None. under an empty section", () => {
    expect(renderReviewReport({ ...tiny(), duplicates: [] })).toContain("## Duplicates (0)\n\nTwo files");
    expect(renderReviewReport({ ...tiny(), duplicates: [] })).toMatch(/## Duplicates \(0\)\n\n[^\n]+\n\nNone\./);
  });

  it("formats figures to the sixteenth with millimetres beside", () => {
    expect(figure(inchesToMm(2.1875))).toBe(`2 3/16" (55.6 mm)`);
    expect(signedFigure(inchesToMm(0.3125))).toBe(`+5/16" (+7.9 mm)`);
    expect(signedFigure(-inchesToMm(0.25))).toBe(`-1/4" (-6.4 mm)`);
  });

  it("names no file and no text from inside one", () => {
    expect(text).not.toMatch(/\.s3dx?\b/);
    expect(text.toLowerCase()).not.toMatch(/author|license|licence/);
  });
});
