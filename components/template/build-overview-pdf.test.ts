import { describe, expect, it } from "vitest";
import { buildOutline, outlinePlanArea } from "@/lib/geometry/outline";
import { formatArea, formatDim, formatLength, formatMark, formatSignedDim, stationLabel } from "@/lib/geometry/measure-display";
import { BOARD_PRESETS } from "@/lib/geometry/presets";
import { phase16Boards } from "@/lib/geometry/__fixtures__/phase16-boards";
import {
  BOTTOM_SECTIONS,
  DEFAULT_BOTTOM,
  resolveBottom,
  startingChannels,
  startingCut,
  type BoardBottom,
  type BottomBoard,
  type BottomCutName,
  type BottomSectionKey,
  type ChannelCount,
} from "@/lib/geometry/bottom";
import { bottomPrintLines } from "@/lib/geometry/bottom-print";
import { designBottomBoard, designFinPlacement, designSideProfile, LIVE_DESIGN_RULES } from "@/lib/geometry/design";
import { PAPER_MM } from "@/lib/geometry/template";
import { formatInchesFraction, inchesToMm, mm, squareMmToSquareInches, type UnitsSystem } from "@/lib/geometry/units";
import jsPDF from "jspdf";
import { wingFigures } from "@/lib/geometry/wing-figures";
import { placedWings, wingRadiusTop, type Wing } from "@/lib/geometry/wings";
import { wrapTextToWidth } from "@/components/template/build-template-pdf";
import { sampleOutline } from "@/lib/geometry/outline";
import {
  MARK_CREDIT_LINE,
  MARK_QR_MODULE_MM,
  OVERVIEW_MARK_BOX_MM,
  OVERVIEW_MARK_CLEARANCE_MM,
  OVERVIEW_MARK_MIN_QR_MODULE_MM,
} from "@/lib/geometry/template";
import { overviewSpecFloorMm } from "@/lib/geometry/print-mark";
import { markPrintScale } from "@/components/print-sheets/drawings/wordmark";
import { brandFixtureLogo } from "@/lib/brand/__fixtures__/brand-fixture-logos";
import { pngBytes } from "@/lib/brand/__fixtures__/png-bytes";
import { BRAND_LOGO_PREFIX, type BrandLogo } from "@/lib/brand-preference";
import {
  LENGTH_LABEL_FONT_SIZE_PT,
  SPEC_FONT_SIZE_PT,
  STATION_LABEL_FONT_SIZE_PT,
  STATION_SECONDARY_LABEL_FONT_SIZE_PT,
  STATION_SECONDARY_LABEL_GAP_MM,
  STATION_TEXT_GAP_MM,
  STATION_VALUE_FONT_SIZE_PT,
  overviewFrame,
  overviewMarkBlock,
} from "./build-overview-pdf";
import {
  buildOverviewPdf,
  overviewFileName,
  overviewLengthLabelText,
  overviewSpecLines,
  overviewStationLines,
  overviewStationWidthText,
  overviewWpOffsetLabelText,
  specLinePitch,
  wrapSpecLine,
} from "./build-overview-pdf";

function buildOptions(paper: "letter" | "a4" = "letter", presetIndex = 0, system: UnitsSystem = "imperial") {
  const preset = BOARD_PRESETS[presetIndex];
  const geometry = buildOutline(preset.outline);
  return { geometry, outline: preset.outline, paper, boardName: preset.name, system, brandLogo: null };
}

describe("buildOverviewPdf", () => {
  it("produces exactly one page of valid PDF bytes", () => {
    const options = buildOptions();

    const doc = buildOverviewPdf(options);

    expect(doc.getNumberOfPages()).toBe(1);

    const bytes = doc.output("arraybuffer");
    expect(bytes.byteLength).toBeGreaterThan(0);
    const header = new Uint8Array(bytes.slice(0, 4));
    expect(String.fromCharCode(...header)).toBe("%PDF");
  });

  it("builds without throwing for every preset, both paper sizes, and an empty board name", () => {
    for (const preset of BOARD_PRESETS) {
      const geometry = buildOutline(preset.outline);
      for (const paper of ["letter", "a4"] as const) {
        const doc = buildOverviewPdf({ geometry, outline: preset.outline, paper, boardName: "", system: "imperial", brandLogo: null });
        expect(doc.getNumberOfPages()).toBe(1);
      }
    }
  });

  it("builds without throwing at the widepoint-width extreme (25in, multi-column territory for the tiled template)", () => {
    const preset = BOARD_PRESETS[0];
    const outline = { ...preset.outline, widePointWidth: inchesToMm(25) };
    const geometry = buildOutline(outline);
    const doc = buildOverviewPdf({ geometry, outline, paper: "letter", boardName: preset.name, system: "imperial", brandLogo: null });
    expect(doc.getNumberOfPages()).toBe(1);
  });

  it("builds without throwing for a diamond-tail board (depth line present) and a swallow-tail board", () => {
    const diamondOutline = {
      ...BOARD_PRESETS[0].outline,
      tail: { kind: "diamond" as const, endWidth: inchesToMm(10), depth: inchesToMm(3) },
    };
    const swallowOutline = {
      ...BOARD_PRESETS[0].outline,
      tail: { kind: "swallow" as const, endWidth: inchesToMm(8), crotchDepth: inchesToMm(3) },
    };

    const diamondGeometry = buildOutline(diamondOutline);
    const diamondDoc = buildOverviewPdf({
      geometry: diamondGeometry,
      outline: diamondOutline,
      paper: "letter",
      boardName: "Diamond Test",
      system: "imperial",
      brandLogo: null,
    });
    expect(diamondDoc.getNumberOfPages()).toBe(1);

    const swallowGeometry = buildOutline(swallowOutline);
    const swallowDoc = buildOverviewPdf({
      geometry: swallowGeometry,
      outline: swallowOutline,
      paper: "a4",
      boardName: "",
      system: "imperial",
      brandLogo: null,
    });
    expect(swallowDoc.getNumberOfPages()).toBe(1);
  });
});

