/**
 * The Shaper Assistant mark as page-description items (quick 261209-keo), for the pages drawn from one description — the
 * full-sized rail page. The same block `drawMarkBlock` puts on the four template sheets with jsPDF: the QR code that opens
 * www.shaperassistant.com, the shaperassistant.com wordmark (or a premium shaper's logo in its place) and the line
 * "Designed and printed with www.ShaperAssistant.com". Where its parts sit is `markBlockFor` / `markBlockLayout`'s.
 *
 * A logo the PDF cannot read is left off by `sheet-pdf.ts`'s own rule for pictures (Phase 19's IN-05); the line and QR print.
 */

import type { BrandLogo } from "@/lib/brand-preference";
import type { MarkBlockLayout } from "@/lib/geometry/print-mark";
import { MARK_CREDIT_LINE, MARK_LINE_FONT_SIZE_PT } from "@/lib/geometry/template";
import { shaperQrDarkRuns } from "@/lib/site/shaper-qr";
import { WORDMARK_PATH, WORDMARK_WIDTH } from "@/components/wordmark-path";
import { textItem, type SheetItem, type SheetPathCommand } from "../sheet-page";
import { parsePath } from "../sheet-path";

/**
 * The block with its top-left corner at `origin` (page millimetres), every part scaled by `scale`, in `ink`. Parts:
 * `mark-qr`, `mark-wordmark` or `mark-logo`, `mark-line`.
 */
export function markBlockItems(
  origin: { x: number; y: number },
  block: MarkBlockLayout,
  scale: number,
  brandLogo: BrandLogo | null,
  ink: string,
): SheetItem[] {
  const px = (u: number) => origin.x + u * scale;
  const py = (v: number) => origin.y + v * scale;
  const items: SheetItem[] = [];

  // The QR code: one rectangle per run of dark squares, all in one path, so no seam shows between squares.
  const { qr } = block;
  const d: SheetPathCommand[] = [];
  for (const run of shaperQrDarkRuns()) {
    const x0 = px(qr.x + (qr.quiet + run.col) * qr.moduleMm);
    const x1 = px(qr.x + (qr.quiet + run.col + run.length) * qr.moduleMm);
    const y0 = py(qr.y + (qr.quiet + run.row) * qr.moduleMm);
    const y1 = py(qr.y + (qr.quiet + run.row + 1) * qr.moduleMm);
    d.push({ op: "M", x: x0, y: y0 }, { op: "L", x: x1, y: y0 }, { op: "L", x: x1, y: y1 }, { op: "L", x: x0, y: y1 }, { op: "Z" });
  }
  items.push({ kind: "path", d, fill: ink, part: "mark-qr" });

  // The wordmark, or the shaper's logo in its place.
  const { logo } = block;
  if (!brandLogo) {
    const s = (logo.w * scale) / WORDMARK_WIDTH;
    items.push({
      kind: "path",
      d: parsePath(WORDMARK_PATH, { scaleX: s, scaleY: s, offsetX: px(logo.x), offsetY: py(logo.y) }),
      fill: ink,
      fillRule: "evenodd",
      part: "mark-wordmark",
    });
  } else {
    items.push({ kind: "image", src: brandLogo.src, x: px(logo.x), y: py(logo.y), w: logo.w * scale, h: logo.h * scale, part: "mark-logo" });
  }

  // The credit line.
  items.push(
    textItem({
      x: px(block.line.x),
      y: py(block.line.baselineY),
      text: MARK_CREDIT_LINE,
      sizePt: MARK_LINE_FONT_SIZE_PT * scale,
      weight: 400,
      color: ink,
      part: "mark-line",
    }),
  );
  return items;
}
