import { describe, expect, it } from "vitest";
import { BRAND_LOGO_MAX_CHARS, BRAND_LOGO_MAX_PX } from "@/lib/brand-preference";
import { BOARD_FILE_MAX_BYTES } from "@/lib/models/board-file";
import {
  LOGO_ACCEPT,
  LOGO_LONG_SIDES,
  LOGO_MAX_CHARS,
  LOGO_MAX_FILE_BYTES,
  LOGO_SOFT_BELOW_PX,
  logoDrawSize,
  logoFileProblem,
  logoIsSmall,
  logoRungSizes,
  pickStoredRung,
  svgIntrinsicSize,
} from "./logo-size";

/**
 * The rules for a logo's size (Phase 19, D-06, D-07, D-19; research Pattern 2, Pitfalls 2 and 3). Every expected size is
 * built from the module's own constants (ruling 5): the ladder's rungs, the cap and the soft-note line are read, never typed.
 */

const [TOP, MIDDLE, LAST] = LOGO_LONG_SIDES;

describe("the constants follow the stored logo's own rules", () => {
  it("the ladder starts at the stored logo's largest side and has exactly three rungs, largest first (D-19)", () => {
    expect(TOP).toBe(BRAND_LOGO_MAX_PX);
    expect(LOGO_LONG_SIDES).toHaveLength(3);
    expect(TOP).toBeGreaterThan(MIDDLE);
    expect(MIDDLE).toBeGreaterThan(LAST);
  });

  it("the cap is the stored logo's cap, and the file cap is the board file's", () => {
    expect(LOGO_MAX_CHARS).toBe(BRAND_LOGO_MAX_CHARS);
    expect(LOGO_MAX_FILE_BYTES).toBe(BOARD_FILE_MAX_BYTES);
  });

  it("the soft note starts below the ladder's last rung", () => {
    expect(LOGO_SOFT_BELOW_PX).toBe(LAST);
  });

  it("the picker lists JPEG first, then PNG and SVG (an iPhone's HEIC photo arrives as a JPEG)", () => {
    expect(LOGO_ACCEPT.split(",")).toEqual(["image/jpeg", "image/png", "image/svg+xml"]);
  });
});

describe("logoFileProblem: what a picked file is refused for before any reading", () => {
  const file = (type: string, name: string, size = 1000) => ({ type, name, size });

  it("takes a PNG, a JPEG and an SVG under the cap", () => {
    expect(logoFileProblem(file("image/png", "a.png"))).toBeNull();
    expect(logoFileProblem(file("image/jpeg", "a.jpg"))).toBeNull();
    expect(logoFileProblem(file("image/svg+xml", "a.svg"))).toBeNull();
  });

  it("refuses any other type, a HEIC photo included", () => {
    expect(logoFileProblem(file("text/plain", "a.txt"))).toBe("not-a-picture");
    expect(logoFileProblem(file("image/heic", "a.heic"))).toBe("not-a-picture");
    expect(logoFileProblem(file("image/gif", "a.png"))).toBe("not-a-picture");
  });

  it("with no type, goes by the name's ending, in any case", () => {
    expect(logoFileProblem(file("", "logo.PNG"))).toBeNull();
    expect(logoFileProblem(file("", "logo.jpeg"))).toBeNull();
    expect(logoFileProblem(file("", "logo.Jpg"))).toBeNull();
    expect(logoFileProblem(file("", "logo.svg"))).toBeNull();
    expect(logoFileProblem(file("", "logo.txt"))).toBe("not-a-picture");
    expect(logoFileProblem(file("", "logo"))).toBe("not-a-picture");
  });

  it("refuses a picture one byte over the cap, and takes one exactly at it", () => {
    expect(logoFileProblem(file("image/png", "a.png", LOGO_MAX_FILE_BYTES + 1))).toBe("too-big");
    expect(logoFileProblem(file("image/png", "a.png", LOGO_MAX_FILE_BYTES))).toBeNull();
  });

  it("names the wrong type first when a file is both the wrong type and too big", () => {
    expect(logoFileProblem(file("text/plain", "a.txt", LOGO_MAX_FILE_BYTES + 1))).toBe("not-a-picture");
  });
});

describe("logoDrawSize: the canvas size for one rung", () => {
  it("keeps a wide raster's proportions within one pixel's rounding, long side at the rung", () => {
    const size = logoDrawSize(1800, 420, TOP, false);
    expect(Math.max(size.width, size.height)).toBe(TOP);
    expect(Math.abs(size.height - (TOP * 420) / 1800)).toBeLessThanOrEqual(0.5);
  });

  it("never enlarges a raster", () => {
    expect(logoDrawSize(900, 900, TOP, false)).toEqual({ width: 900, height: 900 });
  });

  it("draws a vector at the rung, larger than its own size", () => {
    expect(logoDrawSize(120, 60, TOP, true)).toEqual({ width: TOP, height: TOP / 2 });
  });

  it("never gives a side below one pixel", () => {
    const size = logoDrawSize(10_000, 1, LAST, false);
    expect(size.width).toBe(LAST);
    expect(size.height).toBe(1);
    expect(logoDrawSize(1, 10_000, LAST, true).width).toBe(1);
  });
});