describe("overviewSpecLines", () => {
  it("carries every prototype spec line the design state supports", () => {
    const options = buildOptions();
    const lines = overviewSpecLines(options.outline, options.geometry, "imperial");
    const joined = lines.join(" ");

    expect(joined).toContain("Length:");
    expect(joined).toContain("Nose Angle:");
    expect(joined).toContain("Fullness:");
    expect(joined).toContain("Nose Width @12\"");
    expect(joined).toContain("Widepoint Width:");
    expect(joined).toContain("WP Offset:");
    expect(joined).toContain("Rail Length:");
    expect(joined).toContain("Tail Shape:");
    expect(joined).toContain("Tail Block:");
    expect(joined).toContain("Tail Angle:");
    expect(joined).toContain("Tail Width @12\"");
    expect(joined).toContain("Template Area:");
    expect(joined).toContain("sq in");
    expect(joined).toContain("sq ft");
  });

  it("is byte-identical to the pre-Phase-7 Imperial output for every board preset", () => {
    // The Template Area line reads the outline as drawn: since quick 261103-gcm the Fish's line counts
    // its swallow notch as air, so it is the one preset whose area is below the curve's own `area`.
    for (const preset of BOARD_PRESETS) {
      const geometry = buildOutline(preset.outline);
      const lines = overviewSpecLines(preset.outline, geometry, "imperial");
      expect(lines[0]).toBe(`Length: ${formatLength(preset.outline.length, "imperial")}`);
      expect(lines[0]).toContain("'");
      expect(lines[2]).toBe(`Nose Width @12" (calculated): ${formatDim(geometry.noseWidthAt12in, "imperial")}`);
      expect(lines[3]).toBe(`Widepoint Width: ${formatDim(preset.outline.widePointWidth, "imperial")}`);
      expect(lines[4]).toBe(`WP Offset: ${formatSignedDim(preset.outline.widePointOffset, "imperial")}`);
      expect(lines[7]).toBe(`Tail Block: ${formatDim(mm(geometry.halfTailBlockWidth * 2), "imperial")}`);
      const areaLine = lines.find((l) => l.startsWith("Template Area:"));
      const areaSqIn = squareMmToSquareInches(outlinePlanArea(geometry));
      expect(areaLine).toBe(
        `Template Area: ${formatArea(outlinePlanArea(geometry), "imperial")} (${(areaSqIn / 144).toFixed(2)} sq ft)`,
      );
    }
  });

  it("in Metric, reads sizes in centimetres, depths in whole millimetres, and one area figure in square centimetres", () => {
    const preset = BOARD_PRESETS[0];
    const geometry = buildOutline(preset.outline);
    const lines = overviewSpecLines(preset.outline, geometry, "metric");
    const joined = lines.join(" ");

    expect(lines[0]).toBe(`Length: ${formatLength(preset.outline.length, "metric")}`);
    expect(lines[0]).toContain("cm");
    expect(lines[3]).toBe(`Widepoint Width: ${formatDim(preset.outline.widePointWidth, "metric")}`);
    expect(lines[4]).toBe(`WP Offset: ${formatSignedDim(preset.outline.widePointOffset, "metric")}`);
    expect(lines[7]).toBe(`Tail Block: ${formatDim(mm(geometry.halfTailBlockWidth * 2), "metric")}`);

    const areaLine = lines.find((l) => l.startsWith("Template Area:"));
    expect(areaLine).toBe(`Template Area: ${formatArea(outlinePlanArea(geometry), "metric")}`);
    expect(areaLine).not.toContain("sq ft");
    expect(joined).not.toContain("sq in");
  });

  it("includes a Swallow Depth line, in whole millimetres on Metric, only for a swallow tail", () => {
    const swallowOutline = {
      ...BOARD_PRESETS[0].outline,
      tail: { kind: "swallow" as const, endWidth: inchesToMm(8), crotchDepth: inchesToMm(3) },
    };
    const imperialGeometry = buildOutline(swallowOutline);
    const imperialLines = overviewSpecLines(swallowOutline, imperialGeometry, "imperial");
    expect(imperialLines.some((l) => l.startsWith("Swallow Depth:"))).toBe(true);
    expect(imperialLines.some((l) => l.startsWith("Diamond Depth:"))).toBe(false);

    const metricGeometry = buildOutline(swallowOutline);
    const metricLines = overviewSpecLines(swallowOutline, metricGeometry, "metric");
    const swallowLine = metricLines.find((l) => l.startsWith("Swallow Depth:"));
    expect(swallowLine).toBe(`Swallow Depth: ${formatMark(swallowOutline.tail.crotchDepth, "metric")}`);
    expect(swallowLine).toContain("mm");
    expect(metricLines.some((l) => l.startsWith("Diamond Depth:"))).toBe(false);
  });

  it("includes a Diamond Depth line (the geometry's effective, capped depth), in whole millimetres on Metric, only for a diamond tail", () => {
    const diamondOutline = {
      ...BOARD_PRESETS[0].outline,
      tail: { kind: "diamond" as const, endWidth: inchesToMm(10), depth: inchesToMm(3) },
    };
    const geometry = buildOutline(diamondOutline);
    const imperialLines = overviewSpecLines(diamondOutline, geometry, "imperial");
    expect(imperialLines.some((l) => l.startsWith("Diamond Depth:"))).toBe(true);
    expect(imperialLines.some((l) => l.startsWith("Swallow Depth:"))).toBe(false);

    const metricLines = overviewSpecLines(diamondOutline, geometry, "metric");
    const diamondLine = metricLines.find((l) => l.startsWith("Diamond Depth:"));
    expect(diamondLine).toBe(`Diamond Depth: ${formatMark(geometry.effectiveDiamondDepth, "metric")}`);
    expect(diamondLine).toContain("mm");
    expect(metricLines.some((l) => l.startsWith("Swallow Depth:"))).toBe(false);
  });

  it("omits both depth lines for pin/round/squash tails, in both systems", () => {
    const squashOutline = {
      ...BOARD_PRESETS[0].outline,
      tail: { kind: "squash" as const, endWidth: inchesToMm(5) },
    };
    const geometry = buildOutline(squashOutline);
    for (const system of ["imperial", "metric"] as const) {
      const lines = overviewSpecLines(squashOutline, geometry, system);
      expect(lines.some((l) => l.startsWith("Swallow Depth:"))).toBe(false);
      expect(lines.some((l) => l.startsWith("Diamond Depth:"))).toBe(false);
    }
  });

  it("prints both independent rail-length values, not the prototype's single control", () => {
    const options = buildOptions();
    const lines = overviewSpecLines(options.outline, options.geometry, "imperial");
    const railLine = lines.find((l) => l.startsWith("Rail Length:"));
    expect(railLine).toContain(`Tail ${options.outline.tailRailLength}%`);
    expect(railLine).toContain(`Nose ${options.outline.noseRailLength}%`);
  });

  it("the Metric nose-width and tail-width line labels name the station in centimetres and contain no inch mark", () => {
    const options = buildOptions();
    const lines = overviewSpecLines(options.outline, options.geometry, "metric");
    const noseLine = lines.find((l) => l.startsWith("Nose Width @"));
    const tailLine = lines.find((l) => l.startsWith("Tail Width @"));
    expect(noseLine).toBe(`Nose Width @${stationLabel("metric")} (calculated): ${formatDim(options.geometry.noseWidthAt12in, "metric")}`);
    expect(tailLine).toBe(`Tail Width @${stationLabel("metric")} (calculated): ${formatDim(options.geometry.tailWidthAt12in, "metric")}`);
    expect(noseLine).toContain("cm");
    expect(noseLine).not.toContain('"');
    expect(tailLine).toContain("cm");
    expect(tailLine).not.toContain('"');
  });

  it("angle, fullness, rail-length and tail-shape lines are identical strings in both systems", () => {
    const options = buildOptions();
    const imperialLines = overviewSpecLines(options.outline, options.geometry, "imperial");
    const metricLines = overviewSpecLines(options.outline, options.geometry, "metric");
    for (const prefix of ["Nose Angle:", "Rail Length:", "Tail Shape:", "Tail Angle:"]) {
      const imperialLine = imperialLines.find((l) => l.startsWith(prefix));
      const metricLine = metricLines.find((l) => l.startsWith(prefix));
      expect(metricLine).toBe(imperialLine);
    }
  });
});

