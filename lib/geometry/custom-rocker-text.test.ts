import { describe, expect, it } from "vitest";
import { BLANK_TEXT_MAX, isPickable } from "@/lib/blanks/catalog";
import { readSeedCatalog } from "@/lib/blanks/seed-files";
import { formatThinningStart } from "./blank-reasons";
import { RAIL_LABEL_TEXTS } from "@/components/rocker/rocker-view-frame";
import { blankDisplayName, blankStarIdentity, normalizeSpec, type RockerChange } from "./custom-rocker";
import {
  addSecondChangeLabel,
  amountHints,
  bendSliderName,
  bendSliderPosition,
  bendStartFromSlider,
  bendStartHints,
  drawingHeading,
  bendStartText,
  BLANK_VIEW_TITLES,
  blankViewName,
  CUSTOM_ROCKER_FIT_LINE,
  customizeButtonLabel,
  customizeTitle,
  customRockerFootnote,
  customRockerRowLabel,
  DIMENSIONS_LABEL,
  endHeading,
  FIGURE_TAGS,
  FLOOR_HINT,
  FOOTER_WORDS,
  NATURAL_ROCKER_LABEL,
  naturalRockerRowLabel,
  OVERLAY_KEY,
  bendSetAsideNote,
  makerStandardSetAsideNote,
  plugSetAsideNote,
  setAsideNoteFor,
  setAsideRockerText,
  resetRockerLabel,
  bentRockerUseLabel,
  rockerAmountText,
  rockerChangeLabel,
  rockerSliderName,
} from "./custom-rocker-text";
import { columnUnitSuffix, formatSignedMark } from "./measure-display";
import { inchesToMm, mm, UNITS_SYSTEMS } from "./units";

// Every word and number the Customize Rocker popup, its button and the DATASHEET's custom rows show
// (quick 261016-mkb). Expected figures are composed from the app's own formatters, never typed.

describe("the button and the title (D-04)", () => {
  it("read Customize Rocker on a natural blank and Edit Custom Rocker on a custom one", () => {
    expect(customizeButtonLabel(false)).toBe("Customize Rocker");
    expect(customizeButtonLabel(true)).toBe("Edit Custom Rocker");
    expect(customizeTitle(false)).toBe("Customize Rocker");
    expect(customizeTitle(true)).toBe("Edit Custom Rocker");
  });
});

describe("the rows (D-05, D-06)", () => {
  it("names the ends and the change rows", () => {
    expect(endHeading("nose")).toBe("Nose");
    expect(endHeading("tail")).toBe("Tail");
    expect(rockerChangeLabel(0)).toBe("Change");
    expect(rockerChangeLabel(1)).toBe("Second change");
    expect(addSecondChangeLabel("nose")).toBe("+ Add a second nose change");
    expect(addSecondChangeLabel("tail")).toBe("+ Add a second tail change");
    expect(NATURAL_ROCKER_LABEL).toBe("↺ Natural rocker");
    expect(CUSTOM_ROCKER_FIT_LINE).toBe("The fit never changes — bending a blank leaves its thickness and width alone.");
  });

  for (const system of UNITS_SYSTEMS) {
    it(`a change's amount reads as a signed mark, ${system}`, () => {
      for (const v of [inchesToMm(0.5), inchesToMm(-0.25), mm(13), mm(0)]) {
        expect(rockerAmountText(v, system)).toBe(formatSignedMark(v, system));
      }
    });

    it(`where a bend starts reads as a dim with "in", or At the center, ${system}`, () => {
      expect(bendStartText(null, system)).toBe("At the center");
      expect(bendStartText(18, system)).toBe(`${formatThinningStart(inchesToMm(18), system)} in`);
    });
  }

  it("reads the plan's own examples", () => {
    expect(rockerAmountText(inchesToMm(0.5), "imperial")).toBe('+1/2"');
    expect(rockerAmountText(mm(13), "metric")).toBe("+13 mm");
    expect(bendStartText(18, "imperial")).toBe('18" in');
  });

  it("the floor hint is the founder's sentence, only when on the floor", () => {
    expect(FLOOR_HINT).toBe("Floor — the tip would drop below the center");
    expect(amountHints(true)).toEqual([FLOOR_HINT, "More"]);
    expect(amountHints(false)).toEqual(["Less", "More"]);
  });

  it("the bend hints run the way the drawing lies: nose left to center, center to tail right (fast task 170)", () => {
    expect(bendStartHints("nose", 0)).toEqual(["Near the nose", "At the center"]);
    expect(bendStartHints("nose", 1)).toEqual(["Near the nose", "Nearer the center"]);
    expect(bendStartHints("tail", 0)).toEqual(["At the center", "Near the tail"]);
    expect(bendStartHints("tail", 1)).toEqual(["Nearer the center", "Near the tail"]);
  });

  it("the drawing's heading says whose figures it carries (fast task 171; quick 261017-ojc, D-04)", () => {
    expect(drawingHeading(false)).toBe("Blank Dimensions");
    expect(drawingHeading(true)).toBe("Blank Dimensions & Your Board");
  });

  it("a tail Bend starts thumb is mirrored over its range, a nose thumb is not, and both read back exactly (fast task 170)", () => {
    const range = { min: 3, max: 56 };
    // Nose: the thumb IS the figure.
    expect(bendSliderPosition("nose", range, 18)).toBe(18);
    expect(bendStartFromSlider("nose", range, 18)).toBe(18);
    // Tail: the left end (min) is the center, the right end (max) is 3" in from the tail.
    expect(bendSliderPosition("tail", range, 56)).toBe(3);
    expect(bendSliderPosition("tail", range, 3)).toBe(56);
    expect(bendSliderPosition("tail", range, 36)).toBe(23);
    for (const fromTip of [3, 4, 18, 36, 55, 56]) {
      expect(bendStartFromSlider("tail", range, bendSliderPosition("tail", range, fromTip))).toBe(fromTip);
    }
    // A second change's narrower range mirrors over its own ends.
    const second = { min: 3, max: 17 };
    expect(bendSliderPosition("tail", second, 17)).toBe(3);
    expect(bendStartFromSlider("tail", second, 3)).toBe(17);
  });

  it("names every slider for a screen reader", () => {
    expect(rockerSliderName("nose", 0)).toBe("Nose rocker change");
    expect(rockerSliderName("nose", 1)).toBe("Second nose rocker change");
    expect(rockerSliderName("tail", 0)).toBe("Tail rocker change");
    expect(bendSliderName("nose", 0)).toBe("Nose bend starts");
    expect(bendSliderName("tail", 1)).toBe("Second tail bend starts");
  });
});

