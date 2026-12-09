import { describe, expect, it } from "vitest";
import { SITE_URL } from "./metadata";
import { SHAPER_QR_QUIET_MODULES, SHAPER_QR_ROWS, SHAPER_QR_SIZE, shaperQrDarkRuns } from "./shaper-qr";

/*
 * An independent reader for a version-2 QR code, written from the QR standard (ISO/IEC 18004) for this one size: it finds
 * the format, unmasks the data, reads the codewords in the standard's zigzag, checks the error-correction code and parses
 * the bytes. If any square of `SHAPER_QR_ROWS` were changed, one of these steps would fail — so every printed template's
 * code is held to the site's own address (T-keo-01).
 */

const N = 25;
const dark = (row: number, col: number): boolean => SHAPER_QR_ROWS[row][col] === "#";

/** The squares the standard reserves for its own patterns (finders, separators, timing, alignment, format, the dark square). */
function functionSquares(): boolean[][] {
  const f = Array.from({ length: N }, () => Array<boolean>(N).fill(false));
  const mark = (r0: number, r1: number, c0: number, c1: number) => {
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) f[r][c] = true;
  };
  mark(0, 8, 0, 8); // top-left finder, its separator and both format strips beside it
  mark(0, 8, N - 8, N - 1); // top-right finder and separator; row 8 there is format
  mark(N - 8, N - 1, 0, 8); // bottom-left finder and separator; column 8 there is format and the dark square
  mark(6, 6, 0, N - 1); // timing row
  mark(0, N - 1, 6, 6); // timing column
  mark(16, 20, 16, 20); // the version-2 alignment pattern, centred at row 18, column 18
  return f;
}

/** The 15 format bits, first copy (beside the top-left finder) and second copy (split between the other two finders). */
function formatBits(): { first: number; second: number } {
  let first = 0;
  let second = 0;
  const bit = (value: boolean, i: number) => (value ? 1 << i : 0);
  for (let i = 0; i <= 5; i++) first |= bit(dark(i, 8), i);
  first |= bit(dark(7, 8), 6);
  first |= bit(dark(8, 8), 7);
  first |= bit(dark(8, 7), 8);
  for (let i = 9; i < 15; i++) first |= bit(dark(8, 14 - i), i);
  for (let i = 0; i < 8; i++) second |= bit(dark(8, N - 1 - i), i);
  for (let i = 8; i < 15; i++) second |= bit(dark(N - 15 + i, 8), i);
  return { first, second };
}

/** All 32 valid format words: five data bits, then their BCH(15,5) remainder, masked with 101010000010010. */
function validFormatWords(): Map<number, number> {
  const words = new Map<number, number>();
  for (let data = 0; data < 32; data++) {
    let rem = data;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    words.set(((data << 10) | rem) ^ 0x5412, data);
  }
  return words;
}

