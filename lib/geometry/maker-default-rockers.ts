/**
 * A maker's own standard rocker for a blank (quick 261218-fe8; quick 261218-gxm): the rocker the maker
 * ships that blank on as standard, by the maker's own word.
 *
 * The founder's ruling of 2026-12-18 — "these new defaults act as the new natural for these blanks":
 * where a maker has named its standard rocker, a newly picked blank opens on it, and Customize Rocker
 * bends it (D-10 re-read as "a bend starts from the blank's natural rocker, and on these blanks that is
 * the maker's standard"). Every blank the table does not list keeps the old rules exactly: the Natural
 * when there is one, else the first-listed rocker (D-22).
 *
 * It lives in lib/geometry so the app and the catalogue generator read one object
 * (`lib/blanks/shape3d/maker-defaults.ts` re-exports it): the rocker a blank opens on and the rocker
 * Customize Rocker bends can never disagree.
 *
 * Pure (CLAUDE.md Rule 1): no React, browser or database import.
 */
import type { BlankRecord } from "./blank";

/** Each maker's standard rocker, by blank name, for the blanks the maker has named one. */
export type MakerRockerTable = Readonly<Record<string, Readonly<Record<string, string>>>>;

// Arctic Foam's own default rockers, by the maker's word via the founder, 2026-12-18 (their Natural is too flat; their catalogue draws these).
export const MAKER_DEFAULT_ROCKERS: MakerRockerTable = {
  "Arctic Foam": {
    [`5'8" SB`]: "HG9",
    [`6'0" SB`]: "MO6",
    [`6'1" SBP`]: "MO6",
    [`6'4" SBM`]: "MO6",
    [`6'8" SBM`]: "MO6",
    [`7'0" SB`]: "HG9",
    [`7'4" SB`]: "HG9",
  },
};

/** The rocker `vendor` ships blank `name` on as standard, or null when the maker has not named one. */
export function makerStandardRocker(vendor: string, name: string, table: MakerRockerTable = MAKER_DEFAULT_ROCKERS): string | null {
  return table[vendor]?.[name] ?? null;
}

/**
 * Whether a board's copy sits on its maker's standard rocker: it carries a rocker name, and that name is
 * the one the maker named for this blank. A Natural copy (no rocker name) is never the maker's standard.
 */
export function isMakerStandardRocker(
  copy: Pick<BlankRecord, "vendor" | "name" | "rockerName">,
  table: MakerRockerTable = MAKER_DEFAULT_ROCKERS,
): boolean {
  return copy.rockerName !== undefined && copy.rockerName === makerStandardRocker(copy.vendor, copy.name, table);
}
