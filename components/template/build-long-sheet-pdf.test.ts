import { readFileSync } from "node:fs";
import { join } from "node:path";
import jsPDF from "jspdf";
import { describe, expect, it } from "vitest";
import { phase16WingBoards } from "@/lib/geometry/__fixtures__/phase16-boards";
import { pinnedOutline } from "@/lib/geometry/__fixtures__/pinned-preset-outlines";
import type { OutlineSpec } from "@/lib/geometry/board";
import { buildOutline, sampleOutline } from "@/lib/geometry/outline";
import { BOARD_PRESETS } from "@/lib/geometry/presets";
import {
  NAME_BOX_CLEARANCE_MM,
  NAME_BOX_WIDTH_MM,
  computeLongSheetLayout,
  computeTemplateLayout,
  computeTemplateMarks,
  longSheetShopLines,
  longSheetSquareCaption,
  markPlacements,
} from "@/lib/geometry/template";
import { inchesToMm, litres, mm, mmToInches, type UnitsSystem } from "@/lib/geometry/units";
import { wingFigures } from "@/lib/geometry/wing-figures";
import { NO_FIN_EDGES, placedWings } from "@/lib/geometry/wings";
import { boardFileStem } from "@/lib/models/board-file";
import {
  NAME_BOX_PADDING_MM,
  SCALE_SQUARE_FOOTPRINT_HEIGHT_MM,
  SCALE_SQUARE_MM,
  halfWidthToX,
  markLabelRect,
  nameBlockContent,
  rectContains,
  rectsOverlap,
  scaleSquareCaptionRects,
  stationToY,
  templateHowToLines,
  templateNameBlockText,
  type TemplateFurnitureRect,
} from "./build-template-pdf";
import {
  SHOP_SLOT_HEIGHT_MM,
  SHOP_SLOT_WIDTH_MM,
  SQUARE_BLOCK_HEIGHT_MM,
  SQUARE_BLOCK_WIDTH_MM,
  buildLongSheetPdf,
  longSheetFileName,
  longSheetFurniture,
  markKeepOutBands,
  type BuildLongSheetPdfOptions,
} from "./build-long-sheet-pdf";
import { MARK_CLEARANCE_MM, MARK_CREDIT_LINE } from "@/lib/geometry/template";
import { tailClosureKeepOutBand } from "@/lib/geometry/print-mark";
import { markBlockFor } from "@/components/print-sheets/drawings/wordmark";
import { markNamedBoard, markSweepBoards, type MarkSweepBoard } from "@/lib/geometry/__fixtures__/mark-sweep-boards";
import { brandFixtureLogo } from "@/lib/brand/__fixtures__/brand-fixture-logos";
import { pngBytes } from "@/lib/brand/__fixtures__/png-bytes";
import { BRAND_LOGO_PREFIX, type BrandLogo } from "@/lib/brand-preference";

/** The longest name the file stem keeps whole (`boardFileStem` cuts at 80). */
const LONGEST_NAME = "Big Wave Gun for the Outer Reef on the North Shore of Oahu, Shaped by Hand Today";

/** The tiled test's option-building shape (`build-template-pdf.test.ts`), for the long sheet. */
function optionsFor(
  basePreset: (typeof BOARD_PRESETS)[number],
  outline: OutlineSpec,
  boardName: string,
  system: UnitsSystem,
): BuildLongSheetPdfOptions {
  const geometry = buildOutline(outline);
  const placed = placedWings(outline.wings ?? [], geometry);
  return {
    geometry,
    marks: computeTemplateMarks(geometry, placed),
    boardName,
    system,
    brandLogo: null,
    dims: {
      length: geometry.length,
      widePointWidth: mm(2 * geometry.halfWidePointWidth),
      centerThickness: basePreset.rails.center.boardThickness,
      noseWidth12in: geometry.noseWidthAt12in,
      tailWidth12in: geometry.tailWidthAt12in,
      widePointOffset: outline.widePointOffset,
      volumeLitres: litres(27.4),
      wings: wingFigures(placed, NO_FIN_EDGES, system),
    },
  };
}

