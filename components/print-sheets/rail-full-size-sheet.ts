/**
 * RAILS' View Full Sized printout, as a page description (quick 261202-v6c, plan 09, D-06).
 *
 * One landscape page holding one section's rail at TRUE SIZE: one inch of the board is one inch on the paper (the plot is placed
 * with `drawRailSection`'s `trueScale` fit, so a plot unit is exactly `inchesToMm(1 / SCALE)` millimetres), with a check bar beside
 * it that is exactly two inches long, so a shaper can lay a ruler on the printed page and see the sheet is at 100%. The page carries
 * what the dialog printed before: the section's name with `— Actual Size`, the sentence about checking the screen, the check bar and
 * its caption (`Check bar: 2"`, or `Check bar: 50.8 mm` in Metric), the plot as the VIEWER shows it (the finished rail and the
 * ghosted bands when those switches are on), and the key under it. Every measurement is in `ORDER_FORM_LAYOUT.railFullSize`.
 *
 * The page is as wide as the shorter of Letter's and A4's long sides and as tall as the shorter of their short sides, so it prints
 * at 100% on either paper. The rail is never shrunk to fit: if a board's rail were larger than the page it would run past it, and
 * `railFullSizeFrame` reports every box so a test can say so. Pure: no React, no browser.
 *
 * At the page's foot, centred under the rail and its key, the Shaper Assistant mark (quick 261209-keo): the QR code, the wordmark
 * (or a premium shaper's logo) and the line "Designed and printed with www.ShaperAssistant.com" — at the Overview corner's size, as on every sheet, and smaller on a rail
 * too thick to leave room for it (the founder, 2026-12-09).
 */
import { buildRailLegend, SCALE, computeRailPlotBounds, type RailLegendEntry } from "@/components/rails/rail-plot-frame";
import type { RailSectionKey, RailSectionOutput } from "@/lib/geometry/rail-bands";
import { formatCalibrationMark } from "@/lib/geometry/measure-display";
import { inchesToMm, type Mm, type UnitsSystem } from "@/lib/geometry/units";
import { drawRailSection, printColor } from "./drawings/rail-section";
import { baselineBelowLineTopMm, lineHeightMm } from "./browser-text-line";
import { ORDER_FORM_LAYOUT } from "./order-form-layout";
import { boxItem, ruleItem, textItem, type SheetDoc, type SheetItem, type SheetPage } from "./sheet-page";
import { circlePath } from "./sheet-path";
import { textWidthMm, wrapAtSpaces } from "./sheet-text";
import type { BrandLogo } from "@/lib/brand-preference";
import { footMarkRect } from "@/lib/geometry/print-mark";
import { markBlockFor, markPrintScale } from "./drawings/wordmark";
import { markBlockItems } from "./drawings/mark-block";

const L = ORDER_FORM_LAYOUT;
const F = L.railFullSize;

/**
 * The sentence beside the bar on the printed page. It speaks to paper (the founder, LOOK E, 2026-12-03): the dialog's own sentence
 * on screen is about a screen at 100% zoom ("This assumes a standard screen at 100% zoom — check it against the bar below."), which
 * means nothing once the page is on a sheet, so the page says how to print it and how to check it instead.
 */
export const RAIL_FULL_SIZE_CAVEAT = "Print at 100% (Actual Size), then check the bar with a ruler.";

/** The check bar's length: two inches, from the one conversion (never a typed figure). */
export const CHECK_BAR_MM: Mm = inchesToMm(2);

const SECTION_TITLE: Record<RailSectionKey, string> = { nose: "Nose", center: "Center", tail: "Tail" };

