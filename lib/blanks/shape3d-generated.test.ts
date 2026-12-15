import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BLANK_STATIONS_MAX, blankRecordShapeSchema, isPickable } from "@/lib/blanks/catalog";
import { readSeedCatalog, SEED_CSV_DIR } from "@/lib/blanks/seed-files";
import { SHAPE3D_SAMPLES_PER_SEGMENT, densePolyline, envelopeAt } from "@/lib/blanks/shape3d/bezier";
import { assertGeneratedStrings } from "@/lib/blanks/shape3d/gate";
import { GENERATED_NOTE, type GeneratedBlanksFile } from "@/lib/blanks/shape3d/generated-file";
import type { Bezier3d } from "@/lib/blanks/shape3d/scan";
import { THIN_TOLERANCE_MM } from "@/lib/blanks/shape3d/thin";
import type { BlankCurves, BlankRecord, BlankStation } from "@/lib/geometry/blank";
import { prepareBlank } from "@/lib/geometry/blank-fit";
import { preparePchip } from "@/lib/geometry/pchip";
import { centimetresToMm, mm, mmToCentimetres } from "@/lib/geometry/units";

/*
 * The committed generated file and the two oracle fixtures the generator wrote beside it — no maker's
 * file is needed here (22-01 ruling 3). Every expected figure is read from a committed file.
 */
const GENERATED = JSON.parse(
  readFileSync(join(SEED_CSV_DIR, "shape3d-blanks.generated.json"), "utf8"),
) as GeneratedBlanksFile;
const FIXTURES = join(__dirname, "__fixtures__");
const ORACLE = JSON.parse(readFileSync(join(FIXTURES, "shape3d-oracle.json"), "utf8")) as {
  provenance: string;
  variants: {
    vendor: string;
    name: string;
    rockerName: string | null;
    lengthMm: number;
    widthMm: number;
    thicknessMm: number;
    tailRockerMm: number;
    noseRockerMm: number;
    volumeLitres: number | null;
  }[];
};
const THINNING = JSON.parse(readFileSync(join(FIXTURES, "shape3d-thinning-oracle.json"), "utf8")) as {
  provenance: string;
  variants: {
    vendor: string;
    name: string;
    lengthMm: number;
    outline: Bezier3d;
    bottom: Bezier3d;
    deck: Bezier3d;
    knots: BlankCurves;
  }[];
};
const CSV = readSeedCatalog();

/** The CSV record a generated blank lays over. */
function csvRecordOf(vendor: string, name: string): BlankRecord {
  const record = CSV.find((blank) => blank.vendor === vendor && blank.name === name);
  if (!record) throw new Error(`${vendor} ${name} is not in the CSV catalogue`);
  return record;
}

/** Every catalogue blank with the generated file laid over it (readShippedCatalog's rule, inline). */
function merged(): BlankRecord[] {
  return CSV.map((record) => {
    const generated = GENERATED.blanks.find((blank) => blank.vendor === record.vendor && blank.name === record.name);
    return generated ? ({ ...record, ...generated } as BlankRecord) : record;
  });
}

/** Every rocker variant of every generated blank as the record a board's copy would carry. */
function variants(): { record: BlankRecord; rockerName: string | null }[] {
  return GENERATED.blanks.flatMap((blank) => {
    const base = { ...csvRecordOf(blank.vendor, blank.name), ...blank } as BlankRecord;
    const { rockers, ...natural } = base;
    return [
      { record: natural as BlankRecord, rockerName: null },
      ...(rockers ?? []).map((option) => ({
        record: { ...natural, ...option, name: blank.name, rockerName: option.name } as BlankRecord,
        rockerName: option.name,
      })),
    ];
  });
}

function oracleOf(vendor: string, name: string, rockerName: string | null) {
  const entry = ORACLE.variants.find((v) => v.vendor === vendor && v.name === name && v.rockerName === rockerName);
  if (!entry) throw new Error(`no oracle for ${vendor} ${name} ${rockerName ?? "Natural"}`);
  return entry;
}

const FORBIDDEN_KEYS = ["author", "license", "comment", "file", "path", "source"];

function everyKey(value: unknown, out: string[] = []): string[] {
  if (Array.isArray(value)) value.forEach((item) => everyKey(item, out));
  else if (value !== null && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      out.push(key);
      everyKey(item, out);
    }
  }
  return out;
}

