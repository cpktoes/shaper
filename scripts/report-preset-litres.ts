/**
 * THE PRESETS' LITRES, BEFORE AND AFTER THEIR BLANKS MOVE TO THE MAKERS' FILES (Phase 22, D-05, D-06,
 * D-21): for each of the four presets, the same captured blank at the same placement, worked out once
 * with the blank's printed catalogue rows and once with the shipped catalogue (the CSVs with the makers'
 * Shape3D figures laid over them), and printed as one markdown table — the blank's length and centre
 * thickness, the board's litres, and whether the board still fits its blank the way ROCKER judges it.
 *
 *   npx --no-install tsx --tsconfig ./tsconfig.json scripts/report-preset-litres.ts
 *   npx --no-install tsx --tsconfig ./tsconfig.json scripts/report-preset-litres.ts --write
 *   npx --no-install tsx --tsconfig ./tsconfig.json scripts/report-preset-litres.ts --before <module.json> --write
 *
 * `--before` names a copy of `lib/blanks/preset-blanks.generated.json` as it shipped before (for example
 * `git show <commit>:lib/blanks/preset-blanks.generated.json > /tmp/before.json`): the "before" side then
 * reads each preset's pick, placement and blank record from it, so a preset whose blank or placement
 * changed is compared with what it really opened in. Without it the "before" side is the printed
 * catalogue's record of the preset's current blank at its current placement.
 *
 * run from the repository root. (Phase 12 D-20: nothing in package.json — no npm script, no
 * dependency; `--no-install` means npx can only run the tsx already in node_modules, never download
 * one.) It reads no database: the printed catalogue comes from the committed CSVs under
 * db/seed/blanks/ through the CSV reader, and the shipped one through `readShippedCatalog`
 * (lib/blanks/shipped-catalog.ts), which lays the committed `shape3d-blanks.generated.json` over it.
 *
 * Every figure is the app's own: the litres are `summarizeDesign` over `presetDesignFields(preset)`
 * with the preset card's own volume settings (`presetSummary`, lib/geometry/summary-line.ts), the
 * blank's figures come from `prepareBlank`, and "fits" is ROCKER's own verdict with the default fit
 * settings — both floors (`floorCheck`: at least Extra Length longer than the board, and room at the
 * centre) and the foam fit where the board sits (`fitAt`). Only the blank's record differs between the
 * two columns — never the pick or the placement, which are the preset's own as it stands.
 *
 * Under the table, for each preset that does not fit its file-backed blank: what is short and by how
 * much, the nearest placement on that blank where it fits (when only the foam fit fails), and the blank
 * the app's own rule picks for the preset from the shipped catalogue (`provisionalPresetPick`), with
 * the board's litres in it.
 *
 * `--write` also writes it all to
 * .planning/phases/22-high-res-blanks-from-the-makers-shape3d-files/22-06-PRESET-LITRES.md under a dated
 * heading. Without it nothing is written anywhere.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { isPickable } from "@/lib/blanks/catalog";
import { presetDesignFields, presetFitContext, provisionalPresetPick, type PresetBlanksModule } from "@/lib/blanks/preset-blanks";
import { readSeedCatalog } from "@/lib/blanks/seed-files";
import { readShippedCatalog } from "@/lib/blanks/shipped-catalog";
import { DEFAULT_FIT_DEFAULTS, toFitSettings } from "@/lib/fit-defaults-preference";
import type { BlankRecord } from "@/lib/geometry/blank";
import { boardOnBlank, fitAt, floorCheck, judgeBlank, prepareBlank } from "@/lib/geometry/blank-fit";
import { summarizeDesign, type DesignSummaryFields } from "@/lib/geometry/design";
import { BOARD_PRESETS, type BoardPreset } from "@/lib/geometry/presets";
import { formatInchesFraction, formatWholeMm, mm, type Mm } from "@/lib/geometry/units";
import { DEFAULT_VOLUME_SPEC } from "@/lib/geometry/volume";

const OUTPUT = path.resolve(
  process.cwd(),
  ".planning/phases/22-high-res-blanks-from-the-makers-shape3d-files/22-06-PRESET-LITRES.md",
);
const SETTINGS = toFitSettings(DEFAULT_FIT_DEFAULTS);

/** Why a board does not fit its blank, in a shaper's words, or null when it fits. */
interface Verdict {
  fits: boolean;
  reasons: string[];
  /** True when the floors pass and only the foam fit where the board sits fails. */
  onlyPlacement: boolean;
}

interface Side {
  blankLength: Mm;
  blankCentre: Mm;
  blankLitres: number | null;
  fromFile: boolean;
  litres: number;
  verdict: Verdict;
}

