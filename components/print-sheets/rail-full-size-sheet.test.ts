import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { GHOST_BANDS_OPACITY, buildRailLegend, SCALE } from "@/components/rails/rail-plot-frame";
import type { RailSectionKey } from "@/lib/geometry/rail-bands";
import { WIDE_BOARD_FROM_LENGTH_IN, widePointWidthRangeIn, BOARD_LENGTH_RANGE_IN } from "@/lib/geometry/board";
import { PAPER_MM } from "@/lib/geometry/template";
import { inchesToMm, mm, type Mm, type UnitsSystem } from "@/lib/geometry/units";
import { orderFormInput } from "./__fixtures__/order-form-inputs";
import { sheetFontsFromDisk } from "./__fixtures__/sheet-fonts-from-disk";
import { ORDER_FORM_LAYOUT } from "./order-form-layout";
import {
  CHECK_BAR_MM,
  RAIL_FULL_SIZE_CAVEAT,
  buildRailFullSizeSheet,
  checkBarCaption,
  railFullSizeFrame,
  railFullSizeHeading,
  type RailFullSizeInput,
} from "./rail-full-size-sheet";
import { flattenItems, type SheetItem } from "./sheet-page";
import { renderSheetDoc } from "./sheet-pdf";
import { textWidthMm } from "./sheet-text";
import { orderFormTestBoards } from "./__fixtures__/order-form-inputs";
import { sheetImagesFromDisk } from "./__fixtures__/sheet-images-from-disk";
import { markBlockFor, markPrintScale } from "./drawings/wordmark";
import { brandFixtureLogo } from "@/lib/brand/__fixtures__/brand-fixture-logos";
import { pngBytes } from "@/lib/brand/__fixtures__/png-bytes";
import { BRAND_LOGO_PREFIX } from "@/lib/brand-preference";
import { MARK_CREDIT_LINE, OVERVIEW_MARK_MIN_QR_MODULE_MM } from "@/lib/geometry/template";

const L = ORDER_FORM_LAYOUT;
const KEYS: RailSectionKey[] = ["nose", "center", "tail"];
const SYSTEMS: UnitsSystem[] = ["imperial", "metric"];

type LineItem = Extract<SheetItem, { kind: "line" }>;
type TextItem = Extract<SheetItem, { kind: "text" }>;
type RectItem = Extract<SheetItem, { kind: "rect" }>;
type PathItem = Extract<SheetItem, { kind: "path" }>;
type GroupItem = Extract<SheetItem, { kind: "group" }>;

type BoardInput = ReturnType<typeof orderFormInput>;

/** The VIEWER's own shared axis: the smallest axis minimum across its three sections (all open), with no cap — as `rail-band-editor.tsx` reads it. */
function viewerSharedAxisMin(board: BoardInput): Mm {
  return mm(Math.min(...KEYS.map((key) => board.railBandsOnBottom[key].bounds.xAxisMin)));
}

function pageInput(
  board: BoardInput,
  section: RailFullSizeInput["section"],
  extra: Partial<Pick<RailFullSizeInput, "finishedRail" | "ghostBands" | "brandLogo">> = {},
): RailFullSizeInput {
  return {
    section,
    output: board.railBandsOnBottom[section],
    sharedXAxisMin: viewerSharedAxisMin(board),
    system: board.system,
    finishedRail: extra.finishedRail ?? false,
    ghostBands: extra.ghostBands ?? false,
    brandLogo: extra.brandLogo ?? null,
  };
}

function itemsOf(input: RailFullSizeInput): SheetItem[] {
  return flattenItems(buildRailFullSizeSheet(input).pages[0].items);
}

function parts<T extends SheetItem>(items: SheetItem[], part: string): T[] {
  return items.filter((item) => "part" in item && item.part === part) as T[];
}

const SHORTBOARD = {
  imperial: orderFormInput({ system: "imperial" }),
  metric: orderFormInput({ system: "metric" }),
};

