import { describe, expect, it } from "vitest";
import { readSeedCatalog } from "../seed-files";
import { ARCTIC_SERIES, arcticKey } from "./match-arctic";
import { plugNameFor } from "./plug-names";

/**
 * Every Arctic Foam design file NAME in the founder's folder (2026-12-14) — names only, as data; no
 * file is opened here and none is needed.
 */
const ARCTIC_FILE_NAMES = [
  " 5'8_SB TP.s3dx", " 6'4_SBM R3.s3dx", " 60_SB COLE66.s3dx", " 60_SB HG9.s3dx", " 64_SBF Lost Driver.s3dx",
  " 64_SBF MO7.s3dx", " 7'0_SB FBC.s3dx", " 7'4_SB T1.s3dx", "102_LB_NAT Plug.s3dx", "103_LB_NAT PLUG.s3dx",
  "103_LB_PLUG PLANNER.s3dx", "103_LB_PLUG_Noserider 2021.s3dx", "106_Gun NAT.s3dx", "106_Gun OLDNAT.s3dx",
  "109_LB Noserider.s3dx", "109_LB_NAT Plug.s3dx", "510_MF_ TIF Plug.s3d", "510_MF_NAT Plug.s3d", "58_SB_HG9.s3dx",
  "58_SB_LOST Driver .s3dx", "58_SB_MO6.s3dx", "58_SB_Nat.s3dx", "6'0_ SB H09.s3dx", "6'4_SBM_Plug Banzaii.s3d",
  "6'4_SBM_Plug R-64 Rocker.s3dx", "6'8 SBM Plug ROR-10.s3dx", "6'8_SBM_Plug R68 Rocker.s3dx", "60_SB_MO6.s3dx",
  "61_SBF_MO6.s3dx", "61_SBF_Nat.s3dx", "61_SBP_MO6.s3dx", "62_F_Plug NAT.s3d", "62_F_Plug Speedsteer.s3dx",
  "62_F_Plug_TIF.s3dx", "62_MF R-FISH.s3dx", "62_MF_M06_Plug.s3d", "62_MF_NAT_Plug.s3d", "64 MF R-FISH.s3dx",
  "64 MF_TIF.s3dx", "64_MF_NAT Plug.s3d", "64_SBF_MO6.s3dx", "64_SBF_Nat.s3dx", "64_SBM_MO6.s3dx", "64_SBM_MO7.s3dx",
  "64_SBM_MO7_1.s3dx", "64_mf_M06 plug-1.s3dx", "68_F_NAT Plug.s3d", "68_MF R-FISH.s3dx", "68_MF_NAT Plug.s3d",
  "68_MF_Plug M06.s3dx", "68_SBF_M07.s3dx", "68_SBF_MO6.s3dx", "68_SBF_Nat.s3dx", "68_SBM Plug HG9.s3dx",
  "68_SBM_MO6.s3dx", "68_SBM_MO7.s3dx", "70_SB_HG9.s3dx", "72MF R-FISH.s3dx", "72MF-Marty05.s3dx", "72_F_NAT Plug.s3d",
  "72_MF_NAT Plug.s3d", "72_mf_M06_ plug.s3dx", "73_SBF_NAT Plug.s3dx", "73_SBF_Plug_Retro 2021.s3dx", "74_SB_HG9.s3dx",
  "78_ Egg_NAT_Plug.s3d", "78_ Egg_Plug ROR-3.s3dx", "78_ Egg_Plug ROR-4.s3dx", "78_ Egg_Plug_Retro 2021.s3dx",
  "78_SB Plug HG9.s3dx", "79_SBF NAT Plug.s3dx", "79_SBF Plug_Retro 2021.s3dx", "80_SB Plug NAT.s3dx", "80_SB.s3dx",
  "82_EGG Plug ROR-3.s3dx", "82_Egg_NAT Plug.s3d", "82_Egg_Plug Viral 8-2.s3dx", "82_Egg_Plug_Retro 2021s3dx.s3dx",
  "88_Egg NAT plug.s3d", "88_Egg Plug ROR-3.s3dx", "88_Egg plug MINIMAL 84.s3dx", "88_Egg plug_Retro .s3dx",
  "88_Gun NAT.s3d", "93_LB Plug Doyle Rocker.s3dx", "93_LB_Plug NOSERIDER 2021.s3dx", "93_LB_Plug Yater.s3dx",
  "93_LB_Plug.s3d", "94_Gun NAT.s3dx", "94_Gun OLDNAT.s3dx", "99 LB Reverse Rocker.s3dx", "99_Gun NAT.s3dx",
  "99_Gun OLDNAT.s3dx", "99_LB_NAT Plug.s3d", "99_LB_Plug Planner Rocker.s3dx", "99_LB_Plug_Noserider 2021s3dx.s3dx",
];

