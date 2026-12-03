import { describe, expect, it } from "vitest";
import { formatDim, formatDimBare, formatLength, formatMark, formatMarkBare } from "@/lib/geometry/measure-display";
import { inchesToMm, litres, UNITS_SYSTEMS } from "@/lib/geometry/units";
import { formatPlacement } from "@/lib/geometry/blank-reasons";
import { blankDisplayName, rockerSpecOf } from "@/lib/geometry/custom-rocker";
import { FIN_SETUPS, finRoundingNote } from "@/lib/geometry/fins";
import { orderFormInput } from "./__fixtures__/order-form-inputs";
import {
  blankLineText,
  finNotesText,
  finSetupLabel,
  formatFinValue,
  railCellText,
  identificationLengthText,
  identificationStrip,
  orderFormFileName,
  orderFormSheetCount,
  pageOfText,
  printHint,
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

  it("the print hint under SUMMARY's buttons says what comes off the printer, as the old sheet did word for word", () => {
    expect(printHint(false, 0)).toBe("Two portrait pages — print double-sided for a front-and-back form.");
    expect(printHint(true, 0)).toBe("Two portrait pages, printed double-sided — plus a single-sided Rail Band Instructions page.");
    expect(printHint(false, 1)).toBe("Two portrait pages, printed double-sided — plus a Bottom Contours page.");
    expect(printHint(false, 2)).toBe("Two portrait pages, printed double-sided — plus two Bottom Contours pages.");
    expect(printHint(true, 3)).toBe("Two portrait pages, printed double-sided — plus three Bottom Contours pages and a Rail Band Instructions page.");
  });
});

describe("the rail table's cells, the fin numbers, the fin notes and the Blank line", () => {
  it("a rail cell is a bare mark, a dash for a mark that is not there, or Hard Edge", () => {
    const value = inchesToMm(1 + 5 / 16);
    expect(railCellText(value, "imperial")).toBe(formatMarkBare(value, "imperial"));
    expect(railCellText(value, "metric")).toBe(formatMarkBare(value, "metric"));
    expect(railCellText(null, "imperial")).toBe("—");
    expect(railCellText("hard-edge", "metric")).toBe("Hard Edge");
  });

  it("a fin number goes through the formatter its own family names", () => {
    const value = inchesToMm(3 + 3 / 8);
    for (const system of UNITS_SYSTEMS) {
      expect(formatFinValue(value, "mark", system)).toBe(formatMark(value, system));
      expect(formatFinValue(value, "dim", system)).toBe(formatDim(value, system));
    }
  });

  it("the fin notes end with the rounding line worded for the system", () => {
    for (const system of UNITS_SYSTEMS) {
      const lines = finNotesText(["a model note", "another"], system);
      expect(lines.slice(0, 2)).toEqual(["a model note", "another"]);
      expect(lines[2]).toBe(finRoundingNote(system));
    }
  });

  it("the Blank line is empty with no blank, and a blank prints its vendor, name, rocker and where the board sits", () => {
    for (const system of UNITS_SYSTEMS) {
      const input = orderFormInput({ system });
      const text = blankLineText(input.blank, input.sideProfile.blank, system);
      expect(text).toBe(
        `${blankDisplayName(input.blank!.copy, rockerSpecOf(input.sideProfile.blank!.onBlank.prepared), { vendor: true })} — centered`,
      );
      expect(blankLineText(null, null, system)).toBeUndefined();
      const none = orderFormInput({ system, blank: false });
      expect(blankLineText(none.blank, none.sideProfile.blank, system)).toBeUndefined();
    }
  });
});

describe("the Blank line says where the board sits on the blank, in ROCKER's own words", () => {
  for (const system of UNITS_SYSTEMS) {
    it(`${system}: slid toward the nose or the tail it reads the placement slider's words after the blank's name`, () => {
      const input = orderFormInput({ system });
      const view = input.sideProfile.blank!;
      const name = blankDisplayName(input.blank!.copy, rockerSpecOf(view.onBlank.prepared), { vendor: true });
      for (const placement of [inchesToMm(1 / 4), inchesToMm(-1 / 2), inchesToMm(3)]) {
        const text = blankLineText(input.blank, { ...view, placement }, system);
        expect(text).toBe(`${name} — center ${formatPlacement(placement, system)}`);
        expect(text).toMatch(/toward (nose|tail)$/);
      }
    });
  }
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
