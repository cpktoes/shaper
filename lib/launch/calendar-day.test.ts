import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { lastWholeDayText } from "@/lib/entitlements/founding";
import { LEGAL_DOCUMENTS, isTermsDay, termsEffectiveDay } from "@/lib/legal/documents";
import { addDays, calendarDayOfLongText, longDayText, noonUtc, pacificDayAt, parseCalendarDay, shortDayText } from "./calendar-day";

/** Every day from Nov 1, 2027 to Oct 31, 2028: every month, a new year and the end of a leap February. */
const RUN = Array.from({ length: 366 }, (_, i) => new Date(Date.UTC(2027, 10, 1 + i)).toISOString().slice(0, 10));

describe("parseCalendarDay", () => {
  it.each(["2027-01-12", "2026-01-01", "2099-12-31", "2028-02-29"])("answers a real day as it stands: %s", (day) => {
    expect(parseCalendarDay(day)).toBe(day);
  });

  it.each([
    ["one-figure month", "2027-1-12"],
    ["one-figure day", "2027-01-2"],
    ["a day February does not have", "2027-02-30"],
    ["Feb 29 in a plain year", "2027-02-29"],
    ["a thirteenth month", "2027-13-01"],
    ["month nought", "2027-00-10"],
    ["day nought", "2027-01-00"],
    ["the year before the first", "2025-12-31"],
    ["the year after the last", "2100-01-01"],
    ["a space before", " 2027-01-12"],
    ["a space after", "2027-01-12 "],
    ["a line's end after", "2027-01-12\n"],
    ["a time after", "2027-01-12T00:00:00Z"],
    ["no hyphens", "20270112"],
    ["slashes", "2027/01/12"],
    ["the short form", "Jan 12, 2027"],
    ["an empty text", ""],
    ["a word", "soon"],
    ["a number", 20270112],
    ["a Date", new Date("2027-01-12T12:00:00Z")],
    ["a list holding a day", ["2027-01-12"]],
    ["null", null],
    ["nothing at all", undefined],
  ])("refuses %s", (_what, value) => {
    expect(parseCalendarDay(value)).toBeNull();
  });
});

describe("the two written forms", () => {
  it("are short on the screens and long on the legal pages", () => {
    expect(shortDayText("2027-01-12")).toBe("Jan 12, 2027");
    expect(longDayText("2027-01-12")).toBe("January 12, 2027");
  });

  it("the short one is the early-user rule's own, day by day", () => {
    for (const day of RUN) {
      expect(shortDayText(day), day).toBe(lastWholeDayText(noonUtc(addDays(day, 1)), "UTC"));
    }
  });

  it("the long one is the legal pages' own, and reads back as the same day", () => {
    for (const day of RUN) {
      expect(isTermsDay(longDayText(day)), day).toBe(true);
      expect(calendarDayOfLongText(longDayText(day))).toBe(day);
    }
  });

  it("the live terms page's day reads in and writes out as the page has it", () => {
    const page = readFileSync(fileURLToPath(new URL(`../../${LEGAL_DOCUMENTS.terms.file}`, import.meta.url)), "utf8");
    const written = termsEffectiveDay(page);
    const day = calendarDayOfLongText(written);
    expect(day).not.toBeNull();
    expect(longDayText(day!)).toBe(written);
  });
});

describe("calendarDayOfLongText", () => {
  it("reads the long form", () => {
    expect(calendarDayOfLongText("January 12, 2027")).toBe("2027-01-12");
    expect(calendarDayOfLongText("May 3, 2027")).toBe("2027-05-03");
  });

  it.each([
    ["the short form", "Jan 12, 2027"],
    ["a day that is not real", "February 30, 2027"],
    ["a day with a nought before it", "January 02, 2027"],
    ["a month in small letters", "january 12, 2027"],
    ["a word before", "on January 12, 2027"],
    ["a full stop after", "January 12, 2027."],
    ["a space before", " January 12, 2027"],
    ["a year out of range", "January 12, 2025"],
    ["the stored form", "2027-01-12"],
    ["an empty text", ""],
    ["null", null],
    ["nothing at all", undefined],
  ])("refuses %s", (_what, value) => {
    expect(calendarDayOfLongText(value)).toBeNull();
  });
});

describe("addDays", () => {
  it.each([
    ["2027-01-12", 14, "2027-01-26"],
    ["2027-01-12", 0, "2027-01-12"],
    ["2027-02-27", 2, "2027-03-01"],
    ["2028-02-27", 2, "2028-02-29"],
    ["2028-02-27", 3, "2028-03-01"],
    ["2027-12-25", 14, "2028-01-08"],
    ["2027-01-05", -14, "2026-12-22"],
    ["2027-03-13", 1, "2027-03-14"],
    ["2027-11-07", 1, "2027-11-08"],
  ])("%s and %i days is %s", (day, count, then) => {
    expect(addDays(day, count)).toBe(then);
  });
});

describe("noonUtc", () => {
  it("is that day at 12:00 UTC", () => {
    expect(noonUtc("2027-01-12").toISOString()).toBe("2027-01-12T12:00:00.000Z");
  });
});

describe("a text that is not a day", () => {
  it("is refused with an error by everything that is handed a day, never written as some other day", () => {
    for (const use of [shortDayText, longDayText, noonUtc, (day: string) => addDays(day, 1)]) {
      expect(() => use("2027-02-30")).toThrow(RangeError);
      expect(() => use("[LAUNCH DAY]")).toThrow(RangeError);
    }
  });
});

describe("pacificDayAt", () => {
  it.each([
    // Winter: California is eight hours behind UTC.
    ["2027-01-13T07:59:59Z", "2027-01-12"],
    ["2027-01-13T08:00:00Z", "2027-01-13"],
    // The clocks go forward at 2 am on Mar 14, 2027: that day starts at 08:00 UTC and the next one at 07:00.
    ["2027-03-14T07:59:59Z", "2027-03-13"],
    ["2027-03-14T08:00:00Z", "2027-03-14"],
    ["2027-03-15T06:59:59Z", "2027-03-14"],
    ["2027-03-15T07:00:00Z", "2027-03-15"],
    // They go back at 2 am on Nov 7, 2027: that day starts at 07:00 UTC and the next one at 08:00.
    ["2027-11-07T06:59:59Z", "2027-11-06"],
    ["2027-11-07T07:00:00Z", "2027-11-07"],
    ["2027-11-08T07:59:59Z", "2027-11-07"],
    ["2027-11-08T08:00:00Z", "2027-11-08"],
  ])("at %s it is %s in California", (at, day) => {
    expect(pacificDayAt(new Date(at))).toBe(day);
  });
});

describe("the file itself", () => {
  it("imports nothing", () => {
    const source = readFileSync(fileURLToPath(new URL("./calendar-day.ts", import.meta.url)), "utf8");
    expect(source).not.toMatch(/^\s*import\b|\brequire\(|\bimport\(|\bfrom "/m);
  });
});