describe("the full-sized rail's page", () => {
  it("is one landscape page that prints at 100% on Letter or A4: the shorter long side across, the shorter short side down", () => {
    const doc = buildRailFullSizeSheet(pageInput(SHORTBOARD.imperial, "nose"));
    expect(doc.pages).toHaveLength(1);
    const page = doc.pages[0];
    expect(page.widthMm).toBe(Math.min(PAPER_MM.letter.height, PAPER_MM.a4.height));
    expect(page.heightMm).toBe(Math.min(PAPER_MM.letter.width, PAPER_MM.a4.width));
    expect(page.widthMm).toBeGreaterThan(page.heightMm);
    expect(page.widthMm).toBeLessThanOrEqual(PAPER_MM.letter.height);
    expect(page.widthMm).toBeLessThanOrEqual(PAPER_MM.a4.height);
    expect(page.heightMm).toBeLessThanOrEqual(PAPER_MM.letter.width);
    expect(page.heightMm).toBeLessThanOrEqual(PAPER_MM.a4.width);
    // The content stands inside today's 8 mm margin.
    expect(page.sheet).toEqual({ x: 8, y: 8, w: page.widthMm - 16, h: page.heightMm - 16 });
  });

  it("is saved as <section>-rail-full-size.pdf, titled with the section's name and `— Actual Size`", () => {
    for (const key of KEYS) {
      const doc = buildRailFullSizeSheet(pageInput(SHORTBOARD.imperial, key));
      expect(doc.fileName).toBe(`${key}-rail-full-size.pdf`);
      const name = key === "nose" ? "Nose" : key === "center" ? "Center" : "Tail";
      expect(doc.title).toBe(`${name} Rail — Actual Size`);
      expect(railFullSizeHeading(key)).toBe(`${name} Rail — Actual Size`);
      expect(doc.pages[0].label).toBe(`${name} Rail — Actual Size`);
      const heading = parts<TextItem>(itemsOf(pageInput(SHORTBOARD.imperial, key)), "rail-full-size-heading");
      expect(heading.map((t) => t.text)).toEqual([`${name} Rail — Actual Size`]);
    }
  });

  it("carries a sentence that speaks to paper (Print at 100%, check the bar with a ruler), not the dialog's sentence about a screen", () => {
    expect(RAIL_FULL_SIZE_CAVEAT).toBe("Print at 100% (Actual Size), then check the bar with a ruler.");
    expect(RAIL_FULL_SIZE_CAVEAT).not.toContain("screen");
    const lines = parts<TextItem>(itemsOf(pageInput(SHORTBOARD.imperial, "center")), "rail-full-size-caveat").map((t) => t.text);
    expect(lines.join(" ")).toBe(RAIL_FULL_SIZE_CAVEAT);
  });

  it("the printed sentence stays whole inside its line, wrapped no wider than its allowance and clear of the check bar, in both systems", () => {
    for (const system of SYSTEMS) {
      const input = pageInput(SHORTBOARD[system], "center");
      const frame = railFullSizeFrame(input);
      const texts = parts<TextItem>(itemsOf(input), "rail-full-size-caveat");
      expect(texts.length, `${system}: the sentence is drawn`).toBeGreaterThan(0);
      for (const text of texts) {
        const width = textWidthMm(text.text, text.sizePt, text.weight ?? 400);
        expect(width, `${system}: "${text.text}" fits its allowance`).toBeLessThanOrEqual(L.railFullSize.caveat.maxWidthMm + 1e-6);
        expect(text.x + width, `${system}: "${text.text}" ends before the check bar`).toBeLessThan(frame.checkBar.x);
        expect(text.y, `${system}: "${text.text}" is inside the heading-to-rule row`).toBeGreaterThan(frame.row.y);
        expect(text.y, `${system}: "${text.text}" is inside the heading-to-rule row`).toBeLessThan(frame.row.y + frame.row.h);
      }
    }
  });
});

