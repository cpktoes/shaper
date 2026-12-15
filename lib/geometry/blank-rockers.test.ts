import { describe, expect, it } from "vitest";
import { isWellFormedBlankRecord } from "@/lib/blanks/catalog";
import { readShippedCatalog } from "@/lib/blanks/shipped-catalog";
import type { BlankCurves, BlankRecord, BlankStation } from "./blank";
import {
  curveOfferFor,
  defaultEntry,
  entryRecord,
  isNaturalEntry,
  naturalEntryFor,
  rockerEntries,
} from "./blank-rockers";
import { litres, mm } from "./units";

// Invented numbers throughout: these records prove the helpers' rules, not any maker's figures.

function station(label: string, fromTail: number, rocker: number, thickness: number, width: number): BlankStation {
  return { label, fromTailMm: mm(fromTail), rockerMm: mm(rocker), thicknessMm: mm(thickness), widthMm: mm(width), flag: null };
}

function stations(length: number, lift: number): BlankStation[] {
  return [
    station("T0", 0, 40 + lift, 30, 300),
    station("T12", 300, 15, 55, 450),
    station("C", length / 2, 0, 70, 540),
    station("N12", length - 300, 30, 50, 400),
    station("N0", length, 110 + lift, 25, 0),
  ];
}

function curves(length: number, lift: number): BlankCurves {
  return {
    rocker: [
      [0, 40 + lift],
      [length / 2, 0],
      [length, 110 + lift],
    ],
    thickness: [
      [0, 30],
      [length / 2, 70],
      [length, 25],
    ],
    width: [
      [0, 300],
      [length / 2, 540],
      [length, 0],
    ],
  };
}

/** A copy of `record` with `keys` taken out, the rest in their order. */
function without(record: BlankRecord, ...keys: ("curves" | "rockerName" | "rockers")[]): BlankRecord {
  const copy = { ...record };
  for (const key of keys) delete copy[key];
  return copy;
}

/** A blank with no maker's file: printed stations only, no plugs. */
const PRINTED: BlankRecord = {
  vendor: "Test Foam",
  name: `6'0" P`,
  catalogSlug: "test-p",
  pdfPage: 3,
  catalogUrl: "https://example.test/p",
  lengthMm: mm(1850),
  deckLengthMm: null,
  volumeLitres: litres(40),
  stations: stations(1850, 0),
};

/** A file-backed blank on its Natural, with two plugs. */
const PLUGGED: BlankRecord = {
  vendor: "Test Foam",
  name: `6'4" MF`,
  catalogSlug: "test-mf",
  pdfPage: 7,
  catalogUrl: "https://example.test/mf",
  lengthMm: mm(1950),
  deckLengthMm: mm(1900),
  volumeLitres: litres(44),
  stations: stations(1950, 0),
  curves: curves(1950, 0),
  rockers: [
    { name: "R-Fish", lengthMm: mm(1940), volumeLitres: 43.5, stations: stations(1940, 10), curves: curves(1940, 10) },
    { name: "Reverse Rocker", lengthMm: mm(1960), volumeLitres: null, stations: stations(1960, -5), curves: curves(1960, -5) },
  ],
};

/** A D-18 blank: no Natural file, so its closest plug stands first under its own name. */
const D18: BlankRecord = {
  ...PLUGGED,
  name: `7'0" SB`,
  rockerName: "MO6",
  rockers: [{ name: "HG9", lengthMm: mm(2140), volumeLitres: 50, stations: stations(2140, 20), curves: curves(2140, 20) }],
};

describe("rockerEntries — a blank's rockers in the chooser's order (D-09, D-18)", () => {
  it("lists the record's own figures first, as Natural, then its plugs as given", () => {
    const entries = rockerEntries(PLUGGED);
    expect(entries.map((entry) => entry.name)).toEqual([null, "R-Fish", "Reverse Rocker"]);
    expect(entries[0]).toEqual({
      name: null,
      lengthMm: PLUGGED.lengthMm,
      volumeLitres: PLUGGED.volumeLitres,
      stations: PLUGGED.stations,
      curves: PLUGGED.curves,
    });
    expect(entries[1].lengthMm).toBe(1940);
    expect(entries[2].volumeLitres).toBeNull();
  });

  it("gives a blank with no plugs one entry, Natural, with no curves when it has no maker's file", () => {
    const entries = rockerEntries(PRINTED);
    expect(entries).toHaveLength(1);
    expect(entries[0].name).toBeNull();
    expect("curves" in entries[0]).toBe(false);
  });

  it("puts a D-18 blank's default plug first under its own name", () => {
    expect(rockerEntries(D18).map((entry) => entry.name)).toEqual(["MO6", "HG9"]);
  });
});

