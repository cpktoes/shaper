/**
 * The plug rockers' names, as a shaper reads them in the rocker chooser, on the BLANK button, the
 * DATASHEET and the order form (Phase 22, D-09, D-12, D-17). Every name comes from a maker's file
 * NAME — what follows the blank's length and series letters — through this reviewed ALLOW-LIST, never
 * as a pass-through of a file's name and never from anything inside a file (research Pitfall 7). An
 * ending this table does not know stops the generator, so a new maker's run (Millennium) fails loudly
 * rather than inventing a name.
 *
 * Every name is plain ASCII letters, digits, spaces and hyphens, at most 20 characters
 * (`PLUG_NAME_RULE`, the order form's width budget in 22-UI-SPEC §E).
 *
 * Pure: no file system, no React, browser or database import.
 */
import { PLUG_NAME_RULE } from "./gate";

/**
 * A file name's remainder as this table keys it: upper case, `_` read as a space, a trailing copy
 * number (`_1`, `-1`) dropped, spaces collapsed, and the words `PLUG` and `ROCKER` dropped — so
 * `Plug_Retro 2021`, `NAT Plug`, `M06 plug-1` and `Plug R-64 Rocker` read `RETRO 2021`, `NAT`, `M06`
 * and `R-64`.
 */
export function normaliseRemainder(rest: string): string {
  return rest
    .toUpperCase()
    .replace(/_/g, " ")
    .trim()
    .replace(/[\s-]1$/, "")
    .split(/\s+/)
    .filter((word) => word !== "" && word !== "PLUG" && word !== "ROCKER")
    .join(" ");
}

/**
 * The normalised remainders that mean the blank's Natural rocker. The empty remainder is a file named
 * with nothing after its series (`80_SB`) or only the word Plug (`93_LB_Plug`): the generator ships it
 * as the Natural where the blank has no Natural-named file, and holds it for a name where it does and
 * its curves differ.
 */
export const NATURAL_REMAINDERS: ReadonlySet<string> = new Set(["", "NAT", "NATURAL", "NATURAL STRINGERLESS"]);

/**
 * Every plug rocker's name, keyed by the normalised remainder of the file names that hold it. Arctic
 * spells some names two ways (`MO6` / `M06`, `MO7` / `M07`, `HG9` / `H09`); both keys meet at one name.
 *
 * Three of Arctic's plug rockers carry a shaper's surname — `DOYLE`, `YATER` and `MARTY05`. Each is
 * listed under the maker's own product name exactly as the file name spells it: it is the product's
 * name as the maker sells it, like the blank's own name, not a credit read from inside a file (D-17,
 * the founder's exception of 2026-12-14).
 */
export const PLUG_NAMES: Readonly<Record<string, string>> = {
  MO6: "MO6",
  M06: "MO6",
  MO7: "MO7",
  M07: "MO7",
  HG9: "HG9",
  H09: "HG9",
  "R-FISH": "R-Fish",
  TIF: "TIF",
  TP: "TP",
  "LOST DRIVER": "Lost Driver",
  SPEEDSTEER: "Speedsteer",
  BANZAII: "Banzaii",
  R3: "R3",
  "ROR-3": "ROR-3",
  "ROR-4": "ROR-4",
  "ROR-10": "ROR-10",
  "R-64": "R-64 Rocker",
  R68: "R68 Rocker",
  RETRO: "Retro",
  "RETRO 2021": "Retro 2021",
  NOSERIDER: "Noserider",
  "NOSERIDER 2021": "Noserider 2021",
  PLANNER: "Planner Rocker",
  REVERSE: "Reverse Rocker",
  "VIRAL 8-2": "Viral 8-2",
  "MINIMAL 84": "MINIMAL 84",
  FBC: "FBC",
  T1: "T1",
  COLE66: "COLE66",
  "WAKE SURF": "Wake Surf",
  DOYLE: "Doyle Rocker",
  YATER: "Yater",
  MARTY05: "Marty05",
};

/**
 * The plug rocker a file holds, from what follows its series letters: null for the blank's Natural
 * rocker, else the allow-listed name. Throws on a remainder the table does not know.
 */
export function plugNameFor(rest: string): string | null {
  const key = normaliseRemainder(rest);
  if (NATURAL_REMAINDERS.has(key)) return null;
  const name = PLUG_NAMES[key];
  if (name === undefined) throw new Error(`unknown plug name remainder "${rest}" — add it to PLUG_NAMES`);
  if (!PLUG_NAME_RULE.test(name)) throw new Error(`plug name "${name}" breaks the plug-name rule`);
  return name;
}
