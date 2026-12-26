/**
 * A branded order form, every page (Phase 19, D-12, D-13, D-22; SPEC R2, R5): the shaper's logo heads page 1 and every page
 * with an identification strip, every page's foot credits Shaper Assistant, and nothing else on any page moves — no number,
 * no box, no line. The free sheet's own tests are untouched; this file adds the branded ones beside them.
 *
 * The board is the free-sheet golden's every-page board (pages 1 and 2, three Bottom Contours sheets, the Rail Band
 * Reference), in both systems, with each fixture logo in both layouts. Every expected figure is worked out from the app's
 * own functions (`stripBrandSlot`, `textWidthMm`, `sheetContentBox`) — never typed.
 */
import { describe, expect, it } from "vitest";
import { BRAND_FIXTURE_LOGOS, brandFixtureLogo, type BrandFixtureLogoKey } from "@/lib/brand/__fixtures__/brand-fixture-logos";
import { SALT_LINE_LINES } from "@/lib/brand/brand-stand-in";
import type { SheetBrand } from "@/lib/brand-preference";
import { orderFormInput } from "./__fixtures__/order-form-inputs";
import { stripBrandSlot } from "./order-form-brand";
import { ORDER_FORM_LAYOUT } from "./order-form-layout";
import { sheetContentBox } from "./order-form-page-2";
import { buildOrderFormSheets } from "./order-form-sheets";
import { PAGE_MARK_CREDIT, PAGE_MARK_SITE, PAGE_TITLES } from "./order-form-words";
import { flattenItems, type SheetDoc, type SheetItem } from "./sheet-page";
import { missingGlyphs, textWidthMm } from "./sheet-text";

const L = ORDER_FORM_LAYOUT;
const EPS = 1e-9;
const SYSTEMS = ["imperial", "metric"] as const;
const LAYOUTS = ["top", "left"] as const;
const LOGOS = Object.keys(BRAND_FIXTURE_LOGOS) as BrandFixtureLogoKey[];

type TextItem = Extract<SheetItem, { kind: "text" }>;
type ImageItem = Extract<SheetItem, { kind: "image" }>;

function everyPageDoc(system: (typeof SYSTEMS)[number], brand: SheetBrand | null): SheetDoc {
  return buildOrderFormSheets(
    orderFormInput({
      system,
      boardName: "Every Page",
      printRailInstructions: true,
      bottomPicks: { nose: "Teardrop Nose Concave", center: "Early Double Concave", tail: "Spiral Vee", channels: 8 },
      brand,
    }),
  );
}

function brandOf(key: BrandFixtureLogoKey, layout: (typeof LAYOUTS)[number]): SheetBrand {
  return { logo: brandFixtureLogo(key), layout, lines: SALT_LINE_LINES };
}

function byPart<T extends SheetItem>(items: SheetItem[], part: string): T[] {
  return items.filter((item) => item.part === part) as T[];
}

function one<T extends SheetItem>(items: SheetItem[], part: string): T {
  const found = byPart<T>(items, part);
  expect(found, part).toHaveLength(1);
  return found[0];
}

const free = Object.fromEntries(SYSTEMS.map((system) => [system, everyPageDoc(system, null)])) as Record<(typeof SYSTEMS)[number], SheetDoc>;

describe("the every-page board prints every kind of page", () => {
  it("page 1, page 2, the Bottom Contours sheets and the Rail Band Reference", () => {
    for (const system of SYSTEMS) {
      const pages = free[system].pages.map((page) => flattenItems(page.items));
      expect(pages.length).toBeGreaterThanOrEqual(4);
      expect(pages.filter((items) => items.some((item) => item.part === "strip-logo")).length).toBeGreaterThanOrEqual(2);
      expect(free[system].pages[free[system].pages.length - 1].label).toContain(PAGE_TITLES.railInstructions);
    }
  });
});

