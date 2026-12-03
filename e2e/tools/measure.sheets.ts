import { expect, test, type Page } from "@playwright/test";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { bottomSheetLayout } from "../../components/summary/bottom-sheet-fit";
import { inchesToMm, type UnitsSystem } from "../../lib/geometry/units";
import { dismissChrome, openSummaryForPrint, toolBoards, type ToolBoard } from "./sheets-boards";

/**
 * Measures every sheet SUMMARY prints today, at the computer's print size (quick 261202-v6c, plan 01, D-01).
 *
 * For each board in `sheets-boards.ts`, in each system it names: open SUMMARY on the board, switch the page to print media,
 * fire the same `beforeprint` the print button's handler listens for (it pins the printed box and tells the drawings to
 * settle), wait two frames, then walk every element of every `[data-order-form-sheet]` and record, per element, its box
 * relative to its sheet, its type and its borders — written to `<plan folder>/measurements/<board>-<system>.json`. Lengths are
 * read in dots from the browser and turned into millimetres here, through `inchesToMm`.
 *
 * Then `261202-v6c-MEASUREMENTS.md` is written from those files: one section per page, a table per kind of part. Plans 02-06
 * build their pages from it.
 *
 *     PW_PORT=3141 npx playwright test -c e2e/tools/playwright.sheets.config.ts measure.sheets.ts
 */

const PLAN_FOLDER = join(__dirname, "../../.planning/quick/261202-v6c-summary-s-order-form-prints-as-a-pdf-and");
const MEASUREMENTS_DIR = join(PLAN_FOLDER, "measurements");
const MEASUREMENTS_MD = join(PLAN_FOLDER, "261202-v6c-MEASUREMENTS.md");

/** What one element measures as, in dots, straight from the browser. */
interface RawMeasure {
  tag: string;
  /** `data-*` hooks and the form's own `order-form-*` class names. */
  hooks: string[];
  classes: string;
  text: string | null;
  box: [number, number, number, number];
  font: null | {
    px: number;
    weight: number;
    trackingPx: number;
    transform: string;
    lineHeightPx: number | null;
    color: string;
    family: string;
  };
  border: { top: number; right: number; bottom: number; left: number; color: string } | null;
  radiusPx: number | null;
  background: string | null;
  svg: null | { viewBox: string; scale: number };
}

interface RawSheet {
  title: string;
  box: [number, number, number, number];
  elements: RawMeasure[];
}

