import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { orderFormInput } from "./__fixtures__/order-form-inputs";
import { sheetFontsFromDisk } from "./__fixtures__/sheet-fonts-from-disk";
import { sheetImagesFromDisk } from "./__fixtures__/sheet-images-from-disk";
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

/** Every compressed stream in a PDF, opened and joined: the page contents' own drawing operators. */
function pdfContents(doc: SheetDoc): string {
  const bytes = Buffer.from(renderSheetDoc(doc, fonts).output("arraybuffer"));
  const raw = bytes.toString("latin1");
  const out: string[] = [];
  for (const match of raw.matchAll(/stream\r?\n/g)) {
    const start = (match.index ?? 0) + match[0].length;
    const end = raw.indexOf("endstream", start);
    try {
      out.push(inflateSync(bytes.subarray(start, end)).toString("latin1"));
    } catch {
      // A font file or a stream that is not deflated: not a page's contents.
    }
  }
  return out.join("\n");
}

describe("renderSheetDoc: the Bottom Contours pages", () => {
  const doc = buildOrderFormSheets(orderFormInput({ boardName: "Daily Driver", bottomPicks: { center: "Deep Single Concave" } }));
  const text = pdfText(doc);

  it("is three pages: the order form, the reference and the Bottom Contours sheet", () => {
    expect(text.match(/\/Type\s*\/Page\b(?!s)/g)).toHaveLength(3);
    expect(doc.pages[2].label).toContain("Bottom Contours");
  });

  it("clips the shade and lines to the board's own outline, and washes each level of shade at its own strength", () => {
    const contents = pdfContents(doc);
    // A clip to a path: a closed shape's operators, then W n (clip, no paint), inside a saved state.
    expect(contents).toMatch(/h\s+W\s+n/);
    // The shade's strength, set through a graphics state (one per level of shade).
    expect(text).toContain("/ca 0.04");
  });

  it("has one link on each page, three in all", () => {
    expect(text.match(/\/Subtype\s*\/Link/g)).toHaveLength(3);
  });
});

describe("renderSheetDoc: the Rail Band Instructions page", () => {
  const doc = buildOrderFormSheets(orderFormInput({ boardName: "Daily Driver", printRailInstructions: true }));
  const images = sheetImagesFromDisk(doc);
  const bytes = Buffer.from(renderSheetDoc(doc, fonts, images).output("arraybuffer"));
  const text = bytes.toString("latin1");

  it("is three pages, the instructions last, with one link on each", () => {
    expect(text.match(/\/Type\s*\/Page\b(?!s)/g)).toHaveLength(3);
    expect(doc.pages[2].label).toContain("Rail Band Reference");
    expect(text.match(/\/Subtype\s*\/Link/g)).toHaveLength(3);
  });

  it("carries the plan view's picture inside the file, once", () => {
    expect(text.match(/\/Subtype\s*\/Image/g)?.filter(Boolean).length).toBeGreaterThanOrEqual(1);
    // The picture is named by its address, so a picture drawn twice would still be stored once.
    expect(Object.keys(images)).toEqual(["/rail-bands-plan-bg.png"]);
  });

  it("a page that names a picture which was not loaded stops with a plain message, never a silent blank", () => {
    expect(() => renderSheetDoc(doc, fonts)).toThrow(/rail-bands-plan-bg\.png/);
  });

  it("the three pages without the instructions need no pictures", () => {
    const plain = buildOrderFormSheets(orderFormInput({ boardName: "Daily Driver" }));
    expect(() => renderSheetDoc(plain, fonts)).not.toThrow();
    expect(Buffer.from(renderSheetDoc(plain, fonts).output("arraybuffer")).toString("latin1")).not.toMatch(/\/Subtype\s*\/Image/);
  });
});
