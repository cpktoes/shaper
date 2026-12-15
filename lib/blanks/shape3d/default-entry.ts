/**
 * Which of a blank's rocker entries stands first and is picked by default (Phase 22, D-09, D-18), and
 * when two files are the same rocker (the duplicates rule, D-14).
 *
 * - Natural, when the blank has one: always first, always the default (D-09).
 * - Else (8 Arctic blanks have plug files but no Natural file): the entry whose rocker lies closest to
 *   the catalogue's printed rocker — the smallest root-mean-square difference over the printed rocker
 *   stations — under its own plug name (D-18). Ties go to the name first A–Z.
 *
 * Pure: no file system, no React, browser or database import.
 */
import type { BlankCurves, Knot } from "@/lib/geometry/blank";
import { preparePchip } from "@/lib/geometry/pchip";

/** One rocker entry of a blank: its plug name (null = Natural) and its curves. */
export interface RockerEntry {
  name: string | null;
  curves: BlankCurves;
}

/** One printed rocker station: where along the blank, and the rocker the catalogue prints there. */
export interface PrintedRocker {
  fromTailMm: number;
  rockerMm: number;
}

/** How close two knots must be to count as the same, in millimetres. */
export const IDENTICAL_KNOT_MM = 0.01;

/** The root-mean-square difference between an entry's rocker and the printed rocker stations. */
export function rockerRmsMm(curves: BlankCurves, printed: readonly PrintedRocker[]): number {
  const curve = preparePchip(curves.rocker.map(([x, y]) => ({ x, y })));
  const sum = printed.reduce((total, station) => total + (curve.sample(station.fromTailMm) - station.rockerMm) ** 2, 0);
  return Math.sqrt(sum / printed.length);
}

/**
 * The index of the default entry: the Natural one when it exists, else the one closest to the printed
 * rocker (D-18), ties to the name first A–Z. A single entry is its own default. Throws on no entries,
 * or on several plugs and no printed rocker to choose by.
 */
export function chooseDefaultEntry(entries: readonly RockerEntry[], printedRocker: readonly PrintedRocker[]): number {
  if (entries.length === 0) throw new Error("a blank with no rocker entries");
  const natural = entries.findIndex((entry) => entry.name === null);
  if (natural >= 0) return natural;
  if (entries.length === 1) return 0;
  if (printedRocker.length === 0) throw new Error("no Natural entry and no printed rocker to choose the default by");
  let best = -1;
  let bestRms = Infinity;
  entries.forEach((entry, index) => {
    const rms = rockerRmsMm(entry.curves, printedRocker);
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