/** The page-side walk. It returns dots; nothing here converts a length. */
function walkSheets(): RawSheet[] {
  const sheets = [...document.querySelectorAll<HTMLElement>("[data-order-form-sheet]")];
  return sheets.map((sheet) => {
    const sheetRect = sheet.getBoundingClientRect();
    const elements: RawMeasure[] = [];
    const visit = (el: Element, insideSvg: boolean) => {
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") return;
      const rect = el.getBoundingClientRect();
      const tag = el.tagName.toLowerCase();
      const isSvgRoot = tag === "svg";
      const isSvgText = insideSvg && (tag === "text" || tag === "tspan");
      // Inside a drawing only its text and its root are of interest; its paths are the drawing's own business.
      if (insideSvg && !isSvgText) {
        for (const child of el.children) visit(child, true);
        return;
      }
      const ownText = [...el.childNodes]
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent ?? "")
        .join("")
        .replace(/\s+/g, " ")
        .trim();
      const hooks = [...el.getAttributeNames()].filter((name) => name.startsWith("data-")).map((name) => name);
      const orderClasses = (el.getAttribute("class") ?? "").split(/\s+/).filter((c) => c.startsWith("order-form-"));
      const widths = ["Top", "Right", "Bottom", "Left"].map((side) => {
        const key = `border${side}Width` as "borderTopWidth";
        return style.borderStyle === "none" ? 0 : Number.parseFloat(style[key]);
      });
      const hasBorder = widths.some((w) => w > 0);
      const svgScale = isSvgText ? ((el as SVGGraphicsElement).getScreenCTM()?.a ?? 1) : 1;
      let font: RawMeasure["font"] = null;
      if (ownText.length > 0 || isSvgText) {
        const lh = Number.parseFloat(style.lineHeight);
        font = {
          px: Number.parseFloat(style.fontSize) * svgScale,
          weight: Number.parseInt(style.fontWeight, 10),
          trackingPx: style.letterSpacing === "normal" ? 0 : Number.parseFloat(style.letterSpacing) * svgScale,
          transform: style.textTransform,
          lineHeightPx: Number.isFinite(lh) ? lh : null,
          color: style.fill && isSvgText ? style.fill : style.color,
          family: style.fontFamily.split(",")[0].trim(),
        };
      }
      const bg = style.backgroundColor;
      const filled = bg && bg !== "rgba(0, 0, 0, 0)" && bg !== "transparent";
      const radius = Number.parseFloat(style.borderTopLeftRadius);
      let svg: RawMeasure["svg"] = null;
      if (isSvgRoot) {
        const s = el as SVGSVGElement;
        const vb = s.viewBox.baseVal;
        svg = { viewBox: `${vb.x} ${vb.y} ${vb.width} ${vb.height}`, scale: vb.width > 0 ? rect.width / vb.width : 1 };
      }
      if (rect.width > 0 || rect.height > 0) {
        elements.push({
          tag,
          hooks,
          classes: orderClasses.join(" "),
          text: ownText.length > 0 ? ownText : isSvgText ? (el.textContent ?? "").trim() : null,
          box: [rect.left - sheetRect.left, rect.top - sheetRect.top, rect.width, rect.height],
          font,
          border: hasBorder
            ? { top: widths[0], right: widths[1], bottom: widths[2], left: widths[3], color: style.borderTopColor }
            : null,
          radiusPx: radius > 0 ? radius : null,
          background: filled ? bg : null,
          svg,
        });
      }
      for (const child of el.children) visit(child, insideSvg || isSvgRoot);
    };
    for (const child of sheet.children) visit(child, false);
    const mark = sheet.lastElementChild?.textContent?.replace(/\s+/g, " ").trim() ?? "";
    return { title: mark, box: [0, 0, sheetRect.width, sheetRect.height] as [number, number, number, number], elements };
  });
}

/** Dots (CSS pixels, 96 to the inch) as millimetres on the paper, to a hundredth. */
const mmOf = (dots: number): number => Math.round(inchesToMm(dots / 96) * 100) / 100;
/** CSS pixels as printed points. */
const ptOf = (dots: number): number => Math.round(dots * 0.75 * 100) / 100;

export interface Measure {
  tag: string;
  hooks: string[];
  classes: string;
  text: string | null;
  /** x, y, width, height from the sheet's top-left, millimetres. */
  box: [number, number, number, number];
  type: null | { pt: number; weight: number; trackingEm: number; transform: string; lineHeightPt: number | null; color: string; family: string };
  border: null | { top: number; right: number; bottom: number; left: number; color: string };
  radiusMm: number | null;
  background: string | null;
  svg: null | { viewBox: string; scale: number };
}

export interface MeasuredSheet {
  title: string;
  widthMm: number;
  heightMm: number;
  elements: Measure[];
}

function toMillimetres(raw: RawSheet): MeasuredSheet {
  return {
    title: raw.title,
    widthMm: mmOf(raw.box[2]),
    heightMm: mmOf(raw.box[3]),
    elements: raw.elements.map((e) => ({
      tag: e.tag,
      hooks: e.hooks,
      classes: e.classes,
      text: e.text,
      box: e.box.map(mmOf) as Measure["box"],
      type: e.font && {
        pt: ptOf(e.font.px),
        weight: e.font.weight,
        trackingEm: e.font.px > 0 ? Math.round((e.font.trackingPx / e.font.px) * 1000) / 1000 : 0,
        transform: e.font.transform,
        lineHeightPt: e.font.lineHeightPx === null ? null : ptOf(e.font.lineHeightPx),
        color: e.font.color,
        family: e.font.family,
      },
      border: e.border && {
        top: mmOf(e.border.top),
        right: mmOf(e.border.right),
        bottom: mmOf(e.border.bottom),
        left: mmOf(e.border.left),
        color: e.border.color,
      },
      radiusMm: e.radiusPx === null ? null : mmOf(e.radiusPx),
      background: e.background,
      svg: e.svg && { viewBox: e.svg.viewBox, scale: Math.round(e.svg.scale * 1e4) / 1e4 },
    })),
  };
}

