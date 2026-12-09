import { describe, expect, it } from "vitest";
import { buildOutline, sampleOutline, type OutlineGeometry } from "./outline";
import { BOARD_PRESETS } from "./presets";
import {
  footMarkRect,
  logoInBox,
  longSheetMarkWindows,
  markBlockLayout,
  markBlockPlacement,
  overviewMarkCorner,
  overviewSpecFloorMm,
  stripMarkKeepOutBands,
  stripMarkWindows,
  tailClosureKeepOutBand,
  tiledMarkWindows,
  type MarkWindow,
} from "./print-mark";
import {
  MARK_BRAND_LOGO_MAX_HEIGHT_MM,
  MARK_CLEARANCE_MM,
  OVERVIEW_MARK_BOX_MM,
  OVERVIEW_MARK_MIN_QR_MODULE_MM,
  PAPER_MM,
  STRIP_FURNITURE_NUMERAL_GAP_MM,
  STRIP_FURNITURE_ROW_GAP_MM,
  TEMPLATE_MARGIN_MM,
  computeLongSheetLayout,
  computeStripLayout,
  computeTemplateLayout,
  computeTemplateMarks,
  stripLabelRows,
  stripMarkSegments,
  templatePageBoxes,
} from "./template";
import { inchesToMm, mm } from "./units";

/** The wordmark's box at half-inch letters (`markLogoSlotMm`, measured in `mark-block.test.ts`). */
const SLOT = { widthMm: 142.2624, heightMm: 16.4766 };
const FIXTURES = {
  square: { width: 600, height: 600 },
  tall: { width: 300, height: 600 },
  wide: { width: 1024, height: 256 },
  veryWide: { width: 1024, height: 119 },
};

const preset = (id: string) => BOARD_PRESETS.find((p) => p.id === id)!;
function geometryOf(id: string, lengthIn?: number, widthIn?: number): OutlineGeometry {
  const p = preset(id);
  return buildOutline({
    ...p.outline,
    ...(lengthIn ? { length: inchesToMm(lengthIn) } : {}),
    ...(widthIn ? { widePointWidth: inchesToMm(widthIn) } : {}),
  });
}

describe("markBlockLayout: the block's parts", () => {
  it("row, free: 175.26 x 33, the QR box at the left with its squares 4 mm in, the wordmark beside it, the line on the QR's bottom row", () => {
    const b = markBlockLayout(SLOT, "row");
    expect(b.widthMm).toBeCloseTo(175.26, 2);
    expect(b.heightMm).toBeCloseTo(33, 6);
    expect(b.qr).toEqual({ x: 0, y: 0, boxMm: 33, moduleMm: 1, quiet: 4 });
    expect(b.logo.x).toBeCloseTo(33, 6);
    expect(b.logo.y).toBeCloseTo(4, 6);
    expect(b.logo.w).toBeCloseTo(142.26, 2);
    expect(b.line.x).toBeCloseTo(33, 6);
    expect(b.line.baselineY).toBeCloseTo(29, 6);
  });

  it("row, premium: a logo an inch tall makes the block 35.63 tall and drops the line to 34.575; 19.83 mm still gives 33", () => {
    const tall = markBlockLayout({ widthMm: 101.6, heightMm: 25.4 }, "row", SLOT.widthMm);
    expect(tall.widthMm).toBeCloseTo(175.26, 2);
    expect(tall.heightMm).toBeCloseTo(35.633, 3);
    expect(tall.line.baselineY).toBeCloseTo(34.575, 3);
    const justFits = markBlockLayout({ widthMm: 80, heightMm: 19.82 }, "row", SLOT.widthMm);
    expect(justFits.heightMm).toBeCloseTo(33, 6);
    expect(justFits.line.baselineY).toBeCloseTo(29, 6);
    expect(justFits.widthMm).toBeCloseTo(175.26, 2);
  });

  it("column: 142.26 x 51.71 free and 142.26 x 60.63 with an inch-tall logo; the QR box overhangs left and below by its quiet zone", () => {
    const free = markBlockLayout(SLOT, "column");
    expect(free.widthMm).toBeCloseTo(142.26, 2);
    expect(free.heightMm).toBeCloseTo(51.71, 2);
    expect(free.logo).toEqual({ x: 0, y: 0, w: SLOT.widthMm, h: SLOT.heightMm });
    expect(free.line.x).toBe(0);
    expect(free.line.baselineY).toBeCloseTo(SLOT.heightMm + 5.175, 3);
    // The QR's dark squares start at the block's left edge, logo height + 10.233 down.
    expect(free.qr.x + free.qr.quiet * free.qr.moduleMm).toBeCloseTo(0, 6);
    expect(free.qr.y + free.qr.quiet * free.qr.moduleMm).toBeCloseTo(SLOT.heightMm + 10.233, 3);
    expect(free.qr.x).toBeCloseTo(-4, 6);
    expect(free.qr.y + free.qr.boxMm - free.heightMm).toBeCloseTo(4, 6);
    const premium = markBlockLayout({ widthMm: 101.6, heightMm: 25.4 }, "column", SLOT.widthMm);
    expect(premium.widthMm).toBeCloseTo(142.26, 2);
    expect(premium.heightMm).toBeCloseTo(60.63, 2);
  });
});

