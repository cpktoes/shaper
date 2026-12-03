import { describe, expect, it } from "vitest";
import { exampleRailCallouts, exampleRailOutput, exampleRailThickness } from "@/components/rails/example-rail";
import { RAIL_REFERENCE_LEGEND } from "@/components/rails/rail-plan-side-frame";
import {
  GATEABLE_RAIL_REFERENCE_GROUPS,
  PLAN_REF_IMAGE_SRC,
  PLAN_REF_PATHS,
  type RailReferenceGroup,
} from "@/components/rails/rail-reference-paths";
import { formatMark } from "@/lib/geometry/measure-display";
import { mmToInches } from "@/lib/geometry/units";
import { orderFormInput } from "./__fixtures__/order-form-inputs";
import { drawRailSection } from "./drawings/rail-section";
import { DOT_MM, ORDER_FORM_LAYOUT } from "./order-form-layout";
import { figureCardHeightMm, railInstructionsFrame } from "./order-form-rail-instructions";
import { pageMarkHeightMm, sheetContentBox } from "./order-form-page-2";
import { buildOrderFormSheets } from "./order-form-sheets";
import { PAGE_TITLES, RAIL_INSTRUCTIONS_WORDS, pageOfText } from "./order-form-words";
import { flattenItems, sheetImageSources, type SheetItem, type SheetPage } from "./sheet-page";
import { capHeightMm, textWidthMm } from "./sheet-text";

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

/* -------------------------------------------------------------------------------- the two drawings share the column */

describe("the two drawings share the column's height as today's sheet shares it (quick 260910-kz2)", () => {
  const frame = railInstructionsFrame();

  it("at the page's size the figure's own natural height wins (502 dots), the example rail keeps the rest", () => {
    expect(figureCardHeightMm(frame.column.h)).toBeCloseTo(L.instructionsPage.figure.drawingHeightMm + 2 * (L.instructionsPage.figure.cardBorderMm + L.instructionsPage.figure.cardPaddingMm), 9);
    expect(frame.figureCard.h).toBeCloseTo(figureCardHeightMm(frame.column.h), 9);
    expect(Math.abs(frame.figureCard.h / DOT_MM - 502)).toBeLessThan(0.1);
  });

  it("on a shorter column the figure takes at most 85% of it, and the example rail never shrinks to nothing", () => {
    for (const columnH of [120, 150, 180, 220, 234.76, 260]) {
      const card = figureCardHeightMm(columnH);
      expect(card, `${columnH} mm column`).toBeLessThanOrEqual(0.85 * columnH + 1e-9);
      expect(card).toBeLessThanOrEqual(frame.figureCard.h + 1e-9);
      // What is left for the example rail, once the figure and the gap are taken, is a real height.
      expect(columnH - L.instructionsPage.gapMm - card, `${columnH} mm column`).toBeGreaterThan(0.1 * columnH);
    }
    expect(figureCardHeightMm(100)).toBeCloseTo(85, 9);
  });
});

/* ------------------------------------------------------------------------------------------ the figure's own lines */

