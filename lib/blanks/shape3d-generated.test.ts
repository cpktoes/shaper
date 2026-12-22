import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BLANK_STATIONS_MAX, blankRecordShapeSchema, isPickable } from "@/lib/blanks/catalog";
import { isMakerPageAddress } from "@/lib/blanks/catalog-link";
import { readSeedCatalog, SEED_CSV_DIR } from "@/lib/blanks/seed-files";
import { SHAPE3D_SAMPLES_PER_SEGMENT, densePolyline, envelopeAt } from "@/lib/blanks/shape3d/bezier";
import { PLUG_NAME_RULE, assertGeneratedStrings } from "@/lib/blanks/shape3d/gate";
import { GENERATED_NOTE, type GeneratedBlanksFile } from "@/lib/blanks/shape3d/generated-file";
import { MAKER_DEFAULT_ROCKERS } from "@/lib/blanks/shape3d/maker-defaults";
import { NEW_BLANK_LINKS, isNewBlank, newBlankRecordFields } from "@/lib/blanks/shape3d/new-blanks";
import type { Bezier3d } from "@/lib/blanks/shape3d/scan";
import { THIN_TOLERANCE_MM } from "@/lib/blanks/shape3d/thin";
import type { BlankCurves, BlankRecord, BlankStation } from "@/lib/geometry/blank";
import { prepareBlank } from "@/lib/geometry/blank-fit";
import { NATURAL_ROCKER_OPTION_NAME, entryRecord, rockerEntries } from "@/lib/geometry/blank-rockers";
import { preparePchip } from "@/lib/geometry/pchip";
import { centimetresToMm, inchesToMm, mm, mmToCentimetres } from "@/lib/geometry/units";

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

/** The CSV record a generated blank lays over — or, for one of the new blanks, its page-less fields. */
function csvRecordOf(vendor: string, name: string): BlankRecord {
  const record = CSV.find((blank) => blank.vendor === vendor && blank.name === name);
  if (record) return record;
  if (isNewBlank(vendor, name)) return { vendor, name, ...newBlankRecordFields(vendor, name) } as unknown as BlankRecord;
  throw new Error(`${vendor} ${name} is not in the CSV catalogue and not a new blank`);
}

/** Every catalogue blank with the generated file laid over it (readShippedCatalog's rule, inline). */
function merged(): BlankRecord[] {
  return CSV.map((record) => {
    const generated = GENERATED.blanks.find((blank) => blank.vendor === record.vendor && blank.name === record.name);
    return generated ? ({ ...record, ...generated } as BlankRecord) : record;
  });
}

/**
 * Every rocker variant of every generated blank as the record a board's copy would carry — the copy a
 * pick stores (`entryRecord`), so a Natural standing among the alternates reads as the Natural (null).
 */
