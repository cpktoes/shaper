import { describe, expect, it, vi } from "vitest";
import { brandFixtureLogo } from "./brand/__fixtures__/brand-fixture-logos";
import { pngBytes } from "./brand/__fixtures__/png-bytes";
import {
  activeBrandOf,
  applyBrandEdit,
  bayLogoOf,
  brandUpdateSet,
  parseBrandLogoUpload,
  parseBrandPatch,
  parseBrandWallLogoUpload,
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
  keptBrandLine,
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
    expect(activeBrandOf({ kind: "premium", brand: { logo: null, wallLogo: null, layout: "top", lines: LINES } })).toBeNull();
  });

  it("is the brand with its chosen layout, or the pre-selected one when not chosen", () => {
    expect(activeBrandOf({ kind: "premium", brand: { logo: LOGO, wallLogo: null, layout: "left", lines: LINES } })).toEqual({
      logo: LOGO,
      layout: "left",
      lines: LINES,
    });
    expect(activeBrandOf({ kind: "premium", brand: { logo: LOGO, wallLogo: null, layout: null, lines: LINES } })).toEqual({
      logo: LOGO,
      layout: "top",
      lines: LINES,
    });
    const square = { ...LOGO, width: 100, height: 100 };
    expect(activeBrandOf({ kind: "premium", brand: { logo: square, wallLogo: null, layout: null, lines: LINES } })?.layout).toBe("left");
  });
});

describe("bayLogoOf — the walls hang the wall logo, else the paper logo, else the founder's (D-26, D-23)", () => {
  const WALL = { src: "data:image/png;base64,BBBB", width: 1024, height: 512 };
  const brand = (logo: typeof LOGO | null, wallLogo: typeof WALL | null): StoredBrand => ({
    logo,
    wallLogo,
    layout: null,
    lines: LINES,
  });

  it("is nothing for a locked or unreadable handoff, whatever was stored (R5)", () => {
    expect(bayLogoOf({ kind: "locked" })).toBeNull();
    expect(bayLogoOf({ kind: "unreadable" })).toBeNull();
  });

  it("is nothing for a premium shaper with neither logo, so the founder's logos stay (D-23)", () => {
    expect(bayLogoOf({ kind: "premium", brand: brand(null, null) })).toBeNull();
  });

  it("is the paper logo when only a paper logo is stored — the very one the order form prints", () => {
    const handoff = { kind: "premium", brand: brand(LOGO, null) } as const;
    const bay = bayLogoOf(handoff);
    expect(bay).toEqual({ logo: LOGO, kind: "paper" });
    expect(bay?.logo).toBe(activeBrandOf(handoff)?.logo);
  });

  it("is the wall logo when only a wall logo is stored, while the order form prints nothing of a brand", () => {
    const handoff = { kind: "premium", brand: brand(null, WALL) } as const;
    expect(bayLogoOf(handoff)).toEqual({ logo: WALL, kind: "wall" });
    expect(bayLogoOf(handoff)?.logo).toBe(WALL);
    expect(activeBrandOf(handoff)).toBeNull();
  });

  it("is the wall logo when both are stored, while the order form still prints the paper logo", () => {
    const handoff = { kind: "premium", brand: brand(LOGO, WALL) } as const;
    expect(bayLogoOf(handoff)).toEqual({ logo: WALL, kind: "wall" });
    expect(activeBrandOf(handoff)?.logo).toBe(LOGO);
  });

  it("carries no wall logo in the empty brand, and a paper-logo edit leaves the wall logo alone", () => {
    expect(EMPTY_STORED_BRAND.wallLogo).toBeNull();
    expect(brandFromRow(undefined).wallLogo).toBeNull();
    const both = brand(LOGO, WALL);
    expect(applyBrandEdit(both, { kind: "logo", logo: null }).wallLogo).toBe(WALL);
  });
});