describe("the full-sized rail is ruler-true (T-v6c-17: a cutting reference)", () => {
  for (const system of SYSTEMS) {
    for (const key of KEYS) {
      it(`${system}, ${key}: grid lines one inch (or 10 mm) apart on the board are exactly that far apart on the paper`, () => {
        const items = itemsOf(pageInput(SHORTBOARD[system], key));
        const grid = parts<LineItem>(items, "full-rail-grid");
        const vertical = grid.filter((line) => line.x1 === line.x2).map((line) => line.x1).sort((a, b) => a - b);
        const horizontal = grid.filter((line) => line.y1 === line.y2).map((line) => line.y1).sort((a, b) => a - b);
        expect(vertical.length).toBeGreaterThan(2);
        expect(horizontal.length).toBeGreaterThanOrEqual(2);
        const pitch = system === "imperial" ? inchesToMm(1) : 10;
        for (const run of [vertical, horizontal]) {
          for (let i = 1; i < run.length; i += 1) {
            expect(Math.abs(run[i] - run[i - 1] - pitch), `${system} ${key}: gap ${i}`).toBeLessThan(1e-3);
          }
        }
      });

      it(`${system}, ${key}: the plot is one inch of paper to one inch of board, in both directions`, () => {
        const frame = railFullSizeFrame(pageInput(SHORTBOARD[system], key));
        // A plot unit is 1/SCALE of an inch, so SCALE plot units are exactly an inch of paper.
        expect(frame.mmPerPlotUnit * SCALE).toBeCloseTo(inchesToMm(1), 9);
        // And the box the plot occupies is its own view box at that scale, neither shrunk nor stretched.
        const output = SHORTBOARD[system].railBandsOnBottom[key];
        expect(output).toBeDefined();
        expect(frame.plot.w / frame.mmPerPlotUnit).toBeGreaterThan(0);
        expect(frame.plot.h / frame.mmPerPlotUnit).toBeGreaterThan(0);
      });
    }

    it(`${system}: the check bar is exactly two inches long and captioned for the system`, () => {
      expect(CHECK_BAR_MM).toBeCloseTo(inchesToMm(2), 9);
      const items = itemsOf(pageInput(SHORTBOARD[system], "tail"));
      const bars = parts<RectItem>(items, "check-bar");
      expect(bars).toHaveLength(1);
      expect(Math.abs(bars[0].w - inchesToMm(2))).toBeLessThan(1e-3);
      expect(bars[0].fill).toBe(L.palette.ink);
      expect(bars[0].h).toBe(L.railFullSize.checkBar.heightMm);
      expect(bars[0].radiusMm).toBe(L.railFullSize.checkBar.radiusMm);
      const caption = parts<TextItem>(items, "check-bar-caption");
      expect(caption.map((t) => t.text)).toEqual([system === "imperial" ? 'Check bar: 2"' : "Check bar: 50.8 mm"]);
      expect(checkBarCaption(system)).toBe(caption[0].text);
    });
  }

  it("the check bar's caption stands centred under the bar, and the bar is at the right of its line", () => {
    const frame = railFullSizeFrame(pageInput(SHORTBOARD.imperial, "nose"));
    const caption = parts<TextItem>(flattenItems(frame.page.items), "check-bar-caption")[0];
    expect(caption.x).toBeCloseTo(frame.checkBar.x + frame.checkBar.w / 2, 9);
    expect(caption.align).toBe("center");
    expect(frame.checkBar.x + frame.checkBar.w).toBeCloseTo(frame.content.x + frame.content.w, 9);
  });
});

