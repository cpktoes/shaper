import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Source-contract tests for the "View Full Sized" dialog (08-04 Task 2), in the same idiom
 * `lib/units-isolation.test.ts` already uses: read the real source, strip comments (so this file's
 * own prose can never false-positive an assertion about itself), assert a structural property.
 *
 * D-14's whole point is that the dialog's check bar and the Full Sized Template's scale-check
 * square agree — which only holds if the check bar's caption is composed by calling
 * `formatCalibrationMark` rather than a hand-typed string (RESEARCH.md Pitfall 6), and D-13/D-16
 * hold only if the dialog never invents its own conversion factor, never reads the browser's own
 * device pixel ratio, and never asks a shaper to calibrate anything.
 *
 * Since quick 261202-v6c plan 09 (D-06) the dialog's Print builds a PDF of the section at true size and prints it through the
 * app's one print path; it never calls the page's own print (which a Home Screen web app ignores), so there is no print-only
 * styling left in the dialog or the route, and no Home Screen note.
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));
const DIALOG_PATH = "components/rails/view-full-sized-dialog.tsx";
const RAILS_PAGE_PATH = "app/design/rails/page.tsx";

/** Strips `//` line comments and `/* *\/` block comments — the same helper
 * `lib/units-isolation.test.ts` already copies from `lib/theme.test.ts`. */
function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/\/\/.*$/, ""))
    .join("\n");
}

function readStripped(relativePath: string): string {
  return stripComments(readFileSync(join(REPO_ROOT, relativePath), "utf8"));
}