describe("overviewLengthLabelText", () => {
  it("on Imperial, formats feet-and-inches plus the plain inch total, e.g. 6'0\" - 72\" — byte-identical to before this phase", () => {
    expect(overviewLengthLabelText(inchesToMm(72), "imperial")).toBe(`6'0" - 72"`);
  });

  it("on Metric, returns the single centimetre figure with no separator and no second figure", () => {
    const length = inchesToMm(72);
    const text = overviewLengthLabelText(length, "metric");
    expect(text).toBe(formatDim(length, "metric"));
    expect(text).not.toContain(" - ");
    expect(text.match(/\d+(\.\d+)?/g)?.length).toBe(1);
  });
});

describe(
  'overviewStationLines (round 3 post-checkpoint fix, defect 3: "the center, widepoint, and offset all should be explicitly labeled")',
  () => {
    it("returns four stations — nose @12, CENTER, WIDEPOINT, tail @12 — when the widepoint is offset from centre", () => {
      const options = buildOptions(); // shortboard preset: widePointOffset -1in, non-zero
      const lines = overviewStationLines(options.geometry, "imperial");
      expect(lines.map((l) => l.label)).toEqual(['NOSE @ 12"', "CENTER", "WIDEPOINT", 'TAIL @ 12"']);
      expect(lines[1].station).toBeCloseTo(options.geometry.length / 2, 6);
      expect(lines[2].station).toBe(options.geometry.widePointStation);
    });

    it("the WIDEPOINT line carries a secondaryLabel; CENTER, NOSE, TAIL do not", () => {
      const options = buildOptions();
      const lines = overviewStationLines(options.geometry, "imperial");
      const byLabel = Object.fromEntries(lines.map((l) => [l.label, l]));
      expect(byLabel["WIDEPOINT"].secondaryLabel).toBeDefined();
      expect(byLabel["CENTER"].secondaryLabel).toBeUndefined();
      expect(byLabel['NOSE @ 12"'].secondaryLabel).toBeUndefined();
      expect(byLabel['TAIL @ 12"'].secondaryLabel).toBeUndefined();
    });

    it("merges into one WIDEPOINT / CENTER line when the offset is zero (fish outline with the offset zeroed)", () => {
      // A coincident widepoint is constructed, not read off a preset — the Fish's own offset is 2in
      // since its 2026-09-14 capture.
      const geometry = buildOutline({ ...BOARD_PRESETS[1].outline, widePointOffset: mm(0) });
      expect(geometry.widePointStation).toBe(mm(geometry.length / 2));
      const lines = overviewStationLines(geometry, "imperial");
      expect(lines.map((l) => l.label)).toEqual(['NOSE @ 12"', "WIDEPOINT / CENTER", 'TAIL @ 12"']);
      expect(lines[1].station).toBe(geometry.widePointStation);
      expect(lines[1].secondaryLabel).toBeUndefined();
    });

    it("also merges into one WIDEPOINT / CENTER line when the offset is real but rounds to 0\" at print precision (WR-01)", () => {
      // A non-zero offset below ~1/32in is easily reachable by dragging the widepoint marker a
      // tiny amount; deciding the merge from the raw float (rather than the printed magnitude)
      // used to leave WIDEPOINT and CENTER as two separate lines with a nonsensical
      // "WP OFFSET — 0\" forward" secondary label.
      const preset = BOARD_PRESETS[1]; // fish outline — the offset is set explicitly below
      const geometry = buildOutline({ ...preset.outline, widePointOffset: inchesToMm(0.015625) });
      const lines = overviewStationLines(geometry, "imperial");
      expect(lines.map((l) => l.label)).toEqual(['NOSE @ 12"', "WIDEPOINT / CENTER", 'TAIL @ 12"']);
      expect(lines[1].secondaryLabel).toBeUndefined();
    });

    it.each(BOARD_PRESETS)("$id: CENTER + TAIL@12 + NOSE@12 always present, WIDEPOINT present standalone or merged (imperial)", (preset) => {
      const geometry = buildOutline(preset.outline);
      const lines = overviewStationLines(geometry, "imperial");
      const labels = lines.map((l) => l.label);
      expect(labels).toContain('NOSE @ 12"');
      expect(labels).toContain('TAIL @ 12"');
      const hasSplit = labels.includes("CENTER") && labels.includes("WIDEPOINT");
      const hasMerged = labels.includes("WIDEPOINT / CENTER");
      expect(hasSplit || hasMerged).toBe(true);
      expect(hasSplit && hasMerged).toBe(false);
    });

    it("on Metric, the two twelve-inch dashed lines are named NOSE @ 30.5 cm and TAIL @ 30.5 cm", () => {
      const options = buildOptions();
      const lines = overviewStationLines(options.geometry, "metric");
      const byLabel = lines.map((l) => l.label);
      expect(byLabel).toContain(`NOSE @ ${stationLabel("metric")}`);
      expect(byLabel).toContain(`TAIL @ ${stationLabel("metric")}`);
      expect(byLabel.some((l) => l.includes('"'))).toBe(false);
    });

    it.each(BOARD_PRESETS)("$id: every returned line's station value is identical for imperial and metric", (preset) => {
      const geometry = buildOutline(preset.outline);
      const imperialLines = overviewStationLines(geometry, "imperial");
      const metricLines = overviewStationLines(geometry, "metric");
      expect(metricLines.map((l) => l.station)).toEqual(imperialLines.map((l) => l.station));
    });

    it("merges into one WIDEPOINT / CENTER line on Metric when the offset is zero (fish outline with the offset zeroed)", () => {
      const geometry = buildOutline({ ...BOARD_PRESETS[1].outline, widePointOffset: mm(0) });
      const lines = overviewStationLines(geometry, "metric");
      expect(lines.map((l) => l.label)).toEqual([`NOSE @ ${stationLabel("metric")}`, "WIDEPOINT / CENTER", `TAIL @ ${stationLabel("metric")}`]);
      expect(lines[1].secondaryLabel).toBeUndefined();
    });

    it("on Metric, keeps CENTER and WIDEPOINT as two separate lines for an offset large enough to print in both systems", () => {
      const options = buildOptions("letter", 0, "metric"); // shortboard preset: widePointOffset -1in
      const lines = overviewStationLines(options.geometry, "metric");
      expect(lines.map((l) => l.label)).toEqual([`NOSE @ ${stationLabel("metric")}`, "CENTER", "WIDEPOINT", `TAIL @ ${stationLabel("metric")}`]);
      expect(lines.find((l) => l.label === "WIDEPOINT")?.secondaryLabel).toBeDefined();
    });

    it("an offset that rounds away in Imperial (1/32in zero range) but not in Metric (0.5mm zero range) merges on Imperial and splits on Metric", () => {
      // Derive the boundary offset from the two systems' own printed zero forms — never a
      // hand-picked millimetre figure — since Metric prints to 0.1cm (0.5mm zero range) where
      // Imperial prints to 1/16in (~0.79mm zero range), and Metric's zero range sits strictly
      // inside Imperial's.
      let boundaryOffsetMm: number | null = null;
      for (let candidate = 0.1; candidate < 2; candidate += 0.02) {
        const impZero = formatDim(mm(candidate), "imperial") === '0"';
        const metZero = formatDim(mm(candidate), "metric") === "0.0 cm";
        if (impZero && !metZero) {
          boundaryOffsetMm = candidate;
          break;
        }
      }
      expect(boundaryOffsetMm).not.toBeNull();

      const preset = BOARD_PRESETS[1]; // fish outline — the offset is set explicitly below, so the boundary offset is the whole story
      const geometry = buildOutline({ ...preset.outline, widePointOffset: mm(boundaryOffsetMm as number) });

      const imperialLines = overviewStationLines(geometry, "imperial");
      expect(imperialLines.map((l) => l.label)).toEqual(['NOSE @ 12"', "WIDEPOINT / CENTER", 'TAIL @ 12"']);

      const metricLines = overviewStationLines(geometry, "metric");
      expect(metricLines.map((l) => l.label)).toEqual([
        `NOSE @ ${stationLabel("metric")}`,
        "CENTER",
        "WIDEPOINT",
        `TAIL @ ${stationLabel("metric")}`,
      ]);
    });

    it("every Imperial-mode return value is identical to the pre-change output", () => {
      for (const preset of BOARD_PRESETS) {
        const geometry = buildOutline(preset.outline);
        const lines = overviewStationLines(geometry, "imperial");
        for (const line of lines) {
          expect(line.label).not.toContain("cm");
          if (line.secondaryLabel) {
            expect(line.secondaryLabel).not.toContain("cm");
          }
        }
      }
    });
  },
);

