/**
 * Which US Blanks catalogue blank a maker's file belongs to, read from the file's NAME (Phase 22,
 * research §Q2). US Blanks names its files after the blank — length, then the model letters, then
 * what the file is: `Natural`, a year, `_Natural_Stringerless` or a plug rocker such as `_Wake Surf`.
 * The key is the catalogue's own spelling of the blank's name: `6'2"A`, `5'10"RP`, `8'9"YX`.
 *
 * The plug-rocker names are an ALLOW-LIST, never a pass-through of a file's name (research Pitfall 7):
 * an unknown ending throws so the generator stops and the list is reviewed.
 *
 * Pure: no file system, no React, browser or database import.
 */

/** The US Blanks plug rockers the generator ships, by the file-name ending that names each. */
const US_BLANKS_PLUG_ROCKERS: Readonly<Record<string, string>> = {
  "_Wake Surf": "Wake Surf",
};

/** A file name without its folder or its `.s3dx` / `.s3d` extension. */
function stem(fileName: string): string {
  const slash = Math.max(fileName.lastIndexOf("/"), fileName.lastIndexOf("\\"));
  return fileName.slice(slash + 1).replace(/\.s3dx?$/i, "");
}

/**
 * The catalogue key of a US Blanks file name and what follows the model letters (trimmed), or null
 * when the name is not a US Blanks blank's: `6'2 A Natural.s3dx` → `{ key: 6'2"A, rest: Natural }`.
 */
export function usBlanksKey(fileName: string): { key: string; rest: string } | null {
  const match = stem(fileName).match(/^(\d+)'(\d+)\s*([A-Z]+)(.*)$/);
  if (!match) return null;
  const [, feet, inches, code, rest] = match;
  return { key: `${feet}'${inches}"${code}`, rest: rest.trim() };
}

/**
 * The plug rocker a US Blanks file holds, from what follows its model letters: null for the blank's
 * Natural rocker (nothing, `Natural`, a year, `Natural` with a year, `_Natural_Stringerless`), else the
 * allow-listed plug name. Throws on any other ending.
 */
export function usBlanksRockerName(rest: string): string | null {
  const trimmed = rest.trim();
  if (trimmed in US_BLANKS_PLUG_ROCKERS) return US_BLANKS_PLUG_ROCKERS[trimmed];
  const words = trimmed === "_Natural_Stringerless" ? [] : trimmed.split(/\s+/).filter(Boolean);
  if (words.every((word) => word === "Natural" || /^(19|20)\d\d$/.test(word))) return null;
  throw new Error(`US Blanks file ending "${trimmed}" is not a known rocker — add it to the allow-list`);
}
