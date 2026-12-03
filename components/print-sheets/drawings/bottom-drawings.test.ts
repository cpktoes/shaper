import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BOTTOM_COPY } from "@/components/bottom/bottom-copy";
import {
  BOTTOM_SHEET_GAUGE_LINE_ONE,
  BOTTOM_SHEET_HEIGHT_LABEL_BASELINE,
  BOTTOM_SHEET_LABEL_DOTS,
  BOTTOM_SHEET_SHADE_OPACITY,
  BOTTOM_SHEET_VALUE_DOTS,
  bottomSheetRowName,
  bottomTopViewPlan,
} from "@/components/summary/bottom-sheet-draw";
import { BOTTOM_SECTION_BOX, BOTTOM_TOP_VIEW, bottomSheetLayout } from "@/components/summary/bottom-sheet-fit";
import { bottomContourLines, bottomShadeBands, sectionHeightLabel, SECTION_WORDS_MIN_BOX } from "@/lib/geometry/bottom-draw";
import { silhouette } from "@/lib/geometry/screen-tiles";
import { orderFormInput, type BottomPicks } from "../__fixtures__/order-form-inputs";
import type { OrderFormSheetInput } from "../order-form-input";
import { ORDER_FORM_LAYOUT } from "../order-form-layout";
import { flattenItems, type SheetItem } from "../sheet-page";
import { mmToPoints, textWidthMm } from "../sheet-text";
import { drawBottomSection, planBottomSection, sectionHeightMm } from "./bottom-section";
import { drawBottomTopView, topViewHeightMm } from "./bottom-top-view";

const L = ORDER_FORM_LAYOUT;
const V = L.bottomPages.topView;
const S = L.bottomPages.section;

type TextItem = Extract<SheetItem, { kind: "text" }>;
type LineItem = Extract<SheetItem, { kind: "line" }>;
type PathItem = Extract<SheetItem, { kind: "path" }>;
type GroupItem = Extract<SheetItem, { kind: "group" }>;

const EVERY: BottomPicks = { nose: "Teardrop Nose Concave", center: "Early Double Concave", tail: "Spiral Vee", channels: 8 };
const ONE: BottomPicks = { center: "Deep Single Concave" };
const DOUBLE_VEE: BottomPicks = { center: "Early Double Concave", tail: "Spiral Vee" };

function boards(): { label: string; input: OrderFormSheetInput }[] {
  const out: { label: string; input: OrderFormSheetInput }[] = [];
  for (const [set, picks] of [["one", ONE], ["every", EVERY], ["twoCuts", DOUBLE_VEE]] as const) {
    for (const preset of ["shortboard", "fish", "longboard"] as const) {
      out.push({ label: `${preset} ${set}`, input: orderFormInput({ preset, bottomPicks: picks }) });
    }
  }
  out.push({ label: "a 12'0\" board with every cut", input: orderFormInput({ bottomPicks: EVERY, size: { lengthIn: 144, widthIn: 31 } }) });
  out.push({ label: "a swallow tail with channels", input: orderFormInput({ preset: "fish", bottomPicks: { ...EVERY, nose: undefined } }) });
  return out;
}

const layoutOf = (input: OrderFormSheetInput) =>
  bottomSheetLayout(input.resolvedBottom, input.bottomBoard, input.system, input.finPlacement.marks.some((m) => m.role === "front"));

function planOf(input: OrderFormSheetInput) {
  const layout = layoutOf(input);
  return {
    layout,
    plan: bottomTopViewPlan({
      board: input.bottomBoard,
      resolved: input.resolvedBottom,
      outlineGeometry: input.outlineGeometry,
      finPlacement: input.finPlacement,
      system: input.system,
      layout,
    }),
  };
}

const BOX = { x: 20, y: 30, w: 186.65, h: 0 };

function topView(input: OrderFormSheetInput) {
  const { layout, plan } = planOf(input);
  const box = { ...BOX, h: topViewHeightMm(plan, BOX.w) };
  const items = drawBottomTopView(plan, box);
  return { layout, plan, box, items, flat: flattenItems(items), k: box.w / BOTTOM_TOP_VIEW.width };
}

/** The points of a closed path, in order. */
function points(path: PathItem): [number, number][] {
  return path.d.flatMap((c) => (c.op === "M" || c.op === "L" ? [[c.x, c.y] as [number, number]] : []));
}

