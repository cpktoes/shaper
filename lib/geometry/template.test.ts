import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { BOARD_LENGTH_RANGE_IN, WIDEPOINT_WIDTH_RANGE_IN } from "./board";
import { PINNED_PRESET_OUTLINES, pinnedOutline } from "./__fixtures__/pinned-preset-outlines";
import { MEASURE_STATION_MM, buildOutline, type OutlineGeometry, sampleOutline } from "./outline";
import { BOARD_PRESETS } from "./presets";
import {
  MARK_LABEL_COLLISION_THRESHOLD_MM,
  NAME_BOX_CLEARANCE_MM,
  NAME_BOX_HEIGHT_MM,
  NAME_BOX_WIDTH_MM,
  PAPER_MM,
  SCALE_SQUARE_CORNER_CLEARANCE_MM,
  STRIP_FURNITURE_NUMERAL_GAP_MM,
  STRIP_FURNITURE_ROW_GAP_MM,
  STRIP_LABEL_INTERIOR_GAP_MM,
  STRIP_LABEL_MIN_SEPARATION_MM,
  STRIP_NUMERAL_STRINGER_GAP_MM,
  STRIP_RAIL_INSET_MM,
  TEMPLATE_MARGIN_MM,
  TEMPLATE_OVERLAP_MM,
  computeStripLayout,
  computeTailClosure,
  computeTemplateLayout,
  computeTemplateMarks,
  howToBoxPlacement,
  markLabels,
  markLineSegments,
  markPlacements,
  nameBlockPlacement,
  scaleSquarePlacement,
  stripFurniture,
  stripLabelRows,
  stripMarkSegments,
  stripRegistrationLines,
  tailClosureSegments,
  type HowToBoxPlacement,
  type NameBlockPlacement,
  type PaperSize,
  type ScaleSquarePlacement,
  type StripFurniturePlacement,
  type TemplateLayout,
  type TemplateMarks,
  templatePageBoxes,
} from "./template";
import { formatMark, stationLabel } from "./measure-display";
import { formatDim } from "./measure-display";
import { PAPER_SAVER_SUITS_WIDTH_IN, isWingMark, markLabel, paperSaverCaption, wingMarkDistanceText } from "./template";
import { degrees, formatInchesFraction, inchesToMm, mm } from "./units";
// Phase 20 (plan 20-03): the One Long Sheet's layout and words. Imported on their own lines so no
// line above changes.
import {
  LONG_SHEET_LOCKED_CAPTION,
  LONG_SHEET_MARGIN_MM,
  LONG_SHEET_PREVIEW_NAME,
  LONG_SHEET_ROLL_WIDTH_MM,
  LONG_SHEET_WIDTH_MM,
  computeLongSheetLayout,
  longSheetSquareBlockPlacement,
  longSheetCaption,
  longSheetPreviewCaption,
  longSheetShopLines,
  longSheetSquareCaption,
} from "./template";
import { phase16WingBoards } from "./__fixtures__/phase16-boards";
import { placedWings } from "./wings";

const PAPERS: PaperSize[] = ["letter", "a4"];
const TOLERANCE_MM = 1e-6;

/** Every consecutive pair overlaps by exactly `TEMPLATE_OVERLAP_MM` — computed as a plain range
 * intersection so the assertion doesn't depend on which page's `stationRange`/`halfWidthRange`
 * happens to hold the larger value. */
function overlapLength(aRange: [number, number], bRange: [number, number]): number {
  return Math.min(aRange[1], bRange[1]) - Math.max(aRange[0], bRange[0]);
}

/**
 * Characterisation pin (quick task 260902-cj5) — written BEFORE any strip-layout code exists in
 * `lib/geometry/template.ts`, and never edited afterwards for the rest of that task. It exists so
 * the new Paper Saver strip work can never silently perturb the Overview Sheet's and the Full
 * Template's own tile-grid math: if the digest below ever changes, the strip work broke something
 * in the existing tiled layout and THAT is what must be fixed — never this test.
 *
 * One digest per (board preset x paper), over the combined JSON of every existing exported
 * function this file's own artifacts read from: `computeTemplateLayout`, `computeTemplateMarks`,
 * `markPlacements`, `markLineSegments`, `templatePageBoxes`, `computeTailClosure`,
 * `tailClosureSegments`, `nameBlockPlacement`. Only the first 16 hex characters of the sha256 are
 * kept — enough to catch any real change, short enough to read at a glance in a failure diff.
 *
 * **Dated amendment (2026-09-03, quick task 260903-18d, Task 2 — the one authorised recapture):**
 * these eight digests were recaptured because `nameBlockPlacement` — the one function this pin
 * ALSO covers — changed on the founder's own instruction, to give the board name + dims block
 * 4mm of clearance from the outline curve on its outboard edge, matching the 4mm it already kept
 * from the stringer on its inboard edge. Nothing else in this pin's coverage moved: the sibling
 * seven-function pin below (quick task 260903-18d, Task 1), captured from this same module BEFORE
 * that change touched a single line of source, stayed green through it — that green is the proof
 * this recapture is a name-block move, not a tile-grid regression riding along under a
 * rubber-stamped digest. See `design_decision` §1 of that task's plan for the full ruling: split
 * the proof from the pin, then recapture, never overwrite on trust.
 *
 * **Dated amendment (2026-10-17, quick 261017-sru):** the printed center mark moved to the American
 * spelling on purpose; the pin hashes it by its old name (`digestByTheOldCenterName`) so it still
 * proves every other byte is unchanged. The digests themselves were not touched.
 */
/** The page boxes exactly as `templatePageBoxes` built them BEFORE fast task 157 (2026-10-08): each
 * border line a FULL overlap in from the printable edge, which put neighbouring pages' lines 1/2"
 * apart on the board. Kept, frozen, only so the two characterisation pins below keep their
 * original digests and so still prove nothing ELSE in the tile grid moved; each pin also checks the
 * real boxes differ from these by exactly half the overlap, on joining sides only. */
function boxesByThePreFastTask157Rule(layout: TemplateLayout) {
  return layout.pages.map((page) => {
    const hasNoseNeighbor = page.row > 0;
    const hasTailNeighbor = page.row < layout.rows - 1;
    const hasInwardNeighbor = page.col > 0;
    const hasOutwardNeighbor = page.col < layout.columns - 1;

    const stationTop = page.stationRange[1] - (hasNoseNeighbor ? layout.overlap : 0);
    const stationBottom = page.stationRange[0] + (hasTailNeighbor ? layout.overlap : 0);
    const halfWidthLeft = page.halfWidthRange[0] + (hasInwardNeighbor ? layout.overlap : 0);
    const halfWidthRight = page.halfWidthRange[1] - (hasOutwardNeighbor ? layout.overlap : 0);

    return {
      pageIndex: page.index,
      stationRange: [mm(stationBottom), mm(stationTop)],
      halfWidthRange: [mm(halfWidthLeft), mm(halfWidthRight)],
      stringerEdge: page.col === 0,
    };
  });
}

/** The real boxes sit exactly half the overlap OUTWARD of the old rule's on every side that joins
 * another page, and exactly where they were on every outer edge (fast task 157). */
function expectBoxesMovedByHalfTheOverlap(layout: TemplateLayout) {
  const half = layout.overlap / 2;
  const before = boxesByThePreFastTask157Rule(layout);
  templatePageBoxes(layout).forEach((box, i) => {
    const page = layout.pages[i];
    const old = before[i];
    expect(box.stationRange[1]).toBeCloseTo(old.stationRange[1] + (page.row > 0 ? half : 0), 6);
    expect(box.stationRange[0]).toBeCloseTo(old.stationRange[0] - (page.row < layout.rows - 1 ? half : 0), 6);
    expect(box.halfWidthRange[0]).toBeCloseTo(old.halfWidthRange[0] - (page.col > 0 ? half : 0), 6);
    expect(box.halfWidthRange[1]).toBeCloseTo(old.halfWidthRange[1] + (page.col < layout.columns - 1 ? half : 0), 6);
    expect(box.stringerEdge).toBe(old.stringerEdge);
  });
}

/** The sha256 (first 16 hex characters) of a frozen pin's combined output, with the printed center
 * mark named by its OLD spelling (quick 261017-sru, 2026-10-17). The mark moved to the American
 * spelling on purpose, so the three characterisation pins below hash it by the name it had when
 * their digests were captured, which keeps them proving every OTHER byte is unchanged. It is
 * digested by the old rule the same way `boxesByThePreFastTask157Rule` digests the old page boxes
 * (fast task 157). It first asserts the real data holds the new name and none of the old, so the
 * mapping can never go vacuous or hide a real change. */
function digestByTheOldCenterName(combined: unknown): string {
  const json = JSON.stringify(combined);
  const newName = '"Cen' + "ter";
  const oldName = '"Cen' + "tre";
  expect(json).toContain(newName);
  expect(json).not.toContain(oldName);
  return createHash("sha256").update(json.split(newName).join(oldName)).digest("hex").slice(0, 16);
}

describe("existing tile-grid output is unchanged by the strip work (characterisation pin, quick task 260902-cj5 — frozen, never edit)", () => {
  const EXPECTED_TILE_GRID_DIGESTS: Record<string, string> = {
    "shortboard-letter": "3cbffdc1fc29fa49",
    "shortboard-a4": "573ce98f01b1d7a7",
    "fish-letter": "a66579d72725acd7",
    "fish-a4": "d864434a96c6998c",
    "midlength-letter": "1fe9ee315661716e",
    "midlength-a4": "cb478689363b1126",
    "longboard-letter": "bd3e876c54d16acb",
    "longboard-a4": "22351bde3916eecf",
  };

  for (const paper of PAPERS) {
    it.each(PINNED_PRESET_OUTLINES)(`$id (${paper}): tile-grid digest matches the pinned value`, (preset) => {
      const geometry = buildOutline(preset.outline);
      const layout = computeTemplateLayout(geometry, paper);
      const marks = computeTemplateMarks(geometry);
      const placements = markPlacements(layout, marks, geometry);
      const lineSegments = markLineSegments(layout, marks, geometry);
      // Fast task 157: the boxes moved on purpose (border lines now meet) — digest them by the old
      // rule so this pin still proves every OTHER function is byte-identical.
      const boxes = boxesByThePreFastTask157Rule(layout);
      expectBoxesMovedByHalfTheOverlap(layout);
      const closure = computeTailClosure(geometry) ?? null;
      const closureSegments = closure ? tailClosureSegments(layout, closure) : [];
      const namePlacement = nameBlockPlacement(layout, geometry);

      const combined = {
        layout,
        marks,
        placements,
        lineSegments,
        boxes,
        closure,
        closureSegments,
        namePlacement,
      };
      const digest = digestByTheOldCenterName(combined);

      const key = `${preset.id}-${paper}`;
      expect(digest).toBe(EXPECTED_TILE_GRID_DIGESTS[key]);
    });
  }
});

/**
 * Characterisation pin (quick task 260903-18d, Task 1) — captured from
 * `lib/geometry/template.ts` exactly as it stood BEFORE this task's two-sided (curve-side plus
 * stringer-side) name-block clearance change touched a single line of source, and never edited
 * for the rest of this task. It hashes the SEVEN tile-grid functions the cj5 pin above ALSO
 * covers, minus `nameBlockPlacement` — the one function this task deliberately changes on the
 * founder's instruction (give the block 4mm of clearance on the curve side, matching the
 * stringer side it already has).
 *
 * This pin's green, held through Task 2 without being edited, is the proof that recapturing the
 * cj5 pin's eight digests in Task 2 is a name-block move and not a tile-grid regression — the
 * whole point of `design_decision` §1 of this task's plan: split the proof from the pin, then
 * recapture, never overwrite on trust. Without a digest captured before the source moved, "the
 * other seven are fine" would be a claim, not a fact.
 *
 * Captured via: `git diff --quiet lib/geometry/template.ts && git diff --cached --quiet
 * lib/geometry/template.ts` (both exited 0 — the module was provably untouched), then
 * `npx vitest run lib/geometry/template.test.ts` with this digest map empty, reading the eight
 * actual digests out of the failure output and pasting them in below.
 *
 * A characterisation digest has no closed form to derive it from — capturing the current output
 * IS its definition — so this one narrow hand-transcription is a deliberate, documented exception
 * to CLAUDE.md Rule 1's "never hand-transcribe an expected number." Rule 1's prohibition governs
 * geometry FORMULA values, whose authority is the prototype's own fixtures; it was never meant to
 * forbid the one kind of number that only exists as "whatever the unmodified code produced."
 *
 * **Dated amendment (2026-10-17, quick 261017-sru):** the printed center mark moved to the American
 * spelling on purpose; the pin hashes it by its old name (`digestByTheOldCenterName`) so it still
 * proves every other byte is unchanged. The digests themselves were not touched.
 */
describe(
  "existing seven-of-eight tile-grid functions are unchanged by the two-sided clearance work (characterisation pin, quick task 260903-18d, Task 1 — frozen, never edit)",
  () => {
    const EXPECTED_SEVEN_FUNCTION_DIGESTS: Record<string, string> = {
      "shortboard-letter": "5f124970774b6dd7",
      "shortboard-a4": "51fab7d7595ab86e",
      "fish-letter": "b4b8f5d3079c3fdd",
      "fish-a4": "35a80421f8529063",
      "midlength-letter": "64cdca8ff6c905ee",
      "midlength-a4": "f35fc384265d9c84",
      "longboard-letter": "bafd881a02437fc0",
      "longboard-a4": "7c1eb57da94e799b",
    };

    for (const paper of PAPERS) {
      it.each(PINNED_PRESET_OUTLINES)(`$id (${paper}): seven-function tile-grid digest matches the pinned value`, (preset) => {
        const geometry = buildOutline(preset.outline);
        const layout = computeTemplateLayout(geometry, paper);
        const marks = computeTemplateMarks(geometry);
        const placements = markPlacements(layout, marks, geometry);
        const lineSegments = markLineSegments(layout, marks, geometry);
        // Fast task 157: the boxes moved on purpose (border lines now meet) — digest them by the old
        // rule so this pin still proves every OTHER function is byte-identical.
        const boxes = boxesByThePreFastTask157Rule(layout);
        expectBoxesMovedByHalfTheOverlap(layout);
        const closure = computeTailClosure(geometry) ?? null;
        const closureSegments = closure ? tailClosureSegments(layout, closure) : [];
        // namePlacement deliberately excluded — nameBlockPlacement is the one function this task
        // changes; this pin exists to prove the other seven did not move.

        const combined = {
          layout,
          marks,
          placements,
          lineSegments,
          boxes,
          closure,
          closureSegments,
        };
        const digest = digestByTheOldCenterName(combined);

        const key = `${preset.id}-${paper}`;
        expect(digest).toBe(EXPECTED_SEVEN_FUNCTION_DIGESTS[key]);
      });
    }
  },
);

/**
 * Characterisation pin (quick task 260902-kon) — written BEFORE this task's name-block placement
 * scan touches lib/geometry/template.ts, and never edited afterwards for the rest of this task. It
 * exists so moving the board name + dims block inside the outline can never silently perturb
 * anything else the Paper Saver strip already draws: if the digest below ever changes, this task
 * broke something in the strip's own unrelated maths — station bands, sideways slides,
 * stringer-on-page flags, numeral columns, numeral stations, registration lines and their labels,
 * mark segments, or label-row baselines — and THAT is what must be fixed, never this test.
 *
 * One digest per (board preset x paper), over `computeStripLayout`'s full page list (station
 * ranges, half-width ranges, min and max half-widths, stringerOnPage, pageNumberHalfWidth,
 * pageNumber, pageNumberStation) plus `stripRegistrationLines`, `stripMarkSegments` and
 * `stripLabelRows` — every strip function whose output must stay byte-identical. Only the first
 * 16 hex characters of the sha256 are kept, matching the sibling tile-grid pin above.
 *
 * Separately, and in this same frozen describe block, the 2in scale square's own `topStation` and
 * `halfWidthStart` are pinned as LITERAL expected numbers per preset x paper — read straight out
 * of the unmodified `stripPageZeroFurniture`, not folded into the digest. Task 2 renames that
 * function and changes its signature, so a digest over its whole return value would have to be
 * re-captured after the very change this pin exists to check; these two literals per preset x
 * paper survive the signature change intact and are what proves the founder's ruling — "the 2in
 * box is good" — held after the name block moved. These two numbers are the founder's locked
 * constraint, not an implementation detail: they must never change as a result of this task.
 *
 * **Dated amendment (2026-10-17, quick 261017-sru):** the printed center mark moved to the American
 * spelling on purpose; the pin hashes it by its old name (`digestByTheOldCenterName`) so it still
 * proves every other byte is unchanged. The digests themselves were not touched.
 */
describe("Paper Saver strip output is unchanged by the name-block move (characterisation pin, quick task 260902-kon — frozen, never edit)", () => {
  const STRIP_FURNITURE_SIZES = {
    scaleSquareMm: inchesToMm(2),
    nameBoxWidthMm: NAME_BOX_WIDTH_MM,
    nameBoxHeightMm: NAME_BOX_HEIGHT_MM,
  };

  const EXPECTED_STRIP_DIGESTS: Record<string, string> = {
    "shortboard-letter": "8db3300a9fe73343",
    "fish-letter": "5fc398236102754d",
    "midlength-letter": "b519d5721ae9fce2",
    "longboard-letter": "31f93c1bece999bb",
    "shortboard-a4": "4b3eaa420dd33e68",
    "fish-a4": "324dafca30f44e27",
    "midlength-a4": "d84b5dceca37f0f9",
    "longboard-a4": "9812a910f1b136cb",
  };

  const EXPECTED_SCALE_SQUARE: Record<string, { topStation: number; halfWidthStart: number }> = {
    "shortboard-letter": { topStation: 1879.6, halfWidthStart: 195.89999999999998 },
    "fish-letter": { topStation: 1676.3999999999999, halfWidthStart: 195.89999999999998 },
    "midlength-letter": { topStation: 2133.6, halfWidthStart: 195.89999999999998 },
    "longboard-letter": { topStation: 2743.2, halfWidthStart: 195.89999999999998 },
    "shortboard-a4": { topStation: 1879.6, halfWidthStart: 213.5 },
    "fish-a4": { topStation: 1676.3999999999999, halfWidthStart: 213.5 },
    "midlength-a4": { topStation: 2133.6, halfWidthStart: 213.5 },
    "longboard-a4": { topStation: 2743.2, halfWidthStart: 213.5 },
  };

  for (const paper of PAPERS) {
    it.each(PINNED_PRESET_OUTLINES)(`$id (${paper}): strip digest matches the pinned value`, (preset) => {
      const geometry = buildOutline(preset.outline);
      const layout = computeStripLayout(geometry, paper);
      const marks = computeTemplateMarks(geometry);

      const pages = layout.pages.map((page) => ({
        stationRange: page.stationRange,
        halfWidthRange: page.halfWidthRange,
        minHalfWidth: page.minHalfWidth,
        maxHalfWidth: page.maxHalfWidth,
        stringerOnPage: page.stringerOnPage,
        pageNumberHalfWidth: page.pageNumberHalfWidth,
        pageNumber: page.pageNumber,
        pageNumberStation: page.pageNumberStation,
      }));
      const lines = stripRegistrationLines(layout, geometry);
      const segments = stripMarkSegments(layout, marks, geometry);
      const rows = stripLabelRows(layout, marks, geometry);

      const combined = { pages, lines, segments, rows };
      const digest = digestByTheOldCenterName(combined);

      const key = `${preset.id}-${paper}`;
      expect(digest).toBe(EXPECTED_STRIP_DIGESTS[key]);
    });

    it.each(PINNED_PRESET_OUTLINES)(
      `$id (${paper}): the 2in scale square's topStation and halfWidthStart are the founder's locked constraint — literal numbers, not a digest`,
      (preset) => {
        const geometry = buildOutline(preset.outline);
        const layout = computeStripLayout(geometry, paper);
        const marks = computeTemplateMarks(geometry);
        const labelRows = stripLabelRows(layout, marks, geometry);
        const furniture = stripFurniture(layout, geometry, labelRows, STRIP_FURNITURE_SIZES);

        const key = `${preset.id}-${paper}`;
        const expected = EXPECTED_SCALE_SQUARE[key];
        expect(furniture.scaleSquare.pageIndex).toBe(0);
        expect(furniture.scaleSquare.topStation).toBeCloseTo(expected.topStation, 6);
        expect(furniture.scaleSquare.halfWidthStart).toBeCloseTo(expected.halfWidthStart, 6);
      },
    );
  }
});

