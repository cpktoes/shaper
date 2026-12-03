import { describe, expect, it } from "vitest";
import {
  FIXED_FRAME_HALF_W,
  PAD_Y,
  STRINGER_OVERHANG,
  VIEW_H,
  outlineStationFigures,
  outlineViewMetrics,
} from "@/components/outline/outline-frame";
import { holdOutlineToLength } from "@/lib/geometry/board-size";
import { TAIL_PRESETS } from "@/lib/geometry/board";
import { BOARD_PRESETS } from "@/lib/geometry/presets";
import { inchesToMm, mmToInches } from "@/lib/geometry/units";
import { orderFormInput } from "../__fixtures__/order-form-inputs";
import { ORDER_FORM_LAYOUT } from "../order-form-layout";
import { page1Frame } from "../order-form-page-1";
import { flattenItems, type SheetItem } from "../sheet-page";
import { drawOutlinePlan } from "./outline-plan";

const L = ORDER_FORM_LAYOUT;
const O = L.page1.outlines;
const FRAME = page1Frame();
const DECK_BOX = FRAME.colorHalves.deck.drawing;
const BOTTOM_BOX = FRAME.colorHalves.bottom.drawing;

type LineItem = Extract<SheetItem, { kind: "line" }>;
type PathItem = Extract<SheetItem, { kind: "path" }>;

type Input = ReturnType<typeof orderFormInput>;

/** The boards walked: every preset, a swallow and a diamond tail, one and two wings, a quad, and the editor's three extremes. */
function boards(): { label: string; input: Input }[] {
  const out: { label: string; input: Input }[] = [];
  for (const preset of BOARD_PRESETS) out.push({ label: preset.id, input: orderFormInput({ preset: preset.id }) });
  const shortboard = orderFormInput();
  out.push({ label: "swallow tail", input: orderFormInput({ outline: { ...shortboard.outline, ...TAIL_PRESETS.swallow } }) });
  out.push({ label: "diamond tail", input: orderFormInput({ outline: { ...shortboard.outline, ...TAIL_PRESETS.diamond } }) });
  out.push({ label: "one wing", input: orderFormInput({ wings: 1 }) });
  out.push({ label: "two wings", input: orderFormInput({ wings: 2 }) });
  out.push({ label: "quad", input: orderFormInput({ preset: "fish", finSetup: "quad" }) });
  out.push({ label: "twin", input: orderFormInput({ preset: "fish", finSetup: "twin" }) });
  // The editor's range: its shortest board at its widest for its length, and its longest.
  out.push({ label: `4'0" x 25"`, input: orderFormInput({ outline: holdOutlineToLength({ ...shortboard.outline, length: inchesToMm(48), widePointWidth: inchesToMm(25) }) }) });
  out.push({ label: `12'0" x 31"`, input: orderFormInput({ preset: "longboard", outline: holdOutlineToLength({ ...orderFormInput({ preset: "longboard" }).outline, length: inchesToMm(144), widePointWidth: inchesToMm(31) }) }) });
  return out;
}

const deck = (input: Input) => drawOutlinePlan(input.outlineGeometry, "deck", input.finPlacement.marks, DECK_BOX);
const bottom = (input: Input) => drawOutlinePlan(input.outlineGeometry, "bottom", input.finPlacement.marks, BOTTOM_BOX);
const byPart = (items: SheetItem[], part: string) => flattenItems(items).filter((i) => "part" in i && i.part === part);