describe("the layout's sizes are the live page's own (so the two cannot disagree while they live side by side)", () => {
  it("the labels' sizes, the shade's strength and the gauge placement are today's", () => {
    expect(V.labelDots).toBe(BOTTOM_SHEET_LABEL_DOTS);
    expect(V.valueDots).toBe(BOTTOM_SHEET_VALUE_DOTS);
    expect(V.shadeOpacity).toBe(BOTTOM_SHEET_SHADE_OPACITY);
    expect(S.labelDots).toBe(BOTTOM_SHEET_LABEL_DOTS);
    expect(S.valueDots).toBe(BOTTOM_SHEET_VALUE_DOTS);
    expect(S.heightBaselineDots).toBe(BOTTOM_SHEET_HEIGHT_LABEL_BASELINE);
    expect(BOTTOM_SHEET_GAUGE_LINE_ONE).toBe(15);
  });

  it("the dashes are the app's own tokens: stringer 16 4 4 4, stations 5 4, widepoint 2 3, trough 1 3", () => {
    expect([...V.stringerDashDots]).toEqual([16, 4, 4, 4]);
    expect([...V.stationDashDots]).toEqual([5, 4]);
    expect([...V.widepointDashDots]).toEqual([2, 3]);
    expect([...V.troughDashDots]).toEqual([1, 3]);
    expect([...S.stringerDashDots]).toEqual([16, 4, 4, 4]);
    expect([...S.straightedgeDashDots]).toEqual([5, 4]);
  });
});