describe("logoInBox: the founder's inch-tall box (answer A4)", () => {
  const box = (logo: { width: number; height: number }) => logoInBox(logo, SLOT.widthMm, MARK_BRAND_LOGO_MAX_HEIGHT_MM);
  it("square 1 x 1 in, tall 0.5 x 1 in, wide 4 x 1 in, very wide the wordmark's full 5.6 in and about 0.65 in tall", () => {
    expect(box(FIXTURES.square).widthMm).toBeCloseTo(25.4, 2);
    expect(box(FIXTURES.square).heightMm).toBeCloseTo(25.4, 2);
    expect(box(FIXTURES.tall).widthMm).toBeCloseTo(12.7, 2);
    expect(box(FIXTURES.tall).heightMm).toBeCloseTo(25.4, 2);
    expect(box(FIXTURES.wide).widthMm).toBeCloseTo(101.6, 2);
    expect(box(FIXTURES.wide).heightMm).toBeCloseTo(25.4, 2);
    expect(box(FIXTURES.veryWide).widthMm).toBeCloseTo(142.26, 2);
    expect(box(FIXTURES.veryWide).heightMm).toBeCloseTo(16.53, 2);
  });
  it("keeps the logo's shape", () => {
    for (const logo of Object.values(FIXTURES)) {
      const fitted = box(logo);
      expect(fitted.widthMm / fitted.heightMm).toBeCloseTo(logo.width / logo.height, 9);
    }
  });
});

describe("markBlockPlacement: the scan's rules on a synthetic board", () => {
  // A plain shortboard; windows and keep-outs made up for the test.
  const g = geometryOf("shortboard");
  const window: MarkWindow = { pageIndex: 0, stationRange: [0, g.length], halfWidthRange: [0, 400] };
  const none = () => ({ bands: [], rects: [] });

  it("takes the first spot from the nose that fits inside the outline with the clearance all round", () => {
    const p = markBlockPlacement(g, [window], 100, 30, none);
    expect(p.insideOutline).toBe(true);
    expect(p.halfWidthStart).toBe(MARK_CLEARANCE_MM);
    const min = (top: number, bottom: number) => {
      let m = Infinity;
      for (let s = bottom; s <= top; s += 0.25) m = Math.min(m, sampleOutline(g, mm(s)));
      return m;
    };
    expect(min(p.topStation, p.topStation - 30)).toBeGreaterThanOrEqual(MARK_CLEARANCE_MM + 100 + MARK_CLEARANCE_MM - 0.05);
    // One step nearer the nose does not fit.
    expect(min(p.topStation + 1, p.topStation + 1 - 30)).toBeLessThan(MARK_CLEARANCE_MM + 100 + MARK_CLEARANCE_MM);
  });

  it("never lands in a keep-out band, nor within the clearance of a keep-out rect", () => {
    const free = markBlockPlacement(g, [window], 100, 30, none);
    const band = { top: free.topStation + 5, bottom: free.topStation - 40 };
    const p = markBlockPlacement(g, [window], 100, 30, () => ({ bands: [band], rects: [] }));
    expect(p.topStation <= band.bottom || p.topStation - 30 >= band.top).toBe(true);
    const rect = { top: free.topStation, bottom: free.topStation - 50, left: 50, right: 60 };
    const q = markBlockPlacement(g, [window], 100, 30, () => ({ bands: [], rects: [rect] }));
    expect(q.topStation - 30 >= rect.top + MARK_CLEARANCE_MM || q.topStation <= rect.bottom - MARK_CLEARANCE_MM).toBe(true);
  });

  it("stays inside its window shrunk by the clearance, and skips a window too narrow for it", () => {
    const narrow: MarkWindow = { pageIndex: 0, stationRange: [0, g.length], halfWidthRange: [0, 100] };
    const page2: MarkWindow = { pageIndex: 1, stationRange: [400, 900], halfWidthRange: [0, 400] };
    const p = markBlockPlacement(g, [narrow, page2], 100, 30, none);
    expect(p.pageIndex).toBe(1);
    expect(p.topStation).toBeLessThanOrEqual(900 - MARK_CLEARANCE_MM);
    expect(p.topStation - 30).toBeGreaterThanOrEqual(400 + MARK_CLEARANCE_MM);
  });

  it("falls back, flagged outside the outline, only when nothing fits", () => {
    const p = markBlockPlacement(g, [window], 390, 30, none);
    expect(p.insideOutline).toBe(false);
    expect(p.pageIndex).toBe(0);
  });
});