describe("the figure draws the lines the shaper left ticked, and its key names exactly those (S-05, D-01)", () => {
  const TICKED: RailReferenceGroup[] = GATEABLE_RAIL_REFERENCE_GROUPS.filter((g) => g !== "deckMark3" && g !== "railMark1");

  function figurePage(visible: RailReferenceGroup[], system: "imperial" | "metric" = "imperial") {
    const input = { ...orderFormInput({ system, printRailInstructions: true }), railLegendVisible: visible };
    return buildOrderFormSheets(input).pages[2];
  }

  it("every line ticked: the key lists the nine names in the legend's own order", () => {
    const names = flattenItems(figurePage([...GATEABLE_RAIL_REFERENCE_GROUPS]).items)
      .filter((item): item is TextItem => item.kind === "text" && item.part === "rail-figure-key-name")
      .map((item) => item.text);
    expect(names).toEqual(RAIL_REFERENCE_LEGEND.map((e) => e.label));
  });

  it("two lines unticked: the key lists the other seven, in order, and no path of an unticked line is drawn", () => {
    const page = figurePage(TICKED);
    const names = flattenItems(page.items)
      .filter((item): item is TextItem => item.kind === "text" && item.part === "rail-figure-key-name")
      .map((item) => item.text);
    expect(names).toEqual(RAIL_REFERENCE_LEGEND.filter((e) => TICKED.includes(e.key)).map((e) => e.label));
    expect(names).not.toContain("Deck Mark 3");
    expect(names).not.toContain("Rail Mark 1");
    const lines = flattenItems(page.items).filter((item) => "part" in item && item.part === "rail-figure-plan-line");
    expect(lines.length).toBeLessThan(PLAN_REF_PATHS.length);
  });

  it("no line ticked: no key at all, and the sheet still prints its example rail and the board outline", () => {
    const page = figurePage([]);
    expect(flattenItems(page.items).some((item) => "part" in item && item.part === "rail-figure-key-name")).toBe(false);
    expect(flattenItems(page.items).some((item) => "part" in item && item.part === "example-rail")).toBe(true);
    expect(flattenItems(page.items).some((item) => item.kind === "image")).toBe(true);
  });

  it("two prints of the same board with the same ticks are the same page", () => {
    expect(JSON.stringify(figurePage(TICKED))).toBe(JSON.stringify(figurePage(TICKED)));
  });

  it("a different tick makes a different page, but the example rail is the same one", () => {
    const exampleOf = (page: SheetPage) => JSON.stringify(flattenItems(page.items).filter((item) => item.kind === "group" && item.part === "example-rail"));
    expect(JSON.stringify(figurePage(TICKED))).not.toBe(JSON.stringify(figurePage([...GATEABLE_RAIL_REFERENCE_GROUPS])));
    expect(exampleOf(figurePage(TICKED))).toBe(exampleOf(figurePage([...GATEABLE_RAIL_REFERENCE_GROUPS])));
  });
});

/* -------------------------------------------------------------------------------------- the example rail is the Flat one */

describe("the example rail is always the Flat one, whatever the board (D-08), and always a real size", () => {
  const boards = [
    { label: "shortboard", input: orderFormInput({ printRailInstructions: true }) },
    { label: "fish", input: orderFormInput({ preset: "fish", printRailInstructions: true }) },
    { label: "longboard", input: orderFormInput({ preset: "longboard", printRailInstructions: true }) },
    { label: "a 12'0\" board with every cut", input: orderFormInput({ bottomPicks: { nose: "Teardrop Nose Concave", center: "Early Double Concave", tail: "Spiral Vee", channels: 8 }, size: { lengthIn: 144, widthIn: 31 }, printRailInstructions: true }) },
  ];

  function exampleGroup(input: ReturnType<typeof orderFormInput>): string {
    const doc = buildOrderFormSheets(input);
    const last = doc.pages[doc.pages.length - 1];
    return JSON.stringify(flattenItems(last.items).filter((item) => item.kind === "group" && item.part === "example-rail"));
  }

  it("draws the same rail for every board in the same system", () => {
    const first = exampleGroup(boards[0].input);
    for (const { label, input } of boards) expect(exampleGroup(input), label).toBe(first);
  });

  it("is 3 1/2\" thick in the drawing: the band between the two reference lines is the Flat rail's", () => {
    const output = exampleRailOutput(false);
    expect(output.domed).toBe(false);
    expect(mmToInches(output.thicknessEff)).toBeCloseTo(3.5, 9);
  });

  for (const system of ["imperial", "metric"] as const) {
    it(`${system}: the rail has a real size on the paper — at least half the band's height and a few centimetres across`, () => {
      for (const { label, input } of boards) {
        const doc = buildOrderFormSheets({ ...input, system });
        const page = doc.pages[doc.pages.length - 1];
        const frame = railInstructionsFrame();
        const group = flattenItems(page.items).find((item) => item.kind === "group" && item.part === "example-rail");
        expect(group?.kind === "group" ? group.clip : null, label).toEqual(frame.example);
        const output = exampleRailOutput(false);
        const drawing = drawRailSection(output, output.bounds.xAxisMin, system, frame.example, { part: "example-rail", callouts: exampleRailCallouts(output) });
        expect(drawing.drawn.h, label).toBeGreaterThan(0.5 * frame.example.h);
        expect(drawing.drawn.w, label).toBeGreaterThan(50);
      }
    });
  }
});

