import { describe, expect, it } from "vitest";
import {
  capHeightMm,
  fitWithEllipsis,
  missingGlyphs,
  tabularTextWidthMm,
  textWidthMm,
  wrapAtSpaces,
  wrapStyledRuns,
  wrapToWidth,
} from "./sheet-text";
import type { SheetWeight } from "./sheet-page";

const WEIGHTS: SheetWeight[] = [400, 500, 700, 800];

describe("textWidthMm", () => {
  it("an empty string is 0 wide", () => {
    for (const weight of WEIGHTS) expect(textWidthMm("", 10, weight)).toBe(0);
  });

  it("scales exactly with the type size", () => {
    for (const weight of WEIGHTS) {
      const small = textWidthMm("Shaper Reference 8'2\"", 8, weight);
      const big = textWidthMm("Shaper Reference 8'2\"", 16, weight);
      expect(big / small).toBeCloseTo(2, 10);
    }
  });

  it("tracking adds (n - 1) letter-spacings", () => {
    const plain = textWidthMm("SHAPING DATA", 10, 800);
    const tracked = textWidthMm("SHAPING DATA", 10, 800, 0.15);
    const spacingMm = textWidthMm("M", 10, 800) * 0 + ((10 * 0.15) / 72) * 25.4;
    expect(tracked - plain).toBeCloseTo(11 * spacingMm, 9);
  });

  it("a bolder weight is never narrower than a lighter one", () => {
    const text = "Thruster · from the fins screen";
    expect(textWidthMm(text, 10, 700)).toBeGreaterThan(textWidthMm(text, 10, 400));
    expect(textWidthMm(text, 10, 800)).toBeGreaterThan(textWidthMm(text, 10, 700));
  });
});

describe("missingGlyphs", () => {
  it("the fractions, approx and arrow the fin notes use are in all four weights", () => {
    for (const weight of WEIGHTS) expect(missingGlyphs("⅛ ≈ →", weight)).toEqual([]);
  });

  it("a character outside the font is reported once", () => {
    expect(missingGlyphs("Board 日本 日", 400)).toEqual(["日", "本"]);
  });

  it("plain board words are all present", () => {
    for (const weight of WEIGHTS) expect(missingGlyphs("Unnamed board 188.0 · 51.4 · 6.7 cm · 34.0 L", weight)).toEqual([]);
  });
});

describe("fitWithEllipsis and wrapToWidth", () => {
  it("text that fits comes back whole", () => {
    expect(fitWithEllipsis("Mini", 100, 10, 700)).toBe("Mini");
  });

  it("text that does not fit ends in an ellipsis and then fits", () => {
    const cut = fitWithEllipsis("A very long board name that runs on and on", 30, 10, 700);
    expect(cut.endsWith("…")).toBe(true);
    expect(textWidthMm(cut, 10, 700)).toBeLessThanOrEqual(30);
  });

  it("wrapped lines never run wider than the box", () => {
    const lines = wrapToWidth("one two three four five six seven eight nine ten eleven twelve", 25, 10, 400);
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) expect(textWidthMm(line, 10, 400)).toBeLessThanOrEqual(25);
    expect(lines.join(" ")).toBe("one two three four five six seven eight nine ten eleven twelve");
  });

  it("an empty string wraps to no lines", () => {
    expect(wrapToWidth("", 25, 10, 400)).toEqual([]);
  });
});

describe("wrapAtSpaces", () => {
  const SIZE = 9.626;

  it("an empty string gives no lines, and a line that fits comes back whole", () => {
    expect(wrapAtSpaces("", 50, SIZE, 400)).toEqual([]);
    expect(wrapAtSpaces("Pick a blank", 50, SIZE, 400)).toEqual(["Pick a blank"]);
  });

  it("breaks at ordinary spaces so no line is wider than the room, and the words come back unchanged", () => {
    const text = 'At the center, at 1/8" a pass — your Planer Max Depth.';
    const room = 40;
    const lines = wrapAtSpaces(text, room, SIZE, 400);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join(" ")).toBe(text);
    for (const line of lines) expect(textWidthMm(line, SIZE, 400)).toBeLessThanOrEqual(room);
  });

  it('never breaks inside a figure: 23 1/2", 59.7 cm and 6 mm each stay on one line', () => {
    for (const figure of ['23 1/2"', "59.7 cm", "6 mm"]) {
      const text = `Thinning starts from the tip: nose 12", tail ${figure}.`;
      // Every room from barely wider than the figure up to the whole sentence: the figure is never split.
      const whole = textWidthMm(text, SIZE, 400);
      for (let room = textWidthMm(`${figure}.`, SIZE, 400); room < whole; room += 0.7) {
        const lines = wrapAtSpaces(text, room, SIZE, 400);
        expect(lines.some((line) => line.includes(figure)), `${figure} at room ${room.toFixed(1)}: ${JSON.stringify(lines)}`).toBe(true);
        expect(lines.join(" ")).toBe(text);
      }
    }
  });

  it("a word wider than the room stays whole on a line of its own, never cut", () => {
    const lines = wrapAtSpaces("a Supercalifragilisticexpialidocious b", 10, SIZE, 400);
    expect(lines).toEqual(["a", "Supercalifragilisticexpialidocious", "b"]);
  });
});

