import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isPickable } from "@/lib/blanks/catalog";
import { readShippedCatalog } from "@/lib/blanks/shipped-catalog";
import type { BlankRecord } from "@/lib/geometry/blank";
import {
  blankRecordToRow,
  blankRowToRecord,
  loadPickableBlanks,
  type BlankReadRow,
} from "./blanks";

/**
 * The blank catalogue's database boundary (11-05, Phase 22). Every expected count and every expected blank
 * comes from the shipped catalogue — the CSV catalogues with the makers' Shape3D figures laid over them —
 * through its tested reader (`readShippedCatalog`), never typed in (RESEARCH Pitfall 12), so a catalogue
 * correction moves these expectations with it.
 */

const catalog = readShippedCatalog();
const pickable = catalog.filter(isPickable);

/**
 * What Postgres does to a jsonb object: it hands its keys back shortest first, then alphabetical — not the
 * order they went in. Applied to every object inside a row's jsonb columns, so the round trip below proves the
 * mapping rebuilds the catalogue's key order instead of trusting the database's.
 */
function jsonbKeyOrder<T>(value: T): T {
  if (Array.isArray(value)) return value.map(jsonbKeyOrder) as T;
  if (typeof value === "object" && value !== null) {
    const entries = Object.entries(value as Record<string, unknown>).sort(
      ([a], [b]) => a.length - b.length || (a < b ? -1 : a > b ? 1 : 0),
    );
    return Object.fromEntries(entries.map(([key, inner]) => [key, jsonbKeyOrder(inner)])) as T;
  }
  return value;
}

/** What jsonb and float8 hand back: the row after one trip through JSON text. */
function throughJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/** A stored row as the database returns it — the insert shape through JSON, its jsonb columns in jsonb's key order. */
function storedRow(record: BlankRecord): BlankReadRow {
  const row = throughJson(blankRecordToRow(record)) as BlankReadRow;
  return { ...row, stations: jsonbKeyOrder(row.stations), curves: jsonbKeyOrder(row.curves), rockers: jsonbKeyOrder(row.rockers) };
}

/** A blank nobody can pick: its centre station's thickness taken away (the rule is in `isPickable`). */
function unpickableBlank(record: BlankRecord): BlankRecord {
  return {
    ...record,
    stations: record.stations.map((station) => (station.label === "C" ? { ...station, thicknessMm: null } : station)),
  };
}

describe("blankRecordToRow / blankRowToRecord", () => {
  it("round-trips every shipped blank unchanged, through JSON as jsonb stores it", () => {
    // 234 blanks: the four CSV catalogues' 223 plus eleven new ones from the makers' files (US Blanks 7'3"AX,
    // 8'1"EAX and 8'6"EAX; Arctic Foam 7'8" SB; Marko Foam 9'0" Gun, 12'0" Gun and Wakesurf Thick; Millennium
    // Foam 6'0"CB, 6'9"F, 8'5"HS and 8'5"HT, quick 261221-uix, the founder's rulings of 2026-12-21).
    expect(catalog.length).toBe(234);
    const mismatches = catalog.filter(
      (record) => JSON.stringify(blankRowToRecord(storedRow(record))) !== JSON.stringify(record),
    );
    expect(mismatches.map((record) => `${record.vendor} ${record.name}`)).toEqual([]);
    for (const record of catalog) {
      expect(blankRowToRecord(storedRow(record))).toEqual(record);
    }
  });

  it("round-trips the blank with the fewest stations and the one with the most, station for station", () => {
    const counts = catalog.map((record) => record.stations.length);
    const fewest = catalog.find((record) => record.stations.length === Math.min(...counts));
    const most = catalog.find((record) => record.stations.length === Math.max(...counts));
    expect(Math.min(...counts)).toBeLessThan(Math.max(...counts));
    for (const record of [fewest!, most!]) {
      const back = blankRowToRecord(storedRow(record));
      expect(back).toEqual(record);
      expect(back.stations.map((station) => station.label)).toEqual(
        record.stations.map((station) => station.label),
      );
    }
  });

  it("stores a file-backed blank's curves and plug rockers, and a printed-only blank's as null", () => {
    const fileBacked = catalog.filter((record) => record.curves);
    const printedOnly = catalog.filter((record) => !record.curves);
    expect(fileBacked.length).toBeGreaterThan(0);
    expect(printedOnly.length).toBeGreaterThan(0);
    for (const record of fileBacked) {
      const row = storedRow(record);
      expect(row.curves).not.toBeNull();
      expect(row.rockers === null).toBe(record.rockers === undefined);
      expect(row.rockerName === null).toBe(record.rockerName === undefined);
    }
    for (const record of printedOnly) {
      const row = storedRow(record);
      expect(row.curves).toBeNull();
      expect(row.rockerName).toBeNull();
      expect(row.rockers).toBeNull();
      const back = blankRowToRecord(row);
      expect("curves" in back || "rockerName" in back || "rockers" in back).toBe(false);
    }
    // The shipped catalogue has all three kinds: a plug-rocker list, and a default plug's own name.
    expect(fileBacked.some((record) => record.rockers !== undefined)).toBe(true);
    expect(fileBacked.some((record) => record.rockerName !== undefined)).toBe(true);
  });

  it("keeps an empty catalogue cell as null, never 0", () => {
    const withGap = catalog.find((record) =>
      record.stations.some((station) => station.thicknessMm === null || station.widthMm === null),
    );
    expect(withGap).toBeDefined();
    const row = storedRow(withGap!);
    const back = blankRowToRecord(row);
    withGap!.stations.forEach((station, index) => {
      expect(row.stations[index].thicknessMm).toBe(station.thicknessMm);
      expect(row.stations[index].widthMm).toBe(station.widthMm);
      expect(back.stations[index].thicknessMm).toBe(station.thicknessMm);
      expect(back.stations[index].widthMm).toBe(station.widthMm);
    });
  });

  it("writes only the catalogue's own columns — no id, no timestamps, no station columns", () => {
    expect(Object.keys(blankRecordToRow(catalog[0])).sort()).toEqual(
      [
        "catalogSlug",
        "catalogUrl",
        "deckLengthMm",
        "lengthMm",
        "curves",
        "name",
        "pdfPage",
        "rockerName",
        "rockers",
        "stations",
        "vendor",
        "volumeLitres",
      ].sort(),
    );
  });
});