describe("the full-sized rail draws what the VIEWER draws", () => {
  it("with Finished Rail off draws no finished rail, and the key does not name it", () => {
    const items = itemsOf(pageInput(SHORTBOARD.imperial, "center"));
    expect(parts(items, "full-rail-finished")).toHaveLength(0);
    expect(parts(items, "full-rail-finished-fill")).toHaveLength(0);
    expect(parts<TextItem>(items, "rail-full-size-key-name").map((t) => t.text)).not.toContain("Finished Rail");
  });

  it("with Finished Rail on, fills the finished shape with the board's colour under everything and draws its ink line over the bands", () => {
    for (const key of KEYS) {
      const items = itemsOf(pageInput(SHORTBOARD.imperial, key, { finishedRail: true }));
      const fill = parts<PathItem>(items, "full-rail-finished-fill");
      const line = parts<PathItem>(items, "full-rail-finished");
      expect(fill, key).toHaveLength(1);
      expect(line, key).toHaveLength(1);
      expect(fill[0].fill).toBe(L.palette.boardFill);
      expect(fill[0].d.at(-1)).toEqual({ op: "Z" });
      expect(line[0].stroke).toBe(L.palette.ink);
      expect(line[0].strokeMm).toBeCloseTo(L.page1.railPlot.finishedMm, 9);
      expect(line[0].fill).toBeUndefined();
      // The fill is drawn before the grid and the bands; the line after the bands and before the dots.
      const order = items.map((item) => ("part" in item ? item.part : undefined));
      const at = (part: string) => order.indexOf(part);
      expect(at("full-rail-finished-fill")).toBeLessThan(at("full-rail-grid"));
      expect(at("full-rail-finished")).toBeGreaterThan(at("full-rail-band"));
      expect(at("full-rail-finished")).toBeLessThan(at("full-rail-dot"));
      const names = parts<TextItem>(items, "rail-full-size-key-name").map((t) => t.text);
      expect(names.at(-1), "the key ends with the finished rail").toBe("Finished Rail");
    }
  });

  it("the finished rail's shape sits on the true-size plot (its points stay inside the plot's box)", () => {
    const frame = railFullSizeFrame(pageInput(SHORTBOARD.imperial, "center", { finishedRail: true }));
    const fill = parts<PathItem>(flattenItems(frame.page.items), "full-rail-finished-fill")[0];
    for (const command of fill.d) {
      if (command.op === "Z") continue;
      const points = command.op === "C" ? [[command.x1, command.y1], [command.x2, command.y2], [command.x, command.y]] : [[command.x, command.y]];
      for (const [x, y] of points) {
        expect(x).toBeGreaterThanOrEqual(frame.plot.x - 1e-6);
        expect(x).toBeLessThanOrEqual(frame.plot.x + frame.plot.w + 1e-6);
        expect(y).toBeGreaterThanOrEqual(frame.plot.y - 1e-6);
        expect(y).toBeLessThanOrEqual(frame.plot.y + frame.plot.h + 1e-6);
      }
    }
  });

  it("with Ghost Bands on, the bands and their dots draw at the VIEWER's own strength, and the Apex Center dot does not fade", () => {
    const board = SHORTBOARD.imperial;
    const ghosted = buildRailFullSizeSheet(pageInput(board, "center", { finishedRail: true, ghostBands: true })).pages[0].items;
    const groups = flattenItems(ghosted).filter((item): item is GroupItem => item.kind === "group" && item.opacity !== undefined);
    expect(groups.length).toBeGreaterThan(1);
    for (const group of groups) expect(group.opacity).toBe(GHOST_BANDS_OPACITY);
    // Every band is inside the one faded group.
    const bandsGroup = groups.find((g) => g.part === "full-rail-bands-ghosted");
    if (!bandsGroup) throw new Error("no ghosted band group");
    expect(bandsGroup.items.length).toBeGreaterThan(3);
    for (const item of bandsGroup.items) expect((item as { part?: string }).part).toBe("full-rail-band");
    const flat = flattenItems(ghosted);
    expect(parts(flat, "full-rail-band")).toHaveLength(bandsGroup.items.length);
    // Every mark dot but the Apex Center's is faded; the Apex Center's is drawn at full strength.
    const fadedDots = groups.filter((g) => g.part === "full-rail-dot-ghosted");
    const allDots = parts<PathItem>(flat, "full-rail-dot");
    expect(fadedDots.length).toBe(allDots.length - 1);
    const strong = allDots.filter((dot) => !fadedDots.some((g) => g.items[0] === dot));
    expect(strong).toHaveLength(1);
  });

  it("with Ghost Bands on but Finished Rail off, nothing fades (the switch means nothing without the finished rail)", () => {
    const items = buildRailFullSizeSheet(pageInput(SHORTBOARD.imperial, "center", { finishedRail: false, ghostBands: true })).pages[0].items;
    const groups = flattenItems(items).filter((item): item is GroupItem => item.kind === "group" && item.opacity !== undefined);
    expect(groups).toHaveLength(0);
  });

  it("with Ghost Bands off, the bands are plain items at full strength", () => {
    const items = buildRailFullSizeSheet(pageInput(SHORTBOARD.imperial, "center", { finishedRail: true })).pages[0].items;
    const groups = flattenItems(items).filter((item): item is GroupItem => item.kind === "group" && item.opacity !== undefined);
    expect(groups).toHaveLength(0);
  });

  it("the key lists the legend's entries for the section, each with a swatch, in the legend's own order", () => {
    for (const finishedRail of [false, true]) {
      for (const key of KEYS) {
        const input = pageInput(SHORTBOARD.imperial, key, { finishedRail });
        const items = itemsOf(input);
        const expected = buildRailLegend(input.output, { finishedRail }).map((entry) => entry.label);
        const names = parts<TextItem>(items, "rail-full-size-key-name").map((t) => t.text);
        expect(names, `${key}, finishedRail ${finishedRail}`).toEqual(expected);
        expect(parts(items, "rail-full-size-key-swatch")).toHaveLength(expected.length);
      }
    }
  });
});

// ── The fits-the-page sweep ──

/** Every thickness, length and width at the corners of the editor's range (every foil station set to the one thickness). */
const CORNER_THICKNESSES_IN = [0.25, 3, 4, 5];

function cornerBoards(system: UnitsSystem): { label: string; thicknessIn: number; board: BoardInput }[] {
  const boards: { label: string; thicknessIn: number; board: BoardInput }[] = [];
  const lengths = [BOARD_LENGTH_RANGE_IN.min, WIDE_BOARD_FROM_LENGTH_IN, BOARD_LENGTH_RANGE_IN.max];
  for (const lengthIn of lengths) {
    const range = widePointWidthRangeIn(mm(inchesToMm(lengthIn)));
    for (const widthIn of [range.min, range.max]) {
      for (const thicknessIn of CORNER_THICKNESSES_IN) {
        boards.push({
          label: `${lengthIn}" x ${widthIn}" x ${thicknessIn}" ${system}`,
          thicknessIn,
          board: orderFormInput({ system, size: { lengthIn, widthIn }, foilThicknessIn: thicknessIn }),
        });
      }
    }
  }
  return boards;
}

