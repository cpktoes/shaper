/**
 * The brand block in page 1's logo box (Phase 19, D-09, D-10, D-11; UI-SPEC § 6). Every expected figure is worked out
 * here from the app's own functions (`page1Frame`, `ascentMm`, `descentMm`, `pointsToMm`) and the layout file — never
 * typed from the research.
 */
import { describe, expect, it } from "vitest";
import { WORDMARK_HEIGHT, WORDMARK_WIDTH } from "@/components/wordmark-path";
import { BRAND_FIXTURE_LOGOS, brandFixtureLogo, type BrandFixtureLogoKey } from "@/lib/brand/__fixtures__/brand-fixture-logos";
import { SALT_LINE_LINES } from "@/lib/brand/brand-stand-in";
import { BRAND_LINE_KEYS, EMPTY_BRAND_LINES, type BrandLayout, type BrandLines, type SheetBrand } from "@/lib/brand-preference";
import { orderFormInput } from "./__fixtures__/order-form-inputs";
import { BRAND_LINE_PARTS, brandBlockItems, logoBoxRect } from "./order-form-brand";
import { ORDER_FORM_LAYOUT } from "./order-form-layout";
import { buildPage1, page1Frame } from "./order-form-page-1";
import { flattenItems, type SheetItem } from "./sheet-page";
import { ascentMm, descentMm, pointsToMm, textWidthMm } from "./sheet-text";

const P1 = ORDER_FORM_LAYOUT.page1;
const B = P1.brand;
const EPS = 1e-9;

const box = page1Frame().logoBox;
const inset = P1.box.borderMm + B.padMm;
const room = { x: box.x + inset, y: box.y + inset, w: box.w - 2 * inset, h: box.h - 2 * inset };

type ImageItem = Extract<SheetItem, { kind: "image" }>;
type TextItem = Extract<SheetItem, { kind: "text" }>;

function brandOf(key: BrandFixtureLogoKey, layout: BrandLayout, lines: BrandLines = SALT_LINE_LINES): SheetBrand {
  return { logo: brandFixtureLogo(key), layout, lines };
}

function logoOf(items: SheetItem[]): ImageItem {
  const found = items.filter((item): item is ImageItem => item.kind === "image" && item.part === "brand-logo");
  expect(found).toHaveLength(1);
  return found[0];
}

function textsOf(items: SheetItem[]): TextItem[] {
  return items.filter((item): item is TextItem => item.kind === "text");
}

/** The lines' block height, from the first line's ascent through each pitch to the last line's descent. */
function blockHeight(lines: { sizePt: number; weight: 400 | 700 }[]): number {
  let h = ascentMm(lines[0].sizePt, lines[0].weight) + descentMm(lines[lines.length - 1].sizePt, lines[lines.length - 1].weight);
  for (let i = 0; i < lines.length - 1; i += 1) h += pointsToMm(lines[i].sizePt * B.leading);
  return h;
}

const FIVE = [
  { sizePt: B.namePt, weight: 700 as const },
  ...Array.from({ length: 4 }, () => ({ sizePt: B.linePt, weight: 400 as const })),
];

/** Every item lies inside the room: the picture's box, and each line's ink from its ascent to its descent and across its width. */
function expectInsideRoom(items: SheetItem[]) {
  for (const item of items) {
    if (item.kind === "image") {
      expect(item.x).toBeGreaterThanOrEqual(room.x - EPS);
      expect(item.y).toBeGreaterThanOrEqual(room.y - EPS);
      expect(item.x + item.w).toBeLessThanOrEqual(room.x + room.w + EPS);
      expect(item.y + item.h).toBeLessThanOrEqual(room.y + room.h + EPS);
    } else if (item.kind === "text") {
      const width = textWidthMm(item.text, item.sizePt, item.weight);
      const left = item.align === "center" ? item.x - width / 2 : item.x;
      expect(left).toBeGreaterThanOrEqual(room.x - EPS);
      expect(left + width).toBeLessThanOrEqual(room.x + room.w + EPS);
      expect(item.y - ascentMm(item.sizePt, item.weight)).toBeGreaterThanOrEqual(room.y - EPS);
      expect(item.y + descentMm(item.sizePt, item.weight)).toBeLessThanOrEqual(room.y + room.h + EPS);
    } else {
      throw new Error(`unexpected ${item.kind} in the brand block`);
    }
  }
}

