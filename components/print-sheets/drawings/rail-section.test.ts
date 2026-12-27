import { describe, expect, it } from "vitest";
import {
  GHOST_BANDS_OPACITY,
  LEFT_PAD,
  RAIL_APEX_CENTER_COLOR,
  SCALE,
  chooseRailPlotGrid,
  computeRailPlotBounds,
  railPlotAxisMin,
  railPlotProjection,
} from "@/components/rails/rail-plot-frame";
import { exampleRailCallouts, exampleRailOutput } from "@/components/rails/example-rail";
import { RAIL_CALLOUT_ANCHORS } from "@/components/rails/rail-callouts";
import { finishedRail } from "@/lib/geometry/finished-rail";
import { railPlotDots } from "@/lib/geometry/rail-bands";
import { railBottomDrawn } from "@/lib/geometry/rail-bottom";
import { inchesToMm, mm, mmToInches } from "@/lib/geometry/units";
import { orderFormInput } from "../__fixtures__/order-form-inputs";
import { DOT_MM, ORDER_FORM_LAYOUT } from "../order-form-layout";
import { sharedPlotAxisMin } from "../order-form-page-1";
import { flattenItems, type SheetItem } from "../sheet-page";
import { capHeightMm, textWidthMm } from "../sheet-text";
import { drawRailSection } from "./rail-section";

const L = ORDER_FORM_LAYOUT;
const KEYS = ["nose", "center", "tail"] as const;
const BOX = { x: 20, y: 30, w: 55.89, h: 50.16 };

type TextItem = Extract<SheetItem, { kind: "text" }>;
type LineItem = Extract<SheetItem, { kind: "line" }>;
type PathItem = Extract<SheetItem, { kind: "path" }>;

function boards() {
  return (["imperial", "metric"] as const).flatMap((system) => [
    { label: `shortboard ${system}`, input: orderFormInput({ system }) },
    { label: `longboard ${system}`, input: orderFormInput({ system, preset: "longboard" }) },
    { label: `fish ${system}`, input: orderFormInput({ system, preset: "fish" }) },
  ]);
}

function draw(input: ReturnType<typeof orderFormInput>, key: (typeof KEYS)[number]) {
  return drawRailSection(input.railBandsOnBottom[key], sharedPlotAxisMin(input), input.system, BOX);
}

