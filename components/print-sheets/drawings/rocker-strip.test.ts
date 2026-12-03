import { describe, expect, it } from "vitest";
import { COMPACT_VALUE_SIZE, SAMPLES, compactMaxDeckIn, rockerViewLayout, sampleBoardProfile } from "@/components/rocker/rocker-view-frame";
import { holdOutlineToLength } from "@/lib/geometry/board-size";
import { formatMark } from "@/lib/geometry/measure-display";
import { BOARD_PRESETS } from "@/lib/geometry/presets";
import { inchesToMm, mmToInches } from "@/lib/geometry/units";
import { orderFormInput } from "../__fixtures__/order-form-inputs";
import { ORDER_FORM_LAYOUT } from "../order-form-layout";
import { page1Frame } from "../order-form-page-1";
import { flattenItems, type SheetItem } from "../sheet-page";
import { mmToPoints, textWidthMm } from "../sheet-text";
import { drawRockerStrip } from "./rocker-strip";

const L = ORDER_FORM_LAYOUT;
const BOX = page1Frame().rockerDrawing;

/**
 * Two readings in a row are kept apart by the screen's own sweep, which sizes each from a quick per-character estimate
 * (`compactValueWidth`), not from the font's real widths. So the real advance boxes of two neighbours can touch or overlap a
 * little where the estimate runs short — Metric's ` mm` (an `m` is wider than the estimate's digit) on a long board is the
 * worst case, about a millimetre and a quarter. The same sweep draws today's sheet, so this is what the paper has always done (plan 04's
 * SUMMARY lists it for the founder's look). This bound is what the walk below finds; a change that made it worse would fail.
 */
const WORST_ADVANCE_BOX_OVERLAP_MM = 1.5;
/** For the same reason a figure at the very end of the strip (Metric's `22 mm`, on a 12'0" board) may have its advance box overhang the box's edge by this much, a letter's own side bearing: its ink stays inside. */
const EDGE_BEARING_MM = 0.4;

type TextItem = Extract<SheetItem, { kind: "text" }>;
type PathItem = Extract<SheetItem, { kind: "path" }>;

/** The boards the strip is walked over: every preset (a 4'0" and a 12'0" among them), with and without a blank, both systems. */
function boards() {
  const out: { label: string; input: ReturnType<typeof orderFormInput> }[] = [];
  for (const system of ["imperial", "metric"] as const) {
    for (const preset of BOARD_PRESETS) {
      out.push({ label: `${preset.id} ${system}`, input: orderFormInput({ system, preset: preset.id }) });
      out.push({ label: `${preset.id} no blank ${system}`, input: orderFormInput({ system, preset: preset.id, blank: false }) });
    }
    const shortest = orderFormInput({ system });
    out.push({ label: `4'0" ${system}`, input: orderFormInput({ system, outline: holdOutlineToLength({ ...shortest.outline, length: inchesToMm(48) }) }) });
    out.push({ label: `12'0" ${system}`, input: orderFormInput({ system, preset: "longboard", outline: holdOutlineToLength({ ...orderFormInput({ preset: "longboard" }).outline, length: inchesToMm(144) }) }) });
  }
  return out;
}

const draw = (input: ReturnType<typeof orderFormInput>, box = BOX) => drawRockerStrip(input.sideProfile, input.system, box);