const SHORTBOARD = BOARD_PRESETS.find((p) => p.id === "shortboard")!;
const LONGBOARD = BOARD_PRESETS.find((p) => p.id === "longboard")!;
const FISH = BOARD_PRESETS.find((p) => p.id === "fish")!;
const WINGED = phase16WingBoards().find((b) => b.label === "wing|shortboard|square")!;

const CASES: { id: string; options: BuildLongSheetPdfOptions }[] = [
  { id: "Shortboard, Imperial", options: optionsFor(SHORTBOARD, SHORTBOARD.outline, SHORTBOARD.name, "imperial") },
  { id: "Shortboard, Metric", options: optionsFor(SHORTBOARD, SHORTBOARD.outline, SHORTBOARD.name, "metric") },
  {
    id: "Shortboard at 4'0\"",
    options: optionsFor(SHORTBOARD, { ...SHORTBOARD.outline, length: inchesToMm(48) }, "Four foot", "imperial"),
  },
  {
    id: "Longboard at 12'0\"",
    options: optionsFor(LONGBOARD, { ...LONGBOARD.outline, length: inchesToMm(144) }, "Twelve foot", "imperial"),
  },
  {
    id: "12'0\" x 31\", Metric",
    options: optionsFor(
      LONGBOARD,
      { ...pinnedOutline("longboard"), length: inchesToMm(144), widePointWidth: inchesToMm(31) },
      "Twelve by thirty-one",
      "metric",
    ),
  },
  { id: "Fish (swallow)", options: optionsFor(FISH, FISH.outline, "Fish 5'10\"", "imperial") },
  { id: "Winged shortboard", options: optionsFor(SHORTBOARD, WINGED.fields.outline, "Winged", "imperial") },
  { id: "Longest name", options: optionsFor(SHORTBOARD, SHORTBOARD.outline, LONGEST_NAME, "imperial") },
  // D-25: the shortboard outline stretched to 9'6" — the first spot under the name block lands on the
  // Nose 12" line, so the square steps over it.
  {
    id: "Shortboard outline at 9'6\"",
    options: optionsFor(SHORTBOARD, { ...SHORTBOARD.outline, length: inchesToMm(114) }, "Stretched", "imperial"),
  },
];

/** The file as text — jsPDF writes Helvetica text uncompressed, so its ASCII fragments can be searched. */
function pdfText(doc: jsPDF): string {
  return Buffer.from(doc.output("arraybuffer")).toString("latin1");
}

/** The page's size in points, read back from the file. */
function mediaBox(doc: jsPDF): { width: number; height: number } {
  const box = pdfText(doc).match(/\/MediaBox \[([^\]]*)\]/)![1].trim().split(/\s+/).map(Number);
  return { width: box[2] - box[0], height: box[3] - box[1] };
}

/** A point is 1/72 of an inch — the one typed PDF fact beside the reader's limit. */
const POINTS_PER_INCH = 72;
/** The PDF reader limit on a page's side, in points (ISO 32000-1 default user space). */
const PDF_PAGE_LIMIT_PT = 14_400;