async function frames(page: Page, count: number): Promise<void> {
  for (let i = 0; i < count; i++) await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
}

async function measureBoard(page: Page, entry: ToolBoard, system: UnitsSystem): Promise<MeasuredSheet[]> {
  await openSummaryForPrint(page, entry, system);
  await page.emulateMedia({ media: "print" });
  await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
  await frames(page, 2);
  await page.waitForTimeout(400);
  const raw = await page.evaluate(walkSheets);
  return raw.map(toMillimetres);
}

const outputs: { entry: ToolBoard; system: UnitsSystem; sheets: MeasuredSheet[] }[] = [];

test.describe.configure({ mode: "serial" });

test.describe("today's sheets, measured at the computer's print size", () => {
  test.beforeEach(async ({ page }) => {
    await dismissChrome(page);
  });

  for (const entry of toolBoards()) {
    for (const system of entry.systems) {
      test(`${entry.name} (${system})`, async ({ page }) => {
        const sheets = await measureBoard(page, entry, system);
        expect(sheets.length).toBeGreaterThanOrEqual(2);
        // The sheet box is the same on every sheet.
        for (const sheet of sheets) {
          expect(sheet.widthMm).toBeCloseTo(sheets[0].widthMm, 1);
          expect(sheet.heightMm).toBeCloseTo(sheets[0].heightMm, 1);
        }
        mkdirSync(MEASUREMENTS_DIR, { recursive: true });
        writeFileSync(
          join(MEASUREMENTS_DIR, `${entry.name}-${system}.json`),
          JSON.stringify({ board: entry.name, note: entry.note, system, sheets }, null, 1) + "\n",
        );
        outputs.push({ entry, system, sheets });
      });
    }
  }

  test("the boards are the cases their names say (non-vacuity)", () => {
    const by = (name: string) => toolBoards().find((b) => b.name === name)!;
    const layout = (name: string, system: UnitsSystem = "imperial") => {
      const b = by(name).board;
      return bottomSheetLayout(b.resolved, b.board, system, b.frontPair);
    };
    expect(layout("bottom-one-cut").sheets).toBe(1);
    expect(layout("bottom-tables-own-sheet").tablesOnOwnSheet).toBe(true);
    expect(layout("bottom-notes-own-sheet").notesOnOwnSheet.length).toBeGreaterThan(0);
    expect(layout("bottom-split-12ft").tablesSplit).toBe(true);
  });

  test("write 261202-v6c-MEASUREMENTS.md from the measurement files", () => {
    const files = readdirSync(MEASUREMENTS_DIR).filter((f) => f.endsWith(".json")).sort();
    expect(files.length).toBeGreaterThan(0);
    const order = toolBoards().map((b) => b.name);
    const data = files
      .map((f) => JSON.parse(readFileSync(join(MEASUREMENTS_DIR, f), "utf8")) as { board: string; note: string; system: UnitsSystem; sheets: MeasuredSheet[] })
      // The first board in the tool's own list is each page's reference, imperial before metric.
      .sort((a, b) => order.indexOf(a.board) - order.indexOf(b.board) || (a.system === b.system ? 0 : a.system === "imperial" ? -1 : 1));
    writeFileSync(MEASUREMENTS_MD, measurementsMarkdown(data));
  });
});

/* ------------------------------------------------------------------ the report */

type Row = { board: string; system: UnitsSystem; sheet: MeasuredSheet };

