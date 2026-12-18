/**
 * A maker's own default rocker for a blank (quick 261218-fe8): which rocker a newly picked blank opens on
 * when the maker has told the founder which one their blanks ship with.
 *
 * The table wins over the old rule — the Natural when there is one (D-09), else the plug closest to the
 * printed rocker (D-18) — only where the named plug's file exists for that blank. Where it does not, the
 * old rule stands and the review report says the plug was asked for and has no file. Every blank the
 * table does not list keeps the old rule exactly.
 *
 * Pure: no file system, no React, browser or database import.
 */
import type { BlankCurves } from "@/lib/geometry/blank";
import { preparePchip } from "@/lib/geometry/pchip";
import { MAKER_DEFAULT_ROCKERS, type MakerRockerTable } from "@/lib/geometry/maker-default-rockers";
import { chooseDefaultEntry, printedRockerOnFile, type PrintedRocker, type RockerEntry } from "./default-entry";

// The table itself lives beside the app's own reading of it (quick 261218-gxm), so the rocker a blank
// opens on and the rocker Customize Rocker bends are read from one object.
export { MAKER_DEFAULT_ROCKERS };

/** Which entry leads a blank's chooser, and what the old rule would have led with. */
export interface MakerDefaultChoice {
  /** The entry that leads: the maker's plug when the table names one with a file here, else `ruleIndex`. */
  index: number;
  /** The old rule's pick (D-09 / D-18), always worked out, for the review report. */
  ruleIndex: number;
  /** The plug the table names for this blank, or null when the table does not list it. */
  asked: string | null;
  /** True when the table names a plug this blank has no file of, so the old rule's pick stands. */
  fellBack: boolean;
}

/**
 * The default entry of one blank: the maker's own plug when `table` names one and an entry carries that
 * exact name; else `chooseDefaultEntry` (D-09 / D-18) over the same entries.
 */
export function chooseMakerDefault(
  vendor: string,
  blankName: string,
  entries: readonly RockerEntry[],
  printedRocker: readonly PrintedRocker[],
  printedLengthMm: number,
  table: MakerRockerTable = MAKER_DEFAULT_ROCKERS,
): MakerDefaultChoice {
  const ruleIndex = chooseDefaultEntry(entries, printedRocker, printedLengthMm);
  const asked = table[vendor]?.[blankName] ?? null;
  if (asked === null) return { index: ruleIndex, ruleIndex, asked: null, fellBack: false };
  const index = entries.findIndex((entry) => entry.name === asked);
  if (index < 0) return { index: ruleIndex, ruleIndex, asked, fellBack: true };
  return { index, ruleIndex, asked, fellBack: false };
}

/**
 * A rocker read at each printed rocker station, each station placed on the entry's own length the way
 * the default choice and its RMS read it (`printedRockerOnFile`): the printed figure beside the rocker's
 * own, for the review report's station rows.
 */
export function rockerAtPrintedStations(
  curves: BlankCurves,
  fileLengthMm: number,
  printedRocker: readonly PrintedRocker[],
  printedLengthMm: number,
): { label: string; printedMm: number; fileMm: number }[] {
  const curve = preparePchip(curves.rocker.map(([x, y]) => ({ x, y })));
  const placed = printedRockerOnFile(printedRocker, printedLengthMm, fileLengthMm);
  return printedRocker.map((station, i) => ({
    label: station.label,
    printedMm: station.rockerMm,
    fileMm: curve.sample(placed[i].fromTailMm),
  }));
}
