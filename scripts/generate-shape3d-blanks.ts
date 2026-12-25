/**
 * GENERATED FILE PRODUCER — writes db/seed/blanks/shape3d-blanks.generated.json: the curves, six-inch
 * stations, lengths and litres of every catalogue blank whose maker sent the founder its Shape3D design
 * file (Phase 22, D-01, D-02, D-05 to D-07), plus two small oracle fixtures the tests read in place of
 * the files. The output is generated and must never be hand-edited; re-run this script.
 *
 *   npx --no-install tsx --tsconfig ./tsconfig.json scripts/generate-shape3d-blanks.ts
 *
 * run from the repository root, ON THE FOUNDER'S MACHINE ONLY: it is the one piece of code that reads
 * db/seed/blanks/3D_blank_files/, which git ignores and which never leaves that folder (D-01, D-02).
 * It exits 1 with a plain sentence where the folder is absent (a worktree, CI). Nothing in package.json
 * — `--no-install` means npx can only run the tsx already in node_modules. No database is involved.
 *
 * What it writes holds only the catalogue's own figures: the maker and blank name as the catalogue
 * spells them, the six-inch stations, the thinned curves, a length, litres and the plug rockers' names
 * from an allow-list — never a file's bytes, a file's name, or any text from inside a file. Every
 * string passes `assertGeneratedStrings` and every blank passes the app's own blank shape rule before
 * a byte is written. Running it twice writes the same bytes.
 *
 * It reads every maker in the table below — US Blanks, Arctic Foam, Marko Foam and Millennium Foam
 * (quick 261218-rkt) — groups each maker's files by the catalogue blank their NAME keys to, keeps the
 * newest revision where a maker re-issued a file (D-14), drops duplicates, holds what only the founder
 * can settle, chooses each blank's default rocker
 * (the maker's own default where the maker-default table names one with a file — quick 261218-fe8 —
 * else Natural, else the plug closest to the printed rocker, D-09 / D-18), and writes the review report
 * (D-14) beside the generated file: db/seed/blanks/shape3d-review.md.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { BLANK_STATIONS_MAX, BLANK_VALUE_MAX_MM, blankRecordShapeSchema, isPickable } from "@/lib/blanks/catalog";
import { readSeedCatalog } from "@/lib/blanks/seed-files";
import { SHAPE3D_SAMPLES_PER_SEGMENT, densePolyline, envelopeAt } from "@/lib/blanks/shape3d/bezier";
import {
  curvesIdentical,
  printedRockerOnFile,
  rockerRmsMm,
  stationOnFileMm,
  type PrintedRocker,
} from "@/lib/blanks/shape3d/default-entry";
import { assertGeneratedStrings } from "@/lib/blanks/shape3d/gate";
import { GENERATED_NOTE, type GeneratedBlank, type GeneratedBlanksFile } from "@/lib/blanks/shape3d/generated-file";
import { chooseMakerDefault, rockerAtPrintedStations, type MakerDefaultChoice } from "@/lib/blanks/shape3d/maker-defaults";
import { arcticKey } from "@/lib/blanks/shape3d/match-arctic";
import { markoBlankFor, markoProtectedBlankFor } from "@/lib/blanks/shape3d/match-marko";
import { keepNewestRevisions, millenniumKey } from "@/lib/blanks/shape3d/match-millennium";
import { usBlanksKey, usBlanksRockerName } from "@/lib/blanks/shape3d/match-us-blanks";
import { NEW_BLANK_LINKS, isNewBlank, newBlankKey, newBlankRecordFields } from "@/lib/blanks/shape3d/new-blanks";
import { normaliseRemainder, plugNameFor } from "@/lib/blanks/shape3d/plug-names";
import { renderReviewReport, type MakerDefaultRow, type ReviewReport } from "@/lib/blanks/shape3d/review-report";
import {
  isDesignFileName,
  isOldFileName,
  scanShape3d,
  type Bezier3d,
  type Shape3dReadable,
} from "@/lib/blanks/shape3d/scan";
import { sixInchStations } from "@/lib/blanks/shape3d/stations";
import { THIN_TOLERANCE_MM, thinToKnots } from "@/lib/blanks/shape3d/thin";
import { DEFAULT_FIT_DEFAULTS } from "@/lib/fit-defaults-preference";
import type { BlankCurves, BlankRecord, BlankRockerOption, BlankStation, Knot } from "@/lib/geometry/blank";
import { NATURAL_ROCKER_OPTION_NAME } from "@/lib/geometry/blank-rockers";
import { lengthShortBy, prepareBlank } from "@/lib/geometry/blank-fit";
import { centimetresToMm, decilitresToLitres, inchesToMm, mm, mmToCentimetres } from "@/lib/geometry/units";

const ROOT = process.cwd();
const FILES_DIR = path.resolve(ROOT, "db/seed/blanks/3D_blank_files");
const OUTPUT = path.resolve(ROOT, "db/seed/blanks/shape3d-blanks.generated.json");
const REPORT = path.resolve(ROOT, "db/seed/blanks/shape3d-review.md");
const ORACLE = path.resolve(ROOT, "lib/blanks/__fixtures__/shape3d-oracle.json");
const THINNING_ORACLE = path.resolve(ROOT, "lib/blanks/__fixtures__/shape3d-thinning-oracle.json");

/** The step along the board, and the finer step within TIP_ZONE_MM of each tip (research Pitfall 3). */
const STEP_MM = 1;
const TIP_STEP_MM = 0.05;
const TIP_ZONE_MM = 15;

