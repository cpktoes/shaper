import { describe, expect, it } from "vitest";
import { formatDim, formatDimBare, formatLength } from "@/lib/geometry/measure-display";
import { inchesToMm, litres, UNITS_SYSTEMS } from "@/lib/geometry/units";
import { FIN_SETUPS } from "@/lib/geometry/fins";
import {
  finSetupLabel,
  identificationLengthText,
  identificationStrip,
  orderFormFileName,
  orderFormSheetCount,
  pageOfText,
  UNNAMED_BOARD,
  volumeLitresText,
} from "./order-form-words";

const LENGTH = inchesToMm(74);
const WIDTH = inchesToMm(18.75);
const THICKNESS = inchesToMm(2.3125);

describe("identificationLengthText", () => {
  it("is the feet-and-inches form in Imperial, byte for byte what formatLength says", () => {
    expect(identificationLengthText(LENGTH, "imperial")).toBe(formatLength(LENGTH, "imperial"));
  });

  it("is a bare centimetre figure in Metric, the unit carried once at the end of the line", () => {
    expect(identificationLengthText(LENGTH, "metric")).toBe(formatDimBare(LENGTH, "metric"));
    expect(identificationLengthText(LENGTH, "metric")).not.toMatch(/cm/);
  });
});

describe("identificationStrip", () => {
  for (const system of UNITS_SYSTEMS) {
    it(`joins the four figures with a middle dot in ${system}, from the boundary formatters`, () => {
      const strip = identificationStrip({
        boardName: "Daily Driver",
        length: LENGTH,
        widePointWidth: WIDTH,
        thickness: THICKNESS,
        volume: litres(31.46),
        system,
      });
      expect(strip.name).toBe("Daily Driver");
      expect(strip.figures).toBe(
        [
          identificationLengthText(LENGTH, system),
          formatDimBare(WIDTH, system),
          formatDim(THICKNESS, system),
          volumeLitresText(litres(31.46)),
        ].join(" · "),
      );
      expect(strip.figures.endsWith(" L")).toBe(true);
    });
  }

  it("names a board with no name 'Unnamed board'", () => {
    const strip = identificationStrip({
      boardName: "",
      length: LENGTH,
      widePointWidth: WIDTH,
      thickness: THICKNESS,
      volume: litres(30),
      system: "imperial",
    });
    expect(strip.name).toBe(UNNAMED_BOARD);
  });
});

describe("volumeLitresText", () => {
  it("is one decimal then ` L`, the same in both systems", () => {
    expect(volumeLitresText(litres(31.456))).toBe("31.5 L");
    expect(volumeLitresText(litres(30))).toBe("30.0 L");
  });
});

describe("the page mark's words and the sheet count", () => {
  it("says Page N of M", () => {
    expect(pageOfText(2, 3)).toBe("Page 2 of 3");
  });

  it("counts two sheets for a flat bottom, plus the bottom's sheets, plus one for the Rail Band Instructions", () => {
    expect(orderFormSheetCount(0, false)).toBe(2);
    expect(orderFormSheetCount(0, true)).toBe(3);
    expect(orderFormSheetCount(1, false)).toBe(3);
    expect(orderFormSheetCount(2, true)).toBe(5);
    expect(orderFormSheetCount(3, true)).toBe(6);
  });
});

describe("finSetupLabel and orderFormFileName", () => {
  it("labels every fin setup the way the FINS screen does", () => {
    for (const setup of FIN_SETUPS) expect(finSetupLabel(setup.value)).toBe(setup.label);
  });

  it("slugs the board's name, and falls back for an empty one", () => {
    expect(orderFormFileName("Daily Driver 7'4\"")).toBe("daily-driver-7-4-order-form.pdf");
    expect(orderFormFileName("   ")).toBe("board-order-form.pdf");
  });
});
