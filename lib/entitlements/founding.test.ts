import { describe, expect, it } from "vitest";
import { planDayText, planLastDayText, planViewOf } from "@/lib/billing/plan-view";
import {
  FREE_MONTHS,
  FREE_MONTH_STRIP_DAYS,
  FREE_MONTH_TIER,
  HALF_PRICE_DAYS,
  foundingDates,
  foundingWindow,
  lastWholeDayText,
  launchForFreeMonthEnd,
  monthsOnUtc,
  type EarlyUserView,
} from "./founding";
import { earlyStanding, entitlementsFor } from "./reader";

/**
 * The one rule for an early user's dates (Phase 30, D-01, D-02, D-13), pinned as sentences about a shaper.
 *
 * Everything an early user is given hangs from one stored moment, the launch moment. These cases hold the two ends
 * worked out from it to the second, the launches that fall on a month's last days, a launch still to come, every value
 * that is not a moment at all, and the one day a sentence may promise something "through" or "by".
 */

const SECOND = 1000;
const DAY = 24 * 60 * 60 * SECOND;

/** An invented launch moment: part-way through a day, as a real one will be. */
const LAUNCH = new Date("2027-01-20T17:00:00.000Z");
const FREE_UNTIL = new Date("2027-02-20T17:00:00.000Z");
const HALF_PRICE_UNTIL = new Date("2027-03-21T17:00:00.000Z");

const from = (moment: Date, ms: number) => new Date(moment.getTime() + ms);

/** Every value that is not a launch moment. Each must read as an account that is not an early user. */
const NOT_A_MOMENT: [string, unknown][] = [
  ["nothing stored (null)", null],
  ["no field at all (undefined)", undefined],
  ["a text that reads like a time", "2027-01-20T17:00:00.000Z"],
  ["an empty text", ""],
  ["a number of milliseconds", LAUNCH.getTime()],
  ["zero", 0],
  ["a Date that is not a time", new Date("not a date")],
  ["a plain object", { getTime: () => LAUNCH.getTime() }],
  ["true", true],
];

describe("the three lengths of time", () => {
  it("the free month is one calendar month, half price can be started for 60 days, and the strip shows in the last 7 days", () => {
    expect(FREE_MONTHS).toBe(1);
    expect(HALF_PRICE_DAYS).toBe(60);
    expect(FREE_MONTH_STRIP_DAYS).toBe(7);
  });
});

