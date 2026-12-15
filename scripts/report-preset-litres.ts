/**
 * THE PRESETS' LITRES, BEFORE AND AFTER THEIR BLANKS MOVE TO THE MAKERS' FILES (Phase 22, D-05, D-06,
 * D-21): for each of the four presets, the same captured blank at the same placement, worked out once
 * with the blank's printed catalogue rows and once with the shipped catalogue (the CSVs with the makers'
 * Shape3D figures laid over them), and printed as one markdown table — the blank's length and centre
 * thickness, the board's litres, and whether the board still fits where it sits.
 *
 *   npx --no-install tsx --tsconfig ./tsconfig.json scripts/report-preset-litres.ts
 *   npx --no-install tsx --tsconfig ./tsconfig.json scripts/report-preset-litres.ts --write
 *
 * run from the repository root. (Phase 12 D-20: nothing in package.json — no npm script, no
 * dependency; `--no-install` means npx can only run the tsx already in node_modules, never download
 * one.) It reads no database: the printed catalogue comes from the committed CSVs under
 * db/seed/blanks/ through the CSV reader, and the shipped one through `readShippedCatalog`
 * (lib/blanks/shipped-catalog.ts), which lays the committed `shape3d-blanks.generated.json` over it.
 *
 * Every figure is the app's own: the litres are `summarizeDesign` over `presetDesignFields(preset)`
 * with the preset card's own volume settings (`presetSummary`, lib/geometry/summary-line.ts), the
 * blank's figures come from `prepareBlank`, and the fit from `boardFigures` with the default fit
 * settings. Only the blank's record differs between the two columns — never the pick or the placement.
 *
 * `--write` also writes the table to
 * .planning/phases/22-high-res-blanks-from-the-makers-shape3d-files/22-06-PRESET-LITRES.md under a dated
 * heading. Without it nothing is written anywhere.
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { presetDesignFields, presetFitContext } from "@/lib/blanks/preset-blanks";
import { readSeedCatalog } from "@/lib/blanks/seed-files";
import { readShippedCatalog } from "@/lib/blanks/shipped-catalog";
import { DEFAULT_FIT_DEFAULTS, toFitSettings } from "@/lib/fit-defaults-preference";
import { boardFigures } from "@/lib/geometry/before-after";
import type { BlankRecord } from "@/lib/geometry/blank";
import { boardOnBlank, fitAt, judgeBlank, prepareBlank } from "@/lib/geometry/blank-fit";
import { LIVE_DESIGN_RULES, summarizeDesign, type DesignSummaryFields } from "@/lib/geometry/design";
import { BOARD_PRESETS, type BoardPreset } from "@/lib/geometry/presets";
import { formatInchesFraction, formatWholeMm, type Mm } from "@/lib/geometry/units";
import { DEFAULT_VOLUME_SPEC } from "@/lib/geometry/volume";

const OUTPUT = path.resolve(
  process.cwd(),
  ".planning/phases/22-high-res-blanks-from-the-makers-shape3d-files/22-06-PRESET-LITRES.md",
);
const SETTINGS = toFitSettings(DEFAULT_FIT_DEFAULTS);

interface Side {
  blankLength: Mm;
  blankCentre: Mm;
  blankLitres: number | null;
  fromFile: boolean;
  litres: number;
  fits: boolean | null;
}

/** A catalogue record by maker and name, or a plain-English stop when the catalogue lost it. */
function recordOf(catalogue: readonly BlankRecord[], which: { vendor: string; name: string }, where: string): BlankRecord {
  const record = catalogue.find((blank) => blank.vendor === which.vendor && blank.name === which.name);
  if (!record) throw new Error(`The ${where} catalogue no longer carries ${which.vendor} ${which.name}.`);
  return record;
}

/**
 * One preset worked out in the given copy of its blank — the pick is the preset's own, and so is the
 * placement unless another is handed in (the nearest fitting one, for the note under the table).
 */
function side(preset: BoardPreset, record: BlankRecord, placement?: Mm): Side {
  const base = presetDesignFields(preset);
  const fields: DesignSummaryFields = {
    ...base,
    blank: { ...base.blank, copy: record, placement: placement ?? base.blank.placement },
    railsImportFoilThickness: true,
    volume: DEFAULT_VOLUME_SPEC,
  };
  const prepared = prepareBlank(record);
  return {
    blankLength: prepared.lengthMm,
    blankCentre: prepared.centerThicknessMm,
    blankLitres: record.volumeLitres,
    fromFile: record.curves !== undefined,
    litres: summarizeDesign(fields).volumeLitres,
    fits: boardFigures(fields, LIVE_DESIGN_RULES, SETTINGS).fits,
  };
}

