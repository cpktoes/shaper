/**
 * Which Marko Foam catalogue blank a maker's file belongs to (Phase 22, research §Q2). Marko's file
 * names follow no rule a pattern could trust (`MARKO 10 6 Gun blank`, `MARKO 96 Gun`, `MARKO 12 0 mk
 * sup`, `… copy`, trailing spaces), so this is a hand table: every readable Marko file NAME, without
 * its extension, beside the catalogue blank it is, or the new blank it becomes (D-13), spelled in the
 * catalogue's own Marko grammar (`8'0" Gun`, `Wakesurf Regular`). Each Marko file holds one rocker.
 *
 * The three 10'2" M files are protected Shape3D files with no readable curves (D-04): they have no row,
 * `markoBlankFor` answers null for them, and the generator lists them as skipped. The five SUP files
 * are the five `MK-SUP-STD` blanks.
 *
 * Only the NAME is read here — never a file's contents. Pure: no file system, no React, browser or
 * database import.
 */

/** One readable Marko file and the blank it is: a catalogue name, or a new blank's name. */
export interface MarkoFileRow {
  /** The file's name without its extension, trailing spaces kept as the folder has them. */
  file: string;
  blank: string | { newName: string };
}

export const MARKO_FILES: ReadonlyArray<MarkoFileRow> = [
  { file: "MARKO 10 6 Gun blank", blank: `10'6" Gun` },
  { file: "MARKO 10'0 MK", blank: `10'0" MK` },
  { file: "MARKO 10'0 SUP copy", blank: `10'0" MK-SUP-STD` },
  { file: "MARKO 10'10 MK ", blank: `10'10" MK` },
  { file: "MARKO 11'0 SUP ", blank: `11'0" MK-SUP-STD` },
  { file: "MARKO 12 0 mk sup", blank: `12'0" MK-SUP-STD` },
  { file: "MARKO 12'0 GUN ", blank: { newName: `12'0" Gun` } },
  { file: "MARKO 5'2.5 FOIL", blank: `5'3" Foil` },
  { file: "MARKO 5'2.5 Wake Thick", blank: { newName: "Wakesurf Thick" } },
  { file: "MARKO 5'2.5 Wake", blank: "Wakesurf Regular" },
  { file: "MARKO 6'0 M REG", blank: `6'0" M-Regular` },
  { file: "MARKO 6'0 M THICK", blank: `6'0" M-Thick` },
  { file: "MARKO 6'4 THICK ", blank: `6'4" TP Thick` },
  { file: "MARKO 6'4 TP ", blank: `6'4" TP` },
  { file: "MARKO 6'6 M", blank: `6'6" M` },
  { file: "MARKO 6'9 REG", blank: `6'9" Regular` },
  { file: "MARKO 6'9 THICK", blank: `6'9" Thick` },
  { file: "MARKO 7'2 M REG", blank: `7'2" M Regular` },
  { file: "MARKO 7'2 M THICK copy", blank: `7'2" M Thick` },
  { file: "MARKO 7'6 THICK ", blank: `7'6" Thick` },
  { file: "MARKO 8'0 GUN", blank: `8'0" Gun` },
  { file: "MARKO 8'0 SUP", blank: `8'0" MK-SUP-STD` },
  { file: "MARKO 8'5 THICK", blank: `8'5" Thick` },
  { file: "MARKO 9'0 GUN", blank: { newName: `9'0" Gun` } },
  { file: "MARKO 9'0 SUP ", blank: `9'0" MK-SUP-STD` },
  { file: "MARKO 9'1 MACHINE ALL", blank: `9'1" Machine All` },
  { file: "MARKO 9'6  MK", blank: `9'6" MK` },
  { file: "MARKO 96 Gun", blank: `9'6" Gun` },
];

/** A file name without its folder or its `.s3dx` / `.s3d` extension, trimmed. */
function baseName(fileName: string): string {
  const slash = Math.max(fileName.lastIndexOf("/"), fileName.lastIndexOf("\\"));
  return fileName
    .slice(slash + 1)
    .replace(/\.s3dx?$/i, "")
    .trim();
}

/**
 * The blank a Marko file is — a catalogue name or `{ newName }` — or null for a file the table does
 * not list (the three protected 10'2" M files, or anything new, which the generator refuses).
 */
export function markoBlankFor(fileBaseName: string): string | { newName: string } | null {
  const base = baseName(fileBaseName);
  const row = MARKO_FILES.find((entry) => entry.file.trim() === base);
  return row ? row.blank : null;
}

/**
 * The three protected Marko files (D-04) and the blank each would be, for the generator's skip list:
 * the catalogue's `10'2" M` and `10'2" M Thick`, and a wide Thick the catalogue does not list. A
 * protected file not named here stops the generator.
 */
export const MARKO_PROTECTED_FILES: ReadonlyArray<{ file: string; blank: string }> = [
  { file: "MARKO 10'2 M ", blank: `10'2" M` },
  { file: "MARKO 10'2 M Thick", blank: `10'2" M Thick` },
  { file: "MARKO 10'2 M Thick_wide ", blank: `10'2" M Thick (wide, not in the catalogue)` },
];

/** The blank a protected Marko file would be, or null when the file is not one of the three. */
export function markoProtectedBlankFor(fileBaseName: string): string | null {
  const base = baseName(fileBaseName);
  return MARKO_PROTECTED_FILES.find((entry) => entry.file.trim() === base)?.blank ?? null;
}