/**
 * 07-01 Task 1: proves the units channel reaches `markLabels`/`markPlacements` without disturbing
 * the frozen pins above. `markLabels("imperial")` must reproduce the exact strings the old
 * `MARK_LABELS` constant held (what the pins hash), and `markPlacements` called with no fourth
 * argument must produce the same `label` values as calling it with `"imperial"` explicitly — the
 * defaulted-parameter mechanism the plan's `<discretion_decisions>` describes as load-bearing.
 */
describe("markLabels / markPlacements read the chosen units system (07-01 D-04)", () => {
  it('markLabels("imperial") reproduces the exact strings the frozen pins hash', () => {
    expect(markLabels("imperial")).toEqual({
      noseTwelve: 'Nose 12"',
      tailTwelve: 'Tail 12"',
      center: "Center",
      widepoint: "Wide point",
      tailBlock: "Tail Block",
    });
  });

  it('markLabels("metric") reads the station label from the display boundary, never a hand-typed centimetre figure', () => {
    const labels = markLabels("metric");
    expect(labels.noseTwelve).toBe(`Nose ${stationLabel("metric")}`);
    expect(labels.tailTwelve).toBe(`Tail ${stationLabel("metric")}`);
    expect(labels.center).toBe("Center");
    expect(labels.widepoint).toBe("Wide point");
    expect(labels.tailBlock).toBe("Tail Block");
  });

  it("markPlacements called with no fourth argument produces the same label values as calling it with \"imperial\" explicitly", () => {
    for (const preset of BOARD_PRESETS) {
      const geometry = buildOutline(preset.outline);
      for (const paper of PAPERS) {
        const layout = computeTemplateLayout(geometry, paper);
        const marks = computeTemplateMarks(geometry);

        const defaulted = markPlacements(layout, marks, geometry);
        const explicit = markPlacements(layout, marks, geometry, "imperial");

        expect(defaulted.map((p) => p.label)).toEqual(explicit.map((p) => p.label));
      }
    }
  });
});

describe("computeTemplateLayout", () => {
  for (const paper of PAPERS) {
    describe(paper, () => {
      it.each(BOARD_PRESETS)("$id: every sampled outline point falls inside at least one page", (preset) => {
        const geometry = buildOutline(preset.outline);
        const layout = computeTemplateLayout(geometry, paper);
        const uncovered = geometry.points.filter(
          (point) =>
            !layout.pages.some(
              (page) =>
                point.station >= page.stationRange[0] &&
                point.station <= page.stationRange[1] &&
                point.halfWidth >= page.halfWidthRange[0] &&
                point.halfWidth <= page.halfWidthRange[1],
            ),
        );
        expect(uncovered).toEqual([]);
      });

      it.each(BOARD_PRESETS)("$id: pages.length equals rows * columns", (preset) => {
        const geometry = buildOutline(preset.outline);
        const layout = computeTemplateLayout(geometry, paper);
        expect(layout.pages.length).toBe(layout.rows * layout.columns);
      });

      it.each(BOARD_PRESETS)("$id: page labels number 1..N with no gap", (preset) => {
        const geometry = buildOutline(preset.outline);
        const layout = computeTemplateLayout(geometry, paper);
        const total = layout.pages.length;
        layout.pages.forEach((page, i) => {
          expect(page.index).toBe(i);
          expect(page.label).toBe(`Page ${i + 1} of ${total} — nose to tail`);
        });
      });

      it.each(BOARD_PRESETS)("$id: consecutive rows overlap by exactly TEMPLATE_OVERLAP_MM", (preset) => {
        const geometry = buildOutline(preset.outline);
        const layout: TemplateLayout = computeTemplateLayout(geometry, paper);
        for (let row = 0; row < layout.rows - 1; row++) {
          const a = layout.pages.find((p) => p.row === row && p.col === 0);
          const b = layout.pages.find((p) => p.row === row + 1 && p.col === 0);
          expect(a).toBeDefined();
          expect(b).toBeDefined();
          const overlap = overlapLength(a!.stationRange, b!.stationRange);
          expect(Math.abs(overlap - TEMPLATE_OVERLAP_MM)).toBeLessThan(TOLERANCE_MM);
        }
      });

      it.each(BOARD_PRESETS)("$id: consecutive columns overlap by exactly TEMPLATE_OVERLAP_MM", (preset) => {
        const geometry = buildOutline(preset.outline);
        const layout: TemplateLayout = computeTemplateLayout(geometry, paper);
        for (let col = 0; col < layout.columns - 1; col++) {
          const a = layout.pages.find((p) => p.col === col && p.row === 0);
          const b = layout.pages.find((p) => p.col === col + 1 && p.row === 0);
          expect(a).toBeDefined();
          expect(b).toBeDefined();
          const overlap = overlapLength(a!.halfWidthRange, b!.halfWidthRange);
          expect(Math.abs(overlap - TEMPLATE_OVERLAP_MM)).toBeLessThan(TOLERANCE_MM);
        }
      });
    });

    it(`${paper}: a board at the maximum widepoint width (25in) tiles more than one column`, () => {
      const geometry = buildOutline({
        ...BOARD_PRESETS[0].outline,
        widePointWidth: inchesToMm(WIDEPOINT_WIDTH_RANGE_IN.max),
      });
      const layout = computeTemplateLayout(geometry, paper);
      expect(layout.columns).toBeGreaterThan(1);
    });
  }
});

describe("markPlacements", () => {
  for (const paper of PAPERS) {
    describe(paper, () => {
      it.each(BOARD_PRESETS)(
        "$id: the four base mark names, plus tailBlock only when this tail has a squared block, each on a valid page inside its stationRange — except when centre and widepoint coincide, which merges into a single 'center' placement (round 4 post-checkpoint fix, defect 1)",
        (preset) => {
          const geometry = buildOutline(preset.outline);
          const layout = computeTemplateLayout(geometry, paper);
          const marks = computeTemplateMarks(geometry);
          const placements = markPlacements(layout, marks, geometry);

          const uniqueNames = new Set(placements.map((p) => p.mark));
          const centerWidepointCoincide = Math.abs(geometry.widePointStation - geometry.length / 2) < 1e-6;
          const expectedNames = new Set(["noseTwelve", "tailTwelve", "center"]);
          if (!centerWidepointCoincide) expectedNames.add("widepoint");
          if (geometry.halfTailBlockWidth > 0) expectedNames.add("tailBlock");
          expect(uniqueNames).toEqual(expectedNames);

          for (const placement of placements) {
            expect(placement.pageIndex).toBeGreaterThanOrEqual(0);
            expect(placement.pageIndex).toBeLessThan(layout.pages.length);
            const page = layout.pages[placement.pageIndex];
            expect(placement.station).toBeGreaterThanOrEqual(page.stationRange[0]);
            expect(placement.station).toBeLessThanOrEqual(page.stationRange[1]);
          }
        },
      );

      it.each(BOARD_PRESETS)("$id: tailTwelve/noseTwelve/widepoint stations match the geometry's own values", (preset) => {
        const geometry = buildOutline(preset.outline);
        const layout = computeTemplateLayout(geometry, paper);
        const marks = computeTemplateMarks(geometry);
        expect(marks.tailTwelve).toBe(MEASURE_STATION_MM);
        expect(marks.noseTwelve).toBeCloseTo(geometry.length - MEASURE_STATION_MM, 6);
        expect(marks.widepoint).toBe(geometry.widePointStation);

        const placements = markPlacements(layout, marks, geometry);
        for (const placement of placements) {
          expect(placement.halfWidthExtent).toBe(sampleOutline(geometry, placement.station));
        }
      });
    });
  }

  describe("tailBlock (round 2 post-checkpoint fix, defect 1: \"the tip of the tail... is not printing\")", () => {
    it("is present, at geometry.tailPodStation with the tailblock's own half-width extent, for a squash-tail preset", () => {
      const preset = BOARD_PRESETS[0]; // shortboard — squash, endWidth 4in
      const geometry = buildOutline(preset.outline);
      expect(geometry.halfTailBlockWidth).toBeGreaterThan(0);
      const layout = computeTemplateLayout(geometry, "letter");
      const marks = computeTemplateMarks(geometry);
      expect(marks.tailBlock).toBe(geometry.tailPodStation);

      const placements = markPlacements(layout, marks, geometry);
      const tailBlock = placements.find((p) => p.mark === "tailBlock");
      expect(tailBlock).toBeDefined();
      expect(tailBlock!.station).toBe(geometry.tailPodStation);
      expect(tailBlock!.halfWidthExtent).toBeCloseTo(geometry.halfTailBlockWidth, 6);
      expect(tailBlock!.label).toBe("Tail Block");
    });

    it("is absent for a round-tail preset (curve already meets the stringer at the tail with no separate block edge)", () => {
      const preset = BOARD_PRESETS[2]; // midlength — round
      const geometry = buildOutline(preset.outline);
      expect(geometry.halfTailBlockWidth).toBe(0);
      const layout = computeTemplateLayout(geometry, "letter");
      const marks = computeTemplateMarks(geometry);
      expect(marks.tailBlock).toBeUndefined();

      const placements = markPlacements(layout, marks, geometry);
      expect(placements.some((p) => p.mark === "tailBlock")).toBe(false);
    });

    it("the tail page's own sampled points reach the board's full length (station 0), for every preset", () => {
      for (const preset of BOARD_PRESETS) {
        const geometry = buildOutline(preset.outline);
        expect(Math.min(...geometry.points.map((p) => p.station))).toBeCloseTo(geometry.tailPodStation, 6);
        expect(Math.max(...geometry.points.map((p) => p.station))).toBeCloseTo(geometry.length, 6);
      }
    });
  });

  describe(
    'CENTER/WIDEPOINT label collision (round 4 post-checkpoint fix, defect 1: "Center and widepoint dims overlap when close to eachother or equal")',
    () => {
      it("far apart (shortboard preset, -1in offset): both placements pass through with no labelOffsetMm nudge", () => {
        const preset = BOARD_PRESETS[0]; // shortboard — widePointOffset -1in
        const geometry = buildOutline(preset.outline);
        expect(Math.abs(geometry.widePointStation - geometry.length / 2)).toBeGreaterThan(
          MARK_LABEL_COLLISION_THRESHOLD_MM,
        );
        const layout = computeTemplateLayout(geometry, "letter");
        const marks = computeTemplateMarks(geometry);
        const placements = markPlacements(layout, marks, geometry);

        const center = placements.find((p) => p.mark === "center");
        const widepoint = placements.find((p) => p.mark === "widepoint");
        expect(center).toBeDefined();
        expect(widepoint).toBeDefined();
        expect(center!.labelOffsetMm).toBe(0);
        expect(widepoint!.labelOffsetMm).toBe(0);
        expect(center!.label).toBe("Center");
        expect(widepoint!.label).toBe("Wide point");
      });

      it("close (a custom 5mm widepoint offset, inside the threshold but not zero): both placements stay, each nudged half the threshold apart in opposite directions", () => {
        const preset = BOARD_PRESETS[0];
        const geometry = buildOutline({ ...preset.outline, widePointOffset: mm(5) });
        const diff = Math.abs(geometry.widePointStation - geometry.length / 2);
        expect(diff).toBeGreaterThan(0);
        expect(diff).toBeLessThan(MARK_LABEL_COLLISION_THRESHOLD_MM);

        const layout = computeTemplateLayout(geometry, "letter");
        const marks = computeTemplateMarks(geometry);
        const placements = markPlacements(layout, marks, geometry);

        const center = placements.find((p) => p.mark === "center");
        const widepoint = placements.find((p) => p.mark === "widepoint");
        expect(center).toBeDefined();
        expect(widepoint).toBeDefined();
        expect(center!.labelOffsetMm).not.toBe(0);
        expect(widepoint!.labelOffsetMm).not.toBe(0);
        // Opposite directions, each half the threshold — a total separation of exactly the
        // threshold regardless of how small the true station difference is.
        expect(center!.labelOffsetMm).toBeCloseTo(-widepoint!.labelOffsetMm, 6);
        expect(Math.abs(center!.labelOffsetMm - widepoint!.labelOffsetMm)).toBeCloseTo(
          MARK_LABEL_COLLISION_THRESHOLD_MM,
          6,
        );
      });

      it("coincident (fish outline with the offset zeroed): merges into a single 'Widepoint / Center' placement, dropping the separate widepoint entry", () => {
        // A coincident widepoint is constructed, not read off a preset — the Fish's own offset is
        // 2in since its 2026-09-14 capture.
        const geometry = buildOutline({ ...BOARD_PRESETS[1].outline, widePointOffset: mm(0) });
        expect(geometry.widePointStation).toBe(mm(geometry.length / 2));

        const layout = computeTemplateLayout(geometry, "letter");
        const marks = computeTemplateMarks(geometry);
        const placements = markPlacements(layout, marks, geometry);

        expect(placements.some((p) => p.mark === "widepoint")).toBe(false);
        const merged = placements.find((p) => p.mark === "center");
        expect(merged).toBeDefined();
        expect(merged!.label).toBe("Widepoint / Center");
        expect(merged!.labelOffsetMm).toBe(0);
      });
    },
  );
});

describe(
  'computeTailClosure / tailClosureSegments (round 4 post-checkpoint fix, defect 2: "Swallow and diamond tail appears like a squash — it doesn\'t reflect the depth")',
  () => {
    it("is undefined for a pin or round tail — the curve already meets the stringer on its own", () => {
      const midlength = buildOutline(BOARD_PRESETS[2].outline); // midlength — round
      expect(midlength.halfTailBlockWidth).toBe(0);
      expect(computeTailClosure(midlength)).toBeUndefined();

      const pinTail = buildOutline({ ...BOARD_PRESETS[0].outline, tail: { kind: "pin" } });
      expect(computeTailClosure(pinTail)).toBeUndefined();
    });

    it("squash (shortboard preset): corner and tip share the same station — a straight cut across the tail, unchanged from before", () => {
      const geometry = buildOutline(BOARD_PRESETS[0].outline); // shortboard — squash
      const closure = computeTailClosure(geometry)!;
      expect(closure).toBeDefined();
      expect(closure.corner.station).toBe(closure.tip.station);
      expect(closure.corner.station).toBe(0);
      expect(closure.corner.halfWidth).toBeCloseTo(geometry.halfTailBlockWidth, 6);
      expect(closure.tip.halfWidth).toBe(0);
    });

    it('diamond: the tip (station 0) sits AFT of the corner (station = depth) — "the point extends aft of the tailblock corners"', () => {
      const geometry = buildOutline({
        ...BOARD_PRESETS[0].outline,
        tail: { kind: "diamond", endWidth: inchesToMm(10), depth: inchesToMm(3) },
      });
      expect(geometry.tailPodStation).toBeGreaterThan(0);
      const closure = computeTailClosure(geometry)!;
      expect(closure).toBeDefined();
      expect(closure.corner.station).toBe(geometry.tailPodStation);
      expect(closure.tip.station).toBe(0);
      // The tip sits behind (a lower station than) the corner — the point extends aft.
      expect(closure.tip.station).toBeLessThan(closure.corner.station);
      expect(closure.corner.halfWidth).toBeCloseTo(geometry.halfTailBlockWidth, 6);
      expect(closure.tip.halfWidth).toBe(0);
    });

    it('swallow (fish preset): the notch point sits FORWARD of the corner (station 0) — "cut back toward the nose at the stringer"', () => {
      const geometry = buildOutline(BOARD_PRESETS[1].outline); // fish — swallow, crotchDepth 2.75in
      expect(geometry.centreCloseStation).toBeGreaterThan(0);
      const closure = computeTailClosure(geometry)!;
      expect(closure).toBeDefined();
      expect(closure.corner.station).toBe(0);
      expect(closure.tip.station).toBe(geometry.centreCloseStation);
      // The notch point sits ahead of (a higher station than) the corner — cut back toward the nose.
      expect(closure.tip.station).toBeGreaterThan(closure.corner.station);
      expect(closure.corner.halfWidth).toBeCloseTo(geometry.halfTailBlockWidth, 6);
      expect(closure.tip.halfWidth).toBe(0);
    });

    it.each(BOARD_PRESETS)(
      "$id: every clipped segment's endpoints land inside that segment's own page rectangle",
      (preset) => {
        const geometry = buildOutline(preset.outline);
        const closure = computeTailClosure(geometry);
        if (!closure) return; // pin/round — nothing to clip
        for (const paper of PAPERS) {
          const layout = computeTemplateLayout(geometry, paper);
          const segments = tailClosureSegments(layout, closure);
          expect(segments.length).toBeGreaterThan(0);
          for (const segment of segments) {
            const page = layout.pages[segment.pageIndex];
            for (const point of [segment.from, segment.to]) {
              expect(point.station).toBeGreaterThanOrEqual(page.stationRange[0] - 1e-6);
              expect(point.station).toBeLessThanOrEqual(page.stationRange[1] + 1e-6);
              expect(point.halfWidth).toBeGreaterThanOrEqual(page.halfWidthRange[0] - 1e-6);
              expect(point.halfWidth).toBeLessThanOrEqual(page.halfWidthRange[1] + 1e-6);
            }
          }
        }
      },
    );

    it("a wide diamond tail's closure crosses more than one column, and the union of segments spans the full corner-to-tip line with no gap", () => {
      const geometry = buildOutline({
        ...BOARD_PRESETS[0].outline,
        widePointWidth: inchesToMm(WIDEPOINT_WIDTH_RANGE_IN.max),
        tail: { kind: "diamond", endWidth: inchesToMm(22), depth: inchesToMm(3) },
      });
      const layout = computeTemplateLayout(geometry, "letter");
      const closure = computeTailClosure(geometry)!;
      const segments = tailClosureSegments(layout, closure);

      const pageIndexes = new Set(segments.map((s) => s.pageIndex));
      expect(pageIndexes.size).toBeGreaterThan(1);

      // Every segment lies on the same corner-to-tip line — its own half-width is a linear
      // function of its own station, matching the true closure line's own slope.
      const dStation = closure.tip.station - closure.corner.station;
      const dHalfWidth = closure.tip.halfWidth - closure.corner.halfWidth;
      for (const segment of segments) {
        for (const point of [segment.from, segment.to]) {
          if (Math.abs(dStation) < 1e-6) continue; // vertical line, nothing to check
          const t = (point.station - closure.corner.station) / dStation;
          const expectedHalfWidth = closure.corner.halfWidth + t * dHalfWidth;
          expect(point.halfWidth).toBeCloseTo(expectedHalfWidth, 4);
        }
      }
    });
  },
);

