/**
 * The order form's foot line, by plan (Phase 27, D-09, D-10, D-17; TIER-02, TIER-03).
 *
 * Three readings, and never two at once: `Designed with Shaper Assistant · www.ShaperAssistant.com` on a visitor's and a
 * free shaper's sheets once charging has started, `Made with www.ShaperAssistant.com` on a sheet that carries the shaper's
 * own logo, and the address alone on every other sheet, which is what the live site prints today.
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
import { lockOf } from "@/lib/entitlements/lock";
import { TIER_IDS, tierHas, type FeatureId, type TierId } from "@/lib/entitlements/tier-table";
import type { UnitsSystem } from "@/lib/geometry/units";
import { orderFormInput, type OrderFormInputOptions } from "./__fixtures__/order-form-inputs";
import { bottomLayoutOf, bottomSheetKinds, buildBottomPages } from "./order-form-bottom-pages";
import type { OrderFormSheetInput } from "./order-form-input";
import { ORDER_FORM_LAYOUT } from "./order-form-layout";
import { buildPage1 } from "./order-form-page-1";
import { buildPage2, PAGE2_MARK_LOOK, sheetContentBox } from "./order-form-page-2";
import { buildRailInstructionsPage } from "./order-form-rail-instructions";
import { buildOrderFormSheets } from "./order-form-sheets";
import {
  PAGE_MARK_CREDIT,
  PAGE_MARK_DESIGNED,
  PAGE_MARK_MIN_GAP_MM,
  PAGE_MARK_SITE,
  PAGE_TITLES,
  pageMarkCreditOf,
  pageMarkTitle,
  pageOfText,
} from "./order-form-words";
import { flattenItems, type SheetItem, type SheetPage } from "./sheet-page";
import { missingGlyphs, textWidthMm } from "./sheet-text";

const L = ORDER_FORM_LAYOUT;
const EPS = 1e-9;
const SYSTEMS: readonly UnitsSystem[] = ["imperial", "metric"];
const COUNTS = [2, 3, 4, 5, 6, 7, 8, 9] as const;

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
const designedOf = (input: OrderFormSheetInput): OrderFormSheetInput => ({ ...input, designedWith: true });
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

/** The two titles that are too long to stand beside the designed line, and what prints in their place (D-17). */
const SHORTENED: Record<string, string> = {
  [BOTTOM_SHEET_COPY.marksPageTitle]: "LAYOUT MARKS",
  [BOTTOM_SHEET_COPY.notesPageTitle]: "READING THE TABLES",
};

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

describe("which credit a sheet carries (D-10)", () => {
  it("made with a brand, designed without one when asked for, otherwise none", () => {
    expect(pageMarkCreditOf({ brand: null })).toBeNull();
    expect(pageMarkCreditOf({ brand: null, designedWith: false })).toBeNull();
    expect(pageMarkCreditOf({ brand: null, designedWith: true })).toBe("designed");
    expect(pageMarkCreditOf({ brand: BRAND })).toBe("made");
    expect(pageMarkCreditOf({ brand: BRAND, designedWith: true })).toBe("made");
  });

  it("the words", () => {
    expect(PAGE_MARK_DESIGNED).toBe("Designed with Shaper Assistant ·");
    expect(missingGlyphs(PAGE_MARK_DESIGNED, 400)).toEqual([]);
  });
});

describe("who gets the line (D-10, D-16)", () => {
  /** The credit a shaper's sheet carries, worked out as `use-order-form-sheet-input.ts` works it out. */
  const creditFor = (tier: TierId, state: { live: boolean; unreadable?: boolean }, brand: SheetBrand | null = null) => {
    const ent = { live: state.live, unreadable: state.unreadable ?? false, has: (feature: FeatureId) => tierHas(tier, feature) };
    return pageMarkCreditOf({ brand, designedWith: lockOf(ent, "order-form-clean") === "padlock" });
  };

  it("the lowest plan alone, once charging has started; a paid plan never, with a logo or without", () => {
    expect(TIER_IDS.map((tier) => [tier, creditFor(tier, { live: true })])).toEqual([
      ["free", "designed"],
      ["low", null],
      ["high", null],
    ]);
    expect(creditFor("high", { live: true }, BRAND)).toBe("made");
  });

  it("nobody before charging starts, and nobody whose record could not be read", () => {
    for (const tier of TIER_IDS) {
      expect(creditFor(tier, { live: false })).toBeNull();
      expect(creditFor(tier, { live: false, unreadable: true })).toBeNull();
      expect(creditFor(tier, { live: true, unreadable: true })).toBeNull();
    }
  });

  it("SUMMARY asks that one rule and no other", () => {
    const source = readFileSync(new URL("../summary/use-order-form-sheet-input.ts", import.meta.url), "utf8");
    expect(source).toContain('const formLock = useLock("order-form-clean");');
    expect(source).toContain('const designedWith = formLock === "padlock";');
  });
});