describe("foundingDates: every early-user date comes from the launch moment alone (D-13)", () => {
  it("the free month ends one calendar month after the launch moment, to the millisecond, at the same time of day", () => {
    const dates = foundingDates(LAUNCH);
    expect(dates?.launchAt.toISOString()).toBe("2027-01-20T17:00:00.000Z");
    expect(dates?.freeUntil.toISOString()).toBe(FREE_UNTIL.toISOString());
  });

  it("half price can be started until exactly 60 days of 24 hours after the launch moment", () => {
    const dates = foundingDates(LAUNCH);
    expect(dates?.halfPriceUntil.toISOString()).toBe(HALF_PRICE_UNTIL.toISOString());
    expect(dates!.halfPriceUntil.getTime() - LAUNCH.getTime()).toBe(60 * DAY);
  });

  it("keeps the seconds and the milliseconds of the launch moment", () => {
    const dates = foundingDates(new Date("2027-01-20T17:04:05.678Z"));
    expect(dates?.freeUntil.toISOString()).toBe("2027-02-20T17:04:05.678Z");
    expect(dates?.halfPriceUntil.toISOString()).toBe("2027-03-21T17:04:05.678Z");
  });

  it.each([
    ["Jan 31 in a year with a short February: the last day of February, the 28th", "2027-01-31T17:00:00.000Z", "2027-02-28T17:00:00.000Z"],
    ["Jan 31 in a leap year: the last day of February, the 29th", "2028-01-31T17:00:00.000Z", "2028-02-29T17:00:00.000Z"],
    ["Jan 30 in a year with a short February: the 28th too", "2027-01-30T17:00:00.000Z", "2027-02-28T17:00:00.000Z"],
    ["Jan 29 in a leap year: the 29th", "2028-01-29T17:00:00.000Z", "2028-02-29T17:00:00.000Z"],
    ["Feb 28: Mar 28, the same day number, not March's last day", "2027-02-28T17:00:00.000Z", "2027-03-28T17:00:00.000Z"],
    ["Feb 29: Mar 29", "2028-02-29T17:00:00.000Z", "2028-03-29T17:00:00.000Z"],
    ["Mar 31: Apr 30, April's last day", "2027-03-31T17:00:00.000Z", "2027-04-30T17:00:00.000Z"],
    ["Dec 31: Jan 31 of the next year", "2026-12-31T17:00:00.000Z", "2027-01-31T17:00:00.000Z"],
    ["Dec 15: Jan 15 of the next year", "2026-12-15T08:30:00.000Z", "2027-01-15T08:30:00.000Z"],
    ["the first second of a month: the first second of the next", "2027-05-01T00:00:00.000Z", "2027-06-01T00:00:00.000Z"],
    ["the last second of Jan 31: the last second of February", "2027-01-31T23:59:59.000Z", "2027-02-28T23:59:59.000Z"],
  ])("a launch on %s", (_name, launch, freeUntil) => {
    expect(foundingDates(new Date(launch))?.freeUntil.toISOString()).toBe(freeUntil);
  });

  it("the 60 days are days of 24 hours whatever the month: from Dec 31 they end on Mar 1", () => {
    expect(foundingDates(new Date("2026-12-31T17:00:00.000Z"))?.halfPriceUntil.toISOString()).toBe("2027-03-01T17:00:00.000Z");
  });

  it("the free month always ends before the 60 days do", () => {
    for (const launch of ["2027-01-31T17:00:00.000Z", "2027-02-01T00:00:00.000Z", "2027-07-31T12:00:00.000Z", "2026-12-31T23:59:59.000Z"]) {
      const dates = foundingDates(new Date(launch))!;
      expect(dates.freeUntil.getTime(), launch).toBeGreaterThan(dates.launchAt.getTime());
      expect(dates.halfPriceUntil.getTime(), launch).toBeGreaterThan(dates.freeUntil.getTime());
    }
  });

  it("hands back its own copy of the launch moment: changing the answer never changes the record's date", () => {
    const stored = new Date(LAUNCH);
    const dates = foundingDates(stored)!;
    dates.launchAt.setUTCFullYear(1999);
    expect(stored.toISOString()).toBe(LAUNCH.toISOString());
  });

  it.each(NOT_A_MOMENT)("%s is no launch moment: no dates at all", (_name, value) => {
    expect(foundingDates(value as Date)).toBeNull();
  });

  it("a moment so far off that its dates could not be times gives no dates, never a date that is not one", () => {
    expect(foundingDates(new Date(8.64e15))).toBeNull();
  });
});

describe("monthsOnUtc: a number of calendar months on, as Stripe counts a plan's period (plan 30-11, D-24)", () => {
  const on = (iso: string, months: number) => new Date(monthsOnUtc(Date.parse(iso), months)).toISOString();

  it("is the rule the free month's end is worked out by", () => {
    for (let day = 0; day < 366; day += 1) {
      const launch = new Date(Date.UTC(2027, 0, 1 + day, 17, 30, 15, 250));
      expect(monthsOnUtc(launch.getTime(), FREE_MONTHS), launch.toISOString()).toBe(foundingDates(launch)!.freeUntil.getTime());
    }
  });

  it("keeps the day number and the time of day, in UTC", () => {
    expect(on("2027-01-05T17:00:00.000Z", 1)).toBe("2027-02-05T17:00:00.000Z");
    expect(on("2027-01-05T17:00:00.000Z", 12)).toBe("2028-01-05T17:00:00.000Z");
    expect(on("2027-12-15T23:59:59.999Z", 1)).toBe("2028-01-15T23:59:59.999Z");
  });

  it("a day the later month does not have becomes that month's last day", () => {
    for (const day of ["28", "29", "30", "31"]) expect(on(`2027-01-${day}T17:00:00.000Z`, 1)).toBe("2027-02-28T17:00:00.000Z");
    expect(on("2028-01-31T17:00:00.000Z", 1)).toBe("2028-02-29T17:00:00.000Z");
    expect(on("2027-03-31T16:00:00.000Z", 1)).toBe("2027-04-30T16:00:00.000Z");
    expect(on("2028-02-29T08:00:00.000Z", 12)).toBe("2029-02-28T08:00:00.000Z");
  });

  it("so a later start can have an earlier end: the morning of the 29th ends before the evening of the 28th does", () => {
    expect(monthsOnUtc(Date.parse("2027-01-29T08:00:00.000Z"), 1)).toBeLessThan(monthsOnUtc(Date.parse("2027-01-28T17:00:00.000Z"), 1));
  });

  it("a time that is not one gives no time", () => {
    expect(Number.isNaN(monthsOnUtc(Number.NaN, 1))).toBe(true);
  });
});

