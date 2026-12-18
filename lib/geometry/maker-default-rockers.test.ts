import { describe, expect, it } from "vitest";
import { MAKER_DEFAULT_ROCKERS as GENERATOR_TABLE } from "@/lib/blanks/shape3d/maker-defaults";
import { MAKER_DEFAULT_ROCKERS, isMakerStandardRocker, makerStandardRocker } from "./maker-default-rockers";

describe("makerStandardRocker — the rocker a maker ships a blank on as standard (quick 261218-gxm)", () => {
  it("names HG9 on Arctic's 5'8\" SB and MO6 on its 6'0\" SB", () => {
    expect(makerStandardRocker("Arctic Foam", `5'8" SB`)).toBe("HG9");
    expect(makerStandardRocker("Arctic Foam", `6'0" SB`)).toBe("MO6");
  });

  it("names nothing on a blank the maker has not named a standard for", () => {
    expect(makerStandardRocker("Arctic Foam", `8'0" SB`)).toBeNull();
    // 7'8" SB leads on HG9 by the closest-to-print rule (D-18), not by the maker's word.
    expect(makerStandardRocker("Arctic Foam", `7'8" SB`)).toBeNull();
    expect(makerStandardRocker("US Blanks", `5'8" SB`)).toBeNull();
    expect(makerStandardRocker("US Blanks", `9'4"B`)).toBeNull();
  });

  it("reads an injected table in place of the maker's", () => {
    expect(makerStandardRocker("Arctic Foam", `5'8" SB`, {})).toBeNull();
    expect(makerStandardRocker("Test Foam", "X", { "Test Foam": { X: "R1" } })).toBe("R1");
  });

  it("is the one table the catalogue generator reads", () => {
    expect(GENERATOR_TABLE).toBe(MAKER_DEFAULT_ROCKERS);
  });
});

describe("isMakerStandardRocker", () => {
  it("is true only on the rocker the maker named for that blank", () => {
    expect(isMakerStandardRocker({ vendor: "Arctic Foam", name: `5'8" SB`, rockerName: "HG9" })).toBe(true);
    expect(isMakerStandardRocker({ vendor: "Arctic Foam", name: `5'8" SB`, rockerName: "MO6" })).toBe(false);
  });

  it("is false on a Natural copy, which carries no rocker name", () => {
    expect(isMakerStandardRocker({ vendor: "Arctic Foam", name: `5'8" SB` })).toBe(false);
  });

  it("is false on a blank the maker has not named a standard for", () => {
    expect(isMakerStandardRocker({ vendor: "Arctic Foam", name: `7'8" SB`, rockerName: "HG9" })).toBe(false);
  });
});