function variants(): { record: BlankRecord; rockerName: string | null }[] {
  return GENERATED.blanks.flatMap((blank) => {
    const base = { ...csvRecordOf(blank.vendor, blank.name), ...blank } as BlankRecord;
    return rockerEntries(base).map((entry, i) => ({ record: entryRecord(base, i), rockerName: entry.name }));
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
  }, 30_000); // a whole-catalogue scan: over 5 s while the full suite runs, under it alone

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

/** The eight Arctic blanks with plug files and no Natural-named file, less 9'3" LB (see below). */
const NO_NATURAL_ARCTIC = [`6'0" SB`, `6'1" SBP`, `6'4" SBM`, `6'8" SBM`, `7'0" SB`, `7'4" SB`, `7'8" SB`];

describe("every maker's files in the generated file (Phase 22, 22-02: D-04, D-09, D-13, D-17, D-18, D-20)", () => {
  const count = (vendor: string) => GENERATED.blanks.filter((blank) => blank.vendor === vendor).length;

  // 142 became 200 when Millennium Foam's files joined as the fourth maker (quick 261218-rkt): 58 of its
  // 61 blanks, the founder's answers of 2026-12-18 holding 9'5"P and shipping every other file.
  // 200 became 205 with Millennium's revised files (quick 261221-uix, the founder's rulings of 2026-12-21):
  // the 6'1"B's first file and the four new Millennium blanks (D-04) — Millennium 58 → 63.
  it("holds 205 file-backed blanks: US Blanks 80, Arctic Foam 34, Marko Foam 28, Millennium Foam 63", () => {
    expect(GENERATED.blanks).toHaveLength(205);
    expect(count("US Blanks")).toBe(80);
    expect(count("Arctic Foam")).toBe(34);
    expect(count("Marko Foam")).toBe(28);
    expect(count("Millennium Foam")).toBe(63);
    expect(new Set(GENERATED.blanks.map((blank) => `${blank.vendor} ${blank.name}`)).size).toBe(205);
  });

  it("holds Millennium Foam 9'5\"P on its printed stations, as US Blanks 10'6\"AX (D-19; the founder, 2026-12-18)", () => {
    expect(GENERATED.blanks.some((blank) => blank.vendor === "Millennium Foam" && blank.name === `9'5"P`)).toBe(false);
    expect(ORACLE.variants.some((v) => v.vendor === "Millennium Foam" && v.name === `9'5"P`)).toBe(false);
  });

  // The 6'1"B left this list when its first file came (quick 261221-uix): 11'9"P alone still has none.
  it("leaves Millennium Foam 11'9\"P, which has no file yet, out of the generated file (D-15; the founder, 2026-12-18)", () => {
    for (const name of [`11'9"P`]) {
      expect(GENERATED.blanks.some((blank) => blank.vendor === "Millennium Foam" && blank.name === name), name).toBe(false);
      expect(CSV.some((blank) => blank.vendor === "Millennium Foam" && blank.name === name), name).toBe(true);
    }
  });

  // quick 261221-uix: the 6'1"B's first file arrived with Millennium's revised delivery.
  it("draws Millennium Foam 6'1\"B from its first file", () => {
    const blank = GENERATED.blanks.find((b) => b.vendor === "Millennium Foam" && b.name === `6'1"B`);
    expect(blank).toBeDefined();
    expect(blank!.rockerName).toBeUndefined();
    const oracle = ORACLE.variants.filter((v) => v.vendor === "Millennium Foam" && v.name === `6'1"B`);
    expect(oracle).toHaveLength(1);
    expect(oracle[0].rockerName).toBeNull();
  });

  // D-02 (the founder, 2026-12-21, quick 261221-uix): the 6'11"P ships from the older file that agrees
  // with its print. The January 2026 file it replaced read as the 6'11"F (about 25 1/8" wide, 83.7 L)
  // and would fail both checks below, which are read from the CSV, never typed.
  it("ships Millennium Foam 6'11\"P from the file that agrees with its print", () => {
    const printed = CSV.find((blank) => blank.vendor === "Millennium Foam" && blank.name === `6'11"P`)!;
    const printedWidth = printed.stations.find((station) => station.label === "C")!.widthMm!;
    const file = ORACLE.variants.find((v) => v.vendor === "Millennium Foam" && v.name === `6'11"P`)!;
    expect(file.rockerName).toBeNull();
    expect(Math.abs(file.widthMm - printedWidth)).toBeLessThanOrEqual(inchesToMm(0.25));
    expect(printed.volumeLitres).not.toBeNull();
    expect(file.volumeLitres).not.toBeNull();
    expect(Math.abs(file.volumeLitres! - printed.volumeLitres!)).toBeLessThanOrEqual(0.05 * printed.volumeLitres!);
  });

  it("leads every Millennium Foam blank with its Natural, with no rocker name and no rocker chooser (D-09, D-12)", () => {
    const millennium = GENERATED.blanks.filter((blank) => blank.vendor === "Millennium Foam");
    expect(millennium.length).toBeGreaterThan(0);
    for (const blank of millennium) {
      expect(blank.rockerName, blank.name).toBeUndefined();
      expect(blank.rockers, blank.name).toBeUndefined();
    }
  });

  it("names every plug rocker by the allow-list rule, A to Z after the default, at most 8 entries a blank", () => {
    for (const blank of GENERATED.blanks) {
      const where = `${blank.vendor} ${blank.name}`;
      const names = (blank.rockers ?? []).map((option) => option.name);
      for (const name of names) expect(PLUG_NAME_RULE.test(name), `${where} ${name}`).toBe(true);
      expect(names, where).toEqual([...names].sort());
      expect(new Set(names).size, where).toBe(names.length);
      expect(1 + names.length, where).toBeLessThanOrEqual(8);
      if (blank.rockerName !== undefined) {
        expect(PLUG_NAME_RULE.test(blank.rockerName), where).toBe(true);
        expect(names, where).not.toContain(blank.rockerName);
      }
      // The Natural stands among the alternates at most once, and only where a plug leads (quick 261218-fe8).
      const naturals = names.filter((name) => name === NATURAL_ROCKER_OPTION_NAME).length;
      expect(naturals, where).toBeLessThanOrEqual(blank.rockerName === undefined ? 0 : 1);
    }
  });

  it("leads with the maker's own default, else the closest plug on an Arctic blank with no Natural file (D-18), else the Natural", () => {
    for (const blank of GENERATED.blanks) {
      const where = `${blank.vendor} ${blank.name}`;
      const makerDefault = MAKER_DEFAULT_ROCKERS[blank.vendor]?.[blank.name];
      const noNatural = blank.vendor === "Arctic Foam" && NO_NATURAL_ARCTIC.includes(blank.name);
      if (makerDefault !== undefined) expect(blank.rockerName, where).toBe(makerDefault);
      else if (noNatural) expect(blank.rockerName, where).toMatch(PLUG_NAME_RULE);
      else expect(blank.rockerName, where).toBeUndefined();
    }
    // Arctic's 9'3" LB has one file named only with the word Plug; its rocker is the printed one, and it
    // ships as the blank's Natural (22-02 SUMMARY, Deviations).
    const ninethree = GENERATED.blanks.find((blank) => blank.vendor === "Arctic Foam" && blank.name === `9'3" LB`)!;
    expect(ninethree.rockerName).toBeUndefined();
  });

  it("keeps every old default choosable under its own name (quick 261218-fe8)", () => {
    const offered = (name: string) =>
      (GENERATED.blanks.find((blank) => blank.vendor === "Arctic Foam" && blank.name === name)!.rockers ?? []).map(
        (option) => option.name,
      );
    expect(offered(`5'8" SB`)).toContain(NATURAL_ROCKER_OPTION_NAME);
    expect(offered(`6'0" SB`)).toContain("COLE66");
    expect(offered(`6'4" SBM`)).toContain("R-64 Rocker");
    expect(offered(`6'8" SBM`)).toContain("R68 Rocker");
  });

  // seven became eleven with the four new Millennium blanks (quick 261221-uix, D-04).
  it("ships the eleven new blanks, each with no link yet or the maker's own address", () => {
    const fresh = GENERATED.blanks.filter((blank) => isNewBlank(blank.vendor, blank.name));
    expect(fresh.map((blank) => `${blank.vendor}|${blank.name}`).sort()).toEqual(Object.keys(NEW_BLANK_LINKS).sort());
    for (const blank of fresh) {
      const url = NEW_BLANK_LINKS[`${blank.vendor}|${blank.name}`];
      if (url !== null) expect(isMakerPageAddress(blank.vendor, url), blank.name).toBe(true);
    }
  });

  it("makes all five Marko MK-SUP-STD blanks pickable", () => {
    const sups = merged().filter((blank) => blank.vendor === "Marko Foam" && blank.name.endsWith("MK-SUP-STD"));
    expect(sups).toHaveLength(5);
    for (const blank of sups) expect(isPickable(blank), blank.name).toBe(true);
    // Four of them were not pickable on their printed figures alone.
    expect(CSV.filter((blank) => blank.name.endsWith("MK-SUP-STD") && !isPickable(blank))).toHaveLength(4);
  });

  it("keeps the skipped and protected blanks on their printed stations (D-04)", () => {
    for (const name of [`10'2" M`, `10'2" M Thick`, `7'5" Machine All`]) {
      expect(GENERATED.blanks.some((blank) => blank.vendor === "Marko Foam" && blank.name === name), name).toBe(false);
    }
  });

  it("gives the thinning oracle the first, last and longest Natural of each maker", () => {
    const vendors = new Set(THINNING.variants.map((variant) => variant.vendor));
    // Millennium Foam joined as the fourth maker (quick 261218-rkt): three more, 9 became 12.
    expect(vendors).toEqual(new Set(["US Blanks", "Arctic Foam", "Marko Foam", "Millennium Foam"]));
    expect(THINNING.variants).toHaveLength(12);
  });
});
