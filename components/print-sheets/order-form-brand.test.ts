/**
 * The brand block in page 1's logo box (Phase 19, D-09, D-10, D-11; UI-SPEC § 6). Every expected figure is worked out
 * here from the app's own functions (`page1Frame`, `ascentMm`, `descentMm`, `pointsToMm`) and the layout file — never
 * typed from the research.
 */
import { describe, expect, it } from "vitest";
import { WORDMARK_HEIGHT, WORDMARK_WIDTH } from "@/components/wordmark-path";
import { BRAND_FIXTURE_LOGOS, brandFixtureLogo, type BrandFixtureLogoKey } from "@/lib/brand/__fixtures__/brand-fixture-logos";
import { KONTOES_LINES, SALT_LINE_LINES } from "@/lib/brand/brand-stand-in";
import { BRAND_LINE_KEYS, EMPTY_BRAND_LINES, type BrandLayout, type BrandLines, type SheetBrand } from "@/lib/brand-preference";
import { orderFormInput } from "./__fixtures__/order-form-inputs";
import {
  BRAND_LINE_PARTS,
  BRAND_PLACEHOLDER_WORDS,
  brandBlockItems,
  fitBrandBlock,
  logoBoxRect,
  type BrandBlockInput,
} from "./order-form-brand";
import { ORDER_FORM_LAYOUT } from "./order-form-layout";
import { buildPage1, page1Frame } from "./order-form-page-1";
import { flattenItems, type SheetItem, type SheetWeight } from "./sheet-page";
import { ascentMm, descentMm, missingGlyphs, pointsToMm, textWidthMm } from "./sheet-text";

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
function blockHeight(lines: { sizePt: number; weight: SheetWeight }[]): number {
  let h = ascentMm(lines[0].sizePt, lines[0].weight) + descentMm(lines[lines.length - 1].sizePt, lines[lines.length - 1].weight);
  for (let i = 0; i < lines.length - 1; i += 1) h += pointsToMm(lines[i].sizePt * B.leading);
  return h;
}

