/**
 * The order form's foot (Phase 27, D-26, the founder on his walk: "Add Made with www.ShaperAssistant.com Line (like EPIC) to
 * ALL order form footers (Fair, good, and epic), regardless if there is a logo or not").
 *
 * One reading for everyone: `Made with www.ShaperAssistant.com · Page N of M`, on every page of every order form, with a
 * shaper's own logo or without one. Nothing about a plan reaches a sheet's foot, so there is nothing to ask for and nothing
 * to turn off.
 *
 * The pages here are real ones, from the order form's own builders, on boards that reach every kind of page: the form, the
 * shaper's reference, the bottom's page, its tables' sheet, the tables' notes, the split depths and layout marks, and the
 * Rail Band Reference. Every width is measured with `textWidthMm`, the measure the pages themselves are laid out with.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BOTTOM_SHEET_COPY } from "@/components/summary/bottom-sheet-draw";
import { SALT_LINE_LINES } from "@/lib/brand/brand-stand-in";
import { brandFixtureLogo } from "@/lib/brand/__fixtures__/brand-fixture-logos";
import type { SheetBrand } from "@/lib/brand-preference";
import type { UnitsSystem } from "@/lib/geometry/units";
import { orderFormInput, type OrderFormInputOptions } from "./__fixtures__/order-form-inputs";
import { bottomLayoutOf, bottomSheetKinds, buildBottomPages } from "./order-form-bottom-pages";
import type { OrderFormSheetInput } from "./order-form-input";
import { ORDER_FORM_LAYOUT } from "./order-form-layout";
import { buildPage1 } from "./order-form-page-1";
import { buildPage2, sheetContentBox } from "./order-form-page-2";
import { buildRailInstructionsPage } from "./order-form-rail-instructions";
import { buildOrderFormSheets } from "./order-form-sheets";
import * as WORDS from "./order-form-words";
import { flattenItems, type SheetItem, type SheetPage } from "./sheet-page";
import { missingGlyphs, textWidthMm } from "./sheet-text";

const { PAGE_MARK_CREDIT, PAGE_MARK_SITE, PAGE_TITLES, pageOfText } = WORDS;
const L = ORDER_FORM_LAYOUT;
const EPS = 1e-9;
const SYSTEMS: readonly UnitsSystem[] = ["imperial", "metric"];
const COUNTS = [2, 3, 4, 5, 6, 7, 8, 9] as const;
/** The least air between a foot's title and the line, in millimetres of paper. The tightest title today has about 26. */
const CLEAR_MM = 6;

/** A page takes a while to work out on a busy machine, so these tests get longer than the usual five seconds. */
const LONG = { timeout: 60_000 };

type TextItem = Extract<SheetItem, { kind: "text" }>;

const itemsOf = (page: SheetPage) => flattenItems(page.items);
const partsOf = (page: SheetPage, part: string) => itemsOf(page).filter((item): item is TextItem => item.kind === "text" && item.part === part);

function one(page: SheetPage, part: string): TextItem {
  const found = partsOf(page, part);
  expect(found, `${part} on ${page.label}`).toHaveLength(1);
  return found[0];
}

/** Where a run of text starts and ends across the page, by the measure the pages are laid out with. */
function span(item: TextItem): { left: number; right: number } {
  const width = textWidthMm(item.text, item.sizePt, item.weight, item.letterSpacingEm ?? 0);
  return item.align === "right" ? { left: item.x - width, right: item.x } : { left: item.x, right: item.x + width };
}

const EVERY_CUT = { nose: "Teardrop Nose Concave", center: "Early Double Concave", tail: "Spiral Vee", channels: 8 } as const;
const BRAND: SheetBrand = { logo: brandFixtureLogo("wide"), layout: "top", lines: SALT_LINE_LINES };

/** Boards that between them print every kind of page. Every one has the Rail Band Reference ticked. */
const BOARDS: { what: string; options: OrderFormInputOptions }[] = [
  { what: "a flat Shortboard", options: {} },
  { what: "a Shortboard with every cut", options: { bottomPicks: EVERY_CUT } },
  { what: "a 9'10\" Longboard, whose tables' notes take a sheet", options: { bottomPicks: EVERY_CUT, size: { lengthIn: 118, widthIn: 23 } } },
  { what: "the 12'0\" x 31\" board, whose tables are split", options: { bottomPicks: EVERY_CUT, size: { lengthIn: 144, widthIn: 31 } } },
];

const inputs = SYSTEMS.flatMap((system) =>
  BOARDS.map(({ what, options }) => ({
    what: `${what}, ${system}`,
    plain: orderFormInput({ ...options, system, boardName: "Every Page", printRailInstructions: true }),
  })),
);
const brandedOf = (input: OrderFormSheetInput): OrderFormSheetInput => ({ ...input, brand: BRAND });

/** Every kind of page these boards print, once in each system: its title, and how to build it as the last page of `of`. */
interface Kind {
  title: string;
  system: UnitsSystem;
  input: OrderFormSheetInput;
  build: (input: OrderFormSheetInput, of: number) => SheetPage;
}
const kinds: Kind[] = inputs.flatMap(({ plain }) => {
  const layout = bottomLayoutOf(plain);
  const bottom = layout ? bottomSheetKinds(layout) : [];
  const kind = (title: string, build: Kind["build"]): Kind => ({ title, system: plain.system, input: plain, build });
  return [
    kind(PAGE_TITLES.orderForm, (input, of) => buildPage1(input, of, of)),
    kind(PAGE_TITLES.reference, (input, of) => buildPage2(input, of, of)),
    ...bottom.map(({ title }, index) => kind(title, (input, of) => buildBottomPages(input, of - index, of)[index])),
    kind(PAGE_TITLES.railInstructions, (input, of) => buildRailInstructionsPage(input, of, of)),
  ];
});
const everyKind = kinds.filter((k, i) => kinds.findIndex((other) => other.title === k.title && other.system === k.system) === i);

