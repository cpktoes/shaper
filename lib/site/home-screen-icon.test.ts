import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import manifest from "../../app/manifest";
import { SITE_NAME } from "./metadata";

/**
 * The installed app's icons (quick 261010-km7, D-03, D-10, D-15; redrawn as sketch 026's A in quick
 * 261214-f8t): the manifest's four icons, two for a computer and two for Android to cut, and the five
 * icon files' sizes and pixels. The browser tab has its own icon, the ring and "sa" on a white tile
 * (sketch 027's E1, quick 261214-i5g), and its drawing is pinned here too. Pure file and object
 * reading, no browser.
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

/** A PNG's width and height, read from the header's bytes 16 to 23. */
function pngSize(path: string): { width: number; height: number } {
  const bytes = readFileSync(path);
  expect(bytes.subarray(1, 4).toString("latin1")).toBe("PNG");
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

/** One PNG decoded to its pixels: its size, its colour type and a reader for one pixel. */
interface DecodedPng {
  width: number;
  height: number;
  colourType: number;
  /** Red, green, blue and alpha at (x, y); alpha is 255 on a picture with no see-through (colour type 2). */
  pixel(x: number, y: number): [number, number, number, number];
}

/**
 * A small PNG reader for this test alone (node:zlib, no new dependency): the header, every IDAT joined and
 * inflated, then the five row filters undone. It reads only the two kinds the icons are saved as — 8-bit RGB
 * (colour type 2) and 8-bit RGBA (colour type 6), not interlaced — and throws on anything else, so a picture
 * saved some other way fails loudly instead of being misread. `path` only labels the errors: the bytes may come
 * from a file or from a frame inside favicon.ico.
 */
function decodePng(bytes: Buffer, path: string): DecodedPng {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (!bytes.subarray(0, 8).equals(signature)) throw new Error(`${path} is not a PNG`);

  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colourType = -1;
  let interlace = 0;
  const idat: Buffer[] = [];
  let offset = 8;
  while (offset < bytes.length) {
    const length = bytes.readUInt32BE(offset);
    const type = bytes.subarray(offset + 4, offset + 8).toString("latin1");
    const data = bytes.subarray(offset + 8, offset + 8 + length);
    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colourType = data[9];
      interlace = data[12];
    } else if (type === "IDAT") {
      idat.push(data);
    } else if (type === "IEND") {
      break;
    }
    offset += 12 + length;
  }
  if (bitDepth !== 8) throw new Error(`${path}: bit depth ${bitDepth}, expected 8`);
  if (interlace !== 0) throw new Error(`${path}: interlaced, expected not`);
  if (colourType !== 2 && colourType !== 6) throw new Error(`${path}: colour type ${colourType}, expected 2 (RGB) or 6 (RGBA)`);

  const channels = colourType === 6 ? 4 : 3;
  const stride = width * channels;
  const raw = inflateSync(Buffer.concat(idat));
  if (raw.length !== (stride + 1) * height) throw new Error(`${path}: ${raw.length} bytes of pixels, expected ${(stride + 1) * height}`);
  const out = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let i = 0; i < stride; i++) {
      const value = raw[y * (stride + 1) + 1 + i];
      const left = i >= channels ? out[y * stride + i - channels] : 0;
      const up = y > 0 ? out[(y - 1) * stride + i] : 0;
      const upLeft = i >= channels && y > 0 ? out[(y - 1) * stride + i - channels] : 0;
      let predictor: number;
      switch (filter) {
        case 0:
          predictor = 0;
          break;
        case 1:
          predictor = left;
          break;
        case 2:
          predictor = up;
          break;
        case 3:
          predictor = (left + up) >> 1;
          break;
        case 4: {
          const p = left + up - upLeft;
          const pa = Math.abs(p - left);
          const pb = Math.abs(p - up);
          const pc = Math.abs(p - upLeft);
          predictor = pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft;
          break;
        }
        default:
          throw new Error(`${path}: row ${y} has filter ${filter}, expected 0 to 4`);
      }
      out[y * stride + i] = (value + predictor) & 0xff;
    }
  }

  return {
    width,
    height,
    colourType,
    pixel(x, y) {
      const at = y * stride + x * channels;
      return [out[at], out[at + 1], out[at + 2], channels === 4 ? out[at + 3] : 255];
    },
  };
}

/** One PNG file decoded to its pixels. */
function readPng(path: string): DecodedPng {
  return decodePng(readFileSync(path), path);
}