/** The three pieces of furniture and the square's caption lines as page rectangles, exactly as drawn. */
function furnitureRects(options: BuildLongSheetPdfOptions) {
  const layout = computeLongSheetLayout(options.geometry);
  const page = layout.pages[0];
  const margin = layout.margin;
  const doc = new jsPDF({ unit: "mm", format: [layout.widthMm, layout.heightMm], orientation: "portrait" });
  const content = nameBlockContent(doc, options.dims, options.system);
  const placements = markPlacements(layout, options.marks, options.geometry, options.system);
  const furniture = longSheetFurniture(layout, options.geometry, content.height, placements);
  const rect = (name: string, station: number, halfWidth: number, width: number, height: number): TemplateFurnitureRect => ({
    name,
    x: halfWidthToX(halfWidth, page, margin),
    y: stationToY(station, page, margin),
    width,
    height,
  });
  const nameBlock = rect("name-block", furniture.nameBlock.topStation, furniture.nameBlock.halfWidthStart, NAME_BOX_WIDTH_MM, content.height);
  const shopSlot = rect("shop-slot", furniture.shopSlot.topStation, furniture.shopSlot.halfWidthStart, SHOP_SLOT_WIDTH_MM, SHOP_SLOT_HEIGHT_MM);
  const square = rect(
    "scale-square",
    furniture.square.topStation,
    furniture.square.halfWidthStart,
    SCALE_SQUARE_MM,
    SCALE_SQUARE_FOOTPRINT_HEIGHT_MM,
  );
  const captions = scaleSquareCaptionRects(
    doc,
    longSheetSquareCaption(SCALE_SQUARE_MM, options.system),
    square.x,
    square.y,
    SCALE_SQUARE_MM,
  );
  const printable: TemplateFurnitureRect = {
    name: "printable",
    x: margin,
    y: margin,
    width: layout.widthMm - 2 * margin,
    height: layout.heightMm - 2 * margin,
  };
  const block = rect(
    "measurement-block",
    furniture.block.topStation,
    furniture.block.halfWidthStart,
    SQUARE_BLOCK_WIDTH_MM,
    SQUARE_BLOCK_HEIGHT_MM,
  );
  return { layout, page, margin, doc, placements, furniture, nameBlock, shopSlot, square, captions, printable, block };
}