describe("the windows and bands each sheet hands the scan", () => {
  it("tiled: one window per page box, in reading order, from the stringer", () => {
    const g = geometryOf("longboard", 144, 31);
    const layout = computeTemplateLayout(g, "letter");
    const windows = tiledMarkWindows(layout);
    const boxes = templatePageBoxes(layout);
    expect(windows.map((w) => w.pageIndex)).toEqual(layout.pages.map((p) => p.index));
    windows.forEach((w, i) => {
      expect(w.stationRange).toEqual(boxes[i].stationRange);
      expect(w.halfWidthRange[0]).toBe(Math.max(0, boxes[i].halfWidthRange[0]));
    });
  });

  it("strip: each page less the overlap it shares; a slid page starts at its own left edge", () => {
    const g = geometryOf("longboard", 144, 31);
    const layout = computeStripLayout(g, "letter");
    const windows = stripMarkWindows(layout);
    windows.forEach((w, i) => {
      const page = layout.pages[i];
      expect(w.stationRange[1]).toBeCloseTo(page.stationRange[1] - (i > 0 ? layout.overlap : 0), 9);
      expect(w.stationRange[0]).toBeCloseTo(page.stationRange[0] + (i < layout.pages.length - 1 ? layout.overlap : 0), 9);
      expect(w.halfWidthRange[0]).toBe(Math.max(0, page.halfWidthRange[0]));
    });
    expect(windows.some((w, i) => w.halfWidthRange[0] > 0 && layout.pages[i].halfWidthRange[0] > 0)).toBe(true);
  });

  it("strip bands: every label row, the numeral and every mark line on the page", () => {
    const g = geometryOf("shortboard");
    const layout = computeStripLayout(g, "letter");
    const marks = computeTemplateMarks(g);
    const rows = stripLabelRows(layout, marks, g, "imperial");
    const segments = stripMarkSegments(layout, marks, g, "imperial");
    const page = layout.pages[1];
    const bands = stripMarkKeepOutBands(page, rows, segments);
    const pageRows = rows.filter((r) => r.pageIndex === 1);
    const pageSegments = segments.filter((s) => s.pageIndex === 1);
    expect(bands).toHaveLength(pageRows.length + 1 + pageSegments.length);
    for (const row of pageRows) {
      expect(bands).toContainEqual({ top: row.baselineStation + STRIP_FURNITURE_ROW_GAP_MM, bottom: row.baselineStation - STRIP_FURNITURE_ROW_GAP_MM });
    }
    expect(bands).toContainEqual({
      top: page.pageNumberStation + STRIP_FURNITURE_NUMERAL_GAP_MM,
      bottom: page.pageNumberStation - STRIP_FURNITURE_NUMERAL_GAP_MM,
    });
  });

  it("long sheet: the one page, up to the ceiling it is given", () => {
    const g = geometryOf("shortboard");
    const layout = computeLongSheetLayout(g);
    const [w] = longSheetMarkWindows(layout, 1200);
    expect(w.stationRange).toEqual([0, 1200]);
    expect(w.halfWidthRange).toEqual([0, layout.pages[0].halfWidthRange[1]]);
  });

  it("the tail closure keeps out everything aft of its forward end; none for a pin tail", () => {
    const fish = geometryOf("fish");
    const band = tailClosureKeepOutBand(fish);
    expect(band).toBeDefined();
    expect(band!.bottom).toBe(-Infinity);
    expect(band!.top).toBeCloseTo(Math.max(fish.tailPodStation, fish.centreCloseStation) + MARK_CLEARANCE_MM, 9);
    const pin = buildOutline({ ...preset("shortboard").outline, tail: { kind: "pin" } });
    expect(pin.halfTailBlockWidth).toBe(0);
    expect(tailClosureKeepOutBand(pin)).toBeUndefined();
  });
});