/** The app's Daylight ink, #1f2a3b, that the ring and the words are drawn in. */
const INK = [0x1f, 0x2a, 0x3b] as const;

/** Opaque and white to within 5 levels on every channel. */
function expectWhite(png: DecodedPng, x: number, y: number, where: string) {
  const [r, g, b, a] = png.pixel(x, y);
  expect(a, `${where} (${x}, ${y}) alpha`).toBe(255);
  expect(Math.min(r, g, b), `${where} (${x}, ${y}) white`).toBeGreaterThanOrEqual(250);
}

/**
 * Down the middle column from `startY` toward the centre, the ring's first solid pixel (opaque, red under 128)
 * lies within 1.5 px of `top` of the height, and solid ink (within 6 levels a channel) sits on it or just below.
 */
function expectRingTop(png: DecodedPng, top: number, startY: number) {
  const x = Math.floor(png.width / 2);
  let found = -1;
  for (let y = startY; y < png.height / 2; y++) {
    const [r, , , a] = png.pixel(x, y);
    if (a === 255 && r < 128) {
      found = y;
      break;
    }
  }
  expect(found, "the ring's first solid pixel down the middle").toBeGreaterThan(0);
  expect(Math.abs(found - top * png.height), `ring at ${found}, expected about ${(top * png.height).toFixed(2)}`).toBeLessThanOrEqual(1.5);
  const inkOnIt = [0, 1, 2].some((d) => {
    const [r, g, b, a] = png.pixel(x, found + d);
    return a === 255 && [r, g, b].every((v, i) => Math.abs(v - INK[i]) <= 6);
  });
  expect(inkOnIt, "solid ink #1f2a3b on the ring").toBe(true);
}

/**
 * The computer's icon is sketch 026's A, the founder's pick of 2026-12-14: on a 1024 canvas a white rounded
 * square 824 wide and centred, the ring's outer edge at 78% of that square. So the ring's outer top sits at
 * (512 − 0.78 × 824 / 2) / 1024 of the picture's height.
 */
const MAC_RING_TOP = (512 - (0.78 * 824) / 2) / 1024;

/**
 * The phones' pictures are full bleed (sketch 026's A). The iPhone's has the ring's outer edge at 78% of the
 * whole picture (iOS rounds the corners, which never reach the ring). The maskable pair has it at 78% of the
 * middle 80%, 62.4% of the whole: Chrome on a Mac masks that picture into its rounded square itself (the install
 * test of 2026-12-14), and Android keeps the same middle 80%, so the ring lands at 78% of the shape shown.
 */
const APPLE_RING_TOP = (512 - (0.78 * 1024) / 2) / 1024;
const MASKABLE_RING_TOP = (512 - (0.78 * 0.8 * 1024) / 2) / 1024;

/**
 * Android keeps only the circle 80% as wide as a maskable picture when it cuts its own shape, so everything
 * drawn must lie within 0.40 of the width from the centre.
 */
const SAFE_CIRCLE_RADIUS = 0.4;