describe("loadPickableBlanks", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("reads the shipped catalogue when the browser-test source is switched on", async () => {
    vi.stubEnv("SHAPER_BLANKS_SOURCE", "seed-csv");
    const result = await loadPickableBlanks();
    expect(result.status).toBe("ok");
    if (result.status !== "ok") return;
    // With the makers' files laid over the CSVs every blank — the four stand-up paddleboard blanks that
    // had no printed thickness included — can be picked, so the stand-in hands back all 234.
    expect(pickable.length).toBe(catalog.length);
    expect(result.blanks.length).toBe(catalog.length);
    expect(result.blanks.every(isPickable)).toBe(true);
    expect(result.blanks).toEqual(pickable);
  });

  it("returns only the pickable blanks from the rows it reads", async () => {
    vi.stubEnv("SHAPER_BLANKS_SOURCE", "");
    const oneNobodyCanPick = unpickableBlank(catalog[0]);
    expect(isPickable(oneNobodyCanPick)).toBe(false);
    const rows = [...catalog, { ...oneNobodyCanPick, name: "Nobody Can Pick This" }].map(storedRow);
    const result = await loadPickableBlanks({ readRows: async () => rows });
    expect(result).toEqual({ status: "ok", blanks: pickable });
  });

  it("is unavailable when the table is empty (migrated but not yet seeded)", async () => {
    vi.stubEnv("SHAPER_BLANKS_SOURCE", "");
    await expect(loadPickableBlanks({ readRows: async () => [] })).resolves.toEqual({
      status: "unavailable",
    });
  });

  it("is unavailable, never a rejection, when the read fails", async () => {
    vi.stubEnv("SHAPER_BLANKS_SOURCE", "");
    const result = await loadPickableBlanks({
      readRows: async () => {
        throw new Error('relation "blanks" does not exist');
      },
    });
    expect(result).toEqual({ status: "unavailable" });
    expect(console.error).toHaveBeenCalledTimes(1);
  });

  it("drops a row whose stations are not station-shaped, and keeps the good ones", async () => {
    vi.stubEnv("SHAPER_BLANKS_SOURCE", "");
    const good = storedRow(pickable[0]);
    const station = good.stations[0];
    const broken: unknown[] = [
      { ...good, name: "not a list", stations: "T0,C,N0" },
      { ...good, name: "text number", stations: [{ ...station, thicknessMm: "12.7" }] },
      { ...good, name: "text distance", stations: [{ ...station, fromTailMm: "900" }] },
      { ...good, name: "text length", lengthMm: "1828.8" },
      { ...good, name: "fractional page", pdfPage: 1.5 },
      { ...good, name: "no label", stations: [{ ...station, label: 7 }] },
      { ...good, name: "missing field", stations: [{ label: "C", fromTailMm: 900 }] },
      { ...good, name: "not finite", stations: [{ ...station, rockerMm: Number.POSITIVE_INFINITY }] },
      { ...good, name: "a null station", stations: [null] },
      null,
    ];
    const result = await loadPickableBlanks({
      readRows: async () => [...broken, good] as BlankReadRow[],
    });
    expect(result).toEqual({ status: "ok", blanks: [pickable[0]] });
  });

  it("drops a blank whose stations are out of order or repeated, keeps the rest, and warns naming it (WR-04)", async () => {
    vi.stubEnv("SHAPER_BLANKS_SOURCE", "");
    const [first, second, ...rest] = pickable;
    const firstRow = storedRow(first);
    // Two stations swapped: still station-shaped and finite, but no longer tail to nose.
    const swapped = [...firstRow.stations];
    [swapped[1], swapped[2]] = [swapped[2], swapped[1]];
    const outOfOrder = { ...firstRow, stations: swapped };
    // A station repeated at the same distance from the tail.
    const secondRow = storedRow(second);
    const repeated = {
      ...secondRow,
      stations: [secondRow.stations[0], { ...secondRow.stations[1], fromTailMm: secondRow.stations[0].fromTailMm }, ...secondRow.stations.slice(2)],
    };
    const result = await loadPickableBlanks({
      readRows: async () => [outOfOrder, repeated, ...rest.map(storedRow)] as BlankReadRow[],
    });
    expect(result).toEqual({ status: "ok", blanks: rest });
    const warnings = vi.mocked(console.warn).mock.calls.map((call) => String(call[0]));
    expect(warnings.some((line) => line.includes(`${first.vendor} ${first.name}`))).toBe(true);
    expect(warnings.some((line) => line.includes(`${second.vendor} ${second.name}`))).toBe(true);
    expect(warnings.length).toBe(2);
  });

  it("is unavailable when every blank has its stations out of order (WR-04)", async () => {
    vi.stubEnv("SHAPER_BLANKS_SOURCE", "");
    const rows = pickable.map((record) => {
      const row = storedRow(record);
      return { ...row, stations: [...row.stations].reverse() };
    });
    await expect(loadPickableBlanks({ readRows: async () => rows })).resolves.toEqual({ status: "unavailable" });
    expect(console.warn).toHaveBeenCalledTimes(pickable.length);
  });

  it("warns about nothing for the committed catalogue — every seeded blank is well-formed", async () => {
    vi.stubEnv("SHAPER_BLANKS_SOURCE", "");
    await loadPickableBlanks({ readRows: async () => catalog.map(storedRow) });
    expect(console.warn).not.toHaveBeenCalled();
  });

  it("drops a row whose curves or plug rockers fail the blank rule, keeps the good ones and names it", async () => {
    vi.stubEnv("SHAPER_BLANKS_SOURCE", "");
    const withPlugs = catalog.find((record) => record.curves && record.rockers && record.rockers.length > 0)!;
    const plain = catalog.find((record) => record.curves && !record.rockers)!;
    const good = storedRow(plain);
    const goodPlugs = storedRow(withPlugs);
    // Knots no longer strictly from tail to nose: the blank's curve could not be fitted.
    const backwards = { ...good, name: "backwards knots", curves: { ...good.curves!, rocker: [...good.curves!.rocker].reverse() } };
    const oneKnot = { ...good, name: "one knot", curves: { ...good.curves!, width: [good.curves!.width[0]] } };
    const noCurve = { ...good, name: "missing curve", curves: { rocker: good.curves!.rocker, width: good.curves!.width } };
    const badName = { ...good, name: "bad plug name", rockerName: "not a plug name!!" };
    const badPlug = {
      ...goodPlugs,
      name: "bad plug rocker",
      rockers: goodPlugs.rockers!.map((option, i) => (i === 0 ? { ...option, name: "x".repeat(21) } : option)),
    };
    const notAList = { ...goodPlugs, name: "rockers not a list", rockers: {} };
    const broken = [backwards, oneKnot, noCurve, badName, badPlug, notAList];
    const result = await loadPickableBlanks({
      readRows: async () => [...broken, good, goodPlugs] as unknown as BlankReadRow[],
    });
    expect(result).toEqual({ status: "ok", blanks: [plain, withPlugs].map((record) => blankRowToRecord(storedRow(record))) });
    const warnings = vi.mocked(console.warn).mock.calls.map((call) => String(call[0]));
    expect(warnings.length).toBe(broken.length);
    for (const row of broken) expect(warnings.some((line) => line.includes(row.name))).toBe(true);
  });

  it("is unavailable when every row is malformed", async () => {
    vi.stubEnv("SHAPER_BLANKS_SOURCE", "");
    const good = storedRow(pickable[0]);
    const result = await loadPickableBlanks({
      readRows: async () => [{ ...good, stations: {} }] as unknown as BlankReadRow[],
    });
    expect(result).toEqual({ status: "unavailable" });
  });

  it("is unavailable when every row it reads is a blank nobody can pick", async () => {
    vi.stubEnv("SHAPER_BLANKS_SOURCE", "");
    const unpickable = catalog.slice(0, 5).map(unpickableBlank);
    expect(unpickable.every((record) => !isPickable(record))).toBe(true);
    const result = await loadPickableBlanks({ readRows: async () => unpickable.map(storedRow) });
    expect(result).toEqual({ status: "unavailable" });
  });

  it("is unavailable, not a crash, with no database connection configured", async () => {
    vi.stubEnv("SHAPER_BLANKS_SOURCE", "");
    vi.stubEnv("DATABASE_URL", undefined);
    await expect(loadPickableBlanks()).resolves.toEqual({ status: "unavailable" });
  });
});