describe("drawRailSection: the plot as the RAILS screen draws it, fitted to its height", () => {
  it("fits the whole drawing inside the box, as large as the box allows, centred", () => {
    for (const { label, input } of boards()) {
      for (const key of KEYS) {
        const { drawn, mmPerUnit } = draw(input, key);
        expect(drawn.x, `${label} ${key}`).toBeGreaterThanOrEqual(BOX.x - 1e-9);
        expect(drawn.y).toBeGreaterThanOrEqual(BOX.y - 1e-9);
        expect(drawn.x + drawn.w).toBeLessThanOrEqual(BOX.x + BOX.w + 1e-9);
        expect(drawn.y + drawn.h).toBeLessThanOrEqual(BOX.y + BOX.h + 1e-9);
        // It touches the box on the side that limits it, and is centred on the other.
        const touches = Math.abs(drawn.w - BOX.w) < 1e-6 || Math.abs(drawn.h - BOX.h) < 1e-6;
        expect(touches, `${label} ${key}: as large as the box allows`).toBe(true);
        expect(drawn.x - BOX.x).toBeCloseTo(BOX.x + BOX.w - (drawn.x + drawn.w), 9);
        expect(drawn.y - BOX.y).toBeCloseTo(BOX.y + BOX.h - (drawn.y + drawn.h), 9);
        expect(mmPerUnit).toBeGreaterThan(0);
      }
    }
  });

  it("uses the viewer's own bounds: the drawn size is the view box times the scale", () => {
    for (const { input } of boards()) {
      for (const key of KEYS) {
        const section = input.railBandsOnBottom[key];
        const bounds = computeRailPlotBounds(section, sharedPlotAxisMin(input));
        const { drawn, mmPerUnit } = draw(input, key);
        expect(drawn.w).toBeCloseTo(bounds.width * mmPerUnit, 9);
        expect(drawn.h).toBeCloseTo(bounds.height * mmPerUnit, 9);
      }
    }
  });

  it("puts every band where the viewer's projection puts it", () => {
    const input = orderFormInput({});
    const section = input.railBandsOnBottom.center;
    const axisMin = sharedPlotAxisMin(input);
    const { px, py } = railPlotProjection(section, axisMin);
    const { drawn, mmPerUnit, items } = drawRailSection(section, axisMin, input.system, BOX);
    // A flat bottom: no band is moved onto a planed bottom, so each band is its segment's two points through the projection.
    expect(section.bottom).toBeUndefined();
    const bands = flattenItems(items).filter((item): item is LineItem => item.kind === "line" && item.part === "rail-plot-band");
    expect(bands).toHaveLength(section.segments.length);
    section.segments.forEach((seg, i) => {
      expect(bands[i].x1).toBeCloseTo(drawn.x + px(mmToInches(seg.p1.x)) * mmPerUnit, 9);
      expect(bands[i].y1).toBeCloseTo(drawn.y + py(mmToInches(seg.p1.y)) * mmPerUnit, 9);
      expect(bands[i].x2).toBeCloseTo(drawn.x + px(mmToInches(seg.p2.x)) * mmPerUnit, 9);
      expect(bands[i].y2).toBeCloseTo(drawn.y + py(mmToInches(seg.p2.y)) * mmPerUnit, 9);
      expect(bands[i].widthMm).toBeCloseTo(2 * DOT_MM, 9);
    });
    // The apex line stands at the apex column.
    const apex = flattenItems(items).find((item): item is LineItem => item.kind === "line" && item.part === "rail-plot-apex");
    expect(apex?.x1).toBeCloseTo(drawn.x + px(0) * mmPerUnit, 9);
    expect(LEFT_PAD).toBeGreaterThan(0);
    expect(SCALE).toBeGreaterThan(0);
  });

  it("puts a dot on every mark and on the apex centre, the apex dot in its own colour", () => {
    for (const { label, input } of boards()) {
      for (const key of KEYS) {
        const section = input.railBandsOnBottom[key];
        const dots = flattenItems(draw(input, key).items).filter((item): item is PathItem => item.kind === "path" && item.part === "rail-plot-dot");
        expect(dots, `${label} ${key}`).toHaveLength(railPlotDots(section.segments, section.result, section.domed).length);
        expect(dots.filter((d) => d.fill === RAIL_APEX_CENTER_COLOR)).toHaveLength(1);
      }
    }
  });

  it("draws the faint grid, the two reference lines, the apex line and (where the plot reaches it) the stringer as hairlines", () => {
    const input = orderFormInput({});
    const items = flattenItems(draw(input, "center").items);
    const lines = (part: string) => items.filter((item): item is LineItem => item.kind === "line" && item.part === part);
    expect(lines("rail-plot-grid").length).toBeGreaterThan(5);
    expect(lines("rail-plot-reference")).toHaveLength(2);
    expect(lines("rail-plot-apex")).toHaveLength(1);
    for (const line of [...lines("rail-plot-grid"), ...lines("rail-plot-reference"), ...lines("rail-plot-apex"), ...lines("rail-plot-tick")]) {
      expect(line.widthMm, line.part).toBeCloseTo(DOT_MM, 9);
    }
    expect(lines("rail-plot-reference").every((line) => (line.dash?.length ?? 0) === 2)).toBe(true);
    expect(lines("rail-plot-stringer").length).toBeLessThanOrEqual(1);
  });

  it("every axis number is one printed size, regular weight, in the muted ink", () => {
    for (const { label, input } of boards()) {
      for (const key of KEYS) {
        const labels = flattenItems(draw(input, key).items).filter((item): item is TextItem => item.kind === "text");
        expect(labels.length, `${label} ${key}`).toBeGreaterThan(3);
        for (const item of labels) {
          expect(item.sizePt, `${label} ${key} ${item.text}`).toBe(L.page1.type.axisPt);
          expect(item.weight).toBe(400);
          expect(item.color).toBe(L.palette.inkMuted);
        }
      }
    }
  });

  it("the printed axis size is the 11-dot size every callout in the app is pinned to", () => {
    // 11 screen dots at 96 to the inch is 8.25 points.
    expect(L.page1.type.axisPt).toBeCloseTo(11 * 0.75, 9);
  });

  it("its axis numbers are exactly the viewer's grid labels, thinned the viewer's way at the size the plot prints at", () => {
    for (const { label, input } of boards()) {
      for (const key of KEYS) {
        const section = input.railBandsOnBottom[key];
        const axisMin = sharedPlotAxisMin(input);
        const drawing = drawRailSection(section, axisMin, input.system, BOX);
        const bounds = computeRailPlotBounds(section, axisMin);
        const { grid } = chooseRailPlotGrid(bounds, input.system, drawing.mmPerUnit / DOT_MM);
        const expected = [...grid.xTicks, ...grid.yTicks].map((t) => t.label).filter((l) => l.length > 0);
        expect(drawing.axisLabels, `${label} ${key}`).toEqual(expected);
      }
    }
  });

  it("the plot stops at the stringer: the axis never runs past it, and a plot that does not reach it draws none", () => {
    const input = orderFormInput({});
    for (const key of KEYS) {
      const section = input.railBandsOnBottom[key];
      const axisMin = railPlotAxisMin(section, sharedPlotAxisMin(input));
      if (section.stringer !== undefined && section.stringer > 0) expect(axisMin).toBeGreaterThanOrEqual(-section.stringer - 1e-9);
    }
  });

  it("building the same board twice gives identical items", () => {
    for (const { input } of boards()) {
      for (const key of KEYS) expect(JSON.stringify(draw(input, key))).toBe(JSON.stringify(draw(input, key)));
    }
  });

  it("Metric numbers read inside the plot stand on clear paper", () => {
    const input = orderFormInput({ system: "metric" });
    const items = flattenItems(draw(input, "center").items);
    const halos = items.filter((item) => item.kind === "rect" && item.part === "rail-plot-label-halo");
    const { leftLabelsInside } = chooseRailPlotGrid(
      computeRailPlotBounds(input.railBandsOnBottom.center, sharedPlotAxisMin(input)),
      "metric",
      draw(input, "center").mmPerUnit / DOT_MM,
    );
    expect(halos.length > 0).toBe(leftLabelsInside);
    for (const halo of halos) expect((halo as Extract<SheetItem, { kind: "rect" }>).fill).toBe(L.palette.paper);
  });
});