describe(
  'overviewWpOffsetLabelText (round 3 post-checkpoint fix, defect 3: "WP OFFSET explicitly labeled... matching how the app\'s viewer words it")',
  () => {
    it('on Imperial, prints "WP OFFSET — 1/2" back" for a negative (tail-ward) offset — byte-identical to before this phase', () => {
      expect(overviewWpOffsetLabelText(inchesToMm(-0.5), "imperial")).toBe('WP OFFSET — 1/2" back');
    });

    it('on Imperial, prints "WP OFFSET — 1/2" forward" for a positive (nose-ward) offset', () => {
      expect(overviewWpOffsetLabelText(inchesToMm(0.5), "imperial")).toBe('WP OFFSET — 1/2" forward');
    });

    it('on Imperial, prints a bare "WP OFFSET — 0"" — no direction word — for an offset that rounds to zero at print precision (WR-01)', () => {
      // 1/64" rounds to 0" at the default sixteenths; a direction word here would read as
      // "WP OFFSET — 0\" forward", which is nonsensical on a sheet a shaper is meant to trust.
      expect(overviewWpOffsetLabelText(inchesToMm(0.015625), "imperial")).toBe('WP OFFSET — 0"');
      expect(overviewWpOffsetLabelText(inchesToMm(-0.015625), "imperial")).toBe('WP OFFSET — 0"');
    });

    it("on Metric, prints the same wording with a centimetre magnitude for a back (tail-ward) offset", () => {
      const offset = mm(-51);
      const text = overviewWpOffsetLabelText(offset, "metric");
      expect(text).toBe(`WP OFFSET — ${formatDim(mm(51), "metric")} back`);
      expect(text).toContain("cm");
    });

    it("on Metric, prints the same wording with a centimetre magnitude for a forward (nose-ward) offset", () => {
      const offset = mm(51);
      const text = overviewWpOffsetLabelText(offset, "metric");
      expect(text).toBe(`WP OFFSET — ${formatDim(mm(51), "metric")} forward`);
      expect(text).toContain("cm");
    });

    it("on Metric, prints a bare offset with no direction word for an offset that rounds away at centimetre precision", () => {
      // Below 0.5mm rounds to 0.0cm — genuinely a different threshold from Imperial's 1/32in.
      const roundsAway = mm(0.2);
      expect(formatDim(roundsAway, "metric")).toBe("0.0 cm");
      expect(overviewWpOffsetLabelText(roundsAway, "metric")).toBe(`WP OFFSET — ${formatDim(roundsAway, "metric")}`);
      expect(overviewWpOffsetLabelText(mm(-0.2), "metric")).toBe(`WP OFFSET — ${formatDim(roundsAway, "metric")}`);
    });
  },
);

describe("the Overview Sheet's station width figures on the drawing (07-03)", () => {
  it("on Metric, reads the board's own full width there in centimetres, via the same formatDim the spec block uses", () => {
    const options = buildOptions();
    const halfWidth = options.geometry.halfWidePointWidth;
    const text = overviewStationWidthText(halfWidth, "metric");
    expect(text).toBe(formatDim(mm(halfWidth * 2), "metric"));
    expect(text).toContain("cm");
    expect(text).not.toContain("mm");
  });

  it("on Imperial, is byte-identical to the pre-Phase-7 inch fraction", () => {
    const options = buildOptions();
    const halfWidth = options.geometry.halfWidePointWidth;
    const text = overviewStationWidthText(halfWidth, "imperial");
    expect(text).toBe(formatInchesFraction(mm(halfWidth * 2)));
  });
});

