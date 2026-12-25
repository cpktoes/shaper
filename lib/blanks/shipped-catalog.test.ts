import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { isWellFormedBlankRecord } from "./catalog";
import { readSeedCatalog, SEED_CSV_DIR, SEED_CSV_FILES } from "./seed-files";
import type { GeneratedBlanksFile } from "./shape3d/generated-file";
import { NEW_BLANK_LINKS } from "./shape3d/new-blanks";
import { readShippedCatalog, SHAPE3D_GENERATED_FILE } from "./shipped-catalog";

/*
 * The overlay reader over the committed CSVs and the committed generated file — no maker's file is
 * needed. Every expectation is read from those committed files.
 */
const CSV = readSeedCatalog();
const SHIPPED = readShippedCatalog();
const GENERATED = JSON.parse(readFileSync(join(SEED_CSV_DIR, SHAPE3D_GENERATED_FILE), "utf8")) as GeneratedBlanksFile;
const isGenerated = (vendor: string, name: string) =>
  GENERATED.blanks.some((blank) => blank.vendor === vendor && blank.name === name);

const MERGED_KEY_ORDER = [
  "vendor",
  "name",
  "catalogSlug",
  "pdfPage",
  "catalogUrl",
  "lengthMm",
  "deckLengthMm",
  "volumeLitres",
  "stations",
  "curves",
];