describe("app/manifest.ts", () => {
  const result = manifest();

  it("names the app Shaper Assistant, short and long", () => {
    expect(result.name).toBe(SITE_NAME);
    expect(result.short_name).toBe(SITE_NAME);
  });

  it("opens at the home page as an installed app, without the browser's bars", () => {
    // The founder's ruling, 2026-12-12 ("yes, go standalone", quick 261212-w3q): every printout is a PDF
    // built in the browser since quick 261202-v6c, so the installed app prints like any other page.
    expect(result.start_url).toBe("/");
    expect(result.display).toBe("standalone");
  });

  it("asks for no theme colour (that would recolour the browser's bar)", () => {
    expect(result).not.toHaveProperty("theme_color");
  });

  it("lists exactly four icons: two for a computer (any), then two for Android to cut (maskable)", () => {
    expect(result.icons).toEqual([
      { src: "/home-screen-icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/home-screen-icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/home-screen-icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/home-screen-icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ]);
  });
});

describe("the icon files", () => {
  it("are square PNGs of 192, 512, 192, 512 and 180", () => {
    expect(pngSize(join(REPO_ROOT, "public", "home-screen-icon-192.png"))).toEqual({ width: 192, height: 192 });
    expect(pngSize(join(REPO_ROOT, "public", "home-screen-icon-512.png"))).toEqual({ width: 512, height: 512 });
    expect(pngSize(join(REPO_ROOT, "public", "home-screen-icon-maskable-192.png"))).toEqual({ width: 192, height: 192 });
    expect(pngSize(join(REPO_ROOT, "public", "home-screen-icon-maskable-512.png"))).toEqual({ width: 512, height: 512 });
    expect(pngSize(join(REPO_ROOT, "app", "apple-icon.png"))).toEqual({ width: 180, height: 180 });
  });
});

describe("the computer's icon (the pair the manifest marks any): a white rounded square with room around it", () => {
  for (const size of [192, 512]) {
    describe(`home-screen-icon-${size}.png`, () => {
      const png = readPng(join(REPO_ROOT, "public", `home-screen-icon-${size}.png`));
      const w = png.width;
      const h = png.height;

      it("is an RGBA picture (colour type 6) of its own size, square", () => {
        expect(png.colourType).toBe(6);
        expect({ width: w, height: h }).toEqual({ width: size, height: size });
      });

      it("is see-through at the four corners, at the rounded corner's cut and in the left margin", () => {
        for (const [x, y] of [
          [0, 0],
          [w - 1, 0],
          [0, h - 1],
          [w - 1, h - 1],
          [Math.round(0.107 * w), Math.round(0.107 * h)],
          [Math.round(0.03 * w), Math.floor(h / 2)],
        ]) {
          expect(png.pixel(x, y)[3], `alpha at (${x}, ${y})`).toBe(0);
        }
      });

      it("is opaque white just inside the tile's top edge", () => {
        expectWhite(png, Math.floor(w / 2), Math.round(0.14 * h), "the tile's top");
      });

      it("draws the ring in ink with its outer edge at 78% of the square", () => {
        expectRingTop(png, MAC_RING_TOP, Math.round(0.14 * h));
      });
    });
  }
});

describe("the phones' pictures: full-bleed white squares the phone rounds or cuts itself", () => {
  const files = [
    { name: "app/apple-icon.png", path: join(REPO_ROOT, "app", "apple-icon.png"), size: 180, top: APPLE_RING_TOP, maskable: false },
    {
      name: "public/home-screen-icon-maskable-192.png",
      path: join(REPO_ROOT, "public", "home-screen-icon-maskable-192.png"),
      size: 192,
      top: MASKABLE_RING_TOP,
      maskable: true,
    },
    {
      name: "public/home-screen-icon-maskable-512.png",
      path: join(REPO_ROOT, "public", "home-screen-icon-maskable-512.png"),
      size: 512,
      top: MASKABLE_RING_TOP,
      maskable: true,
    },
  ];
  for (const file of files) {
    describe(file.name, () => {
      const png = readPng(file.path);
      const w = png.width;
      const h = png.height;

      it("is an RGB picture (colour type 2, so nothing can be see-through) of its own size, square", () => {
        expect(png.colourType).toBe(2);
        expect({ width: w, height: h }).toEqual({ width: file.size, height: file.size });
      });

      it("is white at the four corners and in the top margin", () => {
        for (const [x, y] of [
          [0, 0],
          [w - 1, 0],
          [0, h - 1],
          [w - 1, h - 1],
          [Math.floor(w / 2), Math.round(0.06 * h)],
        ]) {
          expectWhite(png, x, y, "the margin");
        }
      });

      it(`draws the ring in ink with its outer edge at ${file.maskable ? "62.4" : "78"}% of the picture`, () => {
        expectRingTop(png, file.top, Math.round(0.06 * h));
      });

      if (file.maskable) {
        it("draws everything inside Android's 80% safe circle", () => {
          let farthest = 0;
          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              const [r, g, b] = png.pixel(x, y);
              if (Math.min(r, g, b) < 250) farthest = Math.max(farthest, Math.hypot(x + 0.5 - w / 2, y + 0.5 - h / 2));
            }
          }
          expect(farthest / w).toBeLessThanOrEqual(SAFE_CIRCLE_RADIUS);
        });
      }
    });
  }
});

describe("app/ and the browser tab", () => {
  it("holds no icon picture besides favicon.ico and icon.svg, so the tab keeps its own icon", () => {
    const icons = readdirSync(join(REPO_ROOT, "app")).filter((name) => /^icon[^/]*\.(png|jpe?g|ico|svg)$/i.test(name) || /^favicon/i.test(name));
    expect(icons.sort()).toEqual(["favicon.ico", "icon.svg"]);
  });
});

/**
 * The browser tab's icon, `app/icon.svg`: sketch 027's E1, the founder's pick of 2026-12-14 with the ring at
 * 2 units. On a 32 grid, a white rounded square filling the grid, the ring 2 wide one unit in from its sides,
 * and "sa" inside in Daylight ink, drawn as outlines of Inter ("s" 700, "a" 300) at the size and place the
 * sketch measured, with a quarter-unit hairline of the same ink so the outlines keep the live letters' weight.
 */
const TAB_TILE = '<rect width="32" height="32" rx="7.04" fill="#ffffff"/>';
const TAB_RING = '<circle cx="16" cy="16" r="14" fill="none" stroke="#1f2a3b" stroke-width="2"/>';
const TAB_LETTERS = '<g fill="#1f2a3b" stroke="#1f2a3b" stroke-width="0.25" stroke-linejoin="round">';
/** The letters' ink box as the sketch measured it (Chromium's ink of the pair, scaled to the 32 grid). */
const TAB_INK_BOX = { left: 5.512, top: 9.878, right: 26.488, bottom: 22.122 };
/** How far a path point may stray outside that box: the outline's control points and rounding. */
const TAB_INK_SLACK = 0.1;
/** The farthest any letter point may lie from the centre: the farthest ink sits 1 unit inside the ring (12). */
const TAB_INK_RADIUS = 12.5;

/**
 * Every point of a path's `d` (end points and control points), for the absolute commands an outline is written
 * with — M, L, H, V, Q, C and Z. Any other letter (a relative command, an arc) throws, so a path written some
 * other way fails loudly instead of being misread.
 */
function pathPoints(d: string): [number, number][] {
  const tokens = d.match(/[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g) ?? [];
  const points: [number, number][] = [];
  let x = 0;
  let y = 0;
  let command = "";
  let i = 0;
  const take = () => {
    const token = tokens[i++];
    const value = Number(token);
    if (token === undefined || Number.isNaN(value)) throw new Error(`path ended or broke at token ${i}: ${token}`);
    return value;
  };
  while (i < tokens.length) {
    if (/[A-Za-z]/.test(tokens[i])) {
      command = tokens[i++];
      if (!"MLHVQCZ".includes(command)) throw new Error(`path command ${command} is not one of M L H V Q C Z`);
      if (command === "Z") continue;
    }
    const pairs = command === "M" || command === "L" ? 1 : command === "Q" ? 2 : command === "C" ? 3 : 0;
    if (command === "H") {
      x = take();
      points.push([x, y]);
    } else if (command === "V") {
      y = take();
      points.push([x, y]);
    } else if (pairs > 0) {
      for (let p = 0; p < pairs; p++) {
        x = take();
        y = take();
        points.push([x, y]);
      }
    } else {
      throw new Error(`number ${tokens[i]} after ${command || "nothing"}`);
    }
  }
  return points;
}

describe("the browser tab's icon (app/icon.svg): the ring and \"sa\" on a white rounded tile", () => {
  const svg = readFileSync(join(REPO_ROOT, "app", "icon.svg"), "utf8").replace(/<!--[\s\S]*?-->/g, "");

  it("is drawn shapes only: no text, no font, no style, nothing that loads or runs", () => {
    expect(svg).not.toMatch(/<(text|tspan|style|image|use|script|foreignObject)\b/i);
    expect(svg).not.toMatch(/@import|url\(|href/i);
    expect(svg).not.toMatch(/font/i);
  });

  it("is the 32 grid holding exactly the tile, the ring and the two letters in one hairline group", () => {
    expect(svg).toMatch(/^\s*<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 32 32">/);
    expect(svg.match(/<rect\b/g)).toHaveLength(1);
    expect(svg).toContain(TAB_TILE);
    expect(svg.match(/<circle\b/g)).toHaveLength(1);
    expect(svg).toContain(TAB_RING);
    expect(svg.match(/<g\b/g)).toHaveLength(1);
    expect(svg).toContain(TAB_LETTERS);
    expect(svg.match(/<path\b/g)).toHaveLength(2);
    const group = svg.slice(svg.indexOf(TAB_LETTERS), svg.indexOf("</g>"));
    expect(group.match(/<path d="[^"]+"\/>/g)).toHaveLength(2);
  });

  it("uses only white and the Daylight ink", () => {
    const colours = new Set((svg.match(/#[0-9a-f]{3,8}\b/gi) ?? []).map((c) => c.toLowerCase()));
    expect([...colours].sort()).toEqual(["#1f2a3b", "#ffffff"]);
    expect(svg).not.toMatch(/rgb|hsl/i);
  });

  it("puts every letter point inside the sketch's measured ink box and within 12.5 of the centre", () => {
    const paths = [...svg.matchAll(/<path d="([^"]+)"\/>/g)].map((m) => m[1]);
    expect(paths).toHaveLength(2);
    for (const d of paths) {
      const points = pathPoints(d);
      expect(points.length).toBeGreaterThan(20);
      for (const [x, y] of points) {
        expect(x, `x of (${x}, ${y})`).toBeGreaterThanOrEqual(TAB_INK_BOX.left - TAB_INK_SLACK);
        expect(x, `x of (${x}, ${y})`).toBeLessThanOrEqual(TAB_INK_BOX.right + TAB_INK_SLACK);
        expect(y, `y of (${x}, ${y})`).toBeGreaterThanOrEqual(TAB_INK_BOX.top - TAB_INK_SLACK);
        expect(y, `y of (${x}, ${y})`).toBeLessThanOrEqual(TAB_INK_BOX.bottom + TAB_INK_SLACK);
        expect(Math.hypot(x - 16, y - 16), `(${x}, ${y}) from the centre`).toBeLessThanOrEqual(TAB_INK_RADIUS);
      }
    }
  });
});

/** Opaque and within 6 levels of the Daylight ink on every channel. */
function expectInk(png: DecodedPng, x: number, y: number, where: string) {
  const [r, g, b, a] = png.pixel(x, y);
  expect(a, `${where} (${x}, ${y}) alpha`).toBe(255);
  for (const [i, v] of [r, g, b].entries()) expect(Math.abs(v - INK[i]), `${where} (${x}, ${y}) ink, channel ${i}`).toBeLessThanOrEqual(6);
}

/** Opaque with red between `low` and `high` (inclusive): partly covered by the ink. */
function expectRed(png: DecodedPng, x: number, y: number, low: number, high: number, where: string) {
  const [r, , , a] = png.pixel(x, y);
  expect(a, `${where} (${x}, ${y}) alpha`).toBe(255);
  expect(r, `${where} (${x}, ${y}) red`).toBeGreaterThanOrEqual(low);
  expect(r, `${where} (${x}, ${y}) red`).toBeLessThanOrEqual(high);
}

/** Some pixel in row `y` with x from `x0` to `x1` is opaque with red under `under`. */
function expectDarkInRow(png: DecodedPng, y: number, x0: number, x1: number, under: number, where: string) {
  const hit = Array.from({ length: x1 - x0 + 1 }, (_, i) => png.pixel(x0 + i, y)).some(([r, , , a]) => a === 255 && r < under);
  expect(hit, `${where}: a dark pixel in row ${y}, x ${x0} to ${x1}`).toBe(true);
}

/** One frame of an .ico file as its directory entry describes it. */
interface IcoEntry {
  width: number;
  height: number;
  colourCount: number;
  reserved: number;
  planes: number;
  bitCount: number;
  bytes: number;
  offset: number;
}

/** An .ico's directory, read by hand: a 6-byte header (reserved, type, count), then one 16-byte entry per frame. */
function readIco(bytes: Buffer): { reserved: number; type: number; entries: IcoEntry[] } {
  const count = bytes.readUInt16LE(4);
  const entries: IcoEntry[] = [];
  for (let i = 0; i < count; i++) {
    const at = 6 + 16 * i;
    entries.push({
      // A width or height byte of 0 means 256.
      width: bytes[at] || 256,
      height: bytes[at + 1] || 256,
      colourCount: bytes[at + 2],
      reserved: bytes[at + 3],
      planes: bytes.readUInt16LE(at + 4),
      bitCount: bytes.readUInt16LE(at + 6),
      bytes: bytes.readUInt32LE(at + 8),
      offset: bytes.readUInt32LE(at + 12),
    });
  }
  return { reserved: bytes.readUInt16LE(0), type: bytes.readUInt16LE(2), entries };
}

/**
 * `app/favicon.ico`, the tab icon for browsers that do not take the drawn one: three PNG frames, 16, 32 and 48,
 * each Chromium's own drawing of `app/icon.svg` at that size, stored byte for byte. The favicon.ico it replaced
 * (the board) was already PNG-framed at 16, 32 and 48 (checked at plan time), so the format is the one the site
 * has served since September and only the drawing changes. The check points were measured on Chromium's drawing.
 */
describe("app/favicon.ico: the same tile as three PNG frames, 16, 32 and 48", () => {
  const bytes = readFileSync(join(REPO_ROOT, "app", "favicon.ico"));
  const ico = readIco(bytes);
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  it("is an icon file (reserved 0, type 1) with three 32-bit frames of 16, 32 and 48, in that order", () => {
    expect(ico.reserved).toBe(0);
    expect(ico.type).toBe(1);
    expect(ico.entries).toHaveLength(3);
    expect(ico.entries.map((e) => e.width)).toEqual([16, 32, 48]);
    for (const e of ico.entries) {
      expect(e.height).toBe(e.width);
      expect(e.colourCount).toBe(0);
      expect(e.reserved).toBe(0);
      expect(e.planes).toBe(1);
      expect(e.bitCount).toBe(32);
    }
  });

  it("holds each frame inside the file, never overlapping, each a PNG of its entry's size", () => {
    const spans = ico.entries.map((e) => [e.offset, e.offset + e.bytes] as const).sort((a, b) => a[0] - b[0]);
    expect(spans[0][0]).toBeGreaterThanOrEqual(6 + 16 * ico.entries.length);
    for (let i = 0; i < spans.length; i++) {
      expect(spans[i][1]).toBeLessThanOrEqual(bytes.length);
      if (i > 0) expect(spans[i][0]).toBeGreaterThanOrEqual(spans[i - 1][1]);
    }
    for (const e of ico.entries) {
      const frame = bytes.subarray(e.offset, e.offset + e.bytes);
      expect(frame.subarray(0, 8).equals(signature), `frame ${e.width} starts with the PNG signature`).toBe(true);
      expect({ width: frame.readUInt32BE(16), height: frame.readUInt32BE(20) }).toEqual({ width: e.width, height: e.height });
    }
  });

  const frame = (size: number) => {
    const e = ico.entries.find((entry) => entry.width === size)!;
    return decodePng(Buffer.from(bytes.subarray(e.offset, e.offset + e.bytes)), `favicon.ico frame ${size}`);
  };

  it("16: see-through corners, the ring one dot wide down the middle, the bold s and the light a", () => {
    const png = frame(16);
    expect(png.colourType).toBe(6);
    // The 3.52-dot corner leaves only a trace of white at the bottom corners.
    for (const [x, y] of [[0, 0], [15, 0], [0, 15], [15, 15]]) expect(png.pixel(x, y)[3], `alpha at (${x}, ${y})`).toBeLessThanOrEqual(16);
    // The one-dot ring sits half a dot off the pixel grid at 16, as it did in the approved sketch.
    expectRed(png, 8, 0, 100, 200, "the ring's top");
    expectRed(png, 8, 1, 100, 200, "the ring's top");
    for (const y of [2, 3, 4]) expectWhite(png, 8, y, "inside the ring");
    expectRed(png, 5, 8, 0, 127, "the s");
    expectDarkInRow(png, 9, 11, 13, 128, "the a");
  });

  it("32: see-through corners, a unit of white air, the ring, white inside it, the s and the a", () => {
    const png = frame(32);
    expect(png.colourType).toBe(6);
    for (const [x, y] of [[0, 0], [31, 0], [0, 31], [31, 31], [1, 1]]) expect(png.pixel(x, y)[3], `alpha at (${x}, ${y})`).toBe(0);
    expectWhite(png, 16, 0, "the air outside the ring");
    expectRed(png, 16, 1, 0, 63, "the ring's top");
    expectInk(png, 16, 2, "the ring");
    for (let y = 4; y <= 9; y++) expectWhite(png, 16, y, "inside the ring");
    expectInk(png, 10, 16, "the s");
    expectDarkInRow(png, 16, 23, 27, 64, "the a");
  });

  it("48: see-through corners, the air, the ring, white inside it, the s and the a", () => {
    const png = frame(48);
    expect(png.colourType).toBe(6);
    for (const [x, y] of [[0, 0], [47, 0], [0, 47], [47, 47], [1, 1], [2, 2]]) expect(png.pixel(x, y)[3], `alpha at (${x}, ${y})`).toBe(0);
    expectWhite(png, 24, 0, "the air outside the ring");
    expectInk(png, 24, 2, "the ring");
    expectInk(png, 24, 3, "the ring");
    for (let y = 5; y <= 13; y++) expectWhite(png, 24, y, "inside the ring");
    expectInk(png, 15, 24, "the s");
    expectDarkInRow(png, 24, 34, 40, 64, "the a");
  });
});
