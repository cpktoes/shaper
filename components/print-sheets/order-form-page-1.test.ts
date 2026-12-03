import { describe, expect, it } from "vitest";
import { presetDesignFields } from "@/lib/blanks/preset-blanks";
import { BOARD_LENGTH_RANGE_IN, WIDEPOINT_WIDTH_RANGE_IN, WIDE_BOARD_WIDEPOINT_MAX_IN } from "@/lib/geometry/board";
import { FIN_SYSTEMS } from "@/lib/geometry/fins";
import { formatDim, formatLength, formatSignedDim } from "@/lib/geometry/measure-display";
import { BOARD_PRESETS } from "@/lib/geometry/presets";
import { inchesToMm, mm } from "@/lib/geometry/units";
import { dimensionValueFitStep } from "@/components/summary/dimension-fit";
import { orderFormInput, orderFormTestBoards } from "./__fixtures__/order-form-inputs";
import { ORDER_FORM_LAYOUT } from "./order-form-layout";
import { page1DimCells, page1Frame, sharedPlotAxisMin } from "./order-form-page-1";
import { sheetContentBox } from "./order-form-page-2";
import { buildOrderFormSheets } from "./order-form-sheets";
import { ORDER_FORM_WORDS, dimensionsRow, volumeLitresText } from "./order-form-words";
import { flattenItems, type SheetItem } from "./sheet-page";
import { capHeightMm, missingGlyphs, pointsToMm, textWidthMm } from "./sheet-text";

const L = ORDER_FORM_LAYOUT;
const P1 = L.page1;
const EPS = 1e-6;

type TextItem = Extract<SheetItem, { kind: "text" }>;
type LineItem = Extract<SheetItem, { kind: "line" }>;
type RectItem = Extract<SheetItem, { kind: "rect" }>;

function texts(items: readonly SheetItem[]): TextItem[] {
  return flattenItems(items).filter((item): item is TextItem => item.kind === "text");
}
function byPart(items: readonly SheetItem[], name: string): TextItem[] {
  return texts(items).filter((item) => item.part === name);
}
function one<T extends SheetItem>(items: readonly SheetItem[], name: string): T {
  const found = flattenItems(items).filter((item) => "part" in item && item.part === name);
  if (found.length !== 1) throw new Error(`expected one ${name}, found ${found.length}`);
  return found[0] as T;
}

/** A 12'0" Longboard, the longest board the app makes. */
function twelveFoot(system: "imperial" | "metric") {
  const preset = BOARD_PRESETS.find((p) => p.id === "longboard");
  if (!preset) throw new Error("no longboard");
  const outline = { ...presetDesignFields(preset).outline, length: mm(inchesToMm(143 + 15 / 16)) };
  return orderFormInput({ preset: "longboard", outline, system });
}

/** The page's sheet-relative coordinates are the measuring pass's: add the sheet's own corner to compare. */
const sx = (rel: number) => rel + L.sheet.x;
const sy = (rel: number) => rel + L.sheet.y;