describe("readShippedCatalog (Phase 22, D-03, D-05, D-13)", () => {
  // 230 became 234 with the four new Millennium blanks (quick 261221-uix, the founder's rulings of 2026-12-21, D-04).
  it("returns every CSV blank in the CSV's order, and the eleven new blanks after their makers' rows: 234", () => {
    expect(CSV).toHaveLength(223);
    expect(SHIPPED).toHaveLength(234);
    const csvKeys = CSV.map((b) => `${b.vendor} ${b.name}`);
    const shippedKeys = SHIPPED.map((b) => `${b.vendor} ${b.name}`);
    expect(shippedKeys.filter((key) => csvKeys.includes(key))).toEqual(csvKeys);
    const fresh = SHIPPED.filter((b) => !CSV.some((c) => c.vendor === b.vendor && c.name === b.name));
    expect(fresh.map((b) => `${b.vendor}|${b.name}`).sort()).toEqual(Object.keys(NEW_BLANK_LINKS).sort());
    for (const record of fresh) {
      const where = `${record.vendor} ${record.name}`;
      expect(record.catalogSlug, where).toBe("");
      expect(record.pdfPage, where).toBe(0);
      expect(record.deckLengthMm, where).toBeNull();
      expect(record.catalogUrl, where).toBe(NEW_BLANK_LINKS[`${record.vendor}|${record.name}`]);
      // After its maker's last CSV row, before the next maker's first.
      const at = SHIPPED.indexOf(record);
      const lastCsv = Math.max(...SHIPPED.map((b, i) => (b.vendor === record.vendor && b.catalogSlug !== "" ? i : -1)));
      expect(at, where).toBeGreaterThan(lastCsv);
      for (let i = lastCsv + 1; i <= at; i++) expect(SHIPPED[i].vendor, where).toBe(record.vendor);
    }
  });

  it("passes the whole overlay as well-formed blanks", () => {
    for (const record of SHIPPED) expect(isWellFormedBlankRecord(record), `${record.vendor} ${record.name}`).toBe(true);
  });

  // 88 became 30 when Millennium Foam's files joined (quick 261218-rkt, the founder's answers of
  // 2026-12-18): 24 US Blanks, 3 Marko Foam and 3 Millennium Foam blanks are left without a file.
  // 30 became 29 when the 6'1"B's first file came (quick 261221-uix): Millennium 3 → 2 (11'9"P, 9'5"P).
  it("leaves exactly the 29 blanks without a file as their CSV records", () => {
    const untouched = CSV.filter((record) => !isGenerated(record.vendor, record.name));
    expect(untouched).toHaveLength(29);
    const by = (vendor: string) => untouched.filter((record) => record.vendor === vendor).length;
    expect([by("US Blanks"), by("Arctic Foam"), by("Marko Foam"), by("Millennium Foam")]).toEqual([24, 0, 3, 2]);
    for (const record of untouched) {
      expect(SHIPPED.find((b) => b.vendor === record.vendor && b.name === record.name)).toEqual(record);
    }
  });

  // The 6'1"B is drawn from its first file since quick 261221-uix; these two stay printed.
  it("keeps Millennium Foam 11'9\"P (no file yet) and 9'5\"P (held) as their CSV records exactly", () => {
    for (const name of [`11'9"P`, `9'5"P`]) {
      const record = CSV.find((b) => b.vendor === "Millennium Foam" && b.name === name);
      expect(record, name).toBeDefined();
      expect(SHIPPED.find((b) => b.vendor === "Millennium Foam" && b.name === name), name).toEqual(record);
    }
  });

  it("gives each file-backed blank the file's curves, stations, length and litres, and the CSV's links", () => {
    for (const blank of GENERATED.blanks) {
      const shipped = SHIPPED.find((b) => b.vendor === blank.vendor && b.name === blank.name)!;
      const csv = CSV.find((b) => b.vendor === blank.vendor && b.name === blank.name);
      if (!csv) continue; // one of the new blanks, pinned above
      const where = `${blank.vendor} ${blank.name}`;
      expect(shipped.curves, where).toEqual(blank.curves);
      expect(shipped.stations, where).toEqual(blank.stations);
      expect(shipped.lengthMm, where).toBe(blank.lengthMm);
      expect(shipped.volumeLitres, where).toBe(blank.volumeLitres);
      expect(shipped.rockers, where).toEqual(blank.rockers);
      expect(shipped.rockerName, where).toBe(blank.rockerName);
      expect(shipped.stations.map((s) => s.label), where).toContain("T6");
      expect(shipped.catalogSlug, where).toBe(csv.catalogSlug);
      expect(shipped.pdfPage, where).toBe(csv.pdfPage);
      expect(shipped.catalogUrl, where).toBe(csv.catalogUrl);
      expect(shipped.deckLengthMm, where).toBe(csv.deckLengthMm);
    }
  });

  it("writes a merged record's keys in one fixed order", () => {
    for (const blank of GENERATED.blanks) {
      const shipped = SHIPPED.find((b) => b.vendor === blank.vendor && b.name === blank.name)!;
      const expected = [
        ...MERGED_KEY_ORDER,
        ...(blank.rockerName !== undefined ? ["rockerName"] : []),
        ...(blank.rockers ? ["rockers"] : []),
      ];
      expect(Object.keys(JSON.parse(JSON.stringify(shipped))), `${blank.vendor} ${blank.name}`).toEqual(expected);
    }
  });

  it("returns the CSV catalogue unchanged from a folder with no generated file", () => {
    const dir = mkdtempSync(join(tmpdir(), "shaper-shipped-"));
    for (const file of SEED_CSV_FILES) writeFileSync(join(dir, file), readFileSync(join(SEED_CSV_DIR, file)));
    expect(readShippedCatalog(dir)).toEqual(readSeedCatalog(dir));
  });

  it("refuses a generated blank that is in no catalogue and not one of the new blanks", () => {
    const dir = mkdtempSync(join(tmpdir(), "shaper-shipped-"));
    for (const file of SEED_CSV_FILES) writeFileSync(join(dir, file), readFileSync(join(SEED_CSV_DIR, file)));
    const [first] = GENERATED.blanks;
    writeFileSync(join(dir, SHAPE3D_GENERATED_FILE), JSON.stringify({ ...GENERATED, blanks: [{ ...first, name: `9'9"ZZ` }] }));
    expect(() => readShippedCatalog(dir)).toThrow(/is in no catalogue and not a listed new blank/);
  });

  it("refuses a generated file whose blank is not well-formed, naming it", () => {
    const dir = mkdtempSync(join(tmpdir(), "shaper-shipped-"));
    for (const file of SEED_CSV_FILES) writeFileSync(join(dir, file), readFileSync(join(SEED_CSV_DIR, file)));
    const [first] = GENERATED.blanks;
    const broken = { ...first, curves: { ...first.curves, width: [...first.curves.width].reverse() } };
    writeFileSync(join(dir, SHAPE3D_GENERATED_FILE), JSON.stringify({ ...GENERATED, blanks: [broken] }));
    expect(() => readShippedCatalog(dir)).toThrow(new RegExp(`${first.vendor} .* is not a well-formed blank`));
  });
});