/** A catalogue record by maker and name, or a plain-English stop when the catalogue lost it. */
function recordOf(catalogue: readonly BlankRecord[], which: { vendor: string; name: string }, where: string): BlankRecord {
  const record = catalogue.find((blank) => blank.vendor === which.vendor && blank.name === which.name);
  if (!record) throw new Error(`The ${where} catalogue no longer carries ${which.vendor} ${which.name}.`);
  return record;
}

/** `75 1/4" (1911 mm)` — inches to the sixteenth with whole millimetres beside. */
function both(value: Mm): string {
  return `${formatInchesFraction(value)} (${formatWholeMm(value)} mm)`;
}

/** ROCKER's verdict for the preset's own board in this blank at this placement: both floors, then the foam fit. */
function verdictOf(preset: BoardPreset, record: BlankRecord, placement: Mm): Verdict {
  const prepared = prepareBlank(record);
  const ctx = presetFitContext(preset);
  const floors = floorCheck(prepared, ctx.board, SETTINGS);
  const reasons: string[] = [];
  if (floors.lengthShortBy !== null) {
    reasons.push(
      `it is ${both(floors.lengthShortBy)} too short — the board asks for at least ${formatInchesFraction(SETTINGS.extraLength)} of spare length ` +
        `(the blank is ${both(prepared.lengthMm)}, the board ${both(ctx.board.length)})`,
    );
  }
  if (floors.centerShortBy !== null) reasons.push(`it is ${both(floors.centerShortBy)} too thin at its centre`);
  const here = fitAt(boardOnBlank(prepared, ctx.board, placement), ctx.halfWidthAt, ctx.widePointStation, SETTINGS);
  if (!here.fits) {
    const kind = { thin: "too thin", runsOut: "runs out of foam", wide: "too narrow" }[here.worst.kind];
    const where = here.worst.station <= 0 ? "the board's tail" : `${formatInchesFraction(here.worst.station)} from the board's tail`;
    reasons.push(`where it sits the blank is ${kind} at ${where} by ${both(here.worst.amount)}`);
  }
  return { fits: reasons.length === 0, reasons, onlyPlacement: floors.passes && !here.fits };
}

/** One preset worked out in the given copy of its blank — the pick is the preset's own, and so is the placement
 * unless another is handed in. */
function side(preset: BoardPreset, record: BlankRecord, placement?: Mm): Side {
  const base = presetDesignFields(preset);
  const at = placement ?? base.blank.placement;
  const fields: DesignSummaryFields = {
    ...base,
    blank: { ...base.blank, copy: record, placement: at },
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
    verdict: verdictOf(preset, record, at),
  };
}

function placementWords(placement: Mm): string {
  return placement === 0 ? "centred" : `${formatInchesFraction(placement)} toward the nose`;
}

function fitWord(verdict: Verdict): string {
  return verdict.fits ? "fits" : "DOES NOT FIT";
}

function signed(value: number): string {
  return `${value >= 0 ? "+" : "−"}${Math.abs(value).toFixed(2)}`;
}

/** What a shaper would read for a preset that does not fit its file-backed blank, and the app's own ways out. */
function misfitNote(preset: BoardPreset, record: BlankRecord, after: Side, shipped: readonly BlankRecord[]): string {
  const base = presetDesignFields(preset);
  const lines = [
    `**${preset.name}** on ${record.vendor} ${record.name} from its file, ${placementWords(base.blank.placement)}: ${after.verdict.reasons.join("; ")}.`,
  ];
  if (after.verdict.onlyPlacement) {
    const verdict = judgeBlank(prepareBlank(record), presetFitContext(preset), SETTINGS);
    if (verdict.fits) {
      const there = side(preset, record, verdict.placement);
      lines.push(
        `- On the same blank it fits ${placementWords(verdict.placement)} (the fit search's own placement), where the board reads ${there.litres.toFixed(2)} L.`,
      );
    }
  }
  const prepared = shipped.filter(isPickable).map(prepareBlank);
  const rulePick = (from: readonly ReturnType<typeof prepareBlank>[], lead: string) => {
    const rule = provisionalPresetPick(preset, from);
    const ruleRecord = recordOf(shipped, rule, "shipped");
    const there = side(preset, ruleRecord, rule.placementMm);
    lines.push(
      `- ${lead} picks ${ruleRecord.vendor} ${ruleRecord.name}${ruleRecord.curves ? " (from its maker's file)" : " (printed catalogue only)"}, ` +
        `${both(there.blankLength)} long, ${placementWords(rule.placementMm)}, where the board reads ${there.litres.toFixed(2)} L and ${fitWord(there.verdict)}.`,
    );
  };
  rulePick(
    prepared,
    "The app's own rule for a preset with no captured blank (the fitting blank closest to the board's length, ties to less spare centre foam)",
  );
  rulePick(
    prepared.filter((blank) => blank.record.vendor === record.vendor),
    `The same rule among ${record.vendor} blanks only`,
  );
  return lines.join("\n");
}

