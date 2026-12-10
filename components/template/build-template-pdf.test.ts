import { writeFileSync } from "node:fs";
import jsPDF from "jspdf";
import { describe, expect, it } from "vitest";
import { WIDEPOINT_WIDTH_RANGE_IN, type OutlineSpec } from "@/lib/geometry/board";
import { buildOutline, sampleOutline } from "@/lib/geometry/outline";
import { PINNED_PRESET_OUTLINES, pinnedOutline } from "@/lib/geometry/__fixtures__/pinned-preset-outlines";
import { BOARD_PRESETS } from "@/lib/geometry/presets";
import {
  NAME_BOX_CLEARANCE_MM,
  NAME_BOX_WIDTH_MM,
  computeTailClosure,
  computeTemplateLayout,
  computeTemplateMarks,
  markPlacements,
  nameBlockPlacement,
  type PaperSize,
} from "@/lib/geometry/template";
import { formatCalibrationMark, formatDim, stationLabel } from "@/lib/geometry/measure-display";
import { inchesToMm, litres, mm } from "@/lib/geometry/units";
import type { UnitsSystem } from "@/lib/geometry/units";
import { MEASURE_STATION_MM } from "@/lib/geometry/outline";
import { wingFigures, type WingFigures } from "@/lib/geometry/wing-figures";
import { templateNameBlockWingItems, wrapItemsToWidth } from "./build-template-pdf";
import { placedWings, wingRadiusTop, type Wing } from "@/lib/geometry/wings";
import {
  HOWTO_BOX_TEXT_WIDTH_LIMIT_MM,
  buildTemplatePdf,
  markLabelRect,
  nameBlockContent,
  rectContains,
  rectsOverlap,
  scaleSquareCaptionLines,
  scaleSquareCaptionText,
  templateHowToBoxPlacement,
  templateHowToLines,
  templateHowToWrappedLines,
  templateMarkDimensionText,
  templateMarkLabelText,
  templateNameBlockDimsText,
  templateNameBlockText,
  templatePageZeroBoxRect,
  templatePageZeroFurnitureRects,
  templateScaleSquareCaptionRects,
  templateScaleSquarePlacement,
  wrapTextToWidth,
  templateMarkBlock,
  markKeepOutBands,
  type BuildTemplatePdfOptions,
} from "./build-template-pdf";
import { markNamedBoard, markSweepBoards, type MarkSweepBoard } from "@/lib/geometry/__fixtures__/mark-sweep-boards";
import { brandFixtureLogo } from "@/lib/brand/__fixtures__/brand-fixture-logos";
import { pngBytes } from "@/lib/brand/__fixtures__/png-bytes";
import { BRAND_LOGO_PREFIX, type BrandLogo } from "@/lib/brand-preference";
import { MARK_CLEARANCE_MM, MARK_CREDIT_LINE, templatePageBoxes } from "@/lib/geometry/template";
import { tailClosureKeepOutBand } from "@/lib/geometry/print-mark";
import { markBlockFor } from "@/components/print-sheets/drawings/wordmark";

function buildOptions(paper: "letter" | "a4" = "letter") {
  return buildOptionsFor(BOARD_PRESETS[0], paper);
}

function buildOptionsFor(preset: (typeof BOARD_PRESETS)[number], paper: "letter" | "a4" = "letter") {
  return buildOptionsForOutline(preset, preset.outline, preset.name, paper);
}

/** Like `buildOptionsFor`, but for a wide-variant outline that isn't one of the four named
 * `BOARD_PRESETS` (quick task 260903-fqv — the widest shortboard/longboard and a full-nose
 * longboard, built the same way the geometry-layer tests build their own wide variants: spread
 * `basePreset.outline` and override the one field). `basePreset` supplies everything the wide
 * variant doesn't override — its rails (for `centerThickness`) and its own outline as a base. */
function buildOptionsForOutline(
  basePreset: (typeof BOARD_PRESETS)[number],
  outline: OutlineSpec,
  boardName: string,
  paper: "letter" | "a4" = "letter",
) {
  const geometry = buildOutline(outline);
  const layout = computeTemplateLayout(geometry, paper);
  const marks = computeTemplateMarks(geometry);
  return {
    layout,
    marks,
    geometry,
    paper,
    boardName,
    system: "imperial" as const,
    brandLogo: null,
    dims: {
      length: geometry.length,
      widePointWidth: geometry.halfWidePointWidth,
      centerThickness: basePreset.rails.center.boardThickness,
      noseWidth12in: geometry.noseWidthAt12in,
      tailWidth12in: geometry.tailWidthAt12in,
      widePointOffset: outline.widePointOffset,
      volumeLitres: litres(27.4),
    },
  };
}

/** The three wide variants Task 1's geometry-layer tests also cover (`lib/geometry/template.test.ts`
 * — `howToBoxPlacement`'s own describe block), rebuilt here for the drawing-module tests so both
 * layers exercise the same boards. */
const WIDE_TEMPLATE_CASES = [
  {
    id: "widest-shortboard",
    basePreset: BOARD_PRESETS[0],
    outline: { ...BOARD_PRESETS[0].outline, widePointWidth: inchesToMm(WIDEPOINT_WIDTH_RANGE_IN.max) },
  },
  {
    id: "widest-longboard",
    basePreset: BOARD_PRESETS[3],
    outline: { ...BOARD_PRESETS[3].outline, widePointWidth: inchesToMm(WIDEPOINT_WIDTH_RANGE_IN.max) },
  },
  {
    id: "fullnose-longboard",
    basePreset: BOARD_PRESETS[3],
    outline: { ...BOARD_PRESETS[3].outline, noseFullness: 100 },
  },
];

/** Every case Task 2's how-to box tests run against — the four named presets (real per-preset
 * geometry via `buildOptionsFor`, never `buildOptions`' always-shortboard shortcut) plus the three
 * wide variants above. Each entry's `build` defers paper selection so the same case list drives
 * both `letter` and `a4` describe blocks. */
const ALL_HOWTO_BOX_CASES = [
  ...BOARD_PRESETS.map((preset) => ({
    id: preset.id,
    build: (paper: "letter" | "a4") => buildOptionsFor(preset, paper),
  })),
  ...WIDE_TEMPLATE_CASES.map(({ id, basePreset, outline }) => ({
    id,
    build: (paper: "letter" | "a4") => buildOptionsForOutline(basePreset, outline, basePreset.name, paper),
  })),
];

/** The planning facts were measured on the presets as they were at planning time (quick task
 * 260903-fqv) — the pinned outlines, with the three wide variants rebuilt on the same base — never
 * the live presets, which are shaper-tuned data (the Fish and Mid-length were recaptured on
 * 2026-09-14). The live preset still supplies the name and the raw rails thickness the dims row
 * needs; only the outline is pinned. */
const PLANNING_FACT_CASES = [
  ...PINNED_PRESET_OUTLINES.map(({ id, outline }) => {
    const basePreset = BOARD_PRESETS.find((p) => p.id === id)!;
    return {
      id,
      build: (paper: "letter" | "a4") => buildOptionsForOutline(basePreset, outline, basePreset.name, paper),
    };
  }),
  {
    id: "widest-shortboard",
    build: (paper: "letter" | "a4") =>
      buildOptionsForOutline(
        BOARD_PRESETS[0],
        { ...pinnedOutline("shortboard"), widePointWidth: inchesToMm(WIDEPOINT_WIDTH_RANGE_IN.max) },
        BOARD_PRESETS[0].name,
        paper,
      ),
  },
  {
    id: "widest-longboard",
    build: (paper: "letter" | "a4") =>
      buildOptionsForOutline(
        BOARD_PRESETS[3],
        { ...pinnedOutline("longboard"), widePointWidth: inchesToMm(WIDEPOINT_WIDTH_RANGE_IN.max) },
        BOARD_PRESETS[3].name,
        paper,
      ),
  },
  {
    id: "fullnose-longboard",
    build: (paper: "letter" | "a4") =>
      buildOptionsForOutline(BOARD_PRESETS[3], { ...pinnedOutline("longboard"), noseFullness: 100 }, BOARD_PRESETS[3].name, paper),
  },
];

describe("buildTemplatePdf", () => {
  it("produces one PDF page per layout page, with valid PDF bytes, marks included", () => {
    const options = buildOptions();

    const doc = buildTemplatePdf(options);

    expect(doc.getNumberOfPages()).toBe(options.layout.pages.length);

    const bytes = doc.output("arraybuffer");
    expect(bytes.byteLength).toBeGreaterThan(0);

    const header = new Uint8Array(bytes.slice(0, 4));
    const magic = String.fromCharCode(...header);
    expect(magic).toBe("%PDF");
  });

  it("builds without throwing for every preset at both paper sizes, including an empty board name", () => {
    for (const preset of BOARD_PRESETS) {
      const geometry = buildOutline(preset.outline);
      for (const paper of ["letter", "a4"] as const) {
        const layout = computeTemplateLayout(geometry, paper);
        const marks = computeTemplateMarks(geometry);
        const doc = buildTemplatePdf({
          layout,
          marks,
          geometry,
          paper,
          boardName: "",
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
        });
        expect(doc.getNumberOfPages()).toBe(layout.pages.length);
      }
    }
  });

  // The plan's own opt-in hook (mirrors build-strip-pdf.test.ts's STRIP_PDF_OUT): set
  // TEMPLATE_PDF_OUT to a real path and this test writes a real, renderable Full Sized Template
  // PDF there for a human (or a headless PDF renderer) to inspect page by page. Skipped by default
  // so the suite never touches disk in CI; a permanent part of the suite, not a throwaway.
  it.skipIf(!process.env.TEMPLATE_PDF_OUT)("writes a sample tiled template PDF to TEMPLATE_PDF_OUT for manual review", () => {
    const outPath = process.env.TEMPLATE_PDF_OUT!;
    const presetId = process.env.TEMPLATE_PDF_PRESET ?? "longboard";
    const paper = (process.env.TEMPLATE_PDF_PAPER as PaperSize | undefined) ?? "letter";

    // Quick task 260903-h7t: TEMPLATE_PDF_PRESET also accepts the wide-variant ids from this
    // file's own WIDE_TEMPLATE_CASES (built via buildOptionsForOutline) — the two boards this task
    // actually moves the scale square on (widest-longboard, fullnose-longboard) are not shipped
    // presets, so without this the founder could not be shown the change at all. The four named
    // preset ids keep working exactly as before.
    const wideCase = WIDE_TEMPLATE_CASES.find((c) => c.id === presetId);
    const options = wideCase
      ? buildOptionsForOutline(wideCase.basePreset, wideCase.outline, wideCase.basePreset.name, paper)
      : buildOptionsFor(
          BOARD_PRESETS.find((p) => p.id === presetId) ?? BOARD_PRESETS[BOARD_PRESETS.length - 1],
          paper,
        );

    const doc = buildTemplatePdf(options);
    const bytes = doc.output("arraybuffer");
    writeFileSync(outPath, Buffer.from(bytes));

    expect(doc.getNumberOfPages()).toBe(options.layout.pages.length);
  });
});

