import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { DesignSummary } from "./geometry/design";
import { formatSummaryLine } from "./geometry/summary-line";
import { litres, mm } from "./geometry/units";

/**
 * Pins UNIT-05 and D-16 mechanically, not by care: a shaper who switches to Metric and back must
 * find every saved board exactly as they left it, down to the same sixteenth. The way that is
 * guaranteed is that the units preference has no path into anything that is stored — not the
 * design store, not the saved snapshot — and that formatting a value never mutates it. If a
 * future edit ever puts the preference into design state or into the snapshot, this file fails
 * rather than a shaper's saved board quietly changing.
 *
 * Source-contract tests, in the same idiom as lib/theme.test.ts, lib/auth/open-access.test.ts
 * and lib/db/ownership.test.ts: read the real source file, strip comments (so a mention inside a
 * doc comment — like the ones in this very file — can never false-positive an assertion), and
 * assert a structural property.
 */

const REPO_ROOT = fileURLToPath(new URL("..", import.meta.url));

/** Strips `//` line comments and `/* *\/` block comments — the same helper lib/theme.test.ts,
 * lib/auth/open-access.test.ts and lib/db/ownership.test.ts already copy between themselves. */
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

/**
 * The four print surfaces Phase 7 converts (CONTEXT.md's Phase Boundary): the Summary order
 * form, the three jsPDF builders, and the one pure geometry file composing printed label text.
 * Same idiom as `DESIGN_SCREEN_DISPLAY_FILES` below — a `converted` flag per file, grown here
 * rather than a second mechanism, per CONTEXT.md's own instruction. Every one of these files'
 * *options interfaces* carries a required `system` field (Plan 01), but this ledger tracks
 * whether the file's own display strings route through the boundary and ban the imperial
 * formatters. Plan 04 converted the old HTML order form (`components/summary/order-form.tsx`, deleted in
 * quick 261202-v6c plan 07 along with its sibling sheets — the printed PDF pages in
 * `components/print-sheets` took over, and they read through the same boundary); Plan 05 closed the ledger
 * on the remaining four — including two small fixes it made along the way to keep this list
 * honest: `build-template-pdf.ts`'s name block and `build-overview-pdf.ts`'s length callout each
 * named `formatFeetInches`/`formatInchesFraction` directly for an Imperial-only string with no
 * bare display-boundary counterpart (the feet-inches figure, and the `6'0" - 72"` dual form).
 * Both now call `formatLength`/`formatDim` with an explicit `"imperial"` argument instead — the
 * same trick `order-form.tsx`'s own identification strip already uses — so the banned-formatter
 * check below has nothing to catch and the printed byte stays identical.
 *
 * Declared at module scope (not inside a single `describe` block) so both the ledger's own
 * assertions and Task 2's "no print surface is silently imperial by omission" assertions can
 * read it without a second, duplicate list.
 *
 * 08-05 adds three more: the rails screen is the first place a single component is BOTH a
 * design-screen surface (already in `DESIGN_SCREEN_DISPLAY_FILES` above) and a print surface —
 * `rail-instructions.tsx`'s `ExampleRailFigure` and `rail-plan-side-figure.tsx`'s
 * `RailPlanSideFigure` now also render onto the order form's third sheet
 * (`components/summary/rail-instructions-sheet.tsx`, already inside a walked print-surface folder
 * and so needing only its own entry here), so both join the print-specific checks below too, per
 * RESEARCH.md Pitfall 2 — the same reasoning 08-04 already applied to
 * `view-full-sized-dialog.tsx`.
 */
const PRINT_SURFACE_DISPLAY_FILES: { file: string; converted: boolean }[] = [
  { file: "components/template/build-template-pdf.ts", converted: true },
  { file: "components/template/build-strip-pdf.ts", converted: true },
  // Phase 20 (D-17): the One Long Sheet — the tiled template drawn once on a page for a 24-inch roll; its marks, dims, square
  // caption and shop note all read through the boundary.
  { file: "components/template/build-long-sheet-pdf.ts", converted: true },
  { file: "components/template/build-overview-pdf.ts", converted: true },
  { file: "lib/geometry/template.ts", converted: true },
  // 08-04 (RAIL-04, D-15): the "View Full Sized" dialog's own @media print rules put the same
  // true-size rail and its check bar on paper, a second print pipeline this file also happens to
  // sit in as a design-screen file (it lives under components/rails/, one of
  // DESIGN_SCREEN_DISPLAY_FILES' own folders) -- named here too so the print-specific checks below
  // (no conversion factor of its own, no litres figure branched on the units system) also run over
  // it, per RESEARCH.md Pitfall 2.
  { file: "components/rails/view-full-sized-dialog.tsx", converted: true },
  // 08-05 (PRNT-05, D-08): the order form's third sheet reuses these two INSTRUCTIONS-tab
  // components verbatim, so they are now print surfaces too, alongside their existing
  // design-screen entries above.
  { file: "components/rails/rail-instructions.tsx", converted: true },
  { file: "components/rails/rail-plan-side-figure.tsx", converted: true },
  // 17-15 (D-29): the order form's BOTTOM CONTOURS page and the rule that decides what it holds. Every
  // depth, mark and station they print reads through the boundary — marks in whole millimetres and
  // stations in centimetres for a Metric shaper — so the print-specific checks below run over them too.
  { file: "components/summary/bottom-sheet-fit.ts", converted: true },
  // Quick 261202-v6c plan 05: the Bottom Contours page's words and the drawings' arithmetic, moved out of the old HTML sheet
  // (since deleted, plan 07) and read by the printed PDF pages. Every depth, mark, station and gauge reading goes through the boundary.
  { file: "components/summary/bottom-sheet-draw.ts", converted: true },
  // Quick 261202-v6c: the order form's printed PDF pages (a page description drawn by jsPDF and as SVG), which SUMMARY shows and
  // prints since plan 07 deleted the old HTML sheets. The words every board number is said in come from one module, which reads
  // through the boundary.
  { file: "components/print-sheets/order-form-words.ts", converted: true },
  // Quick 261202-v6c plan 07: SUMMARY's screen (the stacked pages, the Board Name box, the print buttons). It shows no board number
  // of its own — every figure is on a page drawn from the description — but it is where the order form is printed, so it is walked.
  { file: "components/summary/order-form-pages.tsx", converted: true },
];

/**
 * The files under the print-surface folders that legitimately handle paper and type rather than a
 * board dimension, so they are not units-system display sites at all — the print-surface sibling
 * of `OUT_OF_SCOPE_UNITS_FILES` below. Until quick 261202-v6c plan 07 this list also held
 * `components/summary/use-print-fit.ts`, the old sheet's paper-fitting code with its own
 * `MM_PER_INCH`; it is deleted. The one place the sheets' paper and type sizes now live is
 * `components/print-sheets/order-form-layout.ts`, built from `PAPER_MM` and `inchesToMm` with no
 * raw factor, and it is named here with the other files that turn points or dots into millimetres,
 * each with its reason, so a human reading this ledger sees the deliberate exceptions spelled out.
 */
const PRINT_SURFACE_OUT_OF_SCOPE_FILES: { file: string; reason: string }[] = [
  {
    file: "components/print-sheets/sheet-text.ts",
    reason:
      "Turns a type size in points into the millimetres a piece of text measures on the paper (through inchesToMm, " +
      "never a raw factor) — type on a sheet, not a board dimension.",
  },
  {
    file: "components/print-sheets/browser-text-line.ts",
    reason:
      "Turns a type size in points into the millimetres a line of type measures on the paper (through inchesToMm, never a " +
      "raw factor) — type on a sheet, not a board dimension.",
  },
  {
    file: "components/print-sheets/order-form-layout.ts",
    reason:
      "The sheet's own layout: one screen dot in millimetres (through inchesToMm) for the hairlines and gaps of a page — " +
      "paper geometry, not a board dimension.",
  },
  {
    file: "components/print-sheets/order-form-page-1.ts",
    reason:
      "Holds the rail plots' -6.5 in crop (through inchesToMm), a drawing choice shared with today's sheet; every board number " +
      "page 1 prints is worded by order-form-words.ts, which reads through the boundary.",
  },
  {
    file: "components/print-sheets/drawings/rail-section.ts",
    reason:
      "Places a rail plot in its box through the viewer's own inch-domain projection (mmToInches, as the RAILS viewer does), " +
      "or at true scale (one inch of board to inchesToMm(1) on the paper, never a raw factor); " +
      "every axis number is the one rail-plot-frame.ts chose through the boundary.",
  },
  {
    file: "components/print-sheets/rail-full-size-sheet.ts",
    reason:
      "RAILS' full-sized rail page: a plot unit is inchesToMm(1 / SCALE) millimetres and the check bar is inchesToMm(2) long " +
      "(through inchesToMm, never a raw factor — a ruler on the paper must read the board's own inches); its caption is " +
      "worded by formatCalibrationMark, through the display boundary.",
  },
  {
    file: "components/print-sheets/drawings/rocker-strip.ts",
    reason:
      "Places the rocker strip in its box through the viewer's own inch-domain frame (mmToInches, as the ROCKER viewer does) and " +
      "turns the strip's own scale into a type size; all nine readings are worded by formatMark inside rocker-view-frame.ts, " +
      "through the display boundary.",
  },
  {
    file: "components/print-sheets/drawings/outline-plan.ts",
    reason:
      "Places the board from above in its box through the TEMPLATE viewer's own inch-domain frame (mmToInches, as the viewer does); " +
      "it prints no number, only lines.",
  },
  {
    file: "components/print-sheets/drawings/bottom-section.ts",
    reason:
      "Places a cut's cross-section in its box (millimetres on the paper from the picture's own dots) and takes the station and the system " +
      "only as types and to hand on; every number it prints is worded in bottom-sheet-draw.ts, which reads through the boundary.",
  },
  {
    file: "components/print-sheets/drawings/rail-plan-side.ts",
    reason:
      "Places the plan and side reference figure in its card (millimetres on the paper from the figure's own dot shares) and takes the " +
      "system only to hand on; the station labels and the taper note are worded by measure-display.ts / rail-plan-side-frame.ts, " +
      "through the display boundary.",
  },
  {
    file: "components/print-sheets/order-form-input.ts",
    reason:
      "A type only: it names the board's own (metric) values and the shaper's chosen system that the pages read, and " +
      "prints nothing itself.",
  },
];

