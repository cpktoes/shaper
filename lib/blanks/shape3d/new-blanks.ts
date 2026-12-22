/**
 * The eleven blanks that exist only as a maker's file (Phase 22, D-13): three US Blanks, one Arctic
 * Foam, three Marko Foam and four Millennium Foam models the printed catalogues do not list (the
 * Millennium four by the founder's ruling of 2026-12-21, quick 261221-uix D-04). Each ships as a full catalogue
 * record — its figures from the file — with no catalogue page (`catalogSlug` "", `pdfPage` 0) and a
 * store link only where the founder supplies the maker's own page for the model (null until then, at
 * his look in 22-05). A link given here must start with that maker's known address
 * (`isMakerPageAddress`), the same rule every catalogue link meets.
 *
 * The generator refuses a file-only blank this table does not name: an unknown new blank is decided,
 * never shipped silently.
 *
 * Pure: no file system, no React, browser or database import.
 */
import { isMakerPageAddress } from "../catalog-link";

/** The key a new blank is listed under. */
export function newBlankKey(vendor: string, name: string): string {
  return `${vendor}|${name}`;
}

/** The eleven new blanks and each one's store page, keyed `{vendor}|{name}` (null = none yet). */
export const NEW_BLANK_LINKS: Readonly<Record<string, string | null>> = {
  [newBlankKey("US Blanks", `7'3"AX`)]: null,
  [newBlankKey("US Blanks", `8'1"EAX`)]: null,
  [newBlankKey("US Blanks", `8'6"EAX`)]: null,
  [newBlankKey("Arctic Foam", `7'8" SB`)]: null,
  [newBlankKey("Marko Foam", `9'0" Gun`)]: null,
  [newBlankKey("Marko Foam", `12'0" Gun`)]: null,
  [newBlankKey("Marko Foam", "Wakesurf Thick")]: null,
  // quick 261221-uix (D-04): no catalogue page and no store link yet, like US Blanks 7'3"AX
  [newBlankKey("Millennium Foam", `6'0"CB`)]: null,
  [newBlankKey("Millennium Foam", `6'9"F`)]: null,
  [newBlankKey("Millennium Foam", `8'5"HS`)]: null,
  [newBlankKey("Millennium Foam", `8'5"HT`)]: null,
};

/** True when `vendor`'s `name` is one of the eleven new blanks. */
export function isNewBlank(vendor: string, name: string): boolean {
  return newBlankKey(vendor, name) in NEW_BLANK_LINKS;
}

/** The catalogue fields a new blank has no page for: no slug, no page, its store link, no deck length. */
export function newBlankRecordFields(
  vendor: string,
  name: string,
): { catalogSlug: string; pdfPage: number; catalogUrl: string | null; deckLengthMm: null } {
  const key = newBlankKey(vendor, name);
  if (!(key in NEW_BLANK_LINKS)) throw new Error(`${vendor} ${name} is not one of the new blanks`);
  const catalogUrl = NEW_BLANK_LINKS[key];
  if (catalogUrl !== null && !isMakerPageAddress(vendor, catalogUrl)) {
    throw new Error(`${vendor} ${name}: the store link is not ${vendor}'s own address`);
  }
  return { catalogSlug: "", pdfPage: 0, catalogUrl, deckLengthMm: null };
}