const ARCTIC_CATALOGUE = new Set(
  readSeedCatalog()
    .filter((blank) => blank.vendor === "Arctic Foam")
    .map((blank) => blank.name),
);

describe("arcticKey (Phase 22, research §Q2)", () => {
  it("keys the research's examples the way the catalogue spells the blank", () => {
    expect(arcticKey("64_SBF_MO6.s3dx")).toEqual({ key: `6'4" SBF`, rest: "MO6" });
    expect(arcticKey("88_Gun NAT.s3d")).toEqual({ key: `8'8" G`, rest: "NAT" });
    expect(arcticKey("102_LB_NAT Plug.s3dx")).toEqual({ key: `10'2" LB`, rest: "NAT Plug" });
    expect(arcticKey("510_MF_ TIF Plug.s3d")).toEqual({ key: `5'10" MF`, rest: "TIF Plug" });
    expect(arcticKey(" 6'4_SBM R3.s3dx")).toEqual({ key: `6'4" SBM`, rest: "R3" });
    expect(arcticKey("78_ Egg_Plug ROR-3.s3dx")).toEqual({ key: `7'8" E`, rest: "Plug ROR-3" });
    expect(arcticKey("72MF-Marty05.s3dx")).toEqual({ key: `7'2" MF`, rest: "Marty05" });
    expect(arcticKey("64_mf_M06 plug-1.s3dx")).toEqual({ key: `6'4" MF`, rest: "M06 plug-1" });
    expect(arcticKey("82_Egg_Plug_Retro 2021s3dx.s3dx")).toEqual({ key: `8'2" E`, rest: "Plug_Retro 2021" });
    expect(arcticKey("80_SB.s3dx")).toEqual({ key: `8'0" SB`, rest: "" });
  });

  it("answers null for a name that is not an Arctic blank's", () => {
    expect(arcticKey("6'2 A Natural.s3dx")).toBeNull();
    expect(arcticKey("MARKO 96 Gun.s3dx")).toBeNull();
    expect(arcticKey("1234_SB.s3dx")).toBeNull();
    expect(arcticKey("64_XYZ_NAT.s3dx")).toBeNull();
  });

  it("maps every series to a catalogue series", () => {
    expect(new Set(Object.values(ARCTIC_SERIES))).toEqual(new Set(["SB", "SBF", "SBM", "SBP", "F", "MF", "LB", "E", "G"]));
  });

  it("keys every Arctic file name to one of 34 blanks, 33 of them in the catalogue and one new", () => {
    expect(ARCTIC_FILE_NAMES).toHaveLength(95);
    const keys = new Set<string>();
    for (const file of ARCTIC_FILE_NAMES) {
      const keyed = arcticKey(file);
      expect(keyed, file).not.toBeNull();
      keys.add(keyed!.key);
    }
    expect(keys.size).toBe(34);
    const inCatalogue = [...keys].filter((key) => ARCTIC_CATALOGUE.has(key));
    expect(inCatalogue).toHaveLength(33);
    expect([...keys].filter((key) => !ARCTIC_CATALOGUE.has(key))).toEqual([`7'8" SB`]);
    expect(ARCTIC_CATALOGUE.size).toBe(33);
  });

  it("reads every file's remainder through the plug-name allow-list without an unknown name", () => {
    for (const file of ARCTIC_FILE_NAMES) {
      if (file.includes("OLD")) continue;
      expect(() => plugNameFor(arcticKey(file)!.rest), file).not.toThrow();
    }
  });
});