describe("templateNameBlockText", () => {
  const WIDTH_LIMIT_MM = 68; // NAME_BOX_WIDTH_MM(74) - 2 * NAME_BOX_PADDING_MM(3)

  it("falls back to Untitled Board for an empty name", () => {
    const doc = new jsPDF({ unit: "mm" });
    expect(templateNameBlockText("", WIDTH_LIMIT_MM, doc)).toBe("Untitled Board");
  });

  it("falls back to Untitled Board for a whitespace-only name", () => {
    const doc = new jsPDF({ unit: "mm" });
    expect(templateNameBlockText("   ", WIDTH_LIMIT_MM, doc)).toBe("Untitled Board");
  });

  it("truncates a name too long for the block with a trailing ellipsis no wider than the limit", () => {
    const doc = new jsPDF({ unit: "mm" });
    const longName =
      "The Founder's Extremely Long And Descriptive Board Name That Goes On And On For Testing";

    const result = templateNameBlockText(longName, WIDTH_LIMIT_MM, doc);

    expect(result.endsWith("…")).toBe(true);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    expect(doc.getTextWidth(result)).toBeLessThanOrEqual(WIDTH_LIMIT_MM);
  });

  it("returns a short name unchanged", () => {
    const doc = new jsPDF({ unit: "mm" });
    expect(templateNameBlockText("Shortboard", WIDTH_LIMIT_MM, doc)).toBe("Shortboard");
  });
});

describe("templateHowToLines", () => {
  it("returns three lines for a single-column layout", () => {
    const preset = BOARD_PRESETS[0];
    const geometry = buildOutline({ ...preset.outline, widePointWidth: inchesToMm(10) });
    const layout = computeTemplateLayout(geometry, "letter");
    expect(layout.columns).toBe(1);

    const lines = templateHowToLines(layout, "imperial");
    expect(lines).toHaveLength(3);
    expect(lines[0]).toContain("Print at 100%");
  });

  it(
    'describes lining up border lines and the overlap, not cutting or match marks (round 2 post-checkpoint fix, defect 2, RESEARCH correction: overlap tiling kept, marks replaced by the box)',
    () => {
      const preset = BOARD_PRESETS[0];
      const geometry = buildOutline({ ...preset.outline, widePointWidth: inchesToMm(10) });
      const layout = computeTemplateLayout(geometry, "letter");
      const lines = templateHowToLines(layout, "imperial");

      expect(lines[2].toLowerCase()).toContain("border line");
      expect(lines[2].toLowerCase()).toContain("overlap");
      expect(lines.join(" ").toLowerCase()).not.toContain("match mark");
      expect(lines.join(" ").toLowerCase()).not.toContain("cut out");
    },
  );

  it("returns four lines, with the sideways-taping instruction, for a multi-column layout", () => {
    const preset = BOARD_PRESETS[0];
    const geometry = buildOutline({
      ...preset.outline,
      widePointWidth: inchesToMm(WIDEPOINT_WIDTH_RANGE_IN.max),
    });
    const layout = computeTemplateLayout(geometry, "letter");
    expect(layout.columns).toBeGreaterThan(1);

    const lines = templateHowToLines(layout, "imperial");
    expect(lines).toHaveLength(4);
    expect(lines[3].toLowerCase()).toContain("left to right");
  });

  it(
    'instruction line 2 names the square by its own size, not by where it sits on the page (quick task 260903-h7t — the square now prints below the how-to box on two boards, so "the square above" would be false there)',
    () => {
      const preset = BOARD_PRESETS[0];
      const geometry = buildOutline(preset.outline);
      const layout = computeTemplateLayout(geometry, "letter");
      const lines = templateHowToLines(layout, "imperial");

      expect(lines[1]).toContain('2" x 2"');
      expect(lines[1].toLowerCase()).not.toContain("above");
    },
  );

  it(
    "instruction line 2 (the one this task's wording change touches) wraps to at most two rows inside the how-to box's own inner width, for every preset and paper size — matches today's 80.7mm line and keeps the how-to box the same 8 wrapped rows / 46mm tall it already is; a future wording change that would grow the box is caught here rather than by a founder noticing the layout shifted",
    () => {
      for (const preset of BOARD_PRESETS) {
        const geometry = buildOutline(preset.outline);
        for (const paper of ["letter", "a4"] as const) {
          const layout = computeTemplateLayout(geometry, paper);
          const doc = new jsPDF({ unit: "mm" });
          doc.setFont("helvetica", "normal");
          doc.setFontSize(9);

          const lines = templateHowToLines(layout, "imperial");
          const rows = wrapTextToWidth(`2. ${lines[1]}`, HOWTO_BOX_TEXT_WIDTH_LIMIT_MM, doc);
          expect(rows.length).toBeLessThanOrEqual(2);
        }
      }
    },
  );

  it("Metric line 2 reads D-02's exact sentence, derived from formatCalibrationMark, never hand-typed", () => {
    const preset = BOARD_PRESETS[0];
    const geometry = buildOutline(preset.outline);
    const layout = computeTemplateLayout(geometry, "letter");
    const lines = templateHowToLines(layout, "metric");

    const mark = formatCalibrationMark(inchesToMm(2), "metric");
    expect(mark).toBe("50.8 mm");
    expect(lines[1]).toBe(`Measure the ${mark} square. It should be exactly ${mark}.`);
  });

  it("Imperial line 2 is byte-identical to today's sentence", () => {
    const preset = BOARD_PRESETS[0];
    const geometry = buildOutline(preset.outline);
    const layout = computeTemplateLayout(geometry, "letter");
    expect(templateHowToLines(layout, "imperial")[1]).toBe(
      'Measure the 2" x 2" square. It should be exactly 2" x 2".',
    );
  });

  it("line count (3 single-column / 4 multi-column) is unaffected by system, in both systems", () => {
    const preset = BOARD_PRESETS[0];
    const singleColumnGeometry = buildOutline({ ...preset.outline, widePointWidth: inchesToMm(10) });
    const singleColumnLayout = computeTemplateLayout(singleColumnGeometry, "letter");
    expect(templateHowToLines(singleColumnLayout, "imperial")).toHaveLength(3);
    expect(templateHowToLines(singleColumnLayout, "metric")).toHaveLength(3);

    const multiColumnGeometry = buildOutline({
      ...preset.outline,
      widePointWidth: inchesToMm(WIDEPOINT_WIDTH_RANGE_IN.max),
    });
    const multiColumnLayout = computeTemplateLayout(multiColumnGeometry, "letter");
    expect(templateHowToLines(multiColumnLayout, "imperial")).toHaveLength(4);
    expect(templateHowToLines(multiColumnLayout, "metric")).toHaveLength(4);
  });
});

describe("scaleSquareCaptionText (07-01 D-01/D-02)", () => {
  it('Metric reads "50.8 mm x 50.8 mm — measure before taping", derived from formatCalibrationMark', () => {
    expect(scaleSquareCaptionText("metric")).toBe("50.8 mm x 50.8 mm — measure before taping");
  });

  it('Imperial is byte-identical to the string the file printed before this task: "2" x 2" — measure before taping"', () => {
    expect(scaleSquareCaptionText("imperial")).toBe('2" x 2" — measure before taping');
  });
});

