import { describe, expect, it } from "vitest";
import { readSeedCatalog } from "../seed-files";
import { MARKO_FILES, MARKO_PROTECTED_FILES, markoBlankFor, markoProtectedBlankFor } from "./match-marko";

/** Every Marko Foam design file NAME in the founder's folder (2026-12-14) — names only, as data. */
const MARKO_FILE_NAMES = [
  "MARKO 10 6 Gun blank.s3dx", "MARKO 10'0 MK.s3dx", "MARKO 10'0 SUP copy.s3dx", "MARKO 10'10 MK .s3dx",
  "MARKO 10'2 M .s3dx", "MARKO 10'2 M Thick.s3dx", "MARKO 10'2 M Thick_wide .s3dx", "MARKO 11'0 SUP .s3dx",
  "MARKO 12 0 mk sup.s3dx", "MARKO 12'0 GUN .s3dx", "MARKO 5'2.5 FOIL.s3dx", "MARKO 5'2.5 Wake Thick.s3dx",
  "MARKO 5'2.5 Wake.s3dx", "MARKO 6'0 M REG.s3dx", "MARKO 6'0 M THICK.s3dx", "MARKO 6'4 THICK .s3dx",
  "MARKO 6'4 TP .s3dx", "MARKO 6'6 M.s3dx", "MARKO 6'9 REG.s3dx", "MARKO 6'9 THICK.s3dx", "MARKO 7'2 M REG.s3dx",
  "MARKO 7'2 M THICK copy.s3dx", "MARKO 7'6 THICK .s3dx", "MARKO 8'0 GUN.s3dx", "MARKO 8'0 SUP.s3dx",
  "MARKO 8'5 THICK.s3dx", "MARKO 9'0 GUN.s3dx", "MARKO 9'0 SUP .s3dx", "MARKO 9'1 MACHINE ALL.s3dx",
  "MARKO 9'6  MK.s3dx", "MARKO 96 Gun.s3dx",
];
/** The three protected Shape3D files (D-04): no readable curves, no row. */
const PROTECTED = ["MARKO 10'2 M .s3dx", "MARKO 10'2 M Thick.s3dx", "MARKO 10'2 M Thick_wide .s3dx"];

const MARKO_CATALOGUE = new Set(
  readSeedCatalog()
    .filter((blank) => blank.vendor === "Marko Foam")
    .map((blank) => blank.name),
);

describe("MARKO_FILES (Phase 22, research §Q2)", () => {
  it("has 28 rows: 25 catalogue blanks and 3 new blanks", () => {
    expect(MARKO_FILES).toHaveLength(28);
    const catalogue = MARKO_FILES.filter((row) => typeof row.blank === "string");
    const fresh = MARKO_FILES.filter((row) => typeof row.blank !== "string");
    expect(catalogue).toHaveLength(25);
    expect(fresh.map((row) => (row.blank as { newName: string }).newName).sort()).toEqual(
      [`12'0" Gun`, `9'0" Gun`, "Wakesurf Thick"].sort(),
    );
  });

  it("names only blanks the catalogue holds, each once, and new names it does not", () => {
    const names = MARKO_FILES.flatMap((row) => (typeof row.blank === "string" ? [row.blank] : []));
    for (const name of names) expect(MARKO_CATALOGUE.has(name), name).toBe(true);
    expect(new Set(names).size).toBe(names.length);
    for (const row of MARKO_FILES) {
      if (typeof row.blank !== "string") expect(MARKO_CATALOGUE.has(row.blank.newName), row.blank.newName).toBe(false);
    }
  });

  it("maps the five SUP files onto the five MK-SUP-STD blanks", () => {
    const sups = MARKO_FILES.filter((row) => / SUP|sup/.test(row.file));
    expect(sups.map((row) => row.blank).sort()).toEqual(
      [`10'0" MK-SUP-STD`, `11'0" MK-SUP-STD`, `12'0" MK-SUP-STD`, `8'0" MK-SUP-STD`, `9'0" MK-SUP-STD`].sort(),
    );
  });

  it("resolves every readable Marko file name and none of the protected ones", () => {
    expect(MARKO_FILE_NAMES).toHaveLength(31);
    for (const file of MARKO_FILE_NAMES) {
      if (PROTECTED.includes(file)) expect(markoBlankFor(file), file).toBeNull();
      else expect(markoBlankFor(file), file).not.toBeNull();
    }
    for (const file of PROTECTED) {
      expect(MARKO_FILES.some((row) => `${row.file}.s3dx` === file || row.file.trim() === file.replace(/\.s3dx$/, "").trim())).toBe(false);
    }
  });

  it("answers null for a Marko file the table does not list", () => {
    expect(markoBlankFor("MARKO 7'5 MACHINE ALL.s3dx")).toBeNull();
  });

  it("names the three protected files' blanks for the skip list, and nothing else", () => {
    expect(MARKO_PROTECTED_FILES).toHaveLength(3);
    for (const file of PROTECTED) expect(markoProtectedBlankFor(file), file).not.toBeNull();
    expect(markoProtectedBlankFor("MARKO 10'2 M Thick.s3dx")).toBe(`10'2" M Thick`);
    expect(markoProtectedBlankFor("MARKO 10'2 M .s3dx")).toBe(`10'2" M`);
    expect(markoProtectedBlankFor("MARKO 96 Gun.s3dx")).toBeNull();
  });
});
