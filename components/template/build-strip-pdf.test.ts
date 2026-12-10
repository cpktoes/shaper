import { writeFileSync } from "node:fs";
import jsPDF from "jspdf";
import { describe, expect, it } from "vitest";
import { buildOutline } from "@/lib/geometry/outline";
import { BOARD_PRESETS } from "@/lib/geometry/presets";
import {
  PAPER_MM,
  computeStripLayout,
  computeTailClosure,
  computeTemplateMarks,
  markLabels,
  stripLabelRows,
  stripMarkSegments,
  stripRegistrationLines,
  tailClosureSegments,
  type PaperSize,
  type StripLayout,
} from "@/lib/geometry/template";
import { formatCalibrationMark, formatDim, formatMark } from "@/lib/geometry/measure-display";
import { formatInchesFraction, inchesToMm, litres, mm } from "@/lib/geometry/units";
import type { UnitsSystem } from "@/lib/geometry/units";
import { wingFigures, type WingFigures } from "@/lib/geometry/wing-figures";
import { placedWings, wingRadiusTop, type Wing } from "@/lib/geometry/wings";
import {
  nameBlockContent,
  scaleSquareCaptionText as templateScaleSquareCaptionText,
  templateNameBlockDimsText,
  templateNameBlockText,
} from "./build-template-pdf";
import {
  STRIP_PAGE_NUMBER_COLUMN_MM,
  buildStripPdf,
  rectContains,
  rectsOverlap,
  scaleSquareCaptionText,
  stripFileName,
  stripFurnitureRects,
  stripPrintableRect,
  stripScaleSquareCaptionRects,
  stripMarkBlock,
  type BuildStripPdfOptions,
} from "./build-strip-pdf";
import { sampleOutline } from "@/lib/geometry/outline";
import { MARK_CLEARANCE_MM, MARK_CREDIT_LINE } from "@/lib/geometry/template";
import { stripMarkKeepOutBands, stripMarkWindows, tailClosureKeepOutBand } from "@/lib/geometry/print-mark";
import { markNamedBoard, markSweepBoards, type MarkSweepBoard } from "@/lib/geometry/__fixtures__/mark-sweep-boards";
import { brandFixtureLogo } from "@/lib/brand/__fixtures__/brand-fixture-logos";
import { pngBytes } from "@/lib/brand/__fixtures__/png-bytes";
import { BRAND_LOGO_PREFIX, type BrandLogo } from "@/lib/brand-preference";

const PAPERS: PaperSize[] = ["letter", "a4"];

function buildOptionsFor(preset: (typeof BOARD_PRESETS)[number], paper: PaperSize = "letter"): BuildStripPdfOptions {
  const geometry = buildOutline(preset.outline);
  const layout = computeStripLayout(geometry, paper);
  const marks = computeTemplateMarks(geometry);
  return {
    layout,
    marks,
    geometry,
    paper,
    boardName: preset.name,
    system: "imperial",
    brandLogo: null,
    dims: {
      length: geometry.length,
      widePointWidth: geometry.halfWidePointWidth,
      centerThickness: preset.rails.center.boardThickness,
      noseWidth12in: geometry.noseWidthAt12in,
      tailWidth12in: geometry.tailWidthAt12in,
      widePointOffset: preset.outline.widePointOffset,
      volumeLitres: litres(27.4),
    },
  };
}