describe("drawOutlinePlan: the deck and the bottom of the board from above, in the TEMPLATE window", () => {
  it("draws a hollow closed outline, the stringer, the centreline, the two 12-inch stations and the widepoint line", () => {
    for (const { label, input } of boards()) {
      const { items } = deck(input);
      const board = byPart(items, "outline-deck-board") as PathItem[];
      expect(board, label).toHaveLength(1);
      expect(board[0].fill, `${label}: hollow`).toBeUndefined();
      expect(board[0].stroke).toBe(L.palette.ink);
      expect(board[0].d[0].op).toBe("M");
      expect(board[0].d[board[0].d.length - 1].op).toBe("Z");
      expect(byPart(items, "outline-deck-stringer"), label).toHaveLength(1);
      expect(byPart(items, "outline-deck-centreline"), label).toHaveLength(1);
      expect(byPart(items, "outline-deck-station"), label).toHaveLength(2);
      expect(byPart(items, "outline-deck-widepoint"), label).toHaveLength(1);
    }
  });

  it("carries no dimensions and no knots: no text, and nothing filled but a fin mark's two dots", () => {
    for (const { label, input } of boards()) {
      for (const drawing of [deck(input), bottom(input)]) {
        const all = flattenItems(drawing.items);
        expect(all.filter((i) => i.kind === "text"), label).toHaveLength(0);
        const filled = all.filter((i) => ("fill" in i && i.fill !== undefined) as boolean);
        expect(filled.every((i) => "part" in i && i.part === "outline-bottom-fin-dot"), label).toBe(true);
      }
    }
  });

  it("DECK draws no fin marks; BOTTOM draws one per fin the fins screen calculated, a line and a dot at each end", () => {
    for (const { label, input } of boards()) {
      expect(byPart(deck(input).items, "fin-mark"), `${label} deck`).toHaveLength(0);
      expect(deck(input).finMarkCount).toBe(0);
      const marks = byPart(bottom(input).items, "fin-mark");
      expect(marks, `${label} bottom`).toHaveLength(input.finPlacement.marks.length);
      expect(bottom(input).finMarkCount).toBe(input.finPlacement.marks.length);
      for (const group of marks) {
        if (group.kind !== "group") throw new Error("a fin mark is a group");
        expect(group.items.map((i) => i.kind)).toEqual(["line", "path", "path"]);
      }
    }
    expect(orderFormInput({ preset: "fish", finSetup: "quad" }).finPlacement.marks.length).toBe(4);
  });

  it("puts each fin mark where the TEMPLATE viewer puts it: from its trailing edge to its leading edge, through the same frame", () => {
    for (const { label, input } of boards()) {
      const { items, mmPerUnit: k, drawn } = bottom(input);
      const { centerlineX, scale, tailPy } = outlineViewMetrics(input.outlineGeometry, true, true);
      const X = (halfWidthIn: number) => drawn.x + (centerlineX + halfWidthIn * scale - (centerlineX - FIXED_FRAME_HALF_W)) * k;
      const Y = (stationIn: number) => drawn.y + (tailPy - stationIn * scale) * k;
      const groups = byPart(items, "fin-mark");
      input.finPlacement.marks.forEach((m, i) => {
        const group = groups[i];
        if (group.kind !== "group") throw new Error("a fin mark is a group");
        const line = group.items[0] as LineItem;
        expect(line.x1, label).toBeCloseTo(X(mmToInches(m.lateral)), 9);
        expect(line.y1).toBeCloseTo(Y(mmToInches(m.offTail)), 9);
        expect(line.x2).toBeCloseTo(X(mmToInches(m.leadingLateral)), 9);
        expect(line.y2).toBeCloseTo(Y(mmToInches(m.leadingOffTail)), 9);
        expect(line.widthMm).toBeCloseTo(O.finStrokeUnits * k, 9);
        expect(line.color).toBe(L.palette.accentInk);
      });
    }
  });

  it("is one window for every board, the board fitted to its height, deck and bottom at one scale", () => {
    const sizes = new Set<string>();
    for (const { label, input } of boards()) {
      const d = deck(input);
      const b = drawOutlinePlan(input.outlineGeometry, "bottom", input.finPlacement.marks, DECK_BOX);
      expect(d.mmPerUnit, label).toBeCloseTo(b.mmPerUnit, 12);
      sizes.add(`${d.drawn.w.toFixed(6)}x${d.drawn.h.toFixed(6)}`);
      // The window is the viewer's own: 2 x FIXED_FRAME_HALF_W wide and VIEW_H tall, scaled by one factor, as large as the box allows, centred.
      expect(d.drawn.w / d.drawn.h, label).toBeCloseTo((2 * FIXED_FRAME_HALF_W) / VIEW_H, 9);
      expect(Math.abs(d.drawn.w - DECK_BOX.w) < 1e-6 || Math.abs(d.drawn.h - DECK_BOX.h) < 1e-6).toBe(true);
    }
    expect(sizes.size, "the window never resizes around the board").toBe(1);
  });

  it("fits a board whose scale is not held to the window's height: nose and tail stand PAD_Y units in from its top and bottom", () => {
    for (const preset of BOARD_PRESETS) {
      const input = orderFormInput({ preset: preset.id });
      const { items, mmPerUnit: k, drawn } = deck(input);
      const board = byPart(items, "outline-deck-board")[0] as PathItem;
      const ys = board.d.flatMap((c) => (c.op === "Z" || c.op === "C" ? [] : [c.y]));
      expect(Math.min(...ys), preset.id).toBeCloseTo(drawn.y + PAD_Y * k, 6);
      expect(Math.max(...ys), preset.id).toBeLessThanOrEqual(drawn.y + (VIEW_H - PAD_Y) * k + 1e-6);
    }
  });

  it("the boards walked really do include a swallow, a diamond and one and two wings", () => {
    const by = Object.fromEntries(boards().map((b) => [b.label, b.input.outline]));
    expect(by["swallow tail"].tail.kind).toBe("swallow");
    expect(by["diamond tail"].tail.kind).toBe("diamond");
    expect(by["one wing"].wings).toHaveLength(1);
    expect(by["two wings"].wings).toHaveLength(2);
  });

  it("draws the outline through exactly the points TEMPLATE's does — a swallow, a diamond and a winged board included", () => {
    for (const { label, input } of boards()) {
      const { items, mmPerUnit: k, drawn } = deck(input);
      const { centerlineX, scale, tailPy } = outlineViewMetrics(input.outlineGeometry, true, true);
      const X = (halfWidthIn: number) => drawn.x + (centerlineX + halfWidthIn * scale - (centerlineX - FIXED_FRAME_HALF_W)) * k;
      const Y = (stationIn: number) => drawn.y + (tailPy - stationIn * scale) * k;
      const pts = input.outlineGeometry.points;
      const expected = [
        ...pts.map((p) => [X(mmToInches(p.halfWidth)), Y(mmToInches(p.station))]),
        ...pts.slice().reverse().map((p) => [X(-mmToInches(p.halfWidth)), Y(mmToInches(p.station))]),
        [X(0), Y(mmToInches(input.outlineGeometry.centreCloseStation))],
      ];
      const board = byPart(items, "outline-deck-board")[0] as PathItem;
      const drawnPoints = board.d.filter((c): c is Extract<typeof c, { op: "M" | "L" }> => c.op === "M" || c.op === "L");
      expect(drawnPoints, label).toHaveLength(expected.length);
      // The path is written to two decimals in the viewer's own units (as the viewer's is), which is a hundredth of a unit.
      const tolerance = 0.006 * k;
      drawnPoints.forEach((c, i) => {
        expect(Math.abs(c.x - expected[i][0]), `${label} point ${i} x`).toBeLessThanOrEqual(tolerance);
        expect(Math.abs(c.y - expected[i][1]), `${label} point ${i} y`).toBeLessThanOrEqual(tolerance);
      });
    }
  });

  it("draws the faint lines in the paper ink with the viewer's dashes, the widepoint line in the same ink with its own dots", () => {
    for (const { label, input } of boards()) {
      const { items, mmPerUnit: k } = deck(input);
      const line = (part: string) => byPart(items, part) as LineItem[];
      for (const part of ["outline-deck-stringer", "outline-deck-centreline", "outline-deck-station", "outline-deck-widepoint"]) {
        for (const l of line(part)) {
          expect(l.color, `${label} ${part}`).toBe(L.palette.stationLine);
          expect(l.widthMm).toBeCloseTo(O.hairUnits * k, 9);
        }
      }
      const dashed = (l: LineItem) => l.dash!.map((d) => d / k);
      expect(dashed(line("outline-deck-stringer")[0]), label).toEqual(O.stringerDashUnits.map((d) => expect.closeTo(d, 9)));
      expect(dashed(line("outline-deck-centreline")[0])).toEqual(O.stringerDashUnits.map((d) => expect.closeTo(d, 9)));
      for (const s of line("outline-deck-station")) expect(dashed(s)).toEqual(O.stationDashUnits.map((d) => expect.closeTo(d, 9)));
      expect(dashed(line("outline-deck-widepoint")[0])).toEqual(O.widepointDashUnits.map((d) => expect.closeTo(d, 9)));
    }
  });

  it("stands the lines on the viewer's own stations: the widepoint, the middle and the 12-inch marks", () => {
    for (const { label, input } of boards()) {
      const g = input.outlineGeometry;
      const f = outlineStationFigures(g);
      const { items, mmPerUnit: k, drawn } = deck(input);
      const { centerlineX, scale, tailPy, tipPy } = outlineViewMetrics(g, true, true);
      const Y = (stationIn: number) => drawn.y + (tailPy - stationIn * scale) * k;
      const lengthIn = mmToInches(g.length);
      const at = (part: string) => (byPart(items, part) as LineItem[]).map((l) => l.y1).sort((a, b) => a - b);
      expect(at("outline-deck-widepoint")[0], label).toBeCloseTo(Y(f.wpYIn), 9);
      expect(at("outline-deck-centreline")[0]).toBeCloseTo(Y(lengthIn / 2), 9);
      expect(at("outline-deck-station")).toEqual([Y(lengthIn - 12), Y(12)].sort((a, b) => a - b).map((y) => expect.closeTo(y, 9)));
      const stringer = (byPart(items, "outline-deck-stringer") as LineItem[])[0];
      expect(stringer.y1).toBeCloseTo(drawn.y + (tipPy - STRINGER_OVERHANG) * k, 9);
      expect(stringer.y2).toBeCloseTo(drawn.y + (tailPy + STRINGER_OVERHANG) * k, 9);
      expect(stringer.x1).toBeCloseTo(drawn.x + FIXED_FRAME_HALF_W * k, 9);
      expect(centerlineX).toBeGreaterThan(0);
    }
  });

  it("never runs outside its half of the box, on any board the editor can make", () => {
    for (const { label, input } of boards()) {
      for (const [drawing, box] of [[deck(input), DECK_BOX] as const, [bottom(input), BOTTOM_BOX] as const]) {
        for (const item of flattenItems(drawing.items)) {
          const points: [number, number][] = [];
          if (item.kind === "line") points.push([item.x1, item.y1], [item.x2, item.y2]);
          if (item.kind === "path") for (const c of item.d) if (c.op !== "Z") points.push([c.x, c.y]);
          for (const [x, y] of points) {
            expect(x, `${label}: ${item.kind} ${"part" in item ? item.part : ""}`).toBeGreaterThanOrEqual(box.x - 1e-6);
            expect(x).toBeLessThanOrEqual(box.x + box.w + 1e-6);
            expect(y).toBeGreaterThanOrEqual(box.y - 1e-6);
            expect(y).toBeLessThanOrEqual(box.y + box.h + 1e-6);
          }
        }
      }
    }
  });

  it("building the same board twice gives identical items", () => {
    const input = orderFormInput({ preset: "fish", finSetup: "quad" });
    expect(bottom(input).items).toEqual(bottom(input).items);
  });
});