describe("buildLongSheetPdf — one page, true size, for a 24-inch roll (Phase 20, R1)", () => {
  for (const { id, options } of CASES) {
    describe(id, () => {
      const doc = buildLongSheetPdf(options);
      const layout = computeLongSheetLayout(options.geometry);

      it("is one page of real PDF bytes", () => {
        expect(doc.getNumberOfPages()).toBe(1);
        const bytes = new Uint8Array(doc.output("arraybuffer"));
        expect(String.fromCharCode(...bytes.slice(0, 5))).toBe("%PDF-");
      });

      it("is 23 inches wide and as long as the board plus its margins, read back from the file", () => {
        const { width, height } = mediaBox(doc);
        expect(Math.abs(width - mmToInches(layout.widthMm) * POINTS_PER_INCH)).toBeLessThan(0.05);
        expect(Math.abs(height - mmToInches(layout.heightMm) * POINTS_PER_INCH)).toBeLessThan(0.05);
        expect(height).toBeLessThan(PDF_PAGE_LIMIT_PT);
      });

      it("keeps the name block, the shop slot and the square inside the page, none on another, off the curve", () => {
        const { furniture, nameBlock, shopSlot, square, captions, printable } = furnitureRects(options);
        for (const r of [nameBlock, shopSlot, square, ...captions]) expect(rectContains(printable, r), r.name).toBe(true);
        expect(rectsOverlap(nameBlock, shopSlot)).toBe(false);
        expect(rectsOverlap(nameBlock, square)).toBe(false);
        expect(rectsOverlap(shopSlot, square)).toBe(false);
        for (const caption of captions) {
          expect(rectContains(square, caption), caption.name).toBe(true);
          expect(rectsOverlap(caption, shopSlot), caption.name).toBe(false);
        }
        // D-25: the square, its caption and the shop lines are one block, under the name block.
        expect(furniture.square.topStation).toBe(furniture.block.topStation);
        expect(furniture.shopSlot.topStation).toBeCloseTo(furniture.square.topStation - SCALE_SQUARE_FOOTPRINT_HEIGHT_MM, 9);
        expect(furniture.square.halfWidthStart).toBe(NAME_BOX_CLEARANCE_MM);
        expect(furniture.shopSlot.halfWidthStart).toBe(NAME_BOX_CLEARANCE_MM);
      });

      it("puts the square and its shop lines inside the outline, under the name block, off the curve (D-25)", () => {
        const { furniture, nameBlock, block, square, shopSlot } = furnitureRects(options);
        expect(furniture.block.insideOutline).toBe(true);
        expect(furniture.square.position).toBe("interior");
        expect(furniture.shopSlot.position).toBe("interior");
        // Under the name block, with its 4 mm of daylight.
        expect(block.y).toBeGreaterThanOrEqual(nameBlock.y + nameBlock.height + NAME_BOX_CLEARANCE_MM - 1e-6);
        expect(rectContains(block, square)).toBe(true);
        expect(rectContains(block, shopSlot)).toBe(true);
        // The curve clears the block's outboard edge by 4 mm at every millimetre of its height.
        const top = furniture.block.topStation;
        for (let station = top - SQUARE_BLOCK_HEIGHT_MM; station <= top; station += 1) {
          expect(sampleOutline(options.geometry, mm(station))).toBeGreaterThanOrEqual(
            furniture.block.halfWidthStart + SQUARE_BLOCK_WIDTH_MM + NAME_BOX_CLEARANCE_MM - 1e-6,
          );
        }
      });

      it("never prints a station mark's line or label through the square or its shop lines", () => {
        const { page, margin, doc: measure, placements, block } = furnitureRects(options);
        for (const placement of placements) {
          const lineY = stationToY(placement.station, page, margin);
          expect(lineY > block.y && lineY < block.y + block.height, `${placement.mark} line`).toBe(false);
          const label = markLabelRect(measure, page, margin, placement, options.system);
          expect(rectsOverlap(label, block), `${placement.mark} label`).toBe(false);
        }
      });

      it("fits both shop lines in the slot on one line each", () => {
        const { doc: measure } = furnitureRects(options);
        measure.setFont("helvetica", "normal");
        measure.setFontSize(9);
        for (const line of longSheetShopLines(SCALE_SQUARE_MM, options.system)) {
          expect(measure.getTextWidth(line), line).toBeLessThanOrEqual(SHOP_SLOT_WIDTH_MM);
        }
      });

      it("keeps every mark's label inside the page", () => {
        const { page, doc: measure } = furnitureRects(options);
        const pageRect: TemplateFurnitureRect = { name: "page", x: 0, y: 0, width: layout.widthMm, height: layout.heightMm };
        for (const placement of markPlacements(layout, options.marks, options.geometry, options.system)) {
          expect(placement.pageIndex).toBe(0);
          const label = markLabelRect(measure, page, layout.margin, placement, options.system);
          expect(rectContains(pageRect, label), label.name).toBe(true);
        }
      });

      it("carries the square's caption and the shop note, and nothing about taping pages", () => {
        const text = pdfText(doc);
        expect(text).toContain("measure before cutting");
        expect(text).toContain("Print at 100% on a");
        expect(text).toContain('Fit to page."');
        expect(text).toContain("square with a ruler.");
        expect(text).not.toContain("measure before taping");
        expect(text).not.toContain("Page 1");
        // The tiled how-to's tape-together sentences (its lines 3 and 4), by their ASCII stretches.
        const tiled = templateHowToLines(computeTemplateLayout(options.geometry, "letter"), options.system);
        for (const line of [...tiled.slice(2), "Line up left to right first, then row by row, nose to tail."]) {
          for (const fragment of line.split(/[^\x20-\x7e]/).filter((f) => f.length >= 12)) {
            expect(text).not.toContain(fragment);
          }
        }
      });
    });
  }

  it("the longest board's page stays under the PDF reader's 14,400-point limit", () => {
    const longest = CASES.find((c) => c.id === "Longboard at 12'0\"")!.options;
    const { height } = mediaBox(buildLongSheetPdf(longest));
    expect(height).toBeLessThan(PDF_PAGE_LIMIT_PT);
    expect(Math.abs(height - mmToInches(mm(inchesToMm(144) + 20)) * POINTS_PER_INCH)).toBeLessThan(0.05);
  });

  it("reads in Imperial: the 24-inch roll and the 2-inch square", () => {
    const text = pdfText(buildLongSheetPdf(CASES[0].options));
    const [line1, line2] = longSheetShopLines(SCALE_SQUARE_MM, "imperial");
    expect(text).toContain('2" x 2"');
    expect(text).toContain('on a 24" roll');
    expect(text).toContain(line2);
    expect(text).toContain(line1.split(/[^\x20-\x7e]/)[0]);
  });

  it("reads in Metric: the 610 mm roll, the 50.8 mm square and the marks in centimetres", () => {
    const options = CASES[1].options;
    const text = pdfText(buildLongSheetPdf(options));
    expect(text).toContain("610 mm roll");
    expect(text).toContain("50.8 mm");
    expect(text).toContain("Check the 50.8 mm square with a ruler.");
    expect(text).toContain("Nose 30.5 cm");
    expect(text).toContain("Thickness ");
    expect(text).toMatch(/Thickness [\d.]+ cm/);
  });

  it("draws a name with an inch mark whole in the name block", () => {
    const text = pdfText(buildLongSheetPdf(CASES.find((c) => c.id === "Fish (swallow)")!.options));
    expect(text).toContain("(Fish 5'10\") Tj");
  });

  it("handles an 80-letter name exactly as the tiled template does", () => {
    const options = CASES.find((c) => c.id === "Longest name")!.options;
    expect(options.boardName).toHaveLength(80);
    const measure = new jsPDF({ unit: "mm", format: "letter" });
    const drawn = templateNameBlockText(options.boardName, NAME_BOX_WIDTH_MM - 2 * NAME_BOX_PADDING_MM, measure);
    expect(pdfText(buildLongSheetPdf(options))).toContain(`(${drawn.split(/[^\x20-\x7e]/)[0]}`);
  });

  it("names the file for the board", () => {
    expect(longSheetFileName("Fish 5'10\"")).toBe("Fish 5'10-long-sheet.pdf");
    expect(longSheetFileName("")).toBe("Untitled Board-long-sheet.pdf");
    expect(longSheetFileName(LONGEST_NAME)).toBe(`${boardFileStem(LONGEST_NAME)}-long-sheet.pdf`);
  });

  it("is built synchronously from the board alone — no font fetch, no wait, no print call", () => {
    const source = readFileSync(join(__dirname, "build-long-sheet-pdf.ts"), "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .split("\n")
      .map((line) => line.replace(/(^|\s)\/\/.*$/, "$1"))
      .join("\n");
    expect(source).not.toMatch(/\basync\b|\bawait\b|loadSheetFonts|print-pdf|printPdf|drawPageBox|templateHowToLines/);
    const built = buildLongSheetPdf(CASES[0].options);
    expect(built).not.toBeInstanceOf(Promise);
    expect(typeof built.output).toBe("function");
  });
});

/* ---------------------------------------------------------------------------------------------------------------------
 * The Shaper Assistant mark on the One Long Sheet (quick 261209-keo, the founder, 2026-12-09): inside the outline, under the
 * measurement block (D-25), clear of it, the name block, every mark and the tail cut.
 * ------------------------------------------------------------------------------------------------------------------- */

describe("the Shaper Assistant mark on the One Long Sheet (quick 261209-keo)", () => {
  const boards = markSweepBoards();
  const WIDE_LOGO = brandFixtureLogo("wide");
  const c = MARK_CLEARANCE_MM;
  const eps = 1e-6;

  function markLongOptions(board: MarkSweepBoard, brandLogo: BrandLogo | null): BuildLongSheetPdfOptions {
    return { geometry: board.geometry, marks: board.marks, boardName: board.label, system: "imperial", dims: board.dims, brandLogo };
  }

  function brokenLongRule(board: MarkSweepBoard, brandLogo: BrandLogo | null): string | null {
    const { geometry, marks } = board;
    const layout = computeLongSheetLayout(geometry);
    const page = layout.pages[0];
    const doc = new jsPDF({ unit: "mm", format: [layout.widthMm, layout.heightMm], orientation: "portrait" });
    const content = nameBlockContent(doc, board.dims, "imperial");
    const placements = markPlacements(layout, marks, geometry, "imperial");
    const block = markBlockFor(brandLogo, "row");
    const furniture = longSheetFurniture(layout, geometry, content.height, placements, block);
    // The first three pieces are placed exactly as before the mark.
    const before = longSheetFurniture(layout, geometry, content.height, placements);
    if (JSON.stringify([furniture.nameBlock, furniture.block, furniture.square, furniture.shopSlot]) !==
      JSON.stringify([before.nameBlock, before.block, before.square, before.shopSlot])) return "moved the furniture";
    const { mark } = furniture;
    if (!mark.insideOutline) return "fell back outside the outline";
    const top = mark.topStation;
    const bottom = top - block.heightMm;
    const left = mark.halfWidthStart;
    const right = left + block.widthMm;
    const squareBottom = furniture.block.topStation - SQUARE_BLOCK_HEIGHT_MM;
    if (top > squareBottom - c + eps) return "not under the measurement block";
    if (bottom < page.stationRange[0] + c - eps) return "off the page's tail end";
    if (left < Math.max(0, page.halfWidthRange[0]) + c - eps || right > page.halfWidthRange[1] - c + eps) return "within 4 mm of the page's side";
    let min = Math.min(sampleOutline(geometry, mm(top)), sampleOutline(geometry, mm(bottom)));
    for (let s = bottom; s < top; s += 0.5) min = Math.min(min, sampleOutline(geometry, mm(s)));
    if (min < right + c - 0.05) return "the curve comes within 4 mm of its outboard edge";
    const bands = [...markKeepOutBands(placements)];
    const tail = tailClosureKeepOutBand(geometry);
    if (tail) bands.push(tail);
    if (bands.some((band) => band.bottom < top - eps && band.top > bottom + eps)) return "crosses a mark or the tail";
    const rects = [
      { top: furniture.nameBlock.topStation, bottom: furniture.nameBlock.topStation - content.height, left: furniture.nameBlock.halfWidthStart, right: furniture.nameBlock.halfWidthStart + NAME_BOX_WIDTH_MM },
      { top: furniture.block.topStation, bottom: squareBottom, left: furniture.block.halfWidthStart, right: furniture.block.halfWidthStart + SQUARE_BLOCK_WIDTH_MM },
    ];
    for (const r of rects) {
      const clear = bottom >= r.top + c - eps || top <= r.bottom - c + eps || left >= r.right + c - eps || right <= r.left - c + eps;
      if (!clear) return "within 4 mm of the name block or the measurement block";
    }
    return null;
  }

  for (const [label, logo] of [
    ["free (the wordmark)", null],
    ["premium (the tallest block)", WIDE_LOGO],
  ] as const) {
    it(`${label}: under the measurement block, inside the outline, clear of it, the name block, every mark and the tail, on every board`, () => {
      const broken: string[] = [];
      for (const board of boards) {
        const rule = brokenLongRule(board, logo);
        if (rule) broken.push(`${board.label}: ${rule}`);
      }
      expect(broken).toEqual([]);
    }, 240_000);
  }

  describe("the printed file", () => {
    const board = markNamedBoard("shortboard");
    const text = (logo: BrandLogo | null) => Buffer.from(buildLongSheetPdf(markLongOptions(board, logo)).output("arraybuffer")).toString("latin1");
    const count = (s: string, pattern: RegExp) => s.match(pattern)?.length ?? 0;
    const line = `(${MARK_CREDIT_LINE}) Tj`;

    it("free: the credit line once and no picture", () => {
      const free = text(null);
      expect(free.split(line)).toHaveLength(2);
      expect(free).not.toMatch(/\/Subtype\s*\/Image/);
    });

    it("premium: exactly one picture and the credit line", () => {
      const premium = text(WIDE_LOGO);
      expect(count(premium, /\/Subtype\s*\/Image/g) - count(premium, /\/SMask\s+\d+/g)).toBe(1);
      expect(premium.split(line)).toHaveLength(2);
    });

    it("a logo the PDF cannot read is left off; the line still prints", () => {
      const real = pngBytes(64, 32, () => [12, 84, 92, 255]);
      const bytes = Buffer.concat([real.subarray(0, 33), Buffer.from("not a picture, only words. ".repeat(40), "latin1")]);
      const broken = text({ src: BRAND_LOGO_PREFIX + bytes.toString("base64"), width: 64, height: 32 });
      expect(broken).not.toMatch(/\/Subtype\s*\/Image/);
      expect(broken.split(line)).toHaveLength(2);
    });
  });
});