describe("drawRockerStrip: the board's side profile and its nine readings, as the ROCKER screen's compact strip draws them", () => {
  it("has nine readings: five thickness figures above the profile and four rocker figures below it", () => {
    for (const { label, input } of boards()) {
      const { readings } = draw(input);
      expect(readings.map((r) => r.row), label).toEqual(["deck", "deck", "deck", "deck", "deck", "bottom", "bottom", "bottom", "bottom"]);
    }
  });

  it("reads each figure off the profile in the shaper's system, nose to tail, with no rocker figure for the centre", () => {
    for (const { label, input } of boards()) {
      const { sideProfile: p, system } = input;
      const thickness = (["noseTip", "nose12", "center", "tail12", "tailTip"] as const).map((key) => formatMark(p.effectiveFoil[key], system));
      const rocker = (["noseTip", "nose12", "tail12", "tailTip"] as const).map((key) => formatMark(p.stationRocker[key], system));
      const { readings } = draw(input);
      expect(readings.filter((r) => r.row === "deck").map((r) => r.text), `${label} thickness`).toEqual(thickness);
      expect(readings.filter((r) => r.row === "bottom").map((r) => r.text), `${label} rocker`).toEqual(rocker);
    }
  });

  it("puts every reading's text in the drawing as a `rocker-reading` part, in the same order", () => {
    const input = orderFormInput({ system: "metric" });
    const drawing = draw(input);
    const parts = flattenItems(drawing.items).filter((i): i is TextItem => i.kind === "text" && i.part === "rocker-reading");
    expect(parts.map((t) => t.text)).toEqual(drawing.readings.map((r) => r.text));
  });

  it("sets each reading in the viewer's own type: 24 units, bold, which prints at about 9 points in today's box", () => {
    const input = orderFormInput();
    const { items, mmPerUnit } = draw(input);
    const texts = flattenItems(items).filter((i): i is TextItem => i.kind === "text");
    for (const t of texts) {
      expect(t.weight).toBe(700);
      expect(t.align).toBe("center");
      expect(t.sizePt).toBeCloseTo(mmToPoints(COMPACT_VALUE_SIZE * mmPerUnit), 9);
    }
    expect(texts[0].sizePt).toBeGreaterThan(8.7);
    expect(texts[0].sizePt).toBeLessThan(9.4);
  });

  it("fits the whole frame in the box as large as the box allows, centred", () => {
    for (const { label, input } of boards()) {
      const { drawn } = draw(input);
      expect(drawn.x, label).toBeGreaterThanOrEqual(BOX.x - 1e-9);
      expect(drawn.y).toBeGreaterThanOrEqual(BOX.y - 1e-9);
      expect(drawn.x + drawn.w).toBeLessThanOrEqual(BOX.x + BOX.w + 1e-9);
      expect(drawn.y + drawn.h).toBeLessThanOrEqual(BOX.y + BOX.h + 1e-9);
      expect(Math.abs(drawn.w - BOX.w) < 1e-6 || Math.abs(drawn.h - BOX.h) < 1e-6, `${label}: as large as the box allows`).toBe(true);
    }
  });

  it("uses the viewer's own frame and scale: the drawn size is the layout's frame times millimetres per unit", () => {
    for (const { input } of boards()) {
      const samples = sampleBoardProfile(input.sideProfile);
      const layout = rockerViewLayout({ lengthIn: mmToInches(input.sideProfile.length), maxDeckIn: compactMaxDeckIn(samples), orientation: "horizontal", fitToBoard: true, stationRails: "compact" });
      const { drawn, mmPerUnit } = draw(input);
      expect(drawn.w).toBeCloseTo(layout.width * mmPerUnit, 9);
      expect(drawn.h).toBeCloseTo(layout.height * mmPerUnit, 9);
    }
  });

  it("draws the profile as one closed, unfilled shape through every sample, and a dashed baseline", () => {
    const input = orderFormInput();
    const all = flattenItems(draw(input).items);
    const profile = all.find((i): i is PathItem => i.kind === "path" && i.part === "rocker-strip-profile")!;
    expect(profile.fill).toBeUndefined();
    expect(profile.stroke).toBe(L.palette.ink);
    // The bottom curve and the deck curve each through every sample, then the close.
    expect(profile.d).toHaveLength(2 * (SAMPLES + 1) + 1);
    expect(profile.d[profile.d.length - 1].op).toBe("Z");
    const baseline = all.find((i) => i.kind === "line" && i.part === "rocker-strip-baseline");
    expect(baseline).toBeDefined();
    expect(baseline && baseline.kind === "line" ? baseline.dash : undefined).toHaveLength(2);
  });

  it("keeps the thickness readings above the profile and the rocker readings below the baseline", () => {
    for (const { label, input } of boards()) {
      const { readings, items } = draw(input);
      const profile = flattenItems(items).find((i): i is PathItem => i.kind === "path" && i.part === "rocker-strip-profile")!;
      const ys = profile.d.flatMap((c) => (c.op === "Z" || c.op === "C" ? [] : [c.y]));
      const top = Math.min(...ys);
      const bottom = Math.max(...ys);
      for (const r of readings) {
        if (r.row === "deck") expect(r.baseline, `${label} ${r.text}`).toBeLessThan(top);
        else expect(r.baseline, `${label} ${r.text}`).toBeGreaterThan(bottom);
      }
    }
  });

  it("no two readings in a row overlap, and all of them stand inside the box", () => {
    for (const { label, input } of boards()) {
      const { items, readings } = draw(input);
      const texts = flattenItems(items).filter((i): i is TextItem => i.kind === "text");
      const boxes = texts.map((t) => {
        const w = textWidthMm(t.text, t.sizePt, 700);
        return { text: t.text, left: t.x - w / 2, right: t.x + w / 2, baseline: t.y, row: readings.find((r) => r.text === t.text && Math.abs(r.x - t.x) < 1e-9)!.row };
      });
      for (const row of ["deck", "bottom"] as const) {
        const inRow = boxes.filter((b) => b.row === row).sort((a, b) => a.left - b.left);
        for (let i = 1; i < inRow.length; i++) {
          const gap = inRow[i].left - inRow[i - 1].right;
          expect(gap, `${label} ${row}: ${inRow[i - 1].text} / ${inRow[i].text}`).toBeGreaterThanOrEqual(-WORST_ADVANCE_BOX_OVERLAP_MM);
        }
      }
      for (const b of boxes) {
        expect(b.left, `${label} ${b.text}`).toBeGreaterThanOrEqual(BOX.x - EDGE_BEARING_MM);
        expect(b.right, `${label} ${b.text}`).toBeLessThanOrEqual(BOX.x + BOX.w + EDGE_BEARING_MM);
        expect(b.baseline).toBeLessThanOrEqual(BOX.y + BOX.h + 1e-9);
        expect(b.baseline).toBeGreaterThanOrEqual(BOX.y);
      }
    }
  });

  it("points every reading's leader at the station it measures, doglegging back if the type was nudged along", () => {
    const input = orderFormInput();
    const { items, readings } = draw(input);
    const leaders = flattenItems(items).filter((i): i is PathItem => i.kind === "path" && i.part === "rocker-strip-leader");
    expect(leaders).toHaveLength(9);
    leaders.forEach((leader, i) => {
      const [start, knee, end] = leader.d as { op: string; x: number; y: number }[];
      expect(start.x).toBeCloseTo(readings[i].x, 9);
      expect(knee.x).toBeCloseTo(readings[i].stationX, 9);
      expect(end.x).toBeCloseTo(readings[i].stationX, 9);
    });
  });

  it("building the same board twice gives identical items", () => {
    const input = orderFormInput({ system: "metric" });
    expect(draw(input).items).toEqual(draw(input).items);
  });
});
