/**
 * The string gate on the generated file (Phase 22, D-02, D-17, threat T-22-01): every string the
 * generator writes must be one the catalogue itself could print — the file's note, a maker's name, a
 * blank's name, a station label or a plug rocker's name — and only under the key that holds it. Any
 * other string (a file name, a person's name, a licence, a comment) stops the generator before it
 * writes, and the committed file's test walks it again.
 *
 * Pure: no file system, no React, browser or database import.
 */
import { BLANK_ROCKER_NAME_RULE, BLANK_TEXT_MAX } from "../catalog";
import { isKnownBlankVendor } from "../vendors";
import { GENERATED_NOTE, type GeneratedBlanksFile } from "./generated-file";

/**
 * A plug rocker's name: a letter or digit, then up to 19 letters, digits, spaces or hyphens — the same
 * rule a board's copy is held to (`BLANK_ROCKER_NAME_RULE` in `lib/blanks/catalog.ts`).
 */
export const PLUG_NAME_RULE = BLANK_ROCKER_NAME_RULE;

/** The characters a catalogue blank's name is made of: `6'2"A`, `10'2" M Thick`, `5'2.5" Wake`. */
const BLANK_NAME_RULE = /^[A-Za-z0-9'". -]+$/;

/** A station label of the six-inch list: `T0`, `T12`, `C`, `N6`. */
const STATION_LABEL_RULE = /^(T\d+|C|N\d+)$/;

type Path = (string | number)[];

function where(path: Path): string {
  return path.map((part) => (typeof part === "number" ? `[${part}]` : `.${part}`)).join("") || "(root)";
}

/** True when `value` may stand at `path` (the last named key decides which rule applies). */
function allowed(path: Path, value: string): boolean {
  const key = [...path].reverse().find((part): part is string => typeof part === "string");
  const parent = path.length >= 2 ? path[path.length - 3] : undefined;
  if (path.length === 1 && key === "note") return value === GENERATED_NOTE;
  if (key === "vendor") return isKnownBlankVendor(value);
  if (key === "label") return STATION_LABEL_RULE.test(value);
  if (key === "name" && parent === "rockers") return PLUG_NAME_RULE.test(value);
  if (key === "rockerName" && path.length === 3) return PLUG_NAME_RULE.test(value);
  if (key === "name") return value.length >= 1 && value.length <= BLANK_TEXT_MAX && BLANK_NAME_RULE.test(value);
  return false;
}

function walk(value: unknown, path: Path): void {
  if (typeof value === "string") {
    if (!allowed(path, value)) throw new Error(`generated file: no free text allowed at ${where(path)}`);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => walk(item, [...path, index]));
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) walk(item, [...path, key]);
  }
}

/**
 * Throws (naming the path) unless every string in `file` is the generated note, a known maker, a
 * catalogue-shaped blank name, a six-inch station label or a plug rocker name under PLUG_NAME_RULE.
 */
export function assertGeneratedStrings(file: GeneratedBlanksFile): void {
  walk(file, []);
}
