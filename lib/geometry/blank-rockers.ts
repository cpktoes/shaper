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
 * The record's own figures always stand first and are the default: the Natural (D-09, "always default
 * to NAT first"); a maker's own default plug where the maker has said which rocker its blanks ship
 * with (`lib/blanks/shape3d/maker-defaults.ts`, quick 261218-fe8, 2026-12-18); or, on a blank whose
 * maker drew plugs but no Natural, the plug whose rocker lies closest to the printed one (D-18). So the
 * first entry is not always called Natural — it is the one in the record's own fields, `rockerName`
 * naming it when it is a plug. Where a maker's default leads a blank that has a Natural, the Natural
 * stands among the alternates under `NATURAL_ROCKER_OPTION_NAME` and reads back as the Natural (name
 * null), so a pick of it is exactly the copy a Natural pick has always been.
 *
 * Customize Rocker bends the blank's natural rocker (`naturalEntryFor`). Since the founder's ruling of
 * 2026-12-18 ("these new defaults act as the new natural for these blanks", quick 261218-gxm), that is
 * the maker's own standard rocker wherever the maker has named one (`maker-default-rockers.ts` — HG9 on
 * Arctic's 5'8" SB, MO6 on its 6'0" SB); on every other blank, the Natural, else the first-listed
 * rocker (D-22).
 *
 * Every name here is the record's own allow-listed `rockerName` or plug name, written by the
 * generator; nothing is read from inside a maker's file.
 *
 * Pure geometry (CLAUDE.md Rule 1): no React, browser or database import.
 */
import type { BlankCurves, BlankRecord, BlankStation } from "./blank";
import { MAKER_DEFAULT_ROCKERS, makerStandardRocker, type MakerRockerTable } from "./maker-default-rockers";
import { litres, type Mm } from "./units";

/**
 * The one name a blank's Natural rocker carries when it stands among the alternates because a maker's
 * own default leads (quick 261218-fe8). No plug can carry it: a file called Natural is always read as
 * the Natural (`NATURAL_REMAINDERS`), never as a plug.
 */