describe("the bottom from above", () => {
  for (const { label, input } of boards()) {
    describe(label, () => {
      const { layout, plan, box, items, flat, k } = topView(input);
      const X = (station: number) => box.x + plan.X(station) * k;
      const Y = (across: number) => box.y + (plan.Y(across) - plan.box.top) * k;

      it("is one group clipped to its box, and everything lies inside it", () => {
        expect(items).toHaveLength(1);
        const group = items[0] as GroupItem;
        expect(group.clip).toEqual(box);
        for (const item of flat) {
          if (item.kind === "line") {
            // A line may run to the clip's edge but never further in a sense that matters: the ends are inside the box or clipped.
            for (const [x, y] of [[item.x1, item.y1], [item.x2, item.y2]]) {
              expect(x).toBeGreaterThanOrEqual(box.x - 0.5);
              expect(x).toBeLessThanOrEqual(box.x + box.w + 0.5);
              expect(y).toBeGreaterThanOrEqual(box.y - 0.5);
              expect(y).toBeLessThanOrEqual(box.y + box.h + 0.5);
            }
          }
          if (item.kind === "text") {
            const width = textWidthMm(item.text, item.sizePt, item.weight, item.letterSpacingEm);
            const left = item.align === "right" ? item.x - width : item.align === "center" ? item.x - width / 2 : item.x;
            expect(left, `"${item.text}" left`).toBeGreaterThanOrEqual(box.x - 0.2);
            expect(left + width, `"${item.text}" right`).toBeLessThanOrEqual(box.x + box.w + 0.2);
            expect(item.y, `"${item.text}" baseline`).toBeLessThanOrEqual(box.y + box.h + 0.2);
            expect(item.y, `"${item.text}" top`).toBeGreaterThanOrEqual(box.y);
          }
        }
      });

      it("draws the board's outline through exactly the points the bottom view's own silhouette gives, hollow, in ink", () => {
        const outline = flat.find((i): i is PathItem => i.kind === "path" && i.part === "bottom-top-board")!;
        expect(outline.fill).toBeUndefined();
        expect(outline.stroke).toBe(L.palette.ink);
        expect(outline.strokeMm).toBeCloseTo(V.boardStrokeDots * k, 9);
        const edge = silhouette(input.outlineGeometry);
        const pts = points(outline);
        expect(pts).toHaveLength(edge.length);
        edge.forEach(({ station, w }, i) => {
          // The picture's own path data is written to one decimal of a dot.
          expect(Math.abs(pts[i][0] - X(station)), `point ${i} along`).toBeLessThan(0.05 * k + 1e-9);
          expect(Math.abs(pts[i][1] - Y(w)), `point ${i} across`).toBeLessThan(0.05 * k + 1e-9);
        });
      });

      it("washes one level of shade for every 1/32\" of depth, each a tint, all clipped to the outline", () => {
        const inside = flat.find((i): i is GroupItem => i.kind === "group" && i.part === "bottom-top-inside")!;
        const outline = flat.find((i): i is PathItem => i.kind === "path" && i.part === "bottom-top-board")!;
        expect(inside.clipPath).toEqual(outline.d);
        const levels = bottomShadeBands(input.resolvedBottom, input.bottomBoard);
        expect(levels.length).toBeGreaterThan(0);
        const shades = inside.items.filter((i): i is GroupItem => i.kind === "group" && i.part === "bottom-top-shade");
        expect(shades).toHaveLength(levels.length);
        for (const shade of shades) {
          expect(shade.opacity).toBe(BOTTOM_SHEET_SHADE_OPACITY);
          const path = shade.items[0] as PathItem;
          expect(path.fill).toBe(L.palette.inkMuted);
          expect(path.stroke).toBeUndefined();
        }
      });

      it("draws a faint line at every 1/16\", the stringer, the wide point and the front fins' station, and every pencil line", () => {
        const inside = flat.find((i): i is GroupItem => i.kind === "group" && i.part === "bottom-top-inside")!;
        const contours = inside.items.filter((i): i is PathItem => i.kind === "path" && i.part === "bottom-top-contour");
        expect(contours).toHaveLength(bottomContourLines(input.resolvedBottom, input.bottomBoard).length);
        for (const c of contours) {
          expect(c.stroke).toBe(L.palette.stationLine);
          expect(c.strokeMm).toBeCloseTo(V.hairDots * k, 9);
        }
        const stringer = inside.items.find((i): i is LineItem => i.kind === "line" && i.part === "bottom-top-stringer")!;
        expect(stringer.dash).toEqual(V.stringerDashDots.map((d) => d * k));
        // Along the board from the tail's end to the nose's, across its middle.
        expect(Math.abs(stringer.y1 - Y(0))).toBeLessThan(1e-9);
        const wide = inside.items.find((i): i is LineItem => i.kind === "line" && i.part === "bottom-top-widepoint")!;
        expect(Math.abs(wide.x1 - X(input.bottomBoard.widePoint))).toBeLessThan(1e-9);
        expect(wide.dash).toEqual(V.widepointDashDots.map((d) => d * k));
        const fins = inside.items.find((i): i is LineItem => i.kind === "line" && i.part === "bottom-top-front-fins")!;
        expect(Math.abs(fins.x1 - X(input.bottomBoard.frontFins))).toBeLessThan(1e-9);
        expect(fins.dash).toEqual(V.stationDashDots.map((d) => d * k));
        // Pencil lines: a trough's dotted, every other in the pencil ink.
        for (const p of inside.items.filter((i): i is PathItem => i.kind === "path" && !!i.part?.startsWith("bottom-top-pencil"))) {
          if (p.part === "bottom-top-pencil-trough") expect(p.dash).toEqual(V.troughDashDots.map((d) => d * k));
          else expect(p.stroke).toBe(L.palette.pencilLine);
        }
        expect(inside.items.filter((i) => i.kind === "path" && i.part?.startsWith("bottom-top-pencil")).length).toBe(plan.paths.pencil.length);
      });

      it("a dotted line down the board at each cut's deepest station", () => {
        const dotted = flat.filter((i): i is LineItem => i.kind === "line" && !!i.part?.startsWith("bottom-top-deepest-"));
        expect(dotted).toHaveLength(layout.cuts.length);
        layout.cuts.forEach((cut, r) => {
          const line = dotted.find((d) => d.part === `bottom-top-deepest-${cut.key}`)!;
          expect(Math.abs(line.x1 - X(plan.rows[r].lower.deepest))).toBeLessThan(1e-9);
          expect(line.dash).toEqual(V.troughDashDots.map((d) => d * k));
          expect(line.color).toBe(L.palette.ink);
        });
      });

      it("draws every fin as a rounded line, the width of the screen's, in the accent ink", () => {
        const fins = flat.filter((i): i is LineItem => i.kind === "line" && i.part === "bottom-top-fin");
        expect(fins).toHaveLength(input.finPlacement.marks.length);
        for (const fin of fins) {
          expect(fin.color).toBe(L.palette.accentInk);
          expect(fin.cap).toBe("round");
          expect(fin.widthMm).toBeCloseTo(V.finStrokeDots * k, 9);
        }
      });

      it("names the wide point and the front fins above the board, and each cut's row below it with Start, Deepest and End ticked", () => {
        expect(flat.filter((i) => i.kind === "line" && i.part === "bottom-top-upper-tick")).toHaveLength(2);
        const upper = flat.filter((i): i is TextItem => i.kind === "text" && i.part === "bottom-top-upper-label");
        for (const text of upper) {
          expect(text.sizePt).toBeCloseTo(mmToPoints(V.labelDots * k), 9);
          expect(text.letterSpacingEm).toBe(V.labelTrackingEm);
          expect(text.weight).toBe(700);
        }
        // The labels that stand are the placed ones, in the rule's words.
        expect(upper.map((t) => t.text)).toEqual(plan.upper.filter((p) => p.show).map((p) => p.text));
        const names = flat.filter((i): i is TextItem => i.kind === "text" && i.part === "bottom-top-row-name").map((t) => t.text);
        expect(names).toEqual(layout.cuts.map((cut) => bottomSheetRowName(cut)));
        expect(flat.filter((i) => i.kind === "line" && i.part === "bottom-top-row-tick")).toHaveLength(3 * layout.cuts.length);
        expect(flat.filter((i) => i.kind === "line" && i.part === "bottom-top-row-rule")).toHaveLength(layout.cuts.length);
        // A name and its value are two runs, the value in medium weight at the value's size; together they are the screen's `START 58"`.
        const values = flat.filter((i): i is TextItem => i.kind === "text" && i.part === "bottom-top-row-label-value");
        for (const value of values) {
          expect(value.weight).toBe(500);
          expect(value.sizePt).toBeCloseTo(mmToPoints(V.valueDots * k), 9);
        }
        const shown = plan.rows.flatMap((row) => row.lower.marks.filter((_, i) => row.placed[i].show).map((m) => m.value));
        expect(values.map((v) => v.text)).toEqual(shown);
      });

      it("the picture is as tall for its width as the viewer's own box", () => {
        expect(box.h).toBeCloseTo((box.w * plan.box.height) / BOTTOM_TOP_VIEW.width, 9);
      });
    });
  }
});