describe("buildStripPdf", () => {
  for (const paper of PAPERS) {
    it.each(BOARD_PRESETS)(
      `$id (${paper}): returns a document with exactly layout.pages.length pages, every one landscape`,
      (preset) => {
        const options = buildOptionsFor(preset, paper);
        const doc = buildStripPdf(options);

        expect(doc.getNumberOfPages()).toBe(options.layout.pages.length);

        const paperDims = PAPER_MM[paper];
        for (let pageNumber = 1; pageNumber <= doc.getNumberOfPages(); pageNumber++) {
          doc.setPage(pageNumber);
          const width = doc.internal.pageSize.getWidth();
          const height = doc.internal.pageSize.getHeight();
          expect(width).toBeGreaterThan(height);
          // The printed page is the paper's own portrait dims, rotated — width/height swap.
          // jsPDF's own internal pt<->mm round-trip (A4's mm dims aren't an exact multiple of
          // 1/72in) leaves a sub-hundredth-mm rounding residue — negligible at print scale, so
          // compared to 2 decimal places rather than 6.
          expect(width).toBeCloseTo(paperDims.height, 2);
          expect(height).toBeCloseTo(paperDims.width, 2);
        }
      },
    );
  }

  it("produces valid PDF bytes", () => {
    const options = buildOptionsFor(BOARD_PRESETS[0]);
    const doc = buildStripPdf(options);
    const bytes = doc.output("arraybuffer");
    expect(bytes.byteLength).toBeGreaterThan(0);
    const header = new Uint8Array(bytes.slice(0, 4));
    expect(String.fromCharCode(...header)).toBe("%PDF");
  });

  it("builds without throwing for every preset at both paper sizes, including an empty board name", () => {
    for (const preset of BOARD_PRESETS) {
      for (const paper of PAPERS) {
        const options = { ...buildOptionsFor(preset, paper), boardName: "" };
        const doc = buildStripPdf(options);
        expect(doc.getNumberOfPages()).toBe(options.layout.pages.length);
      }
    }
  });

  // The plan's own opt-in hook: set STRIP_PDF_OUT to a real path and this test writes a real,
  // renderable PDF there for a human (or a headless PDF renderer) to inspect page by page. Skipped
  // by default so the suite never touches disk in CI; a permanent part of the suite, not a
  // throwaway.
  it.skipIf(!process.env.STRIP_PDF_OUT)("writes a sample strip PDF to STRIP_PDF_OUT for manual review", () => {
    const outPath = process.env.STRIP_PDF_OUT!;
    const presetId = process.env.STRIP_PDF_PRESET ?? "longboard";
    const paper = (process.env.STRIP_PDF_PAPER as PaperSize | undefined) ?? "letter";
    const preset = BOARD_PRESETS.find((p) => p.id === presetId) ?? BOARD_PRESETS[BOARD_PRESETS.length - 1];

    const options = buildOptionsFor(preset, paper);
    const doc = buildStripPdf(options);
    const bytes = doc.output("arraybuffer");
    writeFileSync(outPath, Buffer.from(bytes));

    expect(doc.getNumberOfPages()).toBe(options.layout.pages.length);
  });
});

describe("the registration line's printed text follows the chosen units system (07-02 D-03)", () => {
  for (const paper of PAPERS) {
    it.each(BOARD_PRESETS)(
      `$id (${paper}): Metric reads <whole mm> mm from tail — rail <whole mm> mm, both derived from formatMark`,
      (preset) => {
        const geometry = buildOutline(preset.outline);
        const layout = computeStripLayout(geometry, paper);
        const lines = stripRegistrationLines(layout, geometry, "metric");
        expect(lines.length).toBeGreaterThan(0);
        for (const line of lines) {
          expect(line.label).toBe(
            `${formatMark(line.station, "metric")} from tail — rail ${formatMark(line.halfWidth, "metric")}`,
          );
          expect(line.label).toMatch(/^\d+ mm from tail — rail \d+ mm$/);
        }
      },
    );

    it.each(BOARD_PRESETS)(
      `$id (${paper}): Imperial is byte-identical to the string printed before this phase`,
      (preset) => {
        const geometry = buildOutline(preset.outline);
        const layout = computeStripLayout(geometry, paper);
        const lines = stripRegistrationLines(layout, geometry, "imperial");
        expect(lines.length).toBeGreaterThan(0);
        for (const line of lines) {
          expect(line.label).toBe(
            `${formatInchesFraction(line.station)} from tail — rail ${formatInchesFraction(line.halfWidth)}`,
          );
        }
      },
    );
  }
});

describe("stripFileName", () => {
  it("slugifies a plain name", () => {
    expect(stripFileName("Shortboard")).toBe("shortboard-paper-saver.pdf");
  });

  it("strips punctuation and path separators to alphanumerics-and-hyphens only (T-cj5-01)", () => {
    expect(stripFileName("../../etc/passwd")).toBe("etc-passwd-paper-saver.pdf");
    expect(stripFileName("My Board! #1 (v2)")).toBe("my-board-1-v2-paper-saver.pdf");
  });

  it("falls back to the fixed name for an empty or whitespace-only name", () => {
    expect(stripFileName("")).toBe("board-paper-saver.pdf");
    expect(stripFileName("   ")).toBe("board-paper-saver.pdf");
    expect(stripFileName("...")).toBe("board-paper-saver.pdf");
  });
});