for (const { what, plain } of inputs) {
  describe(what, LONG, () => {
    const free = buildOrderFormSheets(designedOf(plain)).pages;
    const today = buildOrderFormSheets(plain).pages;

    it("a free shaper's foot reads title, Designed with Shaper Assistant ·, the address, the page number, on every page", () => {
      expect(free.length).toBeGreaterThanOrEqual(3);
      free.forEach((page, index) => {
        const designed = one(page, "page-mark-designed");
        const site = one(page, "page-mark-site");
        const tail = one(page, "page-mark-page");
        expect(partsOf(page, "page-mark-credit")).toHaveLength(0);
        expect(designed.text).toBe(PAGE_MARK_DESIGNED);
        expect(site.text).toBe(PAGE_MARK_SITE.text);
        expect(tail.text).toBe(`· ${pageOfText(index + 1, free.length)}`);
        // Ends one space left of the address, on its line, in its size and grey.
        expect(Math.abs(span(designed).right - (span(site).left - textWidthMm(" ", site.sizePt, 400)))).toBeLessThan(EPS);
        expect([designed.y, designed.sizePt, designed.weight, designed.color]).toEqual([site.y, site.sizePt, site.weight, L.palette.inkMuted]);
        expect(span(tail).left).toBeGreaterThan(span(site).right);
        // Nothing of the foot leaves the sheet's own box.
        expect(span(one(page, "page-mark-title")).left).toBeGreaterThanOrEqual(sheetContentBox().x - EPS);
      });
    });

    it("every page has exactly one link, the address, under all three credits", () => {
      for (const input of [plain, designedOf(plain), brandedOf(plain)]) {
        for (const page of buildOrderFormSheets(input).pages) {
          const links = itemsOf(page).filter((item) => item.kind === "text" && item.link !== undefined);
          expect(links.map((item) => item.part)).toEqual(["page-mark-site"]);
        }
      }
    });

    it("a branded sheet prints Made with exactly as today, whatever is asked", () => {
      const branded = buildOrderFormSheets(brandedOf(plain));
      expect(buildOrderFormSheets(designedOf(brandedOf(plain)))).toEqual(branded);
      for (const page of branded.pages) {
        expect(one(page, "page-mark-credit").text).toBe(PAGE_MARK_CREDIT);
        expect(partsOf(page, "page-mark-designed")).toHaveLength(0);
      }
    });

    it("a sheet with neither prints the address alone, and saying no is the same as saying nothing", () => {
      expect("designedWith" in plain).toBe(false);
      expect(buildOrderFormSheets({ ...plain, designedWith: false }).pages).toEqual(today);
      for (const page of today) {
        expect(partsOf(page, "page-mark-designed")).toHaveLength(0);
        expect(partsOf(page, "page-mark-credit")).toHaveLength(0);
      }
    });

    it("the line changes the foot and nothing else: the same labels, and every other item where it was", () => {
      expect(free.map((page) => page.label)).toEqual(today.map((page) => page.label));
      const rest = (page: SheetPage) => itemsOf(page).filter((item) => item.part !== "page-mark-designed" && item.part !== "page-mark-title");
      expect(free.map(rest)).toEqual(today.map(rest));
    });
  });
}

describe("the title stands clear of the line on every kind of page, as the last of 2 to 9 (D-17)", LONG, () => {
  it("clear means at least 6 mm of paper", () => {
    expect(PAGE_MARK_MIN_GAP_MM).toBe(6);
  });

  for (const { title, system, input, build } of everyKind) {
    for (const of of COUNTS) {
      it(`${title}, page ${of} of ${of}, ${system}`, () => {
        const page = build(designedOf(input), of);
        const printed = one(page, "page-mark-title");
        // Exactly two titles are shortened; a screen reader still hears every one whole.
        expect(printed.text).toBe(SHORTENED[title] ?? title.toUpperCase());
        expect(page.label).toBe(`${pageOfText(of, of)} — ${title}`);
        expect(span(one(page, "page-mark-designed")).left - span(printed).right).toBeGreaterThanOrEqual(PAGE_MARK_MIN_GAP_MM);
      });
    }

    it(`${title}, ${system}: without the line the title is whole`, () => {
      for (const other of [input, brandedOf(input)]) expect(one(build(other, 9), "page-mark-title").text).toBe(title.toUpperCase());
    });
  }
});

describe("the title's fit rule on its own", () => {
  const long = BOTTOM_SHEET_COPY.notesPageTitle;

  it("shortens only for the designed line", () => {
    expect(pageMarkTitle(long, "designed", 9, 9, PAGE2_MARK_LOOK)).toBe("Reading the Tables");
    expect(pageMarkTitle(long, "made", 9, 9, PAGE2_MARK_LOOK)).toBe(long);
    expect(pageMarkTitle(long, null, 9, 9, PAGE2_MARK_LOOK)).toBe(long);
  });

  it("a title with no lead to drop prints whole, however long", () => {
    const whole = "A Title With No Lead That Is Far Too Long To Stand Beside The Line At The Foot";
    expect(pageMarkTitle(whole, "designed", 9, 9, PAGE2_MARK_LOOK)).toBe(whole);
  });
});
