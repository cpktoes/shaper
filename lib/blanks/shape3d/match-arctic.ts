/**
 * Which Arctic Foam catalogue blank a maker's file belongs to, read from the file's NAME (Phase 22,
 * research §Q2). Arctic names its files with the blank's length — `6'4`, or a bare digit run (`64`
 * for 6'4", `510` for 5'10", `102` for 10'2") — then the series letters (`SBF`, `MF`, `Egg`, `Gun` …),
 * then what the file is: `NAT Plug` for the Natural rocker, or the plug rocker's own name (`MO6`,
 * `R-FISH`, `Plug_Retro 2021` …). The key is the catalogue's own spelling: `6'4" SBF`, `8'8" G`.
 *
 * Only the NAME is read here — never a file's contents. The remainder after the series letters goes to
 * `plugNameFor` (plug-names.ts), the reviewed allow-list, never straight to a screen.
 *
 * Pure: no file system, no React, browser or database import.
 */

/** The series letters in Arctic's file names, as the catalogue spells each series. */
export const ARCTIC_SERIES: Readonly<Record<string, string>> = {
  SB: "SB",
  SBF: "SBF",
  SBM: "SBM",
  SBP: "SBP",
  F: "F",
  MF: "MF",
  mf: "MF",
  LB: "LB",
  Egg: "E",
  EGG: "E",
  Gun: "G",
  GUN: "G",
};

/**
 * A file name without its folder, its `.s3dx` / `.s3d` extension, or a second `s3dx` glued to the end
 * of the name (`…Retro 2021s3dx.s3dx`), trimmed.
 */
function stem(fileName: string): string {
  const slash = Math.max(fileName.lastIndexOf("/"), fileName.lastIndexOf("\\"));
  return fileName
    .slice(slash + 1)
    .replace(/\.s3dx?$/i, "")
    .replace(/s3dx?$/i, "")
    .trim();
}

/**
 * Feet and inches from a bare digit run: two digits are feet then inches (`64` → 6'4"); three digits
 * starting `10` are ten feet and the last digit (`102` → 10'2"); any other three are the first digit's
 * feet and the last two's inches (`510` → 5'10").
 */
function feetInchesOf(digits: string): { feet: string; inches: string } | null {
  if (digits.length === 2) return { feet: digits[0], inches: digits[1] };
  if (digits.length === 3 && digits.startsWith("10")) return { feet: "10", inches: digits[2] };
  if (digits.length === 3) return { feet: digits[0], inches: digits.slice(1) };
  return null;
}

/**
 * The catalogue key of an Arctic Foam file name and what follows the series letters (leading `_`, `-`
 * and spaces trimmed), or null when the name is not an Arctic blank's: `64_SBF_MO6.s3dx` →
 * `{ key: 6'4" SBF, rest: MO6 }`; `88_Gun NAT.s3d` → `{ key: 8'8" G, rest: NAT }`.
 */
export function arcticKey(fileName: string): { key: string; rest: string } | null {
  const base = stem(fileName);
  let feet: string;
  let inches: string;
  let letters: string;
  let rest: string;
  const quoted = base.match(/^(\d+)'(\d+)[_ ]*([A-Za-z]+)(.*)$/);
  if (quoted) {
    [, feet, inches, letters, rest] = quoted;
  } else {
    const bare = base.match(/^(\d{2,3})[_ ]*([A-Za-z]+)(.*)$/);
    if (!bare) return null;
    const length = feetInchesOf(bare[1]);
    if (!length) return null;
    ({ feet, inches } = length);
    [, , letters, rest] = bare;
  }
  const series = ARCTIC_SERIES[letters];
  if (!series) return null;
  return { key: `${feet}'${inches}" ${series}`, rest: rest.replace(/^[_\-\s]+/, "").trim() };
}