describe("the boards here reach every kind of page", () => {
  it("the form, the reference, all five bottom sheets and the Rail Band Reference", () => {
    for (const system of SYSTEMS) {
      expect(everyKind.filter((k) => k.system === system).map((k) => k.title).sort()).toEqual([
        ...Object.values(PAGE_TITLES),
        BOTTOM_SHEET_COPY.pageTitle,
        BOTTOM_SHEET_COPY.tablesPageTitle,
        BOTTOM_SHEET_COPY.depthsPageTitle,
        BOTTOM_SHEET_COPY.marksPageTitle,
        BOTTOM_SHEET_COPY.notesPageTitle,
      ].sort());
    }
  });
});

describe("there is one foot, and nothing to choose (D-26)", () => {
  it("the words", () => {
    expect(PAGE_MARK_CREDIT).toBe("Made with");
    expect(PAGE_MARK_SITE.text).toBe("www.ShaperAssistant.com");
    expect(missingGlyphs(`${PAGE_MARK_CREDIT} ${PAGE_MARK_SITE.text}`, 400)).toEqual([]);
  });

  it("the free form's own line and the rule that picked between three have gone", () => {
    for (const gone of ["PAGE_MARK_DESIGNED", "PAGE_MARK_MIN_GAP_MM", "pageMarkCreditOf", "pageMarkTitle"]) expect(WORDS, gone).not.toHaveProperty(gone);
  });

  it("SUMMARY asks nothing of a plan when it gathers what the sheets read", () => {
    const source = readFileSync(new URL("../summary/use-order-form-sheet-input.ts", import.meta.url), "utf8");
    expect(source).not.toMatch(/useLock|lockOf|designedWith/);
  });
});

for (const { what, plain } of inputs) {
  describe(what, LONG, () => {
    const free = buildOrderFormSheets(plain).pages;
    const branded = buildOrderFormSheets(brandedOf(plain)).pages;

    for (const [whose, pages] of [["with no logo", free], ["with the shaper's own logo", branded]] as const) {
      it(`${whose}: every page's foot reads title, Made with, the address, the page number`, () => {
        expect(pages.length).toBeGreaterThanOrEqual(3);
        pages.forEach((page, index) => {
          const credit = one(page, "page-mark-credit");
          const site = one(page, "page-mark-site");
          const tail = one(page, "page-mark-page");
          expect(credit.text).toBe(PAGE_MARK_CREDIT);
          expect(site.text).toBe(PAGE_MARK_SITE.text);
          expect(tail.text).toBe(`· ${pageOfText(index + 1, pages.length)}`);
          // Ends one space left of the address, on its line, in its size and grey.
          expect(Math.abs(span(credit).right - (span(site).left - textWidthMm(" ", site.sizePt, 400)))).toBeLessThan(EPS);
          expect([credit.y, credit.sizePt, credit.weight, credit.color]).toEqual([site.y, site.sizePt, site.weight, L.palette.inkMuted]);
          expect(span(tail).left).toBeGreaterThan(span(site).right);
          // Nothing of the foot leaves the sheet's own box.
          expect(span(one(page, "page-mark-title")).left).toBeGreaterThanOrEqual(sheetContentBox().x - EPS);
        });
      });

      it(`${whose}: every page has exactly one link, the address`, () => {
        for (const page of pages) {
          const links = itemsOf(page).filter((item) => item.kind === "text" && item.link !== undefined);
          expect(links.map((item) => item.part)).toEqual(["page-mark-site"]);
        }
      });
    }

    it("the whole foot is the same with a logo and without one, item for item", () => {
      const foot = (page: SheetPage) => itemsOf(page).filter((item) => item.part?.startsWith("page-mark-"));
      expect(free.map(foot)).toEqual(branded.map(foot));
      for (const page of free) expect(foot(page)).toHaveLength(4);
    });

    it("a sheet with no logo of the shaper's keeps ours", () => {
      expect(itemsOf(free[0]).filter((item) => item.part === "logo")).toHaveLength(1);
      expect(itemsOf(branded[0]).filter((item) => item.part === "logo")).toHaveLength(0);
    });
  });
}

describe("every title prints whole and clear of the line, on every kind of page, as the last of 2 to 9", LONG, () => {
  for (const { title, system, input, build } of everyKind) {
    for (const of of COUNTS) {
      it(`${title}, page ${of} of ${of}, ${system}`, () => {
        const page = build(input, of);
        const printed = one(page, "page-mark-title");
        expect(printed.text).toBe(title.toUpperCase());
        expect(page.label).toBe(`${pageOfText(of, of)} — ${title}`);
        expect(span(one(page, "page-mark-credit")).left - span(printed).right).toBeGreaterThanOrEqual(CLEAR_MM);
      });
    }
  }

  it("the longest title is Bottom Contours · Reading the Tables", () => {
    const width = (kind: Kind) => {
      const { left, right } = span(one(kind.build(kind.input, 9), "page-mark-title"));
      return right - left;
    };
    const longest = everyKind.reduce((a, b) => (width(b) > width(a) ? b : a));
    expect(longest.title).toBe(BOTTOM_SHEET_COPY.notesPageTitle);
  });
});