describe(
  'markLineSegments (round 3 post-checkpoint fix, defect 1: "the station lines should terminate at the outline curve" — every mark\'s line spans stringer-to-curve, clipped per page, never past the curve into blank paper; round 4 post-checkpoint fix, defect 2: tailBlock no longer produces a segment here — its own true closing edge is `computeTailClosure`/`tailClosureSegments`, tested separately below)',
  () => {
    for (const paper of PAPERS) {
      describe(paper, () => {
        it.each(BOARD_PRESETS)(
          "$id: every mark's segments start at the stringer (half-width 0) and the last one stops exactly at the curve's own half-width extent, with no gap left uncovered",
          (preset) => {
            const geometry = buildOutline(preset.outline);
            const layout = computeTemplateLayout(geometry, paper);
            const marks = computeTemplateMarks(geometry);
            const segments = markLineSegments(layout, marks, geometry);

            const markNames = (Object.keys(marks) as (keyof TemplateMarks)[]).filter(
              (name) => marks[name] !== undefined && name !== "tailBlock",
            );
            expect(markNames.length).toBeGreaterThan(0);

            for (const markName of markNames) {
              const markSegments = segments
                .filter((s) => s.mark === markName)
                .sort((a, b) => a.halfWidthRange[0] - b.halfWidthRange[0]);
              expect(markSegments.length).toBeGreaterThan(0);

              expect(markSegments[0].halfWidthRange[0]).toBeCloseTo(0, 6);
              const last = markSegments[markSegments.length - 1];
              expect(last.halfWidthRange[1]).toBeCloseTo(last.halfWidthExtent, 6);
              // Never runs past the curve.
              for (const segment of markSegments) {
                expect(segment.halfWidthRange[1]).toBeLessThanOrEqual(segment.halfWidthExtent + 1e-6);
              }
              // No gap between consecutive segments (adjacent pages overlap, never skip a strip).
              for (let i = 0; i < markSegments.length - 1; i++) {
                expect(markSegments[i + 1].halfWidthRange[0]).toBeLessThanOrEqual(markSegments[i].halfWidthRange[1] + 1e-6);
              }
            }
          },
        );

        it.each(BOARD_PRESETS)("$id: exactly the column-0 segment carries hasLabel=true for every mark", (preset) => {
          const geometry = buildOutline(preset.outline);
          const layout = computeTemplateLayout(geometry, paper);
          const marks = computeTemplateMarks(geometry);
          const segments = markLineSegments(layout, marks, geometry);

          const labeled = segments.filter((s) => s.hasLabel);
          expect(labeled.length).toBeGreaterThan(0);
          for (const segment of labeled) {
            expect(layout.pages[segment.pageIndex].col).toBe(0);
          }
        });

        it.each(BOARD_PRESETS)("$id: never emits a tailBlock segment, even for a squash-tail preset that has the mark", (preset) => {
          const geometry = buildOutline(preset.outline);
          const layout = computeTemplateLayout(geometry, paper);
          const marks = computeTemplateMarks(geometry);
          const segments = markLineSegments(layout, marks, geometry);

          expect(segments.some((s) => s.mark === "tailBlock")).toBe(false);
        });
      });
    }

    it("a maximum-widepoint-width board's widepoint line crosses more than one page — the exact bug the user reported (\"don't extend to the edge\")", () => {
      const geometry = buildOutline({
        ...BOARD_PRESETS[0].outline,
        widePointWidth: inchesToMm(WIDEPOINT_WIDTH_RANGE_IN.max),
      });
      const layout = computeTemplateLayout(geometry, "letter");
      expect(layout.columns).toBeGreaterThan(1);
      const marks = computeTemplateMarks(geometry);
      const segments = markLineSegments(layout, marks, geometry).filter((s) => s.mark === "widepoint");

      expect(segments.length).toBeGreaterThan(1);
      const pageIndexes = new Set(segments.map((s) => s.pageIndex));
      expect(pageIndexes.size).toBeGreaterThan(1);

      // The union of segments, in ascending order, covers [0, halfWidthExtent] with no gap.
      const sorted = segments.slice().sort((a, b) => a.halfWidthRange[0] - b.halfWidthRange[0]);
      expect(sorted[0].halfWidthRange[0]).toBeCloseTo(0, 6);
      expect(sorted[sorted.length - 1].halfWidthRange[1]).toBeCloseTo(sorted[0].halfWidthExtent, 6);
    });
  },
);

describe(
  "templatePageBoxes (round 2 post-checkpoint fix, defect 2: match-mark crosshairs replaced by a page-border box, per the iShaper reference)",
  () => {
    for (const paper of PAPERS) {
      describe(paper, () => {
        it.each(BOARD_PRESETS)("$id: no match marks — every page emits exactly one box, nested inside its own printable range", (preset) => {
          const geometry = buildOutline(preset.outline);
          const layout = computeTemplateLayout(geometry, paper);
          const boxes = templatePageBoxes(layout);

          expect(boxes.length).toBe(layout.pages.length);
          boxes.forEach((box, i) => {
            const page = layout.pages[i];
            expect(box.pageIndex).toBe(page.index);
            expect(box.stationRange[0]).toBeGreaterThanOrEqual(page.stationRange[0]);
            expect(box.stationRange[1]).toBeLessThanOrEqual(page.stationRange[1]);
            expect(box.halfWidthRange[0]).toBeGreaterThanOrEqual(page.halfWidthRange[0]);
            expect(box.halfWidthRange[1]).toBeLessThanOrEqual(page.halfWidthRange[1]);
          });
        });

        it.each(BOARD_PRESETS)("$id: stringerEdge is true only for column-0 pages", (preset) => {
          const geometry = buildOutline(preset.outline);
          const layout = computeTemplateLayout(geometry, paper);
          const boxes = templatePageBoxes(layout);

          boxes.forEach((box) => {
            const page = layout.pages[box.pageIndex];
            expect(box.stringerEdge).toBe(page.col === 0);
          });
        });

        it.each(BOARD_PRESETS)(
          "$id: on any side with a neighbour, the box line is inset from the page's own printable edge by half of layout.overlap (the middle of the shared strip); flush with the edge otherwise",
          (preset) => {
            const geometry = buildOutline(preset.outline);
            const layout = computeTemplateLayout(geometry, paper);
            const boxes = templatePageBoxes(layout);
            const half = layout.overlap / 2;

            boxes.forEach((box) => {
              const page = layout.pages[box.pageIndex];

              const expectedTop = page.row > 0 ? page.stationRange[1] - half : page.stationRange[1];
              const expectedBottom = page.row < layout.rows - 1 ? page.stationRange[0] + half : page.stationRange[0];
              const expectedLeft = page.col > 0 ? page.halfWidthRange[0] + half : page.halfWidthRange[0];
              const expectedRight = page.col < layout.columns - 1 ? page.halfWidthRange[1] - half : page.halfWidthRange[1];

              expect(box.stationRange[1]).toBeCloseTo(expectedTop, 6);
              expect(box.stationRange[0]).toBeCloseTo(expectedBottom, 6);
              expect(box.halfWidthRange[0]).toBeCloseTo(expectedLeft, 6);
              expect(box.halfWidthRange[1]).toBeCloseTo(expectedRight, 6);
            });
          },
        );

        it.each(BOARD_PRESETS)(
          "$id: neighbouring pages' border lines are the same line on the board — lay one on the other and the curve lines up (fast task 157)",
          (preset) => {
            // The founder (2026-10-08): "The margin boxes should line up (overlapping margins) so
            // that the board's curve also lines up." Every curve and mark is drawn in the board's own
            // frame, so two sheets agree everywhere they overlap exactly when their border lines
            // name the same station (rows) or the same half-width (columns). Before this fix they
            // sat a full TEMPLATE_OVERLAP_MM (1/2") apart, at opposite sides of the shared strip.
            const geometry = buildOutline(preset.outline);
            const layout = computeTemplateLayout(geometry, paper);
            const boxes = templatePageBoxes(layout);
            const at = (row: number, col: number) => {
              const page = layout.pages.find((p) => p.row === row && p.col === col)!;
              return { page, box: boxes[page.index] };
            };
            let joins = 0;

            for (const { row, col } of layout.pages) {
              const here = at(row, col);
              if (row + 1 < layout.rows) {
                const below = at(row + 1, col);
                expect(here.box.stationRange[0]).toBeCloseTo(below.box.stationRange[1], 6);
                // The line sits inside both sheets' own drawing, with half the overlap of curve
                // past it on each side to check the join by.
                expect(here.box.stationRange[0] - here.page.stationRange[0]).toBeCloseTo(layout.overlap / 2, 6);
                expect(below.page.stationRange[1] - below.box.stationRange[1]).toBeCloseTo(layout.overlap / 2, 6);
                joins++;
              }
              if (col + 1 < layout.columns) {
                const outward = at(row, col + 1);
                expect(here.box.halfWidthRange[1]).toBeCloseTo(outward.box.halfWidthRange[0], 6);
                expect(here.page.halfWidthRange[1] - here.box.halfWidthRange[1]).toBeCloseTo(layout.overlap / 2, 6);
                expect(outward.box.halfWidthRange[0] - outward.page.halfWidthRange[0]).toBeCloseTo(layout.overlap / 2, 6);
                joins++;
              }
            }
            expect(joins).toBe((layout.rows - 1) * layout.columns + layout.rows * (layout.columns - 1));
            expect(joins).toBeGreaterThan(0);
          },
        );
      });

      it(`${paper}: adjacent pages' own printable ranges still overlap by exactly TEMPLATE_OVERLAP_MM — the box lines mark that shared strip, the underlying tile overlap is unchanged`, () => {
        const geometry = buildOutline({
          ...BOARD_PRESETS[0].outline,
          widePointWidth: inchesToMm(WIDEPOINT_WIDTH_RANGE_IN.max),
        });
        const layout = computeTemplateLayout(geometry, paper);
        expect(layout.overlap).toBe(TEMPLATE_OVERLAP_MM);
        expect(layout.columns).toBeGreaterThan(1);

        // Row-adjacent (column 0): a page with a tail neighbour has a box bottom line strictly
        // inside its own printable bottom edge — the strip below it is the duplicate zone the
        // curve still draws into (never clipped to the box).
        if (layout.rows > 1) {
          const page = layout.pages.find((p) => p.row === 0 && p.col === 0)!;
          const box = templatePageBoxes(layout).find((b) => b.pageIndex === page.index)!;
          expect(box.stationRange[0]).toBeGreaterThan(page.stationRange[0]);
        }

        // Column-adjacent: a page with an outward neighbour has a box right line strictly inside
        // its own printable right edge.
        const pageA = layout.pages.find((p) => p.col === 0 && p.row === 0)!;
        const boxA = templatePageBoxes(layout).find((b) => b.pageIndex === pageA.index)!;
        expect(boxA.halfWidthRange[1]).toBeLessThan(pageA.halfWidthRange[1]);
      });
    }
  },
);

describe("nameBlockPlacement", () => {
  for (const paper of PAPERS) {
    describe(paper, () => {
      it.each(BOARD_PRESETS)(
        "$id: the name block's every corner lands inside the outline on page 0 (post-checkpoint fix, defect 3), with NAME_BOX_CLEARANCE_MM of daylight reserved past its outboard edge as well as its inboard one (quick task 260903-18d)",
        (preset) => {
          const geometry = buildOutline(preset.outline);
          const layout = computeTemplateLayout(geometry, paper);
          const placement = nameBlockPlacement(layout, geometry);

          expect(placement.pageIndex).toBe(0);
          // The inboard (stringer-side) edge is bit-for-bit unchanged by this task.
          expect(placement.halfWidthStart).toBe(NAME_BOX_CLEARANCE_MM);

          const requiredHalfWidth = NAME_BOX_CLEARANCE_MM + NAME_BOX_WIDTH_MM + NAME_BOX_CLEARANCE_MM;
          const bottomStation = mm(placement.topStation - NAME_BOX_HEIGHT_MM);

          // Every corner of the box is inside the outline: the left corners (at halfWidthStart)
          // trivially are, since the right corners (at halfWidthStart + width) are — checked at
          // both the box's nose-most and tail-most station.
          expect(sampleOutline(geometry, placement.topStation)).toBeGreaterThanOrEqual(requiredHalfWidth);
          expect(sampleOutline(geometry, bottomStation)).toBeGreaterThanOrEqual(requiredHalfWidth);

          // The box stays within page 0's own bounds — never floating onto a neighbouring page.
          const page0 = layout.pages[0];
          expect(placement.topStation).toBeLessThanOrEqual(page0.stationRange[1]);
          expect(bottomStation).toBeGreaterThanOrEqual(page0.stationRange[0]);
        },
      );

      it.each(BOARD_PRESETS)(
        "$id: the outline curve clears the block's outboard (curve-side) edge by at least NAME_BOX_CLEARANCE_MM over the block's whole station span — the founder's requirement, asserted directly rather than merely implied by containment (quick task 260903-18d)",
        (preset) => {
          const geometry = buildOutline(preset.outline);
          const layout = computeTemplateLayout(geometry, paper);
          const placement = nameBlockPlacement(layout, geometry);
          const bottomStation = placement.topStation - NAME_BOX_HEIGHT_MM;
          const blockRightEdge = placement.halfWidthStart + NAME_BOX_WIDTH_MM;

          const step = 1;
          let minHalfWidth = Infinity;
          for (let station = bottomStation; station <= placement.topStation; station += step) {
            minHalfWidth = Math.min(minHalfWidth, sampleOutline(geometry, mm(station)));
          }
          minHalfWidth = Math.min(minHalfWidth, sampleOutline(geometry, mm(placement.topStation)));

          expect(minHalfWidth - blockRightEdge).toBeGreaterThanOrEqual(NAME_BOX_CLEARANCE_MM - TOLERANCE_MM);
        },
      );

      it.each(BOARD_PRESETS)(
        "$id: the box's bottom edge clears the row-overlap band page 0 shares with the next page (defect 4 — furniture never overlaps a match mark's own band)",
        (preset) => {
          const geometry = buildOutline(preset.outline);
          const layout = computeTemplateLayout(geometry, paper);
          if (layout.rows <= 1) return; // no row-overlap band to clear on a single-row board

          const placement = nameBlockPlacement(layout, geometry);
          const bottomStation = placement.topStation - NAME_BOX_HEIGHT_MM;
          const page0 = layout.pages[0];
          expect(bottomStation).toBeGreaterThanOrEqual(page0.stationRange[0] + layout.overlap);
        },
      );

      it("clamps the fallback to page 0's own printable range when the box is taller than the entire available band (WR-01/WR-03 regression: the fallback used to overrun the page)", () => {
        // No BOARD_PRESETS case has a nose narrow enough to reach the "no station band clears the
        // box" fallback branch at all (every preset's own nose is wide enough somewhere on page 0),
        // so this drives into that unexercised branch directly by handing nameBlockPlacement a
        // caller-supplied box height taller than page 0's entire station range — the same
        // "unusually narrow-nosed board" fallback path, forced without needing an extreme outline.
        const preset = BOARD_PRESETS[0];
        const geometry = buildOutline(preset.outline);
        const layout = computeTemplateLayout(geometry, paper);
        const page0 = layout.pages[0];
        const oversizedBoxHeightMm = page0.stationRange[1] - page0.stationRange[0] + 1000;

        const placement = nameBlockPlacement(layout, geometry, NAME_BOX_WIDTH_MM, oversizedBoxHeightMm);

        // The box's nose-most edge must stay inside page 0's own printable station range — before
        // the fix this could exceed searchCeiling and sit partly or fully off the sheet.
        const searchCeiling = Math.min(page0.stationRange[1], geometry.length);
        expect(placement.topStation).toBeLessThanOrEqual(searchCeiling);
        expect(placement.topStation).toBe(searchCeiling);
      });
    });
  }
});

/**
 * Paper Saver strip tests (quick task 260902-cj5). Every expected value below is derived — from
 * `PAPER_MM` and the existing constants, from the sampled geometry itself via `sampleOutline`, or
 * from a `formatInchesFraction` call made in the test — never a hand-typed millimetre or inch
 * figure, per CLAUDE.md Rule 1.
 */