export interface RailFullSizeInput {
  section: RailSectionKey;
  output: RailSectionOutput;
  /** The smallest axis minimum across the VIEWER's open sections, so this page's plot shares the VIEWER's own axis. */
  sharedXAxisMin: Mm;
  system: UnitsSystem;
  /** The VIEWER's Finished Rail switch: draw the finished rail and name it in the key. */
  finishedRail: boolean;
  /** The VIEWER's Ghost Bands switch: fade the bands under the finished rail. */
  ghostBands: boolean;
  /** A premium shaper's paper logo for the Shaper Assistant mark, or `null` for our wordmark (quick 261209-keo) — required, never
   * defaulted, so a caller that forgets it fails to compile. */
  brandLogo: BrandLogo | null;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Every box on the page, in millimetres from the paper's top-left corner, plus the page's own content box. */
export interface RailFullSizeFrame {
  page: SheetPage;
  /** The paper less its margin: nothing printed should run outside it. */
  content: Rect;
  heading: Rect;
  /** The line holding the scale-check sentence and the check bar, and its rule. */
  row: Rect;
  checkBar: Rect;
  /** The plot, at true size. */
  plot: Rect;
  /** The key under the plot (zero height when it names nothing). */
  key: Rect;
  /**
   * The Shaper Assistant mark at the page's foot, centred under the rail and its key (quick 261209-keo), as drawn (its scale
   * applied): at its print size whenever there is room, smaller — with the air above it — on a rail too thick to leave it.
   */
  mark: Rect & { scale: number };
  /**
   * How far the page's boxes run past the content box on each side (millimetres; zero or negative when everything fits). The plot is
   * never shrunk. One wider than the page is stood against the right edge, so the rail itself (the apex, at the plot's right) is
   * always whole and only the far inboard end of the plot runs past the LEFT.
   */
  overrun: { left: number; right: number; bottom: number };
  /** The plot's inches on the page: view-box units times millimetres per unit, divided by an inch, per axis. A true-size page reads exactly `SCALE`. */
  mmPerPlotUnit: number;
}

/** What the heading reads. */
export function railFullSizeHeading(section: RailSectionKey): string {
  return `${SECTION_TITLE[section]} Rail — Actual Size`;
}

/** The caption under the check bar, composed through the one calibration formatter (so Imperial reads `2"` and Metric `50.8 mm`). */
export function checkBarCaption(system: UnitsSystem): string {
  return `Check bar: ${formatCalibrationMark(CHECK_BAR_MM, system)}`;
}

/** One entry of the key: its swatch (a round dot, or a short heavy line for the finished rail) and its name. */
function keyEntryWidth(entry: RailLegendEntry): number {
  const swatchW = entry.swatch === "line" ? F.key.lineSwatchMm.w : F.key.dotMm;
  return swatchW + F.key.swatchGapMm + textWidthMm(entry.label, F.key.sizePt, 400);
}

/** The key's entries broken into lines no wider than `maxWidth`, entries kept whole and in order. */
function keyLines(entries: readonly RailLegendEntry[], maxWidth: number): RailLegendEntry[][] {
  const lines: RailLegendEntry[][] = [];
  let line: RailLegendEntry[] = [];
  let width = 0;
  for (const entry of entries) {
    const w = keyEntryWidth(entry);
    const next = line.length === 0 ? w : width + F.key.entryGapMm + w;
    if (line.length > 0 && next > maxWidth) {
      lines.push(line);
      line = [entry];
      width = w;
    } else {
      line.push(entry);
      width = next;
    }
  }
  if (line.length > 0) lines.push(line);
  return lines;
}

/** The page laid out: its items and every box on it. */
export function railFullSizeFrame(input: RailFullSizeInput): RailFullSizeFrame {
  const { section, output, sharedXAxisMin, system, finishedRail, ghostBands } = input;
  const margin = F.marginMm;
  const content: Rect = { x: margin, y: margin, w: F.paper.widthMm - 2 * margin, h: F.paper.heightMm - 2 * margin };
  const items: SheetItem[] = [];

  // The heading.
  const headingText = railFullSizeHeading(section);
  const headingTop = content.y;
  items.push(
    textItem({
      x: content.x,
      y: headingTop + baselineBelowLineTopMm(F.heading.sizePt, F.heading.lineHeight),
      text: headingText,
      sizePt: F.heading.sizePt,
      weight: F.heading.weight,
      color: L.palette.ink,
      part: "rail-full-size-heading",
    }),
  );
  const heading: Rect = {
    x: content.x,
    y: headingTop,
    w: textWidthMm(headingText, F.heading.sizePt, F.heading.weight),
    h: lineHeightMm(F.heading.sizePt, F.heading.lineHeight),
  };

  // The line under it: the sentence at the left, the check bar and its caption at the right, centred on each other's height.
  const rowTop = heading.y + heading.h + F.headingGapMm;
  const caveatLines = wrapAtSpaces(RAIL_FULL_SIZE_CAVEAT, F.caveat.maxWidthMm, F.caveat.sizePt, 400);
  const caveatLine = lineHeightMm(F.caveat.sizePt, F.caveat.lineHeight);
  const caveatHeight = caveatLines.length * caveatLine;
  const caption = checkBarCaption(system);
  const captionLine = lineHeightMm(F.checkBar.captionPt, F.checkBar.captionLineHeight);
  const barColumnHeight = F.checkBar.heightMm + F.checkBar.captionGapMm + captionLine;
  const rowInner = Math.max(caveatHeight, barColumnHeight);
  const caveatTop = rowTop + (rowInner - caveatHeight) / 2;
  caveatLines.forEach((line, i) => {
    items.push(
      textItem({
        x: content.x,
        y: caveatTop + i * caveatLine + baselineBelowLineTopMm(F.caveat.sizePt, F.caveat.lineHeight),
        text: line,
        sizePt: F.caveat.sizePt,
        weight: 400,
        color: L.palette.inkMuted,
        part: "rail-full-size-caveat",
      }),
    );
  });
  const barTop = rowTop + (rowInner - barColumnHeight) / 2;
  const barRight = content.x + content.w;
  const checkBar: Rect = { x: barRight - CHECK_BAR_MM, y: barTop, w: CHECK_BAR_MM, h: F.checkBar.heightMm };
  items.push(boxItem({ ...checkBar, fill: L.palette.ink, radiusMm: F.checkBar.radiusMm, part: "check-bar" }));
  // The caption is centred under the bar (the bar is the wider of the two).
  const captionTop = barTop + F.checkBar.heightMm + F.checkBar.captionGapMm;
  items.push(
    textItem({
      x: checkBar.x + checkBar.w / 2,
      y: captionTop + baselineBelowLineTopMm(F.checkBar.captionPt, F.checkBar.captionLineHeight),
      text: caption,
      sizePt: F.checkBar.captionPt,
      weight: 400,
      color: L.palette.inkMuted,
      align: "center",
      part: "check-bar-caption",
    }),
  );
  const ruleY = rowTop + rowInner + F.rowPadBottomMm;
  items.push(
    ruleItem({
      x1: content.x,
      y1: ruleY + F.rowRuleMm / 2,
      x2: content.x + content.w,
      y2: ruleY + F.rowRuleMm / 2,
      widthMm: F.rowRuleMm,
      color: L.palette.ruleFaint,
      part: "rail-full-size-rule",
    }),
  );
  const row: Rect = { x: content.x, y: rowTop, w: content.w, h: ruleY + F.rowRuleMm - rowTop };

  // The plot, at true size, centred across the page. A plot wider than the page is stood against the right edge instead, so the rail
  // (the apex, at the plot's right end) is never the part cut off; only the empty inboard end of the plot runs past the left.
  const bounds = computeRailPlotBounds(output, sharedXAxisMin);
  const mmPerPlotUnit = inchesToMm(1 / SCALE);
  const plotW = bounds.width * mmPerPlotUnit;
  const plotH = bounds.height * mmPerPlotUnit;
  const plotTop = row.y + row.h + F.plotGapAboveMm;
  const plotLeft = plotW > content.w ? content.x + content.w - plotW : content.x + (content.w - plotW) / 2;
  const drawing = drawRailSection(
    output,
    sharedXAxisMin,
    system,
    { x: plotLeft, y: plotTop, w: plotW, h: plotH },
    { fit: "trueScale", part: "full-rail", finishedRail, ghostBands },
  );
  items.push(...drawing.items);
  const plot: Rect = { ...drawing.drawn };

  // The key, centred under the plot: a swatch and a name for every entry, broken into lines to the page's width.
  const entries = buildRailLegend(output, { finishedRail });
  const lines = keyLines(entries, content.w);
  const keyLine = lineHeightMm(F.key.sizePt, F.key.lineHeight);
  const keyBaseline = baselineBelowLineTopMm(F.key.sizePt, F.key.lineHeight);
  const keyTop = plot.y + plot.h + F.keyGapAboveMm;
  let keyBottom = keyTop;
  let keyLeft = content.x + content.w;
  let keyRight = content.x;
  lines.forEach((line, lineIndex) => {
    const lineWidth = line.reduce((sum, entry, i) => sum + keyEntryWidth(entry) + (i > 0 ? F.key.entryGapMm : 0), 0);
    let x = content.x + (content.w - lineWidth) / 2;
    const top = keyTop + lineIndex * (keyLine + F.key.lineGapMm);
    keyLeft = Math.min(keyLeft, x);
    keyRight = Math.max(keyRight, x + lineWidth);
    for (const entry of line) {
      const color = printColor(entry.color);
      if (entry.swatch === "line") {
        const { w, h } = F.key.lineSwatchMm;
        items.push(boxItem({ x, y: top + keyLine / 2 - h / 2, w, h, fill: color, radiusMm: h / 2, part: "rail-full-size-key-swatch" }));
        x += w;
      } else {
        const r = F.key.dotMm / 2;
        items.push({ kind: "path", d: circlePath(x + r, top + keyLine / 2, r), fill: color, part: "rail-full-size-key-swatch" });
        x += F.key.dotMm;
      }
      x += F.key.swatchGapMm;
      items.push(
        textItem({ x, y: top + keyBaseline, text: entry.label, sizePt: F.key.sizePt, weight: 400, color: L.palette.inkMuted, part: "rail-full-size-key-name" }),
      );
      x += textWidthMm(entry.label, F.key.sizePt, 400) + F.key.entryGapMm;
    }
    keyBottom = top + keyLine;
  });
  const key: Rect = lines.length === 0 ? { x: content.x, y: keyTop, w: 0, h: 0 } : { x: keyLeft, y: keyTop, w: keyRight - keyLeft, h: keyBottom - keyTop };

  // The Shaper Assistant mark, centred at the content box's foot under the plot and its key (A1); on a rail too thick to leave
  // room the block and its air shrink together (A2).
  // The block prints at the Overview corner's size (the founder's second look, 2026-12-09), and the air above it with it.
  const block = markBlockFor(input.brandLogo, "row");
  const gap = F.mark.minGapAboveMm * markPrintScale(input.brandLogo);
  const foot = footMarkRect(content, Math.max(plot.y + plot.h, key.y + key.h), block.widthMm, block.heightMm, gap);
  items.push(...markBlockItems({ x: foot.x, y: foot.y }, block, foot.scale, input.brandLogo, L.palette.ink));
  const mark = { x: foot.x, y: foot.y, w: block.widthMm * foot.scale, h: block.heightMm * foot.scale, scale: foot.scale };

  const page: SheetPage = {
    widthMm: F.paper.widthMm,
    heightMm: F.paper.heightMm,
    sheet: { ...content },
    label: railFullSizeHeading(section),
    items,
  };
  const left = Math.min(heading.x, plot.x, key.w === 0 ? Infinity : key.x, mark.x);
  const right = Math.max(heading.x + heading.w, checkBar.x + checkBar.w, plot.x + plot.w, key.x + key.w, mark.x + mark.w);
  const bottom = Math.max(heading.y + heading.h, row.y + row.h, plot.y + plot.h, key.y + key.h, mark.y + mark.h);
  return {
    page,
    content,
    heading,
    row,
    checkBar,
    plot,
    key,
    mark,
    overrun: { left: content.x - left, right: right - (content.x + content.w), bottom: bottom - (content.y + content.h) },
    mmPerPlotUnit,
  };
}

/** The full-sized rail's printout: one landscape page, saved as `<section>-rail-full-size.pdf`. */
export function buildRailFullSizeSheet(input: RailFullSizeInput): SheetDoc {
  const { page } = railFullSizeFrame(input);
  return { title: railFullSizeHeading(input.section), fileName: `${input.section}-rail-full-size.pdf`, pages: [page] };
}