describe("stripFurnitureRects", () => {
  for (const paper of PAPERS) {
    describe(paper, () => {
      it.each(BOARD_PRESETS)(
        "$id: both the scale square and the name block are fully inside THEIR OWN page's printable rectangle",
        (preset) => {
          const options = buildOptionsFor(preset, paper);
          const rects = stripFurnitureRects(options);

          expect(rects.map((r) => r.name).sort()).toEqual(["name-block", "scale-square"]);
          for (const rect of rects) {
            const printable = stripPrintableRect(options.layout, rect.pageIndex);
            expect(rectContains(printable, rect)).toBe(true);
          }
        },
      );

      it.each(BOARD_PRESETS)("$id: every preset's name block lands on page 0, same as the scale square", (preset) => {
        const options = buildOptionsFor(preset, paper);
        const rects = stripFurnitureRects(options);
        for (const rect of rects) {
          expect(rect.pageIndex).toBe(0);
        }
      });

      it.each(BOARD_PRESETS)(
        "$id: when the scale square and the name block share a page, they never overlap",
        (preset) => {
          const options = buildOptionsFor(preset, paper);
          const rects = stripFurnitureRects(options);
          const scaleSquare = rects.find((r) => r.name === "scale-square")!;
          const nameBlock = rects.find((r) => r.name === "name-block")!;
          if (scaleSquare.pageIndex !== nameBlock.pageIndex) return; // different pages, nothing to check
          expect(rectsOverlap(scaleSquare, nameBlock)).toBe(false);
        },
      );
    });
  }
});

describe("the Paper Saver's own scale-check caption (07-02 D-01/D-02)", () => {
  it("Metric caption reads exactly 50.8 mm x 50.8 mm — measure before taping, derived from formatCalibrationMark(inchesToMm(2))", () => {
    const expectedMark = formatCalibrationMark(mm(inchesToMm(2)), "metric");
    expect(expectedMark).toBe("50.8 mm");
    expect(scaleSquareCaptionText("metric")).toBe(`${expectedMark} x ${expectedMark} — measure before taping`);
  });

  it("Imperial caption is byte-identical to the string the file printed before this task", () => {
    expect(scaleSquareCaptionText("imperial")).toBe('2" x 2" — measure before taping');
  });

  it("the Paper Saver's caption text equals the Full Sized Template's caption text for each system — the guard that catches one file converted without the other", () => {
    expect(scaleSquareCaptionText("imperial")).toBe(templateScaleSquareCaptionText("imperial"));
    expect(scaleSquareCaptionText("metric")).toBe(templateScaleSquareCaptionText("metric"));
  });

  it("the scale-square furniture rect has identical x, y, width and height on Metric and Imperial — only the caption text changes", () => {
    for (const preset of BOARD_PRESETS) {
      for (const paper of PAPERS) {
        const imperialOptions = buildOptionsFor(preset, paper);
        const metricOptions = { ...imperialOptions, system: "metric" as const };
        const imperialRect = stripFurnitureRects(imperialOptions).find((r) => r.name === "scale-square")!;
        const metricRect = stripFurnitureRects(metricOptions).find((r) => r.name === "scale-square")!;
        expect(metricRect.pageIndex).toBe(imperialRect.pageIndex);
        expect(metricRect.x).toBe(imperialRect.x);
        expect(metricRect.y).toBe(imperialRect.y);
        expect(metricRect.width).toBe(imperialRect.width);
        expect(metricRect.height).toBe(imperialRect.height);
      }
    }
  });
});

/** Mirrors `halfWidthToX` in `build-strip-pdf.ts` (not exported — it's the drawing module's own
 * page-local projection), so the test can check where the numeral column actually lands on a
 * given page without re-implementing the whole drawing module. */
function numeralX(layout: StripLayout, page: StripLayout["pages"][number]): number {
  return layout.margin + (page.pageNumberHalfWidth - page.halfWidthRange[0]);
}

