/**
 * Draws a page description into a PDF with jsPDF — the printed artist.
 *
 * It reads a `SheetDoc` (`sheet-page.ts`) and does nothing else: no layout, no board, no words. Text is set in Inter,
 * embedded in the file from the four committed TrueType files (`public/fonts/sheet/`, handed in as base64 by
 * `sheet-fonts.ts` in the browser or read from disk in tests), so the page looks the same on every printer and phone.
 *
 * Text is always placed left-aligned at a position worked out here from the same letter widths the description was measured
 * with (`sheet-text.ts`), so right-aligned and centred runs land where the screen's drawing puts them. Each linked run gets
 * one link annotation over it.
 */
import jsPDF, { GState } from "jspdf";
import type { SheetDoc, SheetItem, SheetPage, SheetPathCommand, SheetWeight } from "./sheet-page";
import { ascentMm, descentMm, pointsToMm, textWidthMm } from "./sheet-text";

/** The four Inter TrueType files, each as base64, by weight. */
export type SheetFontFiles = Record<SheetWeight, string>;

/** The picture files a page draws (an `image` item), each as base64, by the address the item names. */
export type SheetImageFiles = Record<string, string>;

/**
 * The one plain line a shaper sees when a picture cannot be put on the printout (a file that will not load, or a picture
 * that never reached the PDF). Never a message carrying a logo's data URL, which can run to half a million characters.
 */
export const SHEET_PICTURES_FAILED = "The order form's pictures could not be loaded. Check your connection and try again.";

const FAMILY: Record<SheetWeight, { file: string; name: string }> = {
  400: { file: "Inter-Regular.ttf", name: "Inter-Regular" },
  500: { file: "Inter-Medium.ttf", name: "Inter-Medium" },
  700: { file: "Inter-Bold.ttf", name: "Inter-Bold" },
  800: { file: "Inter-ExtraBold.ttf", name: "Inter-ExtraBold" },
};

export const SHEET_FONT_WEIGHTS: readonly SheetWeight[] = [400, 500, 700, 800];

/** The file name of each weight's TrueType file, under `/fonts/sheet/`. */
export function sheetFontFileName(weight: SheetWeight): string {
  return FAMILY[weight].file;
}

type TextItem = Extract<SheetItem, { kind: "text" }>;

/** Where a run starts along its direction, given its alignment and measured width. */
function startOf(anchor: number, width: number, align: TextItem["align"], rotated: boolean): number {
  // Upright text runs left to right, so a right-aligned run starts `width` before its anchor. Rotated text runs UP the
  // page: its start is below the anchor, so the sign flips.
  const back = align === "right" ? width : align === "center" ? width / 2 : 0;
  return rotated ? anchor + back : anchor - back;
}

function drawText(pdf: jsPDF, item: TextItem): void {
  if (item.text.length === 0) return;
  const width = textWidthMm(item.text, item.sizePt, item.weight, item.letterSpacingEm);
  pdf.setFont(FAMILY[item.weight].name, "normal");
  pdf.setFontSize(item.sizePt);
  pdf.setTextColor(item.color);
  const charSpace = item.letterSpacingEm ? pointsToMm(item.sizePt * item.letterSpacingEm) : 0;
  const options = charSpace ? { charSpace } : {};
  if (item.rotate === -90) {
    const startY = startOf(item.y, width, item.align, true);
    pdf.text(item.text, item.x, startY, { ...options, angle: 90 });
    return;
  }
  const x = startOf(item.x, width, item.align, false);
  pdf.text(item.text, x, item.y, options);
  if (item.link) {
    const top = item.y - ascentMm(item.sizePt, item.weight);
    pdf.link(x, top, width, ascentMm(item.sizePt, item.weight) + descentMm(item.sizePt, item.weight), { url: item.link });
  }
}

function setStroke(pdf: jsPDF, widthMm: number, color: string, dash: number[] | undefined, cap?: string, join?: string): void {
  pdf.setDrawColor(color);
  pdf.setLineWidth(widthMm);
  pdf.setLineDashPattern(dash ?? [], 0);
  pdf.setLineCap(cap === "round" ? "round" : "butt");
  pdf.setLineJoin(join === "round" ? "round" : "miter");
}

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

