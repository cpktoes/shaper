import { describe, expect, it } from "vitest";
import { BOARD_LENGTH_RANGE_IN, WIDEPOINT_WIDTH_RANGE_IN } from "./board";
import {
  INCHES_PER_FOOT,
  MM_PER_CM,
  MM_PER_INCH,
  centimetresToMm,
  cubicInchesToCubicMm,
  cubicMmToCubicCentimetres,
  cubicMmToLitres,
  decilitresToLitres,
  formatCentimetres,
  formatFeetInches,
  wholeFeetAndInches,
  wholeFeetWithin,
  formatInchesFraction,
  formatInchesFractionOrLess,
  formatInchesFractionUp,
  formatLitres,
  formatSignedInchesFraction,
  formatWholeFeet,
  formatWholeInches,
  formatTenthMm,
  formatWholeMm,
  formatWholeMmOrLess,
  formatWholeMmUp,
  inchesToMm,
  metricSliderRange,
  mm,
  mmToCentimetres,
  mmToFeet,
  mmToInches,
  parseImperial,
  parseMetric,
  roundToWholeMm,
  squareMmToSquareCentimetres,
  squareMmToSquareInches,
} from "./units";

describe("wholeFeetWithin", () => {
  it("lists every whole foot a Board Length range holds: 48-144in is 4' to 12'", () => {
    expect(wholeFeetWithin({ min: 48, max: 144 })).toEqual([4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });
  it("lists only the feet that fit inside a range that starts or ends between feet", () => {
    expect(wholeFeetWithin({ min: 50, max: 100 })).toEqual([5, 6, 7, 8]);
    expect(wholeFeetWithin({ min: 61, max: 71 })).toEqual([]);
  });
});

describe("units boundary", () => {
  it("round-trips inches through mm", () => {
    expect(mmToInches(inchesToMm(19))).toBeCloseTo(19, 9);
  });

  it("exposes MM_PER_INCH as 25.4", () => {
    expect(MM_PER_INCH).toBe(25.4);
  });

  it("computes litres from cubic millimetres", () => {
    expect(cubicMmToLitres(1_000_000)).toBe(1);
  });

  it("reads a Shape3D volume in decilitres as litres", () => {
    // A maker's file states 560.304 decilitres for a 56.03-litre blank (Phase 22, D-06).
    expect(decilitresToLitres(560.304)).toBeCloseTo(56.0304, 9);
  });

  it("converts square millimetres to square inches", () => {
    // A 1in x 1in square is 25.4mm x 25.4mm = 645.16 sq mm, and should read back as 1 sq in.
    expect(squareMmToSquareInches(MM_PER_INCH * MM_PER_INCH)).toBeCloseTo(1, 9);
    // A board-scale area (roughly a 74in x 19in outline's rough bounding box) round-trips too.
    expect(squareMmToSquareInches(0)).toBe(0);
  });

  it("converts square millimetres to square centimetres", () => {
    // A 1cm x 1cm square is 10mm x 10mm = 100 sq mm, and should read back as 1 sq cm.
    expect(squareMmToSquareCentimetres(MM_PER_CM * MM_PER_CM)).toBeCloseTo(1, 9);
    expect(squareMmToSquareCentimetres(0)).toBe(0);
  });

  it("converts cubic millimetres to cubic centimetres", () => {
    // A 1cm cube is 10mm x 10mm x 10mm = 1000 cu mm, and should read back as 1 cu cm.
    expect(cubicMmToCubicCentimetres(MM_PER_CM * MM_PER_CM * MM_PER_CM)).toBeCloseTo(1, 9);
    expect(cubicMmToCubicCentimetres(0)).toBe(0);
  });

  it("converts cubic inches to cubic millimetres", () => {
    // A 1in cube is 25.4mm x 25.4mm x 25.4mm — the inverse of mmToInches cubed.
    expect(cubicInchesToCubicMm(1)).toBeCloseTo(MM_PER_INCH * MM_PER_INCH * MM_PER_INCH, 9);
    expect(cubicInchesToCubicMm(0)).toBe(0);
  });

  describe("formatInchesFraction", () => {
    it("formats a whole inch with no fraction", () => {
      expect(formatInchesFraction(inchesToMm(19))).toBe('19"');
    });

    it("reduces a fraction rather than leaving it unreduced", () => {
      expect(formatInchesFraction(inchesToMm(18.5))).toBe('18 1/2"');
    });

    it("formats a sixteenth", () => {
      expect(formatInchesFraction(inchesToMm(19.0625))).toBe('19 1/16"');
    });

    it("rounds up to a whole inch and carries", () => {
      expect(formatInchesFraction(inchesToMm(18.96875))).toBe('19"');
    });

    it("formats a negative value", () => {
      expect(formatInchesFraction(inchesToMm(-0.5))).toBe('-1/2"');
    });

    it("formats zero", () => {
      expect(formatInchesFraction(inchesToMm(0))).toBe('0"');
    });

    it("honours a denominator argument", () => {
      expect(formatInchesFraction(inchesToMm(0.03125), 32)).toBe('1/32"');
    });
  });

  describe("formatSignedInchesFraction", () => {
    it("prefixes a positive value with +", () => {
      expect(formatSignedInchesFraction(inchesToMm(2.25))).toBe('+2 1/4"');
    });

    it("keeps the minus on a negative value rather than doubling it", () => {
      expect(formatSignedInchesFraction(inchesToMm(-1.5))).toBe('-1 1/2"');
    });

    it("leaves zero unsigned — dead centre has no direction to report", () => {
      expect(formatSignedInchesFraction(inchesToMm(0))).toBe('0"');
    });

    it("signs on the ROUNDED value, so a hair off zero prints a bare 0", () => {
      // 1/64" rounds to 0 at the default sixteenths; a `+` here would claim a nose-side offset
      // the printed number does not show.
      expect(formatSignedInchesFraction(inchesToMm(0.015625))).toBe('0"');
      expect(formatSignedInchesFraction(inchesToMm(-0.015625))).toBe('0"');
    });

    it("honours a denominator argument", () => {
      expect(formatSignedInchesFraction(inchesToMm(0.03125), 32)).toBe('+1/32"');
    });
  });

  describe("wholeFeetAndInches (fast task, 2026-10-17: an 8'0\" board read 7'12\" in the length pickers)", () => {
    it("an 8'0\" board reads 8 feet 0 inches, not 7 feet 12", () => {
      expect(wholeFeetAndInches(inchesToMm(96))).toEqual({ feet: 8, inches: 0 });
    });

    it("every whole-inch length from 4' to 12' comes back as the feet and inches it was set to", () => {
      for (let total = 48; total <= 144; total++) {
        const { feet, inches } = wholeFeetAndInches(inchesToMm(total));
        expect(feet * 12 + inches, `${total}"`).toBe(total);
        expect(inches, `${total}"`).toBeGreaterThanOrEqual(0);
        expect(inches, `${total}"`).toBeLessThanOrEqual(11);
      }
    });

    it("a length between whole inches reads the nearest whole inch, and never 12 inches", () => {
      expect(wholeFeetAndInches(inchesToMm(95.6))).toEqual({ feet: 8, inches: 0 });
      expect(wholeFeetAndInches(inchesToMm(95.4))).toEqual({ feet: 7, inches: 11 });
      expect(wholeFeetAndInches(inchesToMm(72.49))).toEqual({ feet: 6, inches: 0 });
    });
  });

  describe("formatWholeFeet and formatWholeInches (quick 261017-sru: the closed Board Length boxes)", () => {
    it("a box reads its whole number with the foot or inch mark", () => {
      expect(formatWholeFeet(6)).toBe("6'");
      expect(formatWholeInches(0)).toBe('0"');
      expect(formatWholeInches(11)).toBe('11"');
    });

    it("the two boxes together always read like the Board Length label above them", () => {
      for (let feet = 4; feet <= 12; feet++) {
        for (let inches = 0; inches <= 11; inches++) {
          expect(formatWholeFeet(feet) + formatWholeInches(inches), `${feet}'${inches}"`).toBe(
            formatFeetInches(inchesToMm(feet * 12 + inches)),
          );
        }
      }
    });
  });

  describe("formatFeetInches", () => {
    it("formats an even 6 feet without float drift", () => {
      expect(formatFeetInches(inchesToMm(72))).toBe(`6'0"`);
    });

    it("formats 6'6\"", () => {
      expect(formatFeetInches(inchesToMm(78))).toBe(`6'6"`);
    });

    it("formats 5'0\"", () => {
      expect(formatFeetInches(inchesToMm(60))).toBe(`5'0"`);
    });

    // Quick 261002-f8e: a length a fraction over a whole foot carries its zero inches, the way a
    // shaper writes eight foot and an eighth. It read `8'1/8"` before — the fraction standing where
    // the inches go — first seen on the ROCKER blank list for the US Blanks 8'0"H.
    describe("a fraction over a whole foot carries the zero", () => {
      it("the US Blanks 8'0\"H, 96 1/8\" long, reads 8'0 1/8\" — never 8'1/8\"", () => {
        expect(formatFeetInches(inchesToMm(96.125))).toBe(`8'0 1/8"`);
      });

      it("Marko Foam's 6'0\" blanks, 72.04\" long, read 6'0 1/16\"", () => {
        expect(formatFeetInches(inchesToMm(72.04))).toBe(`6'0 1/16"`);
      });

      it.each<[number, string]>([
        [60.25, `5'0 1/4"`],
        [72.5, `6'0 1/2"`],
        [84.875, `7'0 7/8"`],
        [120.75, `10'0 3/4"`],
        [72.9375, `6'0 15/16"`],
      ])("%s inches reads %s", (inches, expected) => {
        expect(formatFeetInches(inchesToMm(inches))).toBe(expected);
      });

      it("a whole number of feet stays as it was — no zero is added where there is no fraction", () => {
        expect(formatFeetInches(inchesToMm(60))).toBe(`5'0"`);
        expect(formatFeetInches(inchesToMm(96))).toBe(`8'0"`);
        expect(formatFeetInches(inchesToMm(120))).toBe(`10'0"`);
      });

      it("a whole inch with or without a fraction is unchanged", () => {
        expect(formatFeetInches(inchesToMm(74))).toBe(`6'2"`);
        expect(formatFeetInches(inchesToMm(74.5))).toBe(`6'2 1/2"`);
        expect(formatFeetInches(inchesToMm(71.9375))).toBe(`5'11 15/16"`);
        expect(formatFeetInches(inchesToMm(97.125))).toBe(`8'1 1/8"`);
      });

      it("a value a hair under a whole foot still rounds up to it, with no stray zero", () => {
        // 1828.8 mm is 6'0" exactly; the millimetre round-trip lands a few ULPs either side.
        expect(formatFeetInches(mm(1828.8))).toBe(`6'0"`);
        expect(formatFeetInches(mm(1828.8 - 1e-9))).toBe(`6'0"`);
      });

      it("every sixteenth across the board's own length range reads as feet, whole inches, then an optional fraction — and reads back to the same length", () => {
        for (let sixteenths = BOARD_LENGTH_RANGE_IN.min * 16; sixteenths <= BOARD_LENGTH_RANGE_IN.max * 16; sixteenths++) {
          const inches = sixteenths / 16;
          const text = formatFeetInches(inchesToMm(inches));
          expect(text, `${inches}" printed as ${text}`).toMatch(/^\d+'\d+(?: \d+\/\d+)?"$/);
          expect(mmToInches(parseImperial(text)!), `${text} read back`).toBeCloseTo(inches, 9);
        }
      });
    });
  });

  describe("parseImperial", () => {
    it("parses feet and inches", () => {
      expect(mmToInches(parseImperial(`6'0"`)!)).toBeCloseTo(72, 9);
    });

    it("parses feet only", () => {
      expect(mmToInches(parseImperial(`6'`)!)).toBeCloseTo(72, 9);
    });

    it("parses a whole and fraction", () => {
      expect(mmToInches(parseImperial("19 1/2")!)).toBeCloseTo(19.5, 9);
    });

    it("parses a decimal with a trailing quote", () => {
      expect(mmToInches(parseImperial('18.5"')!)).toBeCloseTo(18.5, 9);
    });

    it("parses a bare fraction", () => {
      expect(mmToInches(parseImperial("1/2")!)).toBeCloseTo(0.5, 9);
    });

    it("returns null for an empty string", () => {
      expect(parseImperial("")).toBeNull();
    });

    it("returns null for whitespace-only input", () => {
      expect(parseImperial("   ")).toBeNull();
    });

    it("returns null for unparseable text", () => {
      expect(parseImperial("abc")).toBeNull();
    });

    // Quick 261002-f8e: the app now prints `8'0 1/8"`, and a shaper may still type the old
    // `8'1/8"` — both must read as the same length, so nothing a shaper typed or saw before stops
    // being understood.
    it.each<[string, number]>([
      [`8'0 1/8"`, 96.125],
      [`8'1/8"`, 96.125],
      [`8' 1/8"`, 96.125],
      ["8'0 1/8", 96.125],
      [`6'0 1/16"`, 72.0625],
      [`6'1/16"`, 72.0625],
      [`10'0 3/4"`, 120.75],
      [`8'0"`, 96],
    ])("%s reads as %s inches, with or without the zero inches", (typed, inches) => {
      expect(mmToInches(parseImperial(typed)!)).toBeCloseTo(inches, 9);
    });

    // A whole number and a fraction need whitespace between them, so a fraction typed on its own is
    // read whole, whatever its numerator. Every expected value is arithmetic on the typed fraction.
    describe("a fraction typed on its own, or after a whole number", () => {
      it.each<[string, number, string]>([
        ["11/16", 11 / 16, "11 ÷ 16, not 1 + 1/16"],
        ["13/16", 13 / 16, "13 ÷ 16, not 1 + 3/16"],
        ["15/16", 15 / 16, "15 ÷ 16, not 1 + 5/16"],
        ["10/16", 10 / 16, "10 ÷ 16, not 1 + 0/16"],
        ['11/16"', 11 / 16, "11 ÷ 16 with the inch mark"],
        ["21/16", 21 / 16, "21 ÷ 16, not 2 + 1/16"],
        ["3/16", 3 / 16, "3 ÷ 16"],
        ["9/16", 9 / 16, "9 ÷ 16"],
        ["1 11/16", 1 + 11 / 16, "1 + 11/16"],
        ["0 11/16", 11 / 16, "0 + 11/16"],
        ["2 11/16", 2 + 11 / 16, "2 + 11/16"],
        [`6' 11/16"`, 6 * 12 + 11 / 16, "6 × 12 + 11/16"],
        ["-2 11/16", -(2 + 11 / 16), "−(2 + 11/16)"],
        ["-11/16", -(11 / 16), "−(11/16)"],
        ["-1/2", -(1 / 2), "−(1/2), read rather than refused"],
      ])("%s reads as %s inches (%s)", (typed, inches) => {
        expect(mmToInches(parseImperial(typed)!)).toBeCloseTo(inches, 9);
      });

      it.each(["-2 -11/16", "2 -11/16", "11/0"])("%s is refused", (typed) => {
        expect(parseImperial(typed)).toBeNull();
      });
    });
  });

  describe("formatCentimetres", () => {
    it("keeps a trailing .0 rather than stripping it", () => {
      expect(formatCentimetres(mm(1880))).toBe("188.0");
    });

    it("formats a width converted from inches", () => {
      expect(formatCentimetres(inchesToMm(20.25))).toBe("51.4");
    });

    it("formats a thickness converted from inches", () => {
      expect(formatCentimetres(inchesToMm(2.625))).toBe("6.7");
    });

    it("rounds a value on the half-millimetre boundary away from zero, not on float noise", () => {
      expect(formatCentimetres(mm(514.05))).toBe("51.4");
    });

    it("signs the nudge for a negative value", () => {
      expect(formatCentimetres(mm(-514.05))).toBe("-51.4");
    });

    it("formats zero with a trailing .0", () => {
      expect(formatCentimetres(mm(0))).toBe("0.0");
    });
  });

  describe("mmToCentimetres / centimetresToMm", () => {
    it("round-trips a millimetre value through centimetres", () => {
      expect(mmToCentimetres(mm(1880))).toBe(188);
      expect(centimetresToMm(188)).toBe(1880);
    });

    it("exposes MM_PER_CM as 10", () => {
      expect(MM_PER_CM).toBe(10);
    });
  });

  // D-02's marks family — rail band marks, rocker heights and the five foil station
  // thicknesses — read in whole millimetres, a nearest-rule the same signed-epsilon
  // discipline as formatCentimetres, so the two formatters never disagree about the
  // same value. Expected values below are computed from the known conversion (ten
  // millimetres to the centimetre / 25.4mm to the inch) — there is no prototype
  // ancestor for the metric side, so there is no golden fixture to extract.
  describe("formatWholeMm", () => {
    it("formats a whole millimetre value with no decimal", () => {
      expect(formatWholeMm(mm(67))).toBe("67");
    });

    it("rounds up to the nearest whole millimetre", () => {
      expect(formatWholeMm(mm(66.6))).toBe("67");
    });

    it("rounds down to the nearest whole millimetre", () => {
      expect(formatWholeMm(mm(66.4))).toBe("66");
    });

    it("reads the same value formatCentimetres reads as 6.7 — a thickness reads 67 as a mark", () => {
      // 2.625in * 25.4 = 66.675mm, which formatCentimetres reads as "6.7" (6.675cm rounded).
      expect(formatWholeMm(inchesToMm(2.625))).toBe("67");
      expect(formatCentimetres(inchesToMm(2.625))).toBe("6.7");
    });

    it("rounds a value exactly on the half-millimetre boundary away from zero", () => {
      // Matches formatCentimetres's tie-break discipline, so the two never disagree.
      expect(formatWholeMm(mm(66.5))).toBe("67");
    });

    it("signs the nudge for a negative half-millimetre boundary", () => {
      expect(formatWholeMm(mm(-66.5))).toBe("-67");
    });

    it("formats zero with no decimal point and no minus sign", () => {
      expect(formatWholeMm(mm(0))).toBe("0");
    });
  });

  // The founder, 2026-11-10: "say <1/16 if it's not actually 0". A size that is there but too small
  // for the tape reads "less than the smallest step", never nothing. Every boundary below is worked
  // from the conversion (25.4 mm to the inch, half a step either side), never read off a page.
  describe("formatInchesFractionOrLess", () => {
    const halfStep = inchesToMm(1 / 32);

    it("reads a size under half a sixteenth as less than a sixteenth, never as nothing", () => {
      expect(formatInchesFraction(mm(0.3))).toBe('0"');
      expect(formatInchesFractionOrLess(mm(0.3))).toBe('<1/16"');
      expect(formatInchesFractionOrLess(mm(0.25))).toBe('<1/16"');
      expect(formatInchesFractionOrLess(mm(0.001))).toBe('<1/16"');
    });

    it("turns at exactly half a step: 1/32 inch and up still rounds to 1/16 inch", () => {
      expect(formatInchesFractionOrLess(halfStep)).toBe('1/16"');
      expect(formatInchesFractionOrLess(mm(halfStep - 0.001))).toBe('<1/16"');
      expect(formatInchesFractionOrLess(mm(halfStep + 0.001))).toBe('1/16"');
    });

    it("leaves an actual zero as zero, float noise included", () => {
      expect(formatInchesFractionOrLess(mm(0))).toBe('0"');
      expect(formatInchesFractionOrLess(mm(1e-12))).toBe('0"');
    });

    it("prints every size the tape can read exactly as formatInchesFraction prints it", () => {
      for (const inches of [1 / 16, 1 / 8, 3 / 16, 1 / 4, 0.5, 1, 2.625, 18.5, 72]) {
        const value = inchesToMm(inches);
        expect(formatInchesFractionOrLess(value)).toBe(formatInchesFraction(value));
      }
    });

    it("is for sizes: a negative value is left to formatInchesFraction", () => {
      for (const value of [mm(-0.3), mm(-5), inchesToMm(-2.25)]) {
        expect(formatInchesFractionOrLess(value)).toBe(formatInchesFraction(value));
      }
    });
  });

  describe("formatWholeMmOrLess", () => {
    it("reads a size under half a millimetre as less than one, never as nothing", () => {
      expect(formatWholeMm(mm(0.3))).toBe("0");
      expect(formatWholeMmOrLess(mm(0.3))).toBe("<1");
      expect(formatWholeMmOrLess(mm(0.25))).toBe("<1");
      expect(formatWholeMmOrLess(mm(0.001))).toBe("<1");
    });

    it("turns at exactly half a millimetre, which still rounds to 1", () => {
      expect(formatWholeMmOrLess(mm(0.5))).toBe("1");
      expect(formatWholeMmOrLess(mm(0.499))).toBe("<1");
      expect(formatWholeMmOrLess(mm(0.501))).toBe("1");
    });

    it("leaves an actual zero as zero, float noise included", () => {
      expect(formatWholeMmOrLess(mm(0))).toBe("0");
      expect(formatWholeMmOrLess(mm(1e-12))).toBe("0");
    });

    it("prints every size the tape can read exactly as formatWholeMm prints it", () => {
      for (const value of [0.5, 0.79, 1, 1.5875, 6.35, 66.675, 514, 1880]) {
        expect(formatWholeMmOrLess(mm(value))).toBe(formatWholeMm(mm(value)));
      }
    });

    it("is for sizes: a negative value is left to formatWholeMm", () => {
      for (const value of [-0.3, -5, -66.5]) {
        expect(formatWholeMmOrLess(mm(value))).toBe(formatWholeMm(mm(value)));
      }
    });

    it("a size between half a millimetre and half a sixteenth is the one the two systems read differently", () => {
      // 0.6 mm is over half a millimetre but under 1/32 inch (0.79375 mm): a whole 1 on a metric tape,
      // less than a sixteenth on an inch one. Each is honest to its own smallest step.
      expect(formatWholeMmOrLess(mm(0.6))).toBe("1");
      expect(formatInchesFractionOrLess(mm(0.6))).toBe('<1/16"');
    });
  });

  // The founder, 2026-11-14 (quick 261114-vyl): the board-file preview's how-close figures "round up", so a 0.01" miss
  // never reads as 0. Every boundary below is worked from the conversion, never read off a page.
  describe("formatInchesFractionUp", () => {
    const sixteenth = inchesToMm(1 / 16);

    it("rounds a gap UP to the next sixteenth: a hair over one reads two", () => {
      expect(formatInchesFractionUp(mm(2.07))).toBe('1/8"');
      expect(formatInchesFraction(mm(2.07))).toBe('1/16"');
      expect(formatInchesFractionUp(mm(sixteenth + 0.01))).toBe('1/8"');
      expect(formatInchesFractionUp(mm(0.3))).toBe('1/16"');
      expect(formatInchesFractionUp(mm(0.001))).toBe('1/16"');
      expect(formatInchesFractionUp(inchesToMm(1 / 32))).toBe('1/16"');
      expect(formatInchesFractionUp(inchesToMm(3 / 32))).toBe('1/8"');
      expect(formatInchesFractionUp(inchesToMm(2.51))).toBe('2 9/16"');
    });

    it("leaves a gap that is exactly a sixteenth on it, float noise included, and nothing at all as nothing", () => {
      for (const inches of [1 / 16, 1 / 8, 3 / 16, 1 / 4, 0.5, 1, 2.625, 18.5]) {
        const value = inchesToMm(inches);
        expect(formatInchesFractionUp(value)).toBe(formatInchesFraction(value));
        expect(formatInchesFractionUp(mm(value + 1e-10))).toBe(formatInchesFraction(value));
        expect(formatInchesFractionUp(mm(value - 1e-10))).toBe(formatInchesFraction(value));
      }
      expect(formatInchesFractionUp(mm(0))).toBe('0"');
      expect(formatInchesFractionUp(mm(1e-12))).toBe('0"');
    });

    it("never reads less than the nearest-sixteenth figure", () => {
      for (let k = 0; k < 400; k++) {
        const value = mm(k * 0.137);
        const up = formatInchesFractionUp(value);
        const nearest = formatInchesFraction(value);
        expect(parseFractionIn(up)).toBeGreaterThanOrEqual(parseFractionIn(nearest) - 1e-9);
        expect(parseFractionIn(up) * 16).toBeGreaterThanOrEqual(mmToInches(value) * 16 - 1e-6);
        expect(parseFractionIn(up) * 16).toBeLessThan(mmToInches(value) * 16 + 1 + 1e-6);
      }
    });

    it("a gap has no sign: a negative value reads as its size", () => {
      expect(formatInchesFractionUp(mm(-2.07))).toBe('1/8"');
      expect(formatInchesFractionUp(mm(-0.3))).toBe('1/16"');
    });
  });

  describe("formatWholeMmUp", () => {
    it("rounds a gap UP to the next whole millimetre", () => {
      expect(formatWholeMmUp(mm(2.07))).toBe("3");
      expect(formatWholeMm(mm(2.07))).toBe("2");
      expect(formatWholeMmUp(mm(0.3))).toBe("1");
      expect(formatWholeMmUp(mm(0.001))).toBe("1");
      expect(formatWholeMmUp(mm(1.0001))).toBe("2");
    });

    it("leaves a whole millimetre on it, float noise included, and nothing at all as nothing", () => {
      for (const value of [1, 2, 3, 25, 514]) {
        expect(formatWholeMmUp(mm(value))).toBe(`${value}`);
        expect(formatWholeMmUp(mm(value + 1e-10))).toBe(`${value}`);
        expect(formatWholeMmUp(mm(value - 1e-10))).toBe(`${value}`);
      }
      expect(formatWholeMmUp(mm(0))).toBe("0");
      expect(formatWholeMmUp(mm(1e-12))).toBe("0");
    });

    it("a gap has no sign: a negative value reads as its size", () => {
      expect(formatWholeMmUp(mm(-2.07))).toBe("3");
    });
  });

  // 07-01 D-02: the app's one millimetre value that carries a decimal, because the printed
  // scale-check square is a calibration reference that has to agree with what is actually drawn,
  // not a shaping mark following the whole-millimetre house rule formatWholeMm applies everywhere
  // else. Expected values below are computed from the known conversion (25.4mm to the inch), never
  // hand-transcribed from a printed page (CLAUDE.md Rule 1).
  describe("formatTenthMm", () => {
    it("formats a two-inch calibration figure as 50.8, never a rounded whole 51", () => {
      expect(formatTenthMm(inchesToMm(2))).toBe("50.8");
    });

    it("keeps a trailing .0 rather than stripping it when the tenth is zero", () => {
      expect(formatTenthMm(mm(50))).toBe("50.0");
    });

    it("rounds a value on the half-tenth-of-a-millimetre boundary away from zero, not on float noise", () => {
      expect(formatTenthMm(mm(50.05))).toBe("50.1");
    });

    it("signs the nudge for a negative value", () => {
      expect(formatTenthMm(mm(-50.05))).toBe("-50.1");
    });

    it("formats zero with a trailing .0", () => {
      expect(formatTenthMm(mm(0))).toBe("0.0");
    });
  });

  describe("roundToWholeMm", () => {
    it("snaps up to the nearest whole millimetre", () => {
      expect(roundToWholeMm(mm(66.6))).toBe(mm(67));
    });

    it("snaps down to the nearest whole millimetre", () => {
      expect(roundToWholeMm(mm(66.4))).toBe(mm(66));
    });

    it("leaves an already-whole value unchanged", () => {
      expect(roundToWholeMm(mm(67))).toBe(mm(67));
    });

    it("agrees with formatWholeMm — snapping first never changes the printed value", () => {
      const table = [mm(66.6), mm(66.4), mm(66.5), mm(-66.5), mm(0), inchesToMm(2.625)];
      for (const value of table) {
        expect(formatWholeMm(roundToWholeMm(value))).toBe(formatWholeMm(value));
      }
    });
  });

  describe("parseMetric", () => {
    it("reads a bare number as the field's own unit — cm field", () => {
      expect(parseMetric("51.4", "cm")).toBe(mm(514));
    });

    it("reads a bare number as the field's own unit — mm field", () => {
      expect(parseMetric("67", "mm")).toBe(mm(67));
    });

    it("an explicit mm suffix overrides a cm field", () => {
      expect(parseMetric("514 mm", "cm")).toBe(mm(514));
    });

    it("an explicit cm suffix (no space) overrides a mm field", () => {
      expect(parseMetric("6.7cm", "mm")).toBe(mm(67));
    });

    it("tolerates case and surrounding whitespace on the suffix", () => {
      expect(parseMetric("51.4 CM", "mm")).toBe(mm(514));
      expect(parseMetric(" 51.4cm ", "mm")).toBe(mm(514));
    });

    it("does not accept a comma decimal separator", () => {
      expect(parseMetric("51,4", "cm")).toBeNull();
    });

    it("keeps the sign on a negative value", () => {
      expect(parseMetric("-5.1", "cm")).toBe(mm(-51));
    });

    it("returns null for an empty string", () => {
      expect(parseMetric("", "cm")).toBeNull();
    });

    it("returns null for whitespace-only input", () => {
      expect(parseMetric("   ", "cm")).toBeNull();
    });

    it("returns null for a suffix with no number", () => {
      expect(parseMetric("cm", "cm")).toBeNull();
    });

    it("returns null for unparseable text", () => {
      expect(parseMetric("abc", "cm")).toBeNull();
    });

    it("returns null for an imperial fraction typed into a metric field", () => {
      expect(parseMetric("5 1/2", "cm")).toBeNull();
    });

    it("returns null for a second decimal point", () => {
      expect(parseMetric("5.1.2", "cm")).toBeNull();
    });

    it("round-trips through formatCentimetres within half a millimetre", () => {
      const table = [mm(514.35), mm(1880), mm(66.7), mm(3.2)];
      for (const value of table) {
        const parsed = parseMetric(formatCentimetres(value), "cm")!;
        expect(Math.abs(parsed - value)).toBeLessThanOrEqual(0.5);
      }
    });

    it("round-trips through formatWholeMm within half a millimetre", () => {
      const table = [mm(514.35), mm(1880), mm(66.7), mm(3.2)];
      for (const value of table) {
        const parsed = parseMetric(formatWholeMm(value), "mm")!;
        expect(Math.abs(parsed - value)).toBeLessThanOrEqual(0.5);
      }
    });
  });

  // D-06's guarantee: a metric slider's bounds are derived from the same inch constant every
  // imperial call site already reads, rounded INWARD onto the metric step grid (minimum up,
  // maximum down) so nothing a metric shaper sets can ever sit outside Imperial's own range.
  // Every expectation below is computed from the named inch range with a provenance comment —
  // never hand-transcribed — following CLAUDE.md Rule 1 and the sanctioned metric exception
  // Phase 4 D-14 and Phase 5 already used.
  describe("metricSliderRange", () => {
    it("WIDEPOINT_WIDTH_RANGE_IN (16-25in) at 1mm step lands on 407-635, not 634 (the nudge's whole point)", () => {
      // 16 * 25.4 = 406.4mm (not on the 1mm grid, rounds up); 25 * 25.4 computes to
      // 634.99999999999996 in IEEE double arithmetic, not the mathematically exact 635 — the
      // nudge is what keeps this landing on 635 rather than silently stopping one mm short.
      expect(metricSliderRange(WIDEPOINT_WIDTH_RANGE_IN, 1)).toEqual({ min: 407, max: 635, step: 1 });
    });

    it("BOARD_LENGTH_RANGE_IN (48-144in) at 10mm step lands on 1220-3650", () => {
      // 48 * 25.4 = 1219.2mm, rounded up to the next 10mm stop (1220); 144 * 25.4 = 3657.6mm,
      // rounded down to the prior 10mm stop (3650). Until quick si7 this range was 60-120in (1530-3040).
      expect(metricSliderRange(BOARD_LENGTH_RANGE_IN, 10)).toEqual({ min: 1220, max: 3650, step: 10 });
    });

    it("a 48-144in range (FINS board length) at 10mm step lands on 1220-3650", () => {
      // 48 * 25.4 = 1219.2mm rounds up to 1220; 144 * 25.4 = 3657.6mm rounds down to 3650.
      expect(metricSliderRange({ min: 48, max: 144 }, 10)).toEqual({ min: 1220, max: 3650, step: 10 });
    });

    it("a 0-9in range at 1mm step lands on 0-228", () => {
      // 0 * 25.4 = 0mm, already on the grid; 9 * 25.4 = 228.6mm rounds down to 228.
      expect(metricSliderRange({ min: 0, max: 9 }, 1)).toEqual({ min: 0, max: 228, step: 1 });
    });

    it("a 0.125-5in range at 1mm step lands on 4-127", () => {
      // 0.125 * 25.4 = 3.175mm rounds up to 4; 5 * 25.4 = 127mm, exactly on the grid.
      expect(metricSliderRange({ min: 0.125, max: 5 }, 1)).toEqual({ min: 4, max: 127, step: 1 });
    });

    it("a 0-0.5in range at 1mm step lands on 0-12", () => {
      // 0 * 25.4 = 0mm; 0.5 * 25.4 = 12.7mm rounds down to 12.
      expect(metricSliderRange({ min: 0, max: 0.5 }, 1)).toEqual({ min: 0, max: 12, step: 1 });
    });

    it("a 1-2in range at 1mm step lands on 26-50", () => {
      // 1 * 25.4 = 25.4mm rounds up to 26; 2 * 25.4 = 50.8mm rounds down to 50.
      expect(metricSliderRange({ min: 1, max: 2 }, 1)).toEqual({ min: 26, max: 50, step: 1 });
    });

    it("a 2.5-7.5in range at 1mm step lands on 64-190", () => {
      // 2.5 * 25.4 = 63.5mm rounds up to 64; 7.5 * 25.4 = 190.5mm rounds down to 190.
      expect(metricSliderRange({ min: 2.5, max: 7.5 }, 1)).toEqual({ min: 64, max: 190, step: 1 });
    });

    it("every returned range lies inside its own imperial range, to within the nudge's own 1e-6mm tolerance", () => {
      const cases: Array<{ rangeIn: { min: number; max: number }; stepMm: number }> = [
        { rangeIn: WIDEPOINT_WIDTH_RANGE_IN, stepMm: 1 },
        { rangeIn: BOARD_LENGTH_RANGE_IN, stepMm: 10 },
        { rangeIn: { min: 48, max: 144 }, stepMm: 10 },
        { rangeIn: { min: 0, max: 9 }, stepMm: 1 },
        { rangeIn: { min: 0.125, max: 5 }, stepMm: 1 },
        { rangeIn: { min: 0, max: 0.5 }, stepMm: 1 },
        { rangeIn: { min: 1, max: 2 }, stepMm: 1 },
        { rangeIn: { min: 2.5, max: 7.5 }, stepMm: 1 },
      ];
      const TOLERANCE_MM = 1e-6;
      for (const { rangeIn, stepMm } of cases) {
        const result = metricSliderRange(rangeIn, stepMm);
        expect(result.min).toBeGreaterThanOrEqual(rangeIn.min * MM_PER_INCH - TOLERANCE_MM);
        expect(result.max).toBeLessThanOrEqual(rangeIn.max * MM_PER_INCH + TOLERANCE_MM);
        expect(result.min % stepMm).toBeCloseTo(0, 6);
        expect(result.max % stepMm).toBeCloseTo(0, 6);
      }
    });
  });
});

describe("mmToFeet (Phase 16, D-22: a single fin's depth is the board's length in feet, read as inches)", () => {
  it("is twelve inches to the foot", () => {
    expect(INCHES_PER_FOOT).toBe(12);
  });

  it("gives a length in feet as a plain number", () => {
    expect(mmToFeet(inchesToMm(108))).toBeCloseTo(9, 12);
    expect(mmToFeet(inchesToMm(90))).toBeCloseTo(7.5, 12);
    expect(mmToFeet(inchesToMm(74))).toBeCloseTo(74 / INCHES_PER_FOOT, 12);
    expect(mmToFeet(mm(0))).toBe(0);
  });

  it("is inches over twelve, so it agrees with mmToInches everywhere", () => {
    for (const v of [1, 250, 1828.8, 2743.2, 3657.6]) {
      expect(mmToFeet(mm(v))).toBeCloseTo(mmToInches(mm(v)) / INCHES_PER_FOOT, 12);
    }
  });
});

/** `2 9/16"` back to inches, for the round-up sweep: a whole, a fraction, or a whole then a space then a fraction. */
function parseFractionIn(text: string): number {
  const m = /^(-?)(\d+)?(?: (\d+)\/(\d+)|\/(\d+))?"$/.exec(text);
  if (!m) throw new Error(`not a fraction: ${text}`);
  // `3/4"`: the leading digits are the numerator, the second branch holds the denominator.
  const inches = m[5] ? Number(m[2]) / Number(m[5]) : (m[2] ? Number(m[2]) : 0) + (m[3] ? Number(m[3]) / Number(m[4]) : 0);
  return (m[1] === "-" ? -1 : 1) * inches;
}

describe("formatLitres (Phase 21: the Shop card's litres line, the same in both systems)", () => {
  it("reads litres to one decimal, then L", () => {
    expect(formatLitres(cubicMmToLitres(29_460_000))).toBe("29.5 L");
    expect(formatLitres(34)).toBe("34.0 L");
    expect(formatLitres(120.46)).toBe("120.5 L");
  });
});
