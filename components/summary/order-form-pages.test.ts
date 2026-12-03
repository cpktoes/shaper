import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * SUMMARY's screen (quick 261202-v6c, plan 07) — what the old sheets' own source-contract tests promised about the controls
 * under the paper, carried over to the new screen. Read the real source, strip comments, assert the structure (there is no DOM
 * in this vitest config); the browser proofs are `e2e/summary-print-pdf.spec.ts` and `e2e/board-lock-screens.spec.ts`.
 */

function read(path: string): string {
  return readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
}

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (match) => match.replace(/[^\n]/g, " "))
    .split("\n")
    .map((line) => line.replace(/(^|\s)\/\/.*$/, "$1"))
    .join("\n");
}

const SOURCE = stripComments(read("components/summary/order-form-pages.tsx"));

describe("SUMMARY's page stack", () => {
  it("is the description's pages as SVG, one under the other, each at most the 880-dot design width", () => {
    expect(SOURCE).toMatch(/buildOrderFormSheets\(input\)/);
    expect(SOURCE).toMatch(/<SheetPageSvg\b/);
    expect(SOURCE).toMatch(/w-full max-w-\[880px\]/);
    expect(read("components/print-sheets/sheet-page-svg.tsx")).toMatch(/SHEET_PAGE_MAX_WIDTH_PX = 880/);
  });

  it("keeps the scroller's hook and the desk colour the browser tests and the footer look for", () => {
    expect(SOURCE).toMatch(/data-order-form-page\b/);
    expect(SOURCE).toMatch(/bg-surf-ground/);
  });

  it("the pages are pictures: the page component builds no button, box or link of its own", () => {
    const page = stripComments(read("components/print-sheets/sheet-page-svg.tsx"));
    expect(page).not.toMatch(/<(button|input|select|textarea)\b/);
    expect(page).not.toMatch(/\bonClick=/);
  });
});

describe("the controls under the pages", () => {
  it("print the PDF through the app's one print path, opening the tab inside the tap before anything is awaited", () => {
    const print = SOURCE.slice(SOURCE.indexOf("async function print()"), SOURCE.indexOf("return (", SOURCE.indexOf("async function print()")));
    expect(print.indexOf("openPrintTab()")).toBeGreaterThan(-1);
    expect(print.indexOf("openPrintTab()")).toBeLessThan(print.indexOf("await"));
    expect(print).toMatch(/await printOrderFormPdf\(doc, tab\)/);
    // A failure closes the tab it opened and says so in one short line.
    expect(print).toMatch(/tab\.close\(\)/);
    expect(print).toMatch(/setFailed\(/);
    expect(SOURCE).toMatch(/preparing \? "Preparing…" : "Print Order Form"/);
    expect(SOURCE).toMatch(/role="alert"/);
  });

  it("Print Order Form and the Include tick keep working on a locked board, and Print Template sits beside them", () => {
    const button = SOURCE.slice(SOURCE.indexOf("<Button", SOURCE.indexOf("onClick={print}") - 400), SOURCE.indexOf("</Button>"));
    expect(button).toMatch(/data-lock-exempt/);
    expect(SOURCE).toMatch(/<ExportPreviewDialog/);
    const tick = SOURCE.slice(SOURCE.indexOf("<Checkbox"), SOURCE.indexOf("/>", SOURCE.indexOf("<Checkbox")));
    expect(tick).toMatch(/data-lock-exempt/);
  });

  it("the mirrored tick reads and writes the shared preference TEMPLATE writes, and is labelled the same", () => {
    expect(SOURCE).toMatch(/usePrintRailInstructions\(\)/);
    expect(SOURCE).toMatch(/checked=\{printRailInstructions\}/);
    expect(SOURCE).toMatch(/setPrintRailInstructions\(!printRailInstructions\)/);
    expect(SOURCE).toContain("Include Rail Band Instructions in Print");
  });

  it("the nine line ticks are the RAILS tab's own set, shown only while the instructions page is ticked", () => {
    expect(SOURCE).toMatch(/\{printRailInstructions && \(/);
    expect(SOURCE).toMatch(/<RailLegendTicks\b/);
    expect(SOURCE).not.toMatch(/useState<[^>]*Set</);
  });

  it("cannot break the phone row: it wraps and centres, and the ticks always take their own line", () => {
    expect(SOURCE).toMatch(/mt-4 flex flex-none flex-wrap items-center justify-center gap-3/);
    expect(SOURCE).toMatch(/flex w-full flex-wrap items-center justify-center/);
  });

  it("says what comes off the printer from the pages themselves, so it cannot disagree with the stack", () => {
    expect(SOURCE).toMatch(/doc\.pages\.length - orderFormSheetCount\(0, printRailInstructions\)/);
    expect(SOURCE).toMatch(/printHint\(printRailInstructions, bottomSheets\)/);
  });

  it("end with Back to FINS and the footer, the footer holding the phone's bottom room", () => {
    expect(SOURCE.indexOf("<StepNav")).toBeGreaterThan(SOURCE.indexOf("<RailLegendTicks"));
    expect(SOURCE.indexOf("<SiteFooter")).toBeGreaterThan(SOURCE.indexOf("<StepNav"));
    expect(SOURCE).toMatch(/max-shell:pb-\[calc\(2\.3125rem\+env\(safe-area-inset-bottom\)\)\]/);
  });
});

describe("the Board Name box (P-11)", () => {
  it("is a labelled text box bound to the store's name, with the old placeholder", () => {
    expect(SOURCE).toMatch(/Board Name\s*<Input/);
    expect(SOURCE).toMatch(/value=\{boardName\}/);
    expect(SOURCE).toMatch(/setBoardName\(event\.target\.value\)/);
    expect(SOURCE).toMatch(/placeholder=\{BOARD_NAME_PLACEHOLDER\}/);
    expect(read("components/print-sheets/order-form-words.ts")).toContain('BOARD_NAME_PLACEHOLDER = "Name this board"');
  });

  it("is read-only and dimmed on a locked board", () => {
    expect(SOURCE).toMatch(/readOnly=\{locked\}/);
    expect(SOURCE).toMatch(/locked && "opacity-40"/);
    expect(SOURCE).toMatch(/useControlsLocked\(\)/);
  });

  it("is a plain text input: the name reaches the pages only as React text, never as markup", () => {
    expect(SOURCE).not.toMatch(/dangerouslySetInnerHTML|innerHTML/);
    expect(stripComments(read("components/print-sheets/sheet-page-svg.tsx"))).not.toMatch(/dangerouslySetInnerHTML|innerHTML/);
  });
});

describe("the old sheets are gone, and nothing remains that is a second copy of the layout", () => {
  it("SUMMARY's page renders the new pages and imports no stylesheet of its own", () => {
    const page = stripComments(read("app/design/summary/page.tsx"));
    expect(page).toMatch(/<OrderFormPages\s*\/>/);
    expect(page).not.toMatch(/\.css["']/);
  });
});
