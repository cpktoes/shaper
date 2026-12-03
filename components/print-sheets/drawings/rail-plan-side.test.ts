import { describe, expect, it } from "vitest";
import {
  FIGURE_CONTENT_WIDTH,
  FIGURE_HEIGHT,
  KEY_ROW_MIN_WIDTH_PX,
  RAIL_REFERENCE_LEGEND,
  formatTaperTuckRange,
} from "@/components/rails/rail-plan-side-frame";
import {
  GATEABLE_RAIL_REFERENCE_GROUPS,
  PLAN_REF_IMAGE_SRC,
  PLAN_REF_PATHS,
  REF_DASH_PX,
  REF_GROUP_COLORS,
  SIDE_REF_PATHS,
  type RailReferenceGroup,
} from "@/components/rails/rail-reference-paths";
import { stationLabel } from "@/lib/geometry/measure-display";
import { DOT_MM, ORDER_FORM_LAYOUT } from "../order-form-layout";
import { flattenItems, type SheetItem } from "../sheet-page";
import { capHeightMm, textWidthMm } from "../sheet-text";
import { drawRailPlanSide } from "./rail-plan-side";

const L = ORDER_FORM_LAYOUT;
const F = L.instructionsPage.figure;

type TextItem = Extract<SheetItem, { kind: "text" }>;
type PathItem = Extract<SheetItem, { kind: "path" }>;

/** The card as the page gives it at its natural size: 190.41 mm wide, the 502-dot cap tall. */
const CARD = { x: 9.85, y: 136.7, w: 190.41, h: F.drawingHeightMm + 2 * (F.cardBorderMm + F.cardPaddingMm) };

const ALL = [...GATEABLE_RAIL_REFERENCE_GROUPS];
const TWO_OFF: RailReferenceGroup[] = ALL.filter((g) => g !== "deckBand2" && g !== "tuckBlend");

function draw(groups: readonly RailReferenceGroup[], system: "imperial" | "metric" = "imperial", card = CARD) {
  return drawRailPlanSide(card, groups, system);
}

function parts(items: readonly SheetItem[], name: string): SheetItem[] {
  return flattenItems(items).filter((item) => "part" in item && item.part === name);
}

/** How many of the two reference path lists a set of ticked lines leaves (the side view's own board outline is never ticked off). */
function expectedLines(groups: readonly RailReferenceGroup[]) {
  const on = new Set(groups);
  const keep = (g: RailReferenceGroup) => g === "black" || on.has(g);
  return { plan: PLAN_REF_PATHS.filter((p) => keep(p.group)), side: SIDE_REF_PATHS.filter((p) => keep(p.group)) };
}