/** `75 1/4" (1911 mm)` — inches to the sixteenth with whole millimetres beside. */
function both(value: Mm): string {
  return `${formatInchesFraction(value)} (${formatWholeMm(value)} mm)`;
}

function fitWord(fits: boolean | null): string {
  return fits === null ? "no blank" : fits ? "fits" : "DOES NOT FIT";
}

function signed(value: number): string {
  return `${value >= 0 ? "+" : "−"}${Math.abs(value).toFixed(2)}`;
}

/**
 * For a preset that does not fit its file-backed blank where it sits: what is short, where, by how much,
 * and the nearest placement where it fits (the fit search's own answer — where the slider lands when the
 * blank is picked) with the board's litres there.
 */
function misfitNote(preset: BoardPreset, record: BlankRecord): string {
  const base = presetDesignFields(preset);
  const prepared = prepareBlank(record);
  const ctx = presetFitContext(preset);
  const here = fitAt(boardOnBlank(prepared, ctx.board, base.blank.placement), ctx.halfWidthAt, ctx.widePointStation, SETTINGS);
  const kind = { thin: "too thin", runsOut: "runs out of foam", wide: "too narrow" }[here.worst.kind];
  const verdict = judgeBlank(prepared, ctx, SETTINGS);
  const where = here.worst.station <= 0 ? "the board's tail" : `${formatInchesFraction(here.worst.station)} from the board's tail`;
  const short = `${preset.name}: on ${record.vendor} ${record.name} from its file, at its captured placement ` +
    `(${formatInchesFraction(base.blank.placement)} toward the nose), the blank is ${kind} at ${where} by ${both(here.worst.amount)}.`;
  if (!verdict.fits) return `${short} It fits nowhere on this blank.`;
  const there = side(preset, record, verdict.placement);
  return `${short} The nearest placement where it fits is ${both(verdict.placement)} toward the nose, where the board reads ` +
    `${there.litres.toFixed(2)} L.`;
}

function table(): string[] {
  const printed = readSeedCatalog();
  const shipped = readShippedCatalog();
  const rows = [
    "| Preset | Blank | Blank length, printed → file | Blank centre thickness, printed → file | Blank litres, printed → file | Board litres, printed → file | Change | Fits, printed → file |",
    "|---|---|---|---|---|---|---|---|",
  ];
  const notes: string[] = [];
  for (const preset of BOARD_PRESETS as readonly BoardPreset[]) {
    const pick = presetDesignFields(preset).blank.copy;
    const before = side(preset, recordOf(printed, pick, "printed"));
    const after = side(preset, recordOf(shipped, pick, "shipped"));
    if (!after.fromFile) throw new Error(`${preset.name}: ${pick.vendor} ${pick.name} has no maker's file in the shipped catalogue.`);
    const litresOf = (value: number | null) => (value === null ? "—" : value.toFixed(2));
    rows.push(
      `| ${preset.name} | ${pick.vendor} ${pick.name} | ${both(before.blankLength)} → ${both(after.blankLength)} | ` +
        `${both(before.blankCentre)} → ${both(after.blankCentre)} | ${litresOf(before.blankLitres)} → ${litresOf(after.blankLitres)} | ` +
        `${before.litres.toFixed(2)} → ${after.litres.toFixed(2)} | ${signed(after.litres - before.litres)} L | ` +
        `${fitWord(before.fits)} → ${fitWord(after.fits)} |`,
    );
    if (after.fits === false) notes.push(misfitNote(preset, recordOf(shipped, pick, "shipped")));
  }
  return notes.length === 0 ? rows : [...rows, "", ...notes];
}

function main(): void {
  const write = process.argv.slice(2).includes("--write");
  const rows = table();
  console.log(rows.join("\n"));
  if (!write) return;
  const today = new Date().toISOString().slice(0, 10);
  const text = [
    `# The four presets' litres, before and after their blanks move to the makers' files — ${today}`,
    "",
    "Every number below was worked out by the app's own maths (`summarizeDesign` over `presetDesignFields`, the preset " +
      "card's own settings; the blank's figures from `prepareBlank`; the fit with the default fit settings) by " +
      "`scripts/report-preset-litres.ts`, once with the blank's printed catalogue rows and once with the figures from its " +
      "maker's Shape3D file, keeping each preset's own blank and placement.",
    "",
    ...rows,
    "",
  ].join("\n");
  writeFileSync(OUTPUT, text);
  console.log(`wrote ${path.relative(process.cwd(), OUTPUT)}`);
}

try {
  main();
} catch (error: unknown) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
