/**
 * Measuring words before they are drawn.
 *
 * A page description has to know how wide a piece of text will be: to put it flush against the right edge, to break a
 * long note into lines, to cut a too-long board name with an ellipsis. The widths come from Inter's own letter widths
 * (`sheet-font-metrics.json`, made from the committed font files), so a unit test, the screen and the PDF all agree.
 *
 * Both the PDF and the screen draw one letter after the next with no kerning and no ligatures, which is exactly what
 * these sums assume. A tracked run (the wide ALL-CAPS captions) has its extra space after every letter but the last.
 *
 * Pure: no React, no browser, no jsPDF.
 */
import { inchesToMm, mm, mmToInches } from "@/lib/geometry/units";
import metricsFile from "./sheet-font-metrics.json";
import type { SheetWeight } from "./sheet-page";

interface WeightMetrics {
  unitsPerEm: number;
  ascender: number;
  descender: number;
  lineGap: number;
  capHeight: number;
  xHeight: number;
  advances: Record<string, number>;
}

const WEIGHTS = (metricsFile as unknown as { weights: Record<string, WeightMetrics> }).weights;

function metricsFor(weight: SheetWeight): WeightMetrics {
  return WEIGHTS[String(weight)];
}

/** The width of one printed point, in millimetres: a point is 1/72 of an inch. */
export function pointsToMm(points: number): number {
  return inchesToMm(points / 72);
}

/** How many printed points a length in millimetres is: the type size a drawing's own text comes to when it is scaled onto the paper. */
export function mmToPoints(lengthMm: number): number {
  return mmToInches(mm(lengthMm)) * 72;
}

/** Splits into whole characters (an emoji or a symbol outside the basic range is one character, not two halves). */
function characters(text: string): string[] {
  return Array.from(text);
}

/** How wide `text` draws, in millimetres, at `sizePt` points in the given weight with the given tracking. */
export function textWidthMm(text: string, sizePt: number, weight: SheetWeight, letterSpacingEm = 0): number {
  const font = metricsFor(weight);
  const chars = characters(text);
  if (chars.length === 0) return 0;
  let units = 0;
  for (const char of chars) units += font.advances[String(char.codePointAt(0))] ?? 0;
  const ems = units / font.unitsPerEm + letterSpacingEm * (chars.length - 1);
  return pointsToMm(ems * sizePt);
}

/**
 * How wide `text` is when its figures are set tabular (every digit as wide as the widest digit of the weight), as a browser sets a
 * table under `font-variant-numeric: tabular-nums`. Only used to work out how wide a table's column asks to be — the page itself
 * draws every figure at its ordinary width, right-aligned in its column.
 */
export function tabularTextWidthMm(text: string, sizePt: number, weight: SheetWeight): number {
  const font = metricsFor(weight);
  const digit = Math.max(...Array.from("0123456789").map((d) => font.advances[String(d.codePointAt(0))] ?? 0));
  let units = 0;
  for (const char of characters(text)) units += char >= "0" && char <= "9" ? digit : (font.advances[String(char.codePointAt(0))] ?? 0);
  return pointsToMm((units / font.unitsPerEm) * sizePt);
}

/** The characters in `text` the font has no letter for (each reported once). A sheet never prints one. */
export function missingGlyphs(text: string, weight: SheetWeight): string[] {
  const font = metricsFor(weight);
  const missing = new Set<string>();
  for (const char of characters(text)) {
    if (font.advances[String(char.codePointAt(0))] === undefined) missing.add(char);
  }
  return [...missing];
}

/** How tall a capital letter stands, in millimetres, at `sizePt` points. */
export function capHeightMm(sizePt: number, weight: SheetWeight): number {
  const font = metricsFor(weight);
  return pointsToMm((font.capHeight / font.unitsPerEm) * sizePt);
}

/** How far the letters rise above the baseline (the font's ascender), in millimetres. */
export function ascentMm(sizePt: number, weight: SheetWeight): number {
  const font = metricsFor(weight);
  return pointsToMm((font.ascender / font.unitsPerEm) * sizePt);
}

/** How far the letters hang below the baseline (the font's descender), in millimetres, as a positive number. */
export function descentMm(sizePt: number, weight: SheetWeight): number {
  const font = metricsFor(weight);
  return pointsToMm((-font.descender / font.unitsPerEm) * sizePt);
}

/**
 * Cuts `text` so it fits `maxWidthMm`, ending in `…` when anything was cut. Text that already fits comes back whole.
 * Trailing spaces before the ellipsis are dropped so it never reads "name …".
 */
export function fitWithEllipsis(
  text: string,
  maxWidthMm: number,
  sizePt: number,
  weight: SheetWeight,
  letterSpacingEm = 0,
): string {
  if (textWidthMm(text, sizePt, weight, letterSpacingEm) <= maxWidthMm) return text;
  const ellipsis = "…";
  const chars = characters(text);
  let keep = chars.length;
  while (keep > 0) {
    keep -= 1;
    const candidate = `${chars.slice(0, keep).join("").trimEnd()}${ellipsis}`;
    if (textWidthMm(candidate, sizePt, weight, letterSpacingEm) <= maxWidthMm) return candidate;
  }
  return ellipsis;
}

/**
 * Breaks `text` into lines no wider than `maxWidthMm`, at the spaces. A single word wider than a line is cut where it
 * fills one (a figure is never dropped). An empty string gives no lines.
 */
