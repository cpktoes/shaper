import { describe, expect, it } from "vitest";
import { usBlanksKey, usBlanksRockerName } from "./match-us-blanks";

describe("usBlanksKey", () => {
  it("keys a file name the way the catalogue spells the blank", () => {
    expect(usBlanksKey("6'2 A Natural.s3dx")).toEqual({ key: `6'2"A`, rest: "Natural" });
    expect(usBlanksKey("5'10RP Natural.s3dx")).toEqual({ key: `5'10"RP`, rest: "Natural" });
    expect(usBlanksKey("8'9Y Natural.s3dx")).toEqual({ key: `8'9"Y`, rest: "Natural" });
    expect(usBlanksKey("7'5  A Natural.s3dx")).toEqual({ key: `7'5"A`, rest: "Natural" });
    expect(usBlanksKey("5'0 W_Wake Surf.s3dx")).toEqual({ key: `5'0"W`, rest: "_Wake Surf" });
    expect(usBlanksKey("11'2 C Natural 2022.s3dx")).toEqual({ key: `11'2"C`, rest: "Natural 2022" });
    expect(usBlanksKey("USblanks/6'10 RH 2022 Natural.s3d")).toEqual({ key: `6'10"RH`, rest: "2022 Natural" });
  });

  it("answers null for a name that is not a US Blanks blank's", () => {
    expect(usBlanksKey("64_SBF NAT.s3dx")).toBeNull();
    expect(usBlanksKey("catalogue.s3dx")).toBeNull();
  });
});

describe("usBlanksRockerName", () => {
  it("reads every Natural spelling as the default rocker", () => {
    for (const rest of ["", "Natural", "2021", "Natural 2022", "2020 Natural", "_Natural_Stringerless"]) {
      expect(usBlanksRockerName(rest), rest).toBeNull();
    }
  });

  it("reads an allow-listed plug rocker by its name", () => {
    expect(usBlanksRockerName("_Wake Surf")).toBe("Wake Surf");
  });

  it("throws on an ending it does not know, so the list is reviewed", () => {
    expect(() => usBlanksRockerName("Something Else")).toThrow(/allow-list/);
  });
});
