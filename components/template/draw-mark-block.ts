/**
 * Draws the Shaper Assistant mark with jsPDF on the four template sheets (quick 261209-keo): the QR code that opens
 * www.shaperassistant.com, the shaperassistant.com wordmark — or a premium shaper's logo in its place — and the line
 * "Designed and printed with www.ShaperAssistant.com". Where the block goes and how its parts sit inside it are decided in
 * `lib/geometry/print-mark.ts` (`markBlockFor` sizes it); this file only puts ink on the page.
 *
 * All ink is pure black, the template sheets' own. The QR is one path of rectangles filled once, so no hairline seam shows
 * between its squares; the wordmark is one even-odd path, so the holes in its letters stay open. A logo the PDF cannot read is
 * left off and the line and the QR still print (as the order form does, Phase 19's IN-05).
 */

import type jsPDF from "jspdf";
import type { BrandLogo } from "@/lib/brand-preference";
import type { MarkBlockLayout } from "@/lib/geometry/print-mark";
import { MARK_CREDIT_LINE, MARK_LINE_FONT_SIZE_PT } from "@/lib/geometry/template";
import { shaperQrDarkRuns } from "@/lib/site/shaper-qr";
import { WORDMARK_PATH, WORDMARK_WIDTH } from "@/components/wordmark-path";
import type { SheetPathCommand } from "@/components/print-sheets/sheet-page";
import { parsePath } from "@/components/print-sheets/sheet-path";

/** jsPDF's path operations for the page description's path commands. */
function pathOps(d: readonly SheetPathCommand[]): { op: string; c: number[] }[] {
  return d.map((command) => {
    switch (command.op) {
      case "M":
        return { op: "m", c: [command.x, command.y] };
      case "L":
        return { op: "l", c: [command.x, command.y] };
      case "C":
        return { op: "c", c: [command.x1, command.y1, command.x2, command.y2, command.x, command.y] };
      case "Z":
        return { op: "h", c: [] };
    }
  });
}

/** What the block printed in the logo's place: our wordmark, the shaper's logo, or nothing because the logo would not read. */
export type MarkBlockDrawn = "wordmark" | "logo" | "logo-left-off";

/**
 * The block with its top-left corner at `origin` (page millimetres), every part scaled by `scale` (1 on the cut-out sheets;
 * smaller in the Overview's corner). Always upright. Leaves the fill colour black and the font Helvetica at the line's size.
 */
export function drawMarkBlock(
  doc: jsPDF,
  origin: { x: number; y: number },
  block: MarkBlockLayout,
  options: { brandLogo: BrandLogo | null; scale: number },
): MarkBlockDrawn {
  const { brandLogo, scale } = options;
  const px = (u: number) => origin.x + u * scale;
  const py = (v: number) => origin.y + v * scale;
  doc.setFillColor(0, 0, 0);
  doc.setTextColor(0);

  // The QR code: one rectangle per run of dark squares, all in one path, filled once (nonzero).
  const { qr } = block;
  const square = qr.moduleMm;
  const qrOps: { op: string; c: number[] }[] = [];
  for (const run of shaperQrDarkRuns()) {
    const x0 = px(qr.x + (qr.quiet + run.col) * square);
    const x1 = px(qr.x + (qr.quiet + run.col + run.length) * square);
    const y0 = py(qr.y + (qr.quiet + run.row) * square);
    const y1 = py(qr.y + (qr.quiet + run.row + 1) * square);
    qrOps.push({ op: "m", c: [x0, y0] }, { op: "l", c: [x1, y0] }, { op: "l", c: [x1, y1] }, { op: "l", c: [x0, y1] }, { op: "h", c: [] });
  }
  doc.path(qrOps);
  doc.fill();

  // The wordmark, or the shaper's logo in its place.
  const { logo } = block;
  let drawn: MarkBlockDrawn;
  if (brandLogo === null) {
    const s = (logo.w * scale) / WORDMARK_WIDTH;
    doc.path(pathOps(parsePath(WORDMARK_PATH, { scaleX: s, scaleY: s, offsetX: px(logo.x), offsetY: py(logo.y) })));
    doc.fillEvenOdd();
    drawn = "wordmark";
  } else {
    try {
      doc.addImage(brandLogo.src, "PNG", px(logo.x), py(logo.y), logo.w * scale, logo.h * scale);
      drawn = "logo";
    } catch {
      drawn = "logo-left-off";
    }
  }

  // The credit line.
  doc.setFont("helvetica", "normal");
  doc.setFontSize(MARK_LINE_FONT_SIZE_PT * scale);
  doc.text(MARK_CREDIT_LINE, px(block.line.x), py(block.line.baselineY));
  return drawn;
}