/** Which page a measured sheet is, by the title in its page mark. */
function pageKind(sheet: MeasuredSheet): string {
  const t = sheet.title.toUpperCase();
  if (t.includes("CUSTOM SURFBOARD ORDER")) return "Page 1 — the order form";
  if (t.includes("SHAPER REFERENCE")) return "Page 2 — the shaper's reference";
  if (t.includes("RAIL BAND REFERENCE")) return "The Rail Band Instructions page";
  if (t.includes("READING THE TABLES")) return "Bottom Contours — the notes sheet";
  if (t.includes("TABLES")) return "Bottom Contours — the tables' own sheet";
  if (t.includes("DEPTHS")) return "Bottom Contours — the depths sheet (tables split)";
  if (t.includes("LAYOUT MARKS")) return "Bottom Contours — the layout marks sheet (tables split)";
  if (t.includes("BOTTOM CONTOURS")) return "Bottom Contours — the page";
  return `Other (${sheet.title})`;
}

/** The CSS rule or component that sets a part: found from its hooks, its classes and the kind of part it is. */
function ruleOf(e: Measure): string {
  const rules: string[] = [];
  const cls = e.classes.split(" ").filter(Boolean);
  for (const c of cls) {
    const key = c.replace("order-form-", "");
    if (["caption", "micro", "value", "row", "group", "dim", "wordmark"].includes(key)) rules.push(`.${c} → --order-form-${key} (order-form.css)`);
    else if (key === "spine") rules.push(".order-form-spine (24 dots wide, print shade fill)");
    else if (key === "left-col") rules.push(".order-form-left-col (32% of the column)");
    else if (key === "planing-col") rules.push(".order-form-planing-col (28% of the column, min-content floor)");
    else if (key === "logo-col") rules.push(".order-form-logo-col");
    else rules.push(`.${c}`);
  }
  for (const h of e.hooks) if (!h.startsWith("data-slot")) rules.push(h);
  return rules.slice(0, 3).join("; ") || "—";
}

const f1 = (n: number) => (Math.round(n * 100) / 100).toString();

function boxCell(e: Measure): string {
  return `${f1(e.box[0])}, ${f1(e.box[1])}, ${f1(e.box[2])} × ${f1(e.box[3])}`;
}

function typeCell(e: Measure): string {
  if (!e.type) return "—";
  const t = e.type;
  const bits = [`${f1(t.pt)} pt`, `w${t.weight}`];
  if (t.trackingEm) bits.push(`track ${t.trackingEm} em`);
  if (t.transform !== "none") bits.push(t.transform);
  bits.push(t.color);
  return bits.join(", ");
}

function esc(text: string): string {
  return text.replace(/\|/g, "\\|");
}

function tableFor(rows: Measure[]): string {
  const out = ["| Part | Box x, y, w × h (mm) | Type | Set by |", "|---|---|---|---|"];
  for (const e of rows) {
    const name = esc(e.text ? `"${e.text.length > 46 ? `${e.text.slice(0, 45)}…` : e.text}"` : `${e.tag}${e.classes ? `.${e.classes.split(" ")[0]}` : ""}`);
    out.push(`| ${name} | ${boxCell(e)} | ${typeCell(e)} | ${esc(ruleOf(e))} |`);
  }
  return out.join("\n");
}

/** A structural fingerprint, to say whether two measurements of one page are the same layout. */
function sameStructure(a: MeasuredSheet, b: MeasuredSheet): boolean {
  return a.elements.length === b.elements.length && a.elements.every((e, i) => e.tag === b.elements[i].tag);
}

function differences(a: Row, b: Row): string[] {
  if (!sameStructure(a.sheet, b.sheet)) {
    return [`its layout has ${a.sheet.elements.length} measured parts for ${a.board} (${a.system}) and ${b.sheet.elements.length} for ${b.board} (${b.system}): the content differs, not just the figures.`];
  }
  const lines: string[] = [];
  a.sheet.elements.forEach((e, i) => {
    const o = b.sheet.elements[i];
    const moved = e.box.some((v, k) => Math.abs(v - o.box[k]) > 0.2);
    const typeChanged = e.type && o.type && (Math.abs(e.type.pt - o.type.pt) > 0.05 || e.type.weight !== o.type.weight);
    if (moved || typeChanged) {
      lines.push(`${e.text ? `"${e.text.slice(0, 30)}"` : `${e.tag}${e.classes ? `.${e.classes.split(" ")[0]}` : ""}`}: ${boxCell(e)} → ${boxCell(o)}${typeChanged ? ` (type ${typeCell(e)} → ${typeCell(o)})` : ""}`);
    }
  });
  return lines;
}