describe("brandHandoffFor — the server's handoff (D-05)", () => {
  it("hands a free account only `locked`, and never reads its brand", async () => {
    const read = vi.fn(async (): Promise<StoredBrand> => ({ logo: LOGO, wallLogo: null, layout: null, lines: LINES }));
    const handoff = await brandHandoffFor(false, read);
    expect(Object.keys(handoff)).toEqual(["kind"]);
    expect(handoff).toEqual({ kind: "locked" });
    expect(read).not.toHaveBeenCalled();
  });

  it("hands a premium account whose brand could not be read `unreadable`", async () => {
    await expect(brandHandoffFor(true, async () => "unreadable")).resolves.toEqual({ kind: "unreadable" });
  });

  it("hands a premium account its stored brand", async () => {
    const brand: StoredBrand = { logo: LOGO, wallLogo: null, layout: null, lines: LINES };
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
  brandWallLogo: null,
  brandWallLogoWidth: null,
  brandWallLogoHeight: null,
};

describe("the brand's twelve columns", () => {
  it("are the twelve schema keys, the three wall-logo keys last, and every line has its own column", () => {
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
      "brandWallLogo",
      "brandWallLogoWidth",
      "brandWallLogoHeight",
    ]);
    expect(BRAND_PREFERENCE_KEYS).toHaveLength(12);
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
    const empty: StoredBrand = { logo: null, wallLogo: null, layout: null, lines: { ...EMPTY_BRAND_LINES } };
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
      brandWallLogo: null,
      brandWallLogoWidth: null,
      brandWallLogoHeight: null,
    };
    expect(brandFromRow(row)).toEqual({
      logo,
      wallLogo: null,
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

describe("parseBrandPatch — a line or layout save is whole or nothing, one field at a time (T-19-24, WR-02)", () => {
  it("names only the columns the patch carries, each line trimmed", () => {
    expect(parseBrandPatch({ phone: "  (805) 555-0123 " })).toEqual({ brandPhone: "(805) 555-0123" });
    expect(Object.keys(parseBrandPatch({ phone: "  (805) 555-0123 " }) ?? {})).toEqual(["brandPhone"]);
    expect(parseBrandPatch({ layout: "left" })).toEqual({ brandLayout: "left" });
    expect(parseBrandPatch({ layout: "top", name: "Salt Line Surfboards", contact: "www.saltline.com" })).toEqual({
      brandLayout: "top",
      brandName: "Salt Line Surfboards",
      brandContact: "www.saltline.com",
    });
  });

  it("keeps every one of the five lines in its own column", () => {
    for (const key of BRAND_LINE_KEYS) {
      expect(parseBrandPatch({ [key]: "x" })).toEqual({ [BRAND_LINE_COLUMN[key]]: "x" });
    }
  });

  it("writes a line cleared to nothing (or only spaces) as an empty column", () => {
    expect(parseBrandPatch({ name: "   " })).toEqual({ brandName: null });
    expect(parseBrandPatch({ address2: "" })).toEqual({ brandAddress2: null });
  });

  it("keeps a line of exactly its cap, after trimming", () => {
    expect(parseBrandPatch({ name: ` ${"n".repeat(60)} ` })).toEqual({ brandName: "n".repeat(60) });
    expect(parseBrandPatch({ phone: "p".repeat(30) })).toEqual({ brandPhone: "p".repeat(30) });
    expect(parseBrandPatch({ contact: "c".repeat(80) })).toEqual({ brandContact: "c".repeat(80) });
  });

  it("refuses the whole write for a line over its cap after trimming", () => {
    expect(BRAND_LINE_MAX).toEqual({ name: 60, phone: 30, address1: 60, address2: 60, contact: 80 });
    expect(parseBrandPatch({ name: "n".repeat(61) })).toBeNull();
    expect(parseBrandPatch({ phone: "p".repeat(31) })).toBeNull();
    expect(parseBrandPatch({ contact: "c".repeat(81) })).toBeNull();
    expect(parseBrandPatch({ phone: "(805) 555-0123", name: "n".repeat(61) })).toBeNull();
  });

  it("refuses anything that is not a plain object, and an empty one", () => {
    for (const bad of [null, undefined, "name", 42, true, [], [{ name: "x" }], {}]) {
      expect(parseBrandPatch(bad), JSON.stringify(bad)).toBeNull();
    }
  });

  it("refuses the whole write for a key it does not know — the logo, an owner, a column name", () => {
    expect(parseBrandPatch({ logo: "data:image/png;base64,AAAA" })).toBeNull();
    expect(parseBrandPatch({ clerkUserId: "user_123" })).toBeNull();
    expect(parseBrandPatch({ brandName: "Salt Line" })).toBeNull();
    expect(parseBrandPatch({ name: "Salt Line", brandLogo: "x" })).toBeNull();
  });

  it("refuses a layout that is not top or left, and a line that is not text", () => {
    for (const bad of ["wide", "TOP", "", null, 1, undefined]) {
      expect(parseBrandPatch({ layout: bad }), String(bad)).toBeNull();
    }
    for (const bad of [null, 42, undefined, ["x"], { text: "x" }, true]) {
      expect(parseBrandPatch({ name: bad }), String(bad)).toBeNull();
      expect(parseBrandPatch({ phone: "(805) 555-0123", address1: bad }), String(bad)).toBeNull();
    }
  });
});

describe("parseBrandLogoUpload — the logo, its width and its height are one write, and only a real PNG (D-06, T-19-23)", () => {
  it("clears all three columns for a removal", () => {
    expect(parseBrandLogoUpload(null)).toEqual({ brandLogo: null, brandLogoWidth: null, brandLogoHeight: null });
  });

  it("keeps a real PNG with the size its header says, in all three columns", () => {
    for (const key of ["wide", "square", "tall", "veryWide"] as const) {
      const logo = brandFixtureLogo(key);
      expect(parseBrandLogoUpload({ dataUrl: logo.src, width: logo.width, height: logo.height })).toEqual({
        brandLogo: logo.src,
        brandLogoWidth: logo.width,
        brandLogoHeight: logo.height,
      });
    }
  });

  it("refuses a claimed size that disagrees with the PNG", () => {
    const wide = brandFixtureLogo("wide");
    expect(parseBrandLogoUpload({ dataUrl: wide.src, width: 1023, height: 256 })).toBeNull();
    expect(parseBrandLogoUpload({ dataUrl: wide.src, width: 256, height: 1024 })).toBeNull();
  });

  it("refuses a JPEG, an SVG, or a PNG over 1024 pixels a side", () => {
    const body = brandFixtureLogo("wide").src.slice(BRAND_LOGO_PREFIX.length);
    expect(parseBrandLogoUpload({ dataUrl: `data:image/jpeg;base64,${body}`, width: 1024, height: 256 })).toBeNull();
    expect(
      parseBrandLogoUpload({ dataUrl: `data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>`, width: 1024, height: 256 }),
    ).toBeNull();
    expect(parseBrandLogoUpload({ dataUrl: pngDataUrl(1025, 10), width: 1025, height: 10 })).toBeNull();
  });

  it("refuses extra keys, a missing size, and anything that is not an object or null", () => {
    const wide = brandFixtureLogo("wide");
    expect(parseBrandLogoUpload({ dataUrl: wide.src, width: 1024, height: 256, clerkUserId: "user_123" })).toBeNull();
    expect(parseBrandLogoUpload({ dataUrl: wide.src, height: 256 })).toBeNull();
    expect(parseBrandLogoUpload({ dataUrl: wide.src, width: 1024 })).toBeNull();
    expect(parseBrandLogoUpload({ src: wide.src, width: 1024, height: 256 })).toBeNull();
    for (const bad of [undefined, wide.src, 42, [], [wide.src, 1024, 256], {}]) {
      expect(parseBrandLogoUpload(bad), typeof bad).toBeNull();
    }
  });
});

describe("brandUpdateSet — an update names only the columns it was given, plus updatedAt", () => {
  const now = new Date("2026-12-07T12:00:00Z");

  it("sets one line and the time, nothing else", () => {
    expect(brandUpdateSet({ brandPhone: "(805) 555-0123" }, now)).toEqual({ brandPhone: "(805) 555-0123", updatedAt: now });
  });

  it("sets the logo's three columns together", () => {
    expect(brandUpdateSet({ brandLogo: null, brandLogoWidth: null, brandLogoHeight: null }, now)).toEqual({
      brandLogo: null,
      brandLogoWidth: null,
      brandLogoHeight: null,
      updatedAt: now,
    });
  });

  it("keeps a column cleared to null, and drops a key that is not a brand column", () => {
    const set = brandUpdateSet({ brandName: null, brandLayout: "left", clerkUserId: "user_123" } as never, now);
    expect(set).toEqual({ brandName: null, brandLayout: "left", updatedAt: now });
    expect(Object.keys(set).sort()).toEqual(["brandLayout", "brandName", "updatedAt"]);
  });
});

describe("applyBrandEdit — a change applies to one field and leaves the rest alone (D-16)", () => {
  const logo = brandFixtureLogo("square");
  const stored: StoredBrand = {
    logo,
    wallLogo: null,
    layout: "top",
    lines: { ...EMPTY_BRAND_LINES, name: "Salt Line Surfboards", phone: "(805) 555-0123" },
  };

  it("sets one line and nothing else, the logo the very same object", () => {
    const next = applyBrandEdit(stored, { kind: "line", key: "phone", value: "(831) 555-0199" });
    expect(next.lines).toEqual({ ...stored.lines, phone: "(831) 555-0199" });
    expect(next.logo).toBe(stored.logo);
    expect(next.layout).toBe("top");
    expect(stored.lines.phone).toBe("(805) 555-0123");
  });

  it("keeps a line as typed, spaces and all, while it is being typed", () => {
    expect(applyBrandEdit(stored, { kind: "line", key: "name", value: "Salt Line " }).lines.name).toBe("Salt Line ");
    expect(applyBrandEdit(stored, { kind: "line", key: "name", value: "" }).lines.name).toBe("");
  });

  it("never holds a line longer than its cap", () => {
    expect(applyBrandEdit(stored, { kind: "line", key: "name", value: "n".repeat(70) }).lines.name).toBe("n".repeat(60));
  });

  it("sets the layout and nothing else", () => {
    const next = applyBrandEdit(stored, { kind: "layout", layout: "left" });
    expect(next).toEqual({ ...stored, layout: "left" });
    expect(next.logo).toBe(stored.logo);
    expect(next.lines).toBe(stored.lines);
  });

  it("sets or removes the logo and nothing else", () => {
    const wide = brandFixtureLogo("wide");
    const replaced = applyBrandEdit(stored, { kind: "logo", logo: wide });
    expect(replaced).toEqual({ ...stored, logo: wide });
    expect(replaced.lines).toBe(stored.lines);
    const removed = applyBrandEdit(stored, { kind: "logo", logo: null });
    expect(removed).toEqual({ ...stored, logo: null });
  });

  it("starts from the empty brand without changing it", () => {
    const next = applyBrandEdit(EMPTY_STORED_BRAND, { kind: "line", key: "contact", value: "orders@saltline.com" });
    expect(next.lines.contact).toBe("orders@saltline.com");
    expect(EMPTY_STORED_BRAND.lines.contact).toBe("");
  });
});

// ─── Plan 19-09: the wall logo kept on the account and read back (D-26, D-06, T-19-42) ──────────────────────────────────

describe("the wall logo read back from the account (D-26, T-19-42)", () => {
  const wall = brandFixtureLogo("wallWhite");

  it("reads a valid wall logo with its size", () => {
    const brand = brandFromRow({
      ...ROW_OF_NULLS,
      brandWallLogo: wall.src,
      brandWallLogoWidth: wall.width,
      brandWallLogoHeight: wall.height,
    });
    expect(brand.wallLogo).toEqual(wall);
    expect(brand.logo).toBeNull();
  });

  it("reads an SVG, a wrong size or a damaged PNG in the wall columns as no wall logo, keeping the rest", () => {
    const paper = brandFixtureLogo("wide");
    const base = {
      ...ROW_OF_NULLS,
      brandLogo: paper.src,
      brandLogoWidth: paper.width,
      brandLogoHeight: paper.height,
      brandLayout: "top",
      brandName: "Salt Line Surfboards",
    };
    const body = wall.src.slice(BRAND_LOGO_PREFIX.length);
    const damaged = Buffer.from(body, "base64");
    damaged[1] = 0x51;
    for (const [what, src, width, height] of [
      ["an SVG", `data:image/svg+xml;base64,${body}`, wall.width, wall.height],
      ["a wrong size", wall.src, wall.width - 1, wall.height],
      ["a damaged PNG", `${BRAND_LOGO_PREFIX}${damaged.toString("base64")}`, wall.width, wall.height],
    ] as const) {
      const brand = brandFromRow({ ...base, brandWallLogo: src, brandWallLogoWidth: width, brandWallLogoHeight: height });
      expect(brand.wallLogo, what).toBeNull();
      expect(brand.logo, what).toEqual(paper);
      expect(brand.layout, what).toBe("top");
      expect(brand.lines.name, what).toBe("Salt Line Surfboards");
    }
  });

  it("reads a row of twelve nulls as the empty brand", () => {
    expect(brandFromRow(ROW_OF_NULLS)).toEqual(EMPTY_STORED_BRAND);
  });
});

describe("parseBrandWallLogoUpload — the wall logo, its width and its height are one write, and only a real PNG (D-26, T-19-42)", () => {
  const wall = brandFixtureLogo("wallWhite");

  it("clears the three wall columns for a removal", () => {
    expect(parseBrandWallLogoUpload(null)).toEqual({
      brandWallLogo: null,
      brandWallLogoWidth: null,
      brandWallLogoHeight: null,
    });
  });

  it("keeps a real PNG with the size its header says, in the three wall columns", () => {
    expect(parseBrandWallLogoUpload({ dataUrl: wall.src, width: wall.width, height: wall.height })).toEqual({
      brandWallLogo: wall.src,
      brandWallLogoWidth: 1024,
      brandWallLogoHeight: 512,
    });
  });

  it("refuses everything the paper logo's upload refuses", () => {
    const body = wall.src.slice(BRAND_LOGO_PREFIX.length);
    const tooLong = wall.src.replace(/=+$/, "") + "A".repeat(BRAND_LOGO_MAX_CHARS);
    const refused: unknown[] = [
      { dataUrl: wall.src, width: 1024, height: 512, clerkUserId: "user_123" },
      { dataUrl: wall.src, height: 512 },
      { dataUrl: wall.src, width: 1024 },
      { src: wall.src, width: 1024, height: 512 },
      { dataUrl: `data:image/svg+xml;base64,${body}`, width: 1024, height: 512 },
      { dataUrl: `data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>`, width: 1024, height: 512 },
      { dataUrl: wall.src, width: 1023, height: 512 },
      { dataUrl: pngDataUrl(1025, 10), width: 1025, height: 10 },
      { dataUrl: tooLong, width: 1024, height: 512 },
      undefined,
      wall.src,
      42,
      [],
      {},
    ];
    for (const bad of refused) {
      expect(parseBrandLogoUpload(bad), JSON.stringify(bad)?.slice(0, 80)).toBeNull();
      expect(parseBrandWallLogoUpload(bad), JSON.stringify(bad)?.slice(0, 80)).toBeNull();
    }
  });

  it("a wall save sets only the three wall columns, and a paper save only the three paper columns", () => {
    const now = new Date("2026-12-08T12:00:00Z");
    const paper = brandFixtureLogo("wide");
    const wallSet = brandUpdateSet(parseBrandWallLogoUpload({ dataUrl: wall.src, width: 1024, height: 512 })!, now);
    expect(Object.keys(wallSet).sort()).toEqual(["brandWallLogo", "brandWallLogoHeight", "brandWallLogoWidth", "updatedAt"]);
    const paperSet = brandUpdateSet(parseBrandLogoUpload({ dataUrl: paper.src, width: 1024, height: 256 })!, now);
    expect(Object.keys(paperSet).sort()).toEqual(["brandLogo", "brandLogoHeight", "brandLogoWidth", "updatedAt"]);
    const removal = brandUpdateSet(parseBrandWallLogoUpload(null)!, now);
    expect(removal).toEqual({ brandWallLogo: null, brandWallLogoWidth: null, brandWallLogoHeight: null, updatedAt: now });
  });
});

describe("applyBrandEdit — the wall logo (D-26)", () => {
  const paper = brandFixtureLogo("wide");
  const wall = brandFixtureLogo("wallWhite");
  const stored: StoredBrand = { logo: paper, wallLogo: null, layout: "top", lines: LINES };

  it("sets the wall logo and nothing else", () => {
    const next = applyBrandEdit(stored, { kind: "wallLogo", logo: wall });
    expect(next).toEqual({ ...stored, wallLogo: wall });
    expect(next.logo).toBe(paper);
    expect(next.lines).toBe(stored.lines);
  });

  it("clears the wall logo and keeps the paper logo, the layout and the lines", () => {
    const next = applyBrandEdit({ ...stored, wallLogo: wall }, { kind: "wallLogo", logo: null });
    expect(next.wallLogo).toBeNull();
    expect(next.logo).toBe(paper);
    expect(next.layout).toBe("top");
    expect(next.lines).toBe(stored.lines);
  });
});

describe("keptBrandLine — the provider keeps a line exactly as the server will store it (code review IN-08)", () => {
  it("trims both ends", () => {
    expect(keptBrandLine("name", "  Salt Line Surfboards  ")).toBe("Salt Line Surfboards");
  });

  it("cuts to the cap and trims what the cut leaves at the end", () => {
    expect(keptBrandLine("name", "A".repeat(59) + " B")).toBe("A".repeat(59));
  });

  it("agrees with parseBrandPatch for every line", () => {
    for (const key of BRAND_LINE_KEYS) {
      for (const typed of ["  x  ", "   ", "", "y".repeat(BRAND_LINE_MAX[key]) + "  z"]) {
        const kept = keptBrandLine(key, typed);
        const columns = parseBrandPatch({ [key]: kept });
        expect(columns, `${key} ${JSON.stringify(typed)}`).not.toBeNull();
        expect(columns![BRAND_LINE_COLUMN[key]], `${key} ${JSON.stringify(typed)}`).toBe(kept === "" ? null : kept);
      }
    }
  });
});