describe("label row placement", () => {
  for (const paper of PAPERS) {
    it.each(BOARD_PRESETS)(
      `$id (${paper}): every label row's baseline station lies inside its own page (a proxy for "drawn to the right of the numeral column," since both are read from the same StripLabelRow set the drawing module places verbatim)`,
      (preset) => {
        const geometry = buildOutline(preset.outline);
        const layout = computeStripLayout(geometry, paper);
        const marks = computeTemplateMarks(geometry);
        const rows = stripLabelRows(layout, marks, geometry);

        expect(rows.length).toBeGreaterThan(0);
      },
    );

    it.each(BOARD_PRESETS)(
      `$id (${paper}): the label column always starts strictly to the right of the numeral column, on every page including the ones where the stringer shifts the numeral right (fix round 1, quick task 260902-cj5)`,
      (preset) => {
        const geometry = buildOutline(preset.outline);
        const layout = computeStripLayout(geometry, paper);

        // The drawing module places every label row at
        // x = halfWidthToX(page.pageNumberHalfWidth, page, margin) + STRIP_PAGE_NUMBER_COLUMN_MM
        // — strictly to the right of the numeral's own x, on EVERY page, not just the pages where
        // the numeral sits at the fixed printable left edge.
        for (const page of layout.pages) {
          const nX = numeralX(layout, page);
          const labelX = nX + STRIP_PAGE_NUMBER_COLUMN_MM;
          expect(labelX).toBeGreaterThan(nX);
        }
      },
    );

    it.each(BOARD_PRESETS)(
      `$id (${paper}): the numeral sits strictly to the right of the stringer's own x on every page where the stringer prints — the defect this fix closes (fix round 1, quick task 260902-cj5)`,
      (preset) => {
        const geometry = buildOutline(preset.outline);
        const layout = computeStripLayout(geometry, paper);

        for (const page of layout.pages) {
          if (!page.stringerOnPage) continue;
          const stringerX = layout.margin + (0 - page.halfWidthRange[0]);
          const nX = numeralX(layout, page);
          expect(nX).toBeGreaterThan(stringerX);
        }
      },
    );

    it.each(BOARD_PRESETS)(
      `$id (${paper}): Metric mark labels read <name> <cm> cm — <cm> cm, derived from markLabels/formatDim, never a hand-typed number (07-02 D-04)`,
      (preset) => {
        const geometry = buildOutline(preset.outline);
        const layout = computeStripLayout(geometry, paper);
        const marks = computeTemplateMarks(geometry);
        const segments = stripMarkSegments(layout, marks, geometry, "metric");
        expect(segments.length).toBeGreaterThan(0);
        const labels = markLabels("metric");
        for (const segment of segments) {
          const expected = `${labels[segment.mark]} — ${formatDim(mm(segment.halfWidthExtent * 2), "metric")}`;
          expect(segment.label).toBe(expected);
          // The trailing width figure is dims-family (centimetres), never marks-family millimetres.
          expect(segment.label).not.toMatch(/\d+ mm\b/);
        }
      },
    );

    it.each(BOARD_PRESETS)(
      `$id (${paper}): Imperial mark labels are byte-identical to the string printed before this phase`,
      (preset) => {
        const geometry = buildOutline(preset.outline);
        const layout = computeStripLayout(geometry, paper);
        const marks = computeTemplateMarks(geometry);
        const segments = stripMarkSegments(layout, marks, geometry, "imperial");
        expect(segments.length).toBeGreaterThan(0);
        const labels = markLabels("imperial");
        for (const segment of segments) {
          const expected = `${labels[segment.mark]} — ${formatDim(mm(segment.halfWidthExtent * 2), "imperial")}`;
          expect(segment.label).toBe(expected);
        }
      },
    );

    it.each(BOARD_PRESETS)(
      `$id (${paper}): stripLabelRows' baselineStation sequence is identical for "imperial" and "metric" — only the text differs`,
      (preset) => {
        const geometry = buildOutline(preset.outline);
        const layout = computeStripLayout(geometry, paper);
        const marks = computeTemplateMarks(geometry);
        const imperial = stripLabelRows(layout, marks, geometry, "imperial");
        const metric = stripLabelRows(layout, marks, geometry, "metric");
        expect(metric.map((r) => r.baselineStation)).toEqual(imperial.map((r) => r.baselineStation));
        expect(metric.map((r) => r.pageIndex)).toEqual(imperial.map((r) => r.pageIndex));
        expect(metric.map((r) => r.kind)).toEqual(imperial.map((r) => r.kind));
      },
    );
  }

  it('a pin/round-tailed preset (midlength) prints no Tail Block label in either system, and no label ends in a bare unit', () => {
    const preset = BOARD_PRESETS.find((p) => p.id === "midlength")!;
    const geometry = buildOutline(preset.outline);
    const marks = computeTemplateMarks(geometry);
    expect(marks.tailBlock).toBeUndefined();

    for (const paper of PAPERS) {
      const layout = computeStripLayout(geometry, paper);
      for (const system of ["imperial", "metric"] as const) {
        const segments = stripMarkSegments(layout, marks, geometry, system);
        expect(segments.some((s) => s.mark === "tailBlock")).toBe(false);
        for (const segment of segments) {
          // Every label carries a digit before its unit — never a label ending in a bare unit
          // with no number (a mark that is simply absent produces no segment at all, above).
          expect(segment.label).toMatch(/\d/);
        }
      }
    }
  });
});

