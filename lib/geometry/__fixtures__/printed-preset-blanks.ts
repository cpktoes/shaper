/**
 * The presets' blanks as the printed catalogue gives them, and the four presets as they opened before Phase 22
 * moved them onto the makers' Shape3D files (D-21, D-25, D-26, plan 22-06).
 *
 * Test-only. A test whose subject is a PRINTED blank — the round nose drawn inside a tip printed 0 wide, the top
 * view through the printed widths, the custom-rocker sketch's golden drawn on two blanks' printed rows — reads the
 * blank's CSV rows here (`printedBlank`). A record taken before the move — the Phase 19 free order form, the GUIDE
 * words page scraped from the Shortboard on 2026-11-10 — reads the preset as it opened then (`presetBeforePhase22`).
 * Either way the move to the makers' curves never changes what that test proves. A test of what a preset opens in
 * today reads `presetDesignFields` as before. Nothing here is typed.
 *
 * `pre-phase22-preset-blanks.json` is a byte copy of `lib/blanks/preset-blanks.generated.json` as it stood at
 * 8c3e7a23, before 22-06 regenerated it (`git show 8c3e7a23:lib/blanks/preset-blanks.generated.json`) — the
 * Shortboard in the US Blanks 6'3"RP and every preset centred, each blank its printed catalogue rows. Frozen: never
 * regenerate or hand-edit it, the way `phase14-preset-blanks.json` is frozen.
 *
 * NODE ONLY (`printedBlank` reads the CSVs from disk).
 */
import { readSeedCatalog } from "@/lib/blanks/seed-files";
import type { BoardPreset } from "../presets";
import type { BlankRecord, BoardBlank } from "../blank";
import { mm, type Mm } from "../units";
import frozen from "./pre-phase22-preset-blanks.json";

const BEFORE = frozen as unknown as {
  picks: Record<string, { vendor: string; name: string; placementMm: number }>;
  blanks: BlankRecord[];
};

let catalogue: BlankRecord[] | null = null;

/** A blank's printed record, by maker and name; throws, naming it, when the CSVs do not carry it. */
export function printedBlank(vendor: string, name: string): BlankRecord {
  catalogue ??= readSeedCatalog();
  const record = catalogue.find((blank) => blank.vendor === vendor && blank.name === name);
  if (!record) throw new Error(`${vendor} ${name} is not in the printed catalogue`);
  return record;
}

/** A board's blank with its copy swapped for the printed record of the same blank; the placement and cut kept. */
export function withPrintedCopy<T extends BoardBlank | null>(blank: T): T {
  return (blank ? { ...blank, copy: printedBlank(blank.copy.vendor, blank.copy.name) } : blank) as T;
}

/** The blank a preset opened in before Phase 22 — its record and placement — from the frozen module. */
export function presetBeforePhase22(presetId: BoardPreset["id"]): { copy: BlankRecord; placement: Mm } {
  const pick = BEFORE.picks[presetId];
  if (!pick) throw new Error(`${presetId} has no pick in pre-phase22-preset-blanks.json`);
  const copy = BEFORE.blanks.find((blank) => blank.vendor === pick.vendor && blank.name === pick.name);
  if (!copy) throw new Error(`${pick.vendor} ${pick.name} is not in pre-phase22-preset-blanks.json`);
  return { copy, placement: mm(pick.placementMm) };
}