describe("view-full-sized-dialog.tsx (RAIL-04, D-12–D-16)", () => {
  it("imports formatCalibrationMark from the display boundary", () => {
    const source = readStripped(DIALOG_PATH);
    expect(source, "does not import from lib/geometry/measure-display").toMatch(
      /from\s+["']@\/lib\/geometry\/measure-display["']/,
    );
    expect(source, "does not call formatCalibrationMark").toMatch(/formatCalibrationMark\(/);
  });

  it("names no conversion factor of its own (25.4 or 2.54) — CLAUDE.md Rule 2", () => {
    const source = readStripped(DIALOG_PATH);
    expect(source, "names a raw conversion factor (25.4 or 2.54)").not.toMatch(/25\.4|2\.54/);
  });

  it("never names the browser's device pixel-ratio property", () => {
    const source = readStripped(DIALOG_PATH);
    // Built from parts so this assertion's own text can never match itself.
    const needle = ["device", "PixelRatio"].join("");
    expect(source, `names ${needle}`).not.toContain(needle);
  });

  it("carries the exact caveat sentence from the UI-SPEC Copywriting Contract", () => {
    const source = readStripped(DIALOG_PATH);
    expect(source).toContain("This assumes a standard screen at 100% zoom — check it against the bar below.");
  });

  it("carries the exact print-note sentence from the UI-SPEC Copywriting Contract", () => {
    const source = readStripped(DIALOG_PATH);
    expect(source).toContain(
      "In your print dialog, turn off 'Fit to page' — scaling to fit would break the true size.",
    );
  });

  it("the check bar's own element carries no hand-typed inch-mark or millimetre caption", () => {
    const source = readStripped(DIALOG_PATH);
    const checkBarLines = source.split("\n").filter((line) => line.includes('data-actual-size-box="check-bar"'));
    expect(checkBarLines.length, "no line declares the check bar's own element").toBeGreaterThanOrEqual(1);
    for (const line of checkBarLines) {
      expect(line, `check-bar element line hand-types a caption: "${line.trim()}"`).not.toMatch(/2"|50\.8|\bmm\b/);
    }
  });

  /** Locates the check bar's own element block — from its `<svg` open tag carrying
   * `data-actual-size-box="check-bar"` to the following `</svg>` — so the cases below can each
   * assert one structural property of it without repeating the search. */
  function checkBarSvgSlice(source: string): string {
    const openIndex = source.indexOf("<svg");
    let searchFrom = openIndex;
    while (searchFrom >= 0) {
      const nextOpen = source.indexOf("<svg", searchFrom);
      if (nextOpen === -1) break;
      const nextCloseSvg = source.indexOf("</svg>", nextOpen);
      const candidate = source.slice(nextOpen, nextCloseSvg + "</svg>".length);
      if (candidate.includes('data-actual-size-box="check-bar"')) {
        return candidate;
      }
      searchFrom = nextOpen + 1;
    }
    return "";
  }

  it("draws the check bar as an svg rect with foreground fill ink, not a painted background (the shaper's 2026-09-08 print report)", () => {
    const source = readStripped(DIALOG_PATH);
    const slice = checkBarSvgSlice(source);
    expect(slice, "no <svg data-actual-size-box=\"check-bar\"> block found").not.toBe("");
    expect(slice, "check-bar svg has no <rect").toMatch(/<rect\b/);
    expect(slice, "check-bar rect has no fill= attribute").toMatch(/<rect\b[^>]*\bfill=/);
    // Built from parts so a future edit cannot quietly reintroduce a background-colour utility
    // class on the check bar and still satisfy this by accident.
    const bgClassNeedle = ["b", "g"].join("") + "-";
    expect(slice, `check-bar block still names a background-colour utility class (${bgClassNeedle})`).not.toMatch(
      new RegExp(`\\b${bgClassNeedle}`),
    );
  });

  it("derives the check bar's width from CHECK_BAR_MM with no viewBox to insert a scale factor", () => {
    const source = readStripped(DIALOG_PATH);
    const slice = checkBarSvgSlice(source);
    expect(slice, "check-bar svg carries a viewBox — this would insert a scale factor").not.toMatch(/viewBox/);
    expect(slice, "check-bar block does not size itself from checkBarWidthIn").toContain("checkBarWidthIn * pxPerInch");
    expect(source, "CHECK_BAR_MM is not derived with inchesToMm(2)").toMatch(/CHECK_BAR_MM[\s\S]{0,40}inchesToMm\(2\)/);
    expect(source, "checkBarWidthIn is not derived with mmToInches(CHECK_BAR_MM)").toMatch(
      /checkBarWidthIn[\s\S]{0,40}mmToInches\(CHECK_BAR_MM\)/,
    );
  });

  it("carries no calibration-flow instruction — the check bar is a passive check, not a step", () => {
    const source = readStripped(DIALOG_PATH);
    // "calibrate" (the verb, a real instruction) rather than "calibrat" alone, which would also
    // match this file's own legitimate `formatCalibrationMark` import/call above.
    expect(source, "names a calibration instruction").not.toMatch(/calibrate/i);
    expect(source, "tells a shaper to adjust their zoom").not.toMatch(/adjust (your |the )?(browser )?zoom/i);
  });

  it("sets its measured px-per-inch from a ref callback, never from an effect", () => {
    const source = readStripped(DIALOG_PATH);
    const setterCall = "setPxPerInch(measurePxPerInch())";
    const setterIndex = source.indexOf(setterCall);
    expect(setterIndex, `does not call ${setterCall}`).toBeGreaterThanOrEqual(0);
    const before = source.slice(0, setterIndex);
    const hookCalls = before.match(/\buse[A-Z]\w*\(/g) ?? [];
    expect(hookCalls.length, "no React hook call precedes the setter").toBeGreaterThan(0);
    expect(hookCalls[hookCalls.length - 1], "the setter's nearest enclosing hook is not useCallback(").toBe(
      "useCallback(",
    );
    // Built from parts so this assertion's own text can never match itself.
    const needle = ["use", "Effect("].join("");
    expect(source, `still names ${needle}`).not.toContain(needle);
  });

  it("measures the screen with a live one-inch probe (D-13)", () => {
    const source = readStripped(DIALOG_PATH);
    expect(source, "no longer measures a live 1in probe").toMatch(/width:\s*1in/);
    expect(source, "no longer creates the probe element").toContain("document.createElement(");
  });

  it("keeps the rail's name in the heading, composed once, with `— Actual Size` once", () => {
    const source = readStripped(DIALOG_PATH);
    const headerIndex = source.indexOf("<DialogHeader");
    const titleIndex = source.indexOf("{SECTION_TITLE[activeSection]} Rail");
    expect(headerIndex, "no <DialogHeader carrying the title found").toBeGreaterThanOrEqual(0);
    expect(titleIndex, "no title text found").toBeGreaterThan(headerIndex);
    const titleOccurrences = source.split("{SECTION_TITLE[activeSection]} Rail").length - 1;
    expect(titleOccurrences, "'{SECTION_TITLE[activeSection]} Rail' appears more than once — risk of drift").toBe(1);
    // On a phone the drawing is shrunk to fit, so the suffix is hidden there; it is written once, in its own span.
    expect(source, "does not carry the — Actual Size suffix").toContain("— Actual Size");
    expect(source.split("— Actual Size").length - 1, "the '— Actual Size' suffix appears more than once — risk of drift").toBe(1);
  });

  it("prints a PDF through the app's one print path: the tab is opened inside the tap, then the page is built and printed (D-06)", () => {
    const source = readStripped(DIALOG_PATH);
    expect(source, "does not import the full-size print function").toMatch(
      /from\s+["']@\/components\/print-sheets\/print-rail-full-size["']/,
    );
    expect(source, "does not import openPrintTab").toMatch(/openPrintTab/);
    const openAt = source.indexOf("openPrintTab()");
    const printAt = source.indexOf("printRailFullSize(");
    expect(openAt, "never opens the print tab").toBeGreaterThanOrEqual(0);
    expect(printAt, "never builds the full-size page").toBeGreaterThanOrEqual(0);
    expect(openAt, "the tab must be opened inside the tap, before the PDF is built").toBeLessThan(printAt);
    // The busy label, the failure line, and the tab closed again on a failure.
    expect(source).toContain("Preparing…");
    expect(source, "no failure line").toMatch(/role="alert"/);
    expect(source, "a failed print leaves its tab open").toMatch(/tab\.close\(\)/);
    // The Print button runs that function, never the page's own print.
    expect(source).toMatch(/onClick=\{print\}/);
    expect(source, "calls the page's own print").not.toMatch(/(?:\.|\?\.)print\s*\(/);
  });

  it("draws the section at the open section's own page: the open section, the VIEWER's axis and both switches go to the print", () => {
    const source = readStripped(DIALOG_PATH);
    const call = source.slice(source.indexOf("printRailFullSize("), source.indexOf("tab,\n", source.indexOf("printRailFullSize(")));
    for (const field of ["section: activeSection", "bands[activeSection]", "sharedXAxisMin", "system", "finishedRail", "ghostBands"]) {
      expect(call, `the print does not pass ${field}`).toContain(field);
    }
  });

  it("carries no print-only styling any more: no @page, no @media print, no print: variant, no style element, no data-print-hide", () => {
    const source = readStripped(DIALOG_PATH);
    expect(source, "declares an @page rule").not.toMatch(/@page/);
    expect(source, "declares an @media print rule").not.toMatch(/@media print/);
    expect(source, "carries a print: variant").not.toMatch(/\bprint:/);
    expect(source, "renders an in-place style element").not.toMatch(/<style[\s>]/);
    expect(source, "still marks chrome print-hidden").not.toContain("data-print-hide");
    expect(source, "still hands the print CSS its inch variables").not.toContain("--vfs-");
  });

  it("the route no longer carries a print stylesheet", () => {
    expect(existsSync(join(REPO_ROOT, "app/design/rails/actual-size.css")), "actual-size.css is back").toBe(false);
    expect(readStripped(RAILS_PAGE_PATH), "the rails page still imports a print stylesheet").not.toMatch(/\.css/);
  });

  it("carries no Home-Screen note: printing works there now, because it is a PDF (D-06)", () => {
    const source = readStripped(DIALOG_PATH);
    expect(source).not.toContain("Printing may not be available");
    expect(source, "still gates something on the Home-Screen app").not.toContain("display-mode:standalone");
    expect(source, "still gates something on iOS").not.toContain("-webkit-touch-callout");
  });

  it("carries the phone line as one plain sentence, in full (the founder, 2026-10-17)", () => {
    const source = readStripped(DIALOG_PATH);
    expect(source).toContain("Shown smaller than actual size — tap Print for the full-sized rail.");
  });

  it("drops \"tap Print\" only while Print is padlocked, and reads the sentence as before in every other case (D-23)", () => {
    const source = readStripped(DIALOG_PATH);
    expect(source).toMatch(
      /railLock\s*===\s*"padlock"\s*\?\s*LOCK_COPY\.lockedRailCaption\s*:\s*"Shown smaller than actual size — tap Print for the full-sized rail\."/,
    );
    // Same line, same place, same classes: only the words differ.
    expect(source).toContain('<p className="hidden text-sm text-surf-ink-muted max-shell:block">');
  });
});