describe("launchForFreeMonthEnd: the month rule backwards (plan 30-12, D-24)", () => {
  const HOUR = 60 * 60 * SECOND;
  const end = (text: string) => new Date(text);

  it("answers the launch moment whose free month ends exactly then: the same day number and time of day, a month before", () => {
    expect(launchForFreeMonthEnd(FREE_UNTIL)).toEqual(LAUNCH);
    expect(launchForFreeMonthEnd(end("2027-02-05T17:00:00.000Z"))).toEqual(end("2027-01-05T17:00:00.000Z"));
    expect(launchForFreeMonthEnd(end("2027-03-28T12:34:56.789Z"))).toEqual(end("2027-02-28T12:34:56.789Z"));
  });

  it("crosses a year's end", () => {
    expect(launchForFreeMonthEnd(end("2027-01-15T03:20:00.000Z"))).toEqual(end("2026-12-15T03:20:00.000Z"));
    expect(launchForFreeMonthEnd(end("2027-01-31T23:59:59.999Z"))).toEqual(end("2026-12-31T23:59:59.999Z"));
  });

  it.each([
    ["Mar 29, 2027 (February has 28 days)", "2027-03-29T00:00:00.000Z"],
    ["Mar 30, 2027", "2027-03-30T13:20:00.000Z"],
    ["Mar 31, 2027", "2027-03-31T23:59:59.999Z"],
    ["May 31, 2027 (April has 30)", "2027-05-31T09:00:00.000Z"],
    ["Jul 31, 2027", "2027-07-31T09:00:00.000Z"],
    ["Oct 31, 2027", "2027-10-31T09:00:00.000Z"],
    ["Dec 31, 2026 (November has 30)", "2026-12-31T08:20:00.000Z"],
    ["Mar 30, 2028 (a leap year's February has 29)", "2028-03-30T09:00:00.000Z"],
    ["Mar 31, 2028", "2028-03-31T09:00:00.000Z"],
  ])("answers nothing for %s: no launch has that end, because the month before has no such day", (_name, text) => {
    expect(launchForFreeMonthEnd(end(text))).toBeNull();
    // Proved the long way: no launch moment at that time of day, on any day of the two months before, ends then.
    const wanted = end(text).getTime();
    for (let days = 0; days < 70; days += 1) {
      expect(foundingDates(new Date(wanted - days * DAY))?.freeUntil.getTime()).not.toBe(wanted);
    }
  });

  it("the day a leap year's February does have is a launch day: Mar 29, 2028", () => {
    expect(launchForFreeMonthEnd(end("2028-03-29T09:00:00.000Z"))).toEqual(end("2028-02-29T09:00:00.000Z"));
  });

  it("a short month's last day is the end of several launches, and the answer is the one with the same day number", () => {
    const wanted = end("2027-02-28T17:00:00.000Z");
    for (const launch of ["2027-01-28T17:00:00.000Z", "2027-01-29T17:00:00.000Z", "2027-01-30T17:00:00.000Z", "2027-01-31T17:00:00.000Z"]) {
      expect(foundingDates(end(launch))?.freeUntil).toEqual(wanted);
    }
    expect(launchForFreeMonthEnd(wanted)).toEqual(end("2027-01-28T17:00:00.000Z"));
  });

  it("running the month rule on its answer gives the moment back, for every hour of 2027", () => {
    const first = Date.UTC(2027, 0, 1);
    const last = Date.UTC(2028, 0, 1);
    const none: string[] = [];
    let hours = 0;
    for (let time = first; time < last; time += HOUR) {
      hours += 1;
      const launch = launchForFreeMonthEnd(new Date(time));
      if (launch === null) {
        none.push(new Date(time).toISOString().slice(0, 10));
        continue;
      }
      expect(foundingDates(launch)?.freeUntil.getTime(), new Date(time).toISOString()).toBe(time);
      expect(monthsOnUtc(launch.getTime(), FREE_MONTHS)).toBe(time);
      expect(launch.getTime()).toBeLessThan(time);
    }
    expect(hours).toBe(365 * 24);
    // The only hours with no launch are the seven days of 2027 that the month before does not have.
    expect([...new Set(none)]).toEqual(["2027-03-29", "2027-03-30", "2027-03-31", "2027-05-31", "2027-07-31", "2027-10-31", "2027-12-31"]);
    expect(none).toHaveLength(7 * 24);
  });

  it("and at a time of day with seconds and milliseconds in it", () => {
    for (let day = 0; day < 365; day += 1) {
      const time = Date.UTC(2027, 0, 1 + day, 21, 50, 20, 500);
      const launch = launchForFreeMonthEnd(new Date(time));
      if (launch !== null) expect(foundingDates(launch)?.freeUntil.getTime()).toBe(time);
    }
  });

  it("an account launched at its answer is in its free month up to that moment, and not at it", () => {
    const wanted = end("2027-02-10T21:50:20.500Z");
    const launch = launchForFreeMonthEnd(wanted);
    expect(foundingWindow(launch, from(wanted, -1)).freeMonthOpen).toBe(true);
    expect(foundingWindow(launch, wanted).freeMonthOpen).toBe(false);
    // Half price can still be started for weeks after it.
    expect(foundingWindow(launch, wanted).halfPriceOpen).toBe(true);
  });

  it.each(NOT_A_MOMENT)("answers nothing for %s", (_name, value) => {
    expect(launchForFreeMonthEnd(value as Date)).toBeNull();
  });

  it("answers nothing for a moment so far off that no launch moment could be a time, and never throws", () => {
    expect(launchForFreeMonthEnd(new Date(-8.64e15))).toBeNull();
    expect(() => launchForFreeMonthEnd(new Date(8.64e15))).not.toThrow();
  });
});