/** The most rocker entries one blank may carry; a run over it stops (threat T-22-09). */
const MAX_ENTRIES = 8;

/** A printed station disagreeing with its file by more than this is listed for the founder (D-14). */
const DISAGREEMENT_MM = inchesToMm(0.25);

/** What a file's NAME says it is: the blank (catalogue or new), and which rocker. */
interface Keyed {
  name: string;
  /** The plug rocker's name, or null for the blank's Natural rocker. */
  rockerName: string | null;
  /** True when the file's name says Natural only by saying nothing after the series (Arctic `80_SB`, `93_LB_Plug`). */
  bare: boolean;
  /** How new the file is, from a revision mark in its name (Millennium only, D-14); absent for every other maker. */
  revision?: number;
}

/** One maker's folder and how its file names key the catalogue. */
interface Maker {
  vendor: string;
  folder: string;
  /** What a readable file is, from its name; null when the name keys no blank. */
  key(fileName: string): Keyed | null;
  /** The blank a protected file would be, for the skip list; null when the file is unknown. */
  protectedBlank(fileName: string): string | null;
}

const MAKERS: Maker[] = [
  {
    vendor: "US Blanks",
    folder: "USblanks",
    key(fileName) {
      const keyed = usBlanksKey(fileName);
      return keyed ? { name: keyed.key, rockerName: usBlanksRockerName(keyed.rest), bare: false } : null;
    },
    protectedBlank: (fileName) => usBlanksKey(fileName)?.key ?? null,
  },
  {
    vendor: "Arctic Foam",
    folder: "Arctic",
    key(fileName) {
      const keyed = arcticKey(fileName);
      if (!keyed) return null;
      return { name: keyed.key, rockerName: plugNameFor(keyed.rest), bare: normaliseRemainder(keyed.rest) === "" };
    },
    protectedBlank: (fileName) => arcticKey(fileName)?.key ?? null,
  },
  {
    vendor: "Marko Foam",
    folder: "Marko",
    key(fileName) {
      const blank = markoBlankFor(fileName);
      if (blank === null) return null;
      return { name: typeof blank === "string" ? blank : blank.newName, rockerName: null, bare: false };
    },
    protectedBlank: markoProtectedBlankFor,
  },
  {
    // Millennium names each file with its catalogue code (quick 261218-rkt): one file per blank, always
    // the blank's Natural — no Millennium file is a plug rocker, and Millennium has named no standard one.
    vendor: "Millennium Foam",
    folder: "Millennium",
    key(fileName) {
      const keyed = millenniumKey(fileName);
      return keyed ? { name: keyed.key, rockerName: null, bare: false, revision: keyed.revision } : null;
    },
    protectedBlank: (fileName) => millenniumKey(fileName)?.key ?? null,
  },
];

/** Blanks held on their printed stations, never shipped from their file (D-19). */
const HELD_BLANKS: { vendor: string; name: string; reason: string }[] = [
  {
    vendor: "US Blanks",
    name: `10'6"AX`,
    reason: "the file's outline is 9.4 cm narrower than its own stated width and the print (D-19); keeps its printed stations",
  },
  {
    // The founder's answer, 2026-12-18 (quick 261218-rkt, Q1): hold it, as US Blanks 10'6"AX.
    vendor: "Millennium Foam",
    name: `9'5"P`,
    reason:
      "the file's outline is 4.75 cm (1 7/8\") narrower than its own stated width and the print — as US Blanks 10'6\"AX (D-19); keeps its printed stations",
  },
];

/**
 * Questions the founder wants put to a maker about a blank that did ship (his rulings of 2026-12-21, quick
 * 261221-uix), written into the report's asks in its own "what — why" style. A question for a blank that
 * did not ship stops the run, so a stale one can never linger.
 */
const MAKER_QUESTIONS: { vendor: string; name: string; ask: string }[] = [
  {
    // D-03, D-04: the July 2026 file carries the 6'11"F's mould in its name but is a 6'9" board.
    vendor: "Millennium Foam",
    name: `6'9"F`,
    ask:
      "what this blank is — its file's name also carries the 6'11\"F's mould, yet it reads as a 6'9\" board, so the app " +
      "lists it as a blank of its own and the 6'11\"F keeps its April 2026 file",
  },
  {
    // D-02: the January 2026 file for the 6'11"P is a near-copy of the 6'11"F.
    vendor: "Millennium Foam",
    name: `6'11"P`,
    ask:
      "a current file — the January 2026 file received for this blank reads as the 6'11\"F (its width, thickness and " +
      "litres), so the app uses the older file that matches the print",
  },
];