describe("drawRailSection on a Symmetrical rail with a belly (quick 261226-skr, D-03)", () => {
  const input = orderFormInput({ preset: "longboard", bottomPicks: { center: "Continuous Belly / Rolled Mid" } });
  const flat = orderFormInput({ preset: "longboard" });
  const section = input.railBandsOnBottom.center;
  const axisMin = sharedPlotAxisMin(input);
  const paths = (part: string) => {
    const { drawn, mmPerUnit, items } = drawRailSection(section, axisMin, input.system, BOX, { finishedRail: true });
    const { px, py } = railPlotProjection(section, axisMin);
    const onPaper = (p: { x: number; y: number }) => ({ x: drawn.x + px(mmToInches(mm(p.x))) * mmPerUnit, y: drawn.y + py(mmToInches(mm(p.y))) * mmPerUnit });
    return { onPaper, paths: flattenItems(items).filter((item): item is PathItem => item.kind === "path" && item.part === part) };
  };

  it("prints the cut's line point for point as the screen draws it, starting above the flat bottom and ending on a tuck", () => {
    const { onPaper, paths: bands } = paths("rail-plot-band");
    const line = railBottomDrawn(section)!;
    expect(bands).toHaveLength(1);
    expect(bands[0].d).toHaveLength(line.length);
    bands[0].d.forEach((command, k) => {
      const at = onPaper(line[k]);
      expect(command).toMatchObject({ op: k === 0 ? "M" : "L" });
      expect((command as { x: number }).x).toBeCloseTo(at.x, 9);
      expect((command as { y: number }).y).toBeCloseTo(at.y, 9);
    });
  });

  it("prints the marks, the box and the thickness of the full board: the flat board's own", () => {
    expect(section.result).toEqual(flat.railBandsOnBottom.center.result);
    expect(computeRailPlotBounds(section, axisMin)).toEqual(computeRailPlotBounds(flat.railBandsOnBottom.center, sharedPlotAxisMin(flat)));
    const dots = (of: typeof input) => flattenItems(draw(of, "center").items).filter((item) => item.kind === "path" && item.part === "rail-plot-dot");
    expect(dots(input)).toEqual(dots(flat));
  });
});