describe("computeStripLayout", () => {
  for (const paper of PAPERS) {
    describe(paper, () => {
      it.each(BOARD_PRESETS)(
        "$id: every sampled outline point's station falls inside at least one page's own station band",
        (preset) => {
          const geometry = buildOutline(preset.outline);
          const layout = computeStripLayout(geometry, paper);
          const uncovered = geometry.points.filter(
            (point) =>
              !layout.pages.some(
                (page) => point.station >= page.stationRange[0] && point.station <= page.stationRange[1],
              ),
          );
          expect(uncovered).toEqual([]);
        },
      );

      it.each(BOARD_PRESETS)("$id: consecutive pages overlap by exactly TEMPLATE_OVERLAP_MM", (preset) => {
        const geometry = buildOutline(preset.outline);
        const layout = computeStripLayout(geometry, paper);
        for (let i = 0; i < layout.pages.length - 1; i++) {
          const overlap = overlapLength(layout.pages[i].stationRange, layout.pages[i + 1].stationRange);
          expect(Math.abs(overlap - TEMPLATE_OVERLAP_MM)).toBeLessThan(TOLERANCE_MM);
        }
      });

      it.each(BOARD_PRESETS)("$id: page 0's stationRange[1] equals geometry.length exactly (nose first)", (preset) => {
        const geometry = buildOutline(preset.outline);
        const layout = computeStripLayout(geometry, paper);
        expect(layout.pages[0].stationRange[1]).toBe(geometry.length);
      });

      it.each(BOARD_PRESETS)(
        "$id: usableStation is the paper's own SHORT edge minus two margins; usableHalfWidth is the LONG edge minus two margins",
        (preset) => {
          const geometry = buildOutline(preset.outline);
          const layout = computeStripLayout(geometry, paper);
          const paperDims = PAPER_MM[paper];
          expect(layout.usableStation).toBeCloseTo(paperDims.width - 2 * TEMPLATE_MARGIN_MM, 6);
          expect(layout.usableHalfWidth).toBeCloseTo(paperDims.height - 2 * TEMPLATE_MARGIN_MM, 6);
        },
      );

      it.each(BOARD_PRESETS)("$id: every page's halfWidthRange is exactly usableHalfWidth wide", (preset) => {
        const geometry = buildOutline(preset.outline);
        const layout = computeStripLayout(geometry, paper);
        for (const page of layout.pages) {
          expect(page.halfWidthRange[1] - page.halfWidthRange[0]).toBeCloseTo(layout.usableHalfWidth, 6);
        }
      });

      it.each(BOARD_PRESETS)(
        "$id: the slide obeys its two arms — pinned to the stringer side when the board fits across the page, pinned to the curve's own outer edge otherwise",
        (preset) => {
          const geometry = buildOutline(preset.outline);
          const layout = computeStripLayout(geometry, paper);
          const threshold = layout.usableHalfWidth - 2 * STRIP_RAIL_INSET_MM;
          for (const page of layout.pages) {
            if (page.maxHalfWidth <= threshold) {
              expect(page.halfWidthRange[0]).toBeCloseTo(-STRIP_RAIL_INSET_MM, 6);
            } else {
              expect(page.halfWidthRange[1]).toBeCloseTo(page.maxHalfWidth + STRIP_RAIL_INSET_MM, 6);
            }
          }
        },
      );

      it.each(BOARD_PRESETS)(
        "$id: stringerOnPage is true iff halfWidthRange[0] <= 0, and it is true for the nose page and the tail page",
        (preset) => {
          const geometry = buildOutline(preset.outline);
          const layout = computeStripLayout(geometry, paper);
          for (const page of layout.pages) {
            expect(page.stringerOnPage).toBe(page.halfWidthRange[0] <= 0);
          }
          expect(layout.pages[0].stringerOnPage).toBe(true);
          expect(layout.pages[layout.pages.length - 1].stringerOnPage).toBe(true);
        },
      );

      it.each(BOARD_PRESETS)(
        "$id: pageNumberHalfWidth sits STRIP_NUMERAL_STRINGER_GAP_MM to the right of the stringer when it prints on the page, otherwise it equals the page's own left printable edge (fix round 1, quick task 260902-cj5 — the numeral must clear the stringer)",
        (preset) => {
          const geometry = buildOutline(preset.outline);
          const layout = computeStripLayout(geometry, paper);
          for (const page of layout.pages) {
            if (page.stringerOnPage) {
              expect(page.pageNumberHalfWidth).toBeCloseTo(STRIP_NUMERAL_STRINGER_GAP_MM, 6);
              // The numeral column must not slide back onto or past the stringer itself.
              expect(page.pageNumberHalfWidth).toBeGreaterThan(0);
            } else {
              expect(page.pageNumberHalfWidth).toBeCloseTo(page.halfWidthRange[0], 6);
            }
          }
        },
      );

      it.each(BOARD_PRESETS)(
        "$id: non-stringer pages keep the numeral at the page's own left printable edge, byte-identical to before this fix",
        (preset) => {
          const geometry = buildOutline(preset.outline);
          const layout = computeStripLayout(geometry, paper);
          for (const page of layout.pages) {
            if (!page.stringerOnPage) {
              expect(page.pageNumberHalfWidth).toBe(page.halfWidthRange[0]);
            }
          }
        },
      );

      it.each(BOARD_PRESETS)(
        "$id: the widepoint's own page has no stringer whenever the widepoint's half-width pushes halfWidthStart above zero (max + inset > usableHalfWidth)",
        (preset) => {
          const geometry = buildOutline(preset.outline);
          const layout = computeStripLayout(geometry, paper);
          // stringerOnPage flips to false only once halfWidthStart = max + inset - usableHalfWidth
          // clears zero — a stricter bound than the two-arm selection threshold above (which only
          // decides which FORMULA applies, not whether the result is still <= 0).
          const noStringerThreshold = layout.usableHalfWidth - STRIP_RAIL_INSET_MM;
          if (geometry.halfWidePointWidth <= noStringerThreshold) return; // this preset's widepoint still prints the stringer

          const widepointPage = layout.pages.find(
            (page) =>
              geometry.widePointStation >= page.stationRange[0] && geometry.widePointStation <= page.stationRange[1],
          )!;
          expect(widepointPage).toBeDefined();
          expect(widepointPage.stringerOnPage).toBe(false);
        },
      );

      it.each(BOARD_PRESETS)(
        "$id: the whole curve stays on the paper — minHalfWidth/maxHalfWidth never fall outside the page's own slid window",
        (preset) => {
          const geometry = buildOutline(preset.outline);
          const layout = computeStripLayout(geometry, paper);
          for (const page of layout.pages) {
            expect(page.minHalfWidth).toBeGreaterThanOrEqual(page.halfWidthRange[0] - TOLERANCE_MM);
            expect(page.maxHalfWidth).toBeLessThanOrEqual(page.halfWidthRange[1] + TOLERANCE_MM);
          }
        },
      );

      it.each(BOARD_PRESETS)(
        "$id: the strip uses strictly fewer pages than the tiled template for the same board and paper — the paper saving, measured rather than claimed",
        (preset) => {
          const geometry = buildOutline(preset.outline);
          const stripLayout = computeStripLayout(geometry, paper);
          const tiledLayout = computeTemplateLayout(geometry, paper);
          expect(stripLayout.pages.length).toBeLessThan(tiledLayout.pages.length);
        },
      );
    });

    it(`${paper}: the whole curve stays on the paper at both ends of WIDEPOINT_WIDTH_RANGE_IN`, () => {
      for (const widePointWidthIn of [WIDEPOINT_WIDTH_RANGE_IN.min, WIDEPOINT_WIDTH_RANGE_IN.max]) {
        const geometry = buildOutline({
          ...BOARD_PRESETS[0].outline,
          widePointWidth: inchesToMm(widePointWidthIn),
        });
        const layout = computeStripLayout(geometry, paper);
        for (const page of layout.pages) {
          expect(page.minHalfWidth).toBeGreaterThanOrEqual(page.halfWidthRange[0] - TOLERANCE_MM);
          expect(page.maxHalfWidth).toBeLessThanOrEqual(page.halfWidthRange[1] + TOLERANCE_MM);
        }
      }
    });
  }
});

describe("stripRegistrationLines", () => {
  for (const paper of PAPERS) {
    describe(paper, () => {
      it.each(BOARD_PRESETS)(
        "$id: page 0 has exactly one line (edge: tail), the last page exactly one (edge: nose), every interior page exactly two",
        (preset) => {
          const geometry = buildOutline(preset.outline);
          const layout = computeStripLayout(geometry, paper);
          const lines = stripRegistrationLines(layout, geometry);
          const lastIndex = layout.pages.length - 1;

          for (const page of layout.pages) {
            const onPage = lines.filter((line) => line.pageIndex === page.index);
            if (page.index === 0) {
              expect(onPage.length).toBe(1);
              expect(onPage[0].edge).toBe("tail");
            } else if (page.index === lastIndex) {
              expect(onPage.length).toBe(1);
              expect(onPage[0].edge).toBe("nose");
            } else {
              expect(onPage.length).toBe(2);
            }
          }
        },
      );

      it.each(BOARD_PRESETS)(
        "$id: page N's tail line and page N+1's nose line share the identical station and the identical label — the mechanism, not a coincidence",
        (preset) => {
          const geometry = buildOutline(preset.outline);
          const layout = computeStripLayout(geometry, paper);
          const lines = stripRegistrationLines(layout, geometry);

          for (let i = 0; i < layout.pages.length - 1; i++) {
            const tailLine = lines.find((line) => line.pageIndex === layout.pages[i].index && line.edge === "tail")!;
            const noseLine = lines.find(
              (line) => line.pageIndex === layout.pages[i + 1].index && line.edge === "nose",
            )!;
            expect(tailLine).toBeDefined();
            expect(noseLine).toBeDefined();
            expect(noseLine.station).toBe(tailLine.station);
            expect(noseLine.label).toBe(tailLine.label);
          }
        },
      );

      it.each(BOARD_PRESETS)("$id: every line's station lies strictly inside (0, geometry.length)", (preset) => {
        const geometry = buildOutline(preset.outline);
        const layout = computeStripLayout(geometry, paper);
        const lines = stripRegistrationLines(layout, geometry);
        for (const line of lines) {
          expect(line.station).toBeGreaterThan(0);
          expect(line.station).toBeLessThan(geometry.length);
        }
      });

      it.each(BOARD_PRESETS)(
        "$id: every line's halfWidth equals sampleOutline at its own station, and its label is built from formatInchesFraction, never a typed string",
        (preset) => {
          const geometry = buildOutline(preset.outline);
          const layout = computeStripLayout(geometry, paper);
          const lines = stripRegistrationLines(layout, geometry);
          for (const line of lines) {
            expect(line.halfWidth).toBe(sampleOutline(geometry, line.station));
            expect(line.label).toBe(
              `${formatInchesFraction(line.station)} from tail — rail ${formatInchesFraction(line.halfWidth)}`,
            );
          }
        },
      );
    });
  }
});

describe("stripMarkSegments", () => {
  for (const paper of PAPERS) {
    describe(paper, () => {
      it.each(BOARD_PRESETS)(
        "$id: a mark's tick appears on every page whose station band contains it, matching markPlacements' own behaviour",
        (preset) => {
          const geometry = buildOutline(preset.outline);
          const layout = computeStripLayout(geometry, paper);
          const marks = computeTemplateMarks(geometry);
          const segments = stripMarkSegments(layout, marks, geometry);

          const markNames = (Object.keys(marks) as (keyof TemplateMarks)[]).filter(
            (name) => marks[name] !== undefined,
          );
          for (const markName of markNames) {
            const station = marks[markName]!;
            const expectedPages = layout.pages
              .filter((page) => station >= page.stationRange[0] && station <= page.stationRange[1])
              .map((page) => page.index)
              .sort((a, b) => a - b);
            const actualPages = segments
              .filter((segment) => segment.mark === markName)
              .map((segment) => segment.pageIndex)
              .sort((a, b) => a - b);
            expect(actualPages).toEqual(expectedPages);
          }
        },
      );

      it.each(BOARD_PRESETS)(
        "$id: every segment's halfWidthRange is clipped to its own page's slid window and is never empty",
        (preset) => {
          const geometry = buildOutline(preset.outline);
          const layout = computeStripLayout(geometry, paper);
          const marks = computeTemplateMarks(geometry);
          const segments = stripMarkSegments(layout, marks, geometry);

          for (const segment of segments) {
            const page = layout.pages[segment.pageIndex];
            expect(segment.halfWidthRange[0]).toBeCloseTo(Math.max(0, page.halfWidthRange[0]), 6);
            expect(segment.halfWidthRange[1]).toBeCloseTo(Math.min(segment.halfWidthExtent, page.halfWidthRange[1]), 6);
            expect(segment.halfWidthRange[1]).toBeGreaterThan(segment.halfWidthRange[0]);
          }
        },
      );

      it.each(BOARD_PRESETS)("$id: halfWidthExtent equals sampleOutline at the mark's own station", (preset) => {
        const geometry = buildOutline(preset.outline);
        const layout = computeStripLayout(geometry, paper);
        const marks = computeTemplateMarks(geometry);
        const segments = stripMarkSegments(layout, marks, geometry);
        for (const segment of segments) {
          expect(segment.halfWidthExtent).toBe(sampleOutline(geometry, segment.station));
        }
      });

      it.each(BOARD_PRESETS)("$id: tailBlock only appears when this tail actually has a squared block", (preset) => {
        const geometry = buildOutline(preset.outline);
        const layout = computeStripLayout(geometry, paper);
        const marks = computeTemplateMarks(geometry);
        const segments = stripMarkSegments(layout, marks, geometry);
        const hasTailBlockSegment = segments.some((segment) => segment.mark === "tailBlock");
        expect(hasTailBlockSegment).toBe(geometry.halfTailBlockWidth > 0);
      });
    });
  }
});

describe("stripLabelRows", () => {
  it("a mark within the interior gap of a page's top edge labels below its tick on that page instead of spilling past the edge, and keeps its default above-the-tick label on the neighbouring page that shares the mark", () => {
    // Built on the pinned Longboard so the case can't drift with the live preset: only the wide
    // point moves, to 3 1/2in forward — where the shaper's 2026-09-14 capture put it — which lands
    // its station 0.3 mm inside one Letter page's top edge and inside the next page's overlap.
    const geometry = buildOutline({ ...pinnedOutline("longboard"), widePointOffset: inchesToMm(3.5) });
    const layout = computeStripLayout(geometry, "letter");
    const marks = computeTemplateMarks(geometry);
    const rows = stripLabelRows(layout, marks, geometry).filter((row) => row.text.startsWith("Wide point"));
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      const page = layout.pages[row.pageIndex];
      expect(row.baselineStation).toBeGreaterThanOrEqual(page.stationRange[0] - TOLERANCE_MM);
      expect(row.baselineStation).toBeLessThanOrEqual(page.stationRange[1] + TOLERANCE_MM);
    }
    const [noseward, tailward] = [...rows].sort((a, b) => a.pageIndex - b.pageIndex);
    expect(noseward.baselineStation).toBeGreaterThan(geometry.widePointStation); // the default: just above its tick
    expect(tailward.baselineStation).toBeLessThan(geometry.widePointStation); // flipped below — above would leave the page
  });

  for (const paper of PAPERS) {
    describe(paper, () => {
      it.each(BOARD_PRESETS)(
        "$id: every registration line and every mark segment produces exactly one row per page",
        (preset) => {
          const geometry = buildOutline(preset.outline);
          const layout = computeStripLayout(geometry, paper);
          const marks = computeTemplateMarks(geometry);
          const lines = stripRegistrationLines(layout, geometry);
          const segments = stripMarkSegments(layout, marks, geometry);
          const rows = stripLabelRows(layout, marks, geometry);

          expect(rows.length).toBe(lines.length + segments.length);
          expect(rows.filter((row) => row.kind === "registration").length).toBe(lines.length);
          expect(rows.filter((row) => row.kind === "mark").length).toBe(segments.length);
        },
      );

      it.each(BOARD_PRESETS)(
        "$id: no two rows on the same page have baseline stations closer than STRIP_LABEL_MIN_SEPARATION_MM",
        (preset) => {
          const geometry = buildOutline(preset.outline);
          const layout = computeStripLayout(geometry, paper);
          const marks = computeTemplateMarks(geometry);
          const rows = stripLabelRows(layout, marks, geometry);

          const byPage = new Map<number, typeof rows>();
          for (const row of rows) {
            const list = byPage.get(row.pageIndex);
            if (list) list.push(row);
            else byPage.set(row.pageIndex, [row]);
          }
          for (const pageRows of byPage.values()) {
            for (let i = 0; i < pageRows.length; i++) {
              for (let j = i + 1; j < pageRows.length; j++) {
                const distance = Math.abs(pageRows[i].baselineStation - pageRows[j].baselineStation);
                expect(distance).toBeGreaterThanOrEqual(STRIP_LABEL_MIN_SEPARATION_MM - TOLERANCE_MM);
              }
            }
          }
        },
      );

      it.each(BOARD_PRESETS)("$id: every row's baseline station lies inside its own page's stationRange", (preset) => {
        const geometry = buildOutline(preset.outline);
        const layout = computeStripLayout(geometry, paper);
        const marks = computeTemplateMarks(geometry);
        const rows = stripLabelRows(layout, marks, geometry);
        for (const row of rows) {
          const page = layout.pages[row.pageIndex];
          expect(row.baselineStation).toBeGreaterThanOrEqual(page.stationRange[0] - TOLERANCE_MM);
          expect(row.baselineStation).toBeLessThanOrEqual(page.stationRange[1] + TOLERANCE_MM);
        }
      });

      it.each(BOARD_PRESETS)(
        "$id: no registration row was moved — its baseline equals its own line's station offset by the fixed interior gap, with no de-collision nudge",
        (preset) => {
          const geometry = buildOutline(preset.outline);
          const layout = computeStripLayout(geometry, paper);
          const marks = computeTemplateMarks(geometry);
          const lines = stripRegistrationLines(layout, geometry);
          const rows = stripLabelRows(layout, marks, geometry);

          for (const line of lines) {
            const row = rows.find(
              (r) => r.kind === "registration" && r.pageIndex === line.pageIndex && r.text === line.label,
            )!;
            expect(row).toBeDefined();
            const expectedBaseline =
              line.edge === "nose" ? line.station - STRIP_LABEL_INTERIOR_GAP_MM : line.station + STRIP_LABEL_INTERIOR_GAP_MM;
            expect(row.baselineStation).toBeCloseTo(expectedBaseline, 6);
          }
        },
      );
    });
  }

  it("a mark placed within 1mm of a registration line's own station moves the MARK, leaving the registration row's baseline unchanged", () => {
    const preset = BOARD_PRESETS[3]; // longboard — the longest board, the most pages to pick a boundary from
    const geometry = buildOutline(preset.outline);
    const layout = computeStripLayout(geometry, "letter");
    const lines = stripRegistrationLines(layout, geometry);
    const targetLine = lines[0];

    const marks = computeTemplateMarks(geometry);
    const constructedMarks: TemplateMarks = { ...marks, center: mm(targetLine.station + 0.5) };

    const rows = stripLabelRows(layout, constructedMarks, geometry);
    const registrationRow = rows.find(
      (row) => row.kind === "registration" && row.pageIndex === targetLine.pageIndex && row.text === targetLine.label,
    )!;
    expect(registrationRow).toBeDefined();
    const expectedRegistrationBaseline =
      targetLine.edge === "nose"
        ? targetLine.station - STRIP_LABEL_INTERIOR_GAP_MM
        : targetLine.station + STRIP_LABEL_INTERIOR_GAP_MM;
    expect(registrationRow.baselineStation).toBeCloseTo(expectedRegistrationBaseline, 6);

    const centerRow = rows.find(
      (row) => row.kind === "mark" && row.pageIndex === targetLine.pageIndex && row.text.startsWith("Center"),
    );
    expect(centerRow).toBeDefined();

    // The mark's own DEFAULT position ("just above its tick") would collide with the pinned
    // registration row we constructed it to sit within 1mm of — confirm it moved off that default
    // rather than reading on top of the registration row.
    const defaultBaseline = constructedMarks.center + STRIP_LABEL_INTERIOR_GAP_MM;
    expect(centerRow!.baselineStation).not.toBeCloseTo(defaultBaseline, 6);
    expect(Math.abs(centerRow!.baselineStation - registrationRow.baselineStation)).toBeGreaterThanOrEqual(
      STRIP_LABEL_MIN_SEPARATION_MM - TOLERANCE_MM,
    );
  });
});

/**
 * 07-02 Task 1: proves the units channel reaches the Paper Saver's own registration lines without
 * disturbing the frozen pins above. A call with no third/fourth argument (or an explicit
 * `"imperial"` one) must reproduce today's byte-identical label; a `"metric"` call must differ
 * ONLY in the `label`/`text` fields — every station, half-width, page index, edge and (for
 * `stripLabelRows`) `baselineStation` is identical between the two systems.
 */