/** The two print-surface folders every print display file lives under — the sibling of
 * `SCREEN_FOLDERS`/`findScreenTsxFiles` below, but walking `.ts` as well as `.tsx` (the three
 * jsPDF builders are plain `.ts`) and explicitly skipping `*.test.ts(x)` files, which import
 * `lib/geometry/units` freely to build test fixtures without being display sites themselves.
 * `lib/geometry/template.ts` lives outside both folders and is appended separately. */
const PRINT_SURFACE_FOLDERS = [
  "components/summary",
  "components/template",
  // Quick 261202-v6c: the printed order form's page description and its drawings.
  "components/print-sheets",
  "components/print-sheets/drawings",
];

/** Every non-test `.ts`/`.tsx` file under the print-surface folders, plus
 * `lib/geometry/template.ts` — walked fresh each run so a new print-surface file is caught the
 * moment it appears, mirroring `findScreenTsxFiles`'s own freshness guarantee. */
function findPrintSurfaceFiles(): string[] {
  const found: string[] = [];
  for (const folder of PRINT_SURFACE_FOLDERS) {
    const dir = join(REPO_ROOT, folder);
    if (!existsSync(dir)) continue;
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      if (!statSync(full).isFile()) continue;
      if (!/\.tsx?$/.test(entry)) continue;
      if (/\.test\.tsx?$/.test(entry)) continue;
      found.push(`${folder}/${entry}`);
    }
  }
  return [
    ...found,
    "lib/geometry/template.ts",
    "components/rails/view-full-sized-dialog.tsx",
    // 08-05 (PRNT-05, D-08): both now also render onto the order form's third sheet — see the
    // header comment on PRINT_SURFACE_DISPLAY_FILES above.
    "components/rails/rail-instructions.tsx",
    "components/rails/rail-plan-side-figure.tsx",
  ];
}

/** `lib/geometry/template.ts` is a pure file under `lib/geometry/`, so it imports its sibling
 * modules with a relative `./units` / `./measure-display` specifier rather than the `@/lib/...`
 * alias every component uses — these two helpers accept either form so the same assertions work
 * whether a file lives inside `lib/geometry/` or outside it. */