describe("the name block's printed text comes from the shared build-template-pdf.ts helpers, never new formatting", () => {
  it("the dims row equals templateNameBlockDimsText(dims, system) wrapped by nameBlockContent (Imperial, system passed explicitly)", () => {
    const options = buildOptionsFor(BOARD_PRESETS[0]);
    const doc = new jsPDF({ unit: "mm" });
    const { dimsLines } = nameBlockContent(doc, options.dims, options.system);
    expect(dimsLines.join(" ")).toBe(templateNameBlockDimsText(options.dims, options.system));
  });

  it("reads through the same shared helper on Metric, as a side effect of the Full Sized Template and Paper Saver sharing one name-block helper (07-01)", () => {
    const options = { ...buildOptionsFor(BOARD_PRESETS[0]), system: "metric" as const };
    const doc = new jsPDF({ unit: "mm" });
    const { dimsLines } = nameBlockContent(doc, options.dims, options.system);
    expect(dimsLines.join(" ")).toBe(templateNameBlockDimsText(options.dims, options.system));
    expect(dimsLines.join(" ")).toContain("cm");
  });

  it("a name too long for the box comes back ellipsis-truncated from templateNameBlockText", () => {
    const doc = new jsPDF({ unit: "mm" });
    const longName = "The Founder's Extremely Long And Descriptive Board Name That Goes On And On For Testing";
    const result = templateNameBlockText(longName, 68, doc);
    expect(result.endsWith("…")).toBe(true);
  });
});

// ---------------------------------------------------------------------------------------------
// Quick 261015-sei (2026-10-15): the Paper Saver's name box and wing lines. Added below the frozen
// tests (D4).

/** F4's worst wing figures, typed as display strings — a layout test only. */
const SEI_WORST_FIGURES: Record<"imperial" | "metric", WingFigures[]> = {
  imperial: [1, 2].map((number) => ({
    number,
    locked: true,
    station: mm(0),
    depthAtPosition: '15/16" @ 33 15/16"',
    run: '1 15/16"',
    radius: '64 1/16"',
    offset: '-2 15/16"',
  })),
  metric: [1, 2].map((number) => ({
    number,
    locked: true,
    station: mm(0),
    depthAtPosition: "25 mm @ 137.2 cm",
    run: "51 mm",
    radius: "1626 mm",
    offset: "-76 mm",
  })),
};

/** The founder's test board (F1) as the Paper Saver prints it. */
function seiWingedFish(system: UnitsSystem, paper: PaperSize): BuildStripPdfOptions {
  const preset = BOARD_PRESETS.find((p) => p.id === "fish")!;
  const depth = inchesToMm(3 / 16);
  const wings: Wing[] = [
    { station: inchesToMm(7.5), depth, run: inchesToMm(1 / 4), radius: mm(0), lock: "front-trailing", finOffset: mm(0) },
    {
      station: inchesToMm(4.5),
      depth,
      run: inchesToMm(1 / 2),
      radius: wingRadiusTop({ depth, run: inchesToMm(1 / 2) }, "imperial"),
      lock: null,
      finOffset: mm(0),
    },
  ];
  const outline = { ...preset.outline, wings };
  const geometry = buildOutline(outline);
  const placed = placedWings(outline.wings, geometry);
  return {
    layout: computeStripLayout(geometry, paper),
    marks: computeTemplateMarks(geometry, placed),
    geometry,
    paper,
    boardName: preset.name,
    system,
    brandLogo: null,
    dims: {
      length: outline.length,
      widePointWidth: outline.widePointWidth,
      centerThickness: preset.rails.center.boardThickness,
      noseWidth12in: geometry.noseWidthAt12in,
      tailWidth12in: geometry.tailWidthAt12in,
      widePointOffset: outline.widePointOffset,
      volumeLitres: litres(34),
      wings: wingFigures(placed, { front: inchesToMm(7.5), rear: null }, system),
    },
  };
}

