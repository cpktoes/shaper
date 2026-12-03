import { describe, expect, it } from "vitest";
import { orderFormInput } from "./__fixtures__/order-form-inputs";
import { sheetFontsFromDisk } from "./__fixtures__/sheet-fonts-from-disk";
import { buildOrderFormSheets } from "./order-form-sheets";
import { renderSheetDoc } from "./sheet-pdf";
import type { SheetDoc } from "./sheet-page";

const fonts = sheetFontsFromDisk();

/** The PDF's bytes as text, which is enough to see its page boxes, font files, links and title. */
function pdfText(doc: SheetDoc): string {
  return Buffer.from(renderSheetDoc(doc, fonts).output("arraybuffer")).toString("latin1");
}

describe("renderSheetDoc: pages 1 and 2 for the Shortboard", () => {
  const doc = buildOrderFormSheets(orderFormInput({ boardName: "Daily Driver" }));
  const text = pdfText(doc);

  it("is a PDF with two pages", () => {
    expect(text.startsWith("%PDF-")).toBe(true);
    expect(text.match(/\/Type\s*\/Page\b(?!s)/g)).toHaveLength(2);
  });

  it("is A4's width by Letter's height: 595.28 x 792 points", () => {
    const box = text.match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/);
    expect(box).not.toBeNull();
    expect(Number(box![1])).toBeCloseTo(595.28, 2);
    expect(Number(box![2])).toBeCloseTo(792, 2);
  });

  it("carries Inter's letters inside the file (a FontFile2 for each weight used)", () => {
    expect(text.match(/\/FontFile2/g)!.length).toBeGreaterThanOrEqual(3);
    for (const name of ["Inter-Bold", "Inter-ExtraBold", "Inter-Regular"]) expect(text).toContain(name);
  });

  it("has one link on each page, each to the site address", () => {
    expect(text.match(/\/Subtype\s*\/Link/g)).toHaveLength(2);
    expect(text.match(/\/URI\s*\(([^)]*)\)/g)).toEqual(["/URI (https://www.ShaperAssistant.com)", "/URI (https://www.ShaperAssistant.com)"]);
  });

  it("carries the title", () => {
    expect(text).toContain(`/Title (${doc.title})`);
  });
});