const MASKS: ((r: number, c: number) => boolean)[] = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (_, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

/** The data squares' bits in the standard's reading order: two columns at a time from the bottom right, up then down,
 * skipping the timing column and every reserved square — unmasked. */
function dataBits(mask: (r: number, c: number) => boolean): number[] {
  const reserved = functionSquares();
  const bits: number[] = [];
  for (let right = N - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    const upward = ((right + 1) & 2) === 0;
    for (let v = 0; v < N; v++) {
      const row = upward ? N - 1 - v : v;
      for (let j = 0; j < 2; j++) {
        const col = right - j;
        if (reserved[row][col]) continue;
        bits.push((dark(row, col) !== mask(row, col)) ? 1 : 0);
      }
    }
  }
  return bits;
}

/** GF(256) with the QR polynomial 0x11D. */
function galois(): { mul: (a: number, b: number) => number; exp: number[] } {
  const exp: number[] = [];
  const log: number[] = Array(256).fill(0);
  let x = 1;
  for (let i = 0; i < 255; i++) {
    exp[i] = x;
    log[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  const mul = (a: number, b: number) => (a === 0 || b === 0 ? 0 : exp[(log[a] + log[b]) % 255]);
  return { mul, exp };
}

function decode(): { level: number; mask: number; codewords: number[]; leftover: number; text: string; syndromes: number[] } {
  const words = validFormatWords();
  const { first, second } = formatBits();
  const format = words.get(first) ?? words.get(second);
  if (format === undefined) throw new Error("No valid format word.");
  const level = format >> 3;
  const mask = format & 7;
  const bits = dataBits(MASKS[mask]);
  const codewords: number[] = [];
  for (let i = 0; i + 8 <= 44 * 8; i += 8) codewords.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
  const { mul, exp } = galois();
  const syndromes = Array.from({ length: 10 }, (_, i) => codewords.reduce((s, c) => mul(s, exp[i]) ^ c, 0));
  // Byte mode: 0100, an 8-bit count, then that many bytes.
  const stream = codewords.slice(0, 34).flatMap((c) => Array.from({ length: 8 }, (_, i) => (c >> (7 - i)) & 1));
  const read = (from: number, n: number) => stream.slice(from, from + n).reduce((a, b) => (a << 1) | b, 0);
  if (read(0, 4) !== 0b0100) throw new Error("Not byte mode.");
  const count = read(4, 8);
  const bytes = Array.from({ length: count }, (_, i) => read(12 + 8 * i, 8));
  return { level, mask, codewords, leftover: bits.length - 44 * 8, text: String.fromCharCode(...bytes), syndromes };
}

describe("the printed QR code (lib/site/shaper-qr.ts)", () => {
  it("is 25 rows of 25 squares, 334 of them dark, with a 4-square quiet zone", () => {
    expect(SHAPER_QR_SIZE).toBe(25);
    expect(SHAPER_QR_QUIET_MODULES).toBe(4);
    expect(SHAPER_QR_ROWS).toHaveLength(25);
    for (const row of SHAPER_QR_ROWS) expect(row).toMatch(/^[#.]{25}$/);
    expect(SHAPER_QR_ROWS.join("").split("").filter((c) => c === "#")).toHaveLength(334);
    expect(SHAPER_QR_ROWS[0]).toBe("#######.##.#.#.##.#######");
  });

  it("has its three finder patterns, timing lines, alignment pattern and dark square in place", () => {
    const finder = ["#######", "#.....#", "#.###.#", "#.###.#", "#.###.#", "#.....#", "#######"];
    for (const [r0, c0] of [
      [0, 0],
      [0, 18],
      [18, 0],
    ]) {
      finder.forEach((line, i) => expect(SHAPER_QR_ROWS[r0 + i].slice(c0, c0 + 7)).toBe(line));
    }
    for (let i = 8; i <= 16; i++) {
      expect(dark(6, i)).toBe(i % 2 === 0);
      expect(dark(i, 6)).toBe(i % 2 === 0);
    }
    const alignment = ["#####", "#...#", "#.#.#", "#...#", "#####"];
    alignment.forEach((line, i) => expect(SHAPER_QR_ROWS[16 + i].slice(16, 21)).toBe(line));
    expect(dark(17, 8)).toBe(true);
  });

  it("reads back, with its own reader, as exactly the site's address", () => {
    const { first, second } = formatBits();
    expect(first).toBe(second);
    const result = decode();
    expect(result.level).toBe(0b01); // error correction L
    expect(result.leftover).toBe(7);
    expect(result.codewords).toHaveLength(44);
    expect(result.syndromes).toEqual(Array(10).fill(0));
    expect(result.text).toBe(SITE_URL);
    expect(result.text).toBe("https://www.shaperassistant.com");
  });

  it("is drawn as runs that cover every dark square exactly once and nothing else", () => {
    const covered = SHAPER_QR_ROWS.map((row) => row.split("").map(() => 0));
    for (const run of shaperQrDarkRuns()) {
      expect(run.length).toBeGreaterThan(0);
      for (let c = run.col; c < run.col + run.length; c++) covered[run.row][c] += 1;
    }
    SHAPER_QR_ROWS.forEach((row, r) =>
      row.split("").forEach((cell, c) => expect(covered[r][c]).toBe(cell === "#" ? 1 : 0)),
    );
  });
});