describe("the three named boards' tiled windows land the block inside the outline", () => {
  for (const [label, g] of [
    ["Fish 5'6\"", geometryOf("fish", 66)],
    ["Shortboard 6'2\"", geometryOf("shortboard")],
    ["Longboard 12'0\"", geometryOf("longboard", 144)],
  ] as const) {
    for (const paper of ["letter", "a4"] as const) {
      it(`${label}, ${paper}`, () => {
        const layout = computeTemplateLayout(g, paper);
        const p = markBlockPlacement(g, tiledMarkWindows(layout), 175.26, 33, () => ({ bands: [], rects: [] }));
        expect(p.insideOutline).toBe(true);
      });
    }
  }
});

describe("overviewMarkCorner: the Overview's bottom-left corner (answer A3)", () => {
  for (const paper of ["letter", "a4"] as const) {
    const { width, height } = PAPER_MM[paper];
    it(`${paper}: the box on the margins, the free column at 0.534 and the inch-tall premium column at 0.495`, () => {
      const free = overviewMarkCorner(width, height, TEMPLATE_MARGIN_MM, { widthMm: 142.2624, heightMm: 51.7096 });
      expect(free.box).toEqual({ x: 10, y: height - 10 - OVERVIEW_MARK_BOX_MM.height, w: 76, h: 30 });
      expect(free.scale).toBeCloseTo(0.534, 3);
      expect(free.x).toBe(10);
      expect(free.y + 51.7096 * free.scale).toBeCloseTo(height - 10, 9);
      expect(free.scale * 1).toBeGreaterThanOrEqual(OVERVIEW_MARK_MIN_QR_MODULE_MM);
      const premium = overviewMarkCorner(width, height, TEMPLATE_MARGIN_MM, { widthMm: 142.2624, heightMm: 60.633 });
      expect(premium.scale).toBeCloseTo(0.495, 3);
      expect(premium.scale * 1).toBeGreaterThanOrEqual(OVERVIEW_MARK_MIN_QR_MODULE_MM);
      for (const c of [free, premium]) {
        expect(c.scale).toBeLessThanOrEqual(1);
        expect(c.x).toBeGreaterThanOrEqual(c.box.x);
        expect(c.y).toBeGreaterThanOrEqual(c.box.y - 1e-9);
      }
    });
  }
  it("never enlarges a block smaller than the box", () => {
    expect(overviewMarkCorner(215.9, 279.4, 10, { widthMm: 20, heightMm: 10 }).scale).toBe(1);
  });
  it("the spec list's floor: 236.61 mm on Letter, 254.21 on A4", () => {
    expect(overviewSpecFloorMm(PAPER_MM.letter.height, 10, 9)).toBeCloseTo(236.61, 2);
    expect(overviewSpecFloorMm(PAPER_MM.a4.height, 10, 9)).toBeCloseTo(254.21, 2);
  });
});

describe("footMarkRect: the rail page's foot (answers A1, A2)", () => {
  const content = { x: 8, y: 8, w: 263.4, h: 199.9 };
  it("full size, centred, foot on the content's foot, when there is room", () => {
    const r = footMarkRect(content, content.y + content.h - 60, 175.26, 33, 4.23);
    expect(r.scale).toBe(1);
    expect(r.x).toBeCloseTo(content.x + (content.w - 175.26) / 2, 9);
    expect(r.y + 33).toBeCloseTo(content.y + content.h, 9);
  });
  it("block and air shrink together on a tight page: 11 mm of room gives 0.295 free and 0.276 premium", () => {
    const bottom = content.y + content.h;
    expect(footMarkRect(content, bottom - 11, 175.26, 33, 4.233).scale).toBeCloseTo(0.295, 3);
    expect(footMarkRect(content, bottom - 11, 175.26, 35.633, 4.233).scale).toBeCloseTo(0.276, 3);
  });
});
