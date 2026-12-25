import { describe, expect, it } from "vitest";
import { readSeedCatalog } from "../seed-files";
import { keepNewestRevisions, millenniumKey, millenniumRevisionRank } from "./match-millennium";
import { NEW_BLANK_LINKS } from "./new-blanks";

/**
 * Every name below is BUILT from the printed catalogue's own codes (the CSV's catalog_slug column),
 * with the endings the name rule knows — never a copied list of the maker's folder (D-02). No file is
 * opened here and none is needed.
 */
const MILLENNIUM = readSeedCatalog().filter((blank) => blank.vendor === "Millennium Foam");
const EXTENSIONS = [".s3dx", ".s3d"];
/** The 6'11"F's own catalogue code, the mould note one revised file carries before its year (D-03). */
const SLUG_611F = MILLENNIUM.find((blank) => blank.name === `6'11"F`)!.catalogSlug;
const ENDINGS: [ending: string, rank: number][] = [
  ["", 0],
  [" (RV)", 1],
  [" (RV1)", 2],
  [" (DE)", 0],
  [" 2026", 2026],
  // Millennium's own naming (quick 261221-uix): `(P)` with and without a space, PLUG (the blank's own
  // master shape, its Natural — D-02), and a mould note before a year, which ranks as the year (D-03).
  ["(P)", 0],
  [" (P)", 0],
  [" PLUG", 0],
  [` (${SLUG_611F}) 2026`, 2026],
];
/** Millennium's mould prefix: `MILL`, the mould number, then a hyphen or a space (quick 261221-uix). */
const PREFIXES = ["MILL7-", "MILL54-", "MILL54 "];
/** The catalogue codes of the four Millennium blanks the 2024 catalogue does not list (D-04). */
const NEW_CODES = ["60CB", "69F", "85HS", "85HT"];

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

  it("reads Millennium's mould prefix, with a hyphen or a space, as the same blank and rank (quick 261221-uix)", () => {
    for (const blank of MILLENNIUM) {
      for (const prefix of PREFIXES) {
        for (const extension of EXTENSIONS) {
          for (const [ending, rank] of ENDINGS) {
            const name = `${prefix}${blank.catalogSlug}${ending}${extension}`;
            expect(millenniumKey(name), `${prefix}${blank.name}${ending}`).toEqual({ key: blank.name, revision: rank });
          }
        }
      }
    }
  });

  it("keys a mould note's file by its LEADING code, never the code in brackets (D-03)", () => {
    const sixNine = millenniumKey(`69F (${SLUG_611F}) 2026.s3dx`);
    expect(sixNine).toEqual({ key: `6'9"F`, revision: 2026 });
    expect(millenniumKey(`MILL23-69F (${SLUG_611F}) 2026.s3dx`)).toEqual(sixNine);
    expect(sixNine?.key).not.toBe(`6'11"F`);
  });

  it("keys PLUG as the blank itself, ranked with a plain name (D-02)", () => {
    const slug = MILLENNIUM.find((blank) => blank.name === `6'11"P`)!.catalogSlug;
    expect(millenniumKey(`MILL36-${slug} PLUG.s3dx`)).toEqual({ key: `6'11"P`, revision: 0 });
    expect(millenniumKey(`${slug} PLUG.s3dx`)).toEqual(millenniumKey(`${slug}.s3dx`));
  });

  it("keys the four new Millennium codes, with and without a mould prefix, to exactly the four new blanks (D-04)", () => {
    const newNames = Object.keys(NEW_BLANK_LINKS)
      .filter((key) => key.startsWith("Millennium Foam|"))
      .map((key) => key.slice("Millennium Foam|".length))
      .sort();
    expect(newNames).toHaveLength(4);
    for (const prefix of ["", ...PREFIXES]) {
      const keyed = NEW_CODES.map((code) => millenniumKey(`${prefix}${code}.s3dx`)?.key).sort();
      expect(keyed, prefix).toEqual(newNames);
    }
  });

  it("answers null for a mould prefix with no number or no separator", () => {
    expect(millenniumKey("MILL-65DE.s3dx")).toBeNull();
    expect(millenniumKey("MILL765DE.s3dx")).toBeNull();
    expect(millenniumKey("MILLX-65DE.s3dx")).toBeNull();
  });

  it("stops loudly on WS and CLASSIC on any catalogue code, naming neither the code nor the file (D-06)", () => {
    for (const blank of MILLENNIUM) {
      for (const ending of ["WS", "CLASSIC"]) {
        for (const prefix of ["", "MILL5-"]) {
          const name = `${prefix}${blank.catalogSlug} ${ending}.s3dx`;
          let message = "";
          try {
            millenniumKey(name);
          } catch (error) {
            message = (error as Error).message;
          }
          expect(message, name).toContain(`unknown Millennium file ending "${ending}"`);
          expect(message).not.toContain(blank.catalogSlug);
          expect(message).not.toContain(".s3d");
        }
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
  it("ranks (P) and PLUG with a plain name, and a mould note before a year as the year (quick 261221-uix)", () => {
    expect(millenniumRevisionRank("(P)")).toBe(0);
    expect(millenniumRevisionRank("PLUG")).toBe(0);
    expect(millenniumRevisionRank(`(${SLUG_611F}) 2026`)).toBe(2026);
  });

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
    for (const ending of [
      "(One Off)",
      "Rev 1",
      "1899",
      "2100",
      "(rv)",
      "26",
      // quick 261221-uix: endings on files not copied stay loud until the founder rules on them (D-06),
      // and a mould note keys nothing unless a year follows it.
      "(Rev 1)",
      "WS",
      "CLASSIC",
      `(${SLUG_611F})`,
      `(${SLUG_611F}) (RV)`,
      `(${SLUG_611F}) 2100`,
      "Plug",
    ]) {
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
