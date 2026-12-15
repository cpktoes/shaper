/**
 * Which of a blank's rocker entries stands first and is picked by default (Phase 22, D-09, D-18), and
 * when two files are the same rocker (the duplicates rule, D-14).
 *
 * - Natural, when the blank has one: always first, always the default (D-09).
 * - Else (8 Arctic blanks have plug files but no Natural file): the entry whose rocker lies closest to
 *   the catalogue's printed rocker — the smallest root-mean-square difference over the printed rocker
 *   stations, read on the file's own length — under its own plug name (D-18). Ties go to the name first A–Z.
 *
 * Pure: no file system, no React, browser or database import.
 */
import type { BlankCurves, Knot } from "@/lib/geometry/blank";
import { preparePchip } from "@/lib/geometry/pchip";

/** One rocker entry of a blank: its plug name (null = Natural), its length and its curves. */
export interface RockerEntry {
  name: string | null;
  /** The entry's own plan length — a file is usually about 0.7" shorter than its printed length. */
  lengthMm: number;
  curves: BlankCurves;
}

/** One printed rocker station: its label, where along the printed blank, and the rocker printed there. */
export interface PrintedRocker {
  label: string;
  fromTailMm: number;
  rockerMm: number;
}

/** A printed rocker height read at a place on a file's own length. */
export interface RockerPoint {
  fromTailMm: number;
  rockerMm: number;
}

/**
 * Where a printed station falls on a file's own length (22-02 Deviation 6): a tail station (`T…`) as
 * far from the tail as printed, a nose station (`N…`) as far in from the NOSE as printed, and the
 * centre (or any other label) at the same fraction of the length — so a file shorter than its print
 * is never read at a nose station shifted by the difference. Kept inside the file's own length. The
 * one rule both the disagreement table and the default-rocker choice read stations by.
 */
export function stationOnFileMm(label: string, fromTailMm: number, printedLengthMm: number, fileLengthMm: number): number {
  const along = label.startsWith("T")
    ? fromTailMm
    : label.startsWith("N")
      ? fileLengthMm - (printedLengthMm - fromTailMm)
      : (fromTailMm * fileLengthMm) / printedLengthMm;
  return Math.min(Math.max(along, 0), fileLengthMm);
}

/** The printed rocker stations placed on a file's own length by `stationOnFileMm`. */
export function printedRockerOnFile(
  printed: readonly PrintedRocker[],
  printedLengthMm: number,
  fileLengthMm: number,
): RockerPoint[] {
  return printed.map((station) => ({
    fromTailMm: stationOnFileMm(station.label, station.fromTailMm, printedLengthMm, fileLengthMm),
    rockerMm: station.rockerMm,
  }));
}

/** How close two knots must be to count as the same, in millimetres. */
export const IDENTICAL_KNOT_MM = 0.01;

/** The root-mean-square difference between an entry's rocker and the printed rocker, placed on its own length. */
export function rockerRmsMm(curves: BlankCurves, printed: readonly RockerPoint[]): number {
  const curve = preparePchip(curves.rocker.map(([x, y]) => ({ x, y })));
  const sum = printed.reduce((total, station) => total + (curve.sample(station.fromTailMm) - station.rockerMm) ** 2, 0);
  return Math.sqrt(sum / printed.length);
}

/**
 * The index of the default entry: the Natural one when it exists, else the one closest to the printed
 * rocker (D-18), ties to the name first A–Z. Each entry reads the printed stations on its own length
 * (`printedRockerOnFile`, the printed blank being `printedLengthMm` long). A single entry is its own
 * default. Throws on no entries, or on several plugs and no printed rocker to choose by.
 */
export function chooseDefaultEntry(
  entries: readonly RockerEntry[],
  printedRocker: readonly PrintedRocker[],
  printedLengthMm: number,
): number {
  if (entries.length === 0) throw new Error("a blank with no rocker entries");
  const natural = entries.findIndex((entry) => entry.name === null);
  if (natural >= 0) return natural;
  if (entries.length === 1) return 0;
  if (printedRocker.length === 0) throw new Error("no Natural entry and no printed rocker to choose the default by");
  let best = -1;
  let bestRms = Infinity;
  entries.forEach((entry, index) => {
    const rms = rockerRmsMm(entry.curves, printedRockerOnFile(printedRocker, printedLengthMm, entry.lengthMm));
    const tie = Math.abs(rms - bestRms) < 1e-9;
    if (rms < bestRms - 1e-9 || (tie && (entry.name as string) < (entries[best].name as string))) {
      best = index;
      bestRms = Math.min(rms, bestRms);
    }
  });
  return best;
}

function knotsIdentical(a: readonly Knot[], b: readonly Knot[]): boolean {
  return (
    a.length === b.length &&
    a.every(([x, y], i) => Math.abs(x - b[i][0]) <= IDENTICAL_KNOT_MM && Math.abs(y - b[i][1]) <= IDENTICAL_KNOT_MM)
  );
}

/** True when two entries are the same rocker: the same knot counts and every knot within 0.01 mm, on all three curves. */
export function curvesIdentical(a: BlankCurves, b: BlankCurves): boolean {
  return knotsIdentical(a.rocker, b.rocker) && knotsIdentical(a.thickness, b.thickness) && knotsIdentical(a.width, b.width);
}