describe("the drawing's key and the footer (D-07, D-09)", () => {
  it("the key reads as one sentence, its two colour words marked", () => {
    expect(OVERLAY_KEY.map((p) => p.text).join("")).toBe(
      "Natural dashed · the first change red · the second change blue, on top of the first",
    );
    expect(OVERLAY_KEY.filter((p) => p.tone === 1).map((p) => p.text)).toEqual(["the first change red"]);
    expect(OVERLAY_KEY.filter((p) => p.tone === 2).map((p) => p.text)).toEqual(["the second change blue"]);
  });

  it("the footer's words", () => {
    expect(FOOTER_WORDS).toEqual({
      cancel: "Cancel",
      saveNew: "Use and save as a new blank",
      editCurrent: "Use and edit current blank",
      useNatural: "Use the natural rocker",
    });
  });
});

describe("the DATASHEET's custom rows (D-03)", () => {
  for (const system of UNITS_SYSTEMS) {
    it(`Natural Rocker over Custom Rocker, ${system}`, () => {
      expect(naturalRockerRowLabel(system)).toBe(`Natural Rocker${columnUnitSuffix("mark", system)}`);
      expect(customRockerRowLabel(system)).toBe(`Custom Rocker${columnUnitSuffix("mark", system)}`);
    });
  }

  it("the footnote names the note and asks for a check on the foam", () => {
    expect(customRockerFootnote('-1/4"N18"')).toBe(
      "Natural Rocker is the catalog page's. Custom Rocker is the blank as ordered (-1/4\"N18\") — check it on the foam.",
    );
  });
});

describe("a custom blank's star fits the stars' reader (plan 01's note)", { timeout: 60_000 }, () => {
  it("on every pickable blank, with the longest note four changes can write", () => {
    // The widest note: four changes, each the widest amount and a two-digit bend point.
    const widest: RockerChange[] = [
      { end: "nose", amount: inchesToMm(-1 - 15 / 16), fromTip: inchesToMm(40) },
      { end: "nose", amount: inchesToMm(-1 - 15 / 16), fromTip: inchesToMm(39) },
      { end: "tail", amount: inchesToMm(-1 - 15 / 16), fromTip: inchesToMm(40) },
      { end: "tail", amount: inchesToMm(-1 - 15 / 16), fromTip: inchesToMm(39) },
    ];
    const pickable = readSeedCatalog().filter(isPickable);
    expect(pickable.length).toBe(219);
    for (const record of pickable) {
      const [vendor, name] = blankStarIdentity(record, { changes: widest });
      expect(vendor.length, record.name).toBeLessThanOrEqual(BLANK_TEXT_MAX);
      expect(name.length, record.name).toBeLessThanOrEqual(BLANK_TEXT_MAX);
    }
  });
});