/** The block height the drawn lines actually stand, from their own sizes. */
function drawnHeight(texts: { sizePt: number; weight: SheetWeight }[]): number {
  return blockHeight(texts.map((t) => ({ sizePt: t.sizePt, weight: t.weight })));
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
      const texts = textsOf(items);
      expect(texts).toHaveLength(5);
      const maxH = room.h - B.topGapMm - drawnHeight(texts);
      if (maxH * aspect <= room.w) expect(Math.abs(logo.h - maxH)).toBeLessThan(EPS);
      else expect(Math.abs(logo.w - room.w)).toBeLessThan(EPS);
      // The lines shrink before the logo would fall below its least height (fast 226).
      expect(logo.h).toBeGreaterThanOrEqual(B.topLogoMinHeightMm - EPS);
      expect(Math.abs(logo.x + logo.w / 2 - (room.x + room.w / 2))).toBeLessThan(EPS);
      for (const t of texts) {
        expect(t.align).toBe("center");
        expect(Math.abs(t.x - (room.x + room.w / 2))).toBeLessThan(EPS);
      }
      // The first line stands the gap under the logo.
      expect(Math.abs(texts[0].y - ascentMm(texts[0].sizePt, 700) - (logo.y + logo.h + B.topGapMm))).toBeLessThan(EPS);
      // The whole block is centred in the room.
      const blockTop = logo.y;
      const blockBottom = texts[4].y + descentMm(texts[4].sizePt, 400);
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
      const blockTop = texts[0].y - ascentMm(texts[0].sizePt, 700);
      expect(Math.abs(blockTop - (room.y + (room.h - drawnHeight(texts)) / 2))).toBeLessThan(EPS);
      expectInsideRoom(items);
    });
  }

  it("draws the founder's wordmark proportions across the full room width on top, with the name alone under it", () => {
    const brand: SheetBrand = {
      logo: { src: "data:image/png;base64,AAAA", width: WORDMARK_WIDTH, height: WORDMARK_HEIGHT },
      layout: "top",
      lines: { ...EMPTY_BRAND_LINES, name: SALT_LINE_LINES.name },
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
      // One size for every line (the name in bold, the rest regular), the block's one factor applied to all.
      const { factor } = fitBrandBlock(brandOf("square", layout), box);
      expect(textsOf(items).map((t) => [t.sizePt, t.weight, t.color])).toEqual([
        [B.namePt * factor, 700, ORDER_FORM_LAYOUT.palette.ink],
        ...Array.from({ length: 4 }, () => [B.linePt * factor, 400, ORDER_FORM_LAYOUT.palette.ink]),
      ]);
      expect(items.some((item) => item.part === "logo")).toBe(false);
      expect(logoOf(items).src).toBe(brandFixtureLogo("square").src);
    }
  });

  it("closes up an empty line: lines 2 and 4 empty leave three lines and three lines' height (D-11)", () => {
    const lines = { ...SALT_LINE_LINES, phone: "", address2: "   " };
    for (const layout of ["top", "left"] as const) {
      const items = brandBlockItems(brandOf("square", layout, lines), box);
      const texts = textsOf(items);
      expect(texts.map((t) => t.part)).toEqual(["brand-name", "brand-address-1", "brand-contact"]);
      expect(texts).toHaveLength(3);
      const height = texts[2].y + descentMm(texts[2].sizePt, 400) - (texts[0].y - ascentMm(texts[0].sizePt, 700));
      expect(Math.abs(height - drawnHeight(texts))).toBeLessThan(EPS);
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

describe("fitBrandBlock — any line a shaper types fits the box (D-25)", () => {
  type PathItem = Extract<SheetItem, { kind: "path" }>;
  const sizeOf = (isName: boolean) => (isName ? B.namePt : B.linePt);

  it("every line starts at 11 pt, the name bold and the rest regular, with two dots of air round the block (fast 229)", () => {
    expect(B.namePt).toBe(11);
    expect(B.linePt).toBe(11);
    expect(B.padMm).toBe(0.529);
    expect(B.topGapMm).toBe(0.529);
    expect(B.leftGapMm).toBe(0.529);
    expect(B.topLogoMinHeightMm).toBe(6.35);
  });

  it("brandBlockItems is fitBrandBlock's items", () => {
    for (const layout of ["top", "left"] as const) {
      const brand = brandOf("square", layout, KONTOES_LINES);
      expect(brandBlockItems(brand, box)).toEqual(fitBrandBlock(brand, box).items);
    }
  });

  it("Pitfall 1: the Kontoes set beside a square logo shrinks to fit and prints the address whole, no … (fast 229: no floor)", () => {
    const fit = fitBrandBlock(brandOf("square", "left", KONTOES_LINES), box);
    const logo = logoOf(fit.items);
    const lineRoom = room.w - logo.w - B.leftGapMm;
    const widest = Math.max(
      textWidthMm(KONTOES_LINES.name, B.namePt, 700),
      ...(["phone", "address1", "address2", "contact"] as const).map((k) => textWidthMm(KONTOES_LINES[k], B.linePt, 400)),
    );
    expect(widest).toBe(textWidthMm(KONTOES_LINES.address1, B.linePt, 400));
    expect(fit.factor).toBe(lineRoom / widest);
    expect(fit.factor).toBeLessThan(1);
    expect(fit.widthBound).toBe(true);
    const texts = textsOf(fit.items);
    for (const t of texts) expect(t.text).not.toContain("…");
    expect(texts.map((t) => t.text)).toEqual(Object.values(KONTOES_LINES));
    // One factor for every line, and one size.
    expect(texts.map((t) => t.sizePt)).toEqual([B.namePt * fit.factor, ...Array.from({ length: 4 }, () => B.linePt * fit.factor)]);
    expectInsideRoom(fit.items);
  });

  it("the Kontoes set with Logo on Top prints whole, no …", () => {
    const fit = fitBrandBlock(brandOf("square", "top", KONTOES_LINES), box);
    expect(fit.factor).toBeLessThan(1);
    expect(textsOf(fit.items).map((t) => t.text)).toEqual(Object.values(KONTOES_LINES));
  });

  it("no floor: a 60-W name and a 60-M contact shrink as far as they must and print whole, each inside the room (fast 229)", () => {
    const lines = { ...EMPTY_BRAND_LINES, name: "W".repeat(60), contact: "M".repeat(60) };
    const fit = fitBrandBlock(brandOf("wide", "top", lines), box);
    const widest = Math.max(textWidthMm(lines.name, B.namePt, 700), textWidthMm(lines.contact, B.linePt, 400));
    expect(Math.abs(fit.factor - room.w / widest)).toBeLessThan(EPS);
    expect(fit.factor).toBeLessThan(0.3);
    expect(fit.widthBound).toBe(true);
    const texts = textsOf(fit.items);
    expect(texts.map((t) => t.text)).toEqual([lines.name, lines.contact]);
    for (const t of texts) expect(textWidthMm(t.text, t.sizePt, t.weight)).toBeLessThanOrEqual(room.w + EPS);
    expect(texts.map((t) => t.sizePt)).toEqual([B.namePt * fit.factor, B.linePt * fit.factor]);
    expectInsideRoom(fit.items);
  });

  it("the Salt Line set with the wide logo: one factor from the room's width and height, never cut, in both layouts", () => {
    const fullH = blockHeight(FIVE);
    const widest = Math.max(
      textWidthMm(SALT_LINE_LINES.name, B.namePt, 700),
      ...(["phone", "address1", "address2", "contact"] as const).map((k) => textWidthMm(SALT_LINE_LINES[k], B.linePt, 400)),
    );
    const top = fitBrandBlock(brandOf("wide", "top"), box);
    const topByWidth = room.w / widest;
    const topByHeight = (room.h - B.topGapMm - B.topLogoMinHeightMm) / fullH;
    expect(Math.abs(top.factor - Math.min(1, topByWidth, topByHeight))).toBeLessThan(EPS);
    expect(top.widthBound).toBe(topByWidth < 1 && topByWidth <= topByHeight);
    expect(logoOf(top.items).h).toBeGreaterThanOrEqual(B.topLogoMinHeightMm - EPS);
    const left = fitBrandBlock(brandOf("wide", "left"), box);
    const leftLogo = logoOf(left.items);
    const leftByWidth = (room.w - leftLogo.w - B.leftGapMm) / widest;
    const leftByHeight = room.h / fullH;
    expect(Math.abs(left.factor - Math.min(1, leftByWidth, leftByHeight))).toBeLessThan(EPS);
    expect(left.widthBound).toBe(leftByWidth < 1 && leftByWidth <= leftByHeight);
    for (const fit of [top, left]) {
      expect(fit.factor).toBeLessThan(1);
      expect(fit.missing).toEqual([]);
      const texts = textsOf(fit.items);
      expect(texts.map((t) => t.text)).toEqual(Object.values(SALT_LINE_LINES));
      expect(texts.map((t) => t.sizePt)).toEqual(Array.from({ length: 5 }, () => B.linePt * fit.factor));
      expectInsideRoom(fit.items);
    }
  });

  it("the name alone, or a short set, prints at the full 11 pt", () => {
    for (const layout of ["top", "left"] as const) {
      const fit = fitBrandBlock(brandOf("wide", layout, { ...EMPTY_BRAND_LINES, name: SALT_LINE_LINES.name, phone: SALT_LINE_LINES.phone }), box);
      expect(fit.factor).toBe(1);
      expect(fit.widthBound).toBe(false);
      expect(textsOf(fit.items).map((t) => [t.sizePt, t.weight])).toEqual([
        [B.namePt, 700],
        [B.linePt, 400],
      ]);
    }
  });

  it("Logo on Top: a block drawn smaller gives a height-bound logo the room it frees", () => {
    const long = { ...EMPTY_BRAND_LINES, name: "W".repeat(60), contact: "M".repeat(60) };
    const short = { ...EMPTY_BRAND_LINES, name: "W", contact: "M" };
    let compared = 0;
    for (const key of Object.keys(BRAND_FIXTURE_LOGOS) as BrandFixtureLogoKey[]) {
      const aspect = BRAND_FIXTURE_LOGOS[key].width / BRAND_FIXTURE_LOGOS[key].height;
      const shortLogo = logoOf(fitBrandBlock(brandOf(key, "top", short), box).items);
      const longFit = fitBrandBlock(brandOf(key, "top", long), box);
      const longLogo = logoOf(longFit.items);
      expectInsideRoom(longFit.items);
      if (shortLogo.h * aspect < room.w - EPS) {
        expect(longLogo.h).toBeGreaterThan(shortLogo.h);
        compared += 1;
      }
    }
    expect(compared).toBeGreaterThan(0);
  });

  it("characters Inter lacks are left off, named once each in typed order, and the gap closes up", () => {
    const lines = { ...SALT_LINE_LINES, name: "Salt Line ☎ Surfboards 📞", phone: "東京 555" };
    for (const layout of ["top", "left"] as const) {
      const fit = fitBrandBlock(brandOf("square", layout, lines), box);
      expect(fit.missing).toEqual(["☎", "📞", "東", "京"]);
      const texts = textsOf(fit.items);
      expect(texts.find((t) => t.part === "brand-name")?.text).toBe("Salt Line Surfboards");
      expect(texts.find((t) => t.part === "brand-phone")?.text).toBe("555");
      for (const t of texts) expect(missingGlyphs(t.text, t.weight)).toEqual([]);
    }
  });

  it("a pasted tab or run of whitespace prints as one word-space and is never named as missing (code review IN-04)", () => {
    const lines = { ...SALT_LINE_LINES, name: "Salt\tLine Surfboards\t", phone: "(805)  555\t\t0123" };
    for (const layout of ["top", "left"] as const) {
      const fit = fitBrandBlock(brandOf("square", layout, lines), box);
      expect(fit.missing).toEqual([]);
      const texts = textsOf(fit.items);
      expect(texts.find((t) => t.part === "brand-name")?.text).toBe("Salt Line Surfboards");
      expect(texts.find((t) => t.part === "brand-phone")?.text).toBe("(805) 555 0123");
    }
  });

  it("a line of only characters Inter lacks closes up like an empty line", () => {
    const stripped = fitBrandBlock(brandOf("square", "left", { ...SALT_LINE_LINES, phone: "☎ 📞" }), box);
    const empty = fitBrandBlock(brandOf("square", "left", { ...SALT_LINE_LINES, phone: "" }), box);
    expect(stripped.items).toEqual(empty.items);
    expect(stripped.missing).toEqual(["☎", "📞"]);
  });

  it("block heights for one to five lines, name first, are ascent + pitches + descent at the drawn size", () => {
    const order = ["name", "phone", "address1", "address2", "contact"] as const;
    for (let n = 1; n <= 5; n += 1) {
      const lines = { ...EMPTY_BRAND_LINES };
      for (const key of order.slice(0, n)) lines[key] = SALT_LINE_LINES[key];
      const sizes = order.slice(0, n).map((key) => ({ sizePt: sizeOf(key === "name"), weight: key === "name" ? (700 as const) : (400 as const) }));
      let expected = ascentMm(sizes[0].sizePt, sizes[0].weight) + descentMm(sizes[n - 1].sizePt, sizes[n - 1].weight);
      for (let i = 0; i < n - 1; i += 1) expected += pointsToMm(sizes[i].sizePt * B.leading);
      const fit = fitBrandBlock(brandOf("square", "left", lines), box);
      expect(fit.factor).toBeLessThanOrEqual(1);
      const texts = textsOf(fit.items);
      expect(texts).toHaveLength(n);
      const measured =
        texts[n - 1].y + descentMm(texts[n - 1].sizePt, texts[n - 1].weight) - (texts[0].y - ascentMm(texts[0].sizePt, texts[0].weight));
      expect(Math.abs(measured - expected * fit.factor)).toBeLessThan(EPS);
    }
  });

  it("a block with no name starts at a regular line's ascent", () => {
    const lines = { ...SALT_LINE_LINES, name: "" };
    const texts = textsOf(fitBrandBlock(brandOf("square", "left", lines), box).items);
    expect(texts[0].part).toBe("brand-phone");
    expect(texts[0].weight).toBe(400);
    const blockTop = room.y + (room.h - drawnHeight(texts)) / 2;
    expect(Math.abs(texts[0].y - (blockTop + ascentMm(texts[0].sizePt, 400)))).toBeLessThan(EPS);
  });

  it("a 1:2 logo at left stands the room's full height, the lines beside its actual edge; on top it is height-bound", () => {
    const { width, height } = BRAND_FIXTURE_LOGOS.tall;
    expect(width / height).toBe(1 / 2);
    const left = fitBrandBlock(brandOf("tall", "left"), box);
    const logo = logoOf(left.items);
    expect(Math.abs(logo.h - room.h)).toBeLessThan(EPS);
    expect(Math.abs(logo.w - logo.h / 2)).toBeLessThan(EPS);
    for (const t of textsOf(left.items)) expect(Math.abs(t.x - (logo.x + logo.w + B.leftGapMm))).toBeLessThan(EPS);
    const topFit = fitBrandBlock(brandOf("tall", "top"), box);
    const top = logoOf(topFit.items);
    expect(Math.abs(top.h - (room.h - B.topGapMm - drawnHeight(textsOf(topFit.items))))).toBeLessThan(EPS);
    expect(top.w).toBeLessThan(room.w);
  });

  it("a very wide logo on top with five lines keeps at least its least height, the lines shrunk to leave it; with two lines it spans the room", () => {
    const logoOfLines = (lines: typeof SALT_LINE_LINES) => {
      const brand: BrandBlockInput = {
        logo: { src: "data:image/png;base64,AAAA", width: WORDMARK_WIDTH, height: WORDMARK_HEIGHT },
        layout: "top",
        lines,
      };
      return fitBrandBlock(brand, box);
    };
    const five = logoOfLines(SALT_LINE_LINES);
    const fiveLogo = logoOf(five.items);
    // The lines leave the logo at least its least height; it takes whatever height they leave (or the full width).
    expect(fiveLogo.h).toBeGreaterThanOrEqual(B.topLogoMinHeightMm - EPS);
    const heightLeft = room.h - B.topGapMm - drawnHeight(textsOf(five.items));
    expect(Math.min(Math.abs(fiveLogo.h - heightLeft), Math.abs(fiveLogo.w - room.w))).toBeLessThan(EPS);
    expect(five.factor).toBeLessThan(1);
    const two = logoOfLines({ ...EMPTY_BRAND_LINES, name: SALT_LINE_LINES.name, phone: SALT_LINE_LINES.phone });
    const twoLogo = logoOf(two.items);
    expect(Math.abs(twoLogo.w - room.w)).toBeLessThan(EPS);
    expect(Math.abs(twoLogo.h - twoLogo.w / (WORDMARK_WIDTH / WORDMARK_HEIGHT))).toBeLessThan(EPS);
    expect(two.factor).toBe(1);
  });

  describe("before a logo: the preview's placeholder", () => {
    const pathBox = (item: PathItem) => {
      const pts = item.d.filter((c): c is { op: "M" | "L"; x: number; y: number } => c.op === "M" || c.op === "L");
      const xs = pts.map((p) => p.x);
      const ys = pts.map((p) => p.y);
      return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
    };

    for (const [layout, aspect] of [
      ["top", 4],
      ["left", 1],
    ] as const) {
      it(`${layout}: a dashed ${aspect}:1 box in placeholder grey with "Your logo" centred in it`, () => {
        const input: BrandBlockInput = { logo: null, layout, lines: SALT_LINE_LINES };
        const fit = fitBrandBlock(input, box, { placeholder: true });
        const frames = fit.items.filter((item): item is PathItem => item.kind === "path" && item.part === "brand-placeholder");
        expect(frames).toHaveLength(1);
        const frame = frames[0];
        expect(frame.stroke).toBe(ORDER_FORM_LAYOUT.palette.placeholder);
        expect(frame.strokeMm).toBe(P1.box.borderMm);
        expect(frame.dash?.length ?? 0).toBeGreaterThan(0);
        expect(frame.fill).toBeUndefined();
        const rect = pathBox(frame);
        expect(Math.abs(rect.w / rect.h - aspect)).toBeLessThan(EPS);
        // Exactly where a logo of that proportion would sit.
        const stand = fitBrandBlock({ ...input, logo: { src: "data:image/png;base64,AAAA", width: aspect, height: 1 } }, box);
        const standLogo = logoOf(stand.items);
        for (const side of ["x", "y", "w", "h"] as const) expect(Math.abs(rect[side] - standLogo[side])).toBeLessThan(EPS);
        const labels = textsOf(fit.items).filter((t) => t.part === "brand-placeholder-label");
        expect(labels).toHaveLength(1);
        const label = labels[0];
        expect(BRAND_PLACEHOLDER_WORDS).toBe("Your logo");
        expect(label.text).toBe(BRAND_PLACEHOLDER_WORDS);
        expect([label.sizePt, label.weight, label.color, label.align]).toEqual([B.linePt, 400, ORDER_FORM_LAYOUT.palette.placeholder, "center"]);
        expect(Math.abs(label.x - (rect.x + rect.w / 2))).toBeLessThan(EPS);
        const inkTop = label.y - ascentMm(label.sizePt, 400);
        const inkBottom = label.y + descentMm(label.sizePt, 400);
        expect(Math.abs(inkTop - rect.y - (rect.y + rect.h - inkBottom))).toBeLessThan(EPS);
        // The lines are the same as beside a logo of that shape.
        expect(textsOf(fit.items).filter((t) => t.part !== "brand-placeholder-label")).toEqual(textsOf(stand.items));
      });
    }

    it("without the flag neither part exists", () => {
      for (const layout of ["top", "left"] as const) {
        const fit = fitBrandBlock({ logo: null, layout, lines: SALT_LINE_LINES }, box);
        expect(fit.items.some((item) => item.part === "brand-placeholder" || item.part === "brand-placeholder-label")).toBe(false);
        expect(fit.items.some((item) => item.part === "brand-logo")).toBe(false);
        expect(textsOf(fit.items)).toHaveLength(5);
      }
    });
  });
});