describe("stripRegistrationLines / stripLabelRows read the chosen units system (07-02 D-03)", () => {
  it.each(BOARD_PRESETS)(
    '$id: stripRegistrationLines called with no third argument produces the same labels as calling it with "imperial" explicitly',
    (preset) => {
      const geometry = buildOutline(preset.outline);
      for (const paper of PAPERS) {
        const layout = computeStripLayout(geometry, paper);
        const defaulted = stripRegistrationLines(layout, geometry);
        const explicit = stripRegistrationLines(layout, geometry, "imperial");
        expect(defaulted.map((l) => l.label)).toEqual(explicit.map((l) => l.label));
      }
    },
  );

  it.each(BOARD_PRESETS)(
    '$id: stripRegistrationLines("metric") and stripRegistrationLines("imperial") agree on every field except label',
    (preset) => {
      const geometry = buildOutline(preset.outline);
      for (const paper of PAPERS) {
        const layout = computeStripLayout(geometry, paper);
        const metric = stripRegistrationLines(layout, geometry, "metric");
        const imperial = stripRegistrationLines(layout, geometry, "imperial");
        expect(metric.length).toBe(imperial.length);
        for (let i = 0; i < metric.length; i++) {
          expect(metric[i].pageIndex).toBe(imperial[i].pageIndex);
          expect(metric[i].station).toBe(imperial[i].station);
          expect(metric[i].edge).toBe(imperial[i].edge);
          expect(metric[i].halfWidth).toBe(imperial[i].halfWidth);
        }
      }
    },
  );

  it.each(BOARD_PRESETS)(
    "$id: a metric registration label reads whole millimetres on both sides, built from formatMark (D-03), never a hand-typed number",
    (preset) => {
      const geometry = buildOutline(preset.outline);
      for (const paper of PAPERS) {
        const layout = computeStripLayout(geometry, paper);
        const lines = stripRegistrationLines(layout, geometry, "metric");
        expect(lines.length).toBeGreaterThan(0);
        for (const line of lines) {
          expect(line.label).toBe(
            `${formatMark(line.station, "metric")} from tail — rail ${formatMark(line.halfWidth, "metric")}`,
          );
        }
      }
    },
  );

  it.each(BOARD_PRESETS)(
    '$id: stripLabelRows\' baselineStation, pageIndex and kind sequences are identical between "imperial" and "metric" — only text differs',
    (preset) => {
      const geometry = buildOutline(preset.outline);
      const marks = computeTemplateMarks(geometry);
      for (const paper of PAPERS) {
        const layout = computeStripLayout(geometry, paper);
        const imperial = stripLabelRows(layout, marks, geometry, "imperial");
        const metric = stripLabelRows(layout, marks, geometry, "metric");
        expect(metric.map((r) => r.baselineStation)).toEqual(imperial.map((r) => r.baselineStation));
        expect(metric.map((r) => r.pageIndex)).toEqual(imperial.map((r) => r.pageIndex));
        expect(metric.map((r) => r.kind)).toEqual(imperial.map((r) => r.kind));
      }
    },
  );
});

/** Every strip furniture rectangle is checked against ITS OWN page — a page-aware replacement for
 * the old page-0-only rectangle helper below (quick task 260902-kon: the name block can now land
 * on a page other than the scale square's). */
function pageRectContains(
  page: { stationRange: readonly [number, number]; halfWidthRange: readonly [number, number] },
  placement: StripFurniturePlacement,
  width: number,
  height: number,
): void {
  expect(placement.halfWidthStart).toBeGreaterThanOrEqual(page.halfWidthRange[0] - TOLERANCE_MM);
  expect(placement.halfWidthStart + width).toBeLessThanOrEqual(page.halfWidthRange[1] + TOLERANCE_MM);
  expect(placement.topStation - height).toBeGreaterThanOrEqual(page.stationRange[0] - TOLERANCE_MM);
  expect(placement.topStation).toBeLessThanOrEqual(page.stationRange[1] + TOLERANCE_MM);
}

describe("stripFurniture", () => {
  const SIZES = {
    scaleSquareMm: inchesToMm(2),
    nameBoxWidthMm: NAME_BOX_WIDTH_MM,
    nameBoxHeightMm: NAME_BOX_HEIGHT_MM,
  };
  const SCALE_SQUARE_FULL_HEIGHT_MM = SIZES.scaleSquareMm + 6; // matches the drawing module's own caption reserve

  for (const paper of PAPERS) {
    describe(paper, () => {
      it.each(BOARD_PRESETS)(
        "$id: the scale square's arithmetic is untouched — pageIndex 0, anchored to page 0's own printable top-right corner",
        (preset) => {
          const geometry = buildOutline(preset.outline);
          const layout = computeStripLayout(geometry, paper);
          const marks = computeTemplateMarks(geometry);
          const labelRows = stripLabelRows(layout, marks, geometry);
          const furniture = stripFurniture(layout, geometry, labelRows, SIZES);
          const page0 = layout.pages[0];

          expect(furniture.scaleSquare.pageIndex).toBe(0);
          expect(furniture.scaleSquare.topStation).toBeCloseTo(page0.stationRange[1], 6);
          expect(furniture.scaleSquare.halfWidthStart).toBeCloseTo(page0.halfWidthRange[1] - SIZES.scaleSquareMm, 6);
        },
      );

      it.each(BOARD_PRESETS)(
        "$id: the scale square is fully inside page 0's own printable rectangle, entirely outboard of the outline",
        (preset) => {
          const geometry = buildOutline(preset.outline);
          const layout = computeStripLayout(geometry, paper);
          const marks = computeTemplateMarks(geometry);
          const labelRows = stripLabelRows(layout, marks, geometry);
          const furniture = stripFurniture(layout, geometry, labelRows, SIZES);
          const page0 = layout.pages[0];

          pageRectContains(page0, furniture.scaleSquare, SIZES.scaleSquareMm, SCALE_SQUARE_FULL_HEIGHT_MM);

          const bottom = furniture.scaleSquare.topStation - SCALE_SQUARE_FULL_HEIGHT_MM;
          for (let station = bottom; station <= furniture.scaleSquare.topStation; station += 5) {
            expect(sampleOutline(geometry, mm(station))).toBeLessThan(furniture.scaleSquare.halfWidthStart);
          }
        },
      );

      it.each(BOARD_PRESETS)(
        "$id: the name block's left edge sits NAME_BOX_CLEARANCE_MM off the stringer, and the outline's minimum half-width over its whole height reaches clearance + box width + clearance (quick task 260903-18d: the second clearance term is the curve-side gap)",
        (preset) => {
          const geometry = buildOutline(preset.outline);
          const layout = computeStripLayout(geometry, paper);
          const marks = computeTemplateMarks(geometry);
          const labelRows = stripLabelRows(layout, marks, geometry);
          const furniture = stripFurniture(layout, geometry, labelRows, SIZES);
          const { nameBlock } = furniture;
          const page = layout.pages[nameBlock.pageIndex];

          const expectedLeftEdge = Math.max(0, page.halfWidthRange[0]) + NAME_BOX_CLEARANCE_MM;
          expect(nameBlock.halfWidthStart).toBeCloseTo(expectedLeftEdge, 6);

          const bottom = nameBlock.topStation - SIZES.nameBoxHeightMm;
          const requiredHalfWidth = nameBlock.halfWidthStart + SIZES.nameBoxWidthMm + NAME_BOX_CLEARANCE_MM;
          const step = 1;
          let minHalfWidth = Infinity;
          for (let station = bottom; station <= nameBlock.topStation; station += step) {
            minHalfWidth = Math.min(minHalfWidth, sampleOutline(geometry, mm(station)));
          }
          expect(minHalfWidth).toBeGreaterThanOrEqual(requiredHalfWidth - TOLERANCE_MM);
        },
      );

      it.each(BOARD_PRESETS)(
        "$id: the outline curve clears the block's outboard (curve-side) edge by at least NAME_BOX_CLEARANCE_MM over the block's whole station span — the founder's requirement, asserted directly rather than merely implied by containment (quick task 260903-18d)",
        (preset) => {
          const geometry = buildOutline(preset.outline);
          const layout = computeStripLayout(geometry, paper);
          const marks = computeTemplateMarks(geometry);
          const labelRows = stripLabelRows(layout, marks, geometry);
          const furniture = stripFurniture(layout, geometry, labelRows, SIZES);
          const { nameBlock } = furniture;
          const bottom = nameBlock.topStation - SIZES.nameBoxHeightMm;
          const blockRightEdge = nameBlock.halfWidthStart + SIZES.nameBoxWidthMm;

          const step = 1;
          let minHalfWidth = Infinity;
          for (let station = bottom; station <= nameBlock.topStation; station += step) {
            minHalfWidth = Math.min(minHalfWidth, sampleOutline(geometry, mm(station)));
          }
          minHalfWidth = Math.min(minHalfWidth, sampleOutline(geometry, mm(nameBlock.topStation)));

          expect(minHalfWidth - blockRightEdge).toBeGreaterThanOrEqual(NAME_BOX_CLEARANCE_MM - TOLERANCE_MM);
        },
      );

      it.each(BOARD_PRESETS)(
        "$id: the name block's station band clears every label row on its own page by STRIP_FURNITURE_ROW_GAP_MM, and the numeral's own station by STRIP_FURNITURE_NUMERAL_GAP_MM",
        (preset) => {
          const geometry = buildOutline(preset.outline);
          const layout = computeStripLayout(geometry, paper);
          const marks = computeTemplateMarks(geometry);
          const labelRows = stripLabelRows(layout, marks, geometry);
          const furniture = stripFurniture(layout, geometry, labelRows, SIZES);
          const { nameBlock } = furniture;
          const page = layout.pages[nameBlock.pageIndex];
          const bottom = nameBlock.topStation - SIZES.nameBoxHeightMm;

          for (const row of labelRows.filter((r) => r.pageIndex === nameBlock.pageIndex)) {
            const distance = Math.min(
              Math.abs(nameBlock.topStation - row.baselineStation),
              Math.abs(bottom - row.baselineStation),
            );
            const bandCrossesRow = row.baselineStation > bottom && row.baselineStation < nameBlock.topStation;
            if (!bandCrossesRow) {
              expect(distance).toBeGreaterThanOrEqual(STRIP_FURNITURE_ROW_GAP_MM - TOLERANCE_MM);
            }
          }

          const numeralDistance = Math.min(
            Math.abs(nameBlock.topStation - page.pageNumberStation),
            Math.abs(bottom - page.pageNumberStation),
          );
          const bandCrossesNumeral = page.pageNumberStation > bottom && page.pageNumberStation < nameBlock.topStation;
          if (!bandCrossesNumeral) {
            expect(numeralDistance).toBeGreaterThanOrEqual(STRIP_FURNITURE_NUMERAL_GAP_MM - TOLERANCE_MM);
          } else {
            // A band that CONTAINS the numeral's station is never valid — the exclusion always
            // rejects it, so this branch should be unreachable for any preset.
            expect(bandCrossesNumeral).toBe(false);
          }
        },
      );

      it.each(BOARD_PRESETS)(
        "$id: the name block's station band lies inside its own page's searchable range — clear of the shared overlap band on any edge that borders a neighbouring page",
        (preset) => {
          const geometry = buildOutline(preset.outline);
          const layout = computeStripLayout(geometry, paper);
          const marks = computeTemplateMarks(geometry);
          const labelRows = stripLabelRows(layout, marks, geometry);
          const furniture = stripFurniture(layout, geometry, labelRows, SIZES);
          const { nameBlock } = furniture;
          const page = layout.pages[nameBlock.pageIndex];
          const bottom = nameBlock.topStation - SIZES.nameBoxHeightMm;

          const hasNosewardNeighbor = page.index > 0;
          const hasTailwardNeighbor = page.index < layout.pages.length - 1;
          const floor = page.stationRange[0] + (hasTailwardNeighbor ? layout.overlap : 0);
          const ceiling = Math.min(page.stationRange[1] - (hasNosewardNeighbor ? layout.overlap : 0), geometry.length);

          expect(bottom).toBeGreaterThanOrEqual(floor - TOLERANCE_MM);
          expect(nameBlock.topStation).toBeLessThanOrEqual(ceiling + TOLERANCE_MM);
        },
      );

      it.each(BOARD_PRESETS)("$id: every preset lands on page 1 (pageIndex 0)", (preset) => {
        const geometry = buildOutline(preset.outline);
        const layout = computeStripLayout(geometry, paper);
        const marks = computeTemplateMarks(geometry);
        const labelRows = stripLabelRows(layout, marks, geometry);
        const furniture = stripFurniture(layout, geometry, labelRows, SIZES);
        expect(furniture.nameBlock.pageIndex).toBe(0);
      });

      it.each(BOARD_PRESETS)(
        "$id: when the scale square and the name block share a page, their drawn rectangles do not overlap",
        (preset) => {
          const geometry = buildOutline(preset.outline);
          const layout = computeStripLayout(geometry, paper);
          const marks = computeTemplateMarks(geometry);
          const labelRows = stripLabelRows(layout, marks, geometry);
          const furniture = stripFurniture(layout, geometry, labelRows, SIZES);
          if (furniture.scaleSquare.pageIndex !== furniture.nameBlock.pageIndex) return; // different pages, nothing to check

          const scaleLeft = furniture.scaleSquare.halfWidthStart;
          const scaleRight = scaleLeft + SIZES.scaleSquareMm;
          const scaleBottom = furniture.scaleSquare.topStation - SCALE_SQUARE_FULL_HEIGHT_MM;
          const scaleTop = furniture.scaleSquare.topStation;

          const nameLeft = furniture.nameBlock.halfWidthStart;
          const nameRight = nameLeft + SIZES.nameBoxWidthMm;
          const nameBottom = furniture.nameBlock.topStation - SIZES.nameBoxHeightMm;
          const nameTop = furniture.nameBlock.topStation;

          const overlaps =
            scaleLeft < nameRight && scaleRight > nameLeft && scaleBottom < nameTop && scaleTop > nameBottom;
          expect(overlaps).toBe(false);
        },
      );

      it.each(BOARD_PRESETS)(
        "$id: both pieces of furniture are fully inside their own page's printable rectangle",
        (preset) => {
          const geometry = buildOutline(preset.outline);
          const layout = computeStripLayout(geometry, paper);
          const marks = computeTemplateMarks(geometry);
          const labelRows = stripLabelRows(layout, marks, geometry);
          const furniture = stripFurniture(layout, geometry, labelRows, SIZES);

          pageRectContains(
            layout.pages[furniture.scaleSquare.pageIndex],
            furniture.scaleSquare,
            SIZES.scaleSquareMm,
            SCALE_SQUARE_FULL_HEIGHT_MM,
          );
          pageRectContains(
            layout.pages[furniture.nameBlock.pageIndex],
            furniture.nameBlock,
            SIZES.nameBoxWidthMm,
            SIZES.nameBoxHeightMm,
          );
        },
      );
    });
  }

  it("midlength/letter: the name block is pushed below the numeral's own station rather than the naive first-fitting band", () => {
    // The pinned Mid-length outline is the worked example that produces this collision; the live
    // preset was recaptured on 2026-09-14 and no longer does.
    const geometry = buildOutline(pinnedOutline("midlength"));
    const layout = computeStripLayout(geometry, "letter");
    const marks = computeTemplateMarks(geometry);
    const labelRows = stripLabelRows(layout, marks, geometry);
    const furniture = stripFurniture(layout, geometry, labelRows, SIZES);
    const { nameBlock } = furniture;
    const page = layout.pages[nameBlock.pageIndex];

    // The naive first-fitting band (containment only, no furniture clearance) is what Tier 2 would
    // find — derive it directly to prove the real Tier-1 answer moved off it because of the numeral.
    // requiredHalfWidth mirrors scanPagesForNameBlock's own two-sided formula (quick task
    // 260903-18d): the box's left edge, its width, and a second clearanceMm past its outboard edge.
    const requiredHalfWidth =
      Math.max(0, page.halfWidthRange[0]) + NAME_BOX_CLEARANCE_MM + SIZES.nameBoxWidthMm + NAME_BOX_CLEARANCE_MM;
    const hasNosewardNeighbor = page.index > 0;
    const hasTailwardNeighbor = page.index < layout.pages.length - 1;
    const floor = page.stationRange[0] + (hasTailwardNeighbor ? layout.overlap : 0);
    const ceiling = Math.min(page.stationRange[1] - (hasNosewardNeighbor ? layout.overlap : 0), geometry.length);

    let naiveTop: number | undefined;
    for (let candidate = ceiling; candidate - SIZES.nameBoxHeightMm >= floor; candidate -= 1) {
      const bottom = candidate - SIZES.nameBoxHeightMm;
      let min = Infinity;
      for (let station = bottom; station <= candidate; station += 1) {
        min = Math.min(min, sampleOutline(geometry, mm(station)));
      }
      if (min >= requiredHalfWidth) {
        naiveTop = candidate;
        break;
      }
    }
    expect(naiveTop).toBeDefined();

    // The naive band collides with the numeral's own station — confirm the real placement moved off it.
    const naiveBottom = naiveTop! - SIZES.nameBoxHeightMm;
    const naiveCollidesWithNumeral =
      page.pageNumberStation >= naiveBottom - STRIP_FURNITURE_NUMERAL_GAP_MM &&
      page.pageNumberStation <= naiveTop! + STRIP_FURNITURE_NUMERAL_GAP_MM;
    expect(naiveCollidesWithNumeral).toBe(true);
    expect(nameBlock.topStation).not.toBeCloseTo(naiveTop!, 6);
    expect(nameBlock.topStation).toBeLessThan(naiveTop!);
  });

  /** A legal, in-range spec a real shaper could draw with the outline editor's own sliders — every
   * one of the four overridden fields sits at its own legal extreme (`BOARD_LENGTH_RANGE_IN.max`,
   * `WIDEPOINT_WIDTH_RANGE_IN.min`, the nose angle slider's own 35deg floor, 0% nose fullness), not
   * a hand-fabricated `OutlineGeometry`. This matters because the narrow-nose fallback this task
   * adds is reachable by a real user's board, not a defensive branch nobody can trigger. */
  function buildNeedleNoseGeometry() {
    return buildOutline({
      ...BOARD_PRESETS[0].outline,
      length: inchesToMm(BOARD_LENGTH_RANGE_IN.max),
      widePointWidth: inchesToMm(WIDEPOINT_WIDTH_RANGE_IN.min),
      noseAngle: degrees(35),
      noseFullness: 0,
    });
  }

  for (const paper of PAPERS) {
    it(`needle-nose (${paper}): page 0 genuinely cannot hold the block — no band on page 0 reaches the required half-width over the box's own height`, () => {
      const geometry = buildNeedleNoseGeometry();
      const layout = computeStripLayout(geometry, paper);
      const page0 = layout.pages[0];

      const leftEdge = Math.max(0, page0.halfWidthRange[0]) + NAME_BOX_CLEARANCE_MM;
      const requiredHalfWidth = leftEdge + SIZES.nameBoxWidthMm + NAME_BOX_CLEARANCE_MM;
      const hasTailwardNeighbor = layout.pages.length > 1;
      const floor = page0.stationRange[0] + (hasTailwardNeighbor ? layout.overlap : 0);
      const ceiling = Math.min(page0.stationRange[1], geometry.length);

      let anyFits = false;
      for (let candidate = ceiling; candidate - SIZES.nameBoxHeightMm >= floor; candidate -= 1) {
        const bottom = candidate - SIZES.nameBoxHeightMm;
        let min = Infinity;
        for (let station = bottom; station <= candidate; station += 1) {
          min = Math.min(min, sampleOutline(geometry, mm(station)));
        }
        if (min >= requiredHalfWidth) {
          anyFits = true;
          break;
        }
      }
      expect(anyFits).toBe(false);
    });

    it(`needle-nose (${paper}): the block lands on a later page, not 0, still inside the outline and at the same 4mm stringer clearance — every page before it genuinely cannot hold the block (quick task 260903-18d: the wider rule can push the landing page further than it did before)`, () => {
      const geometry = buildNeedleNoseGeometry();
      const layout = computeStripLayout(geometry, paper);
      const marks = computeTemplateMarks(geometry);
      const labelRows = stripLabelRows(layout, marks, geometry);
      const furniture = stripFurniture(layout, geometry, labelRows, SIZES);
      const { nameBlock } = furniture;

      // Under the old, stringer-only rule this always landed on page index 1. The wider rule is
      // expected to push that landing page further on at least one paper size — assert the
      // property the literal page number was standing in for, not the number itself.
      expect(nameBlock.pageIndex).toBeGreaterThan(0);

      // Every page BEFORE the one it actually landed on genuinely cannot hold the block — the same
      // scan the sibling "page 0 genuinely cannot hold it" test above performs, generalised to a
      // loop over every earlier page.
      for (let earlierIndex = 0; earlierIndex < nameBlock.pageIndex; earlierIndex++) {
        const earlierPage = layout.pages[earlierIndex];
        const earlierLeftEdge = Math.max(0, earlierPage.halfWidthRange[0]) + NAME_BOX_CLEARANCE_MM;
        const earlierRequiredHalfWidth = earlierLeftEdge + SIZES.nameBoxWidthMm + NAME_BOX_CLEARANCE_MM;
        const hasNosewardNeighbor = earlierIndex > 0;
        const hasTailwardNeighbor = earlierIndex < layout.pages.length - 1;
        const earlierFloor = earlierPage.stationRange[0] + (hasTailwardNeighbor ? layout.overlap : 0);
        const earlierCeiling = Math.min(
          earlierPage.stationRange[1] - (hasNosewardNeighbor ? layout.overlap : 0),
          geometry.length,
        );

        let anyFitsOnEarlierPage = false;
        for (
          let candidate = earlierCeiling;
          candidate - SIZES.nameBoxHeightMm >= earlierFloor;
          candidate -= 1
        ) {
          const bottom = candidate - SIZES.nameBoxHeightMm;
          let min = Infinity;
          for (let station = bottom; station <= candidate; station += 1) {
            min = Math.min(min, sampleOutline(geometry, mm(station)));
          }
          if (min >= earlierRequiredHalfWidth) {
            anyFitsOnEarlierPage = true;
            break;
          }
        }
        expect(anyFitsOnEarlierPage).toBe(false);
      }

      const page = layout.pages[nameBlock.pageIndex];
      // The inboard (stringer-side) edge keeps its own formula regardless of which page the block
      // ultimately lands on.
      const expectedLeftEdge = Math.max(0, page.halfWidthRange[0]) + NAME_BOX_CLEARANCE_MM;
      expect(nameBlock.halfWidthStart).toBeCloseTo(expectedLeftEdge, 6);

      const bottom = nameBlock.topStation - SIZES.nameBoxHeightMm;
      const requiredHalfWidth = nameBlock.halfWidthStart + SIZES.nameBoxWidthMm + NAME_BOX_CLEARANCE_MM;
      let minHalfWidth = Infinity;
      for (let station = bottom; station <= nameBlock.topStation; station += 1) {
        minHalfWidth = Math.min(minHalfWidth, sampleOutline(geometry, mm(station)));
      }
      expect(minHalfWidth).toBeGreaterThanOrEqual(requiredHalfWidth - TOLERANCE_MM);

      // Never buys its fit outboard, and never at a page other than the printable pages that
      // actually exist.
      expect(nameBlock.pageIndex).toBeGreaterThanOrEqual(0);
      expect(nameBlock.pageIndex).toBeLessThan(page ? layout.pages.length : -1);
    });
  }

  it("every preset at both papers: the name block lands inside the outline, clear of label rows, clear of the numeral, and clear of the overlap bands — recorded per page and station band", () => {
    for (const paper of PAPERS) {
      for (const preset of BOARD_PRESETS) {
        const geometry = buildOutline(preset.outline);
        const layout = computeStripLayout(geometry, paper);
        const marks = computeTemplateMarks(geometry);
        const labelRows = stripLabelRows(layout, marks, geometry);
        const furniture = stripFurniture(layout, geometry, labelRows, SIZES);
        const { nameBlock } = furniture;
        const page = layout.pages[nameBlock.pageIndex];
        const bottom = nameBlock.topStation - SIZES.nameBoxHeightMm;

        // Inside the outline over the box's own height, with clearanceMm reserved past the box's
        // outboard edge as well as its inboard one (quick task 260903-18d).
        const requiredHalfWidth = nameBlock.halfWidthStart + SIZES.nameBoxWidthMm + NAME_BOX_CLEARANCE_MM;
        let minHalfWidth = Infinity;
        for (let station = bottom; station <= nameBlock.topStation; station += 1) {
          minHalfWidth = Math.min(minHalfWidth, sampleOutline(geometry, mm(station)));
        }
        expect(minHalfWidth).toBeGreaterThanOrEqual(requiredHalfWidth - TOLERANCE_MM);

        // Clear of the overlap band on any edge that borders a neighbouring page.
        const hasNosewardNeighbor = page.index > 0;
        const hasTailwardNeighbor = page.index < layout.pages.length - 1;
        const floor = page.stationRange[0] + (hasTailwardNeighbor ? layout.overlap : 0);
        const ceiling = Math.min(page.stationRange[1] - (hasNosewardNeighbor ? layout.overlap : 0), geometry.length);
        expect(bottom).toBeGreaterThanOrEqual(floor - TOLERANCE_MM);
        expect(nameBlock.topStation).toBeLessThanOrEqual(ceiling + TOLERANCE_MM);

        // Clear of every label row on its own page by the row gap, and of the numeral by the numeral gap.
        for (const row of labelRows.filter((r) => r.pageIndex === nameBlock.pageIndex)) {
          const clearsAbove = nameBlock.topStation <= row.baselineStation - STRIP_FURNITURE_ROW_GAP_MM;
          const clearsBelow = bottom >= row.baselineStation + STRIP_FURNITURE_ROW_GAP_MM;
          expect(clearsAbove || clearsBelow).toBe(true);
        }
        const clearsNumeralAbove = nameBlock.topStation <= page.pageNumberStation - STRIP_FURNITURE_NUMERAL_GAP_MM;
        const clearsNumeralBelow = bottom >= page.pageNumberStation + STRIP_FURNITURE_NUMERAL_GAP_MM;
        expect(clearsNumeralAbove || clearsNumeralBelow).toBe(true);
      }
    }
  });
});

