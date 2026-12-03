import { describe, expect, it } from "vitest";
import { LONG_BOARD_NAME, orderFormInput, orderFormTestBoards } from "./__fixtures__/order-form-inputs";
import { ORDER_FORM_LAYOUT } from "./order-form-layout";
import { page2Frame, shaperUseNaturalHeightMm } from "./order-form-page-2";
import { buildOrderFormSheets } from "./order-form-sheets";
import { identificationStrip, orderFormSheetCount, pageOfText } from "./order-form-words";
import { flattenItems, type SheetItem } from "./sheet-page";
import { ascentMm, capHeightMm, missingGlyphs, textWidthMm } from "./sheet-text";

const L = ORDER_FORM_LAYOUT;
const EPS = 1e-6;

function texts(items: readonly SheetItem[]) {
  return flattenItems(items).filter((item): item is Extract<SheetItem, { kind: "text" }> => item.kind === "text");
}

function part(items: readonly SheetItem[], name: string) {
  const found = flattenItems(items).find((item) => "part" in item && item.part === name);
  if (!found) throw new Error(`no item named ${name}`);
  return found;
}

type TextItem = Extract<SheetItem, { kind: "text" }>;

/** The box a text run covers: its measured width along its direction, its cap height across. */
function extent(item: TextItem) {
  const width = textWidthMm(item.text, item.sizePt, item.weight, item.letterSpacingEm);
  const high = capHeightMm(item.sizePt, item.weight);
  const back = item.align === "right" ? width : item.align === "center" ? width / 2 : 0;
  if (item.rotate === -90) {
    // Reads up the page: starts below its anchor, runs up; the capitals stand to the left of the baseline.
    return { x0: item.x - high, x1: item.x, y0: item.y + back - width, y1: item.y + back };
  }
  const x0 = item.x - back;
  return { x0, x1: x0 + width, y0: item.y - high, y1: item.y };
}

function rectOf(item: SheetItem) {
  if (item.kind !== "rect") throw new Error("not a box");
  return { x0: item.x, y0: item.y, x1: item.x + item.w, y1: item.y + item.h };
}

describe("the paper and the sheet box", () => {
  it("is A4's width by Letter's height", () => {
    expect(L.paper.widthMm).toBe(210);
    expect(L.paper.heightMm).toBe(279.4);
  });

  it("puts the sheet inside the 8 mm margin, spare at the foot", () => {
    expect(L.sheet.x).toBe(8);
    expect(L.sheet.y).toBe(8);
    expect(L.sheet.x + L.sheet.w).toBeLessThanOrEqual(L.paper.widthMm - 8 + EPS);
    expect(L.sheet.y + L.sheet.h).toBeLessThan(L.paper.heightMm - 8);
  });
});

describe("page 2's frame, for the Shortboard in both systems", () => {
  for (const system of ["imperial", "metric"] as const) {
    const input = orderFormInput({ system, boardName: "Daily Driver" });
    const doc = buildOrderFormSheets(input);
    const page = doc.pages[0];

    it(`${system}: one page, 210 x 279.4 mm, the sheet box inside the margin`, () => {
      expect(doc.pages).toHaveLength(1);
      expect(page.widthMm).toBe(210);
      expect(page.heightMm).toBe(279.4);
      expect(page.sheet.x).toBeGreaterThanOrEqual(8);
      expect(page.sheet.y).toBeGreaterThanOrEqual(8);
      expect(page.sheet.x + page.sheet.w).toBeLessThanOrEqual(page.widthMm - 8 + EPS);
      expect(page.sheet.y + page.sheet.h).toBeLessThanOrEqual(page.heightMm - 8 + EPS);
    });

    it(`${system}: the strip's words are the words module's output`, () => {
      const strip = identificationStrip({
        boardName: input.boardName,
        length: input.outline.length,
        widePointWidth: input.outline.widePointWidth,
        thickness: input.boardThickness,
        volume: input.quotedVolumeLitres,
        system,
      });
      expect((part(page.items, "strip-name") as { text: string }).text).toBe(strip.name);
      expect((part(page.items, "strip-figures") as { text: string }).text).toBe(strip.figures);
    });

    it(`${system}: the page mark reads Page 2 of 2`, () => {
      const mark = (part(page.items, "page-mark-page") as { text: string }).text;
      expect(mark).toBe(`· ${pageOfText(2, 2)}`);
      expect((part(page.items, "page-mark-title") as { text: string }).text).toBe("SHAPER REFERENCE");
    });

    it(`${system}: the address is the page mark's one link`, () => {
      const links = texts(page.items).filter((item) => item.link);
      expect(links).toHaveLength(1);
      expect(links[0].link).toBe("https://www.ShaperAssistant.com");
      expect(links[0].text).toBe("www.ShaperAssistant.com");
    });

    it(`${system}: building twice gives an identical description`, () => {
      expect(JSON.stringify(buildOrderFormSheets(input))).toBe(JSON.stringify(doc));
    });
  }

  it("reads Page 2 of 3 with the Rail Band Instructions ticked", () => {
    const doc = buildOrderFormSheets(orderFormInput({ printRailInstructions: true }));
    expect((part(doc.pages[0].items, "page-mark-page") as { text: string }).text).toBe(`· ${pageOfText(2, 3)}`);
    expect(orderFormSheetCount(0, true)).toBe(3);
  });

  it("names the PDF after the board", () => {
    expect(buildOrderFormSheets(orderFormInput({ boardName: "Daily Driver" })).fileName).toBe("daily-driver-order-form.pdf");
    expect(buildOrderFormSheets(orderFormInput({})).fileName).toBe("board-order-form.pdf");
  });
});