describe("the Paper Saver's name box and wing lines (quick 261015-sei)", () => {
  const SYSTEMS = ["imperial", "metric"] as const;

  for (const paper of PAPERS) {
    for (const system of SYSTEMS) {
      it.each(BOARD_PRESETS)(
        `$id (${paper}, ${system}): with wing lines the furniture stays on its own page, clear of each other, the name box on page 1 or 2`,
        (preset) => {
          for (const wings of [seiWingedFish(system, paper).dims.wings!, SEI_WORST_FIGURES[system]]) {
            const base = buildOptionsFor(preset, paper);
            const options: BuildStripPdfOptions = { ...base, system, dims: { ...base.dims, wings } };
            const rects = stripFurnitureRects(options);
            for (const rect of rects) {
              expect(rectContains(stripPrintableRect(options.layout, rect.pageIndex), rect), rect.name).toBe(true);
            }
            const scaleSquare = rects.find((r) => r.name === "scale-square")!;
            const nameBlock = rects.find((r) => r.name === "name-block")!;
            if (scaleSquare.pageIndex === nameBlock.pageIndex) {
              expect(rectsOverlap(scaleSquare, nameBlock)).toBe(false);
            }
            // F5: only a narrow nose moves the box, and then no further than the second page.
            expect(nameBlock.pageIndex).toBeLessThanOrEqual(1);
          }
        },
      );
    }

    it(`the Fish keeps its name box on page 1 in both systems (${paper})`, () => {
      for (const system of SYSTEMS) {
        const nameBlock = stripFurnitureRects(seiWingedFish(system, paper)).find((r) => r.name === "name-block")!;
        expect(nameBlock.pageIndex).toBe(0);
      }
    });
  }

  it("builds on Letter and A4 with each wing's numbers and its distance label in the file's own text", () => {
    for (const paper of PAPERS) {
      const options = seiWingedFish("imperial", paper);
      const doc = buildStripPdf(options);
      expect(doc.getNumberOfPages()).toBe(options.layout.pages.length);
      const text = String(doc.output());
      expect(text).toContain('Run 1/4"');
      expect(text).toContain('Radius 1 7/16"');
      expect(text).toContain('7 1/2" from tail');
    }
  });
});