describe("the lines' parts", () => {
  it("print in the brand's own line order", () => {
    expect(Object.keys(BRAND_LINE_PARTS)).toEqual([...BRAND_LINE_KEYS]);
  });
});

describe("logoBoxRect — page 1's logo box from the layout file alone", () => {
  it("is exactly where page1Frame puts it", () => {
    const rect = logoBoxRect();
    for (const side of ["x", "y", "w", "h"] as const) expect(Math.abs(rect[side] - box[side])).toBeLessThan(EPS);
  });

  it("leaves the brand a room inside its border and padding", () => {
    expect(Math.abs(room.w - (box.w - 2 * (P1.box.borderMm + B.padMm)))).toBeLessThan(EPS);
    expect(Math.abs(room.h - (box.h - 2 * (P1.box.borderMm + B.padMm)))).toBeLessThan(EPS);
  });
});

describe("brandBlockItems — the logo and five lines, in either layout", () => {
  const keys = Object.keys(BRAND_FIXTURE_LOGOS) as BrandFixtureLogoKey[];

  for (const key of keys) {
    const { width, height } = BRAND_FIXTURE_LOGOS[key];
    const aspect = width / height;

    it(`${key} on top: kept in proportion, inside the room, the lines centred under it`, () => {
      const items = brandBlockItems(brandOf(key, "top"), box);
      const logo = logoOf(items);
      expect(Math.abs(logo.w / logo.h - aspect)).toBeLessThan(EPS);
      expectInsideRoom(items);
      const maxH = room.h - B.topGapMm - blockHeight(FIVE);
      if (maxH * aspect <= room.w) expect(Math.abs(logo.h - maxH)).toBeLessThan(EPS);
      else expect(Math.abs(logo.w - room.w)).toBeLessThan(EPS);
      expect(Math.abs(logo.x + logo.w / 2 - (room.x + room.w / 2))).toBeLessThan(EPS);
      const texts = textsOf(items);
      expect(texts).toHaveLength(5);
      for (const t of texts) {
        expect(t.align).toBe("center");
        expect(Math.abs(t.x - (room.x + room.w / 2))).toBeLessThan(EPS);
      }
      // The first line stands the gap under the logo.
      expect(Math.abs(texts[0].y - ascentMm(B.namePt, 700) - (logo.y + logo.h + B.topGapMm))).toBeLessThan(EPS);
      // The whole block is centred in the room.
      const blockTop = logo.y;
      const blockBottom = texts[4].y + descentMm(B.linePt, 400);
      expect(Math.abs(blockTop - room.y - (room.y + room.h - blockBottom))).toBeLessThan(1e-6);
    });

    it(`${key} at left: at most 22 mm wide, the lines 2.117 mm right of its actual edge`, () => {
      const items = brandBlockItems(brandOf(key, "left"), box);
      const logo = logoOf(items);
      expect(Math.abs(logo.w / logo.h - aspect)).toBeLessThan(EPS);
      expect(logo.w).toBeLessThanOrEqual(B.leftLogoMaxWidthMm + EPS);
      expect(logo.h).toBeLessThanOrEqual(room.h + EPS);
      expect(Math.abs(logo.x - room.x)).toBeLessThan(EPS);
      expect(Math.abs(logo.y + logo.h / 2 - (room.y + room.h / 2))).toBeLessThan(EPS);
      const texts = textsOf(items);
      expect(texts).toHaveLength(5);
      for (const t of texts) {
        expect(t.align).toBe("left");
        expect(Math.abs(t.x - (logo.x + logo.w + B.leftGapMm))).toBeLessThan(EPS);
      }
      const blockTop = texts[0].y - ascentMm(B.namePt, 700);
      expect(Math.abs(blockTop - (room.y + (room.h - blockHeight(FIVE)) / 2))).toBeLessThan(EPS);
      expectInsideRoom(items);
    });
  }

  it("draws the founder's wordmark proportions across the full room width on top", () => {
    const brand: SheetBrand = {
      logo: { src: "data:image/png;base64,AAAA", width: WORDMARK_WIDTH, height: WORDMARK_HEIGHT },
      layout: "top",
      lines: SALT_LINE_LINES,
    };
    const logo = logoOf(brandBlockItems(brand, box));
    expect(Math.abs(logo.w - room.w)).toBeLessThan(EPS);
    expect(Math.abs(logo.w / logo.h - WORDMARK_WIDTH / WORDMARK_HEIGHT)).toBeLessThan(EPS);
  });

  it("names its parts, in print order, and never the wordmark's", () => {
    for (const layout of ["top", "left"] as const) {
      const items = brandBlockItems(brandOf("square", layout), box);
      expect(items.map((item) => item.part)).toEqual([
        "brand-logo",
        "brand-name",
        "brand-phone",
        "brand-address-1",
        "brand-address-2",
        "brand-contact",
      ]);
      expect(textsOf(items).map((t) => t.text)).toEqual(Object.values(SALT_LINE_LINES));
      expect(textsOf(items).map((t) => [t.sizePt, t.weight, t.color])).toEqual([
        [B.namePt, 700, ORDER_FORM_LAYOUT.palette.ink],
        ...Array.from({ length: 4 }, () => [B.linePt, 400, ORDER_FORM_LAYOUT.palette.ink]),
      ]);
      expect(items.some((item) => item.part === "logo")).toBe(false);
      expect(logoOf(items).src).toBe(brandFixtureLogo("square").src);
    }
  });

  it("closes up an empty line: lines 2 and 4 empty leave three lines and three lines' height (D-11)", () => {
    const lines = { ...SALT_LINE_LINES, phone: "", address2: "   " };
    const three = [FIVE[0], FIVE[1], FIVE[2]];
    for (const layout of ["top", "left"] as const) {
      const items = brandBlockItems(brandOf("square", layout, lines), box);
      const texts = textsOf(items);
      expect(texts.map((t) => t.part)).toEqual(["brand-name", "brand-address-1", "brand-contact"]);
      const height = texts[2].y + descentMm(B.linePt, 400) - (texts[0].y - ascentMm(B.namePt, 700));
      expect(Math.abs(height - blockHeight(three))).toBeLessThan(EPS);
      expectInsideRoom(items);
    }
  });

  it("trims what is typed", () => {
    const items = brandBlockItems(brandOf("square", "left", { ...SALT_LINE_LINES, name: "  Salt Line  " }), box);
    expect(textsOf(items)[0].text).toBe("Salt Line");
  });

  it("with no lines, fills the whole room by proportion, centred both ways, in both layouts", () => {
    for (const key of Object.keys(BRAND_FIXTURE_LOGOS) as BrandFixtureLogoKey[]) {
      const aspect = BRAND_FIXTURE_LOGOS[key].width / BRAND_FIXTURE_LOGOS[key].height;
      const results = (["top", "left"] as const).map((layout) => brandBlockItems(brandOf(key, layout, EMPTY_BRAND_LINES), box));
      expect(results[0]).toEqual(results[1]);
      const items = results[0];
      expect(items).toHaveLength(1);
      const logo = logoOf(items);
      expect(Math.abs(logo.w / logo.h - aspect)).toBeLessThan(EPS);
      expect(Math.min(Math.abs(logo.w - room.w), Math.abs(logo.h - room.h))).toBeLessThan(EPS);
      expect(Math.abs(logo.x + logo.w / 2 - (room.x + room.w / 2))).toBeLessThan(EPS);
      expect(Math.abs(logo.y + logo.h / 2 - (room.y + room.h / 2))).toBeLessThan(EPS);
      expectInsideRoom(items);
    }
  });
});

describe("page 1 with a brand", () => {
  it("keeps the logo box, draws the brand inside it in place of the wordmark", () => {
    const brand = brandOf("wide", "top");
    const page = buildPage1(orderFormInput({ brand }), 1, 2);
    const items = flattenItems(page.items);
    expect(items.filter((item) => item.part === "logo-box")).toHaveLength(1);
    expect(items.some((item) => item.part === "logo")).toBe(false);
    expect(items.filter((item) => item.part?.startsWith("brand-"))).toEqual(brandBlockItems(brand, box));
  });

  it("without a brand, prints today's wordmark and no brand part", () => {
    const items = flattenItems(buildPage1(orderFormInput(), 1, 2).items);
    expect(items.some((item) => item.part === "logo")).toBe(true);
    expect(items.some((item) => item.part?.startsWith("brand-"))).toBe(false);
  });
});