/** The "before" side of one preset: which blank, where, and its record. */
interface Before {
  record: BlankRecord;
  placement: Mm;
}

function beforeOf(preset: BoardPreset, printed: readonly BlankRecord[], module: PresetBlanksModule | null): Before {
  if (!module) {
    const { copy, placement } = presetDesignFields(preset).blank;
    return { record: recordOf(printed, copy, "printed"), placement };
  }
  const pick = module.picks[preset.id];
  if (!pick) throw new Error(`The --before module has no pick for the ${preset.name}.`);
  const record = module.blanks.find((blank) => blank.vendor === pick.vendor && blank.name === pick.name);
  if (!record) throw new Error(`The --before module does not carry ${pick.vendor} ${pick.name}.`);
  return { record, placement: mm(pick.placementMm) };
}

function report(beforeModule: PresetBlanksModule | null): string[] {
  const printed = readSeedCatalog();
  const shipped = readShippedCatalog();
  const rows = [
    "| Preset | Before: blank, placement | After: blank, placement | Blank length, before → after | Blank centre thickness, before → after | Blank litres, before → after | Board litres, before → after | Change | Fits, before → after |",
    "|---|---|---|---|---|---|---|---|---|",
  ];
  const notes: string[] = [];
  for (const preset of BOARD_PRESETS as readonly BoardPreset[]) {
    const { copy: pick, placement } = presetDesignFields(preset).blank;
    const was = beforeOf(preset, printed, beforeModule);
    const before = side(preset, was.record, was.placement);
    const afterRecord = recordOf(shipped, pick, "shipped");
    const after = side(preset, afterRecord);
    if (!after.fromFile) throw new Error(`${preset.name}: ${pick.vendor} ${pick.name} has no maker's file in the shipped catalogue.`);
    const litresOf = (value: number | null) => (value === null ? "—" : value.toFixed(2));
    const source = (record: BlankRecord) => (record.curves ? "from its file" : "printed");
    rows.push(
      `| ${preset.name} | ${was.record.vendor} ${was.record.name} (${source(was.record)}), ${placementWords(was.placement)} | ` +
        `${pick.vendor} ${pick.name} (${source(afterRecord)}), ${placementWords(placement)} | ${both(before.blankLength)} → ${both(after.blankLength)} | ` +
        `${both(before.blankCentre)} → ${both(after.blankCentre)} | ${litresOf(before.blankLitres)} → ${litresOf(after.blankLitres)} | ` +
        `${before.litres.toFixed(2)} → ${after.litres.toFixed(2)} | ${signed(after.litres - before.litres)} L | ` +
        `${fitWord(before.verdict)} → ${fitWord(after.verdict)} |`,
    );
    if (!after.verdict.fits) notes.push(misfitNote(preset, afterRecord, after, shipped));
  }
  return notes.length === 0 ? rows : [...rows, "", ...notes.flatMap((note) => [note, ""])];
}

function main(): void {
  const args = process.argv.slice(2);
  const write = args.includes("--write");
  const at = args.indexOf("--before");
  const beforePath = at === -1 ? undefined : args[at + 1];
  if (at !== -1 && (!beforePath || beforePath.startsWith("--"))) throw new Error("--before needs the path of a preset-blanks module.");
  const beforeModule = beforePath ? (JSON.parse(readFileSync(path.resolve(process.cwd(), beforePath), "utf8")) as PresetBlanksModule) : null;
  const lines = report(beforeModule);
  console.log(lines.join("\n"));
  if (!write) return;
  const today = new Date().toISOString().slice(0, 10);
  const text = [
    `# The four presets' litres, before and after their blanks move to the makers' files — ${today}`,
    "",
    "Every number below was worked out by the app's own maths (`summarizeDesign` over `presetDesignFields`, the preset " +
      "card's own settings; the blank's figures from `prepareBlank`; \"fits\" is ROCKER's own verdict with the default fit " +
      "settings — at least 2\" of spare length, room at the centre, and the foam fit where the board sits) by " +
      "`scripts/report-preset-litres.ts`. " +
      (beforeModule
        ? "\"Before\" is each preset as it opened before this change — its blank, placement and the blank's rows from the preset " +
          "module that shipped then; \"after\" is the preset as it stands, in its blank from the maker's Shape3D file."
        : "\"Before\" is the preset's own blank and placement with the printed catalogue's rows; \"after\" the same with the " +
          "figures from the maker's Shape3D file."),
    "",
    ...lines,
  ].join("\n");
  writeFileSync(OUTPUT, `${text.trimEnd()}\n`);
  console.log(`wrote ${path.relative(process.cwd(), OUTPUT)}`);
}

try {
  main();
} catch (error: unknown) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