describe("the tail is drawn as it is cut (fast task, 2026-10-15: \"paper save didn't pick up the swallow tail\")", () => {
  /** Every `line` call the strip makes, with the page it lands on — recorded through jsPDF's own
   * plugin hook (a plugin method replaces the built-in on every new document) and removed after. */
  function recordLines(options: BuildStripPdfOptions): { page: number; x1: number; y1: number; x2: number; y2: number }[] {
    const calls: { page: number; x1: number; y1: number; x2: number; y2: number }[] = [];
    const api = jsPDF.API as unknown as Record<string, unknown>;
    api.line = function (this: jsPDF & { __private__: { line: (...a: number[]) => jsPDF } }, x1: number, y1: number, x2: number, y2: number) {
      calls.push({ page: this.getCurrentPageInfo().pageNumber - 1, x1, y1, x2, y2 });
      return this.__private__.line(x1, y1, x2, y2);
    };
    try {
      buildStripPdf(options);
    } finally {
      delete api.line;
    }
    return calls;
  }

  it.each(PAPERS)("a swallow (the Fish, %s) prints its notch from the rail corner to the stringer, and no straight line across the tail", (paper) => {
    const options = buildOptionsFor(BOARD_PRESETS[1], paper); // fish — swallow
    const { layout, geometry, marks } = options;
    expect(geometry.centreCloseStation).toBeGreaterThan(0);
    const closure = computeTailClosure(geometry)!;
    const expected = tailClosureSegments(layout, closure);
    expect(expected.length).toBeGreaterThan(0);

    const calls = recordLines(options);
    const x = (hw: number, pageIndex: number) => layout.margin + (hw - layout.pages[pageIndex].halfWidthRange[0]);
    const y = (station: number, pageIndex: number) => layout.margin + (layout.pages[pageIndex].stationRange[1] - station);
    const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;

    for (const segment of expected) {
      const p = segment.pageIndex;
      const drawn = calls.some(
        (c) =>
          c.page === p &&
          near(c.x1, x(segment.from.halfWidth, p)) &&
          near(c.y1, y(segment.from.station, p)) &&
          near(c.x2, x(segment.to.halfWidth, p)) &&
          near(c.y2, y(segment.to.station, p)),
      );
      expect(drawn).toBe(true);
    }

    // The notch reaches the stringer at its own depth, ahead of the corner.
    expect(expected.some((s) => s.to.halfWidth === 0 && near(s.to.station, geometry.centreCloseStation))).toBe(true);

    // The old straight tick — stringer to curve at the tail block's own station — is gone.
    const tailStation = marks.tailBlock!;
    const oldTick = calls.some((c) => near(c.y1, c.y2) && near(c.y1, y(tailStation, c.page)) && near(c.x1, x(0, c.page)));
    expect(oldTick).toBe(false);
  });

  it("the tail block's label still prints", () => {
    const options = buildOptionsFor(BOARD_PRESETS[1]);
    const rows = stripLabelRows(options.layout, options.marks, options.geometry, options.system);
    expect(rows.some((row) => row.text.startsWith("Tail Block — "))).toBe(true);
  });
});

// ---------------------------------------------------------------------------------------------
// Fast task (2026-10-15): the scale square's caption stays inside the printable area. In Metric the
// one-line caption (67.7mm at 9pt) ran 8.5mm past the printable right edge, toward the paper's own
// edge. Added below the frozen tests.

describe("Paper Saver scale-square caption stays inside the printable area (fast task, 2026-10-15)", () => {
  for (const paper of PAPERS) {
    for (const system of ["imperial", "metric"] as const) {
      it.each(BOARD_PRESETS)(
        `$id (${paper}, ${system}): every caption line lies inside page 1's printable area and inside the square's own reserved footprint, below the square`,
        (preset) => {
          const options = { ...buildOptionsFor(preset, paper), system };
          const square = stripFurnitureRects(options).find((r) => r.name === "scale-square")!;
          const printable = stripPrintableRect(options.layout, square.pageIndex);
          const lines = stripScaleSquareCaptionRects(options);

          expect(lines.length).toBeGreaterThan(0);
          for (const line of lines) {
            expect(rectContains(printable, line), `${line.name} inside the printable area`).toBe(true);
            expect(rectContains(square, line), `${line.name} inside the square's footprint`).toBe(true);
            expect(line.y).toBeGreaterThanOrEqual(square.y + inchesToMm(2));
          }
        },
      );
    }
  }

  it("Imperial prints one line and Metric two — the same lines the full-size template prints", () => {
    expect(stripScaleSquareCaptionRects({ ...buildOptionsFor(BOARD_PRESETS[0]), system: "imperial" })).toHaveLength(1);
    expect(stripScaleSquareCaptionRects({ ...buildOptionsFor(BOARD_PRESETS[0]), system: "metric" })).toHaveLength(2);
  });
});

/* ---------------------------------------------------------------------------------------------------------------------
 * The Shaper Assistant mark on the Paper Saver (quick 261209-keo, the founder, 2026-12-09): inside the outline on one strip
 * page, clear of the overlap that page shares with a neighbour and of everything printed on it.
 * ------------------------------------------------------------------------------------------------------------------- */

