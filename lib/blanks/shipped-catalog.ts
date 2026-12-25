/**
 * The catalogue the app ships (Phase 22, D-03, D-05, D-07): the four makers' CSV catalogues with the
 * figures read from the makers' own Shape3D files laid over them — `db/seed/blanks/
 * shape3d-blanks.generated.json`, written by `scripts/generate-shape3d-blanks.ts`.
 *
 * A NEW reader beside `readSeedCatalog`, never a change to it (research anti-pattern 1): the
 * catalogue's 223-blank pins and about thirty golden tests read the printed CSVs and must keep reading
 * exactly them. Anything that hands a shaper the catalogue — the browser tests' stand-in today, the
 * seed and the presets in later plans — reads this one.
 *
 * For a blank in the generated file the maker's figures win (D-05): its length, litres, six-inch
 * stations, curves and plug rockers come from the file; its catalogue slug, page, link and deck length
 * stay the CSV's (D-03: the links never move). Every other blank is its CSV record exactly. A generated
 * blank the CSVs do not hold is one of the new blanks `NEW_BLANK_LINKS` lists (Phase 22 D-13), appended
 * after its maker's last CSV row with no catalogue page and the store link `NEW_BLANK_LINKS` gives it; any
 * other is refused. A blank with no Natural file carries its default plug's name as `rockerName` (D-18).
 *
 * NODE ONLY: this reads from disk with `node:fs`. Nothing that runs in a browser may import it.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { BlankRecord } from "@/lib/geometry/blank";
import { mm, type Litres } from "@/lib/geometry/units";
import { isWellFormedBlankRecord } from "./catalog";
import { readSeedCatalog, SEED_CSV_DIR } from "./seed-files";
import type { GeneratedBlank, GeneratedBlanksFile } from "./shape3d/generated-file";
import { isNewBlank, newBlankRecordFields } from "./shape3d/new-blanks";

/** The generated file's name, beside the CSVs. */
export const SHAPE3D_GENERATED_FILE = "shape3d-blanks.generated.json";

/** One merged record, its keys always in this order (a seed read-back compares JSON text). */
function mergedRecord(
  csv: Pick<BlankRecord, "vendor" | "name" | "catalogSlug" | "pdfPage" | "catalogUrl" | "deckLengthMm">,
  generated: GeneratedBlank,
): BlankRecord {
  const record: BlankRecord = {
    vendor: csv.vendor,
    name: csv.name,
    catalogSlug: csv.catalogSlug,
    pdfPage: csv.pdfPage,
    catalogUrl: csv.catalogUrl,
    lengthMm: mm(generated.lengthMm),
    deckLengthMm: csv.deckLengthMm,
    volumeLitres: generated.volumeLitres as Litres | null,
    stations: generated.stations,
    curves: generated.curves,
  };
  if (generated.rockerName !== undefined) record.rockerName = generated.rockerName;
  if (generated.rockers) record.rockers = generated.rockers;
  return record;
}

/**
 * Every blank the app ships, in the CSV catalogue's order, with the generated file laid over it. When
 * the generated file is absent the CSV catalogue comes back unchanged. Throws, naming the blank, when a
 * merged record is not well-formed — a bad generated file fails here, never in a card.
 */
export function readShippedCatalog(dir: string = SEED_CSV_DIR): BlankRecord[] {
  const catalogue = readSeedCatalog(dir);
  const file = join(dir, SHAPE3D_GENERATED_FILE);
  if (!existsSync(file)) return catalogue;
  const generated = (JSON.parse(readFileSync(file, "utf8")) as GeneratedBlanksFile).blanks;

  const byKey = new Map(generated.map((blank) => [`${blank.vendor}\u0000${blank.name}`, blank]));
  const used = new Set<string>();
  const out: BlankRecord[] = catalogue.map((record) => {
    const key = `${record.vendor}\u0000${record.name}`;
    const blank = byKey.get(key);
    if (!blank) return record;
    used.add(key);
    return mergedRecord(record, blank);
  });

  // New blanks (D-13): after their maker's last CSV row, in the generated file's order.
  for (const blank of generated) {
    const key = `${blank.vendor}\u0000${blank.name}`;
    if (used.has(key)) continue;
    if (!isNewBlank(blank.vendor, blank.name)) {
      throw new Error(`${SHAPE3D_GENERATED_FILE}: ${blank.vendor} ${blank.name} is in no catalogue and not a listed new blank`);
    }
    const record = mergedRecord({ vendor: blank.vendor, name: blank.name, ...newBlankRecordFields(blank.vendor, blank.name) }, blank);
    let at = out.length;
    for (let i = out.length - 1; i >= 0; i--) {
      if (out[i].vendor === blank.vendor) {
        at = i + 1;
        break;
      }
    }
    out.splice(at, 0, record);
  }

  for (const record of out) {
    const where = `${record.vendor} ${record.name}`;
    if (!isWellFormedBlankRecord(record)) {
      throw new Error(`${SHAPE3D_GENERATED_FILE}: ${where} is not a well-formed blank`);
    }
  }
  return out;
}