describe("drawRailSection with callouts: the example rail's mark names, as RAILS' INSTRUCTIONS tab shows them", () => {
  const output = exampleRailOutput(false);
  const callouts = exampleRailCallouts(output);
  const BIG = { x: 9.85, y: 26.8, w: 190.41, h: 98.77 };
  const drawing = drawRailSection(output, output.bounds.xAxisMin, "imperial", BIG, { part: "example-rail", callouts });
  const names = flattenItems(drawing.items).filter((item): item is TextItem => item.kind === "text" && item.part === "example-rail-callout");

  it("draws every mark's name, in the viewer's order, and never a value", () => {
    expect(names.map((n) => n.text)).toEqual(callouts.map((c) => c.name));
    expect(names).toHaveLength(10);
    // Every word is one of the ten marks' fixed names: no number a shaper could read as a measurement.
    const known = RAIL_CALLOUT_ANCHORS.map((a) => a.name);
    for (const n of names) expect(known, n.text).toContain(n.text);
  });

  it("pins every name to the screen's own 11-dot size (8.25 pt), bold, with the viewer's 2% letter spacing", () => {
    for (const n of names) {
      expect(n.sizePt).toBeCloseTo(L.page1.type.axisPt, 3);
      expect(n.weight).toBe(700);
      expect(n.letterSpacingEm).toBe(L.page1.railPlot.callout.trackingEm);
    }
  });

  it("places each name where the viewer does: a name beside its point, a below-axis name centred under its mark with a leader line up", () => {
    const k = drawing.mmPerUnit;
    const C = L.page1.railPlot.callout;
    for (const c of callouts) {
      const item = names.find((n) => n.text === c.name)!;
      const x = drawing.drawn.x + c.x * k;
      if (c.side === 0) {
        expect(item.align).toBe("center");
        expect(item.x).toBeCloseTo(x, 9);
      } else if (c.side > 0) {
        expect(item.align).toBe("left");
        expect(item.x).toBeCloseTo(x + C.textGapUnits * k, 9);
      } else {
        expect(item.align).toBe("right");
        expect(item.x).toBeCloseTo(x - C.textGapUnits * k, 9);
      }
      // The name stands centred on its height, its baseline a little under it.
      expect(item.y).toBeGreaterThan(drawing.drawn.y + c.y * k);
      expect(item.y - (drawing.drawn.y + c.y * k)).toBeLessThan(item.sizePt * 0.3527778);
    }
    const leaders = flattenItems(drawing.items).filter((item) => item.kind === "line" && item.part === "example-rail-callout-leader");
    const ticks = flattenItems(drawing.items).filter((item) => item.kind === "line" && item.part === "example-rail-callout-tick");
    expect(leaders).toHaveLength(callouts.filter((c) => c.side === 0).length);
    expect(ticks).toHaveLength(callouts.filter((c) => c.side !== 0).length);
  });

  it("no two names overlap, and every name stands inside the box", () => {
    const boxes = names.map((n) => {
      const w = textWidthMm(n.text, n.sizePt, n.weight, n.letterSpacingEm);
      const x0 = n.align === "center" ? n.x - w / 2 : n.align === "left" ? n.x : n.x - w;
      const high = capHeightMm(n.sizePt, n.weight);
      return { text: n.text, x0, x1: x0 + w, y0: n.y - high, y1: n.y };
    });
    for (const b of boxes) {
      expect(b.x0, b.text).toBeGreaterThanOrEqual(BIG.x);
      expect(b.x1, b.text).toBeLessThanOrEqual(BIG.x + BIG.w);
      expect(b.y0, b.text).toBeGreaterThanOrEqual(BIG.y);
      expect(b.y1, b.text).toBeLessThanOrEqual(BIG.y + BIG.h);
    }
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i];
        const b = boxes[j];
        const apart = a.x1 <= b.x0 || b.x1 <= a.x0 || a.y1 <= b.y0 || b.y1 <= a.y0;
        expect(apart, `${a.text} and ${b.text} overlap`).toBe(true);
      }
    }
  });

  it("a name has no clear paper under it: a band runs on under its label, as today's print shows it", () => {
    expect(flattenItems(drawing.items).some((item) => "part" in item && item.part === "example-rail-callout-halo")).toBe(false);
  });

  it("asking for no names leaves the plot exactly as page 1 draws it: no name, no extra room", () => {
    const plain = drawRailSection(output, output.bounds.xAxisMin, "imperial", BIG, { part: "example-rail" });
    expect(flattenItems(plain.items).some((item) => "part" in item && item.part?.includes("callout"))).toBe(false);
    // The names' room only widens the box the plot is fitted to, so the plot with names is the smaller of the two.
    expect(drawing.mmPerUnit).toBeLessThan(plain.mmPerUnit);
    const bounds = computeRailPlotBounds(output, output.bounds.xAxisMin);
    expect(plain.mmPerUnit).toBeCloseTo(Math.min(BIG.w / bounds.width, BIG.h / bounds.height), 9);
  });
});

