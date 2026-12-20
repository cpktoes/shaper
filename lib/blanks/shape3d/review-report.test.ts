import { describe, expect, it } from "vitest";
import { inchesToMm } from "@/lib/geometry/units";
import {
  figure,
  litresMoved,
  renderReviewReport,
  signedFigure,
  type MakerDefaultRow,
  type ReviewReport,
} from "./review-report";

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
    litresMoves: [{ vendor: "Millennium Foam", name: `6'11"F`, printedLitres: 70.73, fileLitres: 83.9 }],
    disagreements: [
      { vendor: "US Blanks", name: `6'2"A`, label: "N6", figure: "width", printedMm: inchesToMm(12), fileMm: inchesToMm(12.5) },
    ],
    makerDefaults: [],
  };
}

/** Invented figures: one changed default, one unchanged, one asked for with no file. */
const MAKER_ROWS: MakerDefaultRow[] = [
  {
    vendor: "Arctic Foam",
    name: `5'8" SB`,
    asked: "HG9",
    became: "HG9",
    rulePick: "Natural",
    ruleRmsMm: 9.71,
    makerRmsMm: 6.62,
    fellBack: false,
    stations: [
      { label: "T0", printedMm: inchesToMm(1.875), ruleMm: inchesToMm(1.5), makerMm: inchesToMm(1.75) },
      { label: "N0", printedMm: inchesToMm(4.875), ruleMm: inchesToMm(4.5), makerMm: inchesToMm(5) },
    ],
  },
  {
    vendor: "Arctic Foam",
    name: `6'0" SB`,
    asked: "MO6",
    became: "MO6",
    rulePick: "COLE66",
    ruleRmsMm: 7.0,
    makerRmsMm: 10.5,
    fellBack: false,
    stations: [{ label: "C", printedMm: 0, ruleMm: 0, makerMm: 1 }],
  },
  {
    vendor: "Arctic Foam",
    name: `7'0" SB`,
    asked: "HG9",
    became: "HG9",
    rulePick: "HG9",
    ruleRmsMm: 4.2,
    makerRmsMm: 4.2,
    fellBack: false,
    stations: [],
  },
  {
    vendor: "Test Foam",
    name: `6'6" T`,
    asked: "Retro",
    became: "MO6",
    rulePick: "MO6",
    ruleRmsMm: 3.0,
    makerRmsMm: null,
    fellBack: true,
    stations: [],
  },
];

describe("renderReviewReport (Phase 22, D-14)", () => {
  const text = renderReviewReport(tiny());

  it("opens with a dated heading and the generator's totals", () => {
    expect(text.startsWith("# The makers' Shape3D files — review, 2026-12-14\n")).toBe(true);
    expect(text).toContain("files 3, matched 1 blanks, new 1");
  });

  it("writes all ten sections with their counts, the asks first", () => {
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
      "## Litres moves (1)",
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

  describe("the Litres moves section (quick 261218-rkt)", () => {
    it("stands straight after Length moves, before the disagreements", () => {
      const at = text.indexOf("## Litres moves (1)");
      expect(at).toBeGreaterThan(text.indexOf("## Length moves (1)"));
      expect(at).toBeLessThan(text.indexOf("## Disagreements over a quarter inch (1)"));
      expect(text).toContain("differ from the printed litres by more than 5%");
    });

    it("writes one row per blank: printed, file and the move in litres and percent", () => {
      expect(text).toContain(`| Millennium Foam 6'11"F | 70.73 L | 83.90 L | +13.17 L (+18.6%) |`);
    });

    it("signs a fall as well as a rise", () => {
      expect(litresMoved(50, 46)).toBe("-4.00 L (-8.0%)");
      expect(litresMoved(50, 50)).toBe("0.00 L (0.0%)");
    });

    it("writes None. with no rows", () => {
      expect(renderReviewReport({ ...tiny(), litresMoves: [] })).toMatch(/## Litres moves \(0\)\n\n[^\n]+\n\nNone\./);
    });
  });

  it("says the Skipped section lists older revisions of a re-issued file (D-14)", () => {
    expect(text).toContain("older revisions of a file the maker has since re-issued");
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

  describe("the Maker's defaults section (quick 261218-fe8)", () => {
    const withRows = renderReviewReport({ ...tiny(), makerDefaults: MAKER_ROWS });

    it("stands right after the asks, with its count", () => {
      const at = withRows.indexOf("## Maker's defaults (4)");
      expect(at).toBeGreaterThan(withRows.indexOf("## To ask the makers for (2)"));
      expect(at).toBeLessThan(withRows.indexOf("## Matches (2)"));
      expect(withRows).toContain("root-mean-square");
    });

    it("sets each maker's pick beside the old rule's, against the print", () => {
      expect(withRows).toContain(`| Arctic Foam 5'8" SB | HG9 | 1/4" (6.6 mm) | Natural | 3/8" (9.7 mm) | closer |`);
      expect(withRows).toContain(`| Arctic Foam 6'0" SB | MO6 | 7/16" (10.5 mm) | COLE66 | 1/4" (7.0 mm) | further |`);
      expect(withRows).toContain(`| Arctic Foam 7'0" SB | HG9 | 3/16" (4.2 mm) | HG9 | 3/16" (4.2 mm) | same rocker |`);
    });

    it("says plainly when the maker's plug has no file, and the old rule's pick stays", () => {
      expect(withRows).toContain(
        "Retro was asked for; this blank has no file of it, so MO6 stays the default (D-09/D-18)",
      );
    });

    it("lists the printed stations for each blank whose default changed, and only those", () => {
      expect(withRows).toContain(`| Arctic Foam 5'8" SB | T0 | 1 7/8" (47.6 mm) | 1 1/2" (38.1 mm) | 1 3/4" (44.5 mm) |`);
      expect(withRows).toContain(`| Arctic Foam 5'8" SB | N0 | 4 7/8" (123.8 mm) | 4 1/2" (114.3 mm) | 5" (127.0 mm) |`);
      expect(withRows).toContain(`| Arctic Foam 6'0" SB | C |`);
      expect(withRows).not.toContain(`| Arctic Foam 7'0" SB | T0 |`);
    });

    it("writes None. with no rows", () => {
      expect(text).toMatch(/## Maker's defaults \(0\)\n\n[^\n]+\n\nNone\./);
    });
  });

  it("names no file and no text from inside one", () => {
    expect(text).not.toMatch(/\.s3dx?\b/);
    expect(text.toLowerCase()).not.toMatch(/author|license|licence/);
  });
});
