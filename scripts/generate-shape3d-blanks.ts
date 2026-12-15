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
 * This plan (22-01) reads US Blanks only; the maker table below is where Arctic Foam and Marko Foam join.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { BLANK_STATIONS_MAX, BLANK_VALUE_MAX_MM, blankRecordShapeSchema, isPickable } from "@/lib/blanks/catalog";
import { readSeedCatalog } from "@/lib/blanks/seed-files";
import { SHAPE3D_SAMPLES_PER_SEGMENT, densePolyline, envelopeAt } from "@/lib/blanks/shape3d/bezier";
import { assertGeneratedStrings } from "@/lib/blanks/shape3d/gate";
import { GENERATED_NOTE, type GeneratedBlank, type GeneratedBlanksFile } from "@/lib/blanks/shape3d/generated-file";
import { usBlanksKey, usBlanksRockerName } from "@/lib/blanks/shape3d/match-us-blanks";
import {
  isDesignFileName,
  isOldFileName,
  scanShape3d,
  type Bezier3d,
  type Shape3dReadable,
} from "@/lib/blanks/shape3d/scan";
import { sixInchStations } from "@/lib/blanks/shape3d/stations";
import { THIN_TOLERANCE_MM, thinToKnots } from "@/lib/blanks/shape3d/thin";
import type { BlankCurves, BlankRecord, BlankRockerOption, BlankStation, Knot } from "@/lib/geometry/blank";
import { centimetresToMm, decilitresToLitres, mm, mmToCentimetres } from "@/lib/geometry/units";

const ROOT = process.cwd();
const FILES_DIR = path.resolve(ROOT, "db/seed/blanks/3D_blank_files");
const OUTPUT = path.resolve(ROOT, "db/seed/blanks/shape3d-blanks.generated.json");
const ORACLE = path.resolve(ROOT, "lib/blanks/__fixtures__/shape3d-oracle.json");
const THINNING_ORACLE = path.resolve(ROOT, "lib/blanks/__fixtures__/shape3d-thinning-oracle.json");

/** The step along the board, and the finer step within TIP_ZONE_MM of each tip (research Pitfall 3). */
const STEP_MM = 1;
const TIP_STEP_MM = 0.05;
const TIP_ZONE_MM = 15;

/** One maker's folder and how its file names key the catalogue. */
interface Maker {
  vendor: string;
  folder: string;
  /** The catalogue name and the plug rocker (null = the default) a file holds, or null if unknown. */
  key(fileName: string): { name: string; rockerName: string | null } | null;
}

const MAKERS: Maker[] = [
  {
    vendor: "US Blanks",
    folder: "USblanks",
    key(fileName) {
      const keyed = usBlanksKey(fileName);
      return keyed ? { name: keyed.key, rockerName: usBlanksRockerName(keyed.rest) } : null;
    },
  },
];

/** Blanks held on their printed stations, never shipped from their file (D-19). */
const HELD_BLANKS: { vendor: string; name: string; reason: string }[] = [
  {
    vendor: "US Blanks",
    name: `10'6"AX`,
    reason: "the file's outline is 9.4 cm narrower than its own stated width and the print (D-19)",
  },
];