const SECTION_ORDER = [
  "Page 1 — the order form",
  "Page 2 — the shaper's reference",
  "Bottom Contours — the page",
  "Bottom Contours — the tables' own sheet",
  "Bottom Contours — the notes sheet",
  "Bottom Contours — the depths sheet (tables split)",
  "Bottom Contours — the layout marks sheet (tables split)",
  "The Rail Band Instructions page",
];

function measurementsMarkdown(data: { board: string; note: string; system: UnitsSystem; sheets: MeasuredSheet[] }[]): string {
  const rows: Row[] = data.flatMap((d) => d.sheets.map((sheet) => ({ board: d.board, system: d.system, sheet })));
  const sheetBox = data[0].sheets[0];
  const out: string[] = [];
  out.push("# Today's printed sheets, measured at the computer's print size");
  out.push("");
  out.push(
    "Written by `e2e/tools/measure.sheets.ts` (quick 261202-v6c, plan 01) from `measurements/*.json`. Plans 02-06 build each page of the PDF from this file. " +
      "Every figure was read off SUMMARY in print media in headless Chromium at the computer's print width (the sheet pinned to the printable box by `order-form.css` and `use-print-fit.ts`), " +
      "boxes in millimetres from the sheet's own top-left corner, type in points (CSS px × 0.75), colours as the browser reports them. Dots become millimetres through `inchesToMm`.",
  );
  out.push("");
  out.push("## The sheet");
  out.push("");
  out.push(
    `Every sheet measured **${f1(sheetBox.widthMm)} × ${f1(sheetBox.heightMm)} mm** — the printable page less the 8 mm margin, with half a percent spare in height (the CSS: width \`min(8.5in, 8.27in) − 16mm\` = 8.27in less 16 mm; height \`(min(11in, 11.69in) − 16mm) × 0.995\`). ` +
      "Note that 8.27in is 210.058 mm, 0.058 mm wider than A4: the PDF's sheet is exactly A4 less both margins (194 mm), which is the same sheet to within a fortieth of a millimetre.",
  );
  out.push("");
  out.push("The sheet's own border, padding and the gap between its bands, as the browser reports them:");
  out.push("");
  const first = rows.find((r) => pageKind(r.sheet) === SECTION_ORDER[0])?.sheet;
  const sheetEl = first?.elements[0];
  if (sheetEl) out.push(`- First element of page 1 (the header band): ${boxCell(sheetEl)} mm. The CSS asks for a 1.5-dot sheet border, but the browser lays a border out at a whole dot: 1 dot (0.26 mm). Padding is 6 dots (1.59 mm), so content starts 1.85 mm in; bands are 4 dots (1.06 mm) apart (\`gap-1\`). Every border and rule on the sheet that the CSS gives as 1.5 dots is likewise 1 dot (0.26 mm) here.`);
  out.push("");

  out.push("## How to read the tables, and what the browser does that the CSS does not say");
  out.push("");
  out.push("- Boxes are the element's border box from the sheet's top-left corner; type is the computed size in points (dots × 0.75); a `track` figure is letter-spacing as a share of the type size.");
  out.push("- **Borders lay out at a whole dot.** The CSS gives the sheet, the strip's rule and page 1's rails 1.5 dots; the browser draws 1 dot (0.26 mm). The PDF uses 0.265 mm for every one of them.");
  out.push("- **A text baseline is not where the font metrics alone put it.** The browser rounds a font's ascent and descent to whole dots and floors the half-leading, so a baseline sits at `floor((line − (ascent + descent)) / 2) + ascent` dots below the line's top. Page 2's strip and page mark baselines in `order-form-layout.ts` (4.498 mm and 3.704 mm) and a caption's (4.235 mm with a note beside it, 3.97 mm alone) are worked that way and checked against the measured logo and link boxes.");
  out.push("- **The column's space-sharing is plain flexbox.** Page 2's Rail Bands row and the Fin Placement box share what the Shaper Use Only box leaves in 1.6 : 1, but neither shrinks under its own content (`min-height: min-content`): on the Shortboard the Fin Placement box is held at its content height (79.88 mm, a hair over its 79.55 mm share) and the rail row takes the rest (126.97 mm).");
  out.push("- **Letter-spaced text is measured with the spacing after its last letter too** (the `Shaping Data` spine label's 34.52 mm includes one trailing space of 0.15 em).");
  out.push("");
  for (const kind of SECTION_ORDER) {
    const of = rows.filter((r) => pageKind(r.sheet) === kind);
    if (of.length === 0) continue;
    const canon = of[0];
    out.push(`## ${kind}`);
    out.push("");
    out.push(`Measured on **${canon.board}** (${canon.system}); ${of.length} measurement${of.length === 1 ? "" : "s"} of this page in all (${of.map((r) => `${r.board} ${r.system}`).join(", ")}).`);
    out.push("");
    const bordered = canon.sheet.elements.filter((e) => e.border || e.background);
    out.push("### Boxes and fills");
    out.push("");
    out.push("| Part | Box x, y, w × h (mm) | Border (mm) / radius / fill | Set by |");
    out.push("|---|---|---|---|");
    for (const e of bordered) {
      const b = e.border ? `border ${f1(e.border.top)}/${f1(e.border.right)}/${f1(e.border.bottom)}/${f1(e.border.left)} ${e.border.color}` : "no border";
      const r = e.radiusMm ? `, radius ${f1(e.radiusMm)}` : "";
      const bg = e.background ? `, fill ${e.background}` : "";
      const name = `${e.tag}${e.classes ? `.${e.classes.split(" ")[0]}` : ""}${e.text ? ` "${esc(e.text.slice(0, 24))}"` : ""}`;
      out.push(`| ${name} | ${boxCell(e)} | ${b}${r}${bg} | ${esc(ruleOf(e))} |`);
    }
    out.push("");
    out.push("### Text");
    out.push("");
    out.push(tableFor(canon.sheet.elements.filter((e) => e.type && e.text && e.tag !== "svg")));
    out.push("");
    const drawings = canon.sheet.elements.filter((e) => e.svg);
    if (drawings.length > 0) {
      out.push("### Drawings (each `<svg>`: its view box, its drawn box and scale)");
      out.push("");
      out.push("| Drawing | Drawn box x, y, w × h (mm) | View box | Scale (dots per view-box unit) |");
      out.push("|---|---|---|---|");
      for (const e of drawings) out.push(`| svg${e.hooks.length ? ` ${esc(e.hooks.join(" "))}` : ""} | ${boxCell(e)} | ${e.svg!.viewBox} | ${e.svg!.scale} |`);
      out.push("");
    }
    // What changes between measurements of the same page.
    const others = of.slice(1);
    if (others.length > 0) {
      out.push("### What differs between boards and systems");
      out.push("");
      for (const o of others) {
        const diffs = differences(canon, o);
        const restructured = diffs.length === 1 && diffs[0].startsWith("its layout has");
        const head = `- **${o.board} (${o.system})** against ${canon.board} (${canon.system}): `;
        if (restructured) {
          out.push(`${head}${diffs[0]}`);
          continue;
        }
        out.push(`${head}${diffs.length === 0 ? "identical boxes and type." : `${diffs.length} part${diffs.length === 1 ? "" : "s"} differ.`}`);
        for (const line of diffs.slice(0, 14)) out.push(`  - ${line}`);
        if (diffs.length > 14) out.push(`  - … and ${diffs.length - 14} more (see \`measurements/${o.board}-${o.system}.json\`).`);
      }
      out.push("");
    }
  }
  return out.join("\n") + "\n";
}