describe("the plan the free month gives", () => {
  it("is the lower paid plan, and the one the reader and Your plan put an early user on in the free month", () => {
    expect(FREE_MONTH_TIER).toBe("low");
    const record = { grantTier: null, grantEndsAt: null, foundingLaunchAt: LAUNCH };
    const now = from(LAUNCH, DAY);
    expect(entitlementsFor({ record, mode: "on", signedIn: true, view: null, now }).tier).toBe(FREE_MONTH_TIER);
    expect(planViewOf(null, null, now, earlyStanding(record, now))).toMatchObject({ kind: "free-month", tier: FREE_MONTH_TIER });
  });
});

describe("foundingWindow: which of the two windows is open at a moment", () => {
  it("at the launch moment itself both windows open", () => {
    expect(foundingWindow(LAUNCH, LAUNCH)).toMatchObject({ early: true, freeMonthOpen: true, halfPriceOpen: true });
  });

  it("one second before the launch moment the account holds the mark and neither window is open", () => {
    const window = foundingWindow(LAUNCH, from(LAUNCH, -SECOND));
    expect(window).toMatchObject({ early: true, freeMonthOpen: false, halfPriceOpen: false });
    expect(window.dates?.freeUntil.toISOString()).toBe(FREE_UNTIL.toISOString());
  });

  it("a launch a year off opens nothing today", () => {
    expect(foundingWindow(from(LAUNCH, 365 * DAY), LAUNCH)).toMatchObject({ early: true, freeMonthOpen: false, halfPriceOpen: false });
  });

  it("one second before the free month's end it is open; at the end moment it is closed, and half price is still open", () => {
    expect(foundingWindow(LAUNCH, from(FREE_UNTIL, -SECOND))).toMatchObject({ freeMonthOpen: true, halfPriceOpen: true });
    expect(foundingWindow(LAUNCH, FREE_UNTIL)).toMatchObject({ early: true, freeMonthOpen: false, halfPriceOpen: true });
    expect(foundingWindow(LAUNCH, from(FREE_UNTIL, SECOND))).toMatchObject({ freeMonthOpen: false, halfPriceOpen: true });
  });

  it("the free month's end is held to the millisecond", () => {
    expect(foundingWindow(LAUNCH, from(FREE_UNTIL, -1)).freeMonthOpen).toBe(true);
    expect(foundingWindow(LAUNCH, FREE_UNTIL).freeMonthOpen).toBe(false);
  });

  it("one second before the 60 days' end half price is open; at the end moment it is closed", () => {
    expect(foundingWindow(LAUNCH, from(HALF_PRICE_UNTIL, -SECOND))).toMatchObject({ early: true, freeMonthOpen: false, halfPriceOpen: true });
    expect(foundingWindow(LAUNCH, from(HALF_PRICE_UNTIL, -1)).halfPriceOpen).toBe(true);
    expect(foundingWindow(LAUNCH, HALF_PRICE_UNTIL)).toMatchObject({ early: true, freeMonthOpen: false, halfPriceOpen: false });
    expect(foundingWindow(LAUNCH, from(HALF_PRICE_UNTIL, SECOND)).halfPriceOpen).toBe(false);
  });

  it("years later the account is still an early user by its mark, with both windows long closed and the same dates", () => {
    const window = foundingWindow(LAUNCH, from(LAUNCH, 3 * 365 * DAY));
    expect(window).toMatchObject({ early: true, freeMonthOpen: false, halfPriceOpen: false });
    expect(window.dates?.halfPriceUntil.toISOString()).toBe(HALF_PRICE_UNTIL.toISOString());
  });

  it("the dates it hands back are foundingDates' own", () => {
    expect(foundingWindow(LAUNCH, LAUNCH).dates).toEqual(foundingDates(LAUNCH));
  });

  it.each(NOT_A_MOMENT)("%s is not an early user: no window and no dates, and never a throw", (_name, value) => {
    for (const now of [from(LAUNCH, -DAY), LAUNCH, from(LAUNCH, 10 * DAY), from(LAUNCH, 400 * DAY)]) {
      expect(foundingWindow(value as Date, now)).toEqual({ early: false, freeMonthOpen: false, halfPriceOpen: false, dates: null });
    }
  });

  it("a time to ask at that is not a time opens nothing", () => {
    expect(foundingWindow(LAUNCH, new Date("not a date"))).toMatchObject({ early: true, freeMonthOpen: false, halfPriceOpen: false });
  });
});