describe("every text item lies inside the sheet box", () => {
  for (const { label, input } of orderFormTestBoards()) {
    it(label, () => {
      const page = buildOrderFormSheets(input).pages[0];
      const { x, y, w, h } = page.sheet;
      for (const item of texts(page.items)) {
        const box = extent(item);
        expect(box.x0, item.text).toBeGreaterThanOrEqual(x - EPS);
        expect(box.x1, item.text).toBeLessThanOrEqual(x + w + EPS);
        expect(box.y0, item.text).toBeGreaterThanOrEqual(y - EPS);
        expect(box.y1, item.text).toBeLessThanOrEqual(y + h + EPS);
      }
    });
  }
});

describe("page 2's frame: the logo, the spine and the four captioned boxes", () => {
  for (const { label, input } of orderFormTestBoards()) {
    const page = buildOrderFormSheets(input).pages[0];
    const frame = page2Frame();

    it(`${label}: the logo sits inside the strip, on the name's baseline`, () => {
      const logo = part(page.items, "strip-logo");
      const name = part(page.items, "strip-name") as TextItem;
      expect(logo.kind).toBe("path");
      const strip = { top: L.sheet.y + L.sheetBorderMm + L.sheetPaddingMm, height: L.strip.rowHeightMm + L.strip.padBottomMm + L.strip.ruleMm };
      const ys = (logo as Extract<SheetItem, { kind: "path" }>).d.flatMap((c) => (c.op === "Z" ? [] : c.op === "C" ? [c.y, c.y1, c.y2] : [c.y]));
      expect(Math.min(...ys)).toBeGreaterThanOrEqual(strip.top - EPS);
      // Letters stand on the baseline; the p's tail hangs below it, still inside the strip's own room.
      expect(Math.max(...ys)).toBeLessThanOrEqual(strip.top + strip.height + EPS);
      const xs = (logo as Extract<SheetItem, { kind: "path" }>).d.flatMap((c) => (c.op === "Z" ? [] : c.op === "C" ? [c.x, c.x1, c.x2] : [c.x]));
      expect(Math.max(...xs)).toBeLessThanOrEqual(name.x);
      expect(name.y).toBeCloseTo(strip.top + L.strip.baselineFromTopMm, 9);
    });

    it(`${label}: the spine and the four boxes lie inside the sheet's content and do not overlap`, () => {
      const sheet = { x0: L.sheet.x, y0: L.sheet.y, x1: L.sheet.x + L.sheet.w, y1: L.sheet.y + L.sheet.h };
      const boxes = [frame.spine, frame.planing.box, frame.railBands.box, frame.finPlacement.box, frame.shaperUse.box].map((r) => ({
        x0: r.x,
        y0: r.y,
        x1: r.x + r.w,
        y1: r.y + r.h,
      }));
      for (const b of boxes) {
        expect(b.x0).toBeGreaterThan(sheet.x0);
        expect(b.y0).toBeGreaterThan(sheet.y0);
        expect(b.x1).toBeLessThan(sheet.x1);
        expect(b.y1).toBeLessThan(sheet.y1);
      }
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i];
          const b = boxes[j];
          const apart = a.x1 <= b.x0 + EPS || b.x1 <= a.x0 + EPS || a.y1 <= b.y0 + EPS || b.y1 <= a.y0 + EPS;
          expect(apart, `box ${i} and box ${j} overlap`).toBe(true);
        }
      }
      // Drawn items agree with the frame.
      const planing = rectOf(part(page.items, "box-planing"));
      expect(planing.x0).toBeGreaterThan(frame.planing.box.x);
      expect(planing.y1).toBeLessThan(frame.planing.box.y + frame.planing.box.h + L.page2.box.borderMm);
    });

    it(`${label}: every caption fits its caption row, and a note never touches its caption`, () => {
      for (const name of ["box-planing", "box-rail-bands", "box-fin-placement", "box-shaper-use"]) {
        const box = rectOf(part(page.items, name));
        const caption = part(page.items, `${name}-caption`) as TextItem;
        const captionBox = extent(caption);
        const rule = part(page.items, `${name}-rule`) as Extract<SheetItem, { kind: "line" }>;
        expect(captionBox.x0).toBeGreaterThan(box.x0);
        expect(captionBox.x1).toBeLessThan(box.x1);
        expect(captionBox.y0, `${name}: the capitals clear the box's top edge`).toBeGreaterThan(box.y0);
        expect(captionBox.y1, `${name}: the capitals stand above the rule`).toBeLessThan(rule.y1);
        const noted = flattenItems(page.items).find((item) => "part" in item && item.part === `${name}-note`) as TextItem | undefined;
        if (noted) {
          const noteBox = extent(noted);
          expect(noteBox.x0, `${name}: the note stays right of its caption`).toBeGreaterThan(captionBox.x1);
          expect(noteBox.x1).toBeLessThan(box.x1);
          expect(noteBox.y1).toBeLessThan(rule.y1);
        }
      }
    });

    it(`${label}: every character on the page is in Inter`, () => {
      for (const item of texts(page.items)) expect(missingGlyphs(item.text, item.weight), item.text).toEqual([]);
    });
  }

  it("the column shares its height as today's does: Shaper Use Only natural, the rail row 1.6 to Fin Placement's 1", () => {
    const frame = page2Frame();
    expect(frame.shaperUse.box.h).toBeCloseTo(shaperUseNaturalHeightMm(), 9);
    expect(frame.planing.box.h).toBeCloseTo(frame.railBands.box.h, 9);
    // 1.6 : 1 of what is left once Fin Placement's own two borders are kept — the measured 126.97 and 79.88 mm of today's print.
    expect(frame.planing.box.h / (frame.finPlacement.box.h - 2 * L.page2.box.borderMm)).toBeCloseTo(1.6, 9);
    expect(Math.abs(frame.planing.box.h - 126.97)).toBeLessThan(0.02);
    expect(Math.abs(frame.finPlacement.box.h - 79.88)).toBeLessThan(0.02);
    // The column fills the body: rows and gaps add up to the space between the strip and the page mark.
    const top = frame.planing.box.y;
    const bottom = frame.shaperUse.box.y + frame.shaperUse.box.h;
    expect(bottom - top).toBeGreaterThan(200);
  });

  it("a box is never shorter than its own content: a Fin Placement floor holds it, and the rail row gives way", () => {
    const base = page2Frame();
    const held = page2Frame({ railRowMm: 0, finPlacementMm: base.finPlacement.box.h + 5 });
    expect(held.finPlacement.box.h).toBeCloseTo(base.finPlacement.box.h + 5, 9);
    expect(held.railBands.box.h).toBeCloseTo(base.railBands.box.h - 5, 9);
  });

  it("PLANING takes 28% of the column's width and Rail Bands the rest", () => {
    const frame = page2Frame();
    const column = frame.finPlacement.box.w;
    expect(frame.planing.box.w / column).toBeCloseTo(L.page2.planingWidthShare, 9);
    expect(frame.planing.box.w + L.page2.gapMm + frame.railBands.box.w).toBeCloseTo(column, 9);
  });

  it("the page mark's capitals clear the last box", () => {
    const frame = page2Frame();
    const page = buildOrderFormSheets(orderFormInput({})).pages[0];
    const title = part(page.items, "page-mark-title") as TextItem;
    const bottom = frame.shaperUse.box.y + frame.shaperUse.box.h;
    expect(title.y - ascentMm(title.sizePt, title.weight)).toBeGreaterThan(bottom);
  });
});

describe("a name too long for the strip", () => {
  it("ends in an ellipsis and never runs under the figures", () => {
    const page = buildOrderFormSheets(orderFormInput({ boardName: LONG_BOARD_NAME })).pages[0];
    const name = part(page.items, "strip-name") as Extract<SheetItem, { kind: "text" }>;
    const figures = part(page.items, "strip-figures") as Extract<SheetItem, { kind: "text" }>;
    expect(name.text.endsWith("…")).toBe(true);
    const nameRight = name.x + textWidthMm(name.text, name.sizePt, name.weight);
    const figuresLeft = figures.x - textWidthMm(figures.text, figures.sizePt, figures.weight);
    expect(nameRight).toBeLessThanOrEqual(figuresLeft - L.strip.nameToFiguresGapMm + EPS);
  });
});
