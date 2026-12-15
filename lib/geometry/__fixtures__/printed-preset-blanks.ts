/**
 * The four presets' blanks as the printed catalogue gives them — their CSV rows, read through the CSV reader
 * (`lib/blanks/seed-files.ts`), exactly what `lib/blanks/preset-blanks.generated.json` held until Phase 22 moved
 * the presets onto the makers' Shape3D files (D-21, plan 22-06).
 *
 * Test-only. A test whose subject is a PRINTED blank — the round nose drawn inside a tip printed 0 wide, the top
 * view through the printed widths, the custom-rocker sketch's golden drawn on these two blanks' printed rows, a
 * record taken before the move (the Phase 19 free order form, the GUIDE words page scraped on 2026-11-10) — reads
 * the blank here, so the move to the makers' curves never changes what that test proves. A test of what a preset
 * opens in today reads `presetDesignFields` as before. Nothing here is typed: every row is the CSV's own.
 *
 * NODE ONLY (it reads the CSVs from disk).
 */
import { readSeedCatalog } from "@/lib/blanks/seed-files";
import type { BlankRecord, BoardBlank } from "../blank";

let catalogue: BlankRecord[] | null = null;

/** A blank's printed record, by maker and name; throws, naming it, when the CSVs do not carry it. */
export function printedBlank(vendor: string, name: string): BlankRecord {
  catalogue ??= readSeedCatalog();
  const record = catalogue.find((blank) => blank.vendor === vendor && blank.name === name);
  if (!record) throw new Error(`${vendor} ${name} is not in the printed catalogue`);
  return record;
}

/** The printed record of the blank a board's copy names. */
export function printedCopyOf(copy: Pick<BlankRecord, "vendor" | "name">): BlankRecord {
  return printedBlank(copy.vendor, copy.name);
}

/** A board's blank with its copy swapped for the printed record of the same blank; the placement and cut kept. */
export function withPrintedCopy<T extends BoardBlank | null>(blank: T): T {
  return (blank ? { ...blank, copy: printedCopyOf(blank.copy) } : blank) as T;
}