describe("wrapTextToWidth (post-checkpoint fix, defect 1)", () => {
  it("returns the text unchanged on one line when it already fits", () => {
    const doc = new jsPDF({ unit: "mm" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    expect(wrapTextToWidth("Short line.", 100, doc)).toEqual(["Short line."]);
  });

  it("wraps a long line onto multiple lines, none wider than the limit", () => {
    const doc = new jsPDF({ unit: "mm" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    const text = "Cut out each page and tape them together, nose to tail, matching the marks.";
    const limit = 40;

    const lines = wrapTextToWidth(text, limit, doc);

    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) {
      expect(doc.getTextWidth(line)).toBeLessThanOrEqual(limit);
    }
    // No words lost in the wrap.
    expect(lines.join(" ")).toBe(text);
  });
});

describe("templateHowToWrappedLines (post-checkpoint fix, defect 1: \"the instructions on page 1 overrun the text box\")", () => {
  it("every wrapped, numbered line fits inside the how-to box's own inner width, for every preset and paper size", () => {
    for (const preset of BOARD_PRESETS) {
      const geometry = buildOutline(preset.outline);
      for (const paper of ["letter", "a4"] as const) {
        const layout = computeTemplateLayout(geometry, paper);
        const doc = new jsPDF({ unit: "mm" });
        const lines = templateHowToWrappedLines(layout, doc, HOWTO_BOX_TEXT_WIDTH_LIMIT_MM, "imperial");

        expect(lines.length).toBeGreaterThanOrEqual(templateHowToLines(layout, "imperial").length);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        for (const line of lines) {
          expect(doc.getTextWidth(line)).toBeLessThanOrEqual(HOWTO_BOX_TEXT_WIDTH_LIMIT_MM);
        }
      }
    }
  });

  it("the first line is still numbered '1.' and the sideways-taping line still appears last on a multi-column layout", () => {
    const preset = BOARD_PRESETS[0];
    const geometry = buildOutline({
      ...preset.outline,
      widePointWidth: inchesToMm(WIDEPOINT_WIDTH_RANGE_IN.max),
    });
    const layout = computeTemplateLayout(geometry, "letter");
    const doc = new jsPDF({ unit: "mm" });
    const lines = templateHowToWrappedLines(layout, doc, HOWTO_BOX_TEXT_WIDTH_LIMIT_MM, "imperial");

    expect(lines[0].startsWith("1.")).toBe(true);
    expect(lines.join(" ").toLowerCase()).toContain("left to right");
  });
});

describe("templateMarkLabelText / templateMarkDimensionText (post-checkpoint fix, defect 2: \"the station lines don't have a printed dimension\")", () => {
  it("prints the board's own full width at every mark's station, for every preset and paper size (Imperial)", () => {
    for (const preset of BOARD_PRESETS) {
      const geometry = buildOutline(preset.outline);
      for (const paper of ["letter", "a4"] as const) {
        const layout = computeTemplateLayout(geometry, paper);
        const marks = computeTemplateMarks(geometry);
        const placements = markPlacements(layout, marks, geometry);

        for (const placement of placements) {
          const dim = templateMarkDimensionText(placement, "imperial");
          const label = templateMarkLabelText(placement, "imperial");

          expect(dim.endsWith('"')).toBe(true);
          expect(label).toContain(placement.label);
          expect(label).toContain(dim);
        }
      }
    }
  });

  it("reads a centimetre station name and a centimetre width on Metric, for every preset and paper size (07-01 D-04)", () => {
    for (const preset of BOARD_PRESETS) {
      const geometry = buildOutline(preset.outline);
      for (const paper of ["letter", "a4"] as const) {
        const layout = computeTemplateLayout(geometry, paper);
        const marks = computeTemplateMarks(geometry);
        const placements = markPlacements(layout, marks, geometry, "metric");

        for (const placement of placements) {
          const dim = templateMarkDimensionText(placement, "metric");
          const label = templateMarkLabelText(placement, "metric");
          const expectedDim = formatDim(mm(placement.halfWidthExtent * 2), "metric");

          expect(dim).toBe(expectedDim);
          expect(dim.endsWith(" cm")).toBe(true);
          expect(label).toBe(`${placement.label} — ${expectedDim}`);
        }
      }
    }
  });

  it('Metric nose/tail station names read the display boundary\'s own station label — "Nose 30.5 cm", never a hand-typed centimetre figure', () => {
    const preset = BOARD_PRESETS[0];
    const geometry = buildOutline(preset.outline);
    const layout = computeTemplateLayout(geometry, "letter");
    const marks = computeTemplateMarks(geometry);
    const placements = markPlacements(layout, marks, geometry, "metric");

    const noseTwelve = placements.find((p) => p.mark === "noseTwelve")!;
    const tailTwelve = placements.find((p) => p.mark === "tailTwelve")!;
    expect(noseTwelve.label).toBe(`Nose ${stationLabel("metric")}`);
    expect(tailTwelve.label).toBe(`Tail ${stationLabel("metric")}`);
  });
});

describe(
  'templateMarkLabelText — Tail Block (round 2 post-checkpoint fix, defect 1: "the tip of the tail... is not printing (add tailblock dim)")',
  () => {
    it('prints "Tail Block — 4\\"" for the shortboard preset (squash tail, 4in endWidth)', () => {
      const preset = BOARD_PRESETS[0]; // shortboard — squash, endWidth 4in
      const geometry = buildOutline(preset.outline);
      const layout = computeTemplateLayout(geometry, "letter");
      const marks = computeTemplateMarks(geometry);
      const placements = markPlacements(layout, marks, geometry);

      const tailBlock = placements.find((p) => p.mark === "tailBlock");
      expect(tailBlock).toBeDefined();
      expect(templateMarkDimensionText(tailBlock!, "imperial")).toBe('4"');
      expect(templateMarkLabelText(tailBlock!, "imperial")).toBe('Tail Block — 4"');
    });

    it("is never emitted for a round-tail preset — no separate block edge to label", () => {
      const preset = BOARD_PRESETS[2]; // midlength — round
      const geometry = buildOutline(preset.outline);
      const layout = computeTemplateLayout(geometry, "letter");
      const marks = computeTemplateMarks(geometry);
      const placements = markPlacements(layout, marks, geometry);

      expect(placements.some((p) => p.mark === "tailBlock")).toBe(false);
    });
  },
);

describe(
  'markLabelRect — CENTER/WIDEPOINT label collision (round 4 post-checkpoint fix, defect 1: "Center and widepoint dims overlap when close to eachother or equal")',
  () => {
    it("far apart (shortboard preset): each label sits at its own natural station, and the two rects never overlap", () => {
      const preset = BOARD_PRESETS[0]; // shortboard — widePointOffset -1in
      const geometry = buildOutline(preset.outline);
      const layout = computeTemplateLayout(geometry, "letter");
      const marks = computeTemplateMarks(geometry);
      const placements = markPlacements(layout, marks, geometry);
      const doc = new jsPDF({ unit: "mm" });

      const center = placements.find((p) => p.mark === "center")!;
      const widepoint = placements.find((p) => p.mark === "widepoint")!;
      const centerRect = markLabelRect(doc, layout.pages[center.pageIndex], layout.margin, center, "imperial");
      const widepointRect = markLabelRect(
        doc,
        layout.pages[widepoint.pageIndex],
        layout.margin,
        widepoint,
        "imperial",
      );

      expect(rectsOverlap(centerRect, widepointRect)).toBe(false);
    });

    it("close (a custom 5mm widepoint offset): the two nudged label rects never overlap", () => {
      const preset = BOARD_PRESETS[0];
      const geometry = buildOutline({ ...preset.outline, widePointOffset: mm(5) });
      const layout = computeTemplateLayout(geometry, "letter");
      const marks = computeTemplateMarks(geometry);
      const placements = markPlacements(layout, marks, geometry);
      const doc = new jsPDF({ unit: "mm" });

      const center = placements.find((p) => p.mark === "center")!;
      const widepoint = placements.find((p) => p.mark === "widepoint")!;
      expect(center.labelOffsetMm).not.toBe(0);
      expect(widepoint.labelOffsetMm).not.toBe(0);

      const centerRect = markLabelRect(doc, layout.pages[center.pageIndex], layout.margin, center, "imperial");
      const widepointRect = markLabelRect(
        doc,
        layout.pages[widepoint.pageIndex],
        layout.margin,
        widepoint,
        "imperial",
      );

      expect(rectsOverlap(centerRect, widepointRect)).toBe(false);
    });

    it("coincident (fish outline with the offset zeroed): only one merged rect is ever drawn — there is no second label to overlap it", () => {
      // A coincident widepoint is constructed, not read off a preset — the Fish's own offset is 2in
      // since its 2026-09-14 capture.
      const geometry = buildOutline({ ...BOARD_PRESETS[1].outline, widePointOffset: inchesToMm(0) });
      const layout = computeTemplateLayout(geometry, "letter");
      const marks = computeTemplateMarks(geometry);
      const placements = markPlacements(layout, marks, geometry);

      expect(placements.filter((p) => p.mark === "center" || p.mark === "widepoint")).toHaveLength(1);
      const merged = placements.find((p) => p.mark === "center")!;
      expect(templateMarkLabelText(merged, "imperial")).toMatch(/^Widepoint \/ Center — /);
    });
  },
);

describe(
  'buildTemplatePdf — tail closure (round 4 post-checkpoint fix, defect 2: "Swallow and diamond tail appears like a squash — it doesn\'t reflect the depth")',
  () => {
    it("builds without throwing for a diamond-tail board, at both paper sizes", () => {
      const geometry = buildOutline({
        ...BOARD_PRESETS[0].outline,
        tail: { kind: "diamond", endWidth: inchesToMm(10), depth: inchesToMm(3) },
      });
      for (const paper of ["letter", "a4"] as const) {
        const layout = computeTemplateLayout(geometry, paper);
        const marks = computeTemplateMarks(geometry);
        const doc = buildTemplatePdf({
          layout,
          marks,
          geometry,
          paper,
          boardName: "Diamond Test",
          system: "imperial",
          brandLogo: null,
          dims: {
            length: geometry.length,
            widePointWidth: geometry.halfWidePointWidth,
            centerThickness: inchesToMm(2.375),
            noseWidth12in: geometry.noseWidthAt12in,
            tailWidth12in: geometry.tailWidthAt12in,
            widePointOffset: BOARD_PRESETS[0].outline.widePointOffset,
            volumeLitres: litres(27.4),
          },
        });
        expect(doc.getNumberOfPages()).toBe(layout.pages.length);
      }
    });

    it("builds without throwing for the swallow-tail fish preset, at both paper sizes", () => {
      const options = buildOptionsFor(BOARD_PRESETS[1], "letter");
      const doc = buildTemplatePdf(options);
      expect(doc.getNumberOfPages()).toBe(options.layout.pages.length);

      const optionsA4 = buildOptionsFor(BOARD_PRESETS[1], "a4");
      const docA4 = buildTemplatePdf(optionsA4);
      expect(docA4.getNumberOfPages()).toBe(optionsA4.layout.pages.length);
    });

    it("a squash tail's closure collapses to a single-station vertical cut, exactly like the pre-fix tailBlock tick did", () => {
      const geometry = buildOutline(BOARD_PRESETS[0].outline); // shortboard — squash
      const closure = computeTailClosure(geometry)!;
      expect(closure.corner.station).toBe(closure.tip.station);
    });
  },
);

describe("templateNameBlockDimsText / nameBlockContent (post-checkpoint fix, defect 3 refinement: \"add all the station mark dims with the board name\")", () => {
  const dims = {
    length: inchesToMm(74),
    widePointWidth: inchesToMm(18.75),
    centerThickness: inchesToMm(2.375),
    noseWidth12in: inchesToMm(11.25),
    tailWidth12in: inchesToMm(14.1875),
    widePointOffset: inchesToMm(-1),
    volumeLitres: litres(27.4),
  };

  it("carries every value the order form's own dimensions row carries (Imperial)", () => {
    const text = templateNameBlockDimsText(dims, "imperial");
    expect(text).toContain("Length");
    expect(text).toContain("Nose");
    expect(text).toContain("Widepoint");
    expect(text).toContain("Offset");
    expect(text).toContain("Tail");
    expect(text).toContain("Thickness");
    expect(text).toContain("Volume");
    expect(text).toContain("27.4 L");
  });

  it("Imperial is byte-identical to the string this row printed before this task", () => {
    const text = templateNameBlockDimsText(dims, "imperial");
    expect(text).toBe(
      [
        "Length 6'2\"",
        'Nose 11 1/4"',
        'Widepoint 18 3/4"',
        'Offset -1"',
        'Tail 14 3/16"',
        'Thickness 2 3/8"',
        "Volume 27.4 L",
      ].join("  ·  "),
    );
  });

  it("Metric row carries exactly one cm (on Thickness) and one L (on Volume) — D-06's worked example", () => {
    const metricDims = {
      length: mm(1880),
      widePointWidth: mm(514),
      centerThickness: mm(67),
      noseWidth12in: mm(400),
      tailWidth12in: mm(368),
      widePointOffset: mm(25),
      volumeLitres: litres(34.0),
    };
    const text = templateNameBlockDimsText(metricDims, "metric");

    expect(text).toBe(
      "Length 188.0  ·  Nose 40.0  ·  Widepoint 51.4  ·  Offset +2.5  ·  Tail 36.8  ·  Thickness 6.7 cm  ·  Volume 34.0 L",
    );
    expect((text.match(/\bcm\b/g) ?? []).length).toBe(1);
    expect((text.match(/\bL\b/g) ?? []).length).toBe(1);
  });

  it("Metric Offset keeps its sign (D-06 contrasted with D-07)", () => {
    const negativeOffsetDims = { ...dims, widePointOffset: mm(-25) };
    const text = templateNameBlockDimsText(negativeOffsetDims, "metric");
    expect(text).toContain("Offset -2.5");
  });

  it("wraps the dims row to the box's own inner width and grows the box height to fit every line (Imperial)", () => {
    const doc = new jsPDF({ unit: "mm" });
    const { dimsLines, height } = nameBlockContent(doc, dims, "imperial");

    expect(dimsLines.length).toBeGreaterThan(0);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    for (const line of dimsLines) {
      expect(doc.getTextWidth(line)).toBeLessThanOrEqual(NAME_BOX_WIDTH_MM - 6);
    }
    // The box is tall enough to hold the name line plus every dims line.
    expect(height).toBeGreaterThan(8);
  });

  it("wraps the Metric dims row to the same inner width and reports a height consistent with the number of wrapped lines", () => {
    const doc = new jsPDF({ unit: "mm" });
    const { dimsLines, height } = nameBlockContent(doc, dims, "metric");

    expect(dimsLines.length).toBeGreaterThan(0);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    for (const line of dimsLines) {
      expect(doc.getTextWidth(line)).toBeLessThanOrEqual(NAME_BOX_WIDTH_MM - 6);
    }
    expect(height).toBeGreaterThan(8);
  });

  it("a board with an empty name still produces a full dims row and the untitled-board fallback name (PRNT-03, edge: empty)", () => {
    const doc = new jsPDF({ unit: "mm" });
    const text = templateNameBlockDimsText(dims, "metric");
    expect(text.length).toBeGreaterThan(0);
    const { dimsLines } = nameBlockContent(doc, dims, "metric");
    expect(dimsLines.length).toBeGreaterThan(0);
    expect(templateNameBlockText("", 68, doc)).toBe("Untitled Board");
  });
});

describe("name block containment (post-checkpoint fix, defect 3: box fully inside the outline on page 1, now at its real, larger size)", () => {
  for (const paper of ["letter", "a4"] as const) {
    describe(paper, () => {
      it.each(BOARD_PRESETS)("$id: every corner of the real (name + full dims row) box lands inside the outline on page 0", (preset) => {
        const geometry = buildOutline(preset.outline);
        const layout = computeTemplateLayout(geometry, paper);
        const doc = new jsPDF({ unit: "mm" });
        const dims = {
          length: geometry.length,
          widePointWidth: geometry.halfWidePointWidth,
          centerThickness: preset.rails.center.boardThickness,
          noseWidth12in: geometry.noseWidthAt12in,
          tailWidth12in: geometry.tailWidthAt12in,
          widePointOffset: preset.outline.widePointOffset,
          volumeLitres: litres(27.4),
        };
        const { height } = nameBlockContent(doc, dims, "imperial");
        const placement = nameBlockPlacement(layout, geometry, NAME_BOX_WIDTH_MM, height, NAME_BOX_CLEARANCE_MM);

        // Quick task 260903-18d: the required half-width now reserves NAME_BOX_CLEARANCE_MM on
        // BOTH sides of the box — the existing inboard gap off the stringer, and a new outboard
        // gap the curve itself must clear past the box's own right edge.
        const requiredHalfWidth = NAME_BOX_CLEARANCE_MM + NAME_BOX_WIDTH_MM + NAME_BOX_CLEARANCE_MM;
        const bottomStation = mm(placement.topStation - height);

        expect(sampleOutline(geometry, placement.topStation)).toBeGreaterThanOrEqual(requiredHalfWidth);
        expect(sampleOutline(geometry, bottomStation)).toBeGreaterThanOrEqual(requiredHalfWidth);

        const page0 = layout.pages[0];
        expect(placement.topStation).toBeLessThanOrEqual(page0.stationRange[1]);
        expect(bottomStation).toBeGreaterThanOrEqual(page0.stationRange[0]);

        // Never reaches the narrow-nose fallback at the box's own real, drawn height: the fallback
        // clamps position without proving containment, so if it had been reached here, the two
        // containment assertions above would (for a real preset) be the ones catching it.
        expect(placement.pageIndex).toBe(0);
      });

      it.each(BOARD_PRESETS)(
        "$id: the outline curve clears the real (name + full dims row) box's outboard (curve-side) edge by at least NAME_BOX_CLEARANCE_MM over the box's whole station span — the founder's requirement, asserted directly rather than merely implied by containment (quick task 260903-18d)",
        (preset) => {
          const geometry = buildOutline(preset.outline);
          const layout = computeTemplateLayout(geometry, paper);
          const doc = new jsPDF({ unit: "mm" });
          const dims = {
            length: geometry.length,
            widePointWidth: geometry.halfWidePointWidth,
            centerThickness: preset.rails.center.boardThickness,
            noseWidth12in: geometry.noseWidthAt12in,
            tailWidth12in: geometry.tailWidthAt12in,
            widePointOffset: preset.outline.widePointOffset,
            volumeLitres: litres(27.4),
          };
          const { height } = nameBlockContent(doc, dims, "imperial");
          const placement = nameBlockPlacement(layout, geometry, NAME_BOX_WIDTH_MM, height, NAME_BOX_CLEARANCE_MM);
          const bottomStation = placement.topStation - height;
          const blockRightEdge = placement.halfWidthStart + NAME_BOX_WIDTH_MM;

          const step = 1;
          let minHalfWidth = Infinity;
          for (let station = bottomStation; station <= placement.topStation; station += step) {
            minHalfWidth = Math.min(minHalfWidth, sampleOutline(geometry, mm(station)));
          }
          minHalfWidth = Math.min(minHalfWidth, sampleOutline(geometry, mm(placement.topStation)));

          expect(minHalfWidth - blockRightEdge).toBeGreaterThanOrEqual(NAME_BOX_CLEARANCE_MM - 1e-6);
        },
      );
    });
  }
});

describe("page-0 furniture never overlaps (post-checkpoint fix, defect 4: scale square, how-to box, name block)", () => {
  it.each(BOARD_PRESETS)("$id (letter): no two furniture rectangles overlap", (preset) => {
    const options = { ...buildOptions("letter"), boardName: preset.name };
    const rects = templatePageZeroFurnitureRects(options);
    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        expect(rectsOverlap(rects[i], rects[j])).toBe(false);
      }
    }
  });

  it(
    "no match-mark rectangles are emitted (round 2 post-checkpoint fix, defect 2: match marks replaced by the per-page alignment box) — exactly the three named furniture pieces",
    () => {
      const options = { ...buildOptions("letter"), boardName: BOARD_PRESETS[0].name };
      const rects = templatePageZeroFurnitureRects(options);
      expect(rects.map((r) => r.name).sort()).toEqual(["how-to-box", "name-block", "scale-square"]);
    },
  );

  it.each(BOARD_PRESETS)("$id (a4): no two furniture rectangles overlap", (preset) => {
    const options = { ...buildOptions("a4"), boardName: preset.name };
    const rects = templatePageZeroFurnitureRects(options);
    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        expect(rectsOverlap(rects[i], rects[j])).toBe(false);
      }
    }
  });

  it("a wide, multi-column board still has no page-0 furniture overlaps", () => {
    const preset = BOARD_PRESETS[0];
    const geometry = buildOutline({
      ...preset.outline,
      widePointWidth: inchesToMm(WIDEPOINT_WIDTH_RANGE_IN.max),
    });
    const layout = computeTemplateLayout(geometry, "letter");
    expect(layout.columns).toBeGreaterThan(1);

    const options = {
      layout,
      marks: computeTemplateMarks(geometry),
      geometry,
      paper: "letter" as const,
      boardName: preset.name,
      system: "imperial" as const,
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
    const rects = templatePageZeroFurnitureRects(options);
    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        expect(rectsOverlap(rects[i], rects[j])).toBe(false);
      }
    }
  });
});

