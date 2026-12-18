import { describe, expect, it } from "vitest";
import { isWellFormedBlankRecord } from "@/lib/blanks/catalog";
import { rockerOptionLabel } from "./blank-card-text";
import { readShippedCatalog } from "@/lib/blanks/shipped-catalog";
import type { BlankCurves, BlankRecord, BlankStation } from "./blank";
import {
  NATURAL_ROCKER_OPTION_NAME,
  curveOfferFor,
  customizeSwapFor,
  defaultEntry,
  defaultEntryFor,
  entryIndexFor,
  entryRecord,
  isNaturalEntry,
  naturalEntryFor,
  rockerEntries,
} from "./blank-rockers";
import { formatRockerNote, normalizeSpec, orderedTipRockers, prepareBoardBlank } from "./custom-rocker";
import { makerStandardRocker } from "./maker-default-rockers";
import { inchesToMm, litres, mm } from "./units";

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

/**
 * Shaped like Arctic's 5'8" SB before and after the maker's default (quick 261218-fe8): the same five
 * rockers, the same figures — before, the Natural in the record's own fields; after, HG9 there and the
 * Natural standing among the alternates under NATURAL_ROCKER_OPTION_NAME.
 */
const NATURAL_FIGURES = { lengthMm: mm(1720), volumeLitres: litres(30), stations: stations(1720, 0), curves: curves(1720, 0) };
const HG9_FIGURES = { lengthMm: mm(1722), volumeLitres: 30.2, stations: stations(1722, 15), curves: curves(1722, 15) };
const LOST_DRIVER = { name: "Lost Driver", lengthMm: mm(1718), volumeLitres: 29.8, stations: stations(1718, 20), curves: curves(1718, 20) };
const MO6_OPTION = { name: "MO6", lengthMm: mm(1721), volumeLitres: 30.1, stations: stations(1721, 18), curves: curves(1721, 18) };
const TP_OPTION = { name: "TP", lengthMm: mm(1719), volumeLitres: null, stations: stations(1719, 8), curves: curves(1719, 8) };
const PAGE = { vendor: "Arctic Foam", name: `5'8" SB`, catalogSlug: "test-sb", pdfPage: 11, catalogUrl: "https://example.test/sb", deckLengthMm: null };

const BEFORE_58: BlankRecord = {
  vendor: PAGE.vendor,
  name: PAGE.name,
  catalogSlug: PAGE.catalogSlug,
  pdfPage: PAGE.pdfPage,
  catalogUrl: PAGE.catalogUrl,
  lengthMm: NATURAL_FIGURES.lengthMm,
  deckLengthMm: PAGE.deckLengthMm,
  volumeLitres: NATURAL_FIGURES.volumeLitres,
  stations: NATURAL_FIGURES.stations,
  curves: NATURAL_FIGURES.curves,
  rockers: [{ name: "HG9", ...HG9_FIGURES }, LOST_DRIVER, MO6_OPTION, TP_OPTION],
};

const AFTER_58: BlankRecord = {
  vendor: PAGE.vendor,
  name: PAGE.name,
  catalogSlug: PAGE.catalogSlug,
  pdfPage: PAGE.pdfPage,
  catalogUrl: PAGE.catalogUrl,
  lengthMm: HG9_FIGURES.lengthMm,
  deckLengthMm: PAGE.deckLengthMm,
  volumeLitres: litres(HG9_FIGURES.volumeLitres),
  stations: HG9_FIGURES.stations,
  curves: HG9_FIGURES.curves,
  rockerName: "HG9",
  rockers: [
    LOST_DRIVER,
    MO6_OPTION,
    {
      name: NATURAL_ROCKER_OPTION_NAME,
      lengthMm: NATURAL_FIGURES.lengthMm,
      volumeLitres: NATURAL_FIGURES.volumeLitres,
      stations: NATURAL_FIGURES.stations,
      curves: NATURAL_FIGURES.curves,
    },
    TP_OPTION,
  ],
};

describe("a Natural standing among the alternates (quick 261218-fe8)", () => {
  it("reads an option named Natural back as the Natural entry, name null", () => {
    expect(NATURAL_ROCKER_OPTION_NAME).toBe("Natural");
    expect(rockerEntries(AFTER_58).map((entry) => entry.name)).toEqual(["HG9", "Lost Driver", "MO6", null, "TP"]);
  });

  it("picks the Natural option as exactly the copy a Natural pick always gave, with no rocker name", () => {
    const copy = entryRecord(AFTER_58, 3);
    expect("rockerName" in copy).toBe(false);
    expect(isNaturalEntry(copy)).toBe(true);
    expect(JSON.stringify(copy)).toBe(JSON.stringify(entryRecord(BEFORE_58, 0)));
  });
});

