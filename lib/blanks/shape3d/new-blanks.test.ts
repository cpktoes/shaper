import { describe, expect, it } from "vitest";
import { isMakerPageAddress } from "../catalog-link";
import { readSeedCatalog } from "../seed-files";
import { NEW_BLANK_LINKS, isNewBlank, newBlankRecordFields } from "./new-blanks";

describe("the eleven new blanks (Phase 22 D-13; quick 261221-uix D-04)", () => {
  it("lists exactly the eleven, none of them in the printed catalogues", () => {
    expect(Object.keys(NEW_BLANK_LINKS).sort()).toEqual(
      [
        `US Blanks|7'3"AX`,
        `US Blanks|8'1"EAX`,
        `US Blanks|8'6"EAX`,
        `Arctic Foam|7'8" SB`,
        `Marko Foam|9'0" Gun`,
        `Marko Foam|12'0" Gun`,
        "Marko Foam|Wakesurf Thick",
        // quick 261221-uix (D-04): four Millennium models the 2024 catalogue does not list
        `Millennium Foam|6'0"CB`,
        `Millennium Foam|6'9"F`,
        `Millennium Foam|8'5"HS`,
        `Millennium Foam|8'5"HT`,
      ].sort(),
    );
    const catalogue = new Set(readSeedCatalog().map((blank) => `${blank.vendor}|${blank.name}`));
    for (const key of Object.keys(NEW_BLANK_LINKS)) expect(catalogue.has(key), key).toBe(false);
  });

  it("gives every link that is set the maker's own address", () => {
    for (const [key, url] of Object.entries(NEW_BLANK_LINKS)) {
      const vendor = key.split("|")[0];
      if (url !== null) expect(isMakerPageAddress(vendor, url), key).toBe(true);
    }
  });

  it("fills a new blank's catalogue fields with no page", () => {
    expect(newBlankRecordFields("Arctic Foam", `7'8" SB`)).toEqual({
      catalogSlug: "",
      pdfPage: 0,
      catalogUrl: NEW_BLANK_LINKS[`Arctic Foam|7'8" SB`],
      deckLengthMm: null,
    });
    expect(isNewBlank("Marko Foam", `9'0" Gun`)).toBe(true);
    expect(isNewBlank("Marko Foam", `8'0" Gun`)).toBe(false);
    expect(() => newBlankRecordFields("Marko Foam", `8'0" Gun`)).toThrow(/not one of the new blanks/);
  });
});