describe("entryRecord — the whole blank a pick stores (D-20)", () => {
  it("builds a plug's record: its own length, litres, stations and curves, its name, the blank's page and link, no rockers", () => {
    const plug = entryRecord(PLUGGED, 1);
    expect(plug.lengthMm).toBe(1940);
    expect(plug.volumeLitres).toBe(43.5);
    expect(plug.stations).toBe(PLUGGED.rockers![0].stations);
    expect(plug.curves).toBe(PLUGGED.rockers![0].curves);
    expect(plug.rockerName).toBe("R-Fish");
    expect("rockers" in plug).toBe(false);
    expect([plug.vendor, plug.name, plug.catalogSlug, plug.pdfPage, plug.catalogUrl]).toEqual([
      PLUGGED.vendor,
      PLUGGED.name,
      PLUGGED.catalogSlug,
      PLUGGED.pdfPage,
      PLUGGED.catalogUrl,
    ]);
  });

  it("keeps the catalogue's fixed key order, rockerName after curves", () => {
    expect(Object.keys(entryRecord(PLUGGED, 2))).toEqual([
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
      "rockerName",
    ]);
  });

  it("returns entry 0 as the record itself less its rockers, key for key", () => {
    expect(JSON.stringify(entryRecord(PLUGGED, 0))).toBe(JSON.stringify(without(PLUGGED, "rockers")));
    expect(JSON.stringify(entryRecord(PRINTED, 0))).toBe(JSON.stringify(PRINTED));
    expect("rockerName" in entryRecord(PLUGGED, 0)).toBe(false);
  });

  it("keeps a D-18 blank's own rocker name on entry 0, and names a plug on the others", () => {
    expect(entryRecord(D18, 0).rockerName).toBe("MO6");
    expect(entryRecord(D18, 1).rockerName).toBe("HG9");
  });

  it("refuses an entry the blank does not have", () => {
    expect(() => entryRecord(PLUGGED, 3)).toThrow();
    expect(() => entryRecord(PLUGGED, -1)).toThrow();
    expect(() => entryRecord(PRINTED, 1)).toThrow();
  });

  it("makes defaultEntry entry 0, and isNaturalEntry true only with no rocker name", () => {
    expect(defaultEntry(PLUGGED)).toEqual(entryRecord(PLUGGED, 0));
    expect(isNaturalEntry(defaultEntry(PLUGGED))).toBe(true);
    expect(isNaturalEntry(entryRecord(PLUGGED, 1))).toBe(false);
    expect(isNaturalEntry(defaultEntry(D18))).toBe(false);
  });
});

describe("naturalEntryFor and curveOfferFor — the maker's curve on offer (D-08, D-10)", () => {
  const catalogue = [PRINTED, PLUGGED, D18];

  it("finds the catalogue's default entry for a copy's maker and name, or null", () => {
    expect(naturalEntryFor(entryRecord(PLUGGED, 1), catalogue)).toEqual(defaultEntry(PLUGGED));
    expect(naturalEntryFor({ vendor: "Other Foam", name: PLUGGED.name }, catalogue)).toBeNull();
  });

  it("offers nothing to a copy that already has the maker's curves", () => {
    expect(curveOfferFor(defaultEntry(PLUGGED), catalogue)).toBeNull();
  });

  it("offers nothing when the catalogue's blank has no maker's curves either", () => {
    expect(curveOfferFor(PRINTED, catalogue)).toBeNull();
  });

  it("offers nothing for a blank the catalogue does not hold", () => {
    expect(curveOfferFor({ vendor: "Other Foam", name: "9'0\"" }, catalogue)).toBeNull();
  });

  it("offers the catalogue's default entry to an old printed-figures copy of a blank that now has a file", () => {
    const oldCopy = without(PLUGGED, "curves", "rockers");
    expect(curveOfferFor(oldCopy, catalogue)).toEqual(defaultEntry(PLUGGED));
  });
});

describe("over the shipped catalogue", () => {
  const catalogue = readShippedCatalog();

  it("builds a well-formed blank for every rocker entry of every file-backed blank", () => {
    const fileBacked = catalogue.filter((record) => record.curves !== undefined);
    expect(fileBacked.length).toBeGreaterThan(50);
    let entries = 0;
    for (const record of fileBacked) {
      const count = rockerEntries(record).length;
      for (let i = 0; i < count; i++) {
        const copy = entryRecord(record, i);
        expect(isWellFormedBlankRecord(copy), `${record.vendor} ${record.name} entry ${i}`).toBe(true);
        expect("rockers" in copy).toBe(false);
        entries++;
      }
    }
    expect(entries).toBeGreaterThan(fileBacked.length);
  });
});