/* ------------------------------------------------------------------------------------------- nothing clips at the page's size */

describe("nothing on the page runs past the sheet or onto the page mark", () => {
  const content = sheetContentBox();
  const limit = content.y + content.h - pageMarkHeightMm();

  for (const system of ["imperial", "metric"] as const) {
    for (const [what, visible] of [
      ["every line ticked", [...GATEABLE_RAIL_REFERENCE_GROUPS]],
      ["two lines unticked", GATEABLE_RAIL_REFERENCE_GROUPS.filter((g) => g !== "deckBand2" && g !== "tuckBlend")],
      ["no line ticked", [] as RailReferenceGroup[]],
    ] as const) {
      it(`${system}, ${what}: every word is inside the sheet's content and above the page mark`, () => {
        const input = { ...orderFormInput({ system, printRailInstructions: true }), railLegendVisible: [...visible] };
        const page = buildOrderFormSheets(input).pages[2];
        for (const item of flattenItems(page.items)) {
          if (item.kind !== "text" || (item.part ?? "").startsWith("page-mark")) continue;
          const w = textWidthMm(item.text, item.sizePt, item.weight, item.letterSpacingEm);
          const x0 = item.align === "center" ? item.x - w / 2 : item.align === "right" ? item.x - w : item.x;
          expect(x0, item.text).toBeGreaterThanOrEqual(content.x - 1e-9);
          expect(x0 + w, item.text).toBeLessThanOrEqual(content.x + content.w + 1e-9);
          expect(item.y - capHeightMm(item.sizePt, item.weight), item.text).toBeGreaterThanOrEqual(content.y - 1e-9);
          expect(item.y, item.text).toBeLessThanOrEqual(limit);
        }
      });
    }
  }

  it("the heading block, the example rail and the figure's card stack down the column without touching", () => {
    const frame = railInstructionsFrame();
    expect(frame.sublineTop + L.instructionsPage.subline.lineMm).toBeLessThan(frame.column.y + 1e-9);
    expect(frame.example.y + frame.example.h).toBeLessThan(frame.figureCard.y);
    expect(frame.figureCard.y + frame.figureCard.h).toBeLessThanOrEqual(limit - L.bandGapMm + 1e-9);
  });
});

/* --------------------------------------------------------------------------------------------- the words, pinned to today's */

describe("the heading's words are the Copywriting Contract's own, verbatim", () => {
  // The old HTML sheet (which carried these two strings and whose own test read them from its source) is gone; the words
  // are pinned here as the contract wrote them.
  it("the heading and the line under it", () => {
    expect(RAIL_INSTRUCTIONS_WORDS.heading).toBe("Rail Band Instructions");
    expect(RAIL_INSTRUCTIONS_WORDS.subline).toBe("Example rail with mark definitions");
  });
});

/* ------------------------------------------------------------------------------------------------------ the picture */

describe("the plan view's picture is named once, for the PDF and the screen to load", () => {
  it("a ticked board names the plan picture; an unticked one names none", () => {
    expect(sheetImageSources(buildOrderFormSheets(orderFormInput({ printRailInstructions: true })))).toEqual([PLAN_REF_IMAGE_SRC]);
    expect(sheetImageSources(buildOrderFormSheets(orderFormInput({})))).toEqual([]);
  });
});
