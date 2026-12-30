import { describe, expect, it } from "vitest";
import { foundingDates } from "@/lib/entitlements/founding";
import { CHECKOUT_MAKING_MS, CHECKOUT_OPEN_MINUTES } from "./checkout";
import { FIRST_PAYMENT_LEAD_MS, anchorFitsFirstPeriod, firstPaymentLaterAt, firstPaymentSeconds } from "./first-payment";

/**
 * When a plan bought in the free month is first paid for (Phase 30, plan 30-11; D-24), as rules with no Stripe and no
 * clock: how far off the free month's end must be, how the moment is rounded for Stripe, and the few days a month on
 * which Stripe would refuse the date.
 */

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Launch day: Jan 5, 2027 at 9:00 AM Pacific. */
const LAUNCH = new Date("2027-01-05T17:00:00.000Z");
const ENDS = foundingDates(LAUNCH)!.freeUntil;

/** How long a payment page can stay open after the press, with the moment the server takes to make it. */
const OPEN_MS = CHECKOUT_OPEN_MINUTES * MINUTE + CHECKOUT_MAKING_MS;

describe("the lead: how far off the free month's end must be for the first payment to wait for it", () => {
  it("is two hours", () => {
    expect(FIRST_PAYMENT_LEAD_MS).toBe(2 * HOUR);
  });

  it("is longer than a payment page can stay open, so a first payment's moment can never be past while its page is open", () => {
    expect(CHECKOUT_OPEN_MINUTES).toBe(31);
    expect(CHECKOUT_OPEN_MINUTES * MINUTE).toBeLessThan(FIRST_PAYMENT_LEAD_MS);
    expect(OPEN_MS).toBeLessThan(FIRST_PAYMENT_LEAD_MS);
    // And the moment the server allows itself is a short one.
    expect(CHECKOUT_MAKING_MS).toBeGreaterThan(0);
    expect(CHECKOUT_MAKING_MS).toBeLessThanOrEqual(5 * MINUTE);
  });

  it.each([
    ["ten days into the free month", ENDS.getTime() - 21 * DAY, true],
    ["two hours and one second before its end", ENDS.getTime() - 2 * HOUR - SECOND, true],
    ["two hours before its end, to the millisecond", ENDS.getTime() - 2 * HOUR, true],
    ["one millisecond under two hours", ENDS.getTime() - 2 * HOUR + 1, false],
    ["one second under two hours", ENDS.getTime() - 2 * HOUR + SECOND, false],
    ["one minute before its end", ENDS.getTime() - MINUTE, false],
    ["at its end", ENDS.getTime(), false],
    ["a day after its end", ENDS.getTime() + DAY, false],
  ])("%s", (_name, nowMs, waits) => {
    expect(firstPaymentLaterAt(ENDS, nowMs)).toEqual(waits ? ENDS : null);
    // The page is handed the same moment as text, and decides alike.
    expect(firstPaymentLaterAt(ENDS.toISOString(), nowMs)).toEqual(waits ? ENDS : null);
  });

  it("no free month, or a value that is not a time: the plan is charged at the purchase", () => {
    const now = LAUNCH.getTime();
    for (const ends of [null, undefined, "", "soon", new Date(Number.NaN), 0, {}, ENDS.getTime()]) {
      expect(firstPaymentLaterAt(ends as never, now), String(ends)).toBeNull();
    }
    for (const nowMs of [Number.NaN, undefined, null, "now", ENDS]) expect(firstPaymentLaterAt(ENDS, nowMs as never), String(nowMs)).toBeNull();
  });

  it("the moment it answers is the free month's end itself, and a new Date each time", () => {
    const first = firstPaymentLaterAt(ENDS, LAUNCH.getTime())!;
    expect(first.getTime()).toBe(ENDS.getTime());
    expect(first).not.toBe(ENDS);
  });
});

describe("the moment Stripe is told, in whole seconds", () => {
  it("a moment on the second is that second", () => {
    expect(firstPaymentSeconds(ENDS)).toBe(ENDS.getTime() / SECOND);
  });

  it.each([1, 400, 999])("a free month ending %i milliseconds past a second is sent as the next second: never before the free month's end", (ms) => {
    const moment = new Date(ENDS.getTime() + ms);
    expect(firstPaymentSeconds(moment)).toBe(ENDS.getTime() / SECOND + 1);
    expect(firstPaymentSeconds(moment) * SECOND).toBeGreaterThanOrEqual(moment.getTime());
    expect(firstPaymentSeconds(moment) * SECOND - moment.getTime()).toBeLessThan(SECOND);
  });
});