describe("overviewFileName", () => {
  it("slugifies a board name", () => {
    expect(overviewFileName("My Fish 5'8\"")).toBe("my-fish-5-8-overview.pdf");
  });

  it("falls back to a fixed name for an empty board name", () => {
    expect(overviewFileName("")).toBe("board-overview.pdf");
  });

  it("falls back for a name that slugifies to nothing", () => {
    expect(overviewFileName("***")).toBe("board-overview.pdf");
  });
});

// ---------------------------------------------------------------------------------------------
// Quick 261015-sei (2026-10-15): the Overview Sheet lists each wing. Added below the frozen tests.

/** The founder's test board (F1): the Fish with two wings — wing 1 locked to the front fins at 7 1/2",
 * wing 2 placed by hand at 4 1/2". Fin edges `{ front: 7 1/2", rear: null }`. */
function wingedFish(system: UnitsSystem) {
  const preset = BOARD_PRESETS.find((p) => p.id === "fish");
  if (!preset) throw new Error("no Fish preset");
  const depth = inchesToMm(3 / 16);
  const wing1: Wing = {
    station: inchesToMm(7.5),
    depth,
    run: inchesToMm(1 / 4),
    radius: mm(0),
    lock: "front-trailing",
    finOffset: mm(0),
  };
  const wing2: Wing = {
    station: inchesToMm(4.5),
    depth,
    run: inchesToMm(1 / 2),
    radius: wingRadiusTop({ depth, run: inchesToMm(1 / 2) }, "imperial"),
    lock: null,
    finOffset: mm(0),
  };
  const outline = { ...preset.outline, wings: [wing1, wing2] };
  const geometry = buildOutline(outline);
  const figures = wingFigures(placedWings(outline.wings, geometry), { front: inchesToMm(7.5), rear: null }, system);
  return { preset, outline, geometry, figures };
}

const NB = "  ";

describe("the Overview Sheet lists each wing (quick 261015-sei)", () => {
  it("prints today's list when no wings are handed over, for every preset", () => {
    for (const preset of BOARD_PRESETS) {
      const geometry = buildOutline(preset.outline);
      for (const system of ["imperial", "metric"] as const) {
        const today = overviewSpecLines(preset.outline, geometry, system);
        expect(overviewSpecLines(preset.outline, geometry, system, [])).toEqual(today);
        expect(today.some((l) => l.startsWith("Wing "))).toBe(false);
      }
    }
  });

  it("puts the wing lines between Swallow Depth and Tail Angle, the card's rows one per line", () => {
    const { outline, geometry, figures } = wingedFish("imperial");
    const lines = overviewSpecLines(outline, geometry, "imperial", figures);
    const from = lines.findIndex((l) => l.startsWith("Swallow Depth:"));
    const to = lines.findIndex((l) => l.startsWith("Tail Angle:"));
    expect(from).toBeGreaterThan(-1);
    expect(lines.slice(from + 1, to)).toEqual([
      'Wing 1 · Fin: 3/16" @ 7 1/2"',
      `${NB}Run: 1/4"`,
      `${NB}Radius: 0"`,
      `${NB}Offset: 0"`,
      'Wing 2: 3/16" @ 4 1/2"',
      `${NB}Run: 1/2"`,
      `${NB}Radius: ${figures[1].radius}`,
    ]);
  });

  it("reads the position in centimetres and the rest in whole millimetres on Metric", () => {
    const { outline, geometry, figures } = wingedFish("metric");
    const lines = overviewSpecLines(outline, geometry, "metric", figures);
    expect(lines).toContain("Wing 1 · Fin: 5 mm @ 19.1 cm");
    expect(lines).toContain(`${NB}Run: 6 mm`);
    expect(lines).toContain("Wing 2: 5 mm @ 11.4 cm");
  });

  it("follows a diamond tail's Diamond Depth line", () => {
    const { outline, figures } = wingedFish("imperial");
    const diamond = { ...outline, tail: { kind: "diamond" as const, endWidth: inchesToMm(10), depth: inchesToMm(3) } };
    const lines = overviewSpecLines(diamond, buildOutline(diamond), "imperial", figures);
    const from = lines.findIndex((l) => l.startsWith("Diamond Depth:"));
    expect(from).toBeGreaterThan(-1);
    expect(lines[from + 1]).toBe('Wing 1 · Fin: 3/16" @ 7 1/2"');
    expect(lines.findIndex((l) => l.startsWith("Tail Angle:"))).toBe(from + 8);
  });

  it("keeps every wing line whole in the 60 mm courier column, indent intact", () => {
    for (const system of ["imperial", "metric"] as const) {
      const { outline, geometry, figures } = wingedFish(system);
      const doc = new jsPDF({ unit: "mm", format: "letter" });
      doc.setFont("courier", "normal");
      doc.setFontSize(9);
      const wingLines = overviewSpecLines(outline, geometry, system, figures).filter(
        (l) => l.startsWith("Wing ") || l.startsWith(NB),
      );
      expect(wingLines.length).toBe(7);
      for (const line of wingLines) expect(wrapTextToWidth(line, 60, doc)).toEqual([line]);
    }
  });

  it("builds one page whose own text carries the wing lines", () => {
    const { preset, outline, geometry, figures } = wingedFish("imperial");
    const doc = buildOverviewPdf({ geometry, outline, paper: "letter", boardName: preset.name, system: "imperial", wings: figures, brandLogo: null });
    expect(doc.getNumberOfPages()).toBe(1);
    const text = String(doc.output());
    expect(text).toContain('Wing 2: 3/16" @ 4 1/2"');
    expect(text).toContain('Run: 1/4"');
  });
});

// ---------------------------------------------------------------------------------------------
// Phase 17, plan 15 (D-26): the Overview Sheet lists the bottom's cuts. Added below the frozen tests.

/** The four presets as their cards open them, each with the board the bottom's maths reads. */
function bottomBoards() {
  const all = phase16Boards();
  return BOARD_PRESETS.map((preset) => {
    const label = `${preset.id}|asis|${preset.rails.tailHardEdge ? "hard" : "soft"}`;
    const fields = all.find((b) => b.label === label)!.fields;
    const geometry = buildOutline(fields.outline);
    const board = designBottomBoard(fields.outline, geometry, designSideProfile(fields, LIVE_DESIGN_RULES), designFinPlacement(fields));
    return { preset, outline: fields.outline, geometry, board };
  });
}

/** A bottom with the named sections on their starting numbers and channels picked as the store picks them. */
function cutBottom(board: BottomBoard, names: Partial<Record<BottomSectionKey, BottomCutName>>, count: ChannelCount | 0): BoardBottom {
  const bottom = structuredClone(DEFAULT_BOTTOM);
  for (const section of BOTTOM_SECTIONS) {
    const name = names[section];
    if (name) bottom[section] = startingCut(section, name, board);
  }
  if (count > 0) bottom.channels = startingChannels(count as ChannelCount, board, bottom.channels);
  return bottom;
}