/** One rocker variant read from a file: the figures shipped, and the header kept for the oracle. */
interface Variant {
  rockerName: string | null;
  lengthMm: number;
  volumeLitres: number | null;
  stations: BlankStation[];
  curves: BlankCurves;
  scan: Shape3dReadable;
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

function variantOf(scan: Shape3dReadable, rockerName: string | null, file: string, printedLitres: number | null): Variant {
  const lengthMm = round(centimetresToMm(scan.header.lengthCm), 3);
  const curve = trueCurve(scan, file);
  const xs = sampleXs(lengthMm);
  const thin = (at: (x: number) => number): Knot[] => thinToKnots(xs.map((x) => ({ x, y: at(x) })), THIN_TOLERANCE_MM);
  const curves: BlankCurves = { rocker: thin(curve.rocker), thickness: thin(curve.thickness), width: thin(curve.width) };
  const stations = sixInchStations(mm(lengthMm), curve);
  const volumeLitres =
    scan.header.volumeDl === null ? printedLitres : round(decilitresToLitres(scan.header.volumeDl), 2);
  return { rockerName, lengthMm, volumeLitres, stations, curves, scan };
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
  const groups = new Map<string, { vendor: string; name: string; record: BlankRecord; variants: Variant[] }>();
  let files = 0;
  let skipped = 0;
  const newKeys = new Set<string>();
  const heldKeys = new Set<string>();

  for (const maker of MAKERS) {
    const folder = path.join(FILES_DIR, maker.folder);
    for (const file of readdirSync(folder).sort()) {
      if (!isDesignFileName(file)) continue;
      files += 1;
      if (isOldFileName(file)) {
        skipped += 1;
        lines.push(`SKIPPED ${file}: OLD`);
        continue;
      }
      const scan = scanShape3d(readFileSync(path.join(folder, file)).toString("latin1"));
      if (scan.protected) {
        skipped += 1;
        lines.push(`SKIPPED ${file}: protected`);
        continue;
      }
      const keyed = maker.key(file);
      if (!keyed) throw new Error(`${maker.vendor}: cannot key a file name (${file})`);
      const label = `${maker.vendor} ${keyed.name}`;
      const held = HELD_BLANKS.find((blank) => blank.vendor === maker.vendor && blank.name === keyed.name);
      if (held) {
        if (!heldKeys.has(label)) lines.push(`HELD ${label}: ${held.reason}`);
        heldKeys.add(label);
        continue;
      }
      const record = catalogue.find((blank) => blank.vendor === maker.vendor && blank.name === keyed.name);
      if (!record) {
        if (!newKeys.has(label)) lines.push(`NEW ${label} (held to 22-02)`);
        newKeys.add(label);
        continue;
      }
      const variant = variantOf(scan, keyed.rockerName, file, record.volumeLitres);
      const group = groups.get(label) ?? { vendor: maker.vendor, name: keyed.name, record, variants: [] };
      group.variants.push(variant);
      groups.set(label, group);
    }
  }

  const blanks: GeneratedBlank[] = [];
  const oracle: unknown[] = [];
  for (const [label, group] of groups) {
    const defaults = group.variants.filter((variant) => variant.rockerName === null);
    if (defaults.length !== 1) throw new Error(`${label}: ${defaults.length} default rockers (expected one Natural)`);
    const [natural] = defaults;
    const others = group.variants
      .filter((variant) => variant.rockerName !== null)
      .sort((a, b) => ((a.rockerName as string) < (b.rockerName as string) ? -1 : 1));
    const names = others.map((variant) => variant.rockerName);
    if (new Set(names).size !== names.length) throw new Error(`${label}: two files hold the same plug rocker`);

    for (const variant of group.variants) assertVariant(`${label} ${variant.rockerName ?? "Natural"}`, variant);
    const rockers: BlankRockerOption[] = others.map((variant) => ({
      name: variant.rockerName as string,
      lengthMm: mm(variant.lengthMm),
      volumeLitres: variant.volumeLitres,
      stations: variant.stations,
      curves: variant.curves,
    }));
    const blank: GeneratedBlank = {
      vendor: group.vendor,
      name: group.name,
      lengthMm: natural.lengthMm,
      volumeLitres: natural.volumeLitres,
      stations: natural.stations,
      curves: natural.curves,
      ...(rockers.length > 0 ? { rockers } : {}),
    };
    const merged = { ...group.record, ...blank } as BlankRecord;
    const parsed = blankRecordShapeSchema.safeParse(merged);
    if (!parsed.success) throw new Error(`${label}: fails the blank shape rule — ${parsed.error.message}`);
    if (!isDeepStrictEqual(parsed.data, merged)) throw new Error(`${label}: the blank shape rule dropped a field`);
    if (!isPickable(merged)) throw new Error(`${label}: not pickable`);
    blanks.push(blank);

    lines.push(`MATCHED ${label}${others.length > 0 ? ` (+ ${names.join(", ")})` : ""}`);
    for (const variant of [natural, ...others]) {
      if (variant.scan.header.volumeDl === null) lines.push(`PRINTED LITRES KEPT ${label} ${variant.rockerName ?? ""}`.trim());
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

  const byVendorThenName = (a: { vendor: string; name: string }, b: { vendor: string; name: string }) =>
    a.vendor !== b.vendor ? (a.vendor < b.vendor ? -1 : 1) : a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
  blanks.sort(byVendorThenName);
  oracle.sort((a, b) => {
    const x = a as { vendor: string; name: string; rockerName: string | null };
    const y = b as { vendor: string; name: string; rockerName: string | null };
    return byVendorThenName(x, y) || (x.rockerName ?? "").localeCompare(y.rockerName ?? "");
  });

  const generated: GeneratedBlanksFile = { note: GENERATED_NOTE, blanks };
  assertGeneratedStrings(generated);

  // The thinning oracle: the first, the last and the longest US Blanks Natural variant, with the raw
  // control polygons (curve figures only) and the knots written for them.
  const usBlanks = blanks.filter((blank) => blank.vendor === "US Blanks");
  const longest = usBlanks.reduce((a, b) => (b.lengthMm > a.lengthMm ? b : a));
  const picks = [...new Set([usBlanks[0], usBlanks[usBlanks.length - 1], longest])];
  const thinning = picks.map((blank) => {
    const group = groups.get(`${blank.vendor} ${blank.name}`)!;
    const natural = group.variants.find((variant) => variant.rockerName === null)!;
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

  writeFileSync(OUTPUT, `${JSON.stringify(generated)}\n`);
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
        "GENERATED by scripts/generate-shape3d-blanks.ts — three US Blanks Natural curves as control polygons in " +
        "centimetres (curve figures only) with the knots the script thinned them to — never hand-edit; re-run the script",
      variants: thinning,
    }),
  );

  for (const line of lines) console.log(line);
  const variants = blanks.reduce((sum, blank) => sum + 1 + (blank.rockers?.length ?? 0), 0);
  console.log(
    `files ${files}, matched ${blanks.length} blanks ${variants} variants, new ${newKeys.size}, held ${heldKeys.size}, skipped ${skipped}`,
  );
  console.log(`wrote ${path.relative(ROOT, OUTPUT)} (${Buffer.byteLength(`${JSON.stringify(generated)}\n`)} bytes)`);
}

try {
  main();
} catch (error: unknown) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