/**
 * `howToBoxPlacement` tests (quick task 260903-fqv — the rail curve was running through the how-to
 * instruction box on page 1's nose page for a wide-nosed board). Every expected value below is
 * derived — from `sampleOutline`, from the layout's own numbers (`templatePageBoxes`,
 * `nameBlockPlacement`), or from arithmetic over named constants — never a millimetre figure read
 * back out of what the new code printed (CLAUDE.md Rule 1). The how-to box's own size (70mm wide,
 * 46mm tall — every preset's real drawn size, a planning fact recorded in
 * `260903-fqv-probe-measurements.txt`) is a TEST INPUT here, not an expected value, so it may be a
 * plain number; the outboard candidate itself is still derived from `templatePageBoxes(layout)[0]`
 * exactly the way `components/template/build-template-pdf.ts`'s own `howToBoxRect` computes it,
 * never a hand-typed half-width.
 */
describe("howToBoxPlacement", () => {
  const HOWTO_BOX_WIDTH_MM = 70;
  const HOWTO_BOX_HEIGHT_MM = 46;
  // Mirrors build-template-pdf.ts's own SCALE_SQUARE_MM / HOWTO_BOX_TOP_GAP_MM — used only to
  // derive the outboard candidate the same way the drawing module does, never asserted on
  // directly.
  const CANDIDATE_SCALE_SQUARE_MM = inchesToMm(2);
  const CANDIDATE_HOWTO_BOX_TOP_GAP_MM = 8;

  const WIDE_VARIANTS = [
    {
      id: "widest-shortboard",
      outline: { ...BOARD_PRESETS[0].outline, widePointWidth: inchesToMm(WIDEPOINT_WIDTH_RANGE_IN.max) },
    },
    {
      id: "widest-longboard",
      outline: { ...BOARD_PRESETS[3].outline, widePointWidth: inchesToMm(WIDEPOINT_WIDTH_RANGE_IN.max) },
    },
    {
      id: "fullnose-longboard",
      outline: { ...BOARD_PRESETS[3].outline, noseFullness: 100 },
    },
  ];

  const ALL_CASES = [...BOARD_PRESETS.map((preset) => ({ id: preset.id, outline: preset.outline })), ...WIDE_VARIANTS];
  // The planning facts below were measured on the presets as they were at planning time — the
  // pinned outlines, with the three wide variants rebuilt on the same base — never the live
  // presets, which are shaper-tuned data.
  const PLANNING_CASES = [
    ...PINNED_PRESET_OUTLINES.map(({ id, outline }) => ({ id, outline })),
    {
      id: "widest-shortboard",
      outline: { ...pinnedOutline("shortboard"), widePointWidth: inchesToMm(WIDEPOINT_WIDTH_RANGE_IN.max) },
    },
    {
      id: "widest-longboard",
      outline: { ...pinnedOutline("longboard"), widePointWidth: inchesToMm(WIDEPOINT_WIDTH_RANGE_IN.max) },
    },
    { id: "fullnose-longboard", outline: { ...pinnedOutline("longboard"), noseFullness: 100 } },
  ];

  function outboardCandidate(layout: TemplateLayout): { topStation: number; halfWidthStart: number } {
    const box = templatePageBoxes(layout)[0];
    return {
      topStation: box.stationRange[1] - CANDIDATE_SCALE_SQUARE_MM - CANDIDATE_HOWTO_BOX_TOP_GAP_MM,
      halfWidthStart: box.halfWidthRange[1] - HOWTO_BOX_WIDTH_MM,
    };
  }

  for (const paper of PAPERS) {
    describe(paper, () => {
      it.each(ALL_CASES)(
        "$id: position agrees with the geometry — outboard exactly when the candidate's own curve-side clearance is at least NAME_BOX_CLEARANCE_MM",
        ({ outline }) => {
          const geometry = buildOutline(outline);
          const layout = computeTemplateLayout(geometry, paper);
          const nameBlock = nameBlockPlacement(layout, geometry);
          const candidate = outboardCandidate(layout);

          const step = 1;
          const bottom = candidate.topStation - HOWTO_BOX_HEIGHT_MM;
          let maxHalfWidth = -Infinity;
          for (let station = bottom; station <= candidate.topStation; station += step) {
            maxHalfWidth = Math.max(maxHalfWidth, sampleOutline(geometry, mm(station)));
          }
          maxHalfWidth = Math.max(maxHalfWidth, sampleOutline(geometry, mm(candidate.topStation)));
          const outboardClearance = candidate.halfWidthStart - maxHalfWidth;
          const expectedPosition = outboardClearance >= NAME_BOX_CLEARANCE_MM ? "outboard" : "interior";

          const placement = howToBoxPlacement(
            layout,
            geometry,
            candidate,
            HOWTO_BOX_WIDTH_MM,
            HOWTO_BOX_HEIGHT_MM,
            nameBlock,
            NAME_BOX_HEIGHT_MM,
          );

          expect(placement.position).toBe(expectedPosition);
        },
      );

      it.each(ALL_CASES)(
        "$id: when outboard, the returned placement equals the candidate field-for-field",
        ({ outline }) => {
          const geometry = buildOutline(outline);
          const layout = computeTemplateLayout(geometry, paper);
          const nameBlock = nameBlockPlacement(layout, geometry);
          const candidate = outboardCandidate(layout);

          const placement = howToBoxPlacement(
            layout,
            geometry,
            candidate,
            HOWTO_BOX_WIDTH_MM,
            HOWTO_BOX_HEIGHT_MM,
            nameBlock,
            NAME_BOX_HEIGHT_MM,
          );

          if (placement.position !== "outboard") return; // covered by the interior test below

          expect(placement.pageIndex).toBe(0);
          expect(placement.topStation).toBe(candidate.topStation);
          expect(placement.halfWidthStart).toBe(candidate.halfWidthStart);
        },
      );

      it.each(ALL_CASES)(
        "$id: when interior, halfWidthStart is NAME_BOX_CLEARANCE_MM, the box clears the curve by NAME_BOX_CLEARANCE_MM over its whole span, its bottom is at or above the search floor, and its top is at or below the name block's bottom minus NAME_BOX_CLEARANCE_MM",
        ({ outline }) => {
          const geometry = buildOutline(outline);
          const layout = computeTemplateLayout(geometry, paper);
          const nameBlock = nameBlockPlacement(layout, geometry);
          const candidate = outboardCandidate(layout);

          const placement = howToBoxPlacement(
            layout,
            geometry,
            candidate,
            HOWTO_BOX_WIDTH_MM,
            HOWTO_BOX_HEIGHT_MM,
            nameBlock,
            NAME_BOX_HEIGHT_MM,
          );

          if (placement.position !== "interior") return; // covered by the outboard test above

          expect(placement.halfWidthStart).toBe(NAME_BOX_CLEARANCE_MM);

          const bottom = placement.topStation - HOWTO_BOX_HEIGHT_MM;
          const requiredHalfWidth = NAME_BOX_CLEARANCE_MM + HOWTO_BOX_WIDTH_MM + NAME_BOX_CLEARANCE_MM;
          const step = 1;
          let minHalfWidth = Infinity;
          for (let station = bottom; station <= placement.topStation; station += step) {
            minHalfWidth = Math.min(minHalfWidth, sampleOutline(geometry, mm(station)));
          }
          minHalfWidth = Math.min(minHalfWidth, sampleOutline(geometry, mm(placement.topStation)));
          expect(minHalfWidth).toBeGreaterThanOrEqual(requiredHalfWidth - TOLERANCE_MM);

          const page0 = layout.pages[0];
          const overlapReserve = layout.rows > 1 ? layout.overlap : 0;
          const searchFloor = page0.stationRange[0] + overlapReserve;
          expect(bottom).toBeGreaterThanOrEqual(searchFloor - TOLERANCE_MM);

          const interiorCeiling = nameBlock.topStation - NAME_BOX_HEIGHT_MM - NAME_BOX_CLEARANCE_MM;
          expect(placement.topStation).toBeLessThanOrEqual(interiorCeiling + TOLERANCE_MM);
        },
      );
    });
  }

  it(
    "derived outcome matches the planning facts: shortboard, midlength and the widest shortboard stay outboard; fish, longboard, the widest longboard and the noseFullness-100 longboard go interior",
    () => {
      const expectedOutboard = new Set(["shortboard", "midlength", "widest-shortboard"]);
      for (const paper of PAPERS) {
        for (const { id, outline } of PLANNING_CASES) {
          const geometry = buildOutline(outline);
          const layout = computeTemplateLayout(geometry, paper);
          const nameBlock = nameBlockPlacement(layout, geometry);
          const candidate = outboardCandidate(layout);
          const placement = howToBoxPlacement(
            layout,
            geometry,
            candidate,
            HOWTO_BOX_WIDTH_MM,
            HOWTO_BOX_HEIGHT_MM,
            nameBlock,
            NAME_BOX_HEIGHT_MM,
          );

          expect(placement.position).toBe(expectedOutboard.has(id) ? "outboard" : "interior");
        }
      }
    },
  );

  it("pathological case: an oversized box height finds no interior band, and the fallback keeps the box on page 0 and below the name block rather than throwing or exceeding the ceiling", () => {
    const preset = BOARD_PRESETS[0];
    const geometry = buildOutline(preset.outline);
    const layout = computeTemplateLayout(geometry, "letter");
    const nameBlock = nameBlockPlacement(layout, geometry);
    const candidate = outboardCandidate(layout);
    const page0 = layout.pages[0];
    const oversizedBoxHeightMm = page0.stationRange[1] - page0.stationRange[0] + 1000;

    const placement = howToBoxPlacement(
      layout,
      geometry,
      candidate,
      HOWTO_BOX_WIDTH_MM,
      oversizedBoxHeightMm,
      nameBlock,
      NAME_BOX_HEIGHT_MM,
    );

    expect(placement.position).toBe("interior");
    const interiorCeiling = nameBlock.topStation - NAME_BOX_HEIGHT_MM - NAME_BOX_CLEARANCE_MM;
    const pageCeiling = Math.min(page0.stationRange[1], geometry.length);
    const expectedCeiling = Math.min(interiorCeiling, pageCeiling);
    expect(placement.topStation).toBeCloseTo(expectedCeiling, 6);
    expect(placement.topStation).toBeGreaterThanOrEqual(page0.stationRange[0] - TOLERANCE_MM);
  });
});