/** Shaped like a no-Natural blank (6'0" SB) before and after the maker's default: COLE66 led, now MO6 does. */
const COLE66_FIGURES = { lengthMm: mm(1830), volumeLitres: litres(33), stations: stations(1830, 5), curves: curves(1830, 5) };
const HG9_ON_60 = { name: "HG9", lengthMm: mm(1828), volumeLitres: 32.8, stations: stations(1828, 14), curves: curves(1828, 14) };
const MO6_ON_60 = { lengthMm: mm(1826), volumeLitres: 32.6, stations: stations(1826, 22), curves: curves(1826, 22) };
const PAGE_60 = { vendor: "Arctic Foam", name: `6'0" SB`, catalogSlug: "test-60", pdfPage: 12, catalogUrl: "https://example.test/60", deckLengthMm: null };

const BEFORE_60: BlankRecord = {
  ...PAGE_60,
  lengthMm: COLE66_FIGURES.lengthMm,
  deckLengthMm: PAGE_60.deckLengthMm,
  volumeLitres: COLE66_FIGURES.volumeLitres,
  stations: COLE66_FIGURES.stations,
  curves: COLE66_FIGURES.curves,
  rockerName: "COLE66",
  rockers: [HG9_ON_60, { name: "MO6", ...MO6_ON_60 }],
};

const AFTER_60: BlankRecord = {
  ...PAGE_60,
  lengthMm: MO6_ON_60.lengthMm,
  deckLengthMm: PAGE_60.deckLengthMm,
  volumeLitres: litres(MO6_ON_60.volumeLitres),
  stations: MO6_ON_60.stations,
  curves: MO6_ON_60.curves,
  rockerName: "MO6",
  rockers: [{ name: "COLE66", ...COLE66_FIGURES }, HG9_ON_60],
};

describe("a board saved on a blank's old default reopens on it (quick 261218-fe8, D-08)", () => {
  it("finds a saved Natural board's own rocker on 5'8\" SB, and picking it gives back exactly the saved copy", () => {
    const saved = defaultEntry(BEFORE_58);
    const entries = rockerEntries(AFTER_58);
    const at = entryIndexFor(entries, saved);
    expect(entries[at].name).toBeNull();
    expect(rockerOptionLabel(entries[at])).toBe("Natural");
    const again = entryRecord(AFTER_58, at);
    expect(JSON.stringify(again)).toBe(JSON.stringify(saved));
    expect(isNaturalEntry(again)).toBe(true);
  });

  it("finds a saved plug board's own rocker on a no-Natural blank, and picking it gives back exactly the saved copy", () => {
    const saved = defaultEntry(BEFORE_60);
    expect(saved.rockerName).toBe("COLE66");
    const at = entryIndexFor(rockerEntries(AFTER_60), saved);
    expect(rockerEntries(AFTER_60)[at].name).toBe("COLE66");
    expect(JSON.stringify(entryRecord(AFTER_60, at))).toBe(JSON.stringify(saved));
  });

  it("gives a new pick the maker's default", () => {
    expect(defaultEntry(AFTER_58).rockerName).toBe("HG9");
    expect(defaultEntry(AFTER_60).rockerName).toBe("MO6");
  });

  it("answers -1 for a copy whose rocker the blank no longer lists", () => {
    expect(entryIndexFor(rockerEntries(AFTER_60), { rockerName: "Retro" })).toBe(-1);
    expect(entryIndexFor(rockerEntries(AFTER_60), {})).toBe(-1);
  });
});

