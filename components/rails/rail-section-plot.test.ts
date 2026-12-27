import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// `rail-section-plot.tsx` reads `useUnits()` (components/units-provider.tsx), which imports the
// real "use server" units-preference action — and that action's module touches the database
// client at import time (`neon(process.env.DATABASE_URL!)`). This test only needs the pure
// `buildRailPlotGrid`/`computeRailPlotBounds` exports, so the server action is stubbed out before
// importing the component file — the same reason `lib/db/ownership.test.ts` reads its subject
// files as text instead of importing them, except here the exports under test genuinely need to
// be called, not just read as a string.
vi.mock("@/app/actions/units", () => ({ saveUnitsPreference: async () => {} }));

import { DEFAULT_RAIL_BAND_SPEC, computeRailBands } from "@/lib/geometry/rail-bands";
import { inchesToMm, mm, mmToInches } from "@/lib/geometry/units";
import { UnitsProvider } from "@/components/units-provider";
import { MIN_PINNED_FIT_SCALE } from "@/components/viewer/callout-primitives";
import { boardParts, liftPreset, railsSectionsRead, withCuts } from "@/lib/geometry/__fixtures__/symmetrical-lift-boards";
import { railBottomDrawn, railBottomLowest, railSectionBottom } from "@/lib/geometry/rail-bottom";
import {
  CALLOUT_BOTTOM_PAD,
  CALLOUT_RIGHT_PAD,
  SCALE,
  buildRailLegend,
  computeRailPlotBounds,
  buildRailPlotGrid,
  RailSectionPlot,
  railPlotAxisMin,
  railPlotProjection,
  railPlotTicksFit,
  railPlotLeftLabelsFit,
  railPlotStackedLabelsFit,
} from "./rail-section-plot";

/**
 * The rail plot's grid-tick generation (T-06-05) had no test at all before this plan — a wrong
 * metric pitch would have a shaper counting squares that don't match the marks they read off the
 * table. Built from `computeRailBands` (never hand-written segment coordinates), against one
 * known, un-domed rail section (the default centre section, `deckPercent: 100`) whose plot bounds
 * this file derives fresh each run — every expected value below traces back to that one section's
 * own geometry rather than a magic literal.
 */