describe("scaleSquarePlacement", () => {
  // Test inputs, not expected values — mirrors build-template-pdf.ts's own SCALE_SQUARE_MM /
  // SCALE_SQUARE_CAPTION_GAP_MM / SCALE_SQUARE_CAPTION_HEIGHT_MM (5mm gap, 3mm caption text) so the
  // geometry tests exercise the same footprint the drawing module actually reserves, but these are
  // still plain test inputs per CLAUDE.md Rule 1 — never a millimetre figure the new code produced.
  const SQUARE_MM = inchesToMm(2);
  const FOOTPRINT_HEIGHT_MM = SQUARE_MM + 5 + 3;

  // Mirrors build-template-pdf.ts's own how-to box constants — used only to derive the how-to
  // placement handed in as scaleSquarePlacement's own howToBox argument, the same way the
  // howToBoxPlacement describe block above derives its own outboard candidate.
  const HOWTO_BOX_WIDTH_MM = 70;
  const HOWTO_BOX_HEIGHT_MM = 46;
  const HOWTO_BOX_TOP_GAP_MM = 8;

  const WIDE_VARIANTS = [
    {
      id: "widest-shortboard",
      outline: { ...BOARD_PRESETS[0].outline, widePointWidth: inchesToMm(WIDEPOINT_WIDTH_RANGE_IN.max) },
    },
    {
      id: "widest-longboard",
      outline: { ...BOARD_PRESETS[3].outline, widePointWidth: inchesToMm(WIDEPOINT_WIDTH_RANGE_IN.max) },
    },
    {
      id: "fullnose-longboard",
      outline: { ...BOARD_PRESETS[3].outline, noseFullness: 100 },
    },
  ];

  const ALL_CASES = [...BOARD_PRESETS.map((preset) => ({ id: preset.id, outline: preset.outline })), ...WIDE_VARIANTS];
  // The planning facts below were measured on the presets as they were at planning time — the
  // pinned outlines, with the three wide variants rebuilt on the same base — never the live
  // presets, which are shaper-tuned data.
  const PLANNING_CASES = [
    ...PINNED_PRESET_OUTLINES.map(({ id, outline }) => ({ id, outline })),
    {
      id: "widest-shortboard",
      outline: { ...pinnedOutline("shortboard"), widePointWidth: inchesToMm(WIDEPOINT_WIDTH_RANGE_IN.max) },
    },
    {
      id: "widest-longboard",
      outline: { ...pinnedOutline("longboard"), widePointWidth: inchesToMm(WIDEPOINT_WIDTH_RANGE_IN.max) },
    },
    { id: "fullnose-longboard", outline: { ...pinnedOutline("longboard"), noseFullness: 100 } },
  ];

  /** The square's own corner candidate, exactly the way `build-template-pdf.ts`'s
   * `computeScaleSquarePlacement` derives it from the page's own alignment box. */
  function cornerCandidate(layout: TemplateLayout): { topStation: number; halfWidthStart: number } {
    const box = templatePageBoxes(layout)[0];
    return {
      topStation: box.stationRange[1],
      halfWidthStart: box.halfWidthRange[1] - SQUARE_MM,
    };
  }

  /** Derives the how-to box placement to hand in, by calling `howToBoxPlacement` itself — the same
   * pattern the `howToBoxPlacement` describe block above uses for its own outboard candidate. */
  function deriveHowToBox(layout: TemplateLayout, geometry: OutlineGeometry, nameBlock: NameBlockPlacement) {
    const box = templatePageBoxes(layout)[0];
    const howToCandidate = {
      topStation: box.stationRange[1] - SQUARE_MM - HOWTO_BOX_TOP_GAP_MM,
      halfWidthStart: box.halfWidthRange[1] - HOWTO_BOX_WIDTH_MM,
    };
    return howToBoxPlacement(
      layout,
      geometry,
      howToCandidate,
      HOWTO_BOX_WIDTH_MM,
      HOWTO_BOX_HEIGHT_MM,
      nameBlock,
      NAME_BOX_HEIGHT_MM,
    );
  }

  /** Resolves name block, how-to box and the square's own placement in the same dependency order
   * `resolvePageZeroFurniture` uses in the builder — one call site per test, so every test below
   * calls `scaleSquarePlacement` the same way. */
  function computeScaleSquarePlacement(
    layout: TemplateLayout,
    geometry: OutlineGeometry,
    footprintHeightMm: number = FOOTPRINT_HEIGHT_MM,
    candidate: { topStation: number; halfWidthStart: number } = cornerCandidate(layout),
  ): { placement: ScaleSquarePlacement; nameBlock: NameBlockPlacement; howToBox: HowToBoxPlacement } {
    const nameBlock = nameBlockPlacement(layout, geometry);
    const howToBox = deriveHowToBox(layout, geometry, nameBlock);
    const placement = scaleSquarePlacement(
      layout,
      geometry,
      candidate,
      SQUARE_MM,
      footprintHeightMm,
      howToBox,
      HOWTO_BOX_HEIGHT_MM,
      nameBlock,
      NAME_BOX_HEIGHT_MM,
    );
    return { placement, nameBlock, howToBox };
  }

  function maxHalfWidthOverSpan(geometry: OutlineGeometry, top: number, bottom: number): number {
    let max = -Infinity;
    for (let station = bottom; station <= top; station += 1) {
      max = Math.max(max, sampleOutline(geometry, mm(station)));
    }
    max = Math.max(max, sampleOutline(geometry, mm(top)));
    return max;
  }

  function minHalfWidthOverSpan(geometry: OutlineGeometry, top: number, bottom: number): number {
    let min = Infinity;
    for (let station = bottom; station <= top; station += 1) {
      min = Math.min(min, sampleOutline(geometry, mm(station)));
    }
    min = Math.min(min, sampleOutline(geometry, mm(top)));
    return min;
  }

  for (const paper of PAPERS) {
    describe(paper, () => {
      it.each(ALL_CASES)(
        "$id: position agrees with the geometry — corner exactly when the candidate's own curve-side clearance is at least SCALE_SQUARE_CORNER_CLEARANCE_MM",
        ({ outline }) => {
          const geometry = buildOutline(outline);
          const layout = computeTemplateLayout(geometry, paper);
          const candidate = cornerCandidate(layout);
          const { placement } = computeScaleSquarePlacement(layout, geometry);

          const bottom = candidate.topStation - FOOTPRINT_HEIGHT_MM;
          const maxHalfWidth = maxHalfWidthOverSpan(geometry, candidate.topStation, bottom);
          const cornerClearance = candidate.halfWidthStart - maxHalfWidth;
          const expectedPosition = cornerClearance >= SCALE_SQUARE_CORNER_CLEARANCE_MM ? "corner" : "interior";

          expect(placement.position).toBe(expectedPosition);
        },
      );

      it.each(ALL_CASES)(
        "$id: when corner, the placement equals the candidate field-for-field with pageIndex 0",
        ({ outline }) => {
          const geometry = buildOutline(outline);
          const layout = computeTemplateLayout(geometry, paper);
          const candidate = cornerCandidate(layout);
          const { placement } = computeScaleSquarePlacement(layout, geometry);

          if (placement.position !== "corner") return; // covered by the interior test below

          expect(placement.pageIndex).toBe(0);
          expect(placement.topStation).toBe(candidate.topStation);
          expect(placement.halfWidthStart).toBe(candidate.halfWidthStart);
        },
      );

      it.each(ALL_CASES)(
        "$id: when interior, halfWidthStart is NAME_BOX_CLEARANCE_MM, the square clears the curve by NAME_BOX_CLEARANCE_MM over its whole footprint, its bottom is at or above the search floor, and its top is at or below the stacking edge minus NAME_BOX_CLEARANCE_MM",
        ({ outline }) => {
          const geometry = buildOutline(outline);
          const layout = computeTemplateLayout(geometry, paper);
          const { placement, nameBlock, howToBox } = computeScaleSquarePlacement(layout, geometry);

          if (placement.position !== "interior") return; // covered by the corner test above

          expect(placement.halfWidthStart).toBe(NAME_BOX_CLEARANCE_MM);

          const bottom = placement.topStation - FOOTPRINT_HEIGHT_MM;
          const requiredHalfWidth = NAME_BOX_CLEARANCE_MM + SQUARE_MM + NAME_BOX_CLEARANCE_MM;
          const minHalfWidth = minHalfWidthOverSpan(geometry, placement.topStation, bottom);
          expect(minHalfWidth).toBeGreaterThanOrEqual(requiredHalfWidth - TOLERANCE_MM);

          const page0 = layout.pages[0];
          const overlapReserve = layout.rows > 1 ? layout.overlap : 0;
          const searchFloor = page0.stationRange[0] + overlapReserve;
          expect(bottom).toBeGreaterThanOrEqual(searchFloor - TOLERANCE_MM);

          const stackingEdge =
            howToBox.position === "interior"
              ? howToBox.topStation - HOWTO_BOX_HEIGHT_MM
              : nameBlock.topStation - NAME_BOX_HEIGHT_MM;
          expect(placement.topStation).toBeLessThanOrEqual(stackingEdge - NAME_BOX_CLEARANCE_MM + TOLERANCE_MM);
        },
      );
    });
  }

  it("SCALE_SQUARE_CORNER_CLEARANCE_MM is the founder's locked 0mm trigger, deliberately separate from NAME_BOX_CLEARANCE_MM", () => {
    expect(SCALE_SQUARE_CORNER_CLEARANCE_MM).toBe(0);
    expect(SCALE_SQUARE_CORNER_CLEARANCE_MM).not.toBe(NAME_BOX_CLEARANCE_MM);
  });

  it(
    "derived outcome matches the planning facts: every case keeps the corner on Letter; on A4 the widest longboard and the noseFullness-100 longboard move interior (fast task 157: the border lines moved half the overlap outward, so Letter's corner now has room on those two)",
    () => {
      const expectedInterior: Record<"letter" | "a4", Set<string>> = {
        letter: new Set(),
        a4: new Set(["widest-longboard", "fullnose-longboard"]),
      };
      for (const paper of PAPERS) {
        for (const { id, outline } of PLANNING_CASES) {
          const geometry = buildOutline(outline);
          const layout = computeTemplateLayout(geometry, paper);
          const { placement } = computeScaleSquarePlacement(layout, geometry);

          expect(placement.position, `${paper} ${id}`).toBe(expectedInterior[paper].has(id) ? "interior" : "corner");
        }
      }
    },
  );

  it("invariant: whenever the square is interior, the how-to box is interior too", () => {
    for (const paper of PAPERS) {
      for (const { outline } of ALL_CASES) {
        const geometry = buildOutline(outline);
        const layout = computeTemplateLayout(geometry, paper);
        const { placement, howToBox } = computeScaleSquarePlacement(layout, geometry);

        if (placement.position === "interior") {
          expect(howToBox.position).toBe("interior");
        }
      }
    }
  });

  it("pathological case: an oversized footprint height finds no interior band, and the fallback keeps the square on page 0 at or below the stacking ceiling rather than throwing", () => {
    const preset = BOARD_PRESETS[0];
    const geometry = buildOutline(preset.outline);
    const layout = computeTemplateLayout(geometry, "letter");
    const page0 = layout.pages[0];
    const oversizedFootprintHeightMm = page0.stationRange[1] - page0.stationRange[0] + 1000;

    const nameBlock = nameBlockPlacement(layout, geometry);
    const howToBox = deriveHowToBox(layout, geometry, nameBlock);
    const candidate = cornerCandidate(layout);
    const placement = scaleSquarePlacement(
      layout,
      geometry,
      candidate,
      SQUARE_MM,
      oversizedFootprintHeightMm,
      howToBox,
      HOWTO_BOX_HEIGHT_MM,
      nameBlock,
      NAME_BOX_HEIGHT_MM,
    );

    expect(placement.position).toBe("interior");
    const stackingEdge =
      howToBox.position === "interior"
        ? howToBox.topStation - HOWTO_BOX_HEIGHT_MM
        : nameBlock.topStation - NAME_BOX_HEIGHT_MM;
    const pageCeiling = Math.min(page0.stationRange[1], geometry.length);
    const expectedCeiling = Math.min(stackingEdge - NAME_BOX_CLEARANCE_MM, pageCeiling);
    expect(placement.topStation).toBeCloseTo(expectedCeiling, 6);
    expect(placement.topStation).toBeGreaterThanOrEqual(page0.stationRange[0] - TOLERANCE_MM);
  });

  it("defensive name-block stacking branch: when the corner is refused and the how-to box is (artificially) outboard, the square stacks under the name block instead — no real board reaches this branch, since the how-to box is always interior whenever the square's corner is refused", () => {
    const preset = BOARD_PRESETS[3]; // longboard
    const geometry = buildOutline(preset.outline);
    const layout = computeTemplateLayout(geometry, "letter");
    const nameBlock = nameBlockPlacement(layout, geometry);

    const naturalCandidate = cornerCandidate(layout);
    // Push the candidate's own curve-side edge all the way to the stringer so the corner check is
    // refused regardless of the real outline's own clearance at this candidate span.
    const forcedCandidate = { topStation: naturalCandidate.topStation, halfWidthStart: 0 };

    // A constructed how-to placement whose own position is "outboard" — no real board reaches
    // this branch (on every board where the square's corner is refused, the how-to box is
    // already interior), so this input is hand-built rather than derived from
    // `howToBoxPlacement` itself, exactly per the plan's Test 8.
    const outboardHowToBox = {
      pageIndex: 0,
      topStation: mm(naturalCandidate.topStation),
      halfWidthStart: mm(0),
      position: "outboard" as const,
    };

    const placement = scaleSquarePlacement(
      layout,
      geometry,
      forcedCandidate,
      SQUARE_MM,
      FOOTPRINT_HEIGHT_MM,
      outboardHowToBox,
      HOWTO_BOX_HEIGHT_MM,
      nameBlock,
      NAME_BOX_HEIGHT_MM,
    );

    expect(placement.position).toBe("interior");

    const expectedTop = nameBlock.topStation - NAME_BOX_HEIGHT_MM - NAME_BOX_CLEARANCE_MM;
    expect(placement.topStation).toBeCloseTo(expectedTop, 6);

    // Proof the name-block branch (not the how-to-box branch) was taken: the ceiling the how-to
    // box's own interior bottom would have produced sits further from the nose (a smaller
    // station) than the name-block ceiling actually used.
    const howToBoxCeiling = outboardHowToBox.topStation - HOWTO_BOX_HEIGHT_MM - NAME_BOX_CLEARANCE_MM;
    expect(placement.topStation).toBeGreaterThan(howToBoxCeiling);
  });
});

// ---------------------------------------------------------------------------------------------
// Quick 261015-sei (2026-10-15): wing marks on the full-size prints. Added below the frozen pins;
// no line above this comment changed (D4).

describe("wing marks on the full-size prints (quick 261015-sei)", () => {
  const FISH = BOARD_PRESETS.find((p) => p.id === "fish")!;
  const MIDLENGTH = BOARD_PRESETS.find((p) => p.id === "midlength")!;
  const WING_1 = inchesToMm(7.5);
  const WING_2 = inchesToMm(4.5);
  const fishGeometry = buildOutline(FISH.outline);
  const wingStations = [{ station: WING_1 }, { station: WING_2 }];
  const THRESHOLD = MARK_LABEL_COLLISION_THRESHOLD_MM;

  it("gives a board with no wings exactly today's marks, placements, segments and strip rows (D4)", () => {
    for (const preset of BOARD_PRESETS) {
      const geometry = buildOutline(preset.outline);
      const plain = computeTemplateMarks(geometry);
      const empty = computeTemplateMarks(geometry, []);
      expect(JSON.stringify(empty)).toBe(JSON.stringify(plain));
      expect(Object.keys(empty)).toEqual(Object.keys(plain));
      for (const paper of PAPERS) {
        const layout = computeTemplateLayout(geometry, paper);
        expect(markPlacements(layout, empty, geometry)).toEqual(markPlacements(layout, plain, geometry));
        expect(markLineSegments(layout, empty, geometry)).toEqual(markLineSegments(layout, plain, geometry));
        const strip = computeStripLayout(geometry, paper);
        expect(stripMarkSegments(strip, empty, geometry)).toEqual(stripMarkSegments(strip, plain, geometry));
        expect(stripLabelRows(strip, empty, geometry)).toEqual(stripLabelRows(strip, plain, geometry));
      }
    }
  });

  it("adds wing1 and wing2 after the station marks, and only as many as there are wings", () => {
    const marks = computeTemplateMarks(fishGeometry, wingStations);
    const keys = Object.keys(marks);
    expect(keys.slice(-2)).toEqual(["wing1", "wing2"]);
    expect(marks.wing1).toBe(WING_1);
    expect(marks.wing2).toBe(WING_2);
    const one = computeTemplateMarks(fishGeometry, [wingStations[0]]);
    expect(Object.keys(one)).toContain("wing1");
    expect("wing2" in one).toBe(false);
  });

  it("names a wing's mark and reads its distance from the tail as a dim", () => {
    expect(markLabel("wing1", "imperial")).toBe("Wing 1");
    expect(markLabel("wing2", "metric")).toBe("Wing 2");
    expect(wingMarkDistanceText(WING_1, "imperial")).toBe('7 1/2" from tail');
    expect(wingMarkDistanceText(WING_1, "metric")).toBe("19.1 cm from tail");
    for (const system of ["imperial", "metric"] as const) {
      expect(wingMarkDistanceText(WING_1, system)).toBe(`${formatDim(WING_1, system)} from tail`);
      for (const mark of ["noseTwelve", "tailTwelve", "center", "widepoint", "tailBlock"] as const) {
        expect(markLabel(mark, system)).toBe(markLabels(system)[mark]);
      }
    }
    expect(isWingMark("wing1")).toBe(true);
    expect(isWingMark("center")).toBe(false);
  });

  it("draws each wing's line from the stringer to the curve, labelled on the column-0 page only", () => {
    const marks = computeTemplateMarks(fishGeometry, wingStations);
    for (const paper of PAPERS) {
      const layout = computeTemplateLayout(fishGeometry, paper);
      const segments = markLineSegments(layout, marks, fishGeometry);
      for (const [name, station] of [["wing1", WING_1], ["wing2", WING_2]] as const) {
        const mine = segments.filter((s) => s.mark === name);
        expect(mine.length).toBeGreaterThan(0);
        expect(mine[0].halfWidthRange[0]).toBe(0);
        expect(mine[mine.length - 1].halfWidthRange[1]).toBeCloseTo(sampleOutline(fishGeometry, station), 6);
        for (const s of mine) {
          expect(s.hasLabel).toBe(layout.pages[s.pageIndex].col === 0);
          expect(s.label).toBe(name === "wing1" ? "Wing 1" : "Wing 2");
        }
        expect(mine.filter((s) => s.hasLabel).length).toBeGreaterThan(0);
      }
    }
  });

  it("labels the Paper Saver's wing rows with the distance from the tail", () => {
    const marks = computeTemplateMarks(fishGeometry, wingStations);
    const strip = computeStripLayout(fishGeometry, "letter");
    const seg = stripMarkSegments(strip, marks, fishGeometry).find((s) => s.mark === "wing1");
    expect(seg?.label).toBe('Wing 1 — 7 1/2" from tail');
    const metric = stripMarkSegments(strip, marks, fishGeometry, "metric").find((s) => s.mark === "wing1");
    expect(metric?.label).toBe("Wing 1 — 19.1 cm from tail");
    // Every other mark still reads its width.
    const center = stripMarkSegments(strip, marks, fishGeometry).find((s) => s.mark === "center");
    expect(center?.label).toBe(`Center — ${formatDim(mm(center!.halfWidthExtent * 2), "imperial")}`);
  });

  describe("a wing label never prints on another label (P5)", () => {
    const midGeometry = buildOutline(MIDLENGTH.outline);
    const anchor = (p: { station: number; labelOffsetMm: number }) => p.station - p.labelOffsetMm;

    function pageWith(wingStation: number, paper: PaperSize) {
      const layout = computeTemplateLayout(midGeometry, paper);
      const marks = computeTemplateMarks(midGeometry, [{ station: mm(wingStation) }]);
      const placements = markPlacements(layout, marks, midGeometry);
      const wing = placements.find((p) => p.mark === "wing1")!;
      const same = placements.filter((p) => p.pageIndex === wing.pageIndex);
      return { wing, tail: same.find((p) => p.mark === "tailTwelve")!, same };
    }

    it("puts a wing exactly on the Tail 12 inch line under it, with Tail 12 above", () => {
      for (const paper of PAPERS) {
        const { wing, tail } = pageWith(MEASURE_STATION_MM, paper);
        expect(wing.labelOffsetMm).toBe(THRESHOLD);
        expect(tail.labelOffsetMm).toBe(0);
      }
    });

    it("lets the nose-ward one of a close pair keep its label above its line", () => {
      for (const paper of PAPERS) {
        const nose = pageWith(MEASURE_STATION_MM + inchesToMm(1 / 8), paper);
        expect(nose.wing.labelOffsetMm).toBe(0);
        expect(nose.tail.labelOffsetMm).toBe(THRESHOLD);
        const tailWard = pageWith(MEASURE_STATION_MM - inchesToMm(1 / 8), paper);
        expect(tailWard.wing.labelOffsetMm).toBe(THRESHOLD);
        expect(tailWard.tail.labelOffsetMm).toBe(0);
      }
    });

    it("leaves a wing 30 mm from every mark exactly where it was", () => {
      for (const paper of PAPERS) {
        const { wing, same } = pageWith(MEASURE_STATION_MM + 30, paper);
        expect(wing.labelOffsetMm).toBe(0);
        const without = markPlacements(
          computeTemplateLayout(midGeometry, paper),
          computeTemplateMarks(midGeometry),
          midGeometry,
        ).filter((p) => p.pageIndex === wing.pageIndex);
        for (const p of same.filter((q) => q.mark !== "wing1")) {
          expect(p.labelOffsetMm).toBe(without.find((q) => q.mark === p.mark)!.labelOffsetMm);
        }
      }
    });

    // Both sweeps walk every 1/16" of wing position on every preset and paper, which runs close to
    // vitest's 5 s default on a busy machine (the Paper Saver one timed out at 5.07 s in the
    // pre-push gate, 2026-10-15) — the same 30 s room the repo's other heavy sweeps get.
    it("sweeps every wing position on every preset and paper: wing labels stay a full threshold from every other label", { timeout: 30_000 }, () => {
      let cases = 0;
      for (const preset of BOARD_PRESETS) {
        const geometry = buildOutline(preset.outline);
        const top = Math.min(geometry.length / 2, geometry.widePointStation);
        for (const paper of PAPERS) {
          const layout = computeTemplateLayout(geometry, paper);
          for (let sixteenths = 32; inchesToMm(sixteenths / 16) <= top + 1e-9; sixteenths++) {
            const first = inchesToMm(sixteenths / 16);
            for (const behind of [null, 0.5, 1, 3]) {
              let wings = [{ station: first }];
              if (behind !== null) {
                const second = first - inchesToMm(behind);
                if (second < inchesToMm(2)) continue;
                wings = [...wings, { station: mm(second) }];
              }
              const marks = computeTemplateMarks(geometry, wings);
              const placements = markPlacements(layout, marks, geometry);
              cases++;
              for (const w of placements.filter((p) => p.mark === "wing1" || p.mark === "wing2")) {
                const others = placements.filter((p) => p.pageIndex === w.pageIndex && p !== w);
                for (const o of others) {
                  expect(Math.abs(anchor(w) - anchor(o))).toBeGreaterThanOrEqual(THRESHOLD - 1e-6);
                }
                if (w.labelOffsetMm < THRESHOLD) expect(anchor(w)).toBeGreaterThanOrEqual(w.station - 1e-6);
                else expect(anchor(w)).toBeLessThanOrEqual(w.station - THRESHOLD + 1e-6);
              }
            }
          }
        }
      }
      expect(cases).toBeGreaterThan(10_000);
    });

    it("sweeps the Paper Saver: no wing row within 6 mm of another row, and every row on its page", { timeout: 30_000 }, () => {
      let cases = 0;
      for (const preset of BOARD_PRESETS) {
        const geometry = buildOutline(preset.outline);
        const top = Math.min(geometry.length / 2, geometry.widePointStation);
        for (const paper of PAPERS) {
          const strip = computeStripLayout(geometry, paper);
          for (let sixteenths = 32; inchesToMm(sixteenths / 16) <= top + 1e-9; sixteenths += 2) {
            const first = inchesToMm(sixteenths / 16);
            for (const behind of [null, 0.5, 1, 3]) {
              let wings = [{ station: first }];
              if (behind !== null) {
                const second = first - inchesToMm(behind);
                if (second < inchesToMm(2)) continue;
                wings = [...wings, { station: mm(second) }];
              }
              const rows = stripLabelRows(strip, computeTemplateMarks(geometry, wings), geometry);
              cases++;
              for (const row of rows.filter((r) => r.text.startsWith("Wing "))) {
                const page = strip.pages[row.pageIndex];
                expect(row.baselineStation).toBeGreaterThanOrEqual(page.stationRange[0] - 1e-6);
                expect(row.baselineStation).toBeLessThanOrEqual(page.stationRange[1] + 1e-6);
                for (const other of rows.filter((r) => r.pageIndex === row.pageIndex && r !== row)) {
                  expect(Math.abs(other.baselineStation - row.baselineStation)).toBeGreaterThanOrEqual(
                    STRIP_LABEL_MIN_SEPARATION_MM - 1e-6,
                  );
                }
              }
            }
          }
        }
      }
      expect(cases).toBeGreaterThan(5_000);
    });
  });
});