describe("naturalEntryFor and curveOfferFor after a maker's default (D-10, D-22, D-08)", () => {
  const catalogue = [AFTER_58, AFTER_60];

  it("bends the maker's standard rocker on a blank the maker named one for, whatever the board sits on (the founder, 2026-12-18)", () => {
    const hg9 = defaultEntry(AFTER_58);
    expect(hg9.rockerName).toBe("HG9");
    const onNatural = entryRecord(AFTER_58, 3);
    const onLostDriver = entryRecord(AFTER_58, 1);
    for (const copy of [hg9, onNatural, onLostDriver]) {
      expect(naturalEntryFor(copy, catalogue)).toEqual(hg9);
    }
  });

  it("bends the Natural wherever it stands on a blank the table does not list (D-10)", () => {
    const offTable: BlankRecord = { ...AFTER_58, vendor: "Test Foam" };
    const natural = naturalEntryFor(defaultEntry(offTable), [offTable])!;
    expect("rockerName" in natural).toBe(false);
    expect(natural).toEqual(entryRecord(offTable, 3));
    // The real blank with an empty table in place of the maker's: the Natural again.
    expect(naturalEntryFor(defaultEntry(AFTER_58), catalogue, {})).toEqual(entryRecord(AFTER_58, 3));
  });

  it("falls back to the Natural, else the first-listed rocker, when the table names a rocker the blank has no file of", () => {
    const asksRetro = { "Arctic Foam": { [`5'8" SB`]: "Retro", [`6'0" SB`]: "Retro" } };
    expect(naturalEntryFor(defaultEntry(AFTER_58), catalogue, asksRetro)).toEqual(entryRecord(AFTER_58, 3));
    expect(naturalEntryFor(entryRecord(AFTER_60, 1), catalogue, asksRetro)).toEqual(defaultEntry(AFTER_60));
  });

  it("bends MO6 on 6'0\" SB both by the maker's table and by the first-listed rule (D-22)", () => {
    const onCole = entryRecord(AFTER_60, 1);
    expect(naturalEntryFor(onCole, catalogue)).toEqual(defaultEntry(AFTER_60));
    expect(naturalEntryFor(onCole, catalogue, {})).toEqual(defaultEntry(AFTER_60));
    expect(defaultEntry(AFTER_60).rockerName).toBe("MO6");
    expect(defaultEntryFor(onCole, catalogue)).toEqual(defaultEntry(AFTER_60));
  });

  it("finds nothing for a blank the catalogue does not hold", () => {
    expect(naturalEntryFor({ vendor: "Other Foam", name: `5'8" SB` }, catalogue)).toBeNull();
    expect(defaultEntryFor({ vendor: "Other Foam", name: `5'8" SB` }, catalogue)).toBeNull();
  });

  it("offers an old printed-stations copy the maker's default entry, and nothing once the copy has curves", () => {
    const oldCopy = without(BEFORE_58, "curves", "rockers");
    const offer = curveOfferFor(oldCopy, catalogue)!;
    expect(offer.rockerName).toBe("HG9");
    expect(offer).toEqual(defaultEntry(AFTER_58));
    expect(curveOfferFor(defaultEntry(BEFORE_58), catalogue)).toBeNull();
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

describe("customizeSwapFor — the rocker Customize Rocker moves a board onto before it bends (quick 261218-gxm)", () => {
  const catalogue = [AFTER_58, AFTER_60, PLUGGED];

  it("moves nothing when a 5'8\" SB board already sits on HG9, the maker's standard", () => {
    expect(customizeSwapFor(defaultEntry(AFTER_58), catalogue)).toBeNull();
  });

  it("moves a 5'8\" SB board on the old Natural onto HG9", () => {
    expect(customizeSwapFor(entryRecord(AFTER_58, 3), catalogue)).toEqual(defaultEntry(AFTER_58));
  });

  it("moves a 6'0\" SB board on COLE66 onto MO6", () => {
    const swap = customizeSwapFor(entryRecord(AFTER_60, 1), catalogue)!;
    expect(swap.rockerName).toBe("MO6");
    expect(swap).toEqual(defaultEntry(AFTER_60));
  });

  it("moves nothing on a Natural board of a blank outside the table, and a plug board there onto the Natural", () => {
    expect(customizeSwapFor(defaultEntry(PLUGGED), catalogue)).toBeNull();
    expect(customizeSwapFor(entryRecord(PLUGGED, 1), catalogue)).toEqual(defaultEntry(PLUGGED));
  });

  it("moves nothing for a blank the catalogue does not hold", () => {
    expect(customizeSwapFor({ vendor: "Other Foam", name: `5'8" SB` }, catalogue)).toBeNull();
  });
});

describe("a bend saved on 5'8\" SB's old Natural (quick 261218-gxm)", () => {
  const catalogue = readShippedCatalog();
  // The real shipped blank: Arctic's, led by a named rocker, with the Natural among its alternates.
  const record = catalogue.find(
    (candidate) =>
      candidate.vendor === "Arctic Foam" &&
      candidate.rockerName !== undefined &&
      (candidate.rockers ?? []).some((option) => option.name === NATURAL_ROCKER_OPTION_NAME),
  )!;
  const entries = rockerEntries(record);
  const naturalAt = entries.findIndex((entry) => entry.name === null);
  const natural = entryRecord(record, naturalAt);
  // A nose bend of -1/4" from 18" — the order note -1/4"N18".
  const bend = normalizeSpec({ changes: [{ end: "nose", amount: inchesToMm(-1 / 4), fromTip: inchesToMm(18) }] }, natural.lengthMm);

  it("is the blank the maker named a standard for", () => {
    expect(record).toBeDefined();
    expect(naturalAt).toBeGreaterThan(0);
    expect(makerStandardRocker(record.vendor, record.name)).toBe(record.rockerName);
    expect(formatRockerNote(bend)).toBe(`-1/4"N18"`);
  });

  it("redraws exactly as saved", () => {
    const board = { copy: natural, rocker: bend };
    const saved = JSON.parse(JSON.stringify(board)) as typeof board;
    const before = prepareBoardBlank(board);
    const after = prepareBoardBlank(saved);
    expect(orderedTipRockers(after)).toEqual(orderedTipRockers(before));
    expect(JSON.stringify(after.record)).toBe(JSON.stringify(before.record));
  });

  it("rides on the rocker the board carries, not on the one that now leads", () => {
    const onNatural = orderedTipRockers(prepareBoardBlank({ copy: natural, rocker: bend }));
    const onStandard = orderedTipRockers(prepareBoardBlank({ copy: defaultEntry(record), rocker: bend }));
    expect(onStandard).not.toEqual(onNatural);
  });

  it("is offered the maker's standard by Customize Rocker, and nothing moves until the shaper applies it", () => {
    const saved = JSON.parse(JSON.stringify(natural)) as BlankRecord;
    expect(customizeSwapFor(saved, catalogue)).toEqual(defaultEntry(record));
    expect(saved).toEqual(natural);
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