describe("a cross-section at each cut's deepest station", () => {
  for (const { label, input } of boards()) {
    describe(label, () => {
      const layout = layoutOf(input);
      const lone = layout.cuts.length === 1;
      const widthMm = lone ? 186.65 : 90.95;
      for (const cut of layout.cuts) {
        it(`${cut.key}: the slab, the straightedge, the gauges and their values, inside its box`, () => {
          const plan = planBottomSection({
            cut,
            lone,
            resolved: input.resolvedBottom,
            board: input.bottomBoard,
            system: input.system,
            bottomSectionAt: input.bottomSectionAt,
          });
          const boxDots = lone ? BOTTOM_SECTION_BOX.lone : BOTTOM_SECTION_BOX.pair;
          expect(plan.widthDots).toBe(boxDots.width);
          const box = { x: 12, y: 40, w: widthMm, h: sectionHeightMm(plan, widthMm) };
          const items = drawBottomSection(plan, box);
          const flat = flattenItems(items);
          const k = box.w / plan.widthDots;
          expect((items[0] as GroupItem).clip).toEqual(box);

          // The height written in the corner, as the screen writes it.
          const height = flat.find((i): i is TextItem => i.kind === "text" && !!i.part?.endsWith("-height"))!;
          expect(height.text).toBe(sectionHeightLabel(plan.drawing));
          expect(Math.abs(height.y - (box.y + BOTTOM_SHEET_HEIGHT_LABEL_BASELINE * k))).toBeLessThan(1e-9);

          // The slab: one hollow closed line, or a swallow's two.
          const slabs = flat.filter((i): i is PathItem => i.kind === "path" && !!i.part?.endsWith("-slab"));
          expect(slabs).toHaveLength(plan.drawing.pieces.length);
          for (const slab of slabs) {
            expect(slab.fill).toBeUndefined();
            expect(slab.stroke).toBe(L.palette.ink);
            expect(slab.strokeMm).toBeCloseTo(S.pieceStrokeDots * k, 9);
          }
          // The break line only where the slab would not fit: a white wash, then the ink.
          expect(flat.filter((i) => i.kind === "path" && i.part?.endsWith("-break-wash"))).toHaveLength(plan.drawing.breakPath ? 1 : 0);
          expect(flat.filter((i) => i.kind === "path" && i.part?.endsWith("-break"))).toHaveLength(plan.drawing.breakPath ? 1 : 0);
          // The straightedge: rail to rail, in the short dash.
          const edge = flat.find((i): i is LineItem => i.kind === "line" && !!i.part?.endsWith("-straightedge"))!;
          expect(edge.dash).toEqual(S.straightedgeDashDots.map((d) => d * k));
          expect(edge.color).toBe(L.palette.ink);
          // PLANED BOTTOM only in a box wide enough for words.
          const planed = flat.filter((i): i is TextItem => i.kind === "text" && !!i.part?.endsWith("-planed-bottom"));
          expect(planed).toHaveLength(boxDots.width >= SECTION_WORDS_MIN_BOX ? 1 : 0);
          if (planed[0]) expect(planed[0].text).toBe(BOTTOM_COPY.planedBottom);
          // The stringer line down a whole slab.
          expect(flat.filter((i) => i.kind === "line" && i.part?.endsWith("-stringer"))).toHaveLength(plan.drawing.stringer ? 1 : 0);

          // The gauges: each has its dimension lines with a tick at each end, and each value is where the placement rule put it.
          for (const gauge of plan.gauges) {
            const group = flat.find((i): i is GroupItem => i.kind === "group" && i.part === `bottom-section-${cut.key}-gauge-${gauge.kind}`);
            expect(group, gauge.kind).toBeDefined();
            const lines = flattenItems(group!.items).filter((i): i is LineItem => i.kind === "line");
            expect(lines.filter((l) => l.part?.endsWith("-line"))).toHaveLength(gauge.lines.length);
            expect(lines.filter((l) => l.part?.endsWith("-tick"))).toHaveLength(2 * gauge.lines.length);
            expect(lines.filter((l) => l.part?.endsWith("-extension"))).toHaveLength(gauge.extensions.length);
            for (const tick of lines.filter((l) => l.part?.endsWith("-tick"))) {
              expect(tick.x2 - tick.x1).toBeCloseTo(2 * S.tickHalfDots * k, 9);
              expect(tick.widthMm).toBeCloseTo(S.tickStrokeDots * k, 9);
            }
          }
          const values = flat.filter((i): i is TextItem => i.kind === "text" && !!i.part?.endsWith("-gauge-value"));
          expect(values.map((v) => v.text)).toEqual(plan.labels.values.filter((v) => v !== null).map((v) => v!.text));
          for (const value of values) {
            expect(value.sizePt).toBeCloseTo(mmToPoints(S.valueDots * k), 9);
            expect(value.weight).toBe(500);
            const width = textWidthMm(value.text, value.sizePt, 500);
            const anchor = plan.labels.values.find((v) => v && v.text === value.text)!.anchor;
            const left = anchor === "start" ? value.x : anchor === "end" ? value.x - width : value.x - width / 2;
            expect(left, `"${value.text}" left`).toBeGreaterThanOrEqual(box.x - 0.1);
            expect(left + width, `"${value.text}" right`).toBeLessThanOrEqual(box.x + box.w + 0.1);
            expect(value.y, `"${value.text}" foot`).toBeLessThanOrEqual(box.y + box.h + 0.1);
          }
        });
      }
    });
  }

  it("ends its foam where the litres' own section ends it: the section is built with the store's seam, never one of its own", () => {
    // Mirrors the check on the live page (design-store.test.ts): the drawing takes the litres' section at the station and
    // hands it to `bottomSection` as its `seam`.
    const source = readFileSync(new URL("./bottom-section.ts", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "");
    expect(source).toMatch(/const seam = input\.bottomSectionAt\(cut\.deepest\)/);
    const calls = [...source.matchAll(/\bbottomSection\(/g)];
    expect(calls.length).toBeGreaterThan(0);
    expect(source).toMatch(/bottomSection\([^;]*\{\s*live:\s*null,\s*seam\s*\}\s*\)/);
    expect(source).not.toMatch(/\bboardSections\(|\bbuiltSectionAt\(/);
  });
});
