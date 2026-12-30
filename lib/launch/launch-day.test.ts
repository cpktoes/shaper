import { describe, expect, it } from "vitest";
import { shortDayText } from "./calendar-day";
import { LAUNCH_DAY_COOKIE, NO_LAUNCH_NOTICE, launchDatesOf, launchDayChoice, launchNoticeAt } from "./launch-day";

/**
 * The launch day's one rule (Phase 31, plan 31-03; T-31-20, T-31-21): the three days a launch day gives, and what the
 * site may say at a moment.
 */

/** Everything that is not exactly one real day. */
const REFUSED: readonly unknown[] = [
  undefined,
  null,
  "",
  " ",
  "2027-1-12",
  "2027-01-1",
  "27-01-12",
  "2027/01/12",
  "2027-02-30",
  "2027-02-29",
  "2027-13-01",
  "2027-00-10",
  "2027-01-00",
  " 2027-01-12",
  "2027-01-12 ",
  "2027-01-12\n",
  "2027-01-12T00:00:00Z",
  "2027-01-12 09:00",
  "Jan 12, 2027",
  "January 12, 2027",
  "12-01-2027",
  "2025-12-31",
  "2100-01-01",
  "1",
  "interim",
  20270112,
  new Date("2027-01-12T12:00:00Z"),
];

const at = (text: string) => new Date(text);

describe("the three days a launch day gives", () => {
  it.each([
    ["2027-01-12", "Jan 12, 2027", "Feb 11, 2027", "Mar 12, 2027"],
    ["2027-01-31", "Jan 31, 2027", "Feb 27, 2027", "Mar 31, 2027"],
    ["2027-01-08", "Jan 8, 2027", "Feb 7, 2027", "Mar 8, 2027"],
    ["2028-01-31", "Jan 31, 2028", "Feb 28, 2028", "Mar 30, 2028"],
  ])("%s", (day, launchDay, lastFreeDay, halfPriceDay) => {
    expect(launchDatesOf(day)).toEqual({ launchDay, lastFreeDay, halfPriceDay });
  });

  it.each(REFUSED.map((text) => [text]))("%j gives no days", (text) => {
    expect(launchDatesOf(text)).toBeNull();
  });
});

describe("what the site may say at a moment", () => {
  const DAY = "2027-01-12";
  const DATED = { kind: "dated", day: DAY, dates: launchDatesOf(DAY) };
  const SOON = { kind: "soon", day: DAY };

  it.each([
    ["weeks before", "2026-12-30T18:00:00Z", DATED],
    ["the last second of the day before in California", "2027-01-12T07:59:59Z", DATED],
    ["the first second of launch day in California", "2027-01-12T08:00:00Z", DATED],
    ["the last second of launch day in California", "2027-01-13T07:59:59Z", DATED],
    ["the first second of the day after in California", "2027-01-13T08:00:00Z", SOON],
    ["a month later", "2027-02-12T18:00:00Z", SOON],
  ])("%s", (_name, moment, expected) => {
    expect(launchNoticeAt(DAY, false, at(moment))).toEqual(expected);
  });

  it.each([
    ["the day the clocks go forward", "2027-03-14", "2027-03-15T06:59:59Z", "2027-03-15T07:00:00Z"],
    ["the day the clocks go back", "2027-11-07", "2027-11-08T07:59:59Z", "2027-11-08T08:00:00Z"],
  ])("a launch day on %s turns at California's own midnight", (_name, day, lastSecond, nextSecond) => {
    expect(launchNoticeAt(day, false, at(lastSecond)).kind).toBe("dated");
    expect(launchNoticeAt(day, false, at(nextSecond)).kind).toBe("soon");
  });

  const MOMENTS = ["2027-01-12T07:59:59Z", "2027-01-13T07:59:59Z", "2027-01-13T08:00:00Z", "2027-03-15T07:00:00Z", "2027-11-08T08:00:00Z"].map(at);

  it("plans on is no notice, at every moment and whatever the setting holds", () => {
    for (const setting of [DAY, "2027-03-14", "2027-11-07", "2098-01-01", ...REFUSED]) {
      for (const now of MOMENTS) expect(launchNoticeAt(setting, true, now), `${String(setting)} at ${now.toISOString()}`).toEqual({ kind: "none" });
    }
  });

  it("a missing or mistyped setting is no notice, at every moment, plans on or off", () => {
    for (const setting of REFUSED) {
      for (const now of MOMENTS) {
        for (const plansOn of [false, true]) expect(launchNoticeAt(setting, plansOn, now), String(setting)).toBe(NO_LAUNCH_NOTICE);
      }
    }
  });

  it("the soon notice holds no written day a caller could print", () => {
    const soon = launchNoticeAt(DAY, false, at("2027-01-13T08:00:00Z"));
    expect(Object.keys(soon).sort()).toEqual(["day", "kind"]);
    expect(JSON.stringify(soon)).not.toContain(shortDayText(DAY));
  });

  it("an answer is plain values, so a page can hand it to the browser as it is", () => {
    for (const notice of [NO_LAUNCH_NOTICE, launchNoticeAt(DAY, false, MOMENTS[0]), launchNoticeAt(DAY, false, MOMENTS[2])]) {
      expect(JSON.parse(JSON.stringify(notice))).toEqual(notice);
    }
  });
});

describe("the browser suite's stand-in", () => {
  it("reads its cookie with the setting's own parser", () => {
    expect(launchDayChoice("2027-01-12")).toBe("2027-01-12");
    for (const text of REFUSED) {
      if (typeof text === "string" || text === undefined) expect(launchDayChoice(text), String(text)).toBeNull();
    }
  });

  it("says in its name that it is a stand-in", () => {
    expect(LAUNCH_DAY_COOKIE).toBe("shaper-launch-day-stand-in");
  });
});
