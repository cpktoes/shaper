import { describe, expect, it } from "vitest";
import { readSeedCatalog } from "../seed-files";
import { keepNewestRevisions, millenniumKey, millenniumRevisionRank } from "./match-millennium";

/**
 * Every name below is BUILT from the printed catalogue's own codes (the CSV's catalog_slug column),
 * with the endings the name rule knows — never a copied list of the maker's folder (D-02). No file is
 * opened here and none is needed.
 */
const MILLENNIUM = readSeedCatalog().filter((blank) => blank.vendor === "Millennium Foam");
const EXTENSIONS = [".s3dx", ".s3d"];
const ENDINGS: [ending: string, rank: number][] = [
  ["", 0],
  [" (RV)", 1],
  [" (RV1)", 2],
  [" (DE)", 0],
  [" 2026", 2026],
];

describe("millenniumKey (quick 261218-rkt)", () => {
  it("keys every Millennium catalogue code, with either Shape3D extension, to its own catalogue name", () => {
    expect(MILLENNIUM).toHaveLength(61);
    for (const blank of MILLENNIUM) {
      for (const extension of EXTENSIONS) {
        expect(millenniumKey(`${blank.catalogSlug}${extension}`), blank.name).toEqual({ key: blank.name, revision: 0 });
      }
    }
  });

  it("keys the two blanks with no file yet, so their files are picked up when they arrive (D-15)", () => {
    const slug = (name: string) => MILLENNIUM.find((blank) => blank.name === name)!.catalogSlug;
    expect(millenniumKey(`${slug(`6'1"B`)}.s3dx`)).toEqual({ key: `6'1"B`, revision: 0 });
    expect(millenniumKey(`${slug(`11'9"P`)}.s3dx`)).toEqual({ key: `11'9"P`, revision: 0 });
  });

  it("reads every ending the rule knows, on every catalogue code, as the same blank with its revision", () => {
    for (const blank of MILLENNIUM) {
      for (const [ending, rank] of ENDINGS) {
        expect(millenniumKey(`${blank.catalogSlug}${ending}.s3dx`), `${blank.name}${ending}`).toEqual({
          key: blank.name,
          revision: rank,
        });
      }
    }
  });

  it("turns a code into feet and inches the catalogue's way", () => {
    expect(millenniumKey("102P.s3dx")?.key).toBe(`10'2"P`);
    expect(millenniumKey("113P.s3dx")?.key).toBe(`11'3"P`);
    expect(millenniumKey("122P.s3dx")?.key).toBe(`12'2"P`);
    expect(millenniumKey("510F.s3dx")?.key).toBe(`5'10"F`);
    expect(millenniumKey("711CB.s3dx")?.key).toBe(`7'11"CB`);
    expect(millenniumKey("83.s3dx")?.key).toBe(`8'3"`);
    expect(millenniumKey("95.s3dx")?.key).toBe(`9'5"`);
    expect(millenniumKey("95P.s3dx")?.key).toBe(`9'5"P`);
  });

  it("strips a folder and trims the name", () => {
    expect(millenniumKey("some/folder/65DE.s3dx")).toEqual({ key: `6'5"DE`, revision: 0 });
    expect(millenniumKey(" 65DE (RV) .s3d")).toEqual({ key: `6'5"DE`, revision: 1 });
  });

  it("answers null for a name that is not a Millennium code", () => {
    expect(millenniumKey("Gun 64.s3dx")).toBeNull();
    expect(millenniumKey("6P.s3dx")).toBeNull();
    expect(millenniumKey("1234P.s3dx")).toBeNull();
    expect(millenniumKey("613P.s3dx")).toBeNull();
    expect(millenniumKey("512F.s3dx")).toBeNull();
  });

  it("stops loudly on an ending it does not know, naming only the ending", () => {
    expect(() => millenniumKey("65DE (One Off).s3dx")).toThrow(`unknown Millennium file ending "(One Off)"`);
    expect(() => millenniumKey("65DE Rev 1.s3dx")).toThrow(`unknown Millennium file ending "Rev 1"`);
    try {
      millenniumKey("65DE (One Off).s3dx");
    } catch (error) {
      expect((error as Error).message).not.toContain(".s3dx");
      expect((error as Error).message).not.toContain("65DE");
    }
  });
});

describe("millenniumRevisionRank (D-14)", () => {
  it("ranks a plain name, (RV), (RVn), (DE) and a year", () => {
    expect(millenniumRevisionRank("")).toBe(0);
    expect(millenniumRevisionRank("(RV)")).toBe(1);
    expect(millenniumRevisionRank("(RV1)")).toBe(2);
    expect(millenniumRevisionRank("(RV2)")).toBe(3);
    expect(millenniumRevisionRank("(DE)")).toBe(0);
    expect(millenniumRevisionRank("2026")).toBe(2026);
    expect(millenniumRevisionRank("1900")).toBe(1900);
  });

  it("puts a year above every (RV) ending, (RV1) above (RV), and (RV) above a plain name", () => {
    expect(millenniumRevisionRank("2026")).toBeGreaterThan(millenniumRevisionRank("(RV1)"));
    expect(millenniumRevisionRank("(RV1)")).toBeGreaterThan(millenniumRevisionRank("(RV)"));
    expect(millenniumRevisionRank("(RV)")).toBeGreaterThan(millenniumRevisionRank(""));
  });

  it("throws on anything else", () => {
    for (const ending of ["(One Off)", "Rev 1", "1899", "2100", "(rv)", "26"]) {
      expect(() => millenniumRevisionRank(ending), ending).toThrow(`unknown Millennium file ending "${ending}"`);
    }
  });
});

describe("keepNewestRevisions (D-14)", () => {
  type Entry = { id: string; rockerName: string | null; revision?: number };

  it("keeps only the newest revision of a blank's file and lists the older ones", () => {
    const entries: Entry[] = [
      { id: "plain", rockerName: null, revision: 0 },
      { id: "year", rockerName: null, revision: 2026 },
      { id: "rv", rockerName: null, revision: 1 },
    ];
    const { kept, superseded } = keepNewestRevisions(entries);
    expect(kept.map((e) => e.id)).toEqual(["year"]);
    expect(superseded.map((e) => e.id)).toEqual(["plain", "rv"]);
  });

  it("keeps every entry tied at the newest revision, in order, for the held-for-a-name rule to decide", () => {
    const entries: Entry[] = [
      { id: "a", rockerName: null, revision: 2026 },
      { id: "b", rockerName: null, revision: 0 },
      { id: "c", rockerName: null, revision: 2026 },
    ];
    const { kept, superseded } = keepNewestRevisions(entries);
    expect(kept.map((e) => e.id)).toEqual(["a", "c"]);
    expect(superseded.map((e) => e.id)).toEqual(["b"]);
  });

  it("compares revisions only within the same rocker name", () => {
    const entries: Entry[] = [
      { id: "n1", rockerName: null, revision: 1 },
      { id: "x0", rockerName: "X", revision: 0 },
      { id: "n0", rockerName: null, revision: 0 },
    ];
    const { kept, superseded } = keepNewestRevisions(entries);
    expect(kept.map((e) => e.id)).toEqual(["n1", "x0"]);
    expect(superseded.map((e) => e.id)).toEqual(["n0"]);
  });

  it("passes a group with no revisions through untouched and in order (US Blanks, Arctic, Marko)", () => {
    const entries: Entry[] = [
      { id: "n", rockerName: null },
      { id: "mo6", rockerName: "MO6" },
      { id: "n2", rockerName: null },
    ];
    const { kept, superseded } = keepNewestRevisions(entries);
    expect(kept).toEqual(entries);
    expect(kept[0]).toBe(entries[0]);
    expect(superseded).toEqual([]);
  });

  it("keeps a lone entry", () => {
    const entries: Entry[] = [{ id: "only", rockerName: null, revision: 0 }];
    expect(keepNewestRevisions(entries)).toEqual({ kept: entries, superseded: [] });
  });
});