function overlaps(a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean {
  return a.x < b.x + b.w - 1e-6 && b.x < a.x + a.w - 1e-6 && a.y < b.y + b.h - 1e-6 && b.y < a.y + a.h - 1e-6;
}

describe("the full-sized rail on the page for every board the editor can make, never shrunk (T-v6c-17)", () => {
  for (const system of SYSTEMS) {
    it(
      `${system}: the tallest rail fits; the heading, the bar, the plot and the key never overlap; every rail up to 3" thick fits across too`,
      { timeout: 240_000 },
      () => {
        let measured = 0;
        for (const { label, thicknessIn, board } of cornerBoards(system)) {
          for (const key of KEYS) {
            for (const switches of [{ finishedRail: false, ghostBands: false }, { finishedRail: true, ghostBands: true }]) {
              const frame = railFullSizeFrame(pageInput(board, key, switches));
              measured += 1;
              // Never shrunk: the plot is at one inch to the inch whatever the board.
              expect(frame.mmPerPlotUnit * SCALE, label).toBeCloseTo(inchesToMm(1), 9);
              // The tallest rail any board can make (a 5" thick one) fits down the page, key and all.
              expect(frame.overrun.bottom, `${label} ${key}: runs past the page's foot`).toBeLessThanOrEqual(1e-6);
              // Across: every rail of an ordinary thickness fits whole. (Thicker ones are the known gap, below.)
              if (thicknessIn <= 3) {
                expect(frame.overrun.left, `${label} ${key}: runs past the left edge`).toBeLessThanOrEqual(1e-6);
                expect(frame.overrun.right, `${label} ${key}: runs past the right edge`).toBeLessThanOrEqual(1e-6);
              }
              const boxes = { heading: frame.heading, row: frame.row, plot: frame.plot, key: frame.key, mark: frame.mark };
              const names = Object.keys(boxes) as (keyof typeof boxes)[];
              for (let i = 0; i < names.length; i += 1) {
                for (let j = i + 1; j < names.length; j += 1) {
                  if (boxes[names[j]].h === 0) continue;
                  expect(overlaps(boxes[names[i]], boxes[names[j]]), `${label} ${key}: ${names[i]} overlaps ${names[j]}`).toBe(false);
                }
              }
              expect(overlaps(frame.checkBar, frame.heading), `${label} ${key}: bar over heading`).toBe(false);
              expect(overlaps(frame.checkBar, frame.plot), `${label} ${key}: bar over plot`).toBe(false);
            }
          }
        }
        expect(measured).toBeGreaterThan(100);
      },
    );
  }

  // KNOWN GAP, awaiting the founder's decision (plan 09's SUMMARY): a very thick board on a wide one — a rail 4" or more thick on a
  // board at the wide end of its length's range — has a Domed Deck Band so long that its true-size plot is wider than the page's
  // 263 mm of content. Nothing is shrunk (that would break the ruler), so the plot is stood against the page's right edge: the rail
  // itself is whole and the far inboard end of the plot runs past the left. This test pins exactly which boards those are and how far,
  // so the gap is neither hidden nor silently changed; when the decision is made, this is the test that changes with it.
  it("pins the one known gap: only rails 4\" or thicker on the widest boards are wider than the page, by this much", { timeout: 240_000 }, () => {
    const wider: { label: string; key: string; overrunMm: number }[] = [];
    for (const { label, thicknessIn, board } of cornerBoards("imperial")) {
      for (const key of KEYS) {
        const frame = railFullSizeFrame(pageInput(board, key, { finishedRail: true, ghostBands: true }));
        if (frame.plot.w > frame.content.w + 1e-6) {
          expect(thicknessIn, `${label} ${key}`).toBeGreaterThanOrEqual(4);
          // The rail's own end (the plot's right) and the check bar stay on the page; only the inboard end is cut.
          expect(frame.overrun.right, `${label} ${key}`).toBeLessThanOrEqual(1e-6);
          expect(frame.overrun.left).toBeCloseTo(frame.plot.w - frame.content.w, 6);
          const apex = parts<LineItem>(flattenItems(frame.page.items), "full-rail-apex")[0];
          expect(apex.x1, `${label} ${key}: the apex line stays on the page`).toBeLessThanOrEqual(frame.content.x + frame.content.w);
          expect(apex.x1).toBeGreaterThanOrEqual(frame.content.x);
          wider.push({ label, key, overrunMm: frame.overrun.left });
        }
      }
    }
    expect(wider.length, "at least one board in the range is wider than the page").toBeGreaterThan(0);
    // The worst: a 31" wide board 5" thick, its Center rail, about 14.7 in across against the page's 10.4 in: 4.3 in (110 mm) of
    // the empty inboard end is cut.
    const worst = wider.reduce((a, b) => (b.overrunMm > a.overrunMm ? b : a));
    expect(worst.key).toBe("center");
    expect(worst.overrunMm).toBeGreaterThan(109);
    expect(worst.overrunMm).toBeLessThan(111);
    // Every rail of an ordinary thickness is whole on the page: the boards above are all 4" or thicker (checked per board above).
    expect(wider.every((entry) => /x [45]"/.test(entry.label))).toBe(true);
  });
});

// ── Proved from the PDF's own numbers (what a ruler on the paper would read), not from the description ──

/** A PDF point is 1/72 of an inch. */
const PT_PER_INCH = 72;

/** Every page-content stream in the PDF, opened and joined: the drawing operators jsPDF wrote. */
function pdfContents(doc: ReturnType<typeof buildRailFullSizeSheet>): { text: string; raw: string } {
  const bytes = Buffer.from(renderSheetDoc(doc, sheetFontsFromDisk()).output("arraybuffer"));
  const raw = bytes.toString("latin1");
  const out: string[] = [];
  for (const match of raw.matchAll(/stream\r?\n/g)) {
    const start = (match.index ?? 0) + match[0].length;
    const end = raw.indexOf("endstream", start);
    try {
      out.push(inflateSync(bytes.subarray(start, end)).toString("latin1"));
    } catch {
      // A font file or another stream that is not deflated: not page contents.
    }
  }
  return { text: out.join("\n"), raw };
}

/** The x of every vertical grid line and the y of every horizontal one the PDF strokes, in points, sorted. */
function pdfGridLines(contents: string): { vertical: number[]; horizontal: number[] } {
  const vertical: number[] = [];
  const horizontal: number[] = [];
  // The grid's own ink is the only one stroked `0.92 0.93 0.93`; each line is `x y m` / `x y l` / `S`.
  const pattern = /0\.92 0\.93 0\.93 RG\s+[\d.]+ w\s+\[[^\]]*\] [\d.]+ d\s+\d J\s+\d j\s+(-?[\d.]+) (-?[\d.]+) m\s+(-?[\d.]+) (-?[\d.]+) l\s+S/g;
  for (const m of contents.matchAll(pattern)) {
    const [x1, y1, x2, y2] = [m[1], m[2], m[3], m[4]].map(Number);
    if (Math.abs(x1 - x2) < 1e-9) vertical.push(x1);
    else if (Math.abs(y1 - y2) < 1e-9) horizontal.push(y1);
  }
  return { vertical: vertical.sort((a, b) => a - b), horizontal: horizontal.sort((a, b) => a - b) };
}

/** The width in points of the filled rounded bar the PDF draws at the check bar's height. */
function pdfCheckBarWidthPt(contents: string): number {
  const barHeightPt = (L.railFullSize.checkBar.heightMm / inchesToMm(1)) * PT_PER_INCH;
  const blocks = contents.matchAll(/((?:-?[\d.]+ -?[\d.]+(?: -?[\d.]+ -?[\d.]+ -?[\d.]+ -?[\d.]+)? [mlc]\s+)+)h\s+f/g);
  for (const block of blocks) {
    const xs: number[] = [];
    const ys: number[] = [];
    for (const line of block[1].trim().split(/\s*\n\s*/)) {
      const numbers = line.trim().split(/\s+/).slice(0, -1).map(Number);
      for (let i = 0; i < numbers.length; i += 2) {
        xs.push(numbers[i]);
        ys.push(numbers[i + 1]);
      }
    }
    if (Math.abs(Math.max(...ys) - Math.min(...ys) - barHeightPt) < 0.01) return Math.max(...xs) - Math.min(...xs);
  }
  throw new Error("the PDF holds no check bar");
}

describe("the PDF's own numbers: what a ruler on the printed page reads", () => {
  for (const system of SYSTEMS) {
    for (const key of KEYS) {
      it(`${system}, ${key}: a landscape page, grid lines exactly an inch (10 mm) apart, the check bar exactly 144 points (two inches)`, () => {
        const doc = buildRailFullSizeSheet(pageInput(SHORTBOARD[system], key, { finishedRail: true, ghostBands: true }));
        const { text, raw } = pdfContents(doc);
        // One landscape page of 279.4 x 210 mm: 792 x 595.28 points, which prints at 100% on Letter or A4.
        expect(raw.match(/\/Type\s*\/Page\b(?!s)/g)).toHaveLength(1);
        const box = raw.match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/);
        expect(box).not.toBeNull();
        expect(Number(box![1])).toBeCloseTo(792, 2);
        expect(Number(box![2])).toBeCloseTo(595.28, 2);
        expect(Number(box![1])).toBeGreaterThan(Number(box![2]));
        // The plot's grid, as the PDF strokes it.
        const grid = pdfGridLines(text);
        expect(grid.vertical.length).toBeGreaterThan(2);
        expect(grid.horizontal.length).toBeGreaterThanOrEqual(2);
        const pitchPt = system === "imperial" ? PT_PER_INCH : (10 / inchesToMm(1)) * PT_PER_INCH;
        for (const run of [grid.vertical, grid.horizontal]) {
          for (let i = 1; i < run.length; i += 1) expect(Math.abs(run[i] - run[i - 1] - pitchPt), `gap ${i}`).toBeLessThan(0.01);
        }
        // The check bar is two inches long: 144 points.
        expect(Math.abs(pdfCheckBarWidthPt(text) - 2 * PT_PER_INCH)).toBeLessThan(0.01);
      });
    }
  }
});

// ── The Shaper Assistant mark at the page's foot (quick 261209-keo; the founder, 2026-12-09: A1 "Under the rail", A2 "Shrink to fit") ──

describe("the Shaper Assistant mark under the full-sized rail (quick 261209-keo)", () => {
  const WIDE_LOGO = brandFixtureLogo("wide");
  /** The air above the block at the size it prints (the founder's second look: the Overview corner's size, air included). */
  const gapFor = (logo: typeof WIDE_LOGO | null) => L.railFullSize.mark.minGapAboveMm * markPrintScale(logo);
  const THICKNESSES_IN = Array.from({ length: 11 }, (_, i) => 2.5 + 0.25 * i);

  /** The test boards, and a 6'2" x 20.5" and a 12'0" x 31" board at every thickness from 2.5" to 5" in 1/4" steps. */
  function markBoards(): { label: string; thicknessIn: number | null; board: BoardInput }[] {
    const boards: { label: string; thicknessIn: number | null; board: BoardInput }[] = orderFormTestBoards().map(({ label, input }) => ({
      label,
      thicknessIn: null,
      board: input,
    }));
    for (const size of [{ lengthIn: 74, widthIn: 20.5 }, { lengthIn: 144, widthIn: 31 }]) {
      for (const thicknessIn of THICKNESSES_IN) {
        boards.push({
          label: `${size.lengthIn}" x ${size.widthIn}" x ${thicknessIn}"`,
          thicknessIn,
          board: orderFormInput({ system: "imperial", size, foilThicknessIn: thicknessIn }),
        });
      }
    }
    return boards;
  }

  it("is centred at the page's foot under the rail and its key, at its print size wherever there is room, smaller with its air on a thick rail, its QR squares never under 0.25 mm", { timeout: 240_000 }, () => {
    const smallest = { free: Infinity, premium: Infinity };
    const fullUpTo = { free: 0, premium: 0 };
    const shrunkFrom = { free: Infinity, premium: Infinity };
    for (const { label, thicknessIn, board } of markBoards()) {
      for (const key of KEYS) {
        for (const [kind, logo] of [["free", null], ["premium", WIDE_LOGO]] as const) {
          const frame = railFullSizeFrame(pageInput(board, key, { finishedRail: true, ghostBands: true, brandLogo: logo }));
          const block = markBlockFor(logo, "row");
          const GAP = gapFor(logo);
          const { content, mark } = frame;
          const name = `${label} ${key} ${kind}`;
          // Centred across the content box, its foot on the content box's foot, inside it.
          expect(mark.x + mark.w / 2, name).toBeCloseTo(content.x + content.w / 2, 6);
          expect(mark.y + mark.h, name).toBeCloseTo(content.y + content.h, 6);
          expect(mark.x, name).toBeGreaterThanOrEqual(content.x - 1e-6);
          expect(mark.x + mark.w, name).toBeLessThanOrEqual(content.x + content.w + 1e-6);
          expect(mark.w, name).toBeCloseTo(block.widthMm * mark.scale, 6);
          expect(mark.h, name).toBeCloseTo(block.heightMm * mark.scale, 6);
          // Its air, scaled with it, below the plot and the key.
          const occupied = Math.max(frame.plot.y + frame.plot.h, frame.key.y + frame.key.h);
          expect(mark.y - GAP * mark.scale, name).toBeGreaterThanOrEqual(occupied - 1e-6);
          // At its print size whenever the room allows; otherwise the block and its air shrink together to the room.
          const room = content.y + content.h - occupied;
          if (room >= block.heightMm + GAP) expect(mark.scale, name).toBe(1);
          else expect(mark.scale, name).toBeCloseTo(room / (block.heightMm + GAP), 9);
          // The QR's squares stay big enough to read.
          expect(mark.scale * block.qr.moduleMm, name).toBeGreaterThanOrEqual(OVERVIEW_MARK_MIN_QR_MODULE_MM);
          smallest[kind] = Math.min(smallest[kind], mark.scale * block.qr.moduleMm);
          if (thicknessIn !== null) {
            if (mark.scale === 1) fullUpTo[kind] = Math.max(fullUpTo[kind], thicknessIn);
            else shrunkFrom[kind] = Math.min(shrunkFrom[kind], thicknessIn);
          }
        }
      }
    }
    // At the Overview corner's size (0.534 mm squares free, 0.495 with an inch-tall logo) up to 4 1/2" thick, smaller from 4 3/4".
    // At 5" the QR squares are 0.285 mm free and 0.266 mm with the logo, on every section, board width and switch — over the
    // 0.25 mm floor, and the Mac's reader reads them off the rendered page.
    expect(fullUpTo.free).toBe(4.5);
    expect(fullUpTo.premium).toBe(4.5);
    expect(shrunkFrom.free).toBe(4.75);
    expect(shrunkFrom.premium).toBe(4.75);
    expect(smallest.free).toBeCloseTo(0.285, 3);
    expect(smallest.premium).toBeCloseTo(0.266, 3);
  });

  it("free: our wordmark and the line, no picture in the PDF", () => {
    const doc = buildRailFullSizeSheet(pageInput(SHORTBOARD.imperial, "center"));
    const items = flattenItems(doc.pages[0].items);
    expect(parts(items, "mark-qr")).toHaveLength(1);
    expect(parts(items, "mark-wordmark")).toHaveLength(1);
    expect(parts(items, "mark-logo")).toHaveLength(0);
    expect(parts<TextItem>(items, "mark-line").map((item) => item.text)).toEqual([MARK_CREDIT_LINE]);
    const { raw } = pdfContents(doc);
    expect(raw).not.toMatch(/\/Subtype\s*\/Image/);
  });

  it("premium: the shaper's logo in the wordmark's place, exactly one picture in the PDF, and the line", () => {
    const doc = buildRailFullSizeSheet(pageInput(SHORTBOARD.imperial, "center", { brandLogo: WIDE_LOGO }));
    const items = flattenItems(doc.pages[0].items);
    expect(parts(items, "mark-wordmark")).toHaveLength(0);
    expect(parts(items, "mark-logo")).toHaveLength(1);
    expect(parts<TextItem>(items, "mark-line").map((item) => item.text)).toEqual([MARK_CREDIT_LINE]);
    const raw = Buffer.from(renderSheetDoc(doc, sheetFontsFromDisk(), sheetImagesFromDisk(doc)).output("arraybuffer")).toString("latin1");
    const count = (pattern: RegExp) => raw.match(pattern)?.length ?? 0;
    expect(count(/\/Subtype\s*\/Image/g) - count(/\/SMask\s+\d+/g)).toBe(1);
  });

  it("a logo the PDF cannot read is left off; the QR code and the line still print", () => {
    const real = pngBytes(64, 32, () => [12, 84, 92, 255]);
    const bytes = Buffer.concat([real.subarray(0, 33), Buffer.from("not a picture, only words. ".repeat(40), "latin1")]);
    const logo = { src: BRAND_LOGO_PREFIX + bytes.toString("base64"), width: 64, height: 32 };
    const doc = buildRailFullSizeSheet(pageInput(SHORTBOARD.imperial, "center", { brandLogo: logo }));
    const raw = Buffer.from(renderSheetDoc(doc, sheetFontsFromDisk(), sheetImagesFromDisk(doc)).output("arraybuffer")).toString("latin1");
    expect(raw.startsWith("%PDF-")).toBe(true);
    expect(raw).not.toMatch(/\/Subtype\s*\/Image/);
    const items = flattenItems(doc.pages[0].items);
    expect(parts(items, "mark-qr")).toHaveLength(1);
    expect(parts(items, "mark-line")).toHaveLength(1);
  });

  it("nothing else on the page moves for the mark: the heading, the line, the plot and the key are where they were", () => {
    for (const key of KEYS) {
      const free = railFullSizeFrame(pageInput(SHORTBOARD.imperial, key, { finishedRail: true }));
      const premium = railFullSizeFrame(pageInput(SHORTBOARD.imperial, key, { finishedRail: true, brandLogo: WIDE_LOGO }));
      for (const box of ["heading", "row", "checkBar", "plot", "key"] as const) expect(premium[box]).toEqual(free[box]);
    }
  });
});