describe(
  'page-0 furniture is fully inside the alignment box (round 3 post-checkpoint fix, defect 2: "the 2in box and instructions are not inside the margin/line up lines")',
  () => {
    it.each(BOARD_PRESETS)("$id (letter): every furniture rectangle is contained inside the alignment box", (preset) => {
      const options = { ...buildOptions("letter"), boardName: preset.name };
      const boxRect = templatePageZeroBoxRect(options.layout);
      const rects = templatePageZeroFurnitureRects(options);
      for (const rect of rects) {
        expect(rectContains(boxRect, rect)).toBe(true);
      }
    });

    it.each(BOARD_PRESETS)("$id (a4): every furniture rectangle is contained inside the alignment box", (preset) => {
      const options = { ...buildOptions("a4"), boardName: preset.name };
      const boxRect = templatePageZeroBoxRect(options.layout);
      const rects = templatePageZeroFurnitureRects(options);
      for (const rect of rects) {
        expect(rectContains(boxRect, rect)).toBe(true);
      }
    });

    it("a wide, multi-column board (the exact case where the box is inset from the printable edge) still keeps every furniture rectangle inside the box", () => {
      const preset = BOARD_PRESETS[0];
      const geometry = buildOutline({
        ...preset.outline,
        widePointWidth: inchesToMm(WIDEPOINT_WIDTH_RANGE_IN.max),
      });
      const layout = computeTemplateLayout(geometry, "letter");
      expect(layout.columns).toBeGreaterThan(1);

      const options = {
        layout,
        marks: computeTemplateMarks(geometry),
        geometry,
        paper: "letter" as const,
        boardName: preset.name,
        system: "imperial" as const,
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
      const boxRect = templatePageZeroBoxRect(layout);
      const rects = templatePageZeroFurnitureRects(options);
      for (const rect of rects) {
        expect(rectContains(boxRect, rect)).toBe(true);
      }
    });
  },
);

/**
 * `templateHowToBoxPlacement` / `howToBoxRect` tests (quick task 260903-fqv — the rail curve was
 * running through the how-to instruction box on a wide-nosed board's nose page). Every expected
 * value below is derived — from `sampleOutline`, the layout's own numbers, or arithmetic over
 * named constants — never a millimetre figure read back out of what the new code printed (CLAUDE.md
 * Rule 1). Uses `buildOptionsFor`/`buildOptionsForOutline` for real per-preset geometry — the
 * existing pairwise overlap tests above use `buildOptions(paper)`, which is always the shortboard's
 * own geometry with only the board name swapped, so they never exercise a longboard's page 0.
 */
describe("templateHowToBoxPlacement / howToBoxRect", () => {
  const ROUND_TRIP_TOLERANCE_MM = 1e-6;

  describe("outboard round trip (the founder's own D-10 spot, reproduced through the new geometry layer)", () => {
    for (const paper of ["letter", "a4"] as const) {
      it.each(BOARD_PRESETS)(
        `$id (${paper}): when the placement comes back outboard, the drawn rect matches the historical fixed formula (right-anchored to the alignment box, HOWTO_BOX_TOP_GAP_MM below the scale square) within floating-point tolerance`,
        (preset) => {
          const options = buildOptionsFor(preset, paper);
          const { placement, boxWidthMm } = templateHowToBoxPlacement(options);
          if (placement.position !== "outboard") return; // covered by the interior assertions below

          const boxRect = templatePageZeroBoxRect(options.layout);
          // The historical fixed formula, recomputed here rather than imported, so this test
          // proves the NEW code reproduces the OLD behaviour rather than merely agreeing with
          // itself: x = alignment box's right edge minus the box's own width; y = alignment box's
          // top edge plus the 2in scale square plus its own top gap (both fixed drawing
          // constants, mirrored from build-template-pdf.ts's own SCALE_SQUARE_MM/
          // HOWTO_BOX_TOP_GAP_MM).
          const expectedX = boxRect.x + boxRect.width - boxWidthMm;
          const expectedY = boxRect.y + inchesToMm(2) + 8;

          const rects = templatePageZeroFurnitureRects(options);
          const howTo = rects.find((r) => r.name === "how-to-box")!;

          expect(Math.abs(howTo.x - expectedX)).toBeLessThan(ROUND_TRIP_TOLERANCE_MM);
          expect(Math.abs(howTo.y - expectedY)).toBeLessThan(ROUND_TRIP_TOLERANCE_MM);
        },
      );
    }
  });

  describe("outcome derived from the curve's own clearance (outboard when clear, interior otherwise)", () => {
    for (const paper of ["letter", "a4"] as const) {
      describe(paper, () => {
        it.each(ALL_HOWTO_BOX_CASES)(
          "$id: the how-to box clears the curve by NAME_BOX_CLEARANCE_MM on its curve-side edge (outboard) or on both sides (interior)",
          ({ build }) => {
            const options = build(paper);
            const { placement, boxWidthMm, boxHeightMm } = templateHowToBoxPlacement(options);
            const bottom = placement.topStation - boxHeightMm;

            const step = 1;
            let minHalfWidth = Infinity;
            let maxHalfWidth = -Infinity;
            for (let station = bottom; station <= placement.topStation; station += step) {
              const halfWidth = sampleOutline(options.geometry, mm(station));
              minHalfWidth = Math.min(minHalfWidth, halfWidth);
              maxHalfWidth = Math.max(maxHalfWidth, halfWidth);
            }
            const topHalfWidth = sampleOutline(options.geometry, mm(placement.topStation));
            minHalfWidth = Math.min(minHalfWidth, topHalfWidth);
            maxHalfWidth = Math.max(maxHalfWidth, topHalfWidth);

            if (placement.position === "outboard") {
              expect(placement.halfWidthStart - maxHalfWidth).toBeGreaterThanOrEqual(
                NAME_BOX_CLEARANCE_MM - ROUND_TRIP_TOLERANCE_MM,
              );
            } else {
              expect(placement.halfWidthStart).toBe(NAME_BOX_CLEARANCE_MM);
              const requiredHalfWidth = NAME_BOX_CLEARANCE_MM + boxWidthMm + NAME_BOX_CLEARANCE_MM;
              expect(minHalfWidth).toBeGreaterThanOrEqual(requiredHalfWidth - ROUND_TRIP_TOLERANCE_MM);
            }
          },
        );
      });
    }
  });

  it.each(ALL_HOWTO_BOX_CASES)(
    "$id (letter): when interior, the how-to box never overlaps the name block and keeps at least NAME_BOX_CLEARANCE_MM between the name block's bottom edge and its own top edge",
    ({ build }) => {
      const options = build("letter");
      const { placement } = templateHowToBoxPlacement(options);
      if (placement.position !== "interior") return; // covered by the outboard round-trip test above

      const rects = templatePageZeroFurnitureRects(options);
      const howTo = rects.find((r) => r.name === "how-to-box")!;
      const nameBlockRect = rects.find((r) => r.name === "name-block")!;
      expect(rectsOverlap(howTo, nameBlockRect)).toBe(false);

      const doc = new jsPDF({ unit: "mm" });
      const nameBlockHeight = nameBlockContent(doc, options.dims, options.system).height;
      const nameBlock = nameBlockPlacement(
        options.layout,
        options.geometry,
        NAME_BOX_WIDTH_MM,
        nameBlockHeight,
        NAME_BOX_CLEARANCE_MM,
      );
      const nameBlockBottom = nameBlock.topStation - nameBlockHeight;
      const gap = nameBlockBottom - placement.topStation;
      expect(gap).toBeGreaterThanOrEqual(NAME_BOX_CLEARANCE_MM - 1e-6);
    },
  );

  it("derived outcome matches the planning facts: shortboard, midlength and the widest shortboard stay outboard; fish, longboard, the widest longboard and the noseFullness-100 longboard go interior", () => {
    const expectedOutboard = new Set(["shortboard", "midlength", "widest-shortboard"]);
    for (const paper of ["letter", "a4"] as const) {
      for (const { id, build } of PLANNING_FACT_CASES) {
        const options = build(paper);
        const { placement } = templateHowToBoxPlacement(options);
        expect(placement.position).toBe(expectedOutboard.has(id) ? "outboard" : "interior");
      }
    }
  });
});

/**
 * `templateScaleSquarePlacement` / `scaleSquareRect` tests (quick task 260903-h7t — the rail curve
 * was running into the 2in x 2in scale-check square's own footprint on two extreme boards). Every
 * expected value below is derived — from `sampleOutline`, the layout's own numbers, or arithmetic
 * over named constants — never a millimetre figure read back out of what the new code printed
 * (CLAUDE.md Rule 1). Uses `buildOptionsFor`/`buildOptionsForOutline` for real per-preset geometry
 * — the existing pairwise overlap and containment tests above use `buildOptions(paper)`, which is
 * always the shortboard's own geometry with only the board name swapped, so they never exercise a
 * longboard's page 0. Reuses `ALL_HOWTO_BOX_CASES` so both boxes are exercised on the same boards.
 */
describe("templateScaleSquarePlacement / scaleSquareRect", () => {
  const ROUND_TRIP_TOLERANCE_MM = 1e-6;

  describe('corner round trip (the founder\'s own D-07 spot, reproduced through the new geometry layer)', () => {
    for (const paper of ["letter", "a4"] as const) {
      it.each(BOARD_PRESETS)(
        `$id (${paper}): when the placement comes back "corner", the drawn rect matches the historical fixed formula (right-anchored to the alignment box's own top-outward corner) within floating-point tolerance`,
        (preset) => {
          const options = buildOptionsFor(preset, paper);
          const { placement, squareMm } = templateScaleSquarePlacement(options);
          if (placement.position !== "corner") return; // covered by the interior assertions below

          const boxRect = templatePageZeroBoxRect(options.layout);
          // The historical fixed formula, recomputed here rather than imported, so this test
          // proves the NEW code reproduces the OLD behaviour rather than merely agreeing with
          // itself: x = alignment box's right edge minus the square's own width; y = alignment
          // box's own top edge (`inchesToMm(2)` mirrors build-template-pdf.ts's own SCALE_SQUARE_MM,
          // per CLAUDE.md Rule 2 — never a bare 50.8 literal).
          const expectedX = boxRect.x + boxRect.width - inchesToMm(2);
          const expectedY = boxRect.y;

          const rects = templatePageZeroFurnitureRects(options);
          const square = rects.find((r) => r.name === "scale-square")!;

          expect(square.width).toBeCloseTo(squareMm, 6);
          expect(Math.abs(square.x - expectedX)).toBeLessThan(ROUND_TRIP_TOLERANCE_MM);
          expect(Math.abs(square.y - expectedY)).toBeLessThan(ROUND_TRIP_TOLERANCE_MM);
        },
      );
    }
  });

  describe("outcome derived from the curve's own clearance (corner when clear, interior otherwise)", () => {
    for (const paper of ["letter", "a4"] as const) {
      describe(paper, () => {
        it.each(ALL_HOWTO_BOX_CASES)(
          "$id: when interior, the square's left edge sits exactly NAME_BOX_CLEARANCE_MM off the stringer and clears the curve by NAME_BOX_CLEARANCE_MM on both sides over its own footprint",
          ({ build }) => {
            const options = build(paper);
            const { placement, squareMm, footprintHeightMm } = templateScaleSquarePlacement(options);

            if (placement.position !== "interior") return; // covered by the corner round trip above

            // Assert the 4mm stringer offset against the placement's own halfWidthStart in the
            // board's frame rather than against page millimetres, since halfWidthToX is not
            // exported.
            expect(placement.halfWidthStart).toBe(NAME_BOX_CLEARANCE_MM);

            const bottom = placement.topStation - footprintHeightMm;
            const requiredHalfWidth = NAME_BOX_CLEARANCE_MM + squareMm + NAME_BOX_CLEARANCE_MM;
            const step = 1;
            let minHalfWidth = Infinity;
            for (let station = bottom; station <= placement.topStation; station += step) {
              minHalfWidth = Math.min(minHalfWidth, sampleOutline(options.geometry, mm(station)));
            }
            minHalfWidth = Math.min(minHalfWidth, sampleOutline(options.geometry, mm(placement.topStation)));

            expect(minHalfWidth).toBeGreaterThanOrEqual(requiredHalfWidth - ROUND_TRIP_TOLERANCE_MM);
          },
        );
      });
    }
  });

  it.each(ALL_HOWTO_BOX_CASES)(
    "$id (letter): when interior, the square never overlaps the how-to box and its top sits at least NAME_BOX_CLEARANCE_MM below the how-to box's own bottom edge",
    ({ build }) => {
      const options = build("letter");
      const { placement } = templateScaleSquarePlacement(options);
      if (placement.position !== "interior") return; // covered by the corner round trip above

      const rects = templatePageZeroFurnitureRects(options);
      const square = rects.find((r) => r.name === "scale-square")!;
      const howTo = rects.find((r) => r.name === "how-to-box")!;
      expect(rectsOverlap(square, howTo)).toBe(false);

      // In page-local mm, y grows toward the tail — the how-to box's own bottom edge is
      // howTo.y + howTo.height; the square's own top (square.y) must sit at least
      // NAME_BOX_CLEARANCE_MM further down the page than that, i.e. numerically greater.
      const howToBottom = howTo.y + howTo.height;
      expect(square.y - howToBottom).toBeGreaterThanOrEqual(NAME_BOX_CLEARANCE_MM - 1e-6);
    },
  );

  it.each(BOARD_PRESETS)(
    "$id (letter): every page-0 furniture rectangle stays free of overlaps and fully inside the alignment box, using this board's own real geometry",
    (preset) => {
      const options = buildOptionsFor(preset, "letter");
      const boxRect = templatePageZeroBoxRect(options.layout);
      const rects = templatePageZeroFurnitureRects(options);
      for (let i = 0; i < rects.length; i++) {
        expect(rectContains(boxRect, rects[i])).toBe(true);
        for (let j = i + 1; j < rects.length; j++) {
          expect(rectsOverlap(rects[i], rects[j])).toBe(false);
        }
      }
    },
  );

  it.each(WIDE_TEMPLATE_CASES)(
    "$id (letter): every page-0 furniture rectangle stays free of overlaps and fully inside the alignment box, on the wide variant this task actually changes the square's placement on",
    ({ basePreset, outline }) => {
      const options = buildOptionsForOutline(basePreset, outline, basePreset.name, "letter");
      const boxRect = templatePageZeroBoxRect(options.layout);
      const rects = templatePageZeroFurnitureRects(options);
      for (let i = 0; i < rects.length; i++) {
        expect(rectContains(boxRect, rects[i])).toBe(true);
        for (let j = i + 1; j < rects.length; j++) {
          expect(rectsOverlap(rects[i], rects[j])).toBe(false);
        }
      }
    },
  );

  it("derived outcome matches the planning facts: every case keeps the corner on Letter; on A4 the widest longboard and the noseFullness-100 longboard move interior (fast task 157: the border lines moved half the overlap outward, so Letter's corner now has room on those two)", () => {
    const expectedInterior: Record<"letter" | "a4", Set<string>> = {
      letter: new Set(),
      a4: new Set(["widest-longboard", "fullnose-longboard"]),
    };
    for (const paper of ["letter", "a4"] as const) {
      for (const { id, build } of PLANNING_FACT_CASES) {
        const options = build(paper);
        const { placement } = templateScaleSquarePlacement(options);
        expect(placement.position, `${paper} ${id}`).toBe(expectedInterior[paper].has(id) ? "interior" : "corner");
      }
    }
  });
});

// ---------------------------------------------------------------------------------------------
// Quick 261015-sei (2026-10-15): a wing's mark line and label, and its lines in the name box.
// Added below the frozen tests (D4).

/** The founder's test board (F1): the Fish with two wings — wing 1 locked to the front fins at 7 1/2",
 * wing 2 by hand at 4 1/2" — and everything the export dialog hands the two full-size prints. */
function wingedFishPrint(system: UnitsSystem = "imperial", paper: "letter" | "a4" = "letter") {
  const preset = BOARD_PRESETS.find((p) => p.id === "fish")!;
  const depth = inchesToMm(3 / 16);
  const wings: Wing[] = [
    {
      station: inchesToMm(7.5),
      depth,
      run: inchesToMm(1 / 4),
      radius: mm(0),
      lock: "front-trailing",
      finOffset: mm(0),
    },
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
  const figures = wingFigures(placed, { front: inchesToMm(7.5), rear: null }, system);
  const layout = computeTemplateLayout(geometry, paper);
  const marks = computeTemplateMarks(geometry, placed);
  const dims = {
    length: outline.length,
    widePointWidth: outline.widePointWidth,
    centerThickness: preset.rails.center.boardThickness,
    noseWidth12in: geometry.noseWidthAt12in,
    tailWidth12in: geometry.tailWidthAt12in,
    widePointOffset: outline.widePointOffset,
    volumeLitres: litres(34),
    wings: figures,
  };
  return { preset, outline, geometry, placed, figures, layout, marks, dims, paper, system };
}

describe("a wing's mark line and label (quick 261015-sei)", () => {
  it("reads a wing's label as its distance from the tail, in both systems", () => {
    for (const [system, expected] of [
      ["imperial", 'Wing 1 — 7 1/2" from tail'],
      ["metric", "Wing 1 — 19.1 cm from tail"],
    ] as const) {
      const { layout, marks, geometry } = wingedFishPrint(system);
      const placement = markPlacements(layout, marks, geometry, system).find((p) => p.mark === "wing1")!;
      expect(templateMarkLabelText(placement, system)).toBe(expected);
      expect(templateMarkDimensionText(placement, system)).toBe(expected.slice("Wing 1 — ".length));
    }
  });

  it("leaves every non-wing mark's dimension text reading the board's full width", () => {
    const { layout, marks, geometry } = wingedFishPrint();
    for (const p of markPlacements(layout, marks, geometry).filter((q) => q.mark !== "wing1" && q.mark !== "wing2")) {
      expect(templateMarkDimensionText(p, "imperial")).toBe(formatDim(mm(p.halfWidthExtent * 2), "imperial"));
    }
  });

  it("never prints the Midlength's wing on its Tail 12 inch label, on either paper", () => {
    const midlength = BOARD_PRESETS.find((p) => p.id === "midlength")!;
    const geometry = buildOutline(midlength.outline);
    for (const paper of ["letter", "a4"] as const) {
      const layout = computeTemplateLayout(geometry, paper);
      for (const delta of [0, inchesToMm(1 / 8), -inchesToMm(1 / 8)]) {
        const station = mm(MEASURE_STATION_MM + delta);
        const placements = markPlacements(layout, computeTemplateMarks(geometry, [{ station }]), geometry);
        const wing = placements.find((p) => p.mark === "wing1")!;
        const tail = placements.find((p) => p.mark === "tailTwelve" && p.pageIndex === wing.pageIndex)!;
        const doc = new jsPDF({ unit: "mm", format: paper });
        const page = layout.pages[wing.pageIndex];
        const wingRect = markLabelRect(doc, page, layout.margin, wing, "imperial");
        const tailRect = markLabelRect(doc, page, layout.margin, tail, "imperial");
        expect(rectsOverlap(wingRect, tailRect), `${paper} ${delta}`).toBe(false);
      }
    }
  });

  it("builds on Letter and A4 with a distance label for each wing in the file's own text", () => {
    for (const paper of ["letter", "a4"] as const) {
      const print = wingedFishPrint("imperial", paper);
      const doc = buildTemplatePdf({
        layout: print.layout,
        marks: print.marks,
        geometry: print.geometry,
        paper,
        boardName: print.preset.name,
        dims: print.dims,
        system: "imperial",
        brandLogo: null,
      });
      expect(doc.getNumberOfPages()).toBe(print.layout.pages.length);
      const text = String(doc.output());
      expect(text).toContain('7 1/2" from tail');
      expect(text).toContain('4 1/2" from tail');
    }
  });
});

/** Two wings at F4's worst figures, typed as display strings — a layout test only (the longest
 * strings a wing's card can read). */
const WORST_WING_FIGURES: Record<"imperial" | "metric", WingFigures[]> = {
  imperial: [
    { number: 1, locked: true, station: mm(0), depthAtPosition: '15/16" @ 33 15/16"', run: '1 15/16"', radius: '64 1/16"', offset: '-2 15/16"' },
    { number: 2, locked: true, station: mm(0), depthAtPosition: '15/16" @ 33 15/16"', run: '1 15/16"', radius: '64 1/16"', offset: '-2 15/16"' },
  ],
  metric: [
    { number: 1, locked: true, station: mm(0), depthAtPosition: "25 mm @ 137.2 cm", run: "51 mm", radius: "1626 mm", offset: "-76 mm" },
    { number: 2, locked: true, station: mm(0), depthAtPosition: "25 mm @ 137.2 cm", run: "51 mm", radius: "1626 mm", offset: "-76 mm" },
  ],
};

describe("the name box lists each wing (quick 261015-sei)", () => {
  const SYSTEMS = ["imperial", "metric"] as const;

  function nameDoc() {
    return new jsPDF({ unit: "mm" });
  }

  it("lists a wing's figures in the card's order, with Offset only for a locked wing", () => {
    const { figures } = wingedFishPrint("imperial");
    expect(templateNameBlockWingItems(figures[0])).toEqual(['Wing 1 · Fin: 3/16" @ 7 1/2"', 'Run 1/4"', 'Radius 0"', 'Offset 0"']);
    const byHand = templateNameBlockWingItems(figures[1]);
    expect(byHand).toHaveLength(3);
    expect(byHand[0]).toBe('Wing 2: 3/16" @ 4 1/2"');
    expect(byHand.join(" ")).not.toContain("Offset");
  });

  describe("wrapItemsToWidth", () => {
    const SEP = "  ·  ";

    it("breaks only between figures, keeps their order, and never runs past the limit", () => {
      const doc = nameDoc();
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      for (const system of SYSTEMS) {
        for (const wing of [...wingedFishPrint(system).figures, ...WORST_WING_FIGURES[system]]) {
          const items = templateNameBlockWingItems(wing);
          for (const limit of [60, 68, 120]) {
            const lines = wrapItemsToWidth(items, SEP, limit, doc);
            expect(lines.join(SEP).split(SEP)).toEqual(items);
            for (const line of lines) {
              // A line wider than the limit can only be a single item that is itself too wide.
              if (doc.getTextWidth(line) > limit) expect(line.split(SEP)).toHaveLength(1);
            }
          }
        }
      }
    });

    it("sets the Metric Fish's first wing on exactly two lines at the box's width", () => {
      const doc = nameDoc();
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      const [wing1] = wingedFishPrint("metric").figures;
      expect(wrapItemsToWidth(templateNameBlockWingItems(wing1), SEP, 68, doc)).toEqual([
        "Wing 1 · Fin: 5 mm @ 19.1 cm  ·  Run 6 mm",
        "Radius 0 mm  ·  Offset 0 mm",
      ]);
    });

    it("sends a single item wider than the limit through word wrapping", () => {
      const doc = nameDoc();
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      const lines = wrapItemsToWidth(["Run 1/4\"", "Wing with a very long name that cannot possibly fit"], SEP, 30, doc);
      expect(lines[0]).toBe('Run 1/4"');
      expect(lines.length).toBeGreaterThan(2);
    });
  });

  describe("nameBlockContent", () => {
    it("is exactly today's with no wings key or an empty one", () => {
      const { dims } = wingedFishPrint();
      const { wings, ...plain } = dims;
      void wings;
      for (const system of SYSTEMS) {
        const today = nameBlockContent(nameDoc(), plain, system);
        expect(nameBlockContent(nameDoc(), { ...plain, wings: [] }, system)).toEqual(today);
      }
    });

    it("follows the dims row with each wing's lines and grows the box by 4.2 mm a line", () => {
      for (const [system, added] of [["imperial", 3], ["metric", 4]] as const) {
        const { dims } = wingedFishPrint(system);
        const { wings, ...plain } = dims;
        void wings;
        const today = nameBlockContent(nameDoc(), plain, system);
        const withWings = nameBlockContent(nameDoc(), dims, system);
        expect(withWings.dimsLines.slice(0, today.dimsLines.length)).toEqual(today.dimsLines);
        expect(withWings.dimsLines.length - today.dimsLines.length).toBe(added);
        expect(withWings.height - today.height).toBeCloseTo(added * 4.2, 9);
      }
    });
  });

  describe("page 1's furniture still fits on every preset, paper and system", () => {
    for (const paper of ["letter", "a4"] as const) {
      for (const system of SYSTEMS) {
        it.each(BOARD_PRESETS)(`$id (${paper}, ${system}): nothing overlaps, everything is in the alignment box, the name box clears the curve`, (preset) => {
          for (const wings of [wingedFishPrint(system).figures, WORST_WING_FIGURES[system]]) {
            const base = buildOptionsFor(preset, paper);
            const options = { ...base, system, dims: { ...base.dims, wings } };
            const rects = templatePageZeroFurnitureRects(options);
            const boxRect = templatePageZeroBoxRect(options.layout);
            for (let i = 0; i < rects.length; i++) {
              expect(rectContains(boxRect, rects[i]), `${rects[i].name} inside box`).toBe(true);
              for (let j = i + 1; j < rects.length; j++) {
                expect(rectsOverlap(rects[i], rects[j]), `${rects[i].name} vs ${rects[j].name}`).toBe(false);
              }
            }

            const { height } = nameBlockContent(nameDoc(), options.dims, system);
            const placement = nameBlockPlacement(options.layout, options.geometry, NAME_BOX_WIDTH_MM, height, NAME_BOX_CLEARANCE_MM);
            expect(placement.pageIndex).toBe(0);
            const bottomStation = placement.topStation - height;
            const blockRightEdge = placement.halfWidthStart + NAME_BOX_WIDTH_MM;
            let minHalfWidth: number = sampleOutline(options.geometry, mm(placement.topStation));
            for (let station = bottomStation; station <= placement.topStation; station += 1) {
              minHalfWidth = Math.min(minHalfWidth, sampleOutline(options.geometry, mm(station)));
            }
            expect(minHalfWidth - blockRightEdge).toBeGreaterThanOrEqual(NAME_BOX_CLEARANCE_MM - 1e-6);
          }
        });
      }
    }
  });
});

// ---------------------------------------------------------------------------------------------
// Fast task (2026-10-15): the scale square's caption stays inside the page box. In Metric the one-
// line caption (67.7mm at 9pt) ran past the 50.8mm square's sides — past the page box's right
// border, over the Longboard's outline on Letter, over the stringer where A4 moves its square
// inside the outline. Added below the frozen tests.

describe("scale-square caption stays inside the page box (fast task, 2026-10-15)", () => {
  const squareMm = inchesToMm(2);

  for (const paper of ["letter", "a4"] as const) {
    for (const system of ["imperial", "metric"] as const) {
      it.each(ALL_HOWTO_BOX_CASES)(
        `$id (${paper}, ${system}): every caption line lies inside the page box and inside the square's own reserved footprint, below the square`,
        ({ build }) => {
          const options = { ...build(paper), system };
          const box = templatePageZeroBoxRect(options.layout);
          const square = templatePageZeroFurnitureRects(options).find((r) => r.name === "scale-square")!;
          const lines = templateScaleSquareCaptionRects(options);

          expect(lines.length).toBeGreaterThan(0);
          for (const line of lines) {
            expect(rectContains(box, line), `${line.name} inside the page box`).toBe(true);
            // The footprint is the space the square's placement already proves clear of the curve,
            // the stringer and the how-to box — inside it, the caption is too.
            expect(rectContains(square, line), `${line.name} inside the square's footprint`).toBe(true);
            expect(line.y).toBeGreaterThanOrEqual(square.y + squareMm);
          }
        },
      );
    }
  }

  it.each(["imperial", "metric"] as const)(
    "%s: every printed line, measured with jsPDF's getTextWidth at its own size, is no wider than the square, and the lines read the whole caption",
    (system) => {
      const doc = new jsPDF({ unit: "mm" });
      const caption = scaleSquareCaptionText(system);
      const lines = scaleSquareCaptionLines(caption, squareMm, doc);
      for (const line of lines) {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(line.fontSizePt);
        expect(doc.getTextWidth(line.text)).toBeLessThanOrEqual(squareMm);
        expect(line.widthMm).toBe(doc.getTextWidth(line.text));
      }
      expect(lines.map((line) => line.text).join(" — ")).toBe(caption);
    },
  );

  it("Imperial still prints on one 9pt line; Metric, too wide for the square on one line, breaks at its dash onto two", () => {
    const doc = new jsPDF({ unit: "mm" });
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    expect(doc.getTextWidth(scaleSquareCaptionText("imperial"))).toBeLessThanOrEqual(squareMm);
    expect(doc.getTextWidth(scaleSquareCaptionText("metric"))).toBeGreaterThan(squareMm);

    const imperial = scaleSquareCaptionLines(scaleSquareCaptionText("imperial"), squareMm, doc);
    expect(imperial.map((line) => [line.text, line.fontSizePt])).toEqual([[scaleSquareCaptionText("imperial"), 9]]);

    const metric = scaleSquareCaptionLines(scaleSquareCaptionText("metric"), squareMm, doc);
    expect(metric.map((line) => line.text)).toEqual(["50.8 mm x 50.8 mm", "measure before taping"]);
    expect(metric[1].baselineMm).toBeGreaterThan(metric[0].baselineMm);
  });
});

/* ---------------------------------------------------------------------------------------------------------------------
 * The Shaper Assistant mark on the Full Sized Template (quick 261209-keo, the founder, 2026-12-09): the QR code, the
 * wordmark (or a premium shaper's logo) and the credit line, inside the board's outline, whole on one page.
 * ------------------------------------------------------------------------------------------------------------------- */

/** The tallest premium block any sheet places: a 4:1 logo an inch tall (175.26 x 35.63 mm). */
const WIDE_LOGO = brandFixtureLogo("wide");

/** A stored logo that passes the server's check (a real PNG's signature and header) but will not decode. */
function unreadableLogo(): BrandLogo {
  const real = pngBytes(64, 32, () => [12, 84, 92, 255]);
  const bytes = Buffer.concat([real.subarray(0, 33), Buffer.from("not a picture, only words. ".repeat(40), "latin1")]);
  return { src: BRAND_LOGO_PREFIX + bytes.toString("base64"), width: 64, height: 32 };
}

function markOptions(board: MarkSweepBoard, paper: PaperSize, brandLogo: BrandLogo | null): BuildTemplatePdfOptions {
  return {
    layout: computeTemplateLayout(board.geometry, paper),
    marks: board.marks,
    geometry: board.geometry,
    paper,
    boardName: board.label,
    system: "imperial",
    brandLogo,
    dims: board.dims,
  };
}

/** The outline's narrowest half-width over a station span, sampled every half millimetre and at both ends. */
function minHalfWidth(board: MarkSweepBoard, top: number, bottom: number): number {
  let min = Math.min(sampleOutline(board.geometry, mm(top)), sampleOutline(board.geometry, mm(bottom)));
  for (let s = bottom; s < top; s += 0.5) min = Math.min(min, sampleOutline(board.geometry, mm(s)));
  return min;
}

/** Every rule the block keeps on one tiled sheet; returns the first broken one, or null. */
function brokenTiledRule(board: MarkSweepBoard, paper: PaperSize, brandLogo: BrandLogo | null): string | null {
  const options = markOptions(board, paper, brandLogo);
  const { placement, block, rect } = templateMarkBlock(options);
  const c = MARK_CLEARANCE_MM;
  const eps = 1e-6;
  if (!placement.insideOutline) return "fell back outside the outline";
  const top = placement.topStation;
  const bottom = top - block.heightMm;
  const left = placement.halfWidthStart;
  const right = left + block.widthMm;
  const box = templatePageBoxes(options.layout)[placement.pageIndex];
  if (top > box.stationRange[1] - c + eps || bottom < box.stationRange[0] + c - eps) return "crosses its page's box (station)";
  if (left < Math.max(0, box.halfWidthRange[0]) + c - eps || right > box.halfWidthRange[1] - c + eps) return "crosses its page's box (width)";
  if (minHalfWidth(board, top, bottom) < right + c - 0.05) return "the curve comes within 4 mm of its outboard edge";
  const bands = markKeepOutBands(markPlacements(options.layout, board.marks, board.geometry, "imperial"));
  const tail = tailClosureKeepOutBand(board.geometry);
  if (tail) bands.push(tail);
  if (bands.some((band) => band.bottom < top - eps && band.top > bottom + eps)) return "crosses a mark or the tail closure";
  if (placement.pageIndex === 0) {
    for (const f of templatePageZeroFurnitureRects(options)) {
      const grown = { ...f, x: f.x - c, y: f.y - c, width: f.width + 2 * c, height: f.height + 2 * c };
      if (rectsOverlap(grown, rect)) return `within 4 mm of the ${f.name}`;
    }
  }
  return null;
}

describe("the Shaper Assistant mark on the Full Sized Template (quick 261209-keo)", () => {
  const boards = markSweepBoards();

  it("sweeps 248 preset boards and 28 winged ones", () => {
    expect(boards).toHaveLength(276);
  });

  for (const [label, logo] of [
    ["free (the wordmark)", null],
    ["premium (the tallest block, a 4:1 logo an inch tall)", WIDE_LOGO],
  ] as const) {
    it(`${label}: inside the outline, whole on one page's box, clear of every mark and every piece of page-1 furniture, on every board, Letter and A4`, () => {
      const broken: string[] = [];
      for (const board of boards) {
        for (const paper of ["letter", "a4"] as const) {
          const rule = brokenTiledRule(board, paper, logo);
          if (rule) broken.push(`${board.label} ${paper}: ${rule}`);
        }
      }
      expect(broken).toEqual([]);
    }, 240_000);
  }

  // Measured at the Overview corner's size (the founder's second look, 2026-12-09): the smaller block fits on page 1 near the
  // nose on all three. (At half-inch letters it sat on page 3 of the fish and the shortboard.)
  it("lands where it was measured on the three named boards (page, and distance from the nose to within 1 mm)", () => {
    const cases: [MarkSweepBoard, PaperSize, BrandLogo | null, number, number, number][] = [
      [markNamedBoard("fish", 66), "letter", null, 1, 14, 92],
      [markNamedBoard("fish", 66), "letter", WIDE_LOGO, 1, 14, 92],
      [markNamedBoard("fish", 66), "a4", null, 1, 14, 142],
      [markNamedBoard("shortboard"), "letter", null, 1, 16, 188],
      [markNamedBoard("shortboard"), "letter", WIDE_LOGO, 1, 16, 172],
      [markNamedBoard("shortboard"), "a4", null, 1, 16, 188],
      [markNamedBoard("longboard", 144), "letter", null, 1, 30, 105],
      [markNamedBoard("longboard", 144), "a4", null, 1, 28, 105],
    ];
    for (const [board, paper, logo, page, pages, fromNose] of cases) {
      const options = markOptions(board, paper, logo);
      const { placement } = templateMarkBlock(options);
      expect(options.layout.pages).toHaveLength(pages);
      expect(placement.pageIndex + 1).toBe(page);
      expect(Math.abs(board.geometry.length - placement.topStation - fromNose)).toBeLessThanOrEqual(1);
    }
  });

  describe("the printed file", () => {
    const board = markNamedBoard("shortboard");
    const text = (logo: BrandLogo | null) =>
      Buffer.from(buildTemplatePdf(markOptions(board, "letter", logo)).output("arraybuffer")).toString("latin1");
    const count = (s: string, pattern: RegExp) => s.match(pattern)?.length ?? 0;
    // A picture with a see-through background is stored as the picture and its mask: count the pictures, not the masks.
    const pictures = (s: string) => count(s, /\/Subtype\s*\/Image/g) - count(s, /\/SMask\s+\d+/g);
    const line = `(${MARK_CREDIT_LINE}) Tj`;

    it("free: the credit line once, our wordmark, and no picture", () => {
      const free = text(null);
      expect(free.split(line)).toHaveLength(2);
      expect(free).not.toMatch(/\/Subtype\s*\/Image/);
    });

    it("premium: exactly one picture, the logo, drawn at the block's logo size (4:1, at the Overview corner's size), and the credit line", () => {
      const premium = text(WIDE_LOGO);
      expect(pictures(premium)).toBe(1);
      // jsPDF places a picture with its size in points: the block's logo box (50.27 x 12.57 mm) is about 142.50 x 35.62 pt.
      const { logo } = markBlockFor(WIDE_LOGO, "row");
      const pt = (v: number) => (v / inchesToMm(1)) * 72;
      expect(logo.w / logo.h).toBeCloseTo(4, 6);
      const placed = premium.match(/([\d.]+) 0 0 ([\d.]+) [\d.]+ [\d.]+ cm/);
      expect(placed).not.toBeNull();
      expect(Number(placed![1])).toBeCloseTo(pt(logo.w), 6);
      expect(Number(placed![2])).toBeCloseTo(pt(logo.h), 6);
      expect(premium.split(line)).toHaveLength(2);
    });

    it("a logo the PDF cannot read is left off; the line and the QR code still print", () => {
      const broken = text(unreadableLogo());
      expect(broken).not.toMatch(/\/Subtype\s*\/Image/);
      expect(broken.split(line)).toHaveLength(2);
    });

    it("every piece of furniture already on the sheet prints exactly where it did, with or without a logo", () => {
      for (const paper of ["letter", "a4"] as const) {
        expect(templatePageZeroFurnitureRects(markOptions(board, paper, WIDE_LOGO))).toEqual(
          templatePageZeroFurnitureRects(markOptions(board, paper, null)),
        );
      }
    });
  });
});
