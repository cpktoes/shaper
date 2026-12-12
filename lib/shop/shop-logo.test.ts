import { describe, expect, it } from "vitest";
import { BRAND_LOGO_MAX_CHARS, BRAND_LOGO_PREFIX } from "@/lib/brand-preference";
import { BRAND_FIXTURE_LOGOS, brandFixtureLogo, type BrandFixtureLogoKey } from "@/lib/brand/__fixtures__/brand-fixture-logos";
import { pngBytes } from "@/lib/brand/__fixtures__/png-bytes";
import {
  SHOP_LOGO_HEIGHT,
  SHOP_LOGO_MAX_WIDTH,
  brandInShopOf,
  ownerIsPremium,
  readBrandInShopInput,
  shopLogoBox,
  shopLogoFor,
  shopLogoNeedsPremiumCheck,
} from "./shop-logo";

const PAPER_KEYS: BrandFixtureLogoKey[] = ["wide", "square", "tall", "veryWide"];

describe("brandInShopOf — the switch as the shaper sees it (D-31)", () => {
  it("reads null, undefined and true as on, and only false as off", () => {
    expect(brandInShopOf(null)).toBe(true);
    expect(brandInShopOf(undefined)).toBe(true);
    expect(brandInShopOf(true)).toBe(true);
    expect(brandInShopOf(false)).toBe(false);
  });
});

describe("readBrandInShopInput — only a real boolean from the browser", () => {
  it("keeps true and false", () => {
    expect(readBrandInShopInput(true)).toBe(true);
    expect(readBrandInShopInput(false)).toBe(false);
  });

  it("refuses anything else", () => {
    for (const value of ["true", 1, null, {}, undefined, "false", 0]) expect(readBrandInShopInput(value)).toBeNull();
  });
});

describe("ownerIsPremium — the owner's Clerk public metadata through the one rule (D-20, D-32)", () => {
  it("is true for the pro plan, founder or not", () => {
    expect(ownerIsPremium({ plan: "pro" })).toBe(true);
    expect(ownerIsPremium({ plan: "pro", role: "founder" })).toBe(true);
  });

  it("is false for anything else", () => {
    for (const value of [{}, { plan: "free" }, null, undefined, "pro", { plan: "Pro" }]) expect(ownerIsPremium(value)).toBe(false);
  });
});

describe("shopLogoNeedsPremiumCheck — Clerk is asked only for an owner with the switch on and a logo", () => {
  it("answers each case", () => {
    expect(shopLogoNeedsPremiumCheck({ brandInShop: false, hasLogo: true })).toBe(false);
    expect(shopLogoNeedsPremiumCheck({ brandInShop: null, hasLogo: false })).toBe(false);
    expect(shopLogoNeedsPremiumCheck({ brandInShop: true, hasLogo: false })).toBe(false);
    expect(shopLogoNeedsPremiumCheck({ brandInShop: null, hasLogo: true })).toBe(true);
    expect(shopLogoNeedsPremiumCheck({ brandInShop: true, hasLogo: true })).toBe(true);
  });
});

describe("shopLogoFor — only a premium, switched-on owner's real PNG is ever shown (D-30, D-33)", () => {
  it("hands back each fixture logo for a premium owner with the switch on (or never set)", () => {
    for (const key of PAPER_KEYS) {
      const logo = brandFixtureLogo(key);
      expect(shopLogoFor({ premium: true, brandInShop: null, logo })).toEqual(logo);
      expect(shopLogoFor({ premium: true, brandInShop: true, logo })).toEqual(logo);
    }
  });

  it("answers null for a free or lapsed owner, a switched-off one, or no logo", () => {
    const logo = brandFixtureLogo("wide");
    expect(shopLogoFor({ premium: false, brandInShop: true, logo })).toBeNull();
    expect(shopLogoFor({ premium: true, brandInShop: false, logo })).toBeNull();
    expect(shopLogoFor({ premium: true, brandInShop: true, logo: null })).toBeNull();
  });

  it("answers null for a picture the order form's allow-list refuses", () => {
    const wide = brandFixtureLogo("wide");
    const body = wide.src.slice(BRAND_LOGO_PREFIX.length);
    const bad: { src: unknown; width: unknown; height: unknown }[] = [
      { src: `data:image/svg+xml;base64,${body}`, width: wide.width, height: wide.height },
      { src: `data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>`, width: wide.width, height: wide.height },
      { src: `data:image/jpeg;base64,${body}`, width: wide.width, height: wide.height },
      { src: "javascript:alert(1)", width: wide.width, height: wide.height },
      { src: wide.src, width: wide.width - 1, height: wide.height },
      { src: wide.src, width: "1024", height: wide.height },
    ];
    const made = `${BRAND_LOGO_PREFIX}${pngBytes(10, 10, () => [0, 0, 0, 255]).toString("base64")}`.replace(/=+$/, "");
    bad.push({ src: made + "A".repeat(BRAND_LOGO_MAX_CHARS - made.length + 1), width: 10, height: 10 });
    for (const logo of bad) expect(shopLogoFor({ premium: true, brandInShop: true, logo })).toBeNull();
  });
});

describe("shopLogoBox — 32 dots tall at its own shape, never wider than 160 (D-30)", () => {
  it("draws every fixture logo to the function's own arithmetic on its real size", () => {
    for (const key of PAPER_KEYS) {
      const { width, height } = BRAND_FIXTURE_LOGOS[key];
      const natural = (width / height) * SHOP_LOGO_HEIGHT;
      const expected =
        natural > SHOP_LOGO_MAX_WIDTH
          ? { width: SHOP_LOGO_MAX_WIDTH, height: (SHOP_LOGO_MAX_WIDTH * height) / width }
          : { width: natural, height: SHOP_LOGO_HEIGHT };
      const box = shopLogoBox({ width, height });
      expect(box).toEqual(expected);
      expect(Math.abs(box.width / box.height - width / height)).toBeLessThan(0.01);
      expect(box.width).toBeLessThanOrEqual(SHOP_LOGO_MAX_WIDTH);
      expect(box.height).toBeLessThanOrEqual(SHOP_LOGO_HEIGHT);
    }
  });

  it("is 32 tall for the wide, square and tall logos, and caps the very wide one at 160 and under 32", () => {
    for (const key of ["wide", "square", "tall"] as const) expect(shopLogoBox(BRAND_FIXTURE_LOGOS[key]).height).toBe(SHOP_LOGO_HEIGHT);
    const veryWide = shopLogoBox(BRAND_FIXTURE_LOGOS.veryWide);
    expect(veryWide.width).toBe(SHOP_LOGO_MAX_WIDTH);
    expect(veryWide.height).toBeLessThan(SHOP_LOGO_HEIGHT);
  });
});