/** One rocker variant read from a file: the figures shipped, and the header kept for the oracle. */
interface Variant {
  file: string;
  rockerName: string | null;
  bare: boolean;
  /** The file's revision rank (Millennium only, D-14). */
  revision?: number;
  lengthMm: number;
  volumeLitres: number | null;
  stations: BlankStation[];
  curves: BlankCurves;
  scan: Shape3dReadable;
  truth: ReturnType<typeof trueCurve>;
}

/** One catalogue blank (or new blank) and every file read for it. */
interface Group {
  vendor: string;
  name: string;
  /** The printed catalogue's record, or null for a new blank (D-13). */
  record: BlankRecord | null;
  variants: Variant[];
}

function round(value: number, places: number): number {
  const factor = 10 ** places;
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

/** Where to read the curve: every STEP_MM along the board, every TIP_STEP_MM near each tip. */
function sampleXs(lengthMm: number): number[] {
  const xs: number[] = [];
  const tipSteps = Math.round(TIP_ZONE_MM / TIP_STEP_MM);
  for (let i = 0; i <= tipSteps; i++) xs.push(i * TIP_STEP_MM);
  for (let x = Math.floor(TIP_ZONE_MM / STEP_MM) * STEP_MM + STEP_MM; x < lengthMm - TIP_ZONE_MM; x += STEP_MM) xs.push(x);
  for (let i = tipSteps; i >= 0; i--) xs.push(lengthMm - i * TIP_STEP_MM);
  // Every whole millimetre in the nose's fine zone too: a nose tip zone starts wherever the blank's
  // length puts it, so without these the gate would hold the fine grid but not the whole millimetres.
  for (let x = Math.ceil(lengthMm - TIP_ZONE_MM); x < lengthMm; x += STEP_MM) xs.push(x);
  const sorted = xs.map((x) => round(x, 6)).sort((a, b) => a - b);
  return sorted.filter((x, i) => x >= 0 && x <= lengthMm && (i === 0 || x - sorted[i - 1] > 1e-6));
}

/** The three attribute curves of a scan at any distance from the tail, in millimetres. */
function trueCurve(scan: Shape3dReadable, file: string) {
  const need = (curve: Bezier3d | null, what: string) => {
    if (!curve) throw new Error(`${file}: no ${what} curve`);
    return densePolyline(curve, SHAPE3D_SAMPLES_PER_SEGMENT);
  };
  const outline = need(scan.outline, "outline");
  const bottom = need(scan.bottom, "bottom");
  const deck = need(scan.deck, "deck");
  const bottomCm = (xMm: number) => envelopeAt(bottom, mmToCentimetres(mm(xMm)), 2, "min");
  return {
    rocker: (xMm: number) => centimetresToMm(bottomCm(xMm)),
    thickness: (xMm: number) =>
      centimetresToMm(envelopeAt(deck, mmToCentimetres(mm(xMm)), 2, "max") - bottomCm(xMm)),
    width: (xMm: number) => centimetresToMm(2 * envelopeAt(outline, mmToCentimetres(mm(xMm)), 1, "max")),
  };
}

function variantOf(scan: Shape3dReadable, keyed: Keyed, file: string, printedLitres: number | null): Variant {
  const lengthMm = round(centimetresToMm(scan.header.lengthCm), 3);
  const truth = trueCurve(scan, file);
  const xs = sampleXs(lengthMm);
  const thin = (at: (x: number) => number): Knot[] => thinToKnots(xs.map((x) => ({ x, y: at(x) })), THIN_TOLERANCE_MM);
  const curves: BlankCurves = { rocker: thin(truth.rocker), thickness: thin(truth.thickness), width: thin(truth.width) };
  const stations = sixInchStations(mm(lengthMm), truth);
  const volumeLitres =
    scan.header.volumeDl === null ? printedLitres : round(decilitresToLitres(scan.header.volumeDl), 2);
  return {
    file,
    rockerName: keyed.rockerName,
    bare: keyed.bare,
    ...(keyed.revision !== undefined ? { revision: keyed.revision } : {}),
    lengthMm,
    volumeLitres,
    stations,
    curves,
    scan,
    truth,
  };
}

/** Every check the plan names, before anything is written. Throws naming the blank. */
function assertVariant(where: string, variant: Pick<Variant, "stations" | "curves">): void {
  for (const [name, knots] of Object.entries(variant.curves) as [string, Knot[]][]) {
    knots.forEach(([x, y], i) => {
      if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(y) > BLANK_VALUE_MAX_MM) {
        throw new Error(`${where}: ${name} knot ${i} is out of range`);
      }
      if (i > 0 && !(x > knots[i - 1][0])) throw new Error(`${where}: ${name} knots do not run tail to nose`);
    });
  }
  if (variant.stations.length > BLANK_STATIONS_MAX) throw new Error(`${where}: too many stations`);
  variant.stations.forEach((station, i) => {
    if (i > 0 && !(station.fromTailMm > variant.stations[i - 1].fromTailMm)) {
      throw new Error(`${where}: stations do not run tail to nose`);
    }
    for (const value of [station.rockerMm, station.thicknessMm, station.widthMm]) {
      if (value === null || !Number.isFinite(value) || Math.abs(value) > BLANK_VALUE_MAX_MM) {
        throw new Error(`${where}: station ${station.label} is out of range`);
      }
    }
  });
}