/** The fullest bottom a board can carry: a cut in every section and eight channels. */
const EVERY_CUT = { nose: "Teardrop Nose Concave", center: "Early Double Concave", tail: "Spiral Vee" } as const;

function courierDoc() {
  const doc = new jsPDF({ unit: "mm", format: "letter" });
  doc.setFont("courier", "normal");
  doc.setFontSize(9);
  return doc;
}

/** A built sheet's own bytes with the two things jsPDF stamps differently on every build taken out. */
function pdfBody(doc: jsPDF): string {
  return String(doc.output())
    .replace(/\/CreationDate \([^)]*\)/g, "")
    .replace(/\/ID \[[^\]]*\]/g, "");
}

describe("the Overview Sheet lists the bottom's cuts (Phase 17, D-26)", () => {
  it("prints today's list for a flat bottom, for every preset in both systems", () => {
    for (const { outline, geometry, board } of bottomBoards()) {
      for (const system of ["imperial", "metric"] as const) {
        const flat = bottomPrintLines(resolveBottom(DEFAULT_BOTTOM, board), board, system);
        expect(flat).toEqual([]);
        const today = overviewSpecLines(outline, geometry, system);
        expect(overviewSpecLines(outline, geometry, system, [], flat)).toEqual(today);
        expect(today.some((l) => l.startsWith("Bottom"))).toBe(false);
        expect(today[today.length - 1].startsWith("Template Area:")).toBe(true);
      }
    }
  });

  it("closes the list with a Bottom: head and one indented line per cut, after Template Area", () => {
    for (const { outline, geometry, board } of bottomBoards()) {
      for (const system of ["imperial", "metric"] as const) {
        const bottomLines = bottomPrintLines(resolveBottom(cutBottom(board, { center: "Deep Single Concave" }, 6), board), board, system);
        expect(bottomLines.length).toBe(2);
        const today = overviewSpecLines(outline, geometry, system);
        const lines = overviewSpecLines(outline, geometry, system, [], bottomLines);
        expect(lines.slice(0, today.length)).toEqual(today);
        expect(lines.slice(today.length)).toEqual(["Bottom:", ...bottomLines.map((l) => `${NB}${l}`)]);
      }
    }
  });

  it("leaves a winged board's wing lines where they were and adds the bottom after them", () => {
    const { outline, geometry, figures } = wingedFish("imperial");
    const bottomLines = ["Center: a cut.", "Channels: some."];
    const withWings = overviewSpecLines(outline, geometry, "imperial", figures);
    const lines = overviewSpecLines(outline, geometry, "imperial", figures, bottomLines);
    expect(lines.slice(0, withWings.length)).toEqual(withWings);
    expect(lines.slice(withWings.length)).toEqual(["Bottom:", `${NB}Center: a cut.`, `${NB}Channels: some.`]);
  });

  it("wraps every line the sheet printed before exactly as it always has", () => {
    const doc = courierDoc();
    for (const { outline, geometry } of bottomBoards()) {
      for (const system of ["imperial", "metric"] as const) {
        for (const line of overviewSpecLines(outline, geometry, system)) expect(wrapSpecLine(line, doc)).toEqual(wrapTextToWidth(line, 60, doc));
      }
    }
    for (const system of ["imperial", "metric"] as const) {
      const { outline, geometry, figures } = wingedFish(system);
      for (const line of overviewSpecLines(outline, geometry, system, figures)) expect(wrapSpecLine(line, doc)).toEqual(wrapTextToWidth(line, 60, doc));
    }
  });

  it("wraps a bottom line inside its indent, inside the column, with every word kept and no figure broken in two", () => {
    const doc = courierDoc();
    let wrappedLines = 0;
    for (const { board } of bottomBoards()) {
      for (const system of ["imperial", "metric"] as const) {
        for (const names of [EVERY_CUT, { nose: "Rolled Belly Entry", center: "Tri-Plane Hull Center", tail: "Double Concave Exit" }] as const) {
          for (const line of bottomPrintLines(resolveBottom(cutBottom(board, names, 8), board), board, system)) {
            const rows = wrapSpecLine(`${NB}${line}`, doc);
            if (rows.length > 1) wrappedLines += 1;
            for (const row of rows) {
              expect(row.startsWith(NB)).toBe(true);
              expect(doc.getTextWidth(row)).toBeLessThanOrEqual(60);
            }
            // The words are the line's own, in order: nothing added, dropped or changed by the wrapping.
            expect(rows.map((row) => row.slice(NB.length)).join(" ")).toBe(line);
            // No row ends on a whole number whose fraction or unit opens the next row.
            for (let i = 0; i + 1 < rows.length; i++) {
              const broken = /\d$/.test(rows[i]) && /^(\d+\/\d+"|mm\b|cm\b)/.test(rows[i + 1].slice(NB.length));
              expect(broken).toBe(false);
            }
          }
        }
      }
    }
    expect(wrappedLines).toBeGreaterThan(0);
  });

  it("draws the list at its usual 5 mm pitch whenever it fits, which every list without a bottom does", () => {
    const doc = courierDoc();
    const contentTop = 32; // the sheet's own top: margin, title and board name
    const lists: string[][] = [];
    for (const { outline, geometry } of bottomBoards()) {
      for (const system of ["imperial", "metric"] as const) lists.push(overviewSpecLines(outline, geometry, system));
    }
    for (const system of ["imperial", "metric"] as const) {
      const { outline, geometry, figures } = wingedFish(system);
      lists.push(overviewSpecLines(outline, geometry, system, figures));
    }
    for (const list of lists) {
      const rows = list.flatMap((line) => wrapSpecLine(line, doc)).length;
      for (const paper of ["letter", "a4"] as const) expect(specLinePitch(rows, contentTop, PAPER_MM[paper].height, 10)).toBe(5);
    }
  });

  it("keeps the fullest list — two wings, a cut in every section, eight channels — above the page's bottom margin", () => {
    const doc = courierDoc();
    const contentTop = 32;
    for (const system of ["imperial", "metric"] as const) {
      const { outline, geometry, figures } = wingedFish(system);
      const fish = bottomBoards().find((b) => b.preset.id === "fish")!;
      const bottomLines = bottomPrintLines(resolveBottom(cutBottom(fish.board, EVERY_CUT, 8), fish.board), fish.board, system);
      expect(bottomLines.length).toBe(4);
      const rows = overviewSpecLines(outline, geometry, system, figures, bottomLines).flatMap((line) => wrapSpecLine(line, doc)).length;
      for (const paper of ["letter", "a4"] as const) {
        const pitch = specLinePitch(rows, contentTop, PAPER_MM[paper].height, 10);
        expect(contentTop + rows * pitch).toBeLessThanOrEqual(PAPER_MM[paper].height - 10 + 1e-9);
        // Never tighter than the type is tall: 9 pt is 3.2 mm, and the tightest list still gets well over 4.
        expect(pitch).toBeGreaterThan(4);
        expect(pitch).toBeLessThanOrEqual(5);
      }
    }
  });

  it("builds one page whose own text carries the Bottom: head and each cut's line", () => {
    for (const paper of ["letter", "a4"] as const) {
      const { preset, outline, geometry, board } = bottomBoards()[0];
      const bottomLines = bottomPrintLines(resolveBottom(cutBottom(board, { center: "Deep Single Concave" }, 6), board), board, "imperial");
      const doc = buildOverviewPdf({ geometry, outline, paper, boardName: preset.name, system: "imperial", bottomLines, brandLogo: null });
      expect(doc.getNumberOfPages()).toBe(1);
      const text = String(doc.output());
      expect(text).toContain("Bottom:");
      const drawn = courierDoc();
      for (const line of bottomLines) {
        for (const row of wrapSpecLine(`${NB}${line}`, drawn)) {
          const words = row.slice(NB.length);
          if (!/[()\\]/.test(words)) expect(text).toContain(words);
        }
      }
    }
  });

  it("builds the very same sheet for a flat bottom as for no bottom handed over at all", () => {
    for (const paper of ["letter", "a4"] as const) {
      for (const { preset, outline, geometry } of bottomBoards()) {
        for (const system of ["imperial", "metric"] as const) {
          const options = { geometry, outline, paper, boardName: preset.name, system, brandLogo: null };
          expect(pdfBody(buildOverviewPdf({ ...options, bottomLines: [] }))).toBe(pdfBody(buildOverviewPdf(options)));
        }
      }
    }
  });
});

/* ---------------------------------------------------------------------------------------------------------------------
 * The Shaper Assistant mark on the Overview Sheet (quick 261209-keo, the founder, 2026-12-09): this sheet is never cut out,
 * so the mark sits in the page's bottom-left corner, outside the drawing, as one column — logo, line, QR.
 * ------------------------------------------------------------------------------------------------------------------- */

describe("the Shaper Assistant mark in the Overview Sheet's bottom-left corner (quick 261209-keo)", () => {
  const WIDE_LOGO = brandFixtureLogo("wide");
  const ptMm = (pt: number) => inchesToMm(pt / 72);
  type Box = { x: number; y: number; w: number; h: number };
  const hits = (a: Box, b: Box) => a.x < b.x + b.w - 1e-9 && b.x < a.x + a.w - 1e-9 && a.y < b.y + b.h - 1e-9 && b.y < a.y + a.h - 1e-9;

  it("the corner box sits on the left and bottom margins of Letter and A4; the free column prints at 0.534 of the design size and an inch-tall logo's at 0.495", () => {
    for (const paper of ["letter", "a4"] as const) {
      const geometry = buildOutline(BOARD_PRESETS[0].outline);
      const base = { geometry, outline: BOARD_PRESETS[0].outline, paper, boardName: "", system: "imperial" as const };
      for (const [logo, size] of [[null, 0.534], [WIDE_LOGO, 0.495]] as const) {
        const mark = overviewMarkBlock({ ...base, brandLogo: logo });
        // The block comes already at its print size (`markBlockFor`), so the corner draws it at 1: its QR squares are the
        // print scale times the 1 mm design square.
        expect(mark.scale).toBeCloseTo(1, 9);
        expect(mark.block.qr.moduleMm * mark.scale).toBeCloseTo(size * MARK_QR_MODULE_MM, 3);
        expect(markPrintScale(logo)).toBeCloseTo(size, 3);
        expect(mark.box.x).toBe(10);
        expect(mark.box.y + mark.box.h).toBeCloseTo(PAPER_MM[paper].height - 10, 9);
        expect(mark.box.w).toBe(OVERVIEW_MARK_BOX_MM.width);
        expect(mark.box.h).toBe(OVERVIEW_MARK_BOX_MM.height);
        // Anchored to the box's bottom-left and wholly inside it (the QR's quiet zone aside, which lies in the margin).
        expect(mark.rect.x).toBe(mark.box.x);
        expect(mark.rect.y + mark.rect.h).toBeCloseTo(mark.box.y + mark.box.h, 9);
        expect(mark.rect.w).toBeLessThanOrEqual(mark.box.w + 1e-9);
        expect(mark.rect.h).toBeLessThanOrEqual(mark.box.h + 1e-9);
        expect(mark.block.qr.moduleMm * mark.scale).toBeGreaterThanOrEqual(OVERVIEW_MARK_MIN_QR_MODULE_MM);
      }
    }
  });

  // The measurements' 18,656 cases: each preset at every 2" from 4'0" to 12'0", every 1" from 16" to 25" wide and 27", 29" and
  // 31" from 7'0", on Letter and A4, with and without a name, in Imperial and Metric. Each text is measured with jsPDF at the
  // builder's own fonts: a station label as its width by 0.8 em centred on its line (drawn baseline-middle), a spec row and the
  // length label from 0.75 em above to 0.25 em below the baseline.
  it("the corner box stays 2 mm clear of the outline, every station line and its words, every spec row and the length label, on every board the editor can make", () => {
    const doc = new jsPDF({ unit: "mm", format: "letter", orientation: "portrait" });
    const misses: string[] = [];
    let cases = 0;
    for (const preset of BOARD_PRESETS) {
      for (let lengthIn = 48; lengthIn <= 144; lengthIn += 2) {
        const widths = [16, 17, 18, 19, 20, 21, 22, 23, 24, 25, ...(lengthIn >= 84 ? [27, 29, 31] : [])];
        for (const widthIn of widths) {
          const outline = { ...preset.outline, length: inchesToMm(lengthIn), widePointWidth: inchesToMm(widthIn) };
          const geometry = buildOutline(outline);
          for (const paper of ["letter", "a4"] as const) {
            for (const boardName of ["", preset.name]) {
              for (const system of ["imperial", "metric"] as const) {
                cases += 1;
                const options = { geometry, outline, paper, boardName, system, brandLogo: null };
                const frame = overviewFrame(options, doc);
                const { box } = overviewMarkBlock(options);
                const g = OVERVIEW_MARK_CLEARANCE_MM;
                const keepOut: Box = { x: box.x - g, y: box.y - g, w: box.w + 2 * g, h: box.h + 2 * g };
                const things: [string, Box][] = [];
                // The outline, every 1 mm of station over the box's height.
                for (let s = 0; s <= geometry.length; s += 1) {
                  const y = frame.stationToY(s);
                  if (y < keepOut.y || y > keepOut.y + keepOut.h) continue;
                  const half = sampleOutline(geometry, mm(s)) * frame.scale;
                  things.push(["the outline", { x: frame.centerX - half, y, w: 2 * half, h: 0.001 }]);
                }
                // The station lines and their words.
                for (const line of overviewStationLines(geometry, system)) {
                  const halfWidth = sampleOutline(geometry, line.station);
                  const y = frame.stationToY(line.station);
                  const xLeft = frame.halfWidthToX(halfWidth, -1);
                  const xRight = frame.halfWidthToX(halfWidth, 1);
                  things.push([`the ${line.label} line`, { x: xLeft, y: y - 0.1, w: xRight - xLeft, h: 0.2 }]);
                  doc.setFont("helvetica", "bold");
                  doc.setFontSize(STATION_VALUE_FONT_SIZE_PT);
                  const value = overviewStationWidthText(halfWidth, system);
                  const valueW = doc.getTextWidth(value);
                  const valueEm = ptMm(STATION_VALUE_FONT_SIZE_PT);
                  things.push([`the ${line.label} width`, { x: xLeft - STATION_TEXT_GAP_MM - valueW, y: y - 0.4 * valueEm, w: valueW, h: 0.8 * valueEm }]);
                  doc.setFontSize(STATION_LABEL_FONT_SIZE_PT);
                  const labelEm = ptMm(STATION_LABEL_FONT_SIZE_PT);
                  things.push([`the ${line.label} name`, { x: xRight + STATION_TEXT_GAP_MM, y: y - 0.4 * labelEm, w: doc.getTextWidth(line.label), h: 0.8 * labelEm }]);
                  if (line.secondaryLabel) {
                    doc.setFont("helvetica", "normal");
                    doc.setFontSize(STATION_SECONDARY_LABEL_FONT_SIZE_PT);
                    const em = ptMm(STATION_SECONDARY_LABEL_FONT_SIZE_PT);
                    const y2 = y + STATION_SECONDARY_LABEL_GAP_MM;
                    things.push(["the WP OFFSET line", { x: xRight + STATION_TEXT_GAP_MM, y: y2 - 0.4 * em, w: doc.getTextWidth(line.secondaryLabel), h: 0.8 * em }]);
                  }
                }
                // The spec rows.
                doc.setFont("courier", "normal");
                doc.setFontSize(SPEC_FONT_SIZE_PT);
                const specEm = ptMm(SPEC_FONT_SIZE_PT);
                frame.specRows.forEach((row, i) => {
                  const baseline = frame.contentTop + (i + 1) * frame.specPitch;
                  things.push([`spec row ${i + 1}`, { x: frame.margin, y: baseline - 0.75 * specEm, w: doc.getTextWidth(row), h: specEm }]);
                });
                // The length label.
                doc.setFont("helvetica", "bold");
                doc.setFontSize(LENGTH_LABEL_FONT_SIZE_PT);
                const lengthText = overviewLengthLabelText(geometry.length, system);
                const lengthW = doc.getTextWidth(lengthText);
                const lengthEm = ptMm(LENGTH_LABEL_FONT_SIZE_PT);
                const lengthBaseline = frame.outlineTop - 3;
                things.push(["the length label", { x: frame.centerX - lengthW / 2, y: lengthBaseline - 0.75 * lengthEm, w: lengthW, h: lengthEm }]);
                for (const [name, rect] of things) {
                  if (hits(rect, keepOut)) {
                    misses.push(`${preset.id} ${lengthIn}" x ${widthIn}" ${paper} ${boardName ? "named" : "unnamed"} ${system}: ${name}`);
                    break;
                  }
                }
              }
            }
          }
        }
      }
    }
    expect(cases).toBe(18_656);
    expect(misses.slice(0, 20)).toEqual([]);
  }, 600_000);

  describe("the spec list stops above the corner", () => {
    const doc = new jsPDF({ unit: "mm", format: "letter", orientation: "portrait" });

    it("every preset's list and the winged Fish's keep their 5 mm pitch on Letter and A4 — the same rows in the same places", () => {
      for (const paper of ["letter", "a4"] as const) {
        for (const system of ["imperial", "metric"] as const) {
          for (const { preset, outline, geometry } of bottomBoards()) {
            for (const boardName of ["", preset.name]) {
              expect(overviewFrame({ geometry, outline, paper, boardName, system, brandLogo: null }, doc).specPitch).toBe(5);
            }
          }
          const { preset, outline, geometry, figures } = wingedFish(system);
          expect(overviewFrame({ geometry, outline, paper, boardName: preset.name, system, wings: figures, brandLogo: null }, doc).specPitch).toBe(5);
        }
      }
    });

    it("the fullest list ends with its last row's descent 2 mm above the corner box, at a pitch over 4 mm", () => {
      const fish = bottomBoards().find((b) => b.preset.id === "fish")!;
      for (const paper of ["letter", "a4"] as const) {
        for (const system of ["imperial", "metric"] as const) {
          const { preset, outline, geometry, figures } = wingedFish(system);
          const bottomLines = bottomPrintLines(resolveBottom(cutBottom(fish.board, EVERY_CUT, 8), fish.board), fish.board, system);
          for (const boardName of ["", preset.name]) {
            const options = { geometry, outline, paper, boardName, system, wings: figures, bottomLines, brandLogo: null };
            const frame = overviewFrame(options, doc);
            const { box } = overviewMarkBlock(options);
            const lastDescent = frame.contentTop + frame.specRows.length * frame.specPitch + ptMm(SPEC_FONT_SIZE_PT) / 4;
            expect(lastDescent).toBeLessThanOrEqual(box.y - OVERVIEW_MARK_CLEARANCE_MM + 1e-9);
            expect(frame.specPitch).toBeGreaterThan(4);
            expect(frame.specPitch).toBeLessThanOrEqual(5);
          }
        }
      }
    });

    it("on Letter with a name, a 40-row list keeps 5 mm and a 41-row list is drawn tighter", () => {
      const floor = overviewSpecFloorMm(PAPER_MM.letter.height, 10, SPEC_FONT_SIZE_PT);
      const contentTop = 32; // the margin, the title and the board name
      expect(specLinePitch(40, contentTop, floor, 0)).toBe(5);
      expect(specLinePitch(41, contentTop, floor, 0)).toBeLessThan(5);
    });
  });

  describe("the printed file", () => {
    const preset = BOARD_PRESETS[0];
    const geometry = buildOutline(preset.outline);
    const text = (logo: BrandLogo | null) =>
      Buffer.from(
        buildOverviewPdf({ geometry, outline: preset.outline, paper: "letter", boardName: preset.name, system: "imperial", brandLogo: logo }).output("arraybuffer"),
      ).toString("latin1");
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