function importsUnitsModule(source: string): boolean {
  return /@\/lib\/geometry\/units\b/.test(source) || /from\s+["']\.\/units["']/.test(source);
}
/** Phase 11 (11-11): the blank screens compose every sentence around a number through
 * `lib/geometry/blank-reasons.ts` — the copy layer that sits directly on the display boundary (it
 * imports `./measure-display` for every number it prints, asserted below) — so a screen file whose
 * numbers all arrive through those sentences counts as reading through the boundary too. */
function importsDisplayBoundary(source: string): boolean {
  return (
    /@\/lib\/geometry\/measure-display/.test(source) ||
    /from\s+["']\.\/measure-display["']/.test(source) ||
    /@\/lib\/geometry\/blank-reasons/.test(source) ||
    // Quick 261015-ve9: a blank card's words and numbers, printed through the boundary (tested below).
    /@\/lib\/geometry\/blank-card-text/.test(source) ||
    // Quick 261015-ve9 plan 02: the blank popup's range chips and sliders (tested below).
    /@\/lib\/geometry\/blank-browse/.test(source) ||
    // Quick 261016-mkb: the Customize Rocker popup's words and its drawing's figures (tested below).
    /@\/lib\/geometry\/custom-rocker-text/.test(source) ||
    /@\/lib\/geometry\/custom-rocker-art/.test(source) ||
    // Quick 261202-v6c plan 03: the order form's shared words module (the dimensions row's seven values, the page's captions),
    // itself on the converted list above, so it is checked to import the boundary.
    /@\/components\/print-sheets\/order-form-words/.test(source) ||
    // Phase 20 (plan 20-03): the One Long Sheet's words (its square caption and shop note) are composed in
    // lib/geometry/template.ts, itself on the converted list above, so it is checked to import the boundary.
    /@\/lib\/geometry\/template["']/.test(source)
  );
}

/** Extracts the full text of the first call to `fnName(` in `source`, from `fnName` through its
 * OWN matching closing parenthesis — balancing parens rather than a `[\s\S]*?\);` regex, which
 * would stop at the first "});" it finds anywhere later in the file, including inside a
 * *different* call, if this call's own closing brace is not immediately followed by `);` (e.g. a
 * trailing type assertion). Returns `null` when `fnName(` does not appear at all. Good enough for
 * this file's own already-formatted source (no parens inside string literals in the calls this
 * checks); not a general-purpose parser. */
function extractFirstCall(source: string, fnName: string): string | null {
  const needle = `${fnName}(`;
  const start = source.indexOf(needle);
  if (start === -1) return null;
  let depth = 0;
  let i = start + fnName.length;
  for (; i < source.length; i++) {
    if (source[i] === "(") depth++;
    else if (source[i] === ")") {
      depth--;
      if (depth === 0) {
        i++;
        break;
      }
    }
  }
  return source.slice(start, i);
}

describe("units isolation (UNIT-05, D-16)", () => {
  it("the design store cannot see the units preference or provider at all", () => {
    const source = readStripped("components/design/design-store.tsx");
    // Built from parts so this assertion's own text can never match itself.
    const providerModule = ["units", "-", "provider"].join("");
    const preferenceModule = ["units", "-", "preference"].join("");
    const hook = ["use", "Units"].join("");
    expect(source, "design-store.tsx references the units provider module").not.toContain(providerModule);
    expect(source, "design-store.tsx references the units preference module").not.toContain(preferenceModule);
    expect(source, "design-store.tsx references the useUnits hook").not.toContain(hook);
  });

  it("the design snapshot names no units field and cannot see the units modules either", () => {
    const source = readStripped("lib/models/design-snapshot.ts");
    const providerModule = ["units", "-", "provider"].join("");
    const preferenceModule = ["units", "-", "preference"].join("");
    expect(source, "design-snapshot.ts references the units provider module").not.toContain(providerModule);
    expect(source, "design-snapshot.ts references the units preference module").not.toContain(preferenceModule);
    expect(source, "design-snapshot.ts declares a units field").not.toMatch(/\bunits\s*[:?]/i);
  });

  it("lib/geometry/units.ts, summary-line.ts, measure-display.ts and the Board Rack's rack-art.ts and rack-layout.ts stay pure (Rule 1)", () => {
    for (const relative of [
      "lib/geometry/units.ts",
      "lib/geometry/summary-line.ts",
      "lib/geometry/measure-display.ts",
      "lib/geometry/rack-art.ts",
      "lib/geometry/rack-layout.ts",
    ]) {
      const source = readStripped(relative);
      expect(source, `${relative} imports React`).not.toMatch(/from\s+["']react["']/);
      expect(source, `${relative} references a browser global`).not.toMatch(
        /\b(window|document|localStorage|sessionStorage)\b/,
      );
      expect(source, `${relative} imports from lib/db`).not.toMatch(/from\s+["']@\/lib\/db/);
    }
  });

  it("every display site that already shows a design summary gets its numbers from the boundary", () => {
    // A display site may read the boundary directly (app-settings-dialog.tsx, preset-card.tsx, and
    // the Board Rack's hover-rack.tsx and swipe-rack.tsx, which call formatSummaryLine for each
    // board's line) or through the shared CardMetadataLine component (the rack's rack-caption.tsx,
    // which replaced Phase 2's board card in Phase 15). That component is itself a candidate below
    // and must import the boundary, so the chain from every card line back to lib/geometry stays
    // pinned either way. Each candidate is checked only if it exists AND already shows a design
    // summary, so a site that gains a summary later is caught automatically with no edit required here.
    const candidates = [
      "components/setup/card-metadata-line.tsx",
      "components/setup/rack-caption.tsx",
      "components/setup/hover-rack.tsx",
      "components/setup/swipe-rack.tsx",
      "components/setup/preset-card.tsx",
      "components/app-settings-dialog.tsx",
    ];
    let checked = 0;
    for (const relative of candidates) {
      const fullPath = join(REPO_ROOT, relative);
      if (!existsSync(fullPath)) continue;
      const source = stripComments(readFileSync(fullPath, "utf8"));
      const isDisplaySite =
        /summarizeDesign|DesignSummary|formatDimsExample|presetSummary|formatSummaryLine|CardMetadataLine/.test(source);
      if (!isDisplaySite) continue;
      checked += 1;
      expect(
        source,
        `${relative} shows a design summary but does not import from the units boundary or the shared CardMetadataLine`,
      ).toMatch(/@\/lib\/geometry\/(summary-line|units)|@\/components\/setup\/card-metadata-line/);
    }
    // Must find at least two sites (today the rack's caption and its two racks, the shared card line,
    // the preset cards and the Units examples in app-settings-dialog.tsx, quick 261003-uwi) — an
    // empty candidate list would otherwise pass this test vacuously.
    expect(checked).toBeGreaterThanOrEqual(2);
  });

  it("formatting is a read — switching systems back and forth mutates nothing", () => {
    const summary: DesignSummary = {
      length: mm(1880),
      widePointWidth: mm(514),
      centerThickness: mm(67),
      volumeLitres: litres(34),
    };
    const originalLength = summary.length;
    const originalWidth = summary.widePointWidth;
    const originalThickness = summary.centerThickness;
    const originalVolume = summary.volumeLitres;

    const first = formatSummaryLine(summary, "imperial");
    formatSummaryLine(summary, "metric");
    formatSummaryLine(summary, "imperial");
    formatSummaryLine(summary, "metric");
    const last = formatSummaryLine(summary, "imperial");

    // Object.is, not toBe's own recursive equality, so a formatter that quietly replaced the
    // field with an equal-valued but new number would still be caught — the point is that
    // nothing was ever written, not merely that the value still looks the same.
    expect(Object.is(summary.length, originalLength)).toBe(true);
    expect(Object.is(summary.widePointWidth, originalWidth)).toBe(true);
    expect(Object.is(summary.centerThickness, originalThickness)).toBe(true);
    expect(Object.is(summary.volumeLitres, originalVolume)).toBe(true);
    expect(last).toBe(first);
  });
});

/**
 * Phase 6 converts roughly 300 display sites across five screens over seven plans — nothing
 * short of a mechanical guard could catch a stray call to an imperial formatter reintroduced
 * mid-phase, or a brand-new display file nobody remembered to add to the ledger below.
 *
 * `DESIGN_SCREEN_DISPLAY_FILES` names every file this phase eventually converts to read through
 * `lib/geometry/measure-display.ts`, each with a `converted` flag this phase flips true as its
 * own plan lands (Task 3 flips `outline-viewer.tsx`; Plan 03 Task 2 flips `rocker-datasheet.tsx`;
 * later plans flip the rest — a file may keep `formatFeetInches` for an as-yet-unconverted Board
 * Length control and so stay `false` even after some of its own sliders are done, exactly
 * `outline-controls.tsx`'s situation after Plan 01's Task 2). `OUT_OF_SCOPE_UNITS_FILES` names the
 * one remaining kind of file that legitimately reads `lib/geometry/units` without ever becoming a
 * display site this phase converts: the four dev-only "copy preset values" builders, which
 * serialise `inchesToMm(...)` source text for `presets.ts` rather than displaying anything.
 * `imperial-field.tsx` — the app's original typed-entry contract — was itself a member of this
 * list until Plan 03 deleted it, once its last consumer (`rocker-datasheet.tsx`'s typed cells)
 * moved to `components/design/measure-field.tsx`. The completeness assertion below is what makes a
 * THIRD kind — a display file nobody listed — impossible to introduce unnoticed.
 *
 * As of Plan 07, every entry in `DESIGN_SCREEN_DISPLAY_FILES` reads `converted: true` and the
 * closing assertion below fails the suite the moment a new one does not: every number a shaper
 * reads on the five design screens — outline, rocker, rails, fins, volume — now comes from this
 * one boundary, in the system they chose.
 *
 * Phase 7 grew the exact same mechanism one layer further out, over the four things a shaper
 * prints rather than reads on screen. The Summary order form reused four of Phase 6's own
 * now-converted components (`OutlineViewer`, `RockerViewer`'s compact callouts, `RailSectionPlot`,
 * `RailDataTable`'s compact mode) and so already read Metric wherever it reused one of them; its
 * own dimension cells, identification strip, rail-band thickness figure and fin placement panel —
 * the panels that composed their own imperial strings rather than reusing a converted component —
 * were Plan 04's own conversion. `PRINT_SURFACE_DISPLAY_FILES` below is that same ledger idiom
 * grown to cover all four print surfaces (the order form plus the three jsPDF builders and the one
 * pure geometry file that also composes printed label text), with its own completeness walk and
 * its own closing assertion, mirroring the design-screen mechanism above rather than starting a
 * second one. As of Plan 05, every entry in it reads `converted: true` too: every number a shaper
 * reads on a screen *and* every number that comes out of a printer now comes from the one display
 * boundary, in the system they chose. From here, a new print surface — or a new measurement added
 * to an existing one — that forgets to route through it starts life `converted: false` and fails
 * the suite, exactly like a new design-screen file would.
 */
describe("the design screens read every measurement through the display boundary", () => {
  // Built from parts so this test file — which necessarily names every one of these identifiers
  // in its own prose above — can never match its own needles.
  const BANNED_DISPLAY_FORMATTERS: string[] = [
    ["format", "InchesFraction"].join(""),
    ["format", "FeetInches"].join(""),
    ["format", "SignedInchesFraction"].join(""),
    ["format", "Centimetres"].join(""),
    ["format", "WholeMm"].join(""),
  ];

  const DESIGN_SCREEN_DISPLAY_FILES: { file: string; converted: boolean }[] = [
    { file: "components/outline/outline-controls.tsx", converted: true },
    { file: "components/outline/outline-viewer.tsx", converted: true },
    // Quick 261014-wii: the WINGS tab's close-up of the tail — every number it prints reads through
    // the boundary (a wing's position and the widths as dims, its depth and run as marks).
    { file: "components/outline/wing-close-up.tsx", converted: true },
    // Quick 261014-wii: the WINGS sidebar — its sliders and labels read through the boundary too.
    { file: "components/outline/wing-controls.tsx", converted: true },
    { file: "components/rocker/rocker-controls.tsx", converted: true },
    { file: "components/rocker/rocker-datasheet.tsx", converted: true },
    { file: "components/rocker/rocker-planing.tsx", converted: true },
    { file: "components/rocker/rocker-viewer.tsx", converted: true },
    { file: "components/rails/rail-controls.tsx", converted: true },
    { file: "components/rails/rail-data-table.tsx", converted: true },
    { file: "components/rails/rail-instructions.tsx", converted: true },
    { file: "components/rails/rail-plan-side-figure.tsx", converted: true },
    // Quick 261202-v6c plan 03: the plot's pure frame (its grid and axis numbers) moved out of the component into
    // rail-plot-frame.ts, where every axis number still reads through the boundary; the component keeps only pixel math.
    { file: "components/rails/rail-plot-frame.ts", converted: true },
    { file: "components/rails/view-full-sized-dialog.tsx", converted: true },
    { file: "components/fins/fin-controls.tsx", converted: true },
    { file: "components/fins/fin-viewer.tsx", converted: true },
    { file: "components/fins/fin-data-panel.tsx", converted: true },
    { file: "components/fins/toe-aim-table-modal.tsx", converted: true },
    { file: "components/volume/volume-controls.tsx", converted: true },
    { file: "components/volume/volume-calculation-card.tsx", converted: true },
    { file: "components/volume/volume-estimator.tsx", converted: true },
    // 11-08 (D-09, R15), renamed in quick 261003-uwi: the App Default Settings pop-up — the
    // Imperial | Metric examples and the fit and tip marks. It lives outside the five walked screen
    // folders, so it has to be named here to be checked at all — listed, the loops below hold it to
    // the same boundary every design screen reads through.
    { file: "components/app-settings-dialog.tsx", converted: true },
    // 11-11 (R15): the ROCKER sidebar's blank list and picked card. Every number in it arrives
    // through `lib/geometry/blank-reasons.ts`'s sentences, which print through the boundary.
    { file: "components/rocker/blank-picker.tsx", converted: true },
    // 11-11 (R15): the fit flag and its offer — reasons, floor shortfalls and the offer's length.
    { file: "components/rocker/blank-flag.tsx", converted: true },
    // 11-11 (R3, R4, R15): the placement slider and the live rocker / foam-off readouts.
    { file: "components/rocker/board-on-blank.tsx", converted: true },
    // Quick 261006-qfm: ROCKER's top view — the blank seen from above. It prints no number, but
    // its spoken name names the 12" marks through `stationLabel`, so it reads the boundary too.
    { file: "components/rocker/rocker-top-view.tsx", converted: true },
    // Quick 261015-ve9: the PICK A BLANK popup and one blank's card. Every number on them arrives
    // through `blank-reasons.ts`'s sentences or `blank-card-text.ts`'s figures and table, which print
    // through the boundary.
    { file: "components/rocker/blank-picker-dialog.tsx", converted: true },
    { file: "components/rocker/blank-card.tsx", converted: true },
    // Quick 261015-ve9 plan 02: the popup's filter bar. Its range chips, slider words and slider
    // steps all come from `blank-browse.ts`, which prints and steps through the boundary.
    { file: "components/rocker/blank-filter-bar.tsx", converted: true },
    // Quick 261016-mkb: the Customize Rocker popup, its rows and its blank-alone drawing. The rows'
    // sliders step through `measureSlider`; every word and figure prints through
    // `custom-rocker-text.ts` or `custom-rocker-art.ts`, which print through the boundary (tested below).
    { file: "components/rocker/customize-rocker-dialog.tsx", converted: true },
    { file: "components/rocker/custom-rocker-rows.tsx", converted: true },
    { file: "components/rocker/custom-rocker-blank-view.tsx", converted: true },
  ];

  const OUT_OF_SCOPE_UNITS_FILES: { file: string; reason: string }[] = [
    {
      file: "components/outline/outline-editor.tsx",
      reason:
        "Dev-only 'copy preset values' builder — serialises inchesToMm(...) source text for presets.ts, not a display site.",
    },
    {
      file: "components/rocker/rocker-editor.tsx",
      reason:
        "Dev-only 'copy preset values' builder — serialises inchesToMm(...) source text for presets.ts, not a display site.",
    },
    {
      file: "components/rails/rail-band-editor.tsx",
      reason:
        "Dev-only 'copy preset values' builder — serialises inchesToMm(...) source text for presets.ts, not a display site.",
    },
    {
      file: "components/fins/fin-placement-editor.tsx",
      reason:
        "Dev-only 'copy preset values' builder — serialises inchesToMm(...) source text for presets.ts, not a display site.",
    },
    {
      file: "components/rails/rail-section-plot.tsx",
      reason:
        "Draws the plot in its own inch-domain pixel space (mmToInches into the viewBox); every axis number it prints is " +
        "chosen and worded by rail-plot-frame.ts, which reads through the display boundary.",
    },
  ];

  /** The five screen folders every display site and every out-of-scope file lives under. */
  const SCREEN_FOLDERS = ["outline", "rocker", "rails", "fins", "volume"];

  /** Every `.tsx` file under `components/{outline,rocker,rails,fins,volume}/`, relative to the
   * repo root — walked fresh each run so a new file is caught the moment it appears. */
  function findScreenTsxFiles(): string[] {
    const found: string[] = [];
    for (const folder of SCREEN_FOLDERS) {
      const dir = join(REPO_ROOT, "components", folder);
      if (!existsSync(dir)) continue;
      for (const entry of readdirSync(dir)) {
        const full = join(dir, entry);
        if (statSync(full).isFile() && entry.endsWith(".tsx")) {
          found.push(`components/${folder}/${entry}`);
        }
      }
    }
    return found;
  }

  it("every file named in either list exists on disk", () => {
    for (const { file } of [...DESIGN_SCREEN_DISPLAY_FILES, ...PRINT_SURFACE_DISPLAY_FILES]) {
      expect(existsSync(join(REPO_ROOT, file)), `${file} (a display-files ledger) does not exist`).toBe(true);
    }
    for (const { file } of [...OUT_OF_SCOPE_UNITS_FILES, ...PRINT_SURFACE_OUT_OF_SCOPE_FILES]) {
      expect(existsSync(join(REPO_ROOT, file)), `${file} (an out-of-scope ledger) does not exist`).toBe(true);
    }
  });

  it("every converted:true entry imports from the display boundary", () => {
    for (const { file, converted } of [...DESIGN_SCREEN_DISPLAY_FILES, ...PRINT_SURFACE_DISPLAY_FILES]) {
      if (!converted) continue;
      const source = readStripped(file);
      expect(
        importsDisplayBoundary(source),
        `${file} is marked converted but does not import lib/geometry/measure-display`,
      ).toBe(true);
    }
  });

  it("the blank screens' sentence layer itself prints every number through the display boundary", () => {
    // What lets `importsDisplayBoundary` count an import of blank-reasons as reading through the
    // boundary: the sentence file imports measure-display and calls none of the banned formatters.
    const source = readStripped("lib/geometry/blank-reasons.ts");
    expect(importsDisplayBoundary(source.replace(/@\/lib\/geometry\/blank-reasons/g, ""))).toBe(true);
    expect(/from\s+["']\.\/measure-display["']/.test(source)).toBe(true);
    for (const banned of BANNED_DISPLAY_FORMATTERS) {
      expect(source, `lib/geometry/blank-reasons.ts calls ${banned}`).not.toContain(banned);
    }
  });

  it("a blank card's text layer prints every number through the display boundary (quick 261015-ve9)", () => {
    const source = readStripped("lib/geometry/blank-card-text.ts");
    expect(/from\s+["']\.\/measure-display["']/.test(source)).toBe(true);
    for (const banned of BANNED_DISPLAY_FORMATTERS) {
      expect(source, `lib/geometry/blank-card-text.ts calls ${banned}`).not.toContain(banned);
    }
  });

  it("the INPUTS readout prints every figure through the display boundary (quick 261018-fg1)", () => {
    const source = readStripped("lib/geometry/imported-readout.ts");
    expect(/from\s+["']\.\/measure-display["']/.test(source)).toBe(true);
    for (const banned of BANNED_DISPLAY_FORMATTERS) {
      expect(source, `lib/geometry/imported-readout.ts calls ${banned}`).not.toContain(banned);
    }
  });

  it("the blank popup's browse rules print and step every range through the display boundary (quick 261015-ve9)", () => {
    const source = readStripped("lib/geometry/blank-browse.ts");
    expect(/from\s+["']\.\/measure-display["']/.test(source)).toBe(true);
    expect(source).toContain("measureSlider(");
    for (const banned of BANNED_DISPLAY_FORMATTERS) {
      expect(source, `lib/geometry/blank-browse.ts calls ${banned}`).not.toContain(banned);
    }
  });

  it("the Customize Rocker popup's words and drawing print every number through the display boundary (quick 261016-mkb)", () => {
    for (const file of ["lib/geometry/custom-rocker-text.ts", "lib/geometry/custom-rocker-art.ts"]) {
      const source = readStripped(file);
      expect(/from\s+["']\.\/measure-display["']/.test(source), file).toBe(true);
      for (const banned of BANNED_DISPLAY_FORMATTERS) {
        expect(source, `${file} calls ${banned}`).not.toContain(banned);
      }
    }
  });

  it("every converted:true entry's stripped source contains none of the banned formatters", () => {
    for (const { file, converted } of [...DESIGN_SCREEN_DISPLAY_FILES, ...PRINT_SURFACE_DISPLAY_FILES]) {
      if (!converted) continue;
      const source = readStripped(file);
      for (const banned of BANNED_DISPLAY_FORMATTERS) {
        expect(source, `${file} is marked converted but still calls ${banned}`).not.toContain(banned);
      }
    }
  });

  it("every screen .tsx that imports lib/geometry/units is named in one of the two lists", () => {
    const named = new Set([
      ...DESIGN_SCREEN_DISPLAY_FILES.map((entry) => entry.file),
      ...OUT_OF_SCOPE_UNITS_FILES.map((entry) => entry.file),
    ]);
    const unnamedImporters: string[] = [];
    for (const file of findScreenTsxFiles()) {
      const source = readStripped(file);
      if (!/@\/lib\/geometry\/units/.test(source)) continue;
      if (!named.has(file)) unnamedImporters.push(file);
    }
    expect(
      unnamedImporters,
      `these files import lib/geometry/units but are named in neither DESIGN_SCREEN_DISPLAY_FILES nor OUT_OF_SCOPE_UNITS_FILES: ${unnamedImporters.join(", ")}`,
    ).toEqual([]);
  });

  it("every out-of-scope entry carries a reason and points at a real file", () => {
    for (const entry of [...OUT_OF_SCOPE_UNITS_FILES, ...PRINT_SURFACE_OUT_OF_SCOPE_FILES]) {
      expect(entry.reason.length, `${entry.file} has no reason`).toBeGreaterThan(0);
    }
  });

  /**
   * The print-surface sibling of "every screen .tsx that imports lib/geometry/units is named in
   * one of the two lists" above — same idea, walked over `findPrintSurfaceFiles()` instead of
   * `findScreenTsxFiles()`, so a brand-new print-surface file that reads `lib/geometry/units`
   * (aliased or, for a file inside `lib/geometry/` itself, relative) but is named in neither list
   * fails the suite the moment it appears, rather than silently shipping unconverted.
   */
  it("every print-surface file that imports lib/geometry/units is named in one of the two lists", () => {
    const named = new Set([
      ...PRINT_SURFACE_DISPLAY_FILES.map((entry) => entry.file),
      ...PRINT_SURFACE_OUT_OF_SCOPE_FILES.map((entry) => entry.file),
    ]);
    const unnamedImporters: string[] = [];
    for (const file of findPrintSurfaceFiles()) {
      const source = readStripped(file);
      if (!importsUnitsModule(source)) continue;
      if (!named.has(file)) unnamedImporters.push(file);
    }
    expect(
      unnamedImporters,
      `these files import lib/geometry/units but are named in neither PRINT_SURFACE_DISPLAY_FILES nor PRINT_SURFACE_OUT_OF_SCOPE_FILES: ${unnamedImporters.join(", ")}`,
    ).toEqual([]);
  });

  /**
   * The phase's closing assertion. Every one of the fifteen design-screen display files this
   * phase names has flipped `converted: true` across Plans 01-07 — from this point a new file
   * added to `DESIGN_SCREEN_DISPLAY_FILES` above starts life as `converted: false` and fails
   * this test, so a shaper's Metric switch can never silently stop reaching a new screen
   * element the way it could if this were left to a reviewer's memory.
   */
  it("every design-screen display file is converted — the phase's closing assertion", () => {
    const unconverted = DESIGN_SCREEN_DISPLAY_FILES.filter((entry) => !entry.converted).map((entry) => entry.file);
    expect(unconverted, `these ledger entries are not yet converted: ${unconverted.join(", ")}`).toEqual([]);
  });

  /**
   * The print surfaces' own closing assertion, mirroring the design-screen one directly above.
   * Every entry in `PRINT_SURFACE_DISPLAY_FILES` flipped `converted: true` across Plans 01-05 —
   * from this point a new print surface, or a new measurement added to an existing one, starts
   * life `converted: false` and fails this test, so a shaper's Metric switch can never silently
   * stop reaching a new printed number the way it could if this were left to a reviewer's memory.
   */
  it("every print surface is converted — the phase's closing assertion", () => {
    const unconverted = PRINT_SURFACE_DISPLAY_FILES.filter((entry) => !entry.converted).map((entry) => entry.file);
    expect(unconverted, `these ledger entries are not yet converted: ${unconverted.join(", ")}`).toEqual([]);
  });
});

/**
 * The ledger above proves every print surface's own display STRINGS route through the boundary.
 * It cannot prove that every CALL into a function that would let a string default back to
 * imperial actually names the chosen system — a call site relying on a default is not a banned
 * formatter, so the ledger's own checks pass right through it. This describe block is that second
 * proof (07-05 Task 2, T-07-06): the promise this phase actually made is that no production call
 * site is silently imperial by omission, not merely that no file spells out a banned formatter's
 * name.
 *
 * `lib/geometry/template.ts`'s five label-composing functions (`markPlacements`,
 * `markLineSegments`, `stripRegistrationLines`, `stripMarkSegments`, `stripLabelRows`) each carry
 * a defaulted `system: UnitsSystem = "imperial"` trailing parameter — load-bearing for the frozen
 * characterisation pins in `lib/geometry/template.test.ts`, which call every one of them with no
 * such argument and must keep getting back a byte-identical result. That default is safe only
 * while every *production* call site (the two jsPDF builders that call into these functions) names
 * the chosen system explicitly rather than falling through to it. Same source-contract idiom this
 * file already uses everywhere else outside a pure function: read the real source, strip comments,
 * assert a structural property, name the offending file and line in the failure message.
 */
describe("no production call site is silently imperial by omission (T-07-06)", () => {
  const BUILDER_FILES = [
    "components/template/build-template-pdf.ts",
    "components/template/build-strip-pdf.ts",
    "components/template/build-overview-pdf.ts",
    // Phase 20: the One Long Sheet calls markPlacements / markLineSegments too.
    "components/template/build-long-sheet-pdf.ts",
  ];

  /** `lib/geometry/template.ts`'s five defaulted label-composing functions — built from parts so
   * this test file's own prose above can never match its own needles. */
  const DEFAULTED_LABEL_FUNCTIONS: string[] = [
    ["mark", "Placements"].join(""),
    ["mark", "LineSegments"].join(""),
    ["strip", "RegistrationLines"].join(""),
    ["strip", "MarkSegments"].join(""),
    ["strip", "LabelRows"].join(""),
  ];

  it("every builder call into a defaulted label-composing function names a system argument on the same line", () => {
    for (const file of BUILDER_FILES) {
      const source = readStripped(file);
      const lines = source.split("\n");
      for (const fn of DEFAULTED_LABEL_FUNCTIONS) {
        const needle = `${fn}(`;
        const callLines = lines.filter((line) => line.includes(needle));
        for (const line of callLines) {
          expect(
            line,
            `${file} calls ${fn}(...) without naming a system argument on the same line — a call ` +
              `site that relies on lib/geometry/template.ts's imperial default silently prints ` +
              `imperial regardless of what the shaper chose: "${line.trim()}"`,
          ).toMatch(/\bsystem\b/);
        }
      }
    }
  });

  /**
   * The single entry point the chosen system reaches the print path through — `useUnits()` in
   * `export-preview-dialog.tsx`, read exactly once, its `system` field handed into all three
   * `Build*PdfOptions` objects. Two entry points (or one that forgot a print call) would mean a
   * shaper's choice could reach one artifact and not another.
   */
  it("export-preview-dialog.tsx reads useUnits() exactly once and hands system into every print call", () => {
    const source = readStripped("components/template/export-preview-dialog.tsx");
    const hook = ["use", "Units"].join("");
    const useUnitsCalls = source.match(new RegExp(`\\b${hook}\\(\\)`, "g")) ?? [];
    expect(
      useUnitsCalls.length,
      `expected exactly one ${hook}() call in export-preview-dialog.tsx — that is the one place ` +
        "the chosen system enters the print path",
    ).toBe(1);

    const printCalls = ["printOverviewPdf", "printStripPdf", "printTemplatePdf"];
    for (const fn of printCalls) {
      const call = extractFirstCall(source, fn);
      expect(call, `expected a ${fn}(...) call in export-preview-dialog.tsx`).not.toBeNull();
      expect(
        call!,
        `${fn}(...)'s options object does not name a system field — a caller that omits it ` +
          "silently prints imperial regardless of what the shaper chose",
      ).toMatch(/\bsystem\b/);
    }
  });

  /**
   * No print surface restates 25.4 (or its inverse, 2.54) — CLAUDE.md Rule 2's "don't reach for
   * 25.4 anywhere else." The sheets' paper and type sizes all live in `components/print-sheets/order-form-layout.ts`, built
   * from `PAPER_MM` and `inchesToMm` with no raw factor; any file that must handle paper rather than a board dimension is
   * named, with its reason, in `PRINT_SURFACE_OUT_OF_SCOPE_FILES` above.
   */
  it("no print surface names a conversion factor of its own", () => {
    const outOfScope = new Set(PRINT_SURFACE_OUT_OF_SCOPE_FILES.map((entry) => entry.file));
    for (const file of findPrintSurfaceFiles()) {
      if (outOfScope.has(file)) continue;
      const source = readStripped(file);
      expect(
        source,
        `${file} names a raw conversion factor (25.4 or 2.54) — every conversion must go through ` +
          "lib/geometry/units.ts, per CLAUDE.md Rule 2",
      ).not.toMatch(/25\.4|2\.54/);
    }
  });

  /**
   * Litres stay litres (CLAUDE.md Rule 2) — the print-surface counterpart of the litres guard
   * below, scoped to every line across the print surfaces that composes a volume-in-litres figure.
   * Mirrors that guard's own per-line negative-assertion idiom rather than inventing a new shape:
   * a line that mentions the litres value may never also name the units system or call a display
   * formatter.
   */
  it("no print surface composes a litres figure on a line that also names the units system or a display formatter", () => {
    // "Litres" rather than "volumeLitres" — the order form's input and export-preview-dialog.tsx carry
    // this value as `quotedVolumeLitres` (capital V mid-name), so a lowercase-`v` needle would
    // silently skip every line in those files and this guard would only ever see
    // build-template-pdf.ts's own `dims.volumeLitres`.
    const litresNeedle = ["Li", "tres"].join("");
    let checked = 0;
    for (const file of findPrintSurfaceFiles()) {
      const source = readStripped(file);
      const litresLines = source.split("\n").filter((line) => line.includes(litresNeedle));
      for (const line of litresLines) {
        checked += 1;
        // `formatLitres` (Phase 21) is the one litres formatter, and it takes no system — it is the very
        // thing this guard wants a litres line to call — so its own name is set aside before the check.
        const withoutLitresFormatter = line.replace(/\bformatLitres\b/g, "");
        expect(
          line,
          `${file}: this ${litresNeedle} line mentions the units system — litres must read the ` +
            `same in both systems: "${line.trim()}"`,
        ).not.toMatch(/\bsystem\b/);
        expect(
          withoutLitresFormatter,
          `${file}: this ${litresNeedle} line calls a display formatter — litres must read the ` +
            `same in both systems: "${line.trim()}"`,
        ).not.toMatch(/\bformat[A-Z]/);
      }
    }
    // Must find at least the print surfaces already known to carry this value (the printed pages' input and
    // volume text, export-preview-dialog.tsx's destructure and dims field, and
    // build-template-pdf.ts's dims type and Volume line) — an empty scan would otherwise pass this
    // test vacuously.
    expect(checked).toBeGreaterThanOrEqual(4);
  });
});

/**
 * The Summary order form's flash-free guarantee (D-12) is structural, not something a design-
 * screen unit test can exercise: it depends on WHERE `UnitsProvider` sits in the render tree and
 * WHETHER the Summary route re-resolves or re-wraps it. Following `lib/theme.test.ts`'s own
 * drift-guard idiom — read the real source, strip comments, assert a structural property — rather
 * than rendering anything (there is no DOM available in this vitest config, per
 * `components/design/measure-field.test.ts`'s own note).
 *
 * This pins three facts at once: the provider is mounted once, at the root, already carrying a
 * server-resolved system before any route-specific code runs; the Summary route adds no provider
 * of its own that could re-resolve (and disagree with) that root value; and the component tree
 * the Summary renders is a client component, so the shared viewer/table components it reuses read
 * `useUnits()` from the exact same server-rendered context the five design screens do — the two
 * UI-SPEC backstops (`summary-carry-through · loading`, the no-flash/no-hydration-mismatch check)
 * this test makes structurally provable rather than merely plausible.
 */
describe("the Summary's flash-free path is structural (D-12 backstop)", () => {
  it("app/layout.tsx renders UnitsProvider once, wrapping a server-resolved handoff", () => {
    const source = readStripped("app/layout.tsx");
    expect(source, "app/layout.tsx does not import UnitsProvider").toMatch(
      /from\s+["']@\/components\/units-provider["']/,
    );
    expect(source, "app/layout.tsx does not call resolveUnitsHandoff").toMatch(/resolveUnitsHandoff\(/);
    expect(source, "app/layout.tsx does not render <UnitsProvider").toMatch(/<UnitsProvider\b/);
  });

  it("app/design/summary/page.tsx declares no units provider of its own", () => {
    const source = readStripped("app/design/summary/page.tsx");
    expect(source, "app/design/summary/page.tsx references UnitsProvider or the units provider module").not.toMatch(
      /UnitsProvider|units-provider/,
    );
  });

  it("components/summary/order-form-pages.tsx is a client component", () => {
    // Read raw (not stripped): "use client" must be the file's literal leading directive, not
    // merely a string that survives comment-stripping somewhere else in the file.
    const source = readFileSync(join(REPO_ROOT, "components/summary/order-form-pages.tsx"), "utf8");
    const firstStatement = source.trimStart().slice(0, 20);
    expect(
      firstStatement.startsWith('"use client"') || firstStatement.startsWith("'use client'"),
      "components/summary/order-form-pages.tsx does not open with a \"use client\" directive",
    ).toBe(true);
  });
});

/**
 * Phase 6 security register 06-07 / T-06-02 — the durable guard the plan promised.
 *
 * Litres is the one number a shaper quotes to a customer, and it is the one measurement CLAUDE.md
 * Rule 2 says reads identically whether the shaper is looking at Imperial or Metric. Plan 06-07
 * asserted exactly that, but only with two one-shot greps that ran once at planning time and left
 * nothing behind in the suite — nothing here would have noticed if a later edit had converted,
 * re-rounded, or units-system-branched the litres figure. These five assertions are that durable
 * guard, added in its place.
 *
 * The negative assertions below are scoped to the LINES the litres figure itself lives on, never
 * to the whole file. `VolumeCalculationCard` correctly hands the chosen `system` to `formatArea`,
 * `formatCubicVolume` and `formatMark` for its area row, its cubic supporting line and its three
 * cross-section/weighted-thickness rows — those rows are SUPPOSED to change with the chosen
 * system. A file-wide "this file never mentions the units system" assertion would be false today
 * and could only be made to pass by breaking six correct rows, so every negative claim here is
 * evaluated per line, on the lines that mention `quotedVolumeLitres` and nowhere else.
 *
 * There is no DOM in this vitest config (`environment: "node"`, per
 * `components/design/measure-field.test.ts`'s own note), so the card cannot be rendered and
 * compared across the two systems. The guarantee is asserted the way `lib/theme.test.ts`,
 * `lib/auth/open-access.test.ts`, `lib/db/ownership.test.ts` and this file's own D-12 backstop
 * already do: read the real source, strip comments, assert a structural property (SCRN-05).
 */
describe("the Volume card's litres figure reads the same in both systems (SCRN-05, 06-07 / T-06-02)", () => {
  it("the litres figure renders as a plain two-decimal number with a literal L", () => {
    const source = readStripped("components/volume/volume-calculation-card.tsx");
    // Allows incidental whitespace around the call and the closing brace so harmless
    // reformatting can't trip this — the shape being pinned is the value and the literal L, not
    // the exact bytes.
    const matches = source.match(/quotedVolumeLitres\s*\.\s*toFixed\(2\)\s*\}\s*\bL\b/g) ?? [];
    expect(
      matches.length,
      "the litres figure no longer renders as `{quotedVolumeLitres.toFixed(2)} L` anywhere in " +
        "volume-calculation-card.tsx — both the full card and the Summary's compact card render " +
        "it this way today (two matches at planning time). If this figure has been converted or " +
        "re-rounded, that breaks the one number a shaper quotes to a customer.",
    ).toBeGreaterThanOrEqual(1);
  });

  it("no line the litres figure lives on takes the units system or a display formatter", () => {
    const source = readStripped("components/volume/volume-calculation-card.tsx");
    const litresLines = source.split("\n").filter((line) => line.includes("quotedVolumeLitres"));
    // A minimum count so this loop can never pass vacuously if the prop were ever renamed out
    // from under it — four lines at planning time: the prop type, the destructure, and the two
    // render sites (full card, compact card).
    expect(
      litresLines.length,
      "expected at least two lines mentioning quotedVolumeLitres (the prop and its render sites) " +
        "in volume-calculation-card.tsx — found none, which means this guard is no longer checking " +
        "anything",
    ).toBeGreaterThanOrEqual(2);
    for (const line of litresLines) {
      expect(
        line,
        `this quotedVolumeLitres line mentions the units system — litres must read the same in ` +
          `both systems, so it may never be branched on the chosen system: "${line.trim()}"`,
      ).not.toMatch(/\bsystem\b/);
      expect(
        line,
        `this quotedVolumeLitres line calls a display formatter — litres must read the same in ` +
          `both systems, so it may never be routed through a measure formatter: "${line.trim()}"`,
      ).not.toMatch(/\bformat[A-Z]/);
    }
  });

  it("the litres figure is the only hand-rolled number on the card", () => {
    const source = readStripped("components/volume/volume-calculation-card.tsx");
    const toFixedLines = source.split("\n").filter((line) => line.includes(".toFixed("));
    expect(
      toFixedLines.length,
      "expected at least one .toFixed( call in volume-calculation-card.tsx (the litres figure) — " +
        "found none",
    ).toBeGreaterThanOrEqual(1);
    for (const line of toFixedLines) {
      expect(
        line,
        `this .toFixed( call is not on the litres figure — any other number on this card should ` +
          `come from @/lib/geometry/measure-display, not be hand-rolled: "${line.trim()}"`,
      ).toContain("quotedVolumeLitres");
    }
  });

  it("the estimator hands the litres figure to the card untouched", () => {
    const source = readStripped("components/volume/volume-estimator.tsx");
    const litresLines = source.split("\n").filter((line) => line.includes("quotedVolumeLitres"));
    expect(
      litresLines.length,
      "expected at least two lines mentioning quotedVolumeLitres (the destructure and the prop) " +
        "in volume-estimator.tsx — found none, which means this guard is no longer checking " +
        "anything",
    ).toBeGreaterThanOrEqual(2);
    for (const line of litresLines) {
      expect(
        line,
        `the estimator hands the quoted litres figure straight to the card and must not convert ` +
          `it on the way — this line mentions the units system: "${line.trim()}"`,
      ).not.toMatch(/\bsystem\b/);
      expect(
        line,
        `the estimator hands the quoted litres figure straight to the card and must not convert ` +
          `it on the way — this line calls a display formatter: "${line.trim()}"`,
      ).not.toMatch(/\bformat[A-Z]/);
    }
  });

  it("the display boundary offers no units-system-dependent litres formatter", () => {
    // Forward guard: lib/geometry/measure-display.ts names `Litres` zero times today (verified
    // at planning time), so this assertion passes vacuously right now rather than describing
    // code that exists. It is kept anyway to guard the one place a litres converter would
    // plausibly be added, and it deliberately still permits a future litres formatter that takes
    // no units system, since that would be a legitimate thing to add.
    const source = readStripped("lib/geometry/measure-display.ts");
    const litresAndSystemLines = source
      .split("\n")
      .filter((line) => /\bLitres\b/.test(line) && /\bUnitsSystem\b/.test(line));
    expect(
      litresAndSystemLines,
      `lib/geometry/measure-display.ts now names both Litres and UnitsSystem on the same line — ` +
        `litres must read the same in both systems, so no signature here may take both a Litres ` +
        `value and a UnitsSystem: ${litresAndSystemLines.join(" | ")}`,
    ).toEqual([]);
  });
});

/**
 * BOTTOM (Phase 17, plan 17-13; R13, D-26). A Metric shaper reads the bottom's depths and layout marks in whole
 * millimetres and its stations, widths and the board's size in centimetres to one decimal — and the only way that
 * stays true is that no file of the screen, and no file of the bottom's maths, ever works a unit out for itself.
 *
 * Unlike the per-file ledgers above, this one WALKS the screen's folder, so a file added to BOTTOM tomorrow is held
 * to the same rule the day it lands, with nothing to remember to add here. `e2e/bottom-metric.spec.ts` is the other
 * half: it reads the running page in both systems against the same rules.
 */
describe("BOTTOM reads every measurement through the display boundary", () => {
  const BOTTOM_FOLDER = "components/bottom";
  /** The bottom's maths, its drawings and its tile art — pure files that hand the screen ready-made label text. */
  const BOTTOM_GEOMETRY_FILES = ["lib/geometry/bottom.ts", "lib/geometry/bottom-draw.ts", "lib/geometry/bottom-tile-art.ts"];
  /** FINS' tail drawing, which since 17-13 paints the bottom's contours under the fins. */
  const FINS_VIEWER = "components/fins/fin-viewer.tsx";

  // Built from parts, for the same reason as the list above: this file must never match its own needles.
  const BANNED_FORMATTERS: string[] = [
    ["format", "InchesFraction"].join(""),
    ["format", "FeetInches"].join(""),
    ["format", "SignedInchesFraction"].join(""),
    ["format", "Centimetres"].join(""),
    ["format", "WholeMm"].join(""),
  ];
  const CONVERTERS: string[] = [["mm", "ToInches"].join(""), ["inches", "ToMm"].join(""), ["mm", "ToCentimetres"].join("")];
  /** The three places a measure is turned into words: the display boundary, the station rule, and the page's copy. */
  const BOUNDARIES = ["@/lib/geometry/measure-display", "@/lib/geometry/blank-reasons", "./bottom-copy"];

  /** Every source file of the screen, tests left out. */
  function bottomScreenFiles(): string[] {
    return readdirSync(join(REPO_ROOT, BOTTOM_FOLDER))
      .filter((name) => /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name))
      .sort()
      .map((name) => `${BOTTOM_FOLDER}/${name}`);
  }

  /** What a file imports from the units module, by name (`type` markers dropped), or nothing if it does not. */
  function unitsImports(source: string): string[] {
    const names: string[] = [];
    for (const match of source.matchAll(/import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+"(?:@\/lib\/geometry|\.)\/units"/g)) {
      for (const name of match[1].split(",")) {
        const bare = name.replace(/\btype\b/, "").trim();
        if (bare !== "") names.push(bare);
      }
    }
    return names;
  }

  it("walks the whole screen folder, so the checks below are not checking an empty list", () => {
    const files = bottomScreenFiles();
    for (const name of ["bottom-controls.tsx", "bottom-data.tsx", "bottom-section.tsx", "bottom-top-view.tsx", "bottom-copy.ts"]) {
      expect(files, `${BOTTOM_FOLDER}/${name} was not found by the walk`).toContain(`${BOTTOM_FOLDER}/${name}`);
    }
    for (const file of [...BOTTOM_GEOMETRY_FILES, FINS_VIEWER]) {
      expect(existsSync(join(REPO_ROOT, file)), `${file} has moved — point this guard at its new home`).toBe(true);
    }
  });

  it("writes no inch or centimetre factor of its own", () => {
    for (const file of [...bottomScreenFiles(), ...BOTTOM_GEOMETRY_FILES, FINS_VIEWER]) {
      const source = readStripped(file);
      expect(source, `${file} writes out the inch factor — every conversion belongs in lib/geometry/units.ts`).not.toMatch(/\b25\.4\b/);
      expect(source, `${file} writes out the centimetre factor — every conversion belongs in lib/geometry/units.ts`).not.toMatch(/\b2\.54\b/);
    }
  });

  it("names no formatter that only knows one system", () => {
    for (const file of [...bottomScreenFiles(), ...BOTTOM_GEOMETRY_FILES]) {
      const source = readStripped(file);
      for (const banned of BANNED_FORMATTERS) {
        expect(
          source.includes(banned),
          `${file} names ${banned} — a one-system formatter would show a Metric shaper inches (or an Imperial one ` +
            `millimetres); use formatMark / formatDim / formatLength from measure-display.ts instead`,
        ).toBe(false);
      }
    }
  });

  it("no file of the screen converts a measure itself", () => {
    for (const file of bottomScreenFiles()) {
      const source = readStripped(file);
      for (const converter of CONVERTERS) {
        expect(source.includes(`${converter}(`), `${file} calls ${converter} — the screen only ever hands millimetres to a formatter`).toBe(false);
      }
      // From the units module the screen takes the types and the millimetre brand, and nothing that converts.
      for (const name of unitsImports(source)) {
        expect(["mm", "Mm", "UnitsSystem", "Degrees", "Litres"], `${file} imports ${name} from the units module`).toContain(name);
      }
    }
  });

  it("every file of the screen that knows the units system reads through the boundary", () => {
    const knowing = bottomScreenFiles().filter((file) => /\b(?:useUnits|UnitsSystem)\b/.test(readStripped(file)));
    expect(knowing.length, "expected BOTTOM's panel, drawings and DATA to know the units system").toBeGreaterThanOrEqual(5);
    for (const file of knowing) {
      // The GUIDE's words are the one exception, and a narrow one: its only figure is a rule of thumb the founder
      // gave both ways in words ('6"' and "15 cm"), swapped whole and never converted — pinned by its own test.
      if (file === `${BOTTOM_FOLDER}/bottom-guide-words.ts`) continue;
      const source = readStripped(file);
      expect(
        BOUNDARIES.some((boundary) => source.includes(`from "${boundary}"`)),
        `${file} knows which system the shaper picked but imports none of ${BOUNDARIES.join(", ")} — whatever it ` +
          `shows for a measure is not coming from the unit rule`,
      ).toBe(true);
    }
  });

  it("the only numbers the screen rounds by hand are not measurements", () => {
    // Two drawing facts written onto the page for the browser tests to read — how tall the section is drawn, and the
    // station the cutting line stands at — and the same two for the side view (quick 261112-ogx): how tall it is drawn
    // and the station its line stands at. (Until D-44 a third stood here, the fins' toe-in in the Run menu; a channel
    // angle is now written in one place for the screen and paper alike — see the next test.)
    const allowed = [
      /data-height=\{[^}]*heightDrawn\.toFixed\(2\)/,
      /data-bottom-cut-at=\{station\.toFixed\(1\)\}/,
      /data-bottom-side-cut-at=\{station\.toFixed\(1\)\}/,
    ];
    const lines = bottomScreenFiles().flatMap((file) =>
      readStripped(file)
        .split("\n")
        .filter((line) => line.includes(".toFixed("))
        .map((line) => ({ file, line: line.trim() })),
    );
    // Four lines, three patterns: the section's and the side view's data-height are the same pattern.
    expect(lines.length, "expected the four known hand-rounded numbers on BOTTOM").toBe(allowed.length + 1);
    for (const { file, line } of lines) {
      expect(
        allowed.some((pattern) => pattern.test(line)),
        `${file} rounds a number by hand: "${line}" — a measure a shaper reads must come from measure-display.ts`,
      ).toBe(true);
    }
  });

  it("a channel angle is written in one place, in degrees, for the screen and the printed line alike (D-44)", () => {
    // Degrees read the same in Imperial and Metric, so the angle needs no unit rule — only one formatter, so the
    // Angle row, its slider's spoken value and the Overview Sheet's channels line can never round it two ways.
    const print = readStripped("lib/geometry/bottom-print.ts");
    const rounded = print.split("\n").filter((line) => line.includes(".toFixed("));
    expect(rounded.map((line) => line.trim())).toEqual(["return `${degrees.toFixed(1)}°`;"]);
    expect(print).toMatch(/export function formatChannelAngle\(degrees: number\): string/);
    for (const file of [`${BOTTOM_FOLDER}/bottom-copy.ts`, `${BOTTOM_FOLDER}/bottom-controls.tsx`]) {
      expect(readStripped(file), `${file} no longer writes the angle with formatChannelAngle`).toContain("formatChannelAngle(");
    }
  });

  it("the drawings' own label text is composed through the boundary", () => {
    const source = readStripped("lib/geometry/bottom-draw.ts");
    expect(source, "bottom-draw.ts no longer writes its gauge and ruler figures with the display boundary").toContain('from "./measure-display"');
    expect(source, "bottom-draw.ts no longer writes its stations with the station rule").toContain('from "./blank-reasons"');
    // It takes the system in, so a label can never be composed without one.
    expect(source).toMatch(/\bsystem: UnitsSystem\b/);
  });
});

/**
 * Phase 18 (D-17, R11): the GUIDE reads every figure through the display boundary too. Every source file
 * under `components/guide` and every `lib/geometry/guide-*.ts` (tests left out) is walked fresh each run, so
 * a new page's GUIDE is held the moment it appears: none names an Imperial or Metric formatter of
 * `units.ts` directly, none converts with `mmToInches` / `mmToCentimetres` or a raw 25.4 or 2.54, and only
 * `lib/geometry/guide-push.ts` — where the pushes and the sketch's inch frames are written down — may call
 * `inchesToMm`.
 */
describe("the GUIDE reads every figure through the display boundary (Phase 18)", () => {
  const BANNED = [
    ["format", "InchesFraction"].join(""),
    ["format", "FeetInches"].join(""),
    ["format", "SignedInchesFraction"].join(""),
    ["format", "Centimetres"].join(""),
    ["format", "WholeMm"].join(""),
    ["mm", "ToInches"].join(""),
    ["mm", "ToCentimetres"].join(""),
  ];
  const INCHES_TO_MM = ["inches", "ToMm"].join("");
  const PUSH_FILE = "lib/geometry/guide-push.ts";

  function walk(dir: string): string[] {
    const out: string[] = [];
    if (!existsSync(join(REPO_ROOT, dir))) return out;
    for (const entry of readdirSync(join(REPO_ROOT, dir))) {
      const rel = `${dir}/${entry}`;
      if (statSync(join(REPO_ROOT, rel)).isDirectory()) out.push(...walk(rel));
      else if (/\.tsx?$/.test(entry) && !/\.test\.tsx?$/.test(entry)) out.push(rel);
    }
    return out;
  }

  function guideFiles(): string[] {
    const geometry = readdirSync(join(REPO_ROOT, "lib/geometry"))
      .filter((entry) => /^guide-.*\.ts$/.test(entry) && !entry.endsWith(".test.ts"))
      .map((entry) => `lib/geometry/${entry}`);
    return [...walk("components/guide"), ...geometry];
  }

  it("walks the GUIDE's files, the push file among them", () => {
    const files = guideFiles();
    expect(files).toContain(PUSH_FILE);
    expect(files).toContain("components/guide/guide-cartoon.tsx");
  });

  it("no GUIDE file names a banned formatter or converter, or a raw inch factor", () => {
    for (const file of guideFiles()) {
      const source = readStripped(file);
      for (const name of BANNED) expect(source, `${file} names ${name}`).not.toMatch(new RegExp(`\\b${name}\\b`));
      expect(source, `${file} holds a raw inch factor`).not.toMatch(/(?<![\d.])(25\.4|2\.54)(?!\d)/);
    }
  });

  it(`only ${PUSH_FILE} may call ${INCHES_TO_MM}`, () => {
    const users = guideFiles().filter((file) => new RegExp(`\\b${INCHES_TO_MM}\\b`).test(readStripped(file)));
    expect(users).toEqual([PUSH_FILE]);
  });
});

describe("every litres figure is written by formatLitres (Phase 21, SPEC: no Shop surface formats a unit on its own)", () => {
  // Five places used to write `${x.toFixed(1)} L` by hand: formatSummaryLine (lib/geometry/summary-line.ts), the
  // Pick a Blank row volume (lib/geometry/blank-reasons.ts), the GUIDE's quick estimate (lib/geometry/guide-volume.ts),
  // the order form's volume cell (components/print-sheets/order-form-words.ts) and the Full Sized Template's dims row
  // (components/template/build-template-pdf.ts). They all call `formatLitres` in lib/geometry/units.ts now, as do the
  // Shop's cards and preview — so a sixth hand-written litres figure fails here before it ships.
  const FORMATTER_FILE = "lib/geometry/units.ts";
  // Every spelling of a hand-written litres term (review WT-11): a rounding call — `toFixed(0)`, `toFixed(1)`, `toPrecision(n)` or
  // `Math.round(…)` (alone or `/ 10`) — followed, through an optional `}`, `+` and quote, by an `L`, with or without a
  // space: `${n.toFixed(1)} L`, `${n.toFixed(1)}L`, `n.toFixed(1) + " L"`, `${Math.round(n * 10) / 10} L`.
  // `toFixed(2)` is left out on purpose: the VOLUME page's calculation card and the dev-only reports under lib/models/ show
  // litres to TWO places as a measurement of the calculation itself, a different thing from the one-decimal figure a shaper
  // quotes — and the Shop's screens may not call `toFixed(` at all (lib/shop/shop-source.test.ts, test 2).
  // An SVG path's `L` command is carved out EXPLICITLY, by what follows the `L`: a path letter is followed at once by its
  // coordinates (`${x}`, a digit, a minus sign), while a litres unit ends the token — a quote, a backtick, a brace or the
  // line's end — so `M${x.toFixed(1)} ${y.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}` is not a litres figure.
  const HAND_WRITTEN_LITRES =
    /(?:toFixed\([01]\)|toPrecision\(\d\)|Math\.round\([^)]*\)(?:\s*\/\s*10)?)\s*\}?\s*(?:\+\s*)?["'`]?\s*L(?![\w$.\-]|\s+[\d$\-])/;

  function walk(dir: string): string[] {
    const out: string[] = [];
    if (!existsSync(join(REPO_ROOT, dir))) return out;
    for (const entry of readdirSync(join(REPO_ROOT, dir))) {
      const rel = `${dir}/${entry}`;
      if (statSync(join(REPO_ROOT, rel)).isDirectory()) out.push(...walk(rel));
      else if (/\.tsx?$/.test(entry) && !/\.test\.tsx?$/.test(entry)) out.push(rel);
    }
    return out;
  }

  const files = ["lib", "components", "app"].flatMap((dir) => walk(dir));

  it("walks the app's files, the formatter's own among them", () => {
    expect(files).toContain(FORMATTER_FILE);
    expect(files).toContain("components/shop/shop-card.tsx");
    expect(files).toContain("lib/geometry/summary-line.ts");
  });

  it("the pattern catches both spellings of a hand-written litres figure", () => {
    expect("`${litres.toFixed(1)} L`").toMatch(HAND_WRITTEN_LITRES);
    expect('litres.toFixed(1) + " L"').toMatch(HAND_WRITTEN_LITRES);
    expect("formatLitres(litres)").not.toMatch(HAND_WRITTEN_LITRES);
    expect("`M${x.toFixed(1)} ${y.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`").not.toMatch(HAND_WRITTEN_LITRES);
  });

  it("and the other spellings a card could ship: no space, whole litres, a hand-rolled round, toPrecision — with the SVG carve-out explicit", () => {
    expect("`${litres.toFixed(1)}L`").toMatch(HAND_WRITTEN_LITRES);
    expect("`${litres.toFixed(0)} L`").toMatch(HAND_WRITTEN_LITRES);
    expect("`${Math.round(litres * 10) / 10} L`").toMatch(HAND_WRITTEN_LITRES);
    expect("`${Math.round(litres)} L`").toMatch(HAND_WRITTEN_LITRES);
    expect("`${litres.toPrecision(3)} L`").toMatch(HAND_WRITTEN_LITRES);
    expect('litres.toFixed(1) + "L"').toMatch(HAND_WRITTEN_LITRES);
    expect("`${litres.toFixed(2)} L`").not.toMatch(HAND_WRITTEN_LITRES);
    // SVG path commands: coordinates follow the L at once.
    expect("`${x.toFixed(1)}L${y.toFixed(1)}`").not.toMatch(HAND_WRITTEN_LITRES);
    expect("`${x.toFixed(1)}L-${y.toFixed(1)}`").not.toMatch(HAND_WRITTEN_LITRES);
    expect("`${x.toFixed(1)} L ${y.toFixed(1)}`").not.toMatch(HAND_WRITTEN_LITRES);
    expect("`M${Math.round(x)}L${Math.round(y)}`").not.toMatch(HAND_WRITTEN_LITRES);
  });

  it("no file other than lib/geometry/units.ts writes a litres figure by hand", () => {
    const offenders = files.filter((file) => file !== FORMATTER_FILE && HAND_WRITTEN_LITRES.test(readStripped(file)));
    expect(offenders).toEqual([]);
  });

  it("the formatter itself is where the one-decimal rule lives", () => {
    expect(readStripped(FORMATTER_FILE)).toMatch(HAND_WRITTEN_LITRES);
  });
});
