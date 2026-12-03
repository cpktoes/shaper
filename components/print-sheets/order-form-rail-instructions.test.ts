import { describe, expect, it } from "vitest";
import { exampleRailThickness } from "@/components/rails/example-rail";
import { formatMark } from "@/lib/geometry/measure-display";
import { orderFormInput } from "./__fixtures__/order-form-inputs";
import { ORDER_FORM_LAYOUT } from "./order-form-layout";
import { railInstructionsFrame } from "./order-form-rail-instructions";
import { pageMarkHeightMm, sheetContentBox } from "./order-form-page-2";
import { buildOrderFormSheets } from "./order-form-sheets";
import { PAGE_TITLES, RAIL_INSTRUCTIONS_WORDS, pageOfText } from "./order-form-words";
import { flattenItems, type SheetItem } from "./sheet-page";

const L = ORDER_FORM_LAYOUT;

type TextItem = Extract<SheetItem, { kind: "text" }>;

function named(items: readonly SheetItem[], part: string): SheetItem[] {
  return flattenItems(items).filter((item) => "part" in item && item.part === part);
}

function textOf(items: readonly SheetItem[], part: string): string {
  const [found] = named(items, part);
  if (!found || found.kind !== "text") throw new Error(`no text named ${part}`);
  return found.text;
}

describe("the Rail Band Instructions page is the last page when ticked, and only then", () => {
  const unticked = buildOrderFormSheets(orderFormInput({ boardName: "Daily Driver" }));
  const ticked = buildOrderFormSheets(orderFormInput({ boardName: "Daily Driver", printRailInstructions: true }));

  it("unticked: the two pages it always was, no instructions page", () => {
    expect(unticked.pages).toHaveLength(2);
    expect(unticked.pages.some((page) => page.label.includes(PAGE_TITLES.railInstructions))).toBe(false);
  });

  it("ticked: a third page titled Rail Band Reference, last, numbered 3 of 3", () => {
    expect(ticked.pages).toHaveLength(3);
    const last = ticked.pages[2];
    expect(last.label).toBe(`${pageOfText(3, 3)} — ${PAGE_TITLES.railInstructions}`);
    expect(textOf(last.items, "page-mark-title")).toBe("RAIL BAND REFERENCE");
    expect(textOf(last.items, "page-mark-page")).toBe(`· ${pageOfText(3, 3)}`);
  });

  it("ticked: every other page's `of N` follows", () => {
    expect(textOf(ticked.pages[0].items, "page-mark-page")).toBe(`· ${pageOfText(1, 3)}`);
    expect(textOf(ticked.pages[1].items, "page-mark-page")).toBe(`· ${pageOfText(2, 3)}`);
    expect(textOf(unticked.pages[0].items, "page-mark-page")).toBe(`· ${pageOfText(1, 2)}`);
    expect(textOf(unticked.pages[1].items, "page-mark-page")).toBe(`· ${pageOfText(2, 2)}`);
  });

  it("after the Bottom Contours sheets: a board with a cut numbers it last of all", () => {
    const withCut = buildOrderFormSheets(orderFormInput({ bottomPicks: { center: "Deep Single Concave" }, printRailInstructions: true }));
    expect(withCut.pages.length).toBeGreaterThanOrEqual(4);
    const last = withCut.pages[withCut.pages.length - 1];
    expect(last.label).toBe(`${pageOfText(withCut.pages.length, withCut.pages.length)} — ${PAGE_TITLES.railInstructions}`);
    withCut.pages.forEach((page, i) => {
      expect(textOf(page.items, "page-mark-page")).toBe(`· ${pageOfText(i + 1, withCut.pages.length)}`);
    });
  });

  it("is a loose sheet of its own: the border, no identification strip, one link in the page mark", () => {
    const last = ticked.pages[2];
    expect(named(last.items, "sheet-border")).toHaveLength(1);
    expect(named(last.items, "strip-name")).toHaveLength(0);
    const links = flattenItems(last.items).filter((item): item is TextItem => item.kind === "text" && item.link !== undefined);
    expect(links).toHaveLength(1);
    expect(links[0].link).toBe("https://www.ShaperAssistant.com");
  });

  it("building twice gives an identical description", () => {
    expect(JSON.stringify(buildOrderFormSheets(orderFormInput({ printRailInstructions: true })))).toBe(
      JSON.stringify(buildOrderFormSheets(orderFormInput({ printRailInstructions: true }))),
    );
  });
});

describe("the heading block's words", () => {
  for (const system of ["imperial", "metric"] as const) {
    it(`${system}: the heading, the line under it and the example's own thickness in the shaper's system`, () => {
      const page = buildOrderFormSheets(orderFormInput({ system, printRailInstructions: true })).pages[2];
      expect(textOf(page.items, "instructions-heading")).toBe("RAIL BAND INSTRUCTIONS");
      expect(textOf(page.items, "instructions-subline")).toBe(RAIL_INSTRUCTIONS_WORDS.subline);
      // The Flat example is 3 1/2" thick: read through the one mark formatter.
      expect(textOf(page.items, "instructions-thickness")).toBe(formatMark(exampleRailThickness(false), system));
      expect(textOf(page.items, "instructions-thickness")).toBe(system === "metric" ? "89 mm" : `3 1/2"`);
    });
  }
});

describe("the page's frame is today's", () => {
  const frame = railInstructionsFrame();
  const content = sheetContentBox();

  it("the example rail's band and the figure's card are today's measured boxes (98.77 and 132.82 mm tall, full width)", () => {
    expect(Math.abs(frame.example.h - 98.77)).toBeLessThan(0.02);
    expect(Math.abs(frame.figureCard.h - 132.82)).toBeLessThan(0.02);
    expect(frame.example.w).toBeCloseTo(content.w, 9);
    expect(frame.figureCard.w).toBeCloseTo(content.w, 9);
    // Today's sheet is 0.06 mm wider than A4 (see MEASUREMENTS.md); the PDF's is exactly A4 less its margins.
    expect(Math.abs(frame.example.w - 190.35)).toBeLessThan(0.07);
  });

  it("the column starts under the heading block, 18.79 mm below the sheet's inner top, as today's does", () => {
    expect(Math.abs(frame.column.y - content.y - 16.93)).toBeLessThan(0.05);
  });

  it("the two drawings and the gap between them fill the column, which ends one band gap above the page mark", () => {
    expect(frame.example.y + frame.example.h + L.instructionsPage.gapMm).toBeCloseTo(frame.figureCard.y, 9);
    expect(frame.figureCard.y + frame.figureCard.h).toBeCloseTo(frame.column.y + frame.column.h, 9);
    expect(frame.column.y + frame.column.h + L.bandGapMm + pageMarkHeightMm()).toBeCloseTo(content.y + content.h, 9);
  });
});