describe("drawRailSection at true scale, with the finished rail and the ghosted bands (the full-size rail, plan 09)", () => {
  const input = orderFormInput({});
  const section = input.railBandsOnBottom.center;
  const axisMin = sharedPlotAxisMin(input);
  const corner = { x: 30, y: 40, w: 1, h: 1 };

  it("places the plot at one inch to the inch from the corner it is given, never fitted to a box", () => {
    const { drawn, mmPerUnit } = drawRailSection(section, axisMin, "imperial", corner, { fit: "trueScale" });
    expect(mmPerUnit * SCALE).toBeCloseTo(inchesToMm(1), 9);
    const bounds = computeRailPlotBounds(section, axisMin);
    expect(drawn.x).toBe(corner.x);
    expect(drawn.y).toBe(corner.y);
    expect(drawn.w).toBeCloseTo((bounds.width / SCALE) * inchesToMm(1), 9);
    expect(drawn.h).toBeCloseTo((bounds.height / SCALE) * inchesToMm(1), 9);
    // The box's own size means nothing at true scale: a tiny one and a huge one give the same drawing.
    const huge = drawRailSection(section, axisMin, "imperial", { ...corner, w: 5000, h: 5000 }, { fit: "trueScale" });
    expect(huge.drawn).toEqual(drawn);
  });

  it("clips to the plot's own box, so nothing draws outside it", () => {
    const { items, drawn } = drawRailSection(section, axisMin, "imperial", corner, { fit: "trueScale" });
    const group = items[0];
    if (group.kind !== "group" || !group.clip) throw new Error("no clipped group");
    expect(group.clip).toEqual(drawn);
  });

  it("in Metric a plot unit is still 1/SCALE of an inch, so ten millimetres on the board is ten on the paper", () => {
    const { mmPerUnit } = drawRailSection(section, axisMin, "metric", corner, { fit: "trueScale" });
    expect(mmPerUnit * SCALE).toBeCloseTo(inchesToMm(1), 9);
  });

  it("draws no finished rail and no fade unless asked", () => {
    const parts = flattenItems(drawRailSection(section, axisMin, "imperial", BOX).items).map((item) => ("part" in item ? item.part : undefined));
    expect(parts).not.toContain("rail-plot-finished");
    expect(parts).not.toContain("rail-plot-finished-fill");
    expect(parts).not.toContain("rail-plot-bands-ghosted");
  });

  it("draws the finished rail the way the viewer does: the filled shape under the grid, the ink line over the bands", () => {
    const flat = flattenItems(drawRailSection(section, axisMin, "imperial", BOX, { finishedRail: true }).items);
    const fill = flat.filter((item): item is PathItem => item.kind === "path" && item.part === "rail-plot-finished-fill");
    const line = flat.filter((item): item is PathItem => item.kind === "path" && item.part === "rail-plot-finished");
    expect(fill).toHaveLength(1);
    expect(line).toHaveLength(1);
    expect(fill[0].fill).toBe(L.palette.boardFill);
    expect(fill[0].stroke).toBeUndefined();
    expect(line[0].stroke).toBe(L.palette.ink);
    expect(line[0].fill).toBeUndefined();
    expect(line[0].strokeMm).toBeCloseTo(3 * DOT_MM, 9);
    // The closed shape closes along the drawing's left edge; the line itself is open.
    expect(fill[0].d[0].op).toBe("M");
    expect(fill[0].d.at(-1)).toEqual({ op: "Z" });
    expect(line[0].d.at(-1)).not.toEqual({ op: "Z" });
    const at = (part: string) => flat.findIndex((item) => "part" in item && item.part === part);
    expect(at("rail-plot-finished-fill")).toBeLessThan(at("rail-plot-grid"));
    expect(at("rail-plot-finished")).toBeGreaterThan(at("rail-plot-band"));
    expect(at("rail-plot-finished")).toBeLessThan(at("rail-plot-dot"));
  });

  it("the finished rail's line starts where the viewer's own finished rail does", () => {
    const drawing = drawRailSection(section, axisMin, "imperial", BOX, { finishedRail: true });
    const line = flattenItems(drawing.items).find((item): item is PathItem => item.kind === "path" && item.part === "rail-plot-finished");
    if (!line) throw new Error("no finished rail");
    const rail = finishedRail(section, railPlotAxisMin(section, axisMin));
    const { px, py } = railPlotProjection(section, axisMin);
    const start = line.d[0];
    if (start.op !== "M") throw new Error("the line does not start with a move");
    expect(start.x).toBeCloseTo(drawing.drawn.x + px(mmToInches(rail.start.x)) * drawing.mmPerUnit, 6);
    expect(start.y).toBeCloseTo(drawing.drawn.y + py(mmToInches(rail.start.y)) * drawing.mmPerUnit, 6);
  });

  it("fades the bands and every dot but the Apex Center's under Ghost Bands, and only while the finished rail is on", () => {
    const ghost = drawRailSection(section, axisMin, "imperial", BOX, { finishedRail: true, ghostBands: true });
    const all = flattenItems(ghost.items);
    const groups = all.filter((item): item is Extract<SheetItem, { kind: "group" }> => item.kind === "group" && item.opacity !== undefined);
    expect(groups.length).toBeGreaterThan(1);
    for (const group of groups) expect(group.opacity).toBe(GHOST_BANDS_OPACITY);
    const bands = groups.find((g) => g.part === "rail-plot-bands-ghosted");
    expect(bands?.items.length).toBeGreaterThan(3);
    expect(all.filter((item) => "part" in item && item.part === "rail-plot-band")).toHaveLength(bands?.items.length ?? -1);
    const dots = all.filter((item) => "part" in item && item.part === "rail-plot-dot");
    expect(groups.filter((g) => g.part === "rail-plot-dot-ghosted")).toHaveLength(dots.length - 1);
    // Ghost Bands alone does nothing: with the finished rail off the plot is the plain plot.
    const alone = drawRailSection(section, axisMin, "imperial", BOX, { ghostBands: true });
    expect(flattenItems(alone.items).some((item) => item.kind === "group" && item.opacity !== undefined)).toBe(false);
  });

  it("on a rail standing on a belly and a vee the finished rail is drawn through the same planed-bottom map as the bands", () => {
    const lifted = orderFormInput({ bottomPicks: { center: "Continuous Belly / Rolled Mid", tail: "Panel Vee" } });
    for (const key of ["center", "tail"] as const) {
      const output = lifted.railBandsOnBottom[key];
      expect(output.bottom, `${key} stands on the planed bottom`).toBeDefined();
      const flat = flattenItems(drawRailSection(output, sharedPlotAxisMin(lifted), "imperial", BOX, { finishedRail: true }).items);
      const line = flat.find((item): item is PathItem => item.kind === "path" && item.part === "rail-plot-finished");
      expect(line, key).toBeDefined();
      // On a lifted rail the finished curve is not the flat board's: it differs from the same section drawn with no bottom.
      const plain = flattenItems(drawRailSection({ ...output, bottom: undefined }, sharedPlotAxisMin(lifted), "imperial", BOX, { finishedRail: true }).items);
      const plainLine = plain.find((item): item is PathItem => item.kind === "path" && item.part === "rail-plot-finished");
      expect(JSON.stringify(line?.d), `${key}: the lifted finished rail is moved onto the bottom`).not.toBe(JSON.stringify(plainLine?.d));
    }
  });
});