describe("paperSaverCaption — the Paper Saver card names the width it suits in the shaper's system (quick 261017-sru)", () => {
  it("Imperial keeps the founder's figure as he wrote it, with a lower-case wide", () => {
    expect(paperSaverCaption("imperial")).toBe('True-size, full-length landscape print. Great for boards ≤20.5" wide.');
  });

  it("Metric reads the same width as a dim in centimetres", () => {
    expect(paperSaverCaption("metric")).toBe("True-size, full-length landscape print. Great for boards ≤52.1 cm wide.");
    expect(paperSaverCaption("metric")).toContain(formatDim(inchesToMm(PAPER_SAVER_SUITS_WIDTH_IN), "metric"));
  });
});

// Phase 20 (plan 20-03, 2026-12-09): the One Long Sheet — the whole half template on one page for a
// 24-inch roll. Added below every frozen pin; no line above changed. Sizes come from `inchesToMm`,
// `geometry.length` and the layout; the only typed expectations are the Copywriting Contract's words.
describe("long sheet (Phase 20)", () => {
  const SHORTBOARD = BOARD_PRESETS.find((p) => p.id === "shortboard")!;
  const LONGBOARD = BOARD_PRESETS.find((p) => p.id === "longboard")!;
  const FISH = BOARD_PRESETS.find((p) => p.id === "fish")!;

  const BOARDS: { id: string; geometry: OutlineGeometry }[] = [
    { id: "Shortboard", geometry: buildOutline(SHORTBOARD.outline) },
    { id: "Longboard at 12'0\"", geometry: buildOutline({ ...LONGBOARD.outline, length: inchesToMm(144) }) },
    { id: "Shortboard at 4'0\"", geometry: buildOutline({ ...SHORTBOARD.outline, length: inchesToMm(48) }) },
    {
      id: "12'0\" x 31\"",
      geometry: buildOutline({ ...pinnedOutline("longboard"), length: inchesToMm(144), widePointWidth: inchesToMm(31) }),
    },
  ];

  /** The widest the half outline reaches anywhere along the board. */
  const maxHalfWidth = (geometry: OutlineGeometry) => Math.max(...geometry.points.map((p) => p.halfWidth));

  it("takes the board's outline and nothing else — one sheet width, no roll chooser (D-09)", () => {
    expect(computeLongSheetLayout.length).toBe(1);
  });

  for (const { id, geometry } of BOARDS) {
    describe(id, () => {
      const layout = computeLongSheetLayout(geometry);

      it("is one page as long as the board plus a margin at each end, 23 inches wide, with no overlap", () => {
        expect(layout.pages).toHaveLength(1);
        expect(layout.rows).toBe(1);
        expect(layout.columns).toBe(1);
        const [page] = layout.pages;
        expect(page.index).toBe(0);
        expect(page.stationRange).toEqual([0, geometry.length]);
        expect(page.halfWidthRange).toEqual([0, LONG_SHEET_WIDTH_MM - 2 * LONG_SHEET_MARGIN_MM]);
        expect(layout.heightMm).toBe(geometry.length + 2 * LONG_SHEET_MARGIN_MM);
        expect(layout.widthMm).toBe(inchesToMm(23));
        expect(layout.widthMm).toBe(LONG_SHEET_WIDTH_MM);
        expect(layout.margin).toBe(TEMPLATE_MARGIN_MM);
        expect(layout.overlap).toBe(0);
      });

      it("places every station mark on the one page, each label inside the page, in both systems", () => {
        const marks = computeTemplateMarks(geometry);
        for (const system of ["imperial", "metric"] as const) {
          const placements = markPlacements(layout, marks, geometry, system);
          const placedNames = new Set(placements.map((p) => p.mark));
          expect([...placedNames].sort()).toEqual(Object.keys(marks).sort());
          for (const p of placements) {
            expect(p.pageIndex).toBe(0);
            // The label's baseline, in the page's own millimetres, as the drawing module draws it:
            // 2 mm above its tick, and on a narrow station a second line 4 mm higher, 3.5 mm tall.
            const baseline = layout.margin + (geometry.length - p.station) + p.labelOffsetMm - 2;
            expect(baseline - 4 - 3.5).toBeGreaterThanOrEqual(0);
            expect(baseline).toBeLessThanOrEqual(layout.heightMm);
            expect(layout.margin + p.halfWidthExtent).toBeLessThan(layout.widthMm);
          }
          const segments = markLineSegments(layout, marks, geometry, system);
          expect(segments.every((s) => s.pageIndex === 0)).toBe(true);
        }
      });

      it("puts the name-and-dims block inside the outline near the nose, on the page", () => {
        const height = NAME_BOX_HEIGHT_MM;
        const block = nameBlockPlacement(layout, geometry, NAME_BOX_WIDTH_MM, height, NAME_BOX_CLEARANCE_MM);
        expect(block.pageIndex).toBe(0);
        expect(block.topStation).toBeLessThanOrEqual(geometry.length);
        expect(block.topStation - height).toBeGreaterThanOrEqual(0);
        expect(block.halfWidthStart).toBeGreaterThanOrEqual(0);
        expect(block.halfWidthStart + NAME_BOX_WIDTH_MM).toBeLessThanOrEqual(layout.pages[0].halfWidthRange[1]);
        // Off the curve: the outline clears the box's outboard edge at its top and bottom.
        for (const station of [block.topStation, block.topStation - height]) {
          expect(sampleOutline(geometry, mm(station))).toBeGreaterThanOrEqual(
            block.halfWidthStart + NAME_BOX_WIDTH_MM + NAME_BOX_CLEARANCE_MM - TOLERANCE_MM,
          );
        }
      });
    });
  }

  it("fits the widest, longest board's half outline inside the 23-inch page with its margins", () => {
    const geometry = BOARDS[3].geometry;
    expect(geometry.length).toBe(inchesToMm(144));
    expect(maxHalfWidth(geometry) + 2 * LONG_SHEET_MARGIN_MM).toBeLessThan(LONG_SHEET_WIDTH_MM);
    expect(computeLongSheetLayout(geometry).widthMm).toBe(LONG_SHEET_WIDTH_MM);
  });

  it("draws the Fish's swallow tail closure on the one page", () => {
    const geometry = buildOutline(FISH.outline);
    expect(FISH.outline.tail?.kind).toBe("swallow");
    const closure = computeTailClosure(geometry);
    expect(closure).toBeDefined();
    const segments = tailClosureSegments(computeLongSheetLayout(geometry), closure!);
    expect(segments.length).toBeGreaterThan(0);
    expect(segments.every((s) => s.pageIndex === 0)).toBe(true);
  });

  it("places a winged board's wing mark on the one page with its distance from the tail", () => {
    const board = phase16WingBoards().find((b) => b.label === "wing|shortboard|square")!;
    const geometry = buildOutline(board.fields.outline);
    const placed = placedWings(board.fields.outline.wings ?? [], geometry);
    expect(placed.length).toBeGreaterThan(0);
    const marks = computeTemplateMarks(geometry, placed);
    const layout = computeLongSheetLayout(geometry);
    for (const system of ["imperial", "metric"] as const) {
      const wing = markPlacements(layout, marks, geometry, system).filter((p) => p.mark === "wing1");
      expect(wing).toHaveLength(1);
      expect(wing[0].pageIndex).toBe(0);
      expect(wing[0].label).toBe("Wing 1");
      expect(wingMarkDistanceText(wing[0].station, system)).toBe(`${formatDim(placed[0].station, system)} from tail`);
    }
  });

  it("keeps the page under the PDF reader's 200-inch limit at the longest board", () => {
    const layout = computeLongSheetLayout(BOARDS[1].geometry);
    expect(layout.heightMm).toBeLessThan(inchesToMm(200));
  });

  describe("the sheet's words (Copywriting Contract)", () => {
    const SQUARE = inchesToMm(2);

    it("the picker card's description names the roll", () => {
      expect(longSheetCaption("imperial")).toBe(
        'True-size on one page, for a 24" roll. Downloads as a PDF for a print shop or plotter.',
      );
      expect(longSheetCaption("metric")).toBe(
        "True-size on one page, for a 610 mm roll. Downloads as a PDF for a print shop or plotter.",
      );
      expect(longSheetCaption("metric")).toContain(formatMark(LONG_SHEET_ROLL_WIDTH_MM, "metric"));
    });

    it("the locked card's line", () => {
      expect(LONG_SHEET_LOCKED_CAPTION).toBe("One long sheet for a plotter is a premium feature.");
    });

    it("the scale square's caption says measure before cutting", () => {
      expect(longSheetSquareCaption(SQUARE, "imperial")).toBe('2" x 2" — measure before cutting');
      expect(longSheetSquareCaption(SQUARE, "metric")).toBe("50.8 mm x 50.8 mm — measure before cutting");
    });

    it("the two shop lines", () => {
      expect(longSheetShopLines(SQUARE, "imperial")).toEqual([
        'Print at 100% on a 24" roll — turn off "Fit to page."',
        'Check the 2" x 2" square with a ruler.',
      ]);
      expect(longSheetShopLines(SQUARE, "metric")).toEqual([
        'Print at 100% on a 610 mm roll — turn off "Fit to page."',
        "Check the 50.8 mm square with a ruler.",
      ]);
    });

    it("the preview cell's caption and spoken name", () => {
      expect(longSheetPreviewCaption("imperial")).toBe('1 page — 23" wide, as long as the board.');
      expect(longSheetPreviewCaption("metric")).toBe("1 page — 584 mm wide, as long as the board.");
      expect(LONG_SHEET_PREVIEW_NAME).toBe("1 page, as long as the board, nose at the top");
    });
  });
});

// Phase 20, D-25 (the founder, 2026-12-09: "Let's move the measurement square to inside the template"): the
// long sheet's square, caption and shop lines go inside the outline, stacked under the name block.
describe("longSheetSquareBlockPlacement — the measurement square inside the outline (Phase 20, D-25)", () => {
  const SHORTBOARD = BOARD_PRESETS.find((p) => p.id === "shortboard")!;
  const LONGBOARD = BOARD_PRESETS.find((p) => p.id === "longboard")!;
  const FISH = BOARD_PRESETS.find((p) => p.id === "fish")!;
  // The block as the builder sizes it: the shop slot's 80 mm, and the square, its caption band and two shop lines.
  const BLOCK_WIDTH_MM = 80;
  const BLOCK_HEIGHT_MM = inchesToMm(2) + 8 + 10;
  const NAME_HEIGHT_MM = 26;

  const BOARDS: { id: string; geometry: OutlineGeometry }[] = [
    { id: "Shortboard at 4'0\"", geometry: buildOutline({ ...SHORTBOARD.outline, length: inchesToMm(48) }) },
    { id: "Shortboard", geometry: buildOutline(SHORTBOARD.outline) },
    { id: "Fish", geometry: buildOutline(FISH.outline) },
    { id: "Longboard at 12'0\"", geometry: buildOutline({ ...LONGBOARD.outline, length: inchesToMm(144) }) },
    {
      id: "12'0\" x 31\"",
      geometry: buildOutline({ ...pinnedOutline("longboard"), length: inchesToMm(144), widePointWidth: inchesToMm(31) }),
    },
  ];

  for (const { id, geometry } of BOARDS) {
    it(`${id}: under the name block, 4 mm off the stringer, the curve 4 mm clear the whole height`, () => {
      const layout = computeLongSheetLayout(geometry);
      const nameBlock = nameBlockPlacement(layout, geometry, NAME_BOX_WIDTH_MM, NAME_HEIGHT_MM, NAME_BOX_CLEARANCE_MM);
      const block = longSheetSquareBlockPlacement(layout, geometry, nameBlock, NAME_HEIGHT_MM, BLOCK_WIDTH_MM, BLOCK_HEIGHT_MM);
      expect(block.pageIndex).toBe(0);
      expect(block.insideOutline).toBe(true);
      expect(block.halfWidthStart).toBe(NAME_BOX_CLEARANCE_MM);
      expect(block.topStation).toBeLessThanOrEqual(nameBlock.topStation - NAME_HEIGHT_MM - NAME_BOX_CLEARANCE_MM);
      expect(block.topStation - BLOCK_HEIGHT_MM).toBeGreaterThanOrEqual(0);
      for (let station = block.topStation - BLOCK_HEIGHT_MM; station <= block.topStation; station += 1) {
        expect(sampleOutline(geometry, mm(station))).toBeGreaterThanOrEqual(
          block.halfWidthStart + BLOCK_WIDTH_MM + NAME_BOX_CLEARANCE_MM - TOLERANCE_MM,
        );
      }
    });
  }

  it("steps over a band it must keep out of, to the next clear spot toward the tail", () => {
    const geometry = BOARDS[1].geometry;
    const layout = computeLongSheetLayout(geometry);
    const nameBlock = nameBlockPlacement(layout, geometry, NAME_BOX_WIDTH_MM, NAME_HEIGHT_MM, NAME_BOX_CLEARANCE_MM);
    const free = longSheetSquareBlockPlacement(layout, geometry, nameBlock, NAME_HEIGHT_MM, BLOCK_WIDTH_MM, BLOCK_HEIGHT_MM);
    const band = { top: free.topStation - 10, bottom: free.topStation - 20 };
    const stepped = longSheetSquareBlockPlacement(layout, geometry, nameBlock, NAME_HEIGHT_MM, BLOCK_WIDTH_MM, BLOCK_HEIGHT_MM, [band]);
    expect(stepped.insideOutline).toBe(true);
    expect(stepped.topStation).toBeLessThanOrEqual(band.bottom);
    expect(stepped.topStation).toBeGreaterThan(band.bottom - 2);
  });

  it("says so when nothing fits (a block wider than the board), and still stays on the page under the name block", () => {
    const geometry = BOARDS[0].geometry;
    const layout = computeLongSheetLayout(geometry);
    const nameBlock = nameBlockPlacement(layout, geometry, NAME_BOX_WIDTH_MM, NAME_HEIGHT_MM, NAME_BOX_CLEARANCE_MM);
    const block = longSheetSquareBlockPlacement(layout, geometry, nameBlock, NAME_HEIGHT_MM, inchesToMm(30), BLOCK_HEIGHT_MM);
    expect(block.insideOutline).toBe(false);
    expect(block.topStation - BLOCK_HEIGHT_MM).toBeGreaterThanOrEqual(0);
    expect(block.topStation).toBeLessThanOrEqual(nameBlock.topStation - NAME_HEIGHT_MM - NAME_BOX_CLEARANCE_MM);
  });
});