describe("drawRailPlanSide: only the lines the shaper left ticked", () => {
  it("every line ticked: every ported path is drawn, plan and side", () => {
    const { items } = draw(ALL);
    expect(parts(items, "rail-figure-plan-line")).toHaveLength(PLAN_REF_PATHS.length);
    expect(parts(items, "rail-figure-side-line")).toHaveLength(SIDE_REF_PATHS.length);
  });

  it("two lines unticked: exactly their paths are gone, every other path stays", () => {
    const { items } = draw(TWO_OFF);
    const want = expectedLines(TWO_OFF);
    expect(parts(items, "rail-figure-plan-line")).toHaveLength(want.plan.length);
    expect(parts(items, "rail-figure-side-line")).toHaveLength(want.side.length);
    expect(want.plan.length).toBeLessThan(PLAN_REF_PATHS.length);
    expect(want.side.length).toBeLessThan(SIDE_REF_PATHS.length);
    const colours = new Set(
      [...parts(items, "rail-figure-plan-line"), ...parts(items, "rail-figure-side-line")].map((item) => (item as PathItem).stroke),
    );
    // Deck Band 2 is blue (#4472C4) and the tuck blend purple (#7030A0) — but Deck Mark 3 is blue and Rail Tuck 1 purple too, so
    // check by count rather than by hue: nothing was drawn for the unticked groups.
    expect(colours.size).toBeGreaterThan(0);
  });

  it("no line ticked: the board's own outline in the side view still draws, and nothing else of the lines", () => {
    const { items, key } = draw([]);
    expect(parts(items, "rail-figure-plan-line")).toHaveLength(0);
    const blacks = SIDE_REF_PATHS.filter((p) => p.group === "black").length;
    expect(parts(items, "rail-figure-side-line")).toHaveLength(blacks);
    expect(key).toBeNull();
    expect(parts(items, "rail-figure-key-name")).toHaveLength(0);
    expect(parts(items, "rail-figure-key-swatch")).toHaveLength(0);
  });

  it("each path is stroked in its group's print colour, width and dash (the side outline in the print's ink)", () => {
    const { items, drawing } = draw(ALL);
    const lines = [...parts(items, "rail-figure-plan-line"), ...parts(items, "rail-figure-side-line")] as PathItem[];
    const all = [...PLAN_REF_PATHS, ...SIDE_REF_PATHS];
    expect(lines).toHaveLength(all.length);
    // Plan paths are drawn first, then side paths; the figure stretches each view box to its column, so a unit is worth the mean scale.
    lines.forEach((line) => {
      expect(line.fill).toBeUndefined();
      expect((line.strokeMm ?? 0) > 0).toBe(true);
    });
    const plan = (parts(items, "rail-figure-plan-line") as PathItem[]).map((p, i) => ({ item: p, source: PLAN_REF_PATHS[i] }));
    const side = (parts(items, "rail-figure-side-line") as PathItem[]).map((p, i) => ({ item: p, source: SIDE_REF_PATHS[i] }));
    for (const { item, source } of [...plan, ...side]) {
      expect(item.stroke, source.group).toBe(source.group === "black" ? L.palette.ink : REF_GROUP_COLORS[source.group]);
      const dashed = REF_DASH_PX[source.dash] !== "none";
      expect(item.dash !== undefined, `${source.group} dash`).toBe(dashed);
    }
    // A marked line (Deck Mark 1) is heavier than a band (Deck Band 1), as the screen draws it (0.055 against 0.035 units).
    const mark = plan.find((p) => p.source.group === "deckMark1")!.item;
    const band = plan.find((p) => p.source.group === "deckBand1")!.item;
    expect(mark.strokeMm!).toBeGreaterThan(band.strokeMm!);
    expect(mark.strokeMm! / band.strokeMm!).toBeCloseTo(0.055 / 0.035, 1);
    expect(drawing.w).toBeGreaterThan(0);
  });

  it("the plan view's picture fills the plan column, under its lines", () => {
    const { items } = draw(ALL);
    const flat = flattenItems(items);
    const image = flat.find((item) => item.kind === "image");
    expect(image).toMatchObject({ kind: "image", src: PLAN_REF_IMAGE_SRC });
    const firstPlanLine = flat.findIndex((item) => "part" in item && item.part === "rail-figure-plan-line");
    expect(flat.indexOf(image!)).toBeLessThan(firstPlanLine);
  });
});

describe("drawRailPlanSide: the key names exactly the ticked lines, in the legend's own order", () => {
  it("every line ticked: the nine names in the prototype's order, each with a swatch in the line's own print colour", () => {
    const { items, keyNames } = draw(ALL);
    expect(keyNames).toEqual(RAIL_REFERENCE_LEGEND.map((e) => e.label));
    expect(parts(items, "rail-figure-key-name").map((i) => (i as TextItem).text)).toEqual(keyNames);
    const swatches = parts(items, "rail-figure-key-swatch") as PathItem[];
    expect(swatches.map((s) => s.fill)).toEqual(RAIL_REFERENCE_LEGEND.map((e) => REF_GROUP_COLORS[e.key]));
  });

  it("the order of ticking never matters: the legend's order decides", () => {
    const backwards = [...TWO_OFF].reverse();
    expect(draw(backwards).keyNames).toEqual(draw(TWO_OFF).keyNames);
    expect(draw(["railTuck1", "deckMark1"]).keyNames).toEqual(["Deck Mark 1", "Rail Tuck 1"]);
  });

  it("two lines unticked: their names are gone from the key, the other seven stay", () => {
    const { keyNames } = draw(TWO_OFF);
    expect(keyNames).toHaveLength(7);
    expect(keyNames).not.toContain("Deck Band 2");
    expect(keyNames).not.toContain("Tuck blend to hard tail");
  });

  it("is a key, not a control: plain text and dots, no link, one name to a line of the paper", () => {
    const { items } = draw(ALL);
    const names = parts(items, "rail-figure-key-name") as TextItem[];
    for (const n of names) expect(n.link).toBeUndefined();
    // No name wraps at the page's size: one line each, a line pitch apart.
    expect(names).toHaveLength(9);
    const ys = names.map((n) => n.y);
    for (let i = 1; i < ys.length; i++) expect(ys[i] - ys[i - 1]).toBeCloseTo(ys[1] - ys[0], 9);
  });

  it("stands in the blank paper beside the drawing, clear of it and inside the card", () => {
    const { key, drawing } = draw(ALL);
    expect(key).not.toBeNull();
    expect(key!.x).toBeCloseTo(drawing.x + drawing.w + 12 * DOT_MM, 9);
    expect(key!.x + key!.w).toBeLessThanOrEqual(CARD.x + CARD.w - F.cardBorderMm - F.cardPaddingMm + 1e-9);
  });

  it("is not drawn when the card's inside is too narrow for it (below the screen's own 486-dot row), and the drawing is centred", () => {
    const narrow = { ...CARD, w: (KEY_ROW_MIN_WIDTH_PX - 1) * DOT_MM + 2 * (F.cardBorderMm + F.cardPaddingMm) };
    const { key, drawing, keyNames } = draw(ALL, "imperial", narrow);
    expect(key).toBeNull();
    expect(keyNames).toEqual([]);
    const inner = narrow.x + F.cardBorderMm + F.cardPaddingMm;
    const innerW = narrow.w - 2 * (F.cardBorderMm + F.cardPaddingMm);
    expect(drawing.x - inner).toBeCloseTo(inner + innerW - (drawing.x + drawing.w), 9);
  });
});

