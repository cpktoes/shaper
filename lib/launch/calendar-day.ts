/**
 * What a calendar day is for Phase 31, and the one place that phase reads and writes one. The launch day, the days on the
 * terms and privacy pages and the days in the thank-you email all go through this file, so two of them can never
 * disagree about a day.
 *
 * A day is a plain text, exactly `YYYY-MM-DD`, so days compare and sort as texts. It is written two ways: short on the
 * screens and in the email (`Jan 12, 2027`, the form the early-user rule writes) and long on the legal pages
 * (`January 12, 2027`).
 *
 * All arithmetic is done at noon UTC of the day, so no clock change can move one. The dates an early user is owed are
 * not worked out here: they stay in `lib/entitlements/founding.ts`.
 *
 * Pure: it imports nothing, and it reads no setting and no clock of its own.
 */

const FIRST_YEAR = 2026;
const LAST_YEAR = 2099;

const SHORT = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const LONG = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const MONTH = new Intl.DateTimeFormat("en-US", { month: "long", timeZone: "UTC" });
const PACIFIC = new Intl.DateTimeFormat("en-US", { month: "2-digit", day: "2-digit", year: "numeric", timeZone: "America/Los_Angeles" });

/** The months in full, January first, as the long form writes them. */
const MONTHS = Array.from({ length: 12 }, (_, month) => MONTH.format(new Date(Date.UTC(2027, month, 1, 12))));

/** The day a time falls on in UTC, as `YYYY-MM-DD`. */
const dayOf = (time: Date): string => time.toISOString().slice(0, 10);

/**
 * The day, for a text that is exactly `YYYY-MM-DD` and a real day in the years 2026 to 2099; null for everything else.
 * Nothing is trimmed and nothing is guessed: a mistyped day is no day, never some other day.
 */
export function parseCalendarDay(value: unknown): string | null {
  if (typeof value !== "string" || value.length !== 10 || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  if (year < FIRST_YEAR || year > LAST_YEAR) return null;
  // A day or a month that does not exist rolls on to one that does, and so no longer reads the same.
  return dayOf(new Date(Date.UTC(year, month - 1, day, 12))) === value ? value : null;
}

/** That day at 12:00 UTC. Like everything below that is handed a day, it throws for a text that is not one. */
export function noonUtc(day: string): Date {
  if (parseCalendarDay(day) === null) throw new RangeError(`Not a calendar day: ${day}`);
  return new Date(`${day}T12:00:00.000Z`);
}

/** The short form, for the screens and the email: `Jan 12, 2027`. */
export function shortDayText(day: string): string {
  return SHORT.format(noonUtc(day));
}

/** The long form, for the terms and privacy pages: `January 12, 2027`. */
export function longDayText(day: string): string {
  return LONG.format(noonUtc(day));
}

/** The day a text in the long form names, or null when the text is anything but one real day in exactly that form. */
export function calendarDayOfLongText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const parts = /^([A-Za-z]+) (\d{1,2}), (\d{4})$/.exec(value);
  if (parts === null) return null;
  const month = String(MONTHS.indexOf(parts[1]) + 1).padStart(2, "0");
  const day = parseCalendarDay(`${parts[3]}-${month}-${parts[2].padStart(2, "0")}`);
  // Written out again it must be the same text, so a form the legal pages never use ("January 02") is not a day.
  return day !== null && longDayText(day) === value ? day : null;
}

/** The day a number of days later, or earlier for a negative count. */
export function addDays(day: string, count: number): string {
  const time = noonUtc(day);
  time.setUTCDate(time.getUTCDate() + count);
  return dayOf(time);
}

/** The calendar day it is in California at a moment. The day turns at California's own midnight, whatever its clocks do. */
export function pacificDayAt(now: Date): string {
  const parts = PACIFIC.formatToParts(now);
  const part = (type: "year" | "month" | "day") => parts.find((found) => found.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}
