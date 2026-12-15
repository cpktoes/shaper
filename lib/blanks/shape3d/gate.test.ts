import { describe, expect, it } from "vitest";
import { PLUG_NAME_RULE, assertGeneratedStrings } from "./gate";
import { GENERATED_NOTE, type GeneratedBlanksFile } from "./generated-file";

function wellFormed(): GeneratedBlanksFile {
  const stations = [
    { label: "T0", fromTailMm: 0, rockerMm: 50, thicknessMm: 30, widthMm: 200, flag: null },
    { label: "C", fromTailMm: 900, rockerMm: 0, thicknessMm: 70, widthMm: 560, flag: null },
    { label: "N0", fromTailMm: 1800, rockerMm: 120, thicknessMm: 25, widthMm: 0, flag: null },
  ];
  const curves = {
    rocker: [[0, 50], [900, 0], [1800, 120]] as [number, number][],
    thickness: [[0, 30], [900, 70], [1800, 25]] as [number, number][],
    width: [[0, 200], [900, 560], [1800, 0]] as [number, number][],
  };
  return {
    note: GENERATED_NOTE,
    blanks: [
      {
        vendor: "US Blanks",
        name: `5'0"W`,
        lengthMm: 1800,
        volumeLitres: 30.5,
        stations,
        curves,
        rockers: [{ name: "Wake Surf", lengthMm: 1800, volumeLitres: 31, stations, curves }],
      },
      { vendor: "Marko Foam", name: `10'2" M Thick`, lengthMm: 1800, volumeLitres: null, stations, curves },
    ],
  } as unknown as GeneratedBlanksFile;
}

describe("assertGeneratedStrings", () => {
  it("passes a file holding only the catalogue's own strings", () => {
    expect(() => assertGeneratedStrings(wellFormed())).not.toThrow();
  });

  it("refuses free text anywhere, naming where it is", () => {
    const cases: [string, (file: GeneratedBlanksFile) => void, RegExp][] = [
      ["note", (f) => (f.note = "hand-edited"), /at \.note/],
      ["vendor", (f) => (f.blanks[0].vendor = "Somebody's Foam"), /at \.blanks\[0\]\.vendor/],
      ["blank name", (f) => (f.blanks[1].name = "Shaped by A. Person (c) 2020"), /\.blanks\[1\]\.name/],
      ["label", (f) => (f.blanks[0].stations[0].label = "tail tip"), /\.stations\[0\]\.label/],
      ["flag", (f) => ((f.blanks[0].stations[1] as { flag: unknown }).flag = "a note"), /\.flag/],
      ["rocker name", (f) => (f.blanks[0].rockers![0].name = "Designed by someone famous"), /\.rockers\[0\]\.name/],
      ["default rocker name", (f) => ((f.blanks[1] as { rockerName?: string }).rockerName = "By a famous shaper!"), /\.blanks\[1\]\.rockerName/],
      ["a nested rockerName", (f) => ((f.blanks[0].rockers![0] as { rockerName?: string }).rockerName = "MO6"), /\.rockers\[0\]\.rockerName/],
      ["an extra key", (f) => ((f.blanks[0] as unknown as Record<string, unknown>).source = "6'2 A Natural.s3dx"), /\.source/],
      ["a nested string", (f) => ((f.blanks[0].curves as unknown as Record<string, unknown>).comment = ["x"]), /\.comment\[0\]/],
    ];
    for (const [what, spoil, where] of cases) {
      const file = wellFormed();
      spoil(file);
      expect(() => assertGeneratedStrings(file), what).toThrow(where);
    }
  });

  it("passes a default entry's plug name on a blank with no Natural (D-18)", () => {
    const file = wellFormed();
    (file.blanks[1] as { rockerName?: string }).rockerName = "HG9";
    expect(() => assertGeneratedStrings(file)).not.toThrow();
  });

  it("holds a plug name to a letter or digit and up to twenty characters", () => {
    expect(PLUG_NAME_RULE.test("Wake Surf")).toBe(true);
    expect(PLUG_NAME_RULE.test("R-Fish")).toBe(true);
    expect(PLUG_NAME_RULE.test("Retro 2021")).toBe(true);
    expect(PLUG_NAME_RULE.test("-Fish")).toBe(false);
    expect(PLUG_NAME_RULE.test("A".repeat(21))).toBe(false);
    expect(PLUG_NAME_RULE.test("Plug (by someone)")).toBe(false);
  });
});