describe("lastWholeDayText: the day a shaper is promised something through or by (D-13)", () => {
  const LA = "America/Los_Angeles";

  it("an instant at 09:00 gives the day before", () => {
    // 09:00 on Feb 20 in Los Angeles: Feb 20 is partly gone, so the last day that is theirs whole is Feb 19.
    expect(lastWholeDayText("2027-02-20T17:00:00.000Z", LA)).toBe("Feb 19, 2027");
  });

  it("an instant at local midnight gives the day before: the day that starts at that moment is not theirs at all", () => {
    expect(lastWholeDayText("2027-02-20T08:00:00.000Z", LA)).toBe("Feb 19, 2027");
  });

  it("an instant at 23:59 gives the day before, though almost the whole day is theirs", () => {
    expect(lastWholeDayText("2027-02-21T07:59:00.000Z", LA)).toBe("Feb 19, 2027");
  });

  it("two time zones either side of the date line give their own days for the same instant", () => {
    // 17:00 UTC on Feb 20 is 09:00 on Feb 20 in Los Angeles and 06:00 on Feb 21 in Auckland.
    const instant = "2027-02-20T17:00:00.000Z";
    expect(lastWholeDayText(instant, LA)).toBe("Feb 19, 2027");
    expect(lastWholeDayText(instant, "Pacific/Auckland")).toBe("Feb 20, 2027");
    expect(lastWholeDayText(instant, "Pacific/Honolulu")).toBe("Feb 19, 2027");
    expect(lastWholeDayText(instant, "UTC")).toBe("Feb 19, 2027");
  });

  it("the day before the first of a month is the last day of the month before, and of the year before", () => {
    expect(lastWholeDayText("2027-03-01T17:00:00.000Z", LA)).toBe("Feb 28, 2027");
    expect(lastWholeDayText("2028-03-01T17:00:00.000Z", LA)).toBe("Feb 29, 2028");
    expect(lastWholeDayText("2027-01-01T17:00:00.000Z", LA)).toBe("Dec 31, 2026");
  });

  it("a clock change never moves the day: the day before the morning the clocks go forward, and back", () => {
    // Los Angeles: clocks go forward on Mar 14, 2027 and back on Nov 7, 2027.
    expect(lastWholeDayText("2027-03-14T07:30:00.000Z", LA)).toBe("Mar 12, 2027");
    expect(lastWholeDayText("2027-03-14T17:00:00.000Z", LA)).toBe("Mar 13, 2027");
    expect(lastWholeDayText("2027-03-15T06:59:00.000Z", LA)).toBe("Mar 13, 2027");
    expect(lastWholeDayText("2027-11-07T17:00:00.000Z", LA)).toBe("Nov 6, 2027");
    expect(lastWholeDayText("2027-11-08T07:59:00.000Z", LA)).toBe("Nov 6, 2027");
  });

  it("is written exactly as planDayText writes a day: the day before, in the form of a renewal day", () => {
    for (const timeZone of [LA, "Pacific/Auckland", "Europe/London", "UTC"]) {
      for (const instant of ["2027-02-20T17:00:00.000Z", "2027-03-21T17:00:00.000Z", "2027-01-01T00:30:00.000Z", "2027-06-30T23:59:59.000Z"]) {
        const said = lastWholeDayText(instant, timeZone);
        // Away from a clock change, the day before is the day of the instant 24 hours earlier.
        expect(said, `${instant} ${timeZone}`).toBe(planDayText(new Date(new Date(instant).getTime() - DAY), timeZone));
        expect(said, `${instant} ${timeZone}`).toMatch(/^[A-Z][a-z]{2} \d{1,2}, \d{4}$/);
      }
    }
  });

  it("is not planLastDayText's rule: that one names the day the thing stops on, which is only partly theirs", () => {
    const instant = "2027-02-20T17:00:00.000Z";
    expect(planLastDayText(instant, LA)).toBe("Feb 20, 2027");
    expect(lastWholeDayText(instant, LA)).toBe("Feb 19, 2027");
  });

  it("takes a Date as well as a text, and gives the same day", () => {
    expect(lastWholeDayText(new Date("2027-02-20T17:00:00.000Z"), LA)).toBe("Feb 19, 2027");
  });

  it("an early user's two promised days, from one launch moment: through Feb 19 for the free month, by Mar 20 for half price", () => {
    const dates = foundingDates(LAUNCH)!;
    expect(lastWholeDayText(dates.freeUntil, LA)).toBe("Feb 19, 2027");
    expect(lastWholeDayText(dates.halfPriceUntil, LA)).toBe("Mar 20, 2027");
  });

  it("with no time zone, or one the browser does not know, it is the browser's own day and still a day", () => {
    expect(lastWholeDayText("2027-02-20T17:00:00.000Z")).toMatch(/^Feb (19|20), 2027$/);
    expect(lastWholeDayText("2027-02-20T17:00:00.000Z", "Not/AZone")).toBe(lastWholeDayText("2027-02-20T17:00:00.000Z"));
  });

  it("nothing, and a text that is not a time, give no day", () => {
    expect(lastWholeDayText(null, LA)).toBeNull();
    expect(lastWholeDayText("not a date", LA)).toBeNull();
    expect(lastWholeDayText("", LA)).toBeNull();
    expect(lastWholeDayText(new Date("not a date"), LA)).toBeNull();
  });
});

describe("EarlyUserView: what a page is handed about an early user", () => {
  it("is plain values: two text instants or null, and each paid plan's price in cents by the month and the year, or null", () => {
    const offered: EarlyUserView = {
      freeUntil: FREE_UNTIL.toISOString(),
      halfPriceUntil: HALF_PRICE_UNTIL.toISOString(),
      cents: { low: { month: 1, year: 2 }, high: { month: 3, year: 4 } },
    };
    const past: EarlyUserView = { freeUntil: null, halfPriceUntil: null, cents: null };
    expect(JSON.parse(JSON.stringify(offered))).toEqual(offered);
    expect(JSON.parse(JSON.stringify(past))).toEqual(past);
  });
});