describe("drawRailPlanSide: the note, the labels and the size", () => {
  for (const system of ["imperial", "metric"] as const) {
    it(`${system}: the taper note reads the taper range in the shaper's system`, () => {
      const { items, note } = draw(ALL, system);
      expect(note).toEqual(["Taper Tuck to", "a Sharp Edge at", `${formatTaperTuckRange(system)} off Tail`]);
      expect(parts(items, "rail-figure-note").map((i) => (i as TextItem).text)).toEqual(note);
      expect(note[2]).toBe(system === "metric" ? "40.6-55.9 cm off Tail" : `16-22" off Tail`);
    });

    it(`${system}: the station labels read the station in the shaper's system, and @Center between them`, () => {
      const { items } = draw(ALL, system);
      const stations = (parts(items, "rail-figure-station") as TextItem[]).map((t) => t.text);
      // A station is a distance along the board, so a dim: the 12" station reads 30.5 cm in Metric, the same digits as every other dim.
      expect(stations).toEqual(system === "metric" ? ["30.5 cm", "30.5 cm"] : [`12"`, `12"`]);
      expect(stations).toEqual([stationLabel(system), stationLabel(system)]);
      expect((parts(items, "rail-figure-center")[0] as TextItem).text).toBe("@Center");
    });
  }

  it("the drawing is as tall as the card's inside, its width the prototype's own shape, and sits inside the card", () => {
    const { drawing } = draw(ALL);
    const chrome = F.cardBorderMm + F.cardPaddingMm;
    expect(drawing.h).toBeCloseTo(CARD.h - 2 * chrome, 9);
    expect(drawing.h).toBeCloseTo(F.drawingHeightMm, 9);
    expect(drawing.w / drawing.h).toBeCloseTo(FIGURE_CONTENT_WIDTH / FIGURE_HEIGHT, 9);
    expect(drawing.x).toBeGreaterThanOrEqual(CARD.x + chrome - 1e-9);
    expect(drawing.y).toBeCloseTo(CARD.y + chrome, 9);
  });

  it("a smaller card shrinks the drawing with it, shape kept", () => {
    const small = { ...CARD, h: CARD.h * 0.6 };
    const { drawing } = draw(ALL, "imperial", small);
    const chrome = F.cardBorderMm + F.cardPaddingMm;
    expect(drawing.h).toBeCloseTo(small.h - 2 * chrome, 9);
    expect(drawing.w / drawing.h).toBeCloseTo(FIGURE_CONTENT_WIDTH / FIGURE_HEIGHT, 9);
  });

  it("every item stands inside the card, at the page's size and at a smaller one, in both systems", () => {
    for (const system of ["imperial", "metric"] as const) {
      for (const scale of [1, 0.8, 0.6]) {
        const card = { ...CARD, h: CARD.h * scale };
        for (const groups of [ALL, TWO_OFF, []]) {
          const { items } = draw(groups, system, card);
          for (const item of flattenItems(items)) {
            if (item.kind === "text") {
              const w = textWidthMm(item.text, item.sizePt, item.weight, item.letterSpacingEm);
              const x0 = item.align === "center" ? item.x - w / 2 : item.align === "right" ? item.x - w : item.x;
              const high = capHeightMm(item.sizePt, item.weight);
              expect(x0, item.text).toBeGreaterThanOrEqual(card.x);
              expect(x0 + w, item.text).toBeLessThanOrEqual(card.x + card.w);
              expect(item.y - high, item.text).toBeGreaterThanOrEqual(card.y);
              expect(item.y, item.text).toBeLessThanOrEqual(card.y + card.h);
            } else if (item.kind === "image") {
              expect(item.x).toBeGreaterThanOrEqual(card.x);
              expect(item.y).toBeGreaterThanOrEqual(card.y);
              expect(item.x + item.w).toBeLessThanOrEqual(card.x + card.w + 1e-9);
              expect(item.y + item.h).toBeLessThanOrEqual(card.y + card.h + 1e-9);
            }
          }
        }
      }
    }
  });

  it("building twice gives identical items", () => {
    expect(JSON.stringify(draw(TWO_OFF))).toBe(JSON.stringify(draw(TWO_OFF)));
  });
});