describe("page 1's dimensions row", () => {
  for (const system of ["imperial", "metric"] as const) {
    for (const [label, input] of [
      ["Shortboard", orderFormInput({ system })],
      ["12'0\" Longboard", twelveFoot(system)],
    ] as const) {
      const page = buildOrderFormSheets(input).pages[0];
      const row = dimensionsRow({
        outline: input.outline,
        outlineGeometry: input.outlineGeometry,
        thickness: input.boardThickness,
        volume: input.quotedVolumeLitres,
        system,
      });

      it(`${label} (${system}): the seven values are length, nose at 12", widepoint, signed offset, tail at 12", thickness and litres`, () => {
        expect(row.map((cell) => cell.label)).toEqual(["Length", "Nose", "Widepoint", "Offset", "Tail", "Thickness", "Volume"]);
        expect(byPart(page.items, "dims-caption").map((t) => t.text)).toEqual(row.map((cell) => cell.label.toUpperCase()));
        expect(byPart(page.items, "dims-value").map((t) => t.text)).toEqual(row.map((cell) => cell.value));
        expect(row[6].value).toBe(volumeLitresText(input.quotedVolumeLitres));
        expect(row[6].value).toMatch(/^\d+\.\d L$/);
      });

      it(`${label} (${system}): each value is set at the size its step gives and fits its cell`, () => {
        const cells = page1DimCells(page1Frame());
        const values = byPart(page.items, "dims-value");
        values.forEach((value, i) => {
          const step = dimensionValueFitStep(value.text);
          expect(value.sizePt, value.text).toBe(P1.type.dimPt[step]);
          expect(textWidthMm(value.text, value.sizePt, 800), `${value.text} fits its cell`).toBeLessThanOrEqual(cells[i].textW + EPS);
          expect(value.x).toBeCloseTo(cells[i].textX, 9);
        });
      });
    }
  }

  it("a value long enough to step down takes the step the one rule gives: 12'0\" in Imperial two steps down, in Metric none", () => {
    const imperial = byPart(buildOrderFormSheets(twelveFoot("imperial")).pages[0].items, "dims-value");
    const metric = byPart(buildOrderFormSheets(twelveFoot("metric")).pages[0].items, "dims-value");
    expect(imperial[0].text).toMatch(/^11'11 \d+\/\d+"$/);
    expect(imperial[0].sizePt).toBe(P1.type.dimPt[2]);
    expect(metric[0].text).toMatch(/^\d{3}\.\d cm$/);
    expect(metric[0].sizePt).toBe(P1.type.dimPt[0]);
  });

  it("every length, width and offset the app can print fits its cell at the size its step gives, in both systems", () => {
    const cellW = page1DimCells(page1Frame())[0].textW;
    const strings: string[] = [];
    for (let inches = BOARD_LENGTH_RANGE_IN.min; inches <= BOARD_LENGTH_RANGE_IN.max + 1e-9; inches += 1 / 16) {
      for (const system of ["imperial", "metric"] as const) strings.push(formatLength(mm(inchesToMm(inches)), system));
    }
    for (let inches = WIDEPOINT_WIDTH_RANGE_IN.min; inches <= WIDE_BOARD_WIDEPOINT_MAX_IN + 1e-9; inches += 1 / 16) {
      for (const system of ["imperial", "metric"] as const) strings.push(formatDim(mm(inchesToMm(inches)), system));
    }
    for (let inches = -12; inches <= 12 + 1e-9; inches += 1 / 16) {
      for (const system of ["imperial", "metric"] as const) strings.push(formatSignedDim(mm(inchesToMm(inches)), system));
    }
    for (const value of strings) {
      const sizePt = P1.type.dimPt[dimensionValueFitStep(value)];
      expect(textWidthMm(value, sizePt, 800), `${value} at ${sizePt} pt`).toBeLessThanOrEqual(cellW + EPS);
    }
  });

  it("the cells are today's: seven, six ink dividers between them, a rounded ink box round the lot", () => {
    const frame = page1Frame();
    const cells = page1DimCells(frame);
    expect(cells).toHaveLength(7);
    // Today's measured cell text starts (sheet-relative): 11.64, 37.74, 63.83, 89.93, 116.03, 142.12, 168.22 mm.
    [11.64, 37.74, 63.83, 89.93, 116.03, 142.12, 168.22].forEach((x, i) => expect(Math.abs(cells[i].textX - sx(x)), `cell ${i}`).toBeLessThan(0.1));
    expect(Math.abs(cells[0].textW - 21.6)).toBeLessThan(0.05);
    const page = buildOrderFormSheets(orderFormInput({})).pages[0];
    const dividers = flattenItems(page.items).filter((item): item is LineItem => item.kind === "line" && item.part === "dims-divider");
    expect(dividers).toHaveLength(6);
    const box = one<RectItem>(page.items, "dims-box");
    expect(box.radiusMm).toBe(P1.box.radiusMm);
    expect(box.stroke).toBe(L.palette.ink);
  });

  it("the caption sits over the value, both left-aligned at the cell's text start, the value's baseline below the caption's", () => {
    const page = buildOrderFormSheets(orderFormInput({})).pages[0];
    const captions = byPart(page.items, "dims-caption");
    const values = byPart(page.items, "dims-value");
    captions.forEach((caption, i) => {
      expect(caption.x).toBeCloseTo(values[i].x, 9);
      expect(values[i].y).toBeGreaterThan(caption.y);
      expect(caption.weight).toBe(800);
      expect(caption.color).toBe(L.palette.inkMuted);
      expect(values[i].color).toBe(L.palette.ink);
    });
    // Measured on today's Shortboard: caption line top 36.41 mm, value line top 40.37 mm (both sheet-relative).
    expect(Math.abs(captions[0].y - sy(36.41 + P1.dims.captionBaselineMm))).toBeLessThan(0.1);
  });
});

describe("page 1's header band", () => {
  const page = buildOrderFormSheets(orderFormInput({})).pages[0];

  it("has the logo block, the Rider Info spine and four write-in lines: Name, Ph #, Height and Weight", () => {
    expect(byPart(page.items, "rider-label").map((t) => t.text)).toEqual(["NAME:", "PH #:", "HEIGHT:", "WEIGHT:"]);
    expect(one<TextItem>(page.items, "spine-rider-label").text).toBe("RIDER INFO");
    expect(one<SheetItem>(page.items, "logo-box").kind).toBe("rect");
    expect(one<SheetItem>(page.items, "logo").kind).toBe("path");
    const rules = flattenItems(page.items).filter((item): item is LineItem => item.kind === "line" && item.part === "rider-rule");
    expect(rules).toHaveLength(4);
  });

  it("puts the fields where today's sheet does (measured, sheet-relative): Name's rule starts at 90.64, Weight's at 154.35", () => {
    const rules = flattenItems(page.items).filter((item): item is LineItem => item.kind === "line" && item.part === "rider-rule");
    expect(Math.abs(rules[0].x1 - sx(90.64))).toBeLessThan(0.15);
    expect(Math.abs(rules[1].x1 - sx(88.05))).toBeLessThan(0.15);
    expect(Math.abs(rules[2].x1 - sx(93.81))).toBeLessThan(0.15);
    expect(Math.abs(rules[3].x1 - sx(154.35))).toBeLessThan(0.15);
    // Every rule runs to the right edge of the band's content, Height's to where Weight's label begins less the pair gap.
    const content = sheetContentBox();
    expect(rules[0].x2).toBeCloseTo(content.x + content.w, 9);
    expect(rules[1].x2).toBeCloseTo(content.x + content.w, 9);
    expect(rules[3].x2).toBeCloseTo(content.x + content.w, 9);
    // The ruled lines (the value spans' bottoms, measured): Name 10.97, Ph # 20.10, Height and Weight 29.23 mm.
    [10.97, 20.1, 29.23, 29.23].forEach((y, i) => expect(Math.abs(rules[i].y1 + P1.header.fieldRuleMm / 2 - sy(y)), `rule ${i}`).toBeLessThan(0.1));
  });

  it("spreads the three lines evenly down the band: the same space above Name and between each pair of lines", () => {
    const rules = flattenItems(page.items).filter((item): item is LineItem => item.kind === "line" && item.part === "rider-rule");
    const frame = page1Frame();
    const pitch = rules[1].y1 - rules[0].y1;
    expect(rules[2].y1 - rules[1].y1).toBeCloseTo(pitch, 9);
    const above = rules[0].y1 + P1.header.fieldRuleMm / 2 - P1.header.fieldHeightMm - frame.header.y;
    expect(pitch - P1.header.fieldHeightMm).toBeCloseTo(above, 9);
  });

  it("the logo is centred in its box, as wide as the box's inside, standing on a baseline", () => {
    const frame = page1Frame();
    const logo = one<Extract<SheetItem, { kind: "path" }>>(page.items, "logo");
    const xs = logo.d.flatMap((c) => (c.op === "Z" ? [] : c.op === "C" ? [c.x, c.x1, c.x2] : [c.x]));
    const inner = P1.box.borderMm + P1.header.logoPadXMm;
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(frame.logoBox.x + inner - 0.01);
    expect(Math.max(...xs)).toBeLessThanOrEqual(frame.logoBox.x + frame.logoBox.w - inner + 0.01);
    // Today's measured logo svg: 59.07 mm wide.
    expect(Math.abs(Math.max(...xs) - Math.min(...xs) - 59.07)).toBeLessThan(0.1);
  });
});

describe("the Rail Sections box", () => {
  const input = orderFormInput({ system: "imperial" });
  const page = buildOrderFormSheets(input).pages[0];

  it("holds the three plots, Nose, Center and Tail, each under its small title", () => {
    expect(byPart(page.items, "rail-plot-title").map((t) => t.text)).toEqual(["NOSE", "CENTER", "TAIL"]);
    const groups = flattenItems(page.items).filter((item) => item.kind === "group" && item.part === "rail-plot");
    expect(groups).toHaveLength(3);
  });

  it("the three plots share one axis minimum: the smallest of the three, never below -6.5 in", () => {
    const raw = Math.min(...(["nose", "center", "tail"] as const).map((key) => input.railBandsOnBottom[key].bounds.xAxisMin));
    expect(sharedPlotAxisMin(input)).toBeCloseTo(Math.max(raw, inchesToMm(-6.5)), 9);
    expect(sharedPlotAxisMin(input)).toBeGreaterThanOrEqual(inchesToMm(-6.5) - EPS);
    // A board whose rails reach past the crop is held at it; one that does not keeps its own minimum.
    const wide = twelveFoot("imperial");
    const wideRaw = Math.min(...(["nose", "center", "tail"] as const).map((key) => wide.railBandsOnBottom[key].bounds.xAxisMin));
    expect(sharedPlotAxisMin(wide)).toBeCloseTo(Math.max(wideRaw, inchesToMm(-6.5)), 9);
  });

  it("the plots' axis numbers read in the shaper's system in both systems (millimetres carry ' mm' once on the bottom axis)", () => {
    const metric = buildOrderFormSheets(orderFormInput({ system: "metric" })).pages[0];
    const labels = byPart(metric.items, "rail-plot-label").map((t) => t.text);
    expect(labels.some((l) => l.endsWith(" mm"))).toBe(true);
    const imperial = byPart(page.items, "rail-plot-label").map((t) => t.text);
    expect(imperial.every((l) => /^\d+$/.test(l))).toBe(true);
  });

  it("the box's captions read Rail Sections and overleaf", () => {
    expect(one<TextItem>(page.items, "box-rail-sections-caption").text).toBe("RAIL SECTIONS");
    expect(one<TextItem>(page.items, "box-rail-sections-note").text).toBe("overleaf");
  });
});

describe("the Rocker and Color Design & Logos boxes stand empty, captions in place", () => {
  const page = buildOrderFormSheets(orderFormInput({})).pages[0];
  it("carry their captions and notes, and the Deck and Bottom captions under the two halves", () => {
    expect(one<TextItem>(page.items, "box-rocker-caption").text).toBe("ROCKER");
    expect(one<TextItem>(page.items, "box-rocker-note").text).toBe("Thickness above, rocker below");
    expect(one<TextItem>(page.items, "box-color-design-caption").text).toBe("COLOR DESIGN & LOGOS");
    expect(one<TextItem>(page.items, "box-color-design-note").text).toBe("dimensions above");
    expect(byPart(page.items, "color-half-caption").map((t) => t.text)).toEqual(["DECK", "BOTTOM"]);
  });
  it("the two halves' captions are centred under halves as wide as today's (58.23 mm) and 3.175 mm apart", () => {
    const frame = page1Frame();
    expect(Math.abs(frame.colorHalves.deck.drawing.w - 58.23)).toBeLessThan(0.05);
    expect(frame.colorHalves.bottom.drawing.x - (frame.colorHalves.deck.drawing.x + frame.colorHalves.deck.drawing.w)).toBeCloseTo(P1.colorDesign.halfGapMm, 9);
    const [deck, bottom] = byPart(page.items, "color-half-caption");
    expect(deck.align).toBe("center");
    // A browser centres a tracked word's box, which includes the space after its last letter, so the letters sit half of it left of centre.
    const trailing = pointsToMm(P1.type.captionPt * L.captionTrackingEm);
    expect(deck.x).toBeCloseTo(frame.colorHalves.deck.caption.x + frame.colorHalves.deck.caption.w / 2 - trailing / 2, 9);
    expect(bottom.x).toBeCloseTo(frame.colorHalves.bottom.caption.x + frame.colorHalves.bottom.caption.w / 2 - trailing / 2, 9);
  });
});

describe("the Glassing band", () => {
  const input = orderFormInput({ finSetup: "thruster" });
  const page = buildOrderFormSheets(input).pages[0];

  it("Laminating has Deck and Bottom write-in lines", () => {
    expect(byPart(page.items, "laminating-label").map((t) => t.text)).toEqual(["DECK:", "BOTTOM:"]);
    const rules = flattenItems(page.items).filter((item): item is LineItem => item.kind === "line" && item.part === "laminating-rule");
    expect(rules).toHaveLength(2);
    // Measured: the Deck rule starts at 25.14 mm, the Bottom rule at 31.26 mm (sheet-relative), both ending at 65.41.
    expect(Math.abs(rules[0].x1 - sx(25.14))).toBeLessThan(0.15);
    // (A browser kerns letter pairs and the PDF does not, so a rule that follows a word can start up to a quarter of a millimetre apart.)
    expect(Math.abs(rules[1].x1 - sx(31.26))).toBeLessThan(0.25);
    expect(Math.abs(rules[0].x2 - sx(65.41))).toBeLessThan(0.1);
  });

  it("Leash and Finish have a small ink square and the bold capital name for each option", () => {
    expect(byPart(page.items, "tick-label").map((t) => t.text)).toEqual(["LEASH CUP", "DRILL HOLE", "SANDED", "GLOSS & POLISH"]);
    const squares = flattenItems(page.items).filter((item): item is RectItem => item.kind === "rect" && item.part === "tick-square");
    expect(squares).toHaveLength(4);
    for (const square of squares) {
      expect(square.w).toBeCloseTo(P1.glassing.tick.squareMm - P1.glassing.tick.squareBorderMm, 9);
      expect(square.stroke).toBe(L.palette.ink);
    }
    // The first square, measured: 112.7, 236.71 mm sheet-relative, 3.6 mm outer.
    expect(Math.abs(squares[0].x - P1.glassing.tick.squareBorderMm / 2 - sx(112.7))).toBeLessThan(0.1);
    expect(Math.abs(squares[0].y - P1.glassing.tick.squareBorderMm / 2 - sy(236.71))).toBeLessThan(0.1);
  });

  it("Fin System prints its caption and an empty ruled line to write on, nothing else - no drop-down, no stored system, no fin setup note (LOOK B)", () => {
    expect(one<TextItem>(page.items, "box-fin-system-caption").text).toBe("FIN SYSTEM");
    const rule = one<LineItem>(page.items, "fin-system-rule");
    // The muted "Thruster · from the fins screen" line is gone, for every fin setup the FINS screen offers.
    for (const finSetup of ["single", "twin", "thruster", "2plus1", "quad"] as const) {
      const items = buildOrderFormSheets(orderFormInput({ finSetup })).pages[0].items;
      expect(byPart(items, "fin-system-note"), finSetup).toHaveLength(0);
      expect(texts(items).map((t) => t.text).join("\n"), finSetup).not.toContain("from the fins screen");
    }
    // The rule stands inside the box, centred in the box's body, and spans the body less its padding.
    const frame = page1Frame();
    const room = frame.finSystem.body.w - 2 * P1.glassing.bodyPadMm;
    expect(rule.x2 - rule.x1).toBeCloseTo(room, 9);
    expect(rule.y1).toBeGreaterThan(frame.finSystem.body.y);
    expect(rule.y1).toBeLessThan(frame.finSystem.body.y + frame.finSystem.body.h);
    const centre = frame.finSystem.body.y + frame.finSystem.body.h / 2;
    expect(Math.abs(rule.y1 + P1.glassing.finSystem.ruleMm / 2 - (centre + P1.glassing.finSystem.ruledRowMm / 2))).toBeLessThan(EPS);
    // Nothing on the page names a fin system (FCS II, Futures, Lokbox ...): the stored finSystem is never read.
    const everyWord = texts(page.items).map((t) => t.text).join("\n");
    for (const system of FIN_SYSTEMS) expect(everyWord, system.label).not.toContain(system.label);
  });

  it("the four boxes' captions are Laminating, Fin System, Leash and Finish", () => {
    expect(one<TextItem>(page.items, "box-laminating-caption").text).toBe("LAMINATING");
    expect(one<TextItem>(page.items, "box-leash-caption").text).toBe("LEASH");
    expect(one<TextItem>(page.items, "box-finish-caption").text).toBe("FINISH");
    expect(one<TextItem>(page.items, "spine-glassing-label").text).toBe("GLASSING");
  });
});

describe("nothing on page 1 runs outside the sheet, and every character is in Inter", () => {
  for (const { label, input } of orderFormTestBoards()) {
    it(label, () => {
      const page = buildOrderFormSheets(input).pages[0];
      const { x, y, w, h } = page.sheet;
      for (const item of texts(page.items)) {
        expect(missingGlyphs(item.text, item.weight), item.text).toEqual([]);
        const width = textWidthMm(item.text, item.sizePt, item.weight, item.letterSpacingEm);
        const high = capHeightMm(item.sizePt, item.weight);
        const back = item.align === "right" ? width : item.align === "center" ? width / 2 : 0;
        if (item.rotate === -90) {
          expect(item.x - high, item.text).toBeGreaterThanOrEqual(x - EPS);
          expect(item.y + back - width, item.text).toBeGreaterThanOrEqual(y - EPS);
          expect(item.y + back, item.text).toBeLessThanOrEqual(y + h + EPS);
        } else {
          expect(item.x - back, item.text).toBeGreaterThanOrEqual(x - EPS);
          expect(item.x - back + width, item.text).toBeLessThanOrEqual(x + w + EPS);
          expect(item.y - high, item.text).toBeGreaterThanOrEqual(y - EPS);
          expect(item.y, item.text).toBeLessThanOrEqual(y + h + EPS);
        }
      }
    });
  }
});

describe("page 1's Rocker box and Color Design & Logos box carry their drawings", () => {
  const within = (item: SheetItem, box: { x: number; y: number; w: number; h: number }) => {
    const points: [number, number][] = [];
    if (item.kind === "line") points.push([item.x1, item.y1], [item.x2, item.y2]);
    if (item.kind === "path") for (const c of item.d) if (c.op !== "Z") points.push([c.x, c.y]);
    return points.every(([x, y]) => x >= box.x - EPS && x <= box.x + box.w + EPS && y >= box.y - EPS && y <= box.y + box.h + EPS);
  };

  for (const { label, input } of orderFormTestBoards()) {
    it(`${label}: nine rocker readings inside the Rocker box, Deck without fin marks and Bottom with every one`, () => {
      const page = buildOrderFormSheets(input).pages[0];
      const frame = page1Frame();
      const readings = byPart(page.items, "rocker-reading");
      expect(readings).toHaveLength(9);
      // Each reading's centre is inside the box the strip is drawn in.
      for (const r of readings) {
        expect(r.x).toBeGreaterThanOrEqual(frame.rockerDrawing.x);
        expect(r.x).toBeLessThanOrEqual(frame.rockerDrawing.x + frame.rockerDrawing.w);
        expect(r.y).toBeGreaterThan(frame.rockerDrawing.y);
        expect(r.y).toBeLessThan(frame.rockerDrawing.y + frame.rockerDrawing.h);
      }
      const deck = flattenItems(page.items).filter((i) => "part" in i && i.part === "outline-deck");
      const bottom = flattenItems(page.items).filter((i) => "part" in i && i.part === "outline-bottom");
      expect(deck).toHaveLength(1);
      expect(bottom).toHaveLength(1);
      const finMarks = flattenItems(page.items).filter((i) => "part" in i && i.part === "fin-mark");
      expect(finMarks).toHaveLength(input.finPlacement.marks.length);
      // Every mark is on the Bottom's side of the box, none on the Deck's.
      const deckBox = frame.colorHalves.deck.drawing;
      for (const mark of finMarks) {
        if (mark.kind !== "group") throw new Error("a fin mark is a group");
        const line = mark.items[0] as LineItem;
        expect(line.x1).toBeGreaterThan(deckBox.x + deckBox.w);
      }
      for (const item of flattenItems((deck[0] as Extract<SheetItem, { kind: "group" }>).items)) expect(within(item, deckBox)).toBe(true);
      for (const item of flattenItems((bottom[0] as Extract<SheetItem, { kind: "group" }>).items)) expect(within(item, frame.colorHalves.bottom.drawing)).toBe(true);
    });
  }
});

describe("words", () => {
  it("the captions page 1 prints are the shared words module's", () => {
    expect(ORDER_FORM_WORDS.railSections.caption).toBe("Rail Sections");
    expect(ORDER_FORM_WORDS.colorDesign.caption).toBe("Color Design & Logos");
    expect(ORDER_FORM_WORDS.finish.glossAndPolish).toBe("Gloss & Polish");
  });
});
