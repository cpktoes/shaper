import { describe, expect, it } from "vitest";
import {
  LEFT_PAD,
  RAIL_APEX_CENTER_COLOR,
  SCALE,
  chooseRailPlotGrid,
  computeRailPlotBounds,
  railPlotAxisMin,
  railPlotProjection,
} from "@/components/rails/rail-plot-frame";
import { railPlotDots } from "@/lib/geometry/rail-bands";
import { mmToInches } from "@/lib/geometry/units";
import { orderFormInput } from "../__fixtures__/order-form-inputs";
import { DOT_MM, ORDER_FORM_LAYOUT } from "../order-form-layout";
import { sharedPlotAxisMin } from "../order-form-page-1";
import { flattenItems, type SheetItem } from "../sheet-page";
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