describe("buildRailPlotGrid", () => {
  const bands = computeRailBands(DEFAULT_RAIL_BAND_SPEC);
  const bounds = computeRailPlotBounds(bands.center, bands.center.bounds.xAxisMin);

  // The true axis bounds the grid floors from — recovers exactly the same `xAxisMinIn`/
  // `yAxisMaxIn` `computeRailPlotBounds` derived `bounds.minX`/`bounds.maxY` from (the 0.15in
  // margin cancels out), the same recovery `buildRailPlotGrid` itself performs.
  const xAxisMinIn = bounds.minX + 0.15;
  const yAxisMaxIn = bounds.maxY - 0.15;
  // A metric grid line can land up to (but never more than) one 10mm step outward of the true
  // axis bound — the same floor-toward-outward behaviour the imperial grid already has with its
  // own one-whole-inch step (`Math.floor` never moves a bound by more than its own step).
  const METRIC_STEP_IN = mmToInches(mm(10));

  it("draws no tick past the axis's own end — an axis starting at a half inch keeps the grid line beyond it but not the number (fast task, 2026-11-02)", () => {
    // A centre dome nudged to +2" starts the axis at -9 1/2". The grid still floors to -10 so the
    // horizontal lines reach the box's edge, but no tick (and so no "10") sits past the axis's end.
    const halfInch = { ...bounds, minX: -9.5 - 0.15 };
    const grid = buildRailPlotGrid(halfInch, "imperial");
    expect(grid.xGridMin).toBe(-10);
    expect(grid.xGridPositions).toContain(-10);
    expect(Math.min(...grid.xTicks.map((t) => t.value))).toBe(-9);
    // Metric reads the same axis: the grid floors to the 10 mm step beyond it, the ticks stop at
    // the last step on it.
    const metric = buildRailPlotGrid(halfInch, "metric");
    expect(metric.xGridMin).toBeCloseTo(mmToInches(mm(Math.floor(inchesToMm(-9.5) / 10) * 10)), 9);
    expect(Math.min(...metric.xTicks.map((t) => t.value))).toBeCloseTo(mmToInches(mm(Math.ceil(inchesToMm(-9.5) / 10) * 10)), 9);
    for (const tick of metric.xTicks) expect(tick.value).toBeGreaterThanOrEqual(-9.5 - 1e-9);
    // An axis starting exactly on a whole inch keeps that inch's tick, as every plot drawn today
    // does: its ticks are its grid positions, nothing dropped.
    const whole = buildRailPlotGrid({ ...bounds, minX: -8 - 0.15 }, "imperial");
    expect(whole.xTicks.map((t) => t.value)).toEqual(whole.xGridPositions);
    expect(Math.min(...whole.xTicks.map((t) => t.value))).toBe(-8);
  });

  it("imperial ticks are today's whole inches inside the bounds, one whole inch apart, no unit shown", () => {
    const grid = buildRailPlotGrid(bounds, "imperial");

    expect(grid.xTicks.length).toBeGreaterThan(1);
    expect(grid.yTicks.length).toBeGreaterThan(1);
    expect(grid.xTicks[0].value).toBe(0);
    expect(grid.yTicks[0].value).toBe(0);

    for (const tick of grid.xTicks) {
      expect(Number.isInteger(tick.value)).toBe(true);
      expect(tick.value).toBeLessThanOrEqual(0);
      // floor never moves the bound by more than one whole inch
      expect(tick.value).toBeGreaterThan(xAxisMinIn - 1);
      expect(tick.label).toBe(`${Math.abs(tick.value)}`);
      expect(tick.label).not.toMatch(/[a-zA-Z"]/);
    }
    for (const tick of grid.yTicks) {
      expect(Number.isInteger(tick.value)).toBe(true);
      expect(tick.value).toBeGreaterThanOrEqual(0);
      expect(tick.value).toBeLessThan(yAxisMaxIn + 1);
      expect(tick.label).toBe(`${tick.value}`);
      expect(tick.label).not.toMatch(/[a-zA-Z"]/);
    }
    for (let i = 1; i < grid.xTicks.length; i++) {
      expect(grid.xTicks[i - 1].value - grid.xTicks[i].value).toBe(1);
    }
    for (let i = 1; i < grid.yTicks.length; i++) {
      expect(grid.yTicks[i].value - grid.yTicks[i - 1].value).toBe(1);
    }
  });

  it("metric ticks are 10mm multiples inside the same physical bounds, one 10mm step apart", () => {
    const grid = buildRailPlotGrid(bounds, "metric");

    expect(grid.xTicks.length).toBeGreaterThan(1);
    expect(grid.yTicks.length).toBeGreaterThan(1);
    expect(grid.xTicks[0].value).toBe(0);
    expect(grid.yTicks[0].value).toBe(0);

    for (const tick of grid.xTicks) {
      const mmValue = inchesToMm(tick.value);
      const nearestTenMm = Math.round(mmValue / 10) * 10;
      expect(Math.abs(mmValue - nearestTenMm)).toBeLessThan(1e-6);
      expect(tick.value).toBeLessThanOrEqual(0);
      // each metric tick's physical position, converted back to inches, lies inside the plot
      // bounds — within one metric grid step of the true axis bound, the metric counterpart of
      // the imperial one-whole-inch tolerance above.
      expect(tick.value).toBeGreaterThan(xAxisMinIn - METRIC_STEP_IN - 1e-9);
    }
    for (const tick of grid.yTicks) {
      const mmValue = inchesToMm(tick.value);
      const nearestTenMm = Math.round(mmValue / 10) * 10;
      expect(Math.abs(mmValue - nearestTenMm)).toBeLessThan(1e-6);
      expect(tick.value).toBeGreaterThanOrEqual(0);
      expect(tick.value).toBeLessThan(yAxisMaxIn + METRIC_STEP_IN + 1e-9);
    }
    for (let i = 1; i < grid.xTicks.length; i++) {
      expect(grid.xTicks[i - 1].value - grid.xTicks[i].value).toBeCloseTo(METRIC_STEP_IN, 9);
    }
    for (let i = 1; i < grid.yTicks.length; i++) {
      expect(grid.yTicks[i].value - grid.yTicks[i - 1].value).toBeCloseTo(METRIC_STEP_IN, 9);
    }
  });

  it("exactly one tick per axis carries the mm suffix, the first non-zero tick outward from the origin", () => {
    const grid = buildRailPlotGrid(bounds, "metric");

    const xSuffixed = grid.xTicks.filter((t) => t.label.endsWith(" mm"));
    const ySuffixed = grid.yTicks.filter((t) => t.label.endsWith(" mm"));
    expect(xSuffixed.length).toBe(1);
    expect(ySuffixed.length).toBe(1);

    // Both arrays are ordered from the origin (index 0, always bare "0") outward, so the first
    // non-zero tick outward from the origin is index 1.
    expect(grid.xTicks[0].label).toBe("0");
    expect(grid.yTicks[0].label).toBe("0");
    expect(grid.xTicks[1].label).toBe("10 mm");
    expect(grid.yTicks[1].label).toBe("10 mm");
  });

  it("does not change the plot's pixel scale, bounds computation or clamp ceiling", () => {
    // SCALE=56 is pinned by its own acceptance grep on the component source; this test only
    // re-confirms the bounds this suite's own fixture builds from are the unchanged
    // computeRailPlotBounds output, not a value this file invented.
    expect(bounds.minY).toBe(-0.15);
    expect(bounds.maxY).toBeCloseTo(mmToInches(bands.center.bounds.yAxisMax) + 0.15, 9);
  });
});

/**
 * `computeRailPlotBounds`'s optional `calloutRoom` flag (quick task 260908-b35): the pixel-identity
 * contract from plan 08-01 says the VIEWER tab, the order form's first sheet and the View
 * Full-Size dialog — none of which ever passes this option — must see today's exact box, unchanged.
 * These assertions pin that no-option/false-option box byte for byte, and pin that asking for the
 * room changes `width` and nothing else.
 */
describe("computeRailPlotBounds calloutRoom option", () => {
  const bands = computeRailBands(DEFAULT_RAIL_BAND_SPEC);
  const output = bands.center;
  const xAxisMin = output.bounds.xAxisMin;

  it("returns an identical box with no third argument and with calloutRoom explicitly false", () => {
    const noArg = computeRailPlotBounds(output, xAxisMin);
    const explicitFalse = computeRailPlotBounds(output, xAxisMin, { calloutRoom: false });
    expect(explicitFalse).toEqual(noArg);
  });

  it("with no third argument, width is the frozen chrome value the VIEWER tab and the full-size dialog depend on", () => {
    // This is the pixel-identity contract from plan 08-01: a change here means the VIEWER stack
    // and the printed full-size rail both moved.
    const bounds = computeRailPlotBounds(output, xAxisMin);
    expect(bounds.width).toBeCloseTo((0.15 - bounds.minX) * SCALE + 22, 9);
  });

  it("with no third argument, height is the frozen chrome value the VIEWER tab and the full-size dialog depend on", () => {
    // Sibling of the width case above, same warning: a change here means the VIEWER stack and the
    // printed full-size rail both moved.
    const bounds = computeRailPlotBounds(output, xAxisMin);
    expect(bounds.height).toBeCloseTo((bounds.maxY - bounds.minY) * SCALE + 20, 9);
  });

  it("asking for callout room adds exactly CALLOUT_RIGHT_PAD to width and CALLOUT_BOTTOM_PAD to height, and changes nothing else", () => {
    const plain = computeRailPlotBounds(output, xAxisMin);
    const padded = computeRailPlotBounds(output, xAxisMin, { calloutRoom: true });
    expect(padded.width).toBeCloseTo(plain.width + CALLOUT_RIGHT_PAD, 9);
    expect(padded.height).toBeCloseTo(plain.height + CALLOUT_BOTTOM_PAD, 9);
    expect(padded.minX).toBe(plain.minX);
    expect(padded.minY).toBe(plain.minY);
    expect(padded.maxY).toBe(plain.maxY);
  });

  it("railPlotProjection is unmoved by the option", () => {
    const plain = computeRailPlotBounds(output, xAxisMin);
    const padded = computeRailPlotBounds(output, xAxisMin, { calloutRoom: true });
    const { px, py } = railPlotProjection(output, xAxisMin);
    expect(px(0)).toBeCloseTo((0 - padded.minX) * SCALE + 22, 9);
    expect(py(0)).toBeCloseTo(padded.maxY * SCALE, 9);
    // The room the below-axis names live in: the distance from the axis to the floor of the box
    // grows by exactly CALLOUT_BOTTOM_PAD when the room is asked for.
    expect(padded.height - py(0)).toBeCloseTo(plain.height - py(0) + CALLOUT_BOTTOM_PAD, 9);
  });
});

/**
 * A rail standing on a vee or a belly (Phase 17, D-41): its box reaches down as far as the planed bottom falls below
 * the rail's own bottom, and nothing drawn moves. The bottom is built by the geometry's own `railSectionBottom` from a
 * straight lift, never a typed coordinate.
 */
describe("computeRailPlotBounds on a lifted rail", () => {
  const bands = computeRailBands(DEFAULT_RAIL_BAND_SPEC);
  const plain = bands.tail;
  const xAxisMin = plain.bounds.xAxisMin;
  const lift = mm(inchesToMm(0.25));
  const lifted = { ...plain, bottom: railSectionBottom(plain, lift, (d) => mm(Math.max(0, lift - 0.02 * d))) };

  it("a section with no bottom keeps today's box exactly", () => {
    expect(computeRailPlotBounds({ ...plain, bottom: undefined }, xAxisMin)).toEqual(computeRailPlotBounds(plain, xAxisMin));
  });

  it("the box's floor goes down by the bottom's lowest fall across the plot; its top, width and projection stay", () => {
    const before = computeRailPlotBounds(plain, xAxisMin);
    const after = computeRailPlotBounds(lifted, xAxisMin);
    const lowestIn = mmToInches(railBottomLowest(lifted.bottom, xAxisMin));
    expect(lowestIn).toBeLessThan(0);
    expect(after.minY).toBeCloseTo(lowestIn - 0.15, 12);
    expect(after.maxY).toBe(before.maxY);
    expect(after.minX).toBe(before.minX);
    expect(after.width).toBe(before.width);
    expect(after.height).toBeCloseTo(before.height + (before.minY - after.minY) * SCALE, 9);
    expect(railPlotProjection(lifted, xAxisMin).py(0)).toBe(railPlotProjection(plain, xAxisMin).py(0));
  });
});

/**
 * `buildRailPlotGrid`'s `labelEvery` option (08-08, gap G-08-9): a shaper counts squares on the
 * GRID, so every 10mm step keeps its own grid line and tick mark regardless of `labelEvery` — only
 * the printed NUMBER thins, and the millimetre mark always follows the first labelled non-zero
 * tick. Built from the same default centre section every other test in this file uses.
 */
describe("buildRailPlotGrid labelEvery option", () => {
  const bands = computeRailBands(DEFAULT_RAIL_BAND_SPEC);
  const bounds = computeRailPlotBounds(bands.center, bands.center.bounds.xAxisMin);

  it("asking for a number every second tick blanks the others, leaves every grid position in place, and puts the mm mark on the first labelled non-zero tick", () => {
    const everyTick = buildRailPlotGrid(bounds, "metric");
    const everySecond = buildRailPlotGrid(bounds, "metric", { labelEvery: 2 });

    // Every 10mm grid position (the lines and tick marks a shaper counts squares on) survives
    // unchanged — labelEvery only ever touches the printed labels.
    expect(everySecond.xGridPositions).toEqual(everyTick.xGridPositions);
    expect(everySecond.yGridPositions).toEqual(everyTick.yGridPositions);
    expect(everySecond.xGridMin).toBe(everyTick.xGridMin);
    expect(everySecond.xTicks.map((t) => t.value)).toEqual(everyTick.xTicks.map((t) => t.value));
    expect(everySecond.yTicks.map((t) => t.value)).toEqual(everyTick.yTicks.map((t) => t.value));

    // Every odd-indexed tick (10mm, 30mm, ... outward from the origin) lost its number. Every
    // even-indexed tick past the origin (20mm, 40mm, ...) keeps its bare number unchanged, EXCEPT
    // index 2 (20mm): that tick is now the first LABELLED non-zero tick, so the " mm" mark moves
    // onto it from index 1 (10mm, blanked) — asserted explicitly below.
    everySecond.xTicks.forEach((tick, idx) => {
      if (idx % 2 !== 0) expect(tick.label).toBe("");
      else if (idx !== 2) expect(tick.label).toBe(everyTick.xTicks[idx].label);
    });
    everySecond.yTicks.forEach((tick, idx) => {
      if (idx % 2 !== 0) expect(tick.label).toBe("");
      else if (idx !== 2) expect(tick.label).toBe(everyTick.yTicks[idx].label);
    });

    // Still exactly one " mm" mark per axis, now on the first LABELLED non-zero tick (20mm, index
    // 2) rather than 10mm (index 1, which lost its number).
    const xSuffixed = everySecond.xTicks.filter((t) => t.label.endsWith(" mm"));
    const ySuffixed = everySecond.yTicks.filter((t) => t.label.endsWith(" mm"));
    expect(xSuffixed.length).toBe(1);
    expect(ySuffixed.length).toBe(1);
    expect(everySecond.xTicks[2].label).toBe("20 mm");
    expect(everySecond.yTicks[2].label).toBe("20 mm");
  });

  it("the Imperial branch never reads labelEvery — output is identical with and without it", () => {
    const noOption = buildRailPlotGrid(bounds, "imperial");
    const withOption = buildRailPlotGrid(bounds, "imperial", { labelEvery: 5 });
    expect(withOption).toEqual(noOption);
  });
});

/**
 * `railPlotTicksFit` (08-08, gap G-08-9): the pure fit test the executor's read of D-13's three
 * measured render scales pins directly, so a future change to `SCALE`, `CALLOUT_CHAR_PX` or the
 * Metric tick pitch fails a test here instead of silently reintroducing the collision the UAT
 * found. Scales per `.planning/debug/metric-axis-labels-instructions-card.md`: 0.785 is the
 * INSTRUCTIONS card (the broken one), 1.2 is the VIEWER plots, 1.8 and 2.3 bracket the printed
 * third sheet.
 */
describe("railPlotTicksFit", () => {
  const bands = computeRailBands(DEFAULT_RAIL_BAND_SPEC);
  const bounds = computeRailPlotBounds(bands.center, bands.center.bounds.xAxisMin);
  const everyTick = buildRailPlotGrid(bounds, "metric");
  const everySecond = buildRailPlotGrid(bounds, "metric", { labelEvery: 2 });

  it("the default 10mm-labelled bottom axis does not fit at the INSTRUCTIONS card's own 0.785 scale", () => {
    expect(railPlotTicksFit(everyTick.xTicks, 0.785)).toBe(false);
  });

  it("a number every 20mm fits at 0.785, where the default does not", () => {
    expect(railPlotTicksFit(everySecond.xTicks, 0.785)).toBe(true);
  });

  it("the default 10mm-labelled bottom axis fits at 1.2 (the VIEWER plots)", () => {
    expect(railPlotTicksFit(everyTick.xTicks, 1.2)).toBe(true);
  });

  it("the default 10mm-labelled bottom axis fits at 1.8 and 2.3 (the printed third sheet's own bracket)", () => {
    expect(railPlotTicksFit(everyTick.xTicks, 1.8)).toBe(true);
    expect(railPlotTicksFit(everyTick.xTicks, 2.3)).toBe(true);
  });
});

/**
 * `railPlotStackedLabelsFit` (phase 08 code review WR-02): the left axis's own vertical-spacing
 * twin of `railPlotTicksFit` above, checked so the left axis's own adjacent-label spacing is
 * verified directly rather than assumed to follow the bottom axis's own check by coincidence.
 * Scales per `.planning/debug/metric-axis-labels-instructions-card.md`, the same four D-13 pins
 * `railPlotTicksFit` above uses, plus `MIN_PINNED_FIT_SCALE` (the callout system's own pinning
 * floor, `components/viewer/callout-primitives.tsx`) since that is the smallest render scale a
 * rail plot's axis text can ever be asked to draw at.
 */
describe("railPlotStackedLabelsFit", () => {
  const bands = computeRailBands(DEFAULT_RAIL_BAND_SPEC);
  const bounds = computeRailPlotBounds(bands.center, bands.center.bounds.xAxisMin);
  const everyTick = buildRailPlotGrid(bounds, "metric");
  const everySecond = buildRailPlotGrid(bounds, "metric", { labelEvery: 2 });

  it("the default 10mm-labelled left axis fits at all four measured scales and at MIN_PINNED_FIT_SCALE", () => {
    expect(railPlotStackedLabelsFit(everyTick.yTicks, 0.785)).toBe(true);
    expect(railPlotStackedLabelsFit(everyTick.yTicks, 1.2)).toBe(true);
    expect(railPlotStackedLabelsFit(everyTick.yTicks, 1.8)).toBe(true);
    expect(railPlotStackedLabelsFit(everyTick.yTicks, 2.3)).toBe(true);
    expect(railPlotStackedLabelsFit(everyTick.yTicks, MIN_PINNED_FIT_SCALE)).toBe(true);
  });

  it("a contrived small scale (0.5, about 11.0px against a 13px threshold) does not fit, proving the function can fail", () => {
    expect(railPlotStackedLabelsFit(everyTick.yTicks, 0.5)).toBe(false);
  });

  it("at the default board's own 0.785 scale, the left axis already fits at every candidate — the bottom axis is what forces the thinning to labelEvery 2", () => {
    // Left axis: fits at labelEvery 1 (the least-thinned candidate `chooseMetricLabelEvery` tries
    // first) and stays fitting at labelEvery 2 — never the deciding vote at this scale.
    expect(railPlotStackedLabelsFit(everyTick.yTicks, 0.785)).toBe(true);
    expect(railPlotStackedLabelsFit(everySecond.yTicks, 0.785)).toBe(true);
    // Bottom axis: does NOT fit at labelEvery 1 (pinned by the railPlotTicksFit describe block
    // above) but does at labelEvery 2 — so `chooseMetricLabelEvery`'s own scan (labelEvery 1, then
    // 2, ...) lands on 2 for a reason the bottom axis's own check supplies.
    expect(railPlotTicksFit(everyTick.xTicks, 0.785)).toBe(false);
    expect(railPlotTicksFit(everySecond.xTicks, 0.785)).toBe(true);
  });
});

/**
 * `buildRailPlotGrid`'s `leftAxisUnit` option (08-08, gap G-08-9): turns the left axis's own
 * millimetre-mark suffix off without touching the bottom axis's own copy — the plot always names
 * its unit at least once, per CLAUDE.md's "carried once" rule.
 */
describe("buildRailPlotGrid leftAxisUnit option", () => {
  const bands = computeRailBands(DEFAULT_RAIL_BAND_SPEC);
  const bounds = computeRailPlotBounds(bands.center, bands.center.bounds.xAxisMin);

  it("turning the left-axis unit mark off leaves every left-hand label a bare number and does not touch the bottom axis's own mark", () => {
    const withUnit = buildRailPlotGrid(bounds, "metric");
    const withoutUnit = buildRailPlotGrid(bounds, "metric", { leftAxisUnit: false });

    expect(withoutUnit.yTicks.some((t) => t.label.endsWith(" mm"))).toBe(false);
    // Every y label is otherwise identical (same bare digits), just missing the suffix.
    withoutUnit.yTicks.forEach((tick, idx) => {
      expect(tick.value).toBe(withUnit.yTicks[idx].value);
      expect(tick.label).toBe(withUnit.yTicks[idx].label.replace(" mm", ""));
    });
    // The bottom axis is untouched by this option — still exactly one " mm" mark, unmoved.
    expect(withoutUnit.xTicks).toEqual(withUnit.xTicks);
  });

  it("the Imperial branch never reads leftAxisUnit — output is identical with and without it", () => {
    const noOption = buildRailPlotGrid(bounds, "imperial");
    const withOption = buildRailPlotGrid(bounds, "imperial", { leftAxisUnit: false });
    expect(withOption).toEqual(noOption);
  });
});

/**
 * `railPlotLeftLabelsFit` (08-08, gap G-08-9): the pure fit test behind Task 2's two-step fix.
 * Scales per `.planning/debug/metric-axis-labels-instructions-card.md`, the same three D-13 pins
 * `railPlotTicksFit` above uses: 0.785 is the INSTRUCTIONS card, 1.2 is the VIEWER plots, 2.3 is
 * the printed third sheet's own upper bracket.
 */
describe("railPlotLeftLabelsFit", () => {
  const bands = computeRailBands(DEFAULT_RAIL_BAND_SPEC);
  const bounds = computeRailPlotBounds(bands.center, bands.center.bounds.xAxisMin);
  const suffixed = buildRailPlotGrid(bounds, "metric").yTicks;
  const bare = buildRailPlotGrid(bounds, "metric", { leftAxisUnit: false }).yTicks;

  it("the suffixed left-hand labels ('10 mm') fit at none of the three measured scales", () => {
    expect(railPlotLeftLabelsFit(suffixed, 0.785)).toBe(false);
    expect(railPlotLeftLabelsFit(suffixed, 1.2)).toBe(false);
    expect(railPlotLeftLabelsFit(suffixed, 2.3)).toBe(false);
  });

  it("the bare left-hand labels fit at 1.2 (the VIEWER) and 2.3 (the printed sheet) but not at 0.785 (the card)", () => {
    expect(railPlotLeftLabelsFit(bare, 0.785)).toBe(false);
    expect(railPlotLeftLabelsFit(bare, 1.2)).toBe(true);
    expect(railPlotLeftLabelsFit(bare, 2.3)).toBe(true);
  });
});

describe("buildRailLegend's finishedRail option (quick 261102-gec plan 02, PC22)", () => {
  it("without it the key is unchanged; with it the same key plus one last entry, Finished Rail in ink", () => {
    const bands = computeRailBands(DEFAULT_RAIL_BAND_SPEC);
    for (const output of [bands.nose, bands.center, bands.tail, computeRailBands({ ...DEFAULT_RAIL_BAND_SPEC, center: { ...DEFAULT_RAIL_BAND_SPEC.center, deckPercent: 80 } }).center]) {
      const plain = buildRailLegend(output);
      expect(buildRailLegend(output, { finishedRail: false })).toEqual(plain);
      const withRail = buildRailLegend(output, { finishedRail: true });
      expect(withRail.slice(0, -1)).toEqual(plain);
      expect(withRail.length).toBe(plain.length + 1);
      // The one entry drawn as a line in the key, not a dot (fast task 187): it names the curve.
      expect(withRail[withRail.length - 1]).toEqual({ label: "Finished Rail", color: "var(--color-surf-ink)", swatch: "line" });
      expect(plain.every((e) => e.swatch === undefined)).toBe(true);
      expect(plain.some((e) => e.label === "Finished Rail")).toBe(false);
    }
  });
});

describe("the plot of a Symmetrical rail with a belly (quick 261226-skr, D-03)", () => {
  const sectionsOf = (cut: boolean) => {
    const base = liftPreset("longboard");
    const fields = cut ? withCuts(base, { center: "Continuous Belly / Rolled Mid" }) : base;
    return railsSectionsRead(boardParts(fields), fields.outline.length).sections;
  };
  const output = sectionsOf(true).center;
  const flat = sectionsOf(false).center;
  const axisMin = output.bounds.xAxisMin;
  const imperial = { handoff: { system: "imperial", adoptIntoBrowser: null, promoteToAccount: null } } as ComponentProps<typeof UnitsProvider>;
  const drawn = (section: typeof output) =>
    renderToStaticMarkup(createElement(UnitsProvider, imperial, createElement(RailSectionPlot, { sectionKey: "center", output: section, xAxisMin: axisMin })));
  const all = (markup: string, pattern: RegExp) => [...markup.matchAll(pattern)].map((match) => match[0]);

  it("draws the cut's line as the printed plot does, from the one function they share", () => {
    const { px, py } = railPlotProjection(output, axisMin);
    const points = /data-rail-planed-bottom[^>]*points="([^"]*)"|points="([^"]*)"[^>]*data-rail-planed-bottom/.exec(drawn(output));
    expect(points?.[1] ?? points?.[2]).toBe(
      railBottomDrawn(output)!
        .map((p) => `${px(mmToInches(p.x))},${py(mmToInches(p.y))}`)
        .join(" "),
    );
  });

  it("puts every mark, the box and the grid where the flat board has them", () => {
    expect(railPlotAxisMin(output, axisMin)).toBe(railPlotAxisMin(flat, axisMin));
    expect(computeRailPlotBounds(output, axisMin)).toEqual(computeRailPlotBounds(flat, axisMin));
    expect(all(drawn(output), /<circle[^>]*>/g)).toEqual(all(drawn(flat), /<circle[^>]*>/g));
    expect(all(drawn(output), /<text[^>]*>[^<]*/g)).toEqual(all(drawn(flat), /<text[^>]*>[^<]*/g));
  });
});