function pretty(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

/** What an entry is called in the report: its plug name, or Natural. */
function entryLabel(variant: Pick<Variant, "rockerName" | "bare">): string {
  if (variant.rockerName !== null) return variant.rockerName;
  return variant.bare ? "Natural (a file named with no rocker)" : "Natural";
}

/** The day the generator ran, by the machine's own clock, `YYYY-MM-DD`. */
function today(): string {
  const now = new Date();
  const two = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

const byVendorThenName = (a: { vendor: string; name: string }, b: { vendor: string; name: string }) =>
  a.vendor !== b.vendor ? (a.vendor < b.vendor ? -1 : 1) : a.name < b.name ? -1 : a.name > b.name ? 1 : 0;

function main() {
  if (!existsSync(path.resolve(ROOT, "lib/blanks/shape3d/scan.ts"))) {
    throw new Error("Run this from the repository root (lib/blanks/shape3d/scan.ts not found here).");
  }
  if (!existsSync(FILES_DIR)) {
    throw new Error(
      "The makers' Shape3D files are not on this machine (db/seed/blanks/3D_blank_files/ is missing) — " +
        "this script runs only on the founder's machine; nothing was written.",
    );
  }

  const catalogue = readSeedCatalog();
  const lines: string[] = [];
  const groups = new Map<string, Group>();
  const report: ReviewReport = {
    date: today(),
    totals: "",
    extraLengthMm: DEFAULT_FIT_DEFAULTS.extraLength,
    asks: [],
    matches: [],
    newBlanks: [],
    skips: [],
    holds: [],
    duplicates: [],
    printedLitresKept: [],
    lengthMoves: [],
    litresMoves: [],
    disagreements: [],
    makerDefaults: [],
  };
  let files = 0;
  let protectedFiles = 0;
  let oldFiles = 0;
  const heldKeys = new Set<string>();

  for (const maker of MAKERS) {
    const folder = path.join(FILES_DIR, maker.folder);
    for (const file of readdirSync(folder).sort()) {
      if (!isDesignFileName(file)) continue;
      files += 1;
      if (isOldFileName(file)) {
        oldFiles += 1;
        const name = maker.protectedBlank(file);
        if (name === null) throw new Error(`${maker.vendor}: cannot key an OLD file name (${file})`);
        lines.push(`SKIPPED ${maker.vendor} ${name}: an OLD file`);
        report.skips.push({ vendor: maker.vendor, name, reason: "an older file the maker marked OLD; the current Natural file is read instead (D-04)" });
        continue;
      }
      const scan = scanShape3d(readFileSync(path.join(folder, file)).toString("latin1"));
      if (scan.protected) {
        protectedFiles += 1;
        const name = maker.protectedBlank(file);
        if (name === null) throw new Error(`${maker.vendor}: a protected file this generator does not know (${file})`);
        lines.push(`SKIPPED ${maker.vendor} ${name}: protected`);
        const inCatalogue = catalogue.some((blank) => blank.vendor === maker.vendor && blank.name === name);
        report.skips.push({
          vendor: maker.vendor,
          name,
          reason:
            "a protected file with no readable curves (D-04); " +
            (inCatalogue ? "the catalogue blank keeps its printed stations" : "the catalogue has no such blank, so nothing ships"),
        });
        continue;
      }
      const keyed = maker.key(file);
      if (!keyed) throw new Error(`${maker.vendor}: cannot key a file name (${file})`);
      const label = `${maker.vendor} ${keyed.name}`;
      const held = HELD_BLANKS.find((blank) => blank.vendor === maker.vendor && blank.name === keyed.name);
      if (held) {
        if (!heldKeys.has(label)) {
          lines.push(`HELD ${label}: ${held.reason}`);
          report.holds.push({ vendor: maker.vendor, name: keyed.name, what: "the whole blank", reason: held.reason });
        }
        heldKeys.add(label);
        report.matches.push({ vendor: maker.vendor, name: keyed.name, became: "held (see Held)", isDefault: false });
        continue;
      }
      const record = catalogue.find((blank) => blank.vendor === maker.vendor && blank.name === keyed.name) ?? null;
      if (!record && !isNewBlank(maker.vendor, keyed.name)) {
        throw new Error(`${label}: a file-only blank NEW_BLANK_LINKS does not list — decide it before shipping it (D-13)`);
      }
      const variant = variantOf(scan, keyed, file, record ? record.volumeLitres : null);
      const group = groups.get(label) ?? { vendor: maker.vendor, name: keyed.name, record, variants: [] };
      group.variants.push(variant);
      groups.set(label, group);
    }
  }

  const blanks: GeneratedBlank[] = [];
  const shipped = new Map<string, { group: Group; ordered: Variant[] }>();
  /** Each maker-default blank's choice and its kept entries, for the review report (quick 261218-fe8). */
  const makerChoices = new Map<string, { group: Group; kept: Variant[]; printedRocker: PrintedRocker[]; choice: MakerDefaultChoice }>();
  /** The name a kept entry is listed and sorted under in `rockers`: its plug name, or Natural. */
  const optionName = (variant: Variant) => variant.rockerName ?? NATURAL_ROCKER_OPTION_NAME;
  let duplicates = 0;
  let heldForName = 0;
  let olderRevisions = 0;

  for (const [label, group] of groups) {
    // Natural-named files first, then a file named with nothing after its series, then A–Z by file.
    const rank = (v: Variant) => (v.rockerName === null ? (v.bare ? 1 : 0) : 2);
    const fileOrder = (a: Variant, b: Variant) => {
      const [x, y] = [a.file.trim(), b.file.trim()];
      return x < y ? -1 : x > y ? 1 : 0;
    };
    // A maker that re-issued a blank's file: the newest revision is read, the older listed (D-14). A
    // no-op for every group whose files carry no revision mark (US Blanks, Arctic Foam, Marko Foam).
    const { kept: current, superseded } = keepNewestRevisions(group.variants);
    for (let i = 0; i < superseded.length; i += 1) {
      olderRevisions += 1;
      lines.push(`SKIPPED ${group.vendor} ${group.name}: an older revision`);
      report.skips.push({
        vendor: group.vendor,
        name: group.name,
        reason: "an older revision of this blank's file; the newest revision the maker sent is read instead (D-14)",
      });
    }
    const candidates = [...current].sort((a, b) => rank(a) - rank(b) || fileOrder(a, b));
    const kept: Variant[] = [];
    const dropped: ReviewReport["matches"] = [];
    for (const variant of candidates) {
      const same = kept.find((k) => curvesIdentical(k.curves, variant.curves));
      if (same) {
        duplicates += 1;
        lines.push(`DUPLICATE ${label}: ${entryLabel(variant)} has the same curves as ${entryLabel(same)}`);
        report.duplicates.push({ vendor: group.vendor, name: group.name, kept: entryLabel(same), dropped: entryLabel(variant) });
        dropped.push({ vendor: group.vendor, name: group.name, became: `${entryLabel(variant)} — duplicate of ${entryLabel(same)}`, isDefault: false });
        continue;
      }
      if (kept.some((k) => k.rockerName === variant.rockerName)) {
        heldForName += 1;
        const reason =
          variant.rockerName === null
            ? "its file is named with no rocker, beside the Natural-named file, and its curves differ — held for a name"
            : `a second file of the same rocker name with different curves — held for a name`;
        lines.push(`HELD FOR A NAME ${label}: ${entryLabel(variant)}`);
        report.holds.push({ vendor: group.vendor, name: group.name, what: `another ${entryLabel(variant)} entry`, reason });
        dropped.push({ vendor: group.vendor, name: group.name, became: `${entryLabel(variant)} — held for a name`, isDefault: false });
        continue;
      }
      kept.push(variant);
    }
    if (kept.length > MAX_ENTRIES) throw new Error(`${label}: ${kept.length} rocker entries, over the limit of ${MAX_ENTRIES}`);

    const printedRocker: PrintedRocker[] = (group.record?.stations ?? []).flatMap((station) =>
      station.rockerMm === null ? [] : [{ label: station.label, fromTailMm: station.fromTailMm, rockerMm: station.rockerMm }],
    );
    const choice = chooseMakerDefault(
      group.vendor,
      group.name,
      kept.map((variant) => ({ name: variant.rockerName, lengthMm: variant.lengthMm, curves: variant.curves })),
      printedRocker,
      group.record?.lengthMm ?? 0,
    );
    if (choice.asked !== null) makerChoices.set(label, { group, kept, printedRocker, choice });
    const chosen = choice.index;
    const first = kept[chosen];
    const others = kept.filter((_, i) => i !== chosen).sort((a, b) => (optionName(a) < optionName(b) ? -1 : 1));
    for (const variant of kept) assertVariant(`${label} ${entryLabel(variant)}`, variant);

    const rockers: BlankRockerOption[] = others.map((variant) => ({
      name: optionName(variant),
      lengthMm: mm(variant.lengthMm),
      volumeLitres: variant.volumeLitres,
      stations: variant.stations,
      curves: variant.curves,
    }));
    const blank: GeneratedBlank = {
      vendor: group.vendor,
      name: group.name,
      lengthMm: first.lengthMm,
      volumeLitres: first.volumeLitres,
      stations: first.stations,
      curves: first.curves,
      ...(first.rockerName !== null ? { rockerName: first.rockerName } : {}),
      ...(rockers.length > 0 ? { rockers } : {}),
    };
    const base = group.record ?? { vendor: group.vendor, name: group.name, ...newBlankRecordFields(group.vendor, group.name) };
    const merged = { ...base, ...blank } as BlankRecord;
    const parsed = blankRecordShapeSchema.safeParse(merged);
    if (!parsed.success) throw new Error(`${label}: fails the blank shape rule — ${parsed.error.message}`);
    if (!isDeepStrictEqual(parsed.data, merged)) throw new Error(`${label}: the blank shape rule dropped a field`);
    if (!isPickable(merged)) throw new Error(`${label}: not pickable`);
    for (const option of rockers) {
      const single = { ...merged, ...option, name: merged.name, rockerName: option.name } as BlankRecord;
      delete single.rockers;
      if (!isPickable(single)) {
        throw new Error(`${label} ${option.name}: not pickable`);
      }
    }
    blanks.push(blank);
    const ordered = [first, ...others];
    shipped.set(label, { group, ordered });
    for (const variant of ordered) {
      report.matches.push({ vendor: group.vendor, name: group.name, became: entryLabel(variant), isDefault: variant === first });
    }
    report.matches.push(...dropped);

    const names = others.map(optionName);
    const hasNatural = kept.some((variant) => variant.rockerName === null);
    const head =
      first.rockerName === null
        ? ""
        : hasNatural
          ? ` (default ${first.rockerName}, the maker's pick)`
          : ` (default ${first.rockerName}, no Natural file)`;
    lines.push(`${group.record ? "MATCHED" : "NEW"} ${label}${head}${names.length > 0 ? ` (+ ${names.join(", ")})` : ""}`);
    if (!group.record) {
      report.newBlanks.push({
        vendor: group.vendor,
        name: group.name,
        link: NEW_BLANK_LINKS[newBlankKey(group.vendor, group.name)],
        rockers: ordered.map(entryLabel),
      });
    }
    for (const variant of ordered) {
      if (variant.scan.header.volumeDl === null) {
        lines.push(`PRINTED LITRES KEPT ${label} ${entryLabel(variant)}`);
        report.printedLitresKept.push({ vendor: group.vendor, name: group.name, rocker: entryLabel(variant), litres: variant.volumeLitres });
      }
    }

    // The length a shaper sees moves to the file's plan length (D-06), and every quarter-inch
    // disagreement at a printed station is listed (D-14) — both for catalogue blanks only.
    if (group.record) {
      const printedMm = group.record.lengthMm;
      if (Math.abs(first.lengthMm - printedMm) > 0.05) {
        const extra = DEFAULT_FIT_DEFAULTS.extraLength;
        const board = mm(printedMm - extra);
        report.lengthMoves.push({
          vendor: group.vendor,
          name: group.name,
          printedMm,
          fileMm: first.lengthMm,
          stillLongEnough: lengthShortBy(prepareBlank(merged), board, extra) === null,
        });
      }
      // The litres a shaper sees move to the file's own volume (D-06); a move over 5% is listed.
      const printedLitres = group.record.volumeLitres;
      if (first.scan.header.volumeDl !== null && printedLitres !== null && first.volumeLitres !== null) {
        if (Math.abs(first.volumeLitres / printedLitres - 1) > 0.05) {
          report.litresMoves.push({ vendor: group.vendor, name: group.name, printedLitres, fileLitres: first.volumeLitres });
        }
      }
      for (const station of group.record.stations) {
        // A station is read where its label puts it on the file's own length (`stationOnFileMm`, the
        // one rule the default-rocker choice reads by too).
        const x = stationOnFileMm(station.label, station.fromTailMm, group.record.lengthMm, first.lengthMm);
        const pairs: ["rocker" | "thickness" | "width", number | null, (x: number) => number][] = [
          ["rocker", station.rockerMm, first.truth.rocker],
          ["thickness", station.thicknessMm, first.truth.thickness],
          ["width", station.widthMm, first.truth.width],
        ];
        for (const [figure, printed, at] of pairs) {
          if (printed === null) continue;
          const fileMm = round(at(x), 2);
          if (Math.abs(fileMm - printed) > DISAGREEMENT_MM) {
            report.disagreements.push({ vendor: group.vendor, name: group.name, label: station.label, figure, printedMm: printed, fileMm });
          }
        }
      }
    }
  }

  blanks.sort(byVendorThenName);

  const oracle: unknown[] = [];
  for (const { group, ordered } of shipped.values()) {
    for (const variant of ordered) {
      const h = variant.scan.header;
      oracle.push({
        vendor: group.vendor,
        name: group.name,
        rockerName: variant.rockerName,
        lengthMm: variant.lengthMm,
        widthMm: round(centimetresToMm(h.widthCm), 3),
        thicknessMm: round(centimetresToMm(h.thicknessCm), 3),
        tailRockerMm: round(centimetresToMm(h.tailRockerCm), 3),
        noseRockerMm: round(centimetresToMm(h.noseRockerCm), 3),
        volumeLitres: h.volumeDl === null ? null : round(decilitresToLitres(h.volumeDl), 2),
      });
    }
  }
  oracle.sort((a, b) => {
    const x = a as { vendor: string; name: string; rockerName: string | null };
    const y = b as { vendor: string; name: string; rockerName: string | null };
    return byVendorThenName(x, y) || (x.rockerName ?? "").localeCompare(y.rockerName ?? "");
  });

  const generated: GeneratedBlanksFile = { note: GENERATED_NOTE, blanks };
  assertGeneratedStrings(generated);

  // The thinning oracle: for each maker, the first, the last and the longest blank whose default is
  // its Natural rocker, with the raw control polygons (curve figures only) and the knots written.
  const thinning = MAKERS.flatMap((maker) => {
    const naturals = blanks.filter((blank) => blank.vendor === maker.vendor && blank.rockerName === undefined);
    if (naturals.length === 0) return [];
    const longest = naturals.reduce((a, b) => (b.lengthMm > a.lengthMm ? b : a));
    const picks = [...new Set([naturals[0], naturals[naturals.length - 1], longest])];
    return picks.map((blank) => {
      const natural = shipped.get(`${blank.vendor} ${blank.name}`)!.ordered[0];
      const polygon = (curve: Bezier3d | null) => curve as Bezier3d;
      return {
        vendor: blank.vendor,
        name: blank.name,
        rockerName: null,
        lengthMm: blank.lengthMm,
        outline: polygon(natural.scan.outline),
        bottom: polygon(natural.scan.bottom),
        deck: polygon(natural.scan.deck),
        knots: blank.curves,
      };
    });
  });

  const variants = blanks.reduce((sum, blank) => sum + 1 + (blank.rockers?.length ?? 0), 0);
  const fileBacked = (vendor: string) => blanks.filter((blank) => blank.vendor === vendor).length;
  const totals =
    `files ${files}, matched ${blanks.length - report.newBlanks.length} blanks, new ${report.newBlanks.length}, ` +
    `file-backed ${blanks.length} (US ${fileBacked("US Blanks")} / Arctic ${fileBacked("Arctic Foam")} / ` +
    `Marko ${fileBacked("Marko Foam")} / Millennium ${fileBacked("Millennium Foam")}), ` +
    `${variants} variants, held ${heldKeys.size} blank + ${heldForName} for a name, ` +
    `skipped ${oldFiles} OLD + ${protectedFiles} protected + ${olderRevisions} older revisions, duplicates ${duplicates}, ` +
    `printed litres kept ${report.printedLitresKept.length}, length moves ${report.lengthMoves.length}, ` +
    `disagreements ${report.disagreements.length}, litres moves ${report.litresMoves.length}`;
  report.totals = totals;

  // What the founder can still ask each maker for (D-14): one row per blank, from the decisions above.
  const asked = new Set<string>();
  const ask = (vendor: string, name: string, what: string) => {
    const key = `${vendor} ${name}: ${what}`;
    if (asked.has(key)) return;
    asked.add(key);
    report.asks.push({ vendor, name, ask: what });
  };
  for (const record of catalogue) {
    if (!isPickable(record)) continue;
    const label = `${record.vendor} ${record.name}`;
    const maker = MAKERS.find((m) => m.vendor === record.vendor);
    if (!maker) {
      ask(record.vendor, record.name, "a Shape3D design file — no files from this maker have been received yet");
      continue;
    }
    if (shipped.has(label) || heldKeys.has(label)) continue;
    if (report.skips.some((row) => row.vendor === record.vendor && row.name === record.name && row.reason.includes("protected"))) continue;
    ask(record.vendor, record.name, "a design file — the catalogue lists this blank but no file was received");
  }
  for (const { group, ordered } of shipped.values()) {
    const first = ordered[0];
    if (ordered.every((variant) => variant.rockerName !== null)) {
      const plugs = ordered.map((variant) => variant.rockerName as string).join(", ");
      ask(group.vendor, group.name, `the Natural rocker's file — only plug rockers came (${plugs}); the chooser leads with ${first.rockerName}`);
    }
  }
  for (const row of report.skips) {
    if (row.reason.includes("protected")) ask(row.vendor, row.name, "an unprotected copy of the file — the one received is protected and its curves cannot be read");
  }
  for (const row of report.holds) {
    ask(
      row.vendor,
      row.name,
      row.what === "the whole blank"
        ? `a corrected file — ${row.reason}`
        : `the rocker's name for ${row.what} — ${row.reason}`,
    );
  }
  for (const row of report.printedLitresKept) {
    ask(row.vendor, row.name, `the ${row.rocker} file re-saved from a current Shape3D — the one received is an older version with no volume, so the printed litres are kept`);
  }
  for (const row of report.newBlanks) {
    ask(row.vendor, row.name, "its catalogue page and store link — the file names a blank the printed catalogue does not list");
  }
  for (const question of MAKER_QUESTIONS) {
    if (!shipped.has(`${question.vendor} ${question.name}`)) {
      throw new Error(`${question.vendor} ${question.name}: a question for a blank that did not ship — update MAKER_QUESTIONS`);
    }
    ask(question.vendor, question.name, question.ask);
  }
  report.asks.sort(byVendorThenName);

  // Each maker-default blank set against the print (quick 261218-fe8): the maker's pick beside the old
  // rule's, each read at the printed rocker stations on its own length — figures and names only.
  for (const { group, kept, printedRocker, choice } of makerChoices.values()) {
    const printedLengthMm = group.record?.lengthMm ?? 0;
    const rms = (variant: Variant) =>
      printedRocker.length === 0
        ? null
        : rockerRmsMm(variant.curves, printedRockerOnFile(printedRocker, printedLengthMm, variant.lengthMm));
    const rule = kept[choice.ruleIndex];
    const maker = kept[choice.index];
    const row: MakerDefaultRow = {
      vendor: group.vendor,
      name: group.name,
      asked: choice.asked as string,
      became: optionName(maker),
      rulePick: optionName(rule),
      ruleRmsMm: rms(rule),
      makerRmsMm: choice.fellBack ? null : rms(maker),
      fellBack: choice.fellBack,
      stations: [],
    };
    if (choice.index !== choice.ruleIndex && printedRocker.length > 0) {
      const ruleRead = rockerAtPrintedStations(rule.curves, rule.lengthMm, printedRocker, printedLengthMm);
      const makerRead = rockerAtPrintedStations(maker.curves, maker.lengthMm, printedRocker, printedLengthMm);
      row.stations = ruleRead.map((station, i) => ({
        label: station.label,
        printedMm: station.printedMm,
        ruleMm: station.fileMm,
        makerMm: makerRead[i].fileMm,
      }));
    }
    report.makerDefaults.push(row);
  }
  report.makerDefaults.sort(byVendorThenName);

  const byBlank = <T extends { vendor: string; name: string }>(rows: T[]) => rows.sort(byVendorThenName);
  byBlank(report.newBlanks);
  byBlank(report.skips);
  byBlank(report.holds);
  byBlank(report.duplicates);
  byBlank(report.printedLitresKept);
  byBlank(report.lengthMoves);
  byBlank(report.litresMoves);
  // Matches and disagreements keep their order within a blank (default first; tail to nose).
  const stable = <T extends { vendor: string; name: string }>(rows: T[]) =>
    rows.map((row, i) => ({ row, i })).sort((a, b) => byVendorThenName(a.row, b.row) || a.i - b.i).map(({ row }) => row);
  report.matches = stable(report.matches);
  report.disagreements = stable(report.disagreements);

  writeFileSync(OUTPUT, `${JSON.stringify(generated)}\n`);
  writeFileSync(REPORT, renderReviewReport(report));
  writeFileSync(
    ORACLE,
    pretty({
      provenance:
        "GENERATED by scripts/generate-shape3d-blanks.ts from the headline figures the makers' Shape3D files state about " +
        "themselves (Length, Width, Thickness, Tail_rocker, Nose_rocker, Volume), converted through lib/geometry/units.ts " +
        "— never hand-edit; re-run the script",
      variants: oracle,
    }),
  );
  writeFileSync(
    THINNING_ORACLE,
    pretty({
      provenance:
        "GENERATED by scripts/generate-shape3d-blanks.ts — for each maker, the first, the last and the longest Natural " +
        "curves as control polygons in centimetres (curve figures only) with the knots the script thinned them to — " +
        "never hand-edit; re-run the script",
      variants: thinning,
    }),
  );

  for (const line of lines) console.log(line);
  console.log(totals);
  console.log(`wrote ${path.relative(ROOT, OUTPUT)} (${Buffer.byteLength(`${JSON.stringify(generated)}\n`)} bytes)`);
  console.log(`wrote ${path.relative(ROOT, REPORT)}`);
}

try {
  main();
} catch (error: unknown) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