export function wrapToWidth(
  text: string,
  maxWidthMm: number,
  sizePt: number,
  weight: SheetWeight,
  letterSpacingEm = 0,
): string[] {
  const width = (value: string) => textWidthMm(value, sizePt, weight, letterSpacingEm);
  const lines: string[] = [];
  let current = "";
  for (const word of text.split(" ")) {
    let rest = word;
    while (width(rest) > maxWidthMm && characters(rest).length > 1) {
      if (current.length > 0) {
        lines.push(current);
        current = "";
      }
      const chars = characters(rest);
      let cut = chars.length - 1;
      while (cut > 1 && width(chars.slice(0, cut).join("")) > maxWidthMm) cut -= 1;
      lines.push(chars.slice(0, cut).join(""));
      rest = chars.slice(cut).join("");
    }
    const candidate = current.length > 0 ? `${current} ${rest}` : rest;
    if (current.length > 0 && width(candidate) > maxWidthMm) {
      lines.push(current);
      current = rest;
    } else {
      current = candidate;
    }
  }
  if (current.length > 0) lines.push(current);
  return lines;
}

/** The space inside one figure — between a whole number and its fraction (`23 1/2"`), or a number and its unit (`59.7 cm`,
 * `6 mm`) — where a wrapped line must not break. The rule `build-overview-pdf.ts`'s `wrapSpecLine` follows. */
const INSIDE_A_FIGURE = /(\d) (?=\d+\/\d+"|mm\b|cm\b)/g;

/**
 * Breaks `text` into lines no wider than `maxWidthMm`, at ordinary spaces only, the way a browser wraps a paragraph — except
 * that a figure is never broken (`23 1/2"`, `59.7 cm` and `6 mm` stay whole on one line). A single word (or figure) wider than
 * a line stays whole on a line of its own and runs past the edge rather than being cut: a number is never dropped or split.
 * The words come back unchanged. An empty string gives no lines.
 */
export function wrapAtSpaces(text: string, maxWidthMm: number, sizePt: number, weight: SheetWeight, letterSpacingEm = 0): string[] {
  const held = text.replace(INSIDE_A_FIGURE, "$1 ");
  const width = (value: string) => textWidthMm(value.replace(/ /g, " "), sizePt, weight, letterSpacingEm);
  const lines: string[] = [];
  let current = "";
  for (const word of held.split(" ")) {
    if (word.length === 0) continue;
    const candidate = current.length > 0 ? `${current} ${word}` : word;
    if (current.length > 0 && width(candidate) > maxWidthMm) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current.length > 0) lines.push(current);
  return lines.map((line) => line.replace(/ /g, " "));
}

/** A stretch of words set in one weight. */
export interface StyledRun {
  text: string;
  weight: SheetWeight;
}

/** One wrapped line of a mixed-weight paragraph: its stretches, each with where it starts along the line, and the line's width. */
export interface StyledLine {
  segments: { text: string; weight: SheetWeight; offsetMm: number }[];
  widthMm: number;
}

/**
 * Breaks a paragraph made of stretches in different weights (a bold heading run into regular words) into lines no wider than
 * `maxWidthMm`, at ordinary spaces, as a browser wraps it — a figure (`23 1/2"`, `59.7 cm`, `6 mm`) is never broken, and a word wider
 * than a line stays whole on a line of its own. The space before a word is in that word's own weight, so the space after a bold
 * heading is the regular words' space. Each line comes back as stretches with the distance each starts along the line, so a
 * drawing can set one stretch after the next with no leading space for a renderer to drop.
 */
export function wrapStyledRuns(runs: readonly StyledRun[], maxWidthMm: number, sizePt: number): StyledLine[] {
  const NBSP = " ";
  const words: { text: string; weight: SheetWeight }[] = [];
  for (const run of runs) {
    for (const word of run.text.replace(INSIDE_A_FIGURE, `$1${NBSP}`).split(" ")) {
      if (word.length > 0) words.push({ text: word, weight: run.weight });
    }
  }
  const wordWidth = (word: { text: string; weight: SheetWeight }) => textWidthMm(word.text.replaceAll(NBSP, " "), sizePt, word.weight);
  const spaceWidth = (word: { weight: SheetWeight }) => textWidthMm(" ", sizePt, word.weight);
  type Placed = { word: { text: string; weight: SheetWeight }; offsetMm: number };
  const lines: StyledLine[] = [];
  let current: Placed[] = [];
  let width = 0;
  const flush = () => {
    if (current.length === 0) return;
    const segments: StyledLine["segments"] = [];
    for (const { word, offsetMm } of current) {
      const last = segments[segments.length - 1];
      if (last && last.weight === word.weight) last.text = `${last.text} ${word.text}`;
      else segments.push({ text: word.text, weight: word.weight, offsetMm });
    }
    lines.push({ segments: segments.map((s) => ({ ...s, text: s.text.replaceAll(NBSP, " ") })), widthMm: width });
    current = [];
    width = 0;
  };
  for (const word of words) {
    const start = current.length > 0 ? width + spaceWidth(word) : 0;
    if (current.length > 0 && start + wordWidth(word) > maxWidthMm) flush();
    const at = current.length > 0 ? width + spaceWidth(word) : 0;
    current.push({ word, offsetMm: at });
    width = at + wordWidth(word);
  }
  flush();
  return lines;
}
