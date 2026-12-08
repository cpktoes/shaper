import { describe, expect, it, vi } from "vitest";
import {
  activeBrandOf,
  BRAND_LINE_KEYS,
  BRAND_TOP_FROM_ASPECT,
  brandHandoffFor,
  EMPTY_BRAND_LINES,
  preselectedLayout,
  type BrandLines,
  type StoredBrand,
} from "./brand-preference";

const LOGO = { src: "data:image/png;base64,AAAA", width: 400, height: 100 };
const LINES: BrandLines = { ...EMPTY_BRAND_LINES, name: "Salt Line Surfboards" };

describe("the brand's lines", () => {
  it("are five, in print order, and none typed to start", () => {
    expect(BRAND_LINE_KEYS).toEqual(["name", "phone", "address1", "address2", "contact"]);
    expect(Object.values(EMPTY_BRAND_LINES).every((line) => line === "")).toBe(true);
    expect(Object.keys(EMPTY_BRAND_LINES)).toEqual([...BRAND_LINE_KEYS]);
  });
});

describe("preselectedLayout — the layout shown before the shaper picks (UI-SPEC § 5)", () => {
  it("puts a logo at least twice as wide as tall on top", () => {
    expect(BRAND_TOP_FROM_ASPECT).toBe(2);
    expect(preselectedLayout({ width: 400, height: 100 })).toBe("top");
    expect(preselectedLayout({ width: 200, height: 100 })).toBe("top");
  });

  it("puts anything narrower at the left", () => {
    expect(preselectedLayout({ width: 199, height: 100 })).toBe("left");
    expect(preselectedLayout({ width: 100, height: 100 })).toBe("left");
    expect(preselectedLayout({ width: 100, height: 200 })).toBe("left");
  });

  it("is Logo on Top with no logo yet", () => {
    expect(preselectedLayout(null)).toBe("top");
  });
});

describe("activeBrandOf — the brand prints only when premium and a logo is stored (D-23)", () => {
  it("is nothing for a locked or unreadable handoff", () => {
    expect(activeBrandOf({ kind: "locked" })).toBeNull();
    expect(activeBrandOf({ kind: "unreadable" })).toBeNull();
  });

  it("is nothing for a premium shaper with no logo yet", () => {
    expect(activeBrandOf({ kind: "premium", brand: { logo: null, layout: "top", lines: LINES } })).toBeNull();
  });

  it("is the brand with its chosen layout, or the pre-selected one when not chosen", () => {
    expect(activeBrandOf({ kind: "premium", brand: { logo: LOGO, layout: "left", lines: LINES } })).toEqual({
      logo: LOGO,
      layout: "left",
      lines: LINES,
    });
    expect(activeBrandOf({ kind: "premium", brand: { logo: LOGO, layout: null, lines: LINES } })).toEqual({
      logo: LOGO,
      layout: "top",
      lines: LINES,
    });
    const square = { ...LOGO, width: 100, height: 100 };
    expect(activeBrandOf({ kind: "premium", brand: { logo: square, layout: null, lines: LINES } })?.layout).toBe("left");
  });
});

describe("brandHandoffFor — the server's handoff (D-05)", () => {
  it("hands a free account only `locked`, and never reads its brand", async () => {
    const read = vi.fn(async (): Promise<StoredBrand> => ({ logo: LOGO, layout: null, lines: LINES }));
    const handoff = await brandHandoffFor(false, read);
    expect(Object.keys(handoff)).toEqual(["kind"]);
    expect(handoff).toEqual({ kind: "locked" });
    expect(read).not.toHaveBeenCalled();
  });

  it("hands a premium account whose brand could not be read `unreadable`", async () => {
    await expect(brandHandoffFor(true, async () => "unreadable")).resolves.toEqual({ kind: "unreadable" });
  });

  it("hands a premium account its stored brand", async () => {
    const brand: StoredBrand = { logo: LOGO, layout: null, lines: LINES };
    await expect(brandHandoffFor(true, async () => brand)).resolves.toEqual({ kind: "premium", brand });
  });
});
