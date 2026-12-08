import { describe, expect, it, vi } from "vitest";
import { brandFixtureLogo } from "./brand/__fixtures__/brand-fixture-logos";
import { pngBytes } from "./brand/__fixtures__/png-bytes";
import {
  activeBrandOf,
  BRAND_LINE_COLUMN,
  BRAND_LINE_KEYS,
  BRAND_LINE_MAX,
  BRAND_LOGO_MAX_CHARS,
  BRAND_LOGO_MAX_PX,
  BRAND_LOGO_PREFIX,
  BRAND_PREFERENCE_KEYS,
  BRAND_TOP_FROM_ASPECT,
  brandFromRow,
  brandHandoffFor,
  EMPTY_BRAND_LINES,
  EMPTY_STORED_BRAND,
  parseStoredLogo,
  preselectedLayout,
  readBrandOrUnreadable,
  type BrandLines,
  type BrandRow,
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

// ─── Plan 19-02: the brand kept on the account and read back (D-06, D-05, D-03) ─────────────────────────────────────────

/** A PNG as a stored logo would hold it, made by the fixture writer (never pasted base64). */
function pngDataUrl(width: number, height: number): string {
  return `${BRAND_LOGO_PREFIX}${pngBytes(width, height, () => [0, 128, 128, 255]).toString("base64")}`;
}

const ROW_OF_NULLS: BrandRow = {
  brandLogo: null,
  brandLogoWidth: null,
  brandLogoHeight: null,
  brandLayout: null,
  brandName: null,
  brandPhone: null,
  brandAddress1: null,
  brandAddress2: null,
  brandContact: null,
};

describe("the brand's nine columns", () => {
  it("are the nine schema keys, and every line has its own column", () => {
    expect(BRAND_PREFERENCE_KEYS).toEqual([
      "brandLogo",
      "brandLogoWidth",
      "brandLogoHeight",
      "brandLayout",
      "brandName",
      "brandPhone",
      "brandAddress1",
      "brandAddress2",
      "brandContact",
    ]);
    expect(Object.keys(BRAND_LINE_COLUMN)).toEqual([...BRAND_LINE_KEYS]);
    for (const column of Object.values(BRAND_LINE_COLUMN)) expect(BRAND_PREFERENCE_KEYS).toContain(column);
  });
});

describe("parseStoredLogo — only a real PNG of the stored size is ever let through (T-19-08)", () => {
  it("keeps a real PNG whose header matches the stored size", () => {
    const wide = brandFixtureLogo("wide");
    expect(BRAND_LOGO_PREFIX).toBe("data:image/png;base64,");
    expect(parseStoredLogo(wide.src, 1024, 256)).toEqual({ src: wide.src, width: 1024, height: 256 });
    const square = brandFixtureLogo("square");
    expect(parseStoredLogo(square.src, square.width, square.height)).toEqual(square);
  });

  it("refuses a logo whose stored size disagrees with its header", () => {
    const wide = brandFixtureLogo("wide");
    expect(parseStoredLogo(wide.src, 1023, 256)).toBeNull();
    expect(parseStoredLogo(wide.src, 1024, 255)).toBeNull();
    expect(parseStoredLogo(wide.src, 256, 1024)).toBeNull();
  });

  it("refuses anything that is not a PNG data address", () => {
    const body = brandFixtureLogo("wide").src.slice(BRAND_LOGO_PREFIX.length);
    expect(parseStoredLogo(`data:image/jpeg;base64,${body}`, 1024, 256)).toBeNull();
    expect(parseStoredLogo(`data:image/svg+xml;base64,${body}`, 1024, 256)).toBeNull();
    expect(parseStoredLogo(`data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>`, 1024, 256)).toBeNull();
    expect(parseStoredLogo(` ${BRAND_LOGO_PREFIX}${body}`, 1024, 256)).toBeNull();
    expect(parseStoredLogo(BRAND_LOGO_PREFIX, 1024, 256)).toBeNull();
    expect(parseStoredLogo(42, 1024, 256)).toBeNull();
    expect(parseStoredLogo(null, 1024, 256)).toBeNull();
    expect(parseStoredLogo(undefined, 1024, 256)).toBeNull();
  });

  it("keeps a logo of exactly 500,000 characters and refuses one a character longer", () => {
    expect(BRAND_LOGO_MAX_CHARS).toBe(500_000);
    const src = brandFixtureLogo("wide").src.replace(/=+$/, "");
    const atCap = src + "A".repeat(BRAND_LOGO_MAX_CHARS - src.length);
    expect(atCap.length).toBe(500_000);
    expect(parseStoredLogo(atCap, 1024, 256)).toEqual({ src: atCap, width: 1024, height: 256 });
    expect(parseStoredLogo(`${atCap}A`, 1024, 256)).toBeNull();
  });

  it("refuses a body with a character outside the base64 alphabet", () => {
    const src = brandFixtureLogo("wide").src;
    const middle = Math.floor(src.length / 2);
    for (const bad of ["!", "-", "_", " ", "\n", "<", '"', "="]) {
      expect(parseStoredLogo(src.slice(0, middle) + bad + src.slice(middle + 1), 1024, 256), JSON.stringify(bad)).toBeNull();
    }
    expect(parseStoredLogo(`${src.replace(/=+$/, "")}===`, 1024, 256)).toBeNull();
  });

  it("refuses bytes that do not start with the PNG signature and header", () => {
    const real = pngBytes(64, 32, () => [0, 0, 0, 255]);
    const notPng = Buffer.from(real);
    notPng[1] = 0x51; // "Q" in place of the signature's "P"
    expect(parseStoredLogo(`${BRAND_LOGO_PREFIX}${notPng.toString("base64")}`, 64, 32)).toBeNull();
    const noHeader = Buffer.from(real);
    noHeader.write("IDAT", 12, "latin1");
    expect(parseStoredLogo(`${BRAND_LOGO_PREFIX}${noHeader.toString("base64")}`, 64, 32)).toBeNull();
    expect(parseStoredLogo(`${BRAND_LOGO_PREFIX}${Buffer.from("GIF89a, not a PNG at all, and long enough").toString("base64")}`, 64, 32)).toBeNull();
    expect(parseStoredLogo(`${BRAND_LOGO_PREFIX}${real.toString("base64")}`, 64, 32)).toEqual({
      src: `${BRAND_LOGO_PREFIX}${real.toString("base64")}`,
      width: 64,
      height: 32,
    });
  });

  it("keeps a PNG of exactly 1024 pixels a side and refuses a real one of 1025", () => {
    expect(BRAND_LOGO_MAX_PX).toBe(1024);
    expect(parseStoredLogo(pngDataUrl(1024, 10), 1024, 10)).not.toBeNull();
    expect(parseStoredLogo(pngDataUrl(1025, 10), 1025, 10)).toBeNull();
    expect(parseStoredLogo(pngDataUrl(10, 1025), 10, 1025)).toBeNull();
  });

  it("refuses a width or height that is 0, negative, fractional or not a number", () => {
    const src = pngDataUrl(10, 10);
    expect(parseStoredLogo(src, 10, 10)).not.toBeNull();
    for (const bad of [0, -10, 10.5, Number.NaN, Number.POSITIVE_INFINITY, "10", null, undefined]) {
      expect(parseStoredLogo(src, bad, 10), String(bad)).toBeNull();
      expect(parseStoredLogo(src, 10, bad), String(bad)).toBeNull();
    }
  });
});

describe("brandFromRow — the account's columns read through the allow-list (R1)", () => {
  it("reads no row, and a row of nine nulls, as the empty brand", () => {
    const empty: StoredBrand = { logo: null, layout: null, lines: { ...EMPTY_BRAND_LINES } };
    expect(EMPTY_STORED_BRAND).toEqual(empty);
    expect(brandFromRow(undefined)).toEqual(EMPTY_STORED_BRAND);
    expect(brandFromRow(ROW_OF_NULLS)).toEqual(EMPTY_STORED_BRAND);
  });

  it("hands back a stored brand whole", () => {
    const logo = brandFixtureLogo("square");
    const row: BrandRow = {
      brandLogo: logo.src,
      brandLogoWidth: logo.width,
      brandLogoHeight: logo.height,
      brandLayout: "left",
      brandName: "Salt Line Surfboards",
      brandPhone: "(805) 555-0123",
      brandAddress1: "120 Harbor Way, Unit 4",
      brandAddress2: "Santa Cruz, CA 95060",
      brandContact: "www.saltlinesurfboards.com",
    };
    expect(brandFromRow(row)).toEqual({
      logo,
      layout: "left",
      lines: {
        name: "Salt Line Surfboards",
        phone: "(805) 555-0123",
        address1: "120 Harbor Way, Unit 4",
        address2: "Santa Cruz, CA 95060",
        contact: "www.saltlinesurfboards.com",
      },
    });
  });

  it("keeps top and left, and reads any other layout as not chosen", () => {
    expect(brandFromRow({ ...ROW_OF_NULLS, brandLayout: "top" }).layout).toBe("top");
    expect(brandFromRow({ ...ROW_OF_NULLS, brandLayout: "left" }).layout).toBe("left");
    for (const bad of ["wide", "TOP", " left", ""]) {
      expect(brandFromRow({ ...ROW_OF_NULLS, brandLayout: bad }).layout, bad).toBeNull();
    }
    expect(brandFromRow({ ...ROW_OF_NULLS, brandLayout: 1 as unknown as string }).layout).toBeNull();
  });

  it("trims every line and cuts it to its cap, and reads a line that is not text as empty", () => {
    const long = (n: number) => "W".repeat(n);
    const brand = brandFromRow({
      ...ROW_OF_NULLS,
      brandName: `  ${long(70)}  `,
      brandPhone: long(40),
      brandAddress1: "  120 Harbor Way  ",
      brandAddress2: long(61),
      brandContact: long(90),
    });
    expect(brand.lines).toEqual({
      name: long(BRAND_LINE_MAX.name),
      phone: long(BRAND_LINE_MAX.phone),
      address1: "120 Harbor Way",
      address2: long(BRAND_LINE_MAX.address2),
      contact: long(BRAND_LINE_MAX.contact),
    });
    expect([BRAND_LINE_MAX.name, BRAND_LINE_MAX.phone, BRAND_LINE_MAX.address1, BRAND_LINE_MAX.address2, BRAND_LINE_MAX.contact]).toEqual([
      60, 30, 60, 60, 80,
    ]);
    const odd = brandFromRow({ ...ROW_OF_NULLS, brandName: 42 as unknown as string, brandPhone: "   " });
    expect(odd.lines.name).toBe("");
    expect(odd.lines.phone).toBe("");
  });

  it("reads a logo whose columns disagree with its header as no logo, keeping the lines and layout", () => {
    const wide = brandFixtureLogo("wide");
    const brand = brandFromRow({
      ...ROW_OF_NULLS,
      brandLogo: wide.src,
      brandLogoWidth: 1023,
      brandLogoHeight: 256,
      brandLayout: "top",
      brandName: "Salt Line Surfboards",
    });
    expect(brand.logo).toBeNull();
    expect(brand.layout).toBe("top");
    expect(brand.lines.name).toBe("Salt Line Surfboards");
  });

  it("never hands out the shared empty brand to be changed", () => {
    const a = brandFromRow(undefined);
    a.lines.name = "changed";
    expect(EMPTY_STORED_BRAND.lines.name).toBe("");
    expect(brandFromRow(undefined).lines.name).toBe("");
  });
});

describe("readBrandOrUnreadable — a failed read is unreadable, never an empty brand (P-3, T-19-11)", () => {
  it("answers unreadable when the read throws, and logs why", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const error = new Error("down");
    await expect(readBrandOrUnreadable(async () => { throw error; })).resolves.toBe("unreadable");
    expect(logged).toHaveBeenCalledWith("Shaper: failed to read brand preference", error);
    logged.mockRestore();
  });

  it("hands back the brand the read found", async () => {
    const brand = brandFromRow({ ...ROW_OF_NULLS, brandName: "Salt Line Surfboards" });
    await expect(readBrandOrUnreadable(async () => brand)).resolves.toBe(brand);
  });

  it("so a premium account whose read throws is handed unreadable, and a free one is never read", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const failing = vi.fn(async (): Promise<StoredBrand> => { throw new Error("column missing"); });
    expect(await brandHandoffFor(true, () => readBrandOrUnreadable(failing))).toEqual({ kind: "unreadable" });
    expect(failing).toHaveBeenCalledTimes(1);
    const neverRead = vi.fn(async (): Promise<StoredBrand> => EMPTY_STORED_BRAND);
    expect(await brandHandoffFor(false, () => readBrandOrUnreadable(neverRead))).toEqual({ kind: "locked" });
    expect(neverRead).not.toHaveBeenCalled();
    logged.mockRestore();
  });
});