function drawItem(pdf: jsPDF, item: SheetItem, images: SheetImageFiles): void {
  switch (item.kind) {
    case "text":
      drawText(pdf, item);
      return;
    case "line":
      setStroke(pdf, item.widthMm, item.color, item.dash, item.cap);
      pdf.line(item.x1, item.y1, item.x2, item.y2);
      return;
    case "rect": {
      const stroked = item.stroke !== undefined && (item.strokeMm ?? 0) > 0;
      const filled = item.fill !== undefined;
      if (!stroked && !filled) return;
      if (filled) pdf.setFillColor(item.fill as string);
      if (stroked) setStroke(pdf, item.strokeMm as number, item.stroke as string, undefined);
      const style = filled && stroked ? "FD" : filled ? "F" : "S";
      if (item.radiusMm) pdf.roundedRect(item.x, item.y, item.w, item.h, item.radiusMm, item.radiusMm, style);
      else pdf.rect(item.x, item.y, item.w, item.h, style);
      return;
    }
    case "path": {
      const stroked = item.stroke !== undefined && (item.strokeMm ?? 0) > 0;
      const filled = item.fill !== undefined;
      if (!stroked && !filled) return;
      if (filled) pdf.setFillColor(item.fill as string);
      if (stroked) setStroke(pdf, item.strokeMm as number, item.stroke as string, item.dash, item.cap, item.join);
      pdf.path(pathOps(item.d));
      const evenOdd = item.fillRule === "evenodd";
      if (filled && stroked) {
        if (evenOdd) pdf.fillStrokeEvenOdd();
        else pdf.fillStroke();
      } else if (filled) {
        if (evenOdd) pdf.fillEvenOdd();
        else pdf.fill();
      } else {
        pdf.stroke();
      }
      return;
    }
    case "image": {
      const file = images[item.src];
      const inline = item.src.startsWith("data:");
      if (file === undefined) {
        // A shaper's logo is never named in the message: it is its whole data URL.
        throw new Error(inline ? SHEET_PICTURES_FAILED : `The picture ${item.src} was not loaded for the PDF.`);
      }
      // The address doubles as the picture's name in the file, so a picture used on several pages is stored once.
      try {
        pdf.addImage(`data:image/png;base64,${file}`, "PNG", item.x, item.y, item.w, item.h, item.src);
      } catch (error) {
        // A shaper's logo whose picture will not decode is left off and the brand lines still print, exactly as SUMMARY's
        // screen draws nothing for a picture the browser cannot read (code review IN-05); a file picture still stops the print.
        if (inline) return;
        throw error;
      }
      return;
    }
    case "group": {
      pdf.saveGraphicsState();
      if (item.clip) {
        pdf.rect(item.clip.x, item.clip.y, item.clip.w, item.clip.h, null);
        pdf.clip();
        pdf.discardPath();
      }
      if (item.clipPath) {
        pdf.path(pathOps(item.clipPath));
        pdf.clip();
        pdf.discardPath();
      }
      if (item.opacity !== undefined) pdf.setGState(new GState({ opacity: item.opacity, "stroke-opacity": item.opacity }));
      for (const child of item.items) drawItem(pdf, child, images);
      pdf.restoreGraphicsState();
      return;
    }
  }
}

function drawPage(pdf: jsPDF, page: SheetPage, images: SheetImageFiles): void {
  for (const item of page.items) drawItem(pdf, item, images);
}

/**
 * A `SheetDoc` drawn with jsPDF: one PDF page per description page, each at its own size, Inter embedded. `images` holds the
 * picture files an `image` item names (none of today's pages but the Rail Band Instructions draws one); an item whose file is
 * missing is an error, never a silent blank. A premium shaper's logo the PDF cannot read is left off rather than failing the
 * print (code review IN-05).
 */
export function renderSheetDoc(doc: SheetDoc, fonts: SheetFontFiles, images: SheetImageFiles = {}): jsPDF {
  const first = doc.pages[0];
  if (!first) throw new Error("There is nothing to print.");
  // A sideways page (the full-sized rail) must say so up front: jsPDF turns a wide page back upright when told "portrait".
  const pdf = new jsPDF({
    unit: "mm",
    format: [first.widthMm, first.heightMm],
    orientation: first.widthMm > first.heightMm ? "landscape" : "portrait",
    compress: true,
  });
  for (const weight of SHEET_FONT_WEIGHTS) {
    const { file, name } = FAMILY[weight];
    pdf.addFileToVFS(file, fonts[weight]);
    pdf.addFont(file, name, "normal");
  }
  pdf.setDocumentProperties({ title: doc.title });
  doc.pages.forEach((page, index) => {
    if (index > 0) pdf.addPage([page.widthMm, page.heightMm], page.widthMm > page.heightMm ? "landscape" : "portrait");
    drawPage(pdf, page, images);
  });
  return pdf;
}