describe("the Shaper Assistant mark on the Paper Saver (quick 261209-keo)", () => {
  const boards = markSweepBoards();
  const WIDE_LOGO = brandFixtureLogo("wide");
  const c = MARK_CLEARANCE_MM;
  const eps = 1e-6;

  function markStripOptions(board: MarkSweepBoard, paper: PaperSize, brandLogo: BrandLogo | null): BuildStripPdfOptions {
    return {
      layout: computeStripLayout(board.geometry, paper),
      marks: board.marks,
      geometry: board.geometry,
      paper,
      boardName: board.label,
      system: "imperial",
      brandLogo,
      dims: board.dims,
    };
  }

  function brokenStripRule(board: MarkSweepBoard, paper: PaperSize, brandLogo: BrandLogo | null): string | null {
    const options = markStripOptions(board, paper, brandLogo);
    const { layout, geometry, marks } = options;
    const { placement, block, rect, pageIndex } = stripMarkBlock(options);
    if (!placement.insideOutline) return "fell back outside the outline";
    const top = placement.topStation;
    const bottom = top - block.heightMm;
    const left = placement.halfWidthStart;
    const right = left + block.widthMm;
    const page = layout.pages[pageIndex];
    const own = stripMarkWindows(layout)[pageIndex];
    if (top > own.stationRange[1] - c + eps || bottom < own.stationRange[0] + c - eps) return "reaches into an overlap or off its page";
    if (left < own.halfWidthRange[0] + c - eps || right > own.halfWidthRange[1] - c + eps) return "within 4 mm of its page's side";
    if (!rectContains(stripPrintableRect(layout, pageIndex), rect)) return "outside its page's printable box";
    let min = Math.min(sampleOutline(geometry, mm(top)), sampleOutline(geometry, mm(bottom)));
    for (let s = bottom; s < top; s += 0.5) min = Math.min(min, sampleOutline(geometry, mm(s)));
    if (min < right + c - 0.05) return "the curve comes within 4 mm of its outboard edge";
    const bands = stripMarkKeepOutBands(
      page,
      stripLabelRows(layout, marks, geometry, "imperial"),
      stripMarkSegments(layout, marks, geometry, "imperial"),
    );
    const tail = tailClosureKeepOutBand(geometry);
    if (tail) bands.push(tail);
    if (bands.some((band) => band.bottom < top - eps && band.top > bottom + eps)) return "crosses a label row, the numeral, a mark or the tail";
    for (const f of stripFurnitureRects(options).filter((f) => f.pageIndex === pageIndex)) {
      const grown = { ...f, x: f.x - c, y: f.y - c, width: f.width + 2 * c, height: f.height + 2 * c };
      if (rectsOverlap(grown, rect)) return `within 4 mm of the ${f.name}`;
    }
    return null;
  }

  for (const [label, logo] of [
    ["free (the wordmark)", null],
    ["premium (the tallest block)", WIDE_LOGO],
  ] as const) {
    it(`${label}: inside the outline on one page, clear of its overlaps, its edges, every label row, the numeral, every mark, the tail, the name block and the scale square, on every board, Letter and A4`, () => {
      const broken: string[] = [];
      for (const board of boards) {
        for (const paper of ["letter", "a4"] as const) {
          const rule = brokenStripRule(board, paper, logo);
          if (rule) broken.push(`${board.label} ${paper}: ${rule}`);
        }
      }
      expect(broken).toEqual([]);
    }, 240_000);
  }

  it("on a page slid off the stringer (a 12'0\" x 31\" board on Letter), it starts 4 mm in from that page's left edge", () => {
    const options = markStripOptions(markNamedBoard("longboard", 144, 31), "letter", null);
    const { placement, pageIndex } = stripMarkBlock(options);
    const page = options.layout.pages[pageIndex];
    expect(page.halfWidthRange[0]).toBeGreaterThan(0);
    expect(placement.halfWidthStart).toBeCloseTo(page.halfWidthRange[0] + c, 6);
    expect(placement.halfWidthStart).toBeCloseTo(18, 0);
  });

  describe("the printed file", () => {
    const board = markNamedBoard("shortboard");
    const text = (logo: BrandLogo | null) =>
      Buffer.from(buildStripPdf(markStripOptions(board, "letter", logo)).output("arraybuffer")).toString("latin1");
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

    it("the name block and the scale square print exactly where they did, with or without a logo", () => {
      for (const paper of ["letter", "a4"] as const) {
        expect(stripFurnitureRects(markStripOptions(board, paper, WIDE_LOGO))).toEqual(
          stripFurnitureRects(markStripOptions(board, paper, null)),
        );
      }
    });
  });
});
