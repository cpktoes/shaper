/**
 * A catalogue blank's rockers (Phase 22, D-08, D-09, D-18, D-20) — the list Pick a Blank's rocker
 * chooser reads, the board copy a pick stores, and the one data condition behind ROCKER's offer of a
 * maker's curve.
 *
 * Some blanks come from their maker in more than one rocker: the Natural, and plug rockers the maker
 * sells under their own names (`R-Fish`, `Wake Surf`, `Retro 2021`). Each plug is a whole blank of its
 * own — its own bottom, deck and outline, its own length and litres (D-20) — so a pick stores the
 * whole entry, never a rocker patch laid on the Natural.
 *
 * The order is the founder's: the record's own figures always stand first and are the default (D-09,
 * "always default to NAT first"). On the few blanks whose maker drew plugs but no Natural, the plug
 * whose rocker lies closest to the printed one stands first under its own name (D-18), so the first
 * entry is not always called Natural — it is the one in the record's own fields, `rockerName` naming
 * it when it is a plug.
 *
 * Every name here is the record's own allow-listed `rockerName` or plug name, written by the
 * generator; nothing is read from inside a maker's file.
 *
 * Pure geometry (CLAUDE.md Rule 1): no React, browser or database import.
 */
import type { BlankCurves, BlankRecord, BlankStation } from "./blank";
import { litres, type Mm } from "./units";

/** One rocker a catalogue blank comes in: its name (null = Natural) and its own figures. */
export interface BlankRockerEntry {
  /** The plug's name as the maker sells it, or null for the Natural rocker. */
  name: string | null;
  lengthMm: Mm;
  volumeLitres: number | null;
  stations: BlankStation[];
  /** The maker's own curves — absent on a blank with no maker's file (printed stations only). */
  curves?: BlankCurves;
}

/**
 * A catalogue record's rockers in the chooser's order: the record's own figures first, under its
 * `rockerName` (absent = Natural, D-09; a plug name on a D-18 blank), then its other plug rockers as
 * the catalogue lists them. A blank with no plugs has exactly one entry.
 */
export function rockerEntries(record: BlankRecord): BlankRockerEntry[] {
  const own: BlankRockerEntry = {
    name: record.rockerName ?? null,
    lengthMm: record.lengthMm,
    volumeLitres: record.volumeLitres,
    stations: record.stations,
  };
  if (record.curves !== undefined) own.curves = record.curves;
  return [
    own,
    ...(record.rockers ?? []).map((option) => ({
      name: option.name,
      lengthMm: option.lengthMm,
      volumeLitres: option.volumeLitres,
      stations: option.stations,
      curves: option.curves,
    })),
  ];
}

/**
 * The whole blank a pick of entry `index` stores on a board (D-20): the record's maker, name,
 * catalogue page and link, with that entry's own length, litres, stations and curves, and
 * `rockerName` naming the plug. Never carries `rockers` — a board's copy is the one rocker it was
 * picked with, so the catalogue's other entries never ride along in a saved board. Entry 0 is the
 * record itself less `rockers`, key for key (so it carries `rockerName` only when the record does).
 * The keys keep the catalogue's fixed order (a seed read-back and a saved board compare JSON text).
 * Throws on an index outside the list.
 */
export function entryRecord(record: BlankRecord, index: number): BlankRecord {
  const { rockers, ...own } = record;
  if (index === 0) return own;
  const option = rockers?.[index - 1];
  if (option === undefined || !Number.isInteger(index) || index < 0) {
    throw new Error(`${record.vendor} ${record.name} has no rocker entry ${index}`);
  }
  // A spread keeps each existing key where it stood; `rockerName` lands after `curves` when the
  // record had none — the order of `BlankRecord`'s own fields.
  return {
    ...own,
    lengthMm: option.lengthMm,
    volumeLitres: option.volumeLitres === null ? null : litres(option.volumeLitres),
    stations: option.stations,
    curves: option.curves,
    rockerName: option.name,
  };
}

/** The entry a blank is picked on when no rocker is chosen: always the first (D-09, D-18). */
export function defaultEntry(record: BlankRecord): BlankRecord {
  return entryRecord(record, 0);
}

/**
 * Whether a board's copy is on its blank's Natural rocker — no plug's name on it. (A D-18 blank's
 * default entry carries a plug name, so it is not Natural, though it is the default.)
 */
export function isNaturalEntry(copy: Pick<BlankRecord, "rockerName">): boolean {
  return copy.rockerName === undefined;
}

/**
 * The catalogue's default entry for a board copy's blank — the same maker and name — or null when
 * the catalogue does not hold that blank. Customize Rocker bends this one (D-10: a bend always starts
 * from the Natural).
 */
export function naturalEntryFor(
  copy: Pick<BlankRecord, "vendor" | "name">,
  catalogue: readonly BlankRecord[],
): BlankRecord | null {
  const record = catalogue.find((candidate) => candidate.vendor === copy.vendor && candidate.name === copy.name);
  return record === undefined ? null : defaultEntry(record);
}

/**
 * The maker's curve on offer for a board's blank (D-08): the catalogue's default entry for it, when
 * the board's copy has no maker's curve and the catalogue's blank of the same maker and name now has
 * one; else null. A saved board keeps its blank by value, so nothing changes until the shaper takes
 * the offer — by picking the entry this returns.
 */
export function curveOfferFor(
  copy: Pick<BlankRecord, "vendor" | "name" | "curves">,
  catalogue: readonly BlankRecord[],
): BlankRecord | null {
  if (copy.curves !== undefined) return null;
  const natural = naturalEntryFor(copy, catalogue);
  return natural?.curves !== undefined ? natural : null;
}