describe("the one drawing's words (quick 261017-ojc)", () => {
  it("tags every line with what it is (D-02, D-03, P-5)", () => {
    expect(FIGURE_TAGS).toEqual({ nat: "NAT", custom: "CUSTOM", board: "BOARD", blank: "BLANK" });
  });

  it("titles the two rails with the page viewer's own words (P-7)", () => {
    expect(BLANK_VIEW_TITLES.thickness).toBe(RAIL_LABEL_TEXTS.deck);
    expect(BLANK_VIEW_TITLES.rocker).toBe(RAIL_LABEL_TEXTS.bottom);
  });

  it("names the phone's Dimensions icon (D-07)", () => {
    expect(DIMENSIONS_LABEL).toBe("Dimensions");
  });

  it("names the drawing: the blank with its rocker, and the board inside it when shown", () => {
    const copy = readSeedCatalog().filter(isPickable)[0];
    const s = { changes: [{ end: "nose" as const, amount: inchesToMm(0.5) }] };
    const off = blankViewName(copy, s, false);
    const on = blankViewName(copy, s, true);
    expect(off).toContain(blankDisplayName(copy, s, { vendor: true }));
    expect(off).not.toContain("board");
    expect(on.startsWith(off)).toBe(true);
    expect(on).toContain("your board drawn inside it");
    expect(blankViewName(copy, undefined, false)).toContain(blankDisplayName(copy, undefined, { vendor: true }));
  });
});

// Phase 22 (D-10, UI-SPEC §F): the note on a plug board, the founder's words of 2026-12-14 pinned exactly.
describe("the note on a board picked on a plug rocker (Phase 22)", () => {
  it("says the bend starts from Natural and names the plug set aside", () => {
    expect(plugSetAsideNote("R-Fish")).toBe("Bends the Natural rocker. R-Fish is set aside.");
    expect(plugSetAsideNote("Reverse Rocker")).toBe("Bends the Natural rocker. Reverse Rocker is set aside.");
  });
});

// The founder, 2026-12-14: "Bend the first-listed plug, worded truthfully" — on a blank with no Natural
// file (D-18) the words name the first-listed file being bent; on every other blank they read as before.
describe("what is bent, named truthfully (Phase 22)", () => {
  it("names the Natural on a blank with one, the first-listed file on a blank without", () => {
    expect(bendSetAsideNote(null, "R-Fish")).toBe("Bends the Natural rocker. R-Fish is set aside.");
    expect(bendSetAsideNote(null, "R-Fish")).toBe(plugSetAsideNote("R-Fish"));
    expect(bendSetAsideNote("R-64 Rocker", "MO6")).toBe("Bends the R-64 Rocker. MO6 is set aside.");
  });

  it("the reset link and the footer button name the same rocker", () => {
    expect(resetRockerLabel(null)).toBe(NATURAL_ROCKER_LABEL);
    expect(resetRockerLabel("R-64 Rocker")).toBe("↺ R-64 Rocker");
    expect(bentRockerUseLabel(null)).toBe(FOOTER_WORDS.useNatural);
    expect(bentRockerUseLabel("HG9")).toBe("Use the HG9");
  });
});

// The founder, 2026-12-18: "these new defaults act as the new natural for these blanks" — where the maker
// named its standard rocker, the note says it bends that rocker and names what is set aside (quick 261218-gxm).
describe("the note when the maker's standard rocker is bent (quick 261218-gxm)", () => {
  it("names the maker's standard and what is set aside", () => {
    expect(makerStandardSetAsideNote("HG9", "Arctic Foam", "Natural")).toBe(
      "Bends HG9, Arctic Foam's standard rocker. Natural is set aside.",
    );
  });

  it("chooses the words by what is bent", () => {
    expect(setAsideNoteFor({ vendor: "Arctic Foam", name: `5'8" SB`, rockerName: "HG9" }, "Natural")).toBe(
      "Bends HG9, Arctic Foam's standard rocker. Natural is set aside.",
    );
    expect(setAsideNoteFor({ vendor: "Arctic Foam", name: `6'0" SB`, rockerName: "MO6" }, "COLE66")).toBe(
      "Bends MO6, Arctic Foam's standard rocker. COLE66 is set aside.",
    );
    // A Natural, and a first-listed file the maker named no standard for, read exactly as before (D-10, D-22).
    expect(setAsideNoteFor({ vendor: "US Blanks", name: `6'4" MF` }, "R-Fish")).toBe("Bends the Natural rocker. R-Fish is set aside.");
    expect(setAsideNoteFor({ vendor: "Arctic Foam", name: `7'8" SB`, rockerName: "HG9" }, "MO6")).toBe("Bends the HG9. MO6 is set aside.");
  });

  it("names the rocker set aside, and its bend when it carries one", () => {
    const natural = { vendor: "Arctic Foam", name: `5'8" SB` };
    expect(setAsideRockerText(natural)).toBe("Natural");
    expect(setAsideRockerText({ ...natural, name: `6'0" SB`, rockerName: "COLE66" })).toBe("COLE66");
    const bend = normalizeSpec({ changes: [{ end: "nose", amount: inchesToMm(-1 / 4), fromTip: inchesToMm(18) }] }, mm(1745));
    expect(setAsideRockerText(natural, bend)).toBe(`Natural -1/4"N18"`);
    expect(setAsideRockerText(natural, { changes: [] })).toBe("Natural");
  });
});
