#!/usr/bin/env node
/**
 * Reads the four Inter TrueType files in public/fonts/sheet/ and writes the table of letter widths the printed
 * sheets are measured with (components/print-sheets/sheet-font-metrics.json).
 *
 * Why it exists: the sheets are built as a description in millimetres, and a line of text has to be measured before
 * it is drawn (to right-align it, to wrap it, to cut it with an ellipsis). Measuring from the font's own widths means
 * the unit tests, the screen and the PDF all agree on how wide a word is. Run it again only if the font files change:
 *
 *     node scripts/build-sheet-font-metrics.mjs
 *
 * No package is used — only node's own file reading. The output has its keys in sorted order, so running it twice
 * gives the same bytes.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const FONT_DIR = join(root, "public", "fonts", "sheet");
const OUT = join(root, "components", "print-sheets", "sheet-font-metrics.json");

/** The weights the sheets use, and the file each one comes from. */
const WEIGHTS = [
  [400, "Inter-Regular.ttf"],
  [500, "Inter-Medium.ttf"],
  [700, "Inter-Bold.ttf"],
  [800, "Inter-ExtraBold.ttf"],
];

/** The blocks of characters the sheets can print: Latin, general punctuation, currency, letter-like, fractions, arrows, maths. */
const BLOCKS = [
  [0x0020, 0x024f],
  [0x2000, 0x206f],
  [0x20a0, 0x20cf],
  [0x2100, 0x215f],
  [0x2190, 0x21ff],
  [0x2200, 0x22ff],
];

function readTables(buf) {
  const count = buf.readUInt16BE(4);
  const tables = {};
  for (let i = 0; i < count; i++) {
    const at = 12 + i * 16;
    const tag = buf.toString("latin1", at, at + 4);
    tables[tag] = { offset: buf.readUInt32BE(at + 8), length: buf.readUInt32BE(at + 12) };
  }
  return tables;
}

/** Every (code point -> glyph id) the font's cmap holds, from a format 12 subtable, or format 4 when there is none. */
function readCmap(buf, table) {
  const base = table.offset;
  const subtables = buf.readUInt16BE(base + 2);
  let format4 = null;
  let format12 = null;
  for (let i = 0; i < subtables; i++) {
    const platform = buf.readUInt16BE(base + 4 + i * 8);
    const encoding = buf.readUInt16BE(base + 6 + i * 8);
    const offset = base + buf.readUInt32BE(base + 8 + i * 8);
    const format = buf.readUInt16BE(offset);
    const unicode = platform === 0 || (platform === 3 && (encoding === 1 || encoding === 10));
    if (!unicode) continue;
    if (format === 12) format12 = offset;
    if (format === 4) format4 = offset;
  }
  const map = new Map();
  if (format12 !== null) {
    const groups = buf.readUInt32BE(format12 + 12);
    for (let g = 0; g < groups; g++) {
      const at = format12 + 16 + g * 12;
      const start = buf.readUInt32BE(at);
      const end = buf.readUInt32BE(at + 4);
      const glyph = buf.readUInt32BE(at + 8);
      for (let c = start; c <= end; c++) map.set(c, glyph + (c - start));
    }
    return map;
  }
  if (format4 !== null) {
    const segX2 = buf.readUInt16BE(format4 + 6);
    const segCount = segX2 / 2;
    const endAt = format4 + 14;
    const startAt = endAt + segX2 + 2;
    const deltaAt = startAt + segX2;
    const rangeAt = deltaAt + segX2;
    for (let s = 0; s < segCount; s++) {
      const end = buf.readUInt16BE(endAt + s * 2);
      const start = buf.readUInt16BE(startAt + s * 2);
      const delta = buf.readInt16BE(deltaAt + s * 2);
      const range = buf.readUInt16BE(rangeAt + s * 2);
      for (let c = start; c <= end && c !== 0xffff; c++) {
        let glyph;
        if (range === 0) glyph = (c + delta) & 0xffff;
        else {
          const at = rangeAt + s * 2 + range + (c - start) * 2;
          const raw = buf.readUInt16BE(at);
          glyph = raw === 0 ? 0 : (raw + delta) & 0xffff;
        }
        if (glyph !== 0) map.set(c, glyph);
      }
    }
    return map;
  }
  throw new Error("The font has no Unicode character map this script can read.");
}

function readFont(file) {
  const buf = readFileSync(join(FONT_DIR, file));
  const tables = readTables(buf);
  const head = tables.head.offset;
  const unitsPerEm = buf.readUInt16BE(head + 18);
  const hhea = tables.hhea.offset;
  const ascender = buf.readInt16BE(hhea + 4);
  const descender = buf.readInt16BE(hhea + 6);
  const lineGap = buf.readInt16BE(hhea + 8);
  const metricCount = buf.readUInt16BE(hhea + 34);
  const os2 = tables["OS/2"].offset;
  const typoAscender = buf.readInt16BE(os2 + 68);
  const typoDescender = buf.readInt16BE(os2 + 70);
  const typoLineGap = buf.readInt16BE(os2 + 72);
  const version = buf.readUInt16BE(os2);
  const capHeight = version >= 2 ? buf.readInt16BE(os2 + 88) : 0;
  const xHeight = version >= 2 ? buf.readInt16BE(os2 + 86) : 0;
  const hmtx = tables.hmtx.offset;
  const advanceOf = (glyph) => buf.readUInt16BE(hmtx + Math.min(glyph, metricCount - 1) * 4);
  const cmap = readCmap(buf, tables.cmap);
  const advances = {};
  for (const [from, to] of BLOCKS) {
    for (let c = from; c <= to; c++) {
      const glyph = cmap.get(c);
      if (glyph !== undefined) advances[String(c)] = advanceOf(glyph);
    }
  }
  const sorted = Object.fromEntries(Object.entries(advances).sort((a, b) => Number(a[0]) - Number(b[0])));
  return { advances: sorted, ascender, capHeight, descender, lineGap, typoAscender, typoDescender, typoLineGap, unitsPerEm, xHeight };
}

const out = { _about: "Generated by scripts/build-sheet-font-metrics.mjs from public/fonts/sheet/*.ttf. Do not edit by hand.", weights: {} };
for (const [weight, file] of WEIGHTS) out.weights[String(weight)] = { file, ...readFont(file) };
// Keys of each weight, sorted, so the file is byte-stable.
const stable = (value) => {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") {
    const keys = Object.keys(value);
    // Numeric-looking keys (weights, code points) keep numeric order; the rest go alphabetically.
    const numeric = keys.every((k) => /^\d+$/.test(k));
    keys.sort(numeric ? (a, b) => Number(a) - Number(b) : undefined);
    return Object.fromEntries(keys.map((k) => [k, stable(value[k])]));
  }
  return value;
};
writeFileSync(OUT, JSON.stringify(stable(out)) + "\n");
console.log(`Wrote ${OUT}`);
