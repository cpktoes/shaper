import { describe, expect, it } from "vitest";
import { LONG_BOARD_NAME, orderFormInput, orderFormTestBoards } from "./__fixtures__/order-form-inputs";
import { ORDER_FORM_LAYOUT } from "./order-form-layout";
import { buildOrderFormSheets } from "./order-form-sheets";
import { identificationStrip, orderFormSheetCount, pageOfText } from "./order-form-words";
import { flattenItems, type SheetItem } from "./sheet-page";
import { textWidthMm } from "./sheet-text";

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
        const width = textWidthMm(item.text, item.sizePt, item.weight, item.letterSpacingEm);
        const left = item.align === "right" ? item.x - width : item.align === "center" ? item.x - width / 2 : item.x;
        expect(left, item.text).toBeGreaterThanOrEqual(x - EPS);
        expect(left + width, item.text).toBeLessThanOrEqual(x + w + EPS);
        expect(item.y, item.text).toBeGreaterThan(y);
        expect(item.y, item.text).toBeLessThan(y + h);
      }
    });
  }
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