export const NATURAL_ROCKER_OPTION_NAME = "Natural";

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
 * `rockerName` (absent = Natural, D-09; a plug name on a maker's-default or D-18 blank), then its other
 * rockers as the catalogue lists them — an option named `NATURAL_ROCKER_OPTION_NAME` read back as the
 * Natural, name null. A blank with no plugs has exactly one entry.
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
      name: option.name === NATURAL_ROCKER_OPTION_NAME ? null : option.name,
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
 * The Natural standing among the alternates (`NATURAL_ROCKER_OPTION_NAME`) is stored with no
 * `rockerName` at all — key for key the copy a Natural pick has always been, so `isNaturalEntry` holds.
 * Throws on an index outside the list.
 */
export function entryRecord(record: BlankRecord, index: number): BlankRecord {
  const { rockers, ...own } = record;
  if (index === 0) return own;
  const option = rockers?.[index - 1];
  if (option === undefined || !Number.isInteger(index) || index < 0) {
    throw new Error(`${record.vendor} ${record.name} has no rocker entry ${index}`);
  }
  if (option.name === NATURAL_ROCKER_OPTION_NAME) {
    // The Natural: the record's own keys less `rockerName`, each in its place, with the Natural's figures.
    const page: BlankRecord = { ...own };
    delete page.rockerName;
    return {
      ...page,
      lengthMm: option.lengthMm,
      volumeLitres: option.volumeLitres === null ? null : litres(option.volumeLitres),
      stations: option.stations,
      curves: option.curves,
    };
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

/** The entry a blank is picked on when no rocker is chosen: always the first (D-09, D-18, a maker's default). */
export function defaultEntry(record: BlankRecord): BlankRecord {
  return entryRecord(record, 0);
}

/**
 * Whether a board's copy is on its blank's Natural rocker — no plug's name on it. (A D-18 or
 * maker's-default blank's default entry carries a plug name, so it is not Natural, though it is the
 * default.)
 */
export function isNaturalEntry(copy: Pick<BlankRecord, "rockerName">): boolean {
  return copy.rockerName === undefined;
}

/**
 * The index of the entry a board's copy was picked on — the one whose name is the copy's `rockerName`,
 * or the Natural (name null) when the copy carries none — or -1 when the blank no longer lists it. A
 * saved board names its rocker, never "the default", so this finds it wherever it now stands.
 */
export function entryIndexFor(entries: readonly BlankRockerEntry[], copy: Pick<BlankRecord, "rockerName">): number {
  const name = copy.rockerName ?? null;
  return entries.findIndex((entry) => entry.name === name);
}

/** The catalogue blank of a copy's maker and name, or undefined. */
function catalogueBlankFor(
  copy: Pick<BlankRecord, "vendor" | "name">,
  catalogue: readonly BlankRecord[],
): BlankRecord | undefined {
  return catalogue.find((candidate) => candidate.vendor === copy.vendor && candidate.name === copy.name);
}

/**
 * The catalogue's default entry for a board copy's blank — its first-listed entry, the same maker and
 * name — or null when the catalogue does not hold that blank.
 */
export function defaultEntryFor(
  copy: Pick<BlankRecord, "vendor" | "name">,
  catalogue: readonly BlankRecord[],
): BlankRecord | null {
  const record = catalogueBlankFor(copy, catalogue);
  return record === undefined ? null : defaultEntry(record);
}

/**
 * The entry Customize Rocker bends for a board copy's blank — the blank's natural rocker. Per the
 * founder's ruling of 2026-12-18 ("these new defaults act as the new natural for these blanks"; D-10
 * re-read as "a bend starts from the blank's natural rocker, and on these blanks that is the maker's
 * standard"):
 * - first, the maker's standard rocker, when `table` names one for this blank and an entry carries that
 *   exact name (HG9 on Arctic's 5'8" SB, wherever it stands in the list);
 * - else the Natural, wherever it stands (D-10);
 * - else the first-listed entry (D-22);
 * - null when the catalogue does not hold that blank.
 */
export function naturalEntryFor(
  copy: Pick<BlankRecord, "vendor" | "name">,
  catalogue: readonly BlankRecord[],
  table: MakerRockerTable = MAKER_DEFAULT_ROCKERS,
): BlankRecord | null {
  const record = catalogueBlankFor(copy, catalogue);
  if (record === undefined) return null;
  const entries = rockerEntries(record);
  const standard = makerStandardRocker(record.vendor, record.name, table);
  const named = standard === null ? -1 : entries.findIndex((entry) => entry.name === standard);
  if (named >= 0) return entryRecord(record, named);
  const natural = entries.findIndex((entry) => entry.name === null);
  return entryRecord(record, natural < 0 ? 0 : natural);
}

/**
 * The entry Customize Rocker moves a board onto before it bends (`naturalEntryFor`'s answer), or null
 * when there is nothing to move: the catalogue does not hold the blank, or the board already sits on that
 * rocker (two copies with no rocker name — both Natural — count as the same rocker).
 */
export function customizeSwapFor(
  copy: Pick<BlankRecord, "vendor" | "name" | "rockerName">,
  catalogue: readonly BlankRecord[],
  table: MakerRockerTable = MAKER_DEFAULT_ROCKERS,
): BlankRecord | null {
  const natural = naturalEntryFor(copy, catalogue, table);
  if (natural === null || natural.rockerName === copy.rockerName) return null;
  return natural;
}

/**
 * The maker's curve on offer for a board's blank (D-08): the catalogue's default entry for it
 * (`defaultEntryFor` — the maker's own default where one leads), when the board's copy has no maker's
 * curve and the catalogue's blank of the same maker and name now has one; else null. A saved board
 * keeps its blank by value, so nothing changes until the shaper takes the offer — by picking the entry
 * this returns.
 */
export function curveOfferFor(
  copy: Pick<BlankRecord, "vendor" | "name" | "curves">,
  catalogue: readonly BlankRecord[],
): BlankRecord | null {
  if (copy.curves !== undefined) return null;
  const offer = defaultEntryFor(copy, catalogue);
  return offer?.curves !== undefined ? offer : null;
}