describe("logoRungSizes: the sizes the ladder tries, in order", () => {
  it("tries every rung below a raster's own size, and its own size first", () => {
    expect(logoRungSizes(900, 900, false)).toEqual([
      { width: 900, height: 900 },
      { width: MIDDLE, height: MIDDLE },
      { width: LAST, height: LAST },
    ]);
  });

  it("drops a rung the same size as the one before it", () => {
    // A 600-pixel logo is 600 at the top rung and still 600 at the middle (never enlarged), so it is tried once.
    expect(logoRungSizes(600, 600, false)).toEqual([
      { width: 600, height: 600 },
      { width: LAST, height: LAST },
    ]);
  });

  it("tries a small raster once, at its own size", () => {
    expect(logoRungSizes(200, 100, false)).toEqual([{ width: 200, height: 100 }]);
  });

  it("draws a vector at every rung", () => {
    expect(logoRungSizes(400, 100, true)).toEqual(LOGO_LONG_SIDES.map((side) => ({ width: side, height: side / 4 })));
  });
});

describe("pickStoredRung: which measured rung is kept", () => {
  it("keeps the first rung within the cap, even when a later rung would be larger (the 900-pixel square)", () => {
    expect(pickStoredRung([{ chars: 91_030 }, { chars: 127_262 }, { chars: 101_074 }])).toBe(0);
  });

  it("keeps a later rung when the earlier ones are over", () => {
    expect(pickStoredRung([{ chars: LOGO_MAX_CHARS + 1 }, { chars: LOGO_MAX_CHARS - 1 }])).toBe(1);
  });

  it("refuses when every rung is over the cap (a phone photo at 512)", () => {
    expect(pickStoredRung([{ chars: 2_259_566 }, { chars: 1_269_530 }, { chars: 568_038 }])).toBeNull();
    expect(pickStoredRung([])).toBeNull();
  });

  it("keeps a rung exactly at the cap", () => {
    expect(pickStoredRung([{ chars: LOGO_MAX_CHARS + 1 }, { chars: LOGO_MAX_CHARS }])).toBe(1);
  });
});

describe("svgIntrinsicSize: how big an SVG says it is", () => {
  const svg = (attributes: string) => `<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg" ${attributes}><rect/></svg>`;

  it("reads the viewBox, with spaces or commas", () => {
    expect(svgIntrinsicSize(svg('viewBox="0 0 400 100"'))).toEqual({ width: 400, height: 100 });
    expect(svgIntrinsicSize(svg('viewBox="0,0,400,100"'))).toEqual({ width: 400, height: 100 });
    expect(svgIntrinsicSize(svg("viewBox='-10 -10 40.5 20'"))).toEqual({ width: 40.5, height: 20 });
  });

  it("reads a width and height, unitless or in px", () => {
    expect(svgIntrinsicSize(svg('width="120" height="60"'))).toEqual({ width: 120, height: 60 });
    expect(svgIntrinsicSize(svg('width="120px" height="60px"'))).toEqual({ width: 120, height: 60 });
  });

  it("prefers the viewBox when both are there", () => {
    expect(svgIntrinsicSize(svg('width="120" height="60" viewBox="0 0 400 100"'))).toEqual({ width: 400, height: 100 });
  });

  it("gives nothing for a percentage, a missing size, or a zero or negative one", () => {
    expect(svgIntrinsicSize(svg('width="100%" height="50"'))).toBeNull();
    expect(svgIntrinsicSize(svg(""))).toBeNull();
    expect(svgIntrinsicSize(svg('width="120"'))).toBeNull();
    expect(svgIntrinsicSize(svg('viewBox="0 0 0 100"'))).toBeNull();
    expect(svgIntrinsicSize(svg('viewBox="0 0 400 -100"'))).toBeNull();
    expect(svgIntrinsicSize(svg('width="0" height="60"'))).toBeNull();
  });

  it("reads the root svg tag only, never a nested one", () => {
    expect(svgIntrinsicSize(`<svg xmlns="http://www.w3.org/2000/svg"><svg viewBox="0 0 400 100"/></svg>`)).toBeNull();
  });

  it("gives nothing for text that is not an SVG", () => {
    expect(svgIntrinsicSize("hello")).toBeNull();
  });
});

describe("logoIsSmall: when the soft-print note shows", () => {
  it("a long side below the soft line is small; at it, not", () => {
    expect(logoIsSmall(LOGO_SOFT_BELOW_PX - 1, 200)).toBe(true);
    expect(logoIsSmall(200, LOGO_SOFT_BELOW_PX - 1)).toBe(true);
    expect(logoIsSmall(LOGO_SOFT_BELOW_PX, LOGO_SOFT_BELOW_PX)).toBe(false);
  });
});