describe("a date Stripe would refuse: the first payment must fall inside the plan's first billing period", () => {
  /** A month on from a moment, worked out the long way: the same day number and time of day, or the month's last day. */
  function aMonthOn(ms: number): number {
    const from = new Date(ms);
    const year = from.getUTCFullYear() + (from.getUTCMonth() === 11 ? 1 : 0);
    const month = (from.getUTCMonth() + 1) % 12;
    const daysInIt = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    return Date.UTC(year, month, Math.min(from.getUTCDate(), daysInIt), from.getUTCHours(), from.getUTCMinutes(), from.getUTCSeconds(), from.getUTCMilliseconds());
  }

  /** The slow answer: every minute the payment page could be finished in gives a first period that reaches the moment. */
  function fitsEveryMinute(anchor: Date, pressedMs: number): boolean {
    for (let ms = pressedMs; ms <= pressedMs + OPEN_MS; ms += MINUTE) if (aMonthOn(ms) < anchor.getTime()) return false;
    return aMonthOn(pressedMs + OPEN_MS) >= anchor.getTime();
  }

  const launchOn = (iso: string) => {
    const launch = new Date(iso);
    return { launch, ends: foundingDates(launch)!.freeUntil };
  };
  /** Each hour of a free month in which the first payment waits, at the launch's own minute and at a minute of its own. */
  function* pressesIn(launch: Date, ends: Date): Generator<number> {
    for (let ms = launch.getTime(); ms <= ends.getTime() - FIRST_PAYMENT_LEAD_MS; ms += HOUR) {
      yield ms;
      yield ms + 23 * MINUTE;
    }
  }

  it("the long way agrees with itself: a month on from Jan 31 is the last day of February", () => {
    expect(new Date(aMonthOn(Date.UTC(2027, 0, 31, 17))).toISOString()).toBe("2027-02-28T17:00:00.000Z");
    expect(new Date(aMonthOn(Date.UTC(2027, 0, 5, 17))).toISOString()).toBe(ENDS.toISOString());
    expect(new Date(aMonthOn(Date.UTC(2026, 11, 31, 8))).toISOString()).toBe("2027-01-31T08:00:00.000Z");
  });

  it.each(["2027-01-27T17:00:00.000Z", "2027-01-31T17:00:00.000Z", "2027-01-05T17:00:00.000Z", "2027-02-28T17:00:00.000Z", "2027-03-31T16:00:00.000Z"])(
    "launched %s: every purchase by the month fits, at each hour of the free month",
    (iso) => {
      const { launch, ends } = launchOn(iso);
      let asked = 0;
      for (const pressed of pressesIn(launch, ends)) {
        expect(anchorFitsFirstPeriod(ends, "month", pressed, OPEN_MS), new Date(pressed).toISOString()).toBe(true);
        asked += 1;
      }
      expect(asked).toBeGreaterThan(1200);
    },
  );

  it.each([
    ["2027-01-28T17:00:00.000Z", ["2027-01-29", "2027-01-30", "2027-01-31"]],
    ["2027-01-29T17:00:00.000Z", ["2027-01-30", "2027-01-31"]],
    ["2027-01-30T17:00:00.000Z", ["2027-01-31"]],
    // The 30th of a month of 31 days that a month of 30 days follows.
    ["2027-03-30T16:00:00.000Z", ["2027-03-31"]],
    ["2027-05-30T16:00:00.000Z", ["2027-05-31"]],
  ] as const)("launched %s: by the month does not fit on a later day of that month before the launch's hour, and fits one minute after it", (iso, laterDays) => {
    const { launch, ends } = launchOn(iso);
    const hour = launch.getUTCHours();
    for (const day of laterDays) {
      const atHour = Date.parse(`${day}T${String(hour).padStart(2, "0")}:00:00.000Z`);
      // Before the hour: the first period would end before the free month does.
      for (const before of [atHour - MINUTE, atHour - HOUR, atHour - 10 * HOUR, Date.parse(`${day}T00:00:00.000Z`)]) {
        expect(anchorFitsFirstPeriod(ends, "month", before, OPEN_MS), new Date(before).toISOString()).toBe(false);
      }
      // One minute after it, and for the rest of that day until a payment page could run past midnight.
      for (const after of [atHour + MINUTE, atHour + HOUR, Date.parse(`${day}T23:00:00.000Z`)]) {
        expect(anchorFitsFirstPeriod(ends, "month", after, OPEN_MS), new Date(after).toISOString()).toBe(true);
      }
    }
    // In the month after, every purchase fits again.
    const nextMonth = Date.UTC(launch.getUTCFullYear(), launch.getUTCMonth() + 1, 1, 0, 0, 0);
    for (let pressed = nextMonth; pressed <= ends.getTime() - FIRST_PAYMENT_LEAD_MS; pressed += 5 * HOUR) {
      expect(anchorFitsFirstPeriod(ends, "month", pressed, OPEN_MS), new Date(pressed).toISOString()).toBe(true);
    }
  });

  it("the whole time a payment page can stay open is covered: a press whose page could be finished after midnight is judged by the day after too", () => {
    const { ends } = launchOn("2027-01-28T17:00:00.000Z");
    // On launch day itself, after the launch's hour: a page finished that evening fits, one finished after midnight would not.
    expect(anchorFitsFirstPeriod(ends, "month", Date.parse("2027-01-28T22:00:00.000Z"), OPEN_MS)).toBe(true);
    expect(anchorFitsFirstPeriod(ends, "month", Date.parse("2027-01-28T23:40:00.000Z"), OPEN_MS)).toBe(false);
    // With a page that closes at once, the same press fits.
    expect(anchorFitsFirstPeriod(ends, "month", Date.parse("2027-01-28T23:40:00.000Z"), 0)).toBe(true);
    // A press 20 minutes before the hour on a later day: the page could be finished before the hour.
    expect(anchorFitsFirstPeriod(ends, "month", Date.parse("2027-01-29T16:40:00.000Z"), OPEN_MS)).toBe(false);
  });

  it.each(["2027-01-27T17:00:00.000Z", "2027-01-28T17:00:00.000Z", "2027-01-29T17:00:00.000Z", "2027-01-30T17:00:00.000Z", "2027-01-31T17:00:00.000Z", "2027-03-30T16:00:00.000Z"])(
    "launched %s: the quick answer is the slow one's, at each hour of the free month",
    (iso) => {
      const { launch, ends } = launchOn(iso);
      let refused = 0;
      for (const pressed of pressesIn(launch, ends)) {
        const fits = anchorFitsFirstPeriod(ends, "month", pressed, OPEN_MS);
        expect(fits, new Date(pressed).toISOString()).toBe(fitsEveryMinute(ends, pressed));
        if (!fits) refused += 1;
      }
      // Only the launches on the 28th, 29th and 30th ever meet a refusal.
      expect(refused > 0).toBe(!/-(27|31)T/.test(iso));
    },
  );

  it.each(["2027-01-27T17:00:00.000Z", "2027-01-28T17:00:00.000Z", "2027-01-29T17:00:00.000Z", "2027-01-30T17:00:00.000Z", "2027-01-31T17:00:00.000Z", "2028-01-30T17:00:00.000Z"])(
    "launched %s: by the year always fits",
    (iso) => {
      const { launch, ends } = launchOn(iso);
      for (const pressed of pressesIn(launch, ends)) expect(anchorFitsFirstPeriod(ends, "year", pressed, OPEN_MS), new Date(pressed).toISOString()).toBe(true);
    },
  );

  it("a moment rounded up for Stripe is the moment judged", () => {
    const { ends } = launchOn("2027-01-28T17:00:00.400Z");
    const sameSecond = Date.parse("2027-01-29T17:00:00.000Z");
    // The free month ends 400 ms past the second, so Stripe is told the next second: a page finished on the second
    // before it would have a first period ending one second short.
    expect(anchorFitsFirstPeriod(ends, "month", sameSecond, 0)).toBe(false);
    expect(anchorFitsFirstPeriod(ends, "month", sameSecond + SECOND, 0)).toBe(true);
  });

  it("anything that is not a time, a period or a length of time fits nothing: nothing is ever sold on a guess", () => {
    const pressed = LAUNCH.getTime() + DAY;
    expect(anchorFitsFirstPeriod(ENDS, "month", pressed, OPEN_MS)).toBe(true);
    expect(anchorFitsFirstPeriod(new Date(Number.NaN), "month", pressed, OPEN_MS)).toBe(false);
    expect(anchorFitsFirstPeriod(null as never, "month", pressed, OPEN_MS)).toBe(false);
    expect(anchorFitsFirstPeriod(ENDS, "week" as never, pressed, OPEN_MS)).toBe(false);
    expect(anchorFitsFirstPeriod(ENDS, "month", Number.NaN, OPEN_MS)).toBe(false);
    expect(anchorFitsFirstPeriod(ENDS, "month", pressed, Number.NaN)).toBe(false);
    expect(anchorFitsFirstPeriod(ENDS, "month", pressed, -1)).toBe(false);
    expect(anchorFitsFirstPeriod(ENDS, "month", pressed, 400 * DAY)).toBe(false);
  });
});
