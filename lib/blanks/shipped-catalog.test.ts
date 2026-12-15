import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readSeedCatalog, SEED_CSV_DIR, SEED_CSV_FILES } from "./seed-files";
import type { GeneratedBlanksFile } from "./shape3d/generated-file";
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

describe("readShippedCatalog (Phase 22, D-03, D-05)", () => {
  it("returns every CSV blank, in the CSV's order, and no new blank yet", () => {
    expect(SHIPPED).toHaveLength(CSV.length);
    expect(SHIPPED.map((b) => `${b.vendor} ${b.name}`)).toEqual(CSV.map((b) => `${b.vendor} ${b.name}`));
    for (const blank of GENERATED.blanks) {
      expect(CSV.some((b) => b.vendor === blank.vendor && b.name === blank.name), `${blank.vendor} ${blank.name}`).toBe(true);
    }
  });

  it("gives each file-backed blank the file's curves, stations, length and litres, and the CSV's links", () => {
    for (const blank of GENERATED.blanks) {
      const shipped = SHIPPED.find((b) => b.vendor === blank.vendor && b.name === blank.name)!;
      const csv = CSV.find((b) => b.vendor === blank.vendor && b.name === blank.name)!;
      const where = `${blank.vendor} ${blank.name}`;
      expect(shipped.curves, where).toEqual(blank.curves);
      expect(shipped.stations, where).toEqual(blank.stations);
      expect(shipped.lengthMm, where).toBe(blank.lengthMm);
      expect(shipped.volumeLitres, where).toBe(blank.volumeLitres);
      expect(shipped.rockers, where).toEqual(blank.rockers);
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
      const expected = blank.rockers ? [...MERGED_KEY_ORDER, "rockers"] : MERGED_KEY_ORDER;
      expect(Object.keys(JSON.parse(JSON.stringify(shipped))), `${blank.vendor} ${blank.name}`).toEqual(expected);
    }
  });

  it("leaves every blank without a file exactly its CSV record", () => {
    CSV.forEach((record, i) => {
      if (!isGenerated(record.vendor, record.name)) expect(SHIPPED[i]).toEqual(record);
    });
  });

  it("returns the CSV catalogue unchanged from a folder with no generated file", () => {
    const dir = mkdtempSync(join(tmpdir(), "shaper-shipped-"));
    for (const file of SEED_CSV_FILES) writeFileSync(join(dir, file), readFileSync(join(SEED_CSV_DIR, file)));
    expect(readShippedCatalog(dir)).toEqual(readSeedCatalog(dir));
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
