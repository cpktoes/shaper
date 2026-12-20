import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Nothing prints through the browser's own print call any more (quick 261202-v6c).
 *
 * Why it matters: an iPhone Home Screen web app silently ignores the page's own `window.print()`, which is exactly how the
 * order form's Print button came to do nothing there. Every printed sheet is now a PDF built in the browser and handed to
 * the app's one print path (`components/template/print-pdf.ts`): an invisible frame that prints itself in Chrome, Firefox and
 * Edge on a computer, a new tab in desktop Safari and on an iPhone or iPad, a download on Android (quick 261218-vwe). In
 * desktop Safari the PDF's tab is then asked to print itself once the PDF has loaded there (quick 261219-vk9). The app's
 * strip in desktop Safari (quick 261219-x69) asks print-pdf.ts to print the PDF's tab again through that same call, so the
 * count stays two.
 *
 * Exactly one place is allowed a call to `print()`, and this test names it:
 *   - `components/template/print-pdf.ts` — it makes exactly two calls: its own frame's `contentWindow.print()` (the PDF's
 *     frame), and `tab.print()` on the PDF's tab in desktop Safari. Never the page's own print.
 * RAILS' View Full Sized Print was the last one to call the page's own print; since plan 09 of this job it builds a PDF of the
 * section at true size and prints it through that same path, so its allowance is gone.
 *
 * Source-contract idiom, as `lib/units-isolation.test.ts`: read every source file, strip comments (so a sentence that mentions
 * `window.print()` can never trip it), and look for a call.
 */

const REPO_ROOT = join(__dirname, "..", "..");

/** Strips `/* *\/` block comments and `//` line comments that start a line or follow a space (so a web address survives). */
function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (match) => match.replace(/[^\n]/g, " "))
    .split("\n")
    .map((line) => line.replace(/(^|\s)\/\/.*$/, "$1"))
    .join("\n");
}

/** Every non-test `.ts` / `.tsx` file under a folder of the repository, as a path from the repository's root. */
function sourceFiles(folder: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(join(REPO_ROOT, folder))) {
    const relative = `${folder}/${entry}`;
    if (statSync(join(REPO_ROOT, relative)).isDirectory()) {
      found.push(...sourceFiles(relative));
    } else if (/\.tsx?$/.test(entry) && !/\.test\.tsx?$/.test(entry)) {
      found.push(relative);
    }
  }
  return found;
}

/** A call of something's `print` method: `window.print()`, `frame.contentWindow?.print()`. `printPdf(`, `autoPrint(` are not it. */
const PRINT_CALL = /(?:\.|\?\.)print\s*\(/;

/** Where a call of the page's or a frame's own print is allowed, with the reason. */
const ALLOWED: Record<string, string> = {
  "components/template/print-pdf.ts": "prints its own PDF frame, or the PDF's tab in desktop Safari, never the page",
};

describe("no source outside the PDF path calls the browser's own print", () => {
  const files = [...sourceFiles("components"), ...sourceFiles("app")];

  it("walks the whole source tree (an empty walk would pass vacuously)", () => {
    expect(files.length).toBeGreaterThan(200);
    expect(files).toContain("components/template/print-pdf.ts");
    expect(files).toContain("components/summary/order-form-pages.tsx");
    expect(files).toContain("components/rails/view-full-sized-dialog.tsx");
    expect(files).toContain("components/template/print-tab-notice.tsx");
  });

  it("the app's Print strip in desktop Safari asks print-pdf.ts to print and never calls print itself", () => {
    const source = stripComments(readFileSync(join(REPO_ROOT, "components/template/print-tab-notice.tsx"), "utf8"));
    expect(source).not.toMatch(PRINT_CALL);
    expect(source).toMatch(/printOpenTabAgain/);
  });

  it("only the allowed places call print()", () => {
    const callers = files.filter((file) => PRINT_CALL.test(stripComments(readFileSync(join(REPO_ROOT, file), "utf8"))));
    expect(callers.sort()).toEqual(Object.keys(ALLOWED).sort());
  });

  it("SUMMARY prints through the PDF path and never through the page's own print", () => {
    const source = stripComments(readFileSync(join(REPO_ROOT, "components/summary/order-form-pages.tsx"), "utf8"));
    expect(source).not.toMatch(PRINT_CALL);
    expect(source).toMatch(/printOrderFormPdf\(/);
    expect(source).toMatch(/openPrintTab\(\)/);
  });

  it("RAILS' View Full Sized prints through the PDF path and never through the page's own print", () => {
    const source = stripComments(readFileSync(join(REPO_ROOT, "components/rails/view-full-sized-dialog.tsx"), "utf8"));
    expect(source).not.toMatch(PRINT_CALL);
    expect(source).toMatch(/printRailFullSize\(/);
    expect(source).toMatch(/openPrintTab\(\)/);
  });

  it("print-pdf.ts calls print only on its own frame's window and on the PDF's tab, never the page's", () => {
    const source = stripComments(readFileSync(join(REPO_ROOT, "components/template/print-pdf.ts"), "utf8"));
    expect(source).toMatch(/frame\.contentWindow\?\.print\(/);
    expect(source).not.toMatch(/\bwindow\.print\(/);
    expect(source).toMatch(/\btab\.print\(/);
    expect(source.match(new RegExp(PRINT_CALL.source, "g")) ?? []).toHaveLength(2);
  });
});