for (const system of SYSTEMS) {
  for (const key of LOGOS) {
    for (const layout of LAYOUTS) {
      describe(`a branded sheet: ${system}, the ${key} logo, ${layout}`, () => {
        const brand = brandOf(key, layout);
        const doc = everyPageDoc(system, brand);
        const pages = doc.pages.map((page) => flattenItems(page.items));
        const freePages = free[system].pages.map((page) => flattenItems(page.items));

        it("prints as many pages as the free sheet, under the same labels", () => {
          expect(doc.pages.map((p) => p.label)).toEqual(free[system].pages.map((p) => p.label));
        });

        it("page 1 carries the shaper's logo and not the wordmark", () => {
          expect(byPart(pages[0], "brand-logo")).toHaveLength(1);
          expect(byPart(pages[0], "logo")).toHaveLength(0);
        });

        it("every page with a strip has the shaper's logo in the wordmark's slot, and the name beside its actual edge", () => {
          let strips = 0;
          for (const [index, items] of pages.entries()) {
            if (!freePages[index].some((item) => item.part === "strip-logo")) {
              expect(byPart(items, "strip-brand-logo")).toHaveLength(0);
              continue;
            }
            strips += 1;
            expect(byPart(items, "strip-logo")).toHaveLength(0);
            const logo = one<ImageItem>(items, "strip-brand-logo");
            expect(logo.kind).toBe("image");
            expect(logo.src).toBe(brand.logo.src);
            const name = one<TextItem>(items, "strip-name");
            const slot = stripBrandSlot(brand.logo, sheetContentBox().x, name.y);
            for (const side of ["x", "y", "w", "h"] as const) expect(Math.abs(logo[side] - slot[side])).toBeLessThan(EPS);
            expect(Math.abs(logo.w / logo.h - brand.logo.width / brand.logo.height)).toBeLessThan(1e-9);
            expect(logo.w).toBeLessThanOrEqual(L.strip.wordmarkWidthMm + EPS);
            expect(Math.abs(name.x - (slot.x + slot.w + L.strip.wordmarkGapMm))).toBeLessThan(EPS);
          }
          expect(strips).toBe(freePages.filter((items) => items.some((item) => item.part === "strip-logo")).length);
          expect(strips).toBeGreaterThanOrEqual(2);
        });

        it("the Rail Band Reference page still has no strip at all", () => {
          const items = pages[pages.length - 1];
          expect(items.some((item) => item.part?.startsWith("strip-"))).toBe(false);
        });

        it("every page's foot reads Made with www.ShaperAssistant.com, the credit clear of the title, one link", () => {
          for (const items of pages) {
            const credit = one<TextItem>(items, "page-mark-credit");
            const site = one<TextItem>(items, "page-mark-site");
            const title = one<TextItem>(items, "page-mark-title");
            expect(credit.text).toBe(PAGE_MARK_CREDIT);
            expect(PAGE_MARK_CREDIT).toBe("Made with");
            expect(credit.link).toBeUndefined();
            expect([credit.align, credit.sizePt, credit.weight, credit.color, credit.y]).toEqual([
              "right",
              site.sizePt,
              400,
              L.palette.inkMuted,
              site.y,
            ]);
            expect(Math.abs(credit.x - (site.x - textWidthMm(" ", site.sizePt, 400)))).toBeLessThan(EPS);
            const creditLeft = credit.x - textWidthMm(credit.text, credit.sizePt, credit.weight);
            const titleRight = title.x + textWidthMm(title.text, title.sizePt, title.weight, title.letterSpacingEm ?? 0);
            expect(creditLeft).toBeGreaterThan(titleRight);
            expect(site.text).toBe(PAGE_MARK_SITE.text);
            expect(site.link).toBe(PAGE_MARK_SITE.href);
            expect(items.filter((item) => item.kind === "text" && item.link !== undefined)).toHaveLength(1);
          }
        });

        it("every character of every line is one the sheet's typeface has", () => {
          for (const items of pages) {
            for (const item of items) {
              if (item.kind === "text") expect(missingGlyphs(item.text, item.weight), item.text).toEqual([]);
            }
          }
        });

        it("moves nothing else: without the brand's own items, every page equals the free page without the wordmarks", () => {
          const brandOnly = (part: string | undefined) =>
            part !== undefined && (part.startsWith("brand-") || part === "strip-brand-logo" || part === "strip-name");
          const freeOnly = (part: string | undefined) => part === "logo" || part === "strip-logo" || part === "strip-name";
          expect(pages.map((items) => items.filter((item) => !brandOnly(item.part)))).toEqual(
            freePages.map((items) => items.filter((item) => !freeOnly(item.part))),
          );
        });
      });
    }
  }
}

describe("a free sheet keeps today's strip, and has the same foot as a branded one", () => {
  it("the wordmark in the strip, the name at today's place, and Made with at the foot (Phase 27, D-26)", () => {
    for (const system of SYSTEMS) {
      const pages = free[system].pages.map((page) => flattenItems(page.items));
      for (const items of pages) {
        expect(one<TextItem>(items, "page-mark-credit").text).toBe(PAGE_MARK_CREDIT);
        expect(byPart(items, "strip-brand-logo")).toHaveLength(0);
        const names = byPart<TextItem>(items, "strip-name");
        for (const name of names) {
          expect(name.x).toBe(sheetContentBox().x + L.strip.wordmarkWidthMm + L.strip.wordmarkGapMm);
          expect(byPart(items, "strip-logo")).toHaveLength(1);
        }
      }
    }
  });
});