describe("the generated Shape3D blanks file (Phase 22, D-01, D-02, D-05 to D-07)", () => {
  it("opens with the generator's note", () => {
    expect(GENERATED.note).toBe(GENERATED_NOTE);
    expect(GENERATED.blanks.length).toBeGreaterThan(0);
  });

  it("holds only the catalogue's own strings, and no key a file's text could hide under", () => {
    expect(() => assertGeneratedStrings(GENERATED)).not.toThrow();
    const keys = everyKey(GENERATED).map((key) => key.toLowerCase());
    for (const key of FORBIDDEN_KEYS) expect(keys).not.toContain(key);
  });

  it("gives every blank and every plug rocker six-inch stations, no gap, a well-formed and pickable record", () => {
    for (const { record, rockerName } of variants()) {
      const where = `${record.vendor} ${record.name} ${rockerName ?? "Natural"}`;
      expect(blankRecordShapeSchema.safeParse(record).success, where).toBe(true);
      expect(isPickable(record), where).toBe(true);
      const labels = record.stations.map((s) => s.label);
      const half = (labels.length - 1) / 2;
      expect(labels[half], where).toBe("C");
      expect(labels.slice(0, half), where).toEqual(labels.slice(0, half).map((_, k) => `T${6 * k}`));
      expect(labels.slice(half + 1), where).toEqual(labels.slice(0, half).map((_, k) => `N${6 * (half - 1 - k)}`));
      expect(record.stations.length, where).toBeLessThanOrEqual(BLANK_STATIONS_MAX);
      record.stations.forEach((s: BlankStation, i) => {
        if (i > 0) expect(s.fromTailMm, where).toBeGreaterThan(record.stations[i - 1].fromTailMm);
        expect([s.rockerMm, s.thicknessMm, s.widthMm].includes(null), `${where} ${s.label}`).toBe(false);
      });
    }
  });

  it("fits every variant from its knots to the file's own figures", () => {
    for (const { record, rockerName } of variants()) {
      const where = `${record.vendor} ${record.name} ${rockerName ?? "Natural"}`;
      const oracle = oracleOf(record.vendor, record.name, rockerName);
      const prepared = prepareBlank(record);
      // The knots reproduce the true curve at every station within the gate plus rounding.
      for (const s of record.stations) {
        expect(Math.abs(s.rockerMm! - prepared.rocker.curve.sample(s.fromTailMm)), `${where} ${s.label} rocker`).toBeLessThanOrEqual(0.06);
        expect(Math.abs(s.thicknessMm! - prepared.thickness.sample(s.fromTailMm)), `${where} ${s.label} thickness`).toBeLessThanOrEqual(0.06);
        expect(Math.abs(s.widthMm! - prepared.width.sample(s.fromTailMm)), `${where} ${s.label} width`).toBeLessThanOrEqual(0.06);
      }
      expect(Math.abs(prepared.rocker.sample(0) - oracle.tailRockerMm), `${where} tail rocker`).toBeLessThanOrEqual(0.1);
      expect(Math.abs(prepared.rocker.sample(record.lengthMm) - oracle.noseRockerMm), `${where} nose rocker`).toBeLessThanOrEqual(0.1);
      let widest = 0;
      let thickest = 0;
      for (let x = 0; x <= record.lengthMm; x += 1) {
        widest = Math.max(widest, prepared.width.sample(x));
        thickest = Math.max(thickest, prepared.thickness.sample(x));
      }
      expect(Math.abs(widest - oracle.widthMm), `${where} width`).toBeLessThanOrEqual(1.6);
      expect(Math.abs(thickest - oracle.thicknessMm), `${where} thickness`).toBeLessThanOrEqual(0.15);
      expect(record.lengthMm, where).toBe(oracle.lengthMm);
      if (oracle.volumeLitres !== null) expect(record.volumeLitres, where).toBe(oracle.volumeLitres);
    }
  });

  it("keeps the knots within 0.05 mm of the maker's curve at every millimetre", () => {
    expect(THINNING.variants.length).toBeGreaterThanOrEqual(2);
    for (const variant of THINNING.variants) {
      const outline = densePolyline(variant.outline, SHAPE3D_SAMPLES_PER_SEGMENT);
      const bottom = densePolyline(variant.bottom, SHAPE3D_SAMPLES_PER_SEGMENT);
      const deck = densePolyline(variant.deck, SHAPE3D_SAMPLES_PER_SEGMENT);
      const curve = (name: keyof BlankCurves) => preparePchip(variant.knots[name].map(([x, y]) => ({ x, y })));
      const rocker = curve("rocker");
      const thickness = curve("thickness");
      const width = curve("width");
      for (let x = 0; x <= variant.lengthMm; x += 1) {
        const cm = mmToCentimetres(mm(x));
        const bottomMm = centimetresToMm(envelopeAt(bottom, cm, 2, "min"));
        const deckMm = centimetresToMm(envelopeAt(deck, cm, 2, "max"));
        const widthMm = centimetresToMm(2 * envelopeAt(outline, cm, 1, "max"));
        const where = `${variant.vendor} ${variant.name} at ${x} mm`;
        expect(Math.abs(rocker.sample(x) - bottomMm), `${where} rocker`).toBeLessThanOrEqual(THIN_TOLERANCE_MM);
        expect(Math.abs(thickness.sample(x) - (deckMm - bottomMm)), `${where} thickness`).toBeLessThanOrEqual(THIN_TOLERANCE_MM);
        expect(Math.abs(width.sample(x) - widthMm), `${where} width`).toBeLessThanOrEqual(THIN_TOLERANCE_MM);
      }
    }
  });

  it("holds US Blanks 10'6\"AX on its printed stations (D-19)", () => {
    expect(GENERATED.blanks.some((blank) => blank.vendor === "US Blanks" && blank.name === `10'6"AX`)).toBe(false);
    expect(ORACLE.variants.some((v) => v.vendor === "US Blanks" && v.name === `10'6"AX`)).toBe(false);
  });

  it("moves nothing else: every blank without a file is its CSV record exactly", () => {
    const shipped = merged();
    expect(shipped).toHaveLength(CSV.length);
    CSV.forEach((record, i) => {
      const generated = GENERATED.blanks.some((blank) => blank.vendor === record.vendor && blank.name === record.name);
      if (!generated) expect(shipped[i]).toEqual(record);
    });
  });
});
