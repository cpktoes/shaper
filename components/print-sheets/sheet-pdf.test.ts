import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { orderFormInput } from "./__fixtures__/order-form-inputs";
import { sheetFontsFromDisk } from "./__fixtures__/sheet-fonts-from-disk";
import { sheetImagesFromDisk } from "./__fixtures__/sheet-images-from-disk";
import { brandFixtureLogo } from "@/lib/brand/__fixtures__/brand-fixture-logos";
import { pngBytes } from "@/lib/brand/__fixtures__/png-bytes";
import { BRAND_LOGO_PREFIX, parseStoredLogo } from "@/lib/brand-preference";
import { SALT_LINE_LINES } from "@/lib/brand/brand-stand-in";
import { buildOrderFormSheets } from "./order-form-sheets";
import { loadSheetImages } from "./sheet-images";
import { renderSheetDoc, SHEET_PICTURES_FAILED } from "./sheet-pdf";
import { flattenItems, type SheetDoc } from "./sheet-page";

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

describe("renderSheetDoc: a premium shaper's logo on page 1 (Phase 19)", () => {
  const logo = brandFixtureLogo("wide");
  const brand = { logo, layout: "top" as const, lines: SALT_LINE_LINES };
  const doc = buildOrderFormSheets(orderFormInput({ boardName: "Daily Driver", brand }));
  const images = sheetImagesFromDisk(doc);
  const text = Buffer.from(renderSheetDoc(doc, fonts, images).output("arraybuffer")).toString("latin1");

  it("reads the logo straight from its data URL, never from a file", () => {
    expect(Object.keys(images)).toEqual([logo.src]);
    expect(images[logo.src]).toBe(logo.src.slice("data:image/png;base64,".length));
  });

  it("carries the logo once, with its see-through background kept (an SMask)", () => {
    expect(text.match(/\/SMask/g)).toHaveLength(1);
    // The picture and its transparency mask: two image objects, stored once.
    expect(text.match(/\/Subtype\s*\/Image/g)).toHaveLength(2);
    // The data URL itself is never written into the file as a name.
    expect(text).not.toContain("data:image/png;base64");
  });

  it("a logo the PDF was not handed stops the print with the plain line, never the data URL", () => {
    let message = "";
    try {
      renderSheetDoc(doc, fonts, {});
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toBe(SHEET_PICTURES_FAILED);
    expect(message).not.toContain("data:");
  });

  it("a logo the PDF cannot read is left off and the page still prints (code review IN-05)", () => {
    const bad = Buffer.from(renderSheetDoc(doc, fonts, { [logo.src]: "bm90IGEgcG5n" }).output("arraybuffer")).toString("latin1");
    expect(bad.startsWith("%PDF-")).toBe(true);
    expect(bad).not.toMatch(/\/Subtype\s*\/Image/);
  });

  it("loadSheetImages hands the logo over from its own address, with no fetch", async () => {
    const loaded = await loadSheetImages(doc);
    expect(loaded).toEqual(images);
  });
});

describe("renderSheetDoc: the shaper's logo on every page with a strip, stored once (Phase 19, T-19-17)", () => {
  const logo = brandFixtureLogo("wide");
  const brand = { logo, layout: "top" as const, lines: SALT_LINE_LINES };
  const input = {
    boardName: "Every Page",
    printRailInstructions: true,
    bottomPicks: { nose: "Teardrop Nose Concave", center: "Early Double Concave", tail: "Spiral Vee", channels: 8 },
  } as const;
  const doc = buildOrderFormSheets(orderFormInput({ ...input, brand }));
  const freeDoc = buildOrderFormSheets(orderFormInput(input));
  const images = sheetImagesFromDisk(doc);
  const text = Buffer.from(renderSheetDoc(doc, fonts, images).output("arraybuffer")).toString("latin1");
  const freeText = Buffer.from(renderSheetDoc(freeDoc, fonts, sheetImagesFromDisk(freeDoc)).output("arraybuffer")).toString("latin1");
  const drawsLogo = doc.pages.filter((page) => JSON.stringify(page.items).includes(logo.src)).length;

  it("draws the logo on page 1, page 2 and every Bottom Contours sheet", () => {
    expect(doc.pages.length).toBeGreaterThanOrEqual(4);
    expect(drawsLogo).toBe(doc.pages.length - 1);
  });

  it("stores the picture and its see-through mask once, however many pages draw it", () => {
    expect(Object.keys(images).filter((src) => src === logo.src)).toHaveLength(1);
    expect(text.match(/\/SMask/g)).toHaveLength(1 + (freeText.match(/\/SMask/g)?.length ?? 0));
    // The logo and its mask: two image objects more than the free sheet's, not two per page.
    expect(text.match(/\/Subtype\s*\/Image/g)).toHaveLength(2 + (freeText.match(/\/Subtype\s*\/Image/g)?.length ?? 0));
  });

  it("still has exactly one link on each page", () => {
    expect(text.match(/\/Type\s*\/Page\b(?!s)/g)).toHaveLength(doc.pages.length);
    expect(text.match(/\/Subtype\s*\/Link/g)).toHaveLength(doc.pages.length);
  });
});

describe("renderSheetDoc: a stored logo whose picture will not decode (code review IN-05)", () => {
  const real = pngBytes(64, 32, () => [12, 84, 92, 255]);
  const bytes = Buffer.concat([real.subarray(0, 33), Buffer.from("not a picture, only words. ".repeat(40), "latin1")]);
  const logo = { src: BRAND_LOGO_PREFIX + bytes.toString("base64"), width: 64, height: 32 };
  const brand = { logo, layout: "top" as const, lines: SALT_LINE_LINES };
  const count = (text: string, pattern: RegExp) => text.match(pattern)?.length ?? 0;
  const bytesOf = (doc: SheetDoc) =>
    Buffer.from(renderSheetDoc(doc, fonts, sheetImagesFromDisk(doc)).output("arraybuffer")).toString("latin1");

  it("passes the server's check: its signature and header are a real PNG's", () => {
    expect(parseStoredLogo(logo.src, 64, 32)).toEqual(logo);
  });

  it("prints every page with the brand lines and no picture, never the pictures-failed line", () => {
    const doc = buildOrderFormSheets(orderFormInput({ boardName: "Daily Driver", brand }));
    const text = bytesOf(doc);
    expect(count(text, /\/Type\s*\/Page\b(?!s)/g)).toBe(doc.pages.length);
    expect(count(text, /\/Subtype\s*\/Link/g)).toBe(doc.pages.length);
    expect(text).not.toMatch(/\/Subtype\s*\/Image/);
    // What the screen draws is unchanged: the brand's name and its logo picture are still on page 1.
    const items = flattenItems(doc.pages[0].items);
    expect(items.some((item) => item.kind === "text" && item.part === "brand-name")).toBe(true);
    expect(items.some((item) => item.kind === "image" && item.part === "brand-logo")).toBe(true);
  });

  it("with the instructions and Bottom Contours pages too, only the logo is left off", () => {
    const input = {
      boardName: "Daily Driver",
      printRailInstructions: true,
      bottomPicks: { nose: "Teardrop Nose Concave", center: "Early Double Concave", tail: "Spiral Vee", channels: 8 },
    } as const;
    const doc = buildOrderFormSheets(orderFormInput({ ...input, brand }));
    const plain = buildOrderFormSheets(orderFormInput(input));
    const withBrand = count(bytesOf(doc), /\/Subtype\s*\/Image/g);
    expect(withBrand).toBe(count(bytesOf(plain), /\/Subtype\s*\/Image/g));
    expect(withBrand).toBeGreaterThan(0);
  }, 60_000);

  it("a picture file the PDF cannot read still stops the print", () => {
    const doc = buildOrderFormSheets(orderFormInput({ boardName: "Daily Driver", printRailInstructions: true }));
    expect(() => renderSheetDoc(doc, fonts, { "/rail-bands-plan-bg.png": "bm90IGEgcG5n" })).toThrow();
  });
});