describe("capHeightMm", () => {
  it("is a sensible share of the type size", () => {
    // Inter's capitals stand about 0.73 em tall: 10 pt is 3.527 mm of em.
    const ratio = capHeightMm(10, 400) / ((10 / 72) * 25.4);
    expect(ratio).toBeGreaterThan(0.7);
    expect(ratio).toBeLessThan(0.76);
  });
});

describe("tabularTextWidthMm", () => {
  it("sets every digit as wide as the weight's widest, and every other letter as it is", () => {
    for (const weight of WEIGHTS) {
      const eight = tabularTextWidthMm("8", 10, weight);
      for (const digit of "0123456789") expect(tabularTextWidthMm(digit, 10, weight)).toBeCloseTo(eight, 12);
      // The widest digit is at least as wide as the narrowest proportional one ("1"), and no digit is narrower than any proportional digit.
      expect(eight).toBeGreaterThanOrEqual(textWidthMm("1", 10, weight));
      for (const digit of "0123456789") expect(eight).toBeGreaterThanOrEqual(textWidthMm(digit, 10, weight) - 1e-12);
      expect(tabularTextWidthMm("Tail ·—\"/", 10, weight)).toBeCloseTo(textWidthMm("Tail ·—\"/", 10, weight), 12);
    }
  });
});

describe("wrapStyledRuns", () => {
  const runs = [
    { text: "Center: Deep Single Concave.", weight: 700 as const },
    { text: "Pencil the edge at Off Rail from Start to End. Check the gap every 6\" and 23 1/2\" in from the tail, 59.7 cm and 6 mm.", weight: 400 as const },
  ];

  it("gives back the words unchanged, in order, whatever the width", () => {
    const words = runs.map((run) => run.text).join(" ");
    for (const width of [30, 60, 120, 400]) {
      const lines = wrapStyledRuns(runs, width, 9);
      expect(lines.map((line) => line.segments.map((s) => s.text).join(" ")).join(" ")).toBe(words);
    }
  });

  it("never sets a line wider than the room, except one unbreakable word alone on its line", () => {
    for (const width of [40, 60, 90, 150]) {
      for (const line of wrapStyledRuns(runs, width, 9)) {
        const count = line.segments.reduce((sum, s) => sum + s.text.split(" ").length, 0);
        if (count > 1) expect(line.widthMm).toBeLessThanOrEqual(width + 1e-9);
      }
    }
  });

  it("starts each stretch where the one before it ends, a space between, the heading in bold and the words regular", () => {
    const [first] = wrapStyledRuns(runs, 400, 9);
    expect(first.segments.map((s) => s.weight)).toEqual([700, 400]);
    expect(first.segments[0].offsetMm).toBe(0);
    const headEnd = textWidthMm(first.segments[0].text, 9, 700);
    expect(first.segments[1].offsetMm).toBeCloseTo(headEnd + textWidthMm(" ", 9, 400), 9);
    expect(first.widthMm).toBeCloseTo(first.segments[1].offsetMm + textWidthMm(first.segments[1].text, 9, 400), 9);
  });

  it("never breaks a figure: a number and its fraction or its unit stay on one line", () => {
    let checked = 0;
    for (let width = 20; width < 200; width += 3) {
      const lines = wrapStyledRuns(runs, width, 9).map((line) => line.segments.map((s) => s.text).join(" "));
      lines.slice(0, -1).forEach((line, i) => {
        const next = lines[i + 1];
        expect(line.endsWith(" 23") && next.startsWith("1/2"), `23 1/2" split at width ${width}`).toBe(false);
        expect(line.endsWith(" 59.7") && next.startsWith("cm"), `59.7 cm split at width ${width}`).toBe(false);
        expect(line.endsWith(" 6") && next.startsWith("mm"), `6 mm split at width ${width}`).toBe(false);
        checked += 1;
      });
    }
    expect(checked, "line breaks checked (non-vacuity)").toBeGreaterThan(50);
  });

  it("an empty paragraph gives no lines", () => {
    expect(wrapStyledRuns([{ text: "", weight: 400 }], 100, 9)).toEqual([]);
  });
});
