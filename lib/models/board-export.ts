/**
 * The saved-boards export file (quick 261130-iq0, D-02, D-03, D-07): one record per board anyone has saved on
 * the site, in plain words what a shaper wants to see first and the full design last.
 *
 * A record holds the board's row id, its owner's account id, its name, whether it is locked, when it was first
 * saved and last changed, whether it opens in the app today, its length, width, centre thickness and litres when
 * it does, and its design exactly as stored. A board that does not open is kept, never dropped — it just has
 * `opens: false` and no summary.
 *
 * The file is also one Import my designs accepts (fast 223, the founder tried it 2026-11-30): `fileVersion: 1` and
 * each board's design under `design`, the two keys the importer reads (`lib/models/board-file.ts`), as an Export my
 * designs file has them. The importer reads `id`, `name` and `design` and nothing else.
 *
 * The four numbers are the Board Rack card's own: `rackBoardFigures(parseSnapshot(...)).summary`, so "opens"
 * means what the rack means by keeping a card. Metric like everything stored (millimetres and litres), unrounded
 * — a board keeps its actual values; rounding is only for display.
 *
 * Pure: no React, browser or database import. `scripts/export-saved-boards.ts` does the select and the writing.
 */
import { parseSnapshot } from "./design-snapshot";
import { rackBoardFigures } from "./rack-models";

/** A row of `models` as the export script selects it (all seven columns). */
export interface BoardExportRow {
  id: string;
  clerkUserId: string;
  name: string;
  snapshot: unknown;
  createdAt: Date;
  updatedAt: Date;
  locked: boolean | null;
}

/** A board's four headline numbers, metric like everything stored: millimetres and litres, unrounded. */
export interface BoardExportSummary {
  lengthMm: number;
  widthMm: number;
  centerThicknessMm: number;
  litres: number;
}

export interface BoardExportRecord {
  id: string;
  clerkUserId: string;
  name: string;
  /** True only when stored true — the rack's own reading. */
  locked: boolean;
  /** UTC, `toISOString()`. */
  createdAt: string;
  updatedAt: string;
  opens: boolean;
  /** Null exactly when `opens` is false. */
  summary: BoardExportSummary | null;
  /** The stored design itself, untouched — named `design`, as an Export my designs file names it. */
  design: unknown;
}

export interface BoardExportFile {
  about: string;
  /** The Export my designs file version, so Import my designs accepts this file. */
  fileVersion: 1;
  exportedAt: string;
  boardCount: number;
  openCount: number;
  boards: BoardExportRecord[];
}

/** The folder the export lands in by default; git ignores it (`/board-exports/` in .gitignore). */
export const BOARD_EXPORT_DIR = "board-exports";

const ABOUT =
  "Every board saved on the site, one entry each, in the order first saved. Each entry has the owner's account id " +
  "(clerkUserId), the board's name, whether it is locked, when it was first saved and last changed (UTC), and " +
  "whether it opens in the app today (opens). Lengths and thicknesses are in millimetres and volume is in litres, " +
  "worked out the way the Board Rack works them out. design is the whole design exactly as stored. A board that " +
  "does not open is kept, with opens false and no summary. Import my designs (Your data) accepts this file.";

/** One saved board as one export record; a board that does not open is kept with `opens: false`. */
export function boardExportRecord(row: BoardExportRow): BoardExportRecord {
  let opens = false;
  let summary: BoardExportSummary | null = null;
  try {
    const figures = rackBoardFigures(parseSnapshot(row.snapshot)).summary;
    summary = {
      lengthMm: figures.length,
      widthMm: figures.widePointWidth,
      centerThicknessMm: figures.centerThickness,
      litres: figures.volumeLitres,
    };
    opens = true;
  } catch {
    // Not a board the app can open today — exported as stored, never dropped (D-03).
  }
  return {
    id: row.id,
    clerkUserId: row.clerkUserId,
    name: row.name,
    locked: row.locked === true,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    opens,
    summary,
    design: row.snapshot,
  };
}

/** Every row as a record, in the rows' order, with the counts and the plain-English note. */
export function boardExportFile(rows: readonly BoardExportRow[], exportedAt: Date): BoardExportFile {
  const boards = rows.map(boardExportRecord);
  return {
    about: ABOUT,
    fileVersion: 1,
    exportedAt: exportedAt.toISOString(),
    boardCount: boards.length,
    openCount: boards.filter((board) => board.opens).length,
    boards,
  };
}

/** `saved-boards-YYYY-MM-DD-HHMM.json` in the Mac's local time, zero-padded — a minute in the name so two exports never overwrite. */
export function defaultExportFileName(at: Date): string {
  const two = (n: number) => String(n).padStart(2, "0");
  const date = `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
  return `saved-boards-${date}-${two(at.getHours())}${two(at.getMinutes())}.json`;
}
