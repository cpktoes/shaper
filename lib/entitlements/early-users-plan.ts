/**
 * The rules of the early users' script (Phase 30, plan 30-05; D-01, D-09, D-13, D-14, D-21, D-22): who is marked as an
 * early user, when the launch moment may be set or moved, which plans from the old Pro tag end and when, what the
 * founder is shown before and after a run, and what stops one.
 *
 * `scripts/mark-early-users.ts` only fetches (the accounts from Clerk, the rows from the account record), asks these
 * functions, and writes what they hand back. Everything that decides who gets a free month and a lower price is here,
 * where it is tested without Clerk or a database.
 *
 * The rules, in plain words:
 *
 * - There is one launch moment (D-01, D-13). The first writing run sets it. A later run uses the moment the record
 *   already holds. A different moment typed later is refused. A move is its own option and its own rules.
 * - An account made before that moment is an early user: its record is given the moment, and nothing else is written
 *   for it. An account made at the moment or after it is never marked, however often the script runs (D-14).
 * - Every account alike: the site owner's own, and the accounts once marked Pro by hand, are marked as every other is.
 * - The plans the old Pro tag gave end at the launch moment (D-22). Only a grant whose source is the hand mark's is
 *   ended, by being given the moment as its end date. Its tier and its source stay on the row, which is what keeps the
 *   hand-marks script from ever writing that row again. The site owner's grant, a paid plan and a grant from anywhere
 *   else are never counted here and never written.
 * - On production a launch moment can only ever be moved later, and never by more than 48 hours without the word that
 *   says launch slipped, because a later moment starts every early user's free month again.
 * - `--promised-launch-day` is the launch day the site and the email named. With it, a run stops before it writes when the
 *   free month's last day or the last day for half price would not be the one that was named, in California or in Hawaii.
 * - `--free-month-ends-in` (plan 30-12, D-24) is a move for the founder's test sitting on the development copy, and is
 *   never taken on production: it works out the launch moment whose free month ends a number of minutes from now and
 *   moves the record's to it, so a first payment set for the free month's end can be watched the same afternoon.
 * - Everything printed is a fixed sentence holding counts and days (Phase 25, D-13). No id, name, email, key or
 *   address is ever printed. Days are written in the founder's own time zone, Pacific time, with the exact instant in
 *   brackets, so a mistyped year or hour is seen at a glance.
 *
 * Pure on purpose: it imports the one rule for an early user's dates, the move's rules (which row is the site
 * owner's, which came from the old tag, and what may be printed) and the tier table's names, and nothing else. It never
 * reads the old tag in Clerk and never says what it looked like.
 */

import { HALF_PRICE_DAYS, foundingDates, lastWholeDayText, launchForFreeMonthEnd } from "./founding";
import { type RecordRow, HAND_MARK_SOURCE, SITE_OWNER_SOURCE, keepsPro, listingRefusal, scrubForPrint } from "./move-plan";
import { TIER_NAMES } from "./tier-table";

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/** How far from this machine's clock a launch moment typed on production may be, either way (T-30-10). */
const PRODUCTION_REACH_MS = 48 * HOUR_MS;

/** How much later a production move may put the launch moment without the word that says launch slipped. */
const SLIP_MS = 48 * HOUR_MS;

/** No account of this site was made before this: a creation time before it is not a time in milliseconds. */
const EARLIEST_ACCOUNT_MS = Date.UTC(2020, 0, 1);

/** The founder's own time zone, which every printed day is written in and names. */
const FOUNDERS_TIME_ZONE = "America/Los_Angeles";

/** Where the promised days are checked: the founder's own zone, and the last American one the day reaches. */
const PROMISE_ZONES = [
  { place: "California", timeZone: FOUNDERS_TIME_ZONE },
  { place: "Hawaii", timeZone: "Pacific/Honolulu" },
] as const;

/** The name of the top plan, read from the tier table: the plan the old Pro tag gave and the site owner holds. */
const TOP_PLAN = TIER_NAMES.high;

/** Stripe's words for a plan that is running, a failing card's days included. */
const LIVE_PLAN_WORDS: readonly string[] = ["active", "trialing", "past_due"];

/** What the script keeps about one Clerk account: its id and the time it was made, and nothing else about the person. */
export interface EarlyAccount {
  id: string;
  /** When the account was made, as Clerk gives it: a Unix time in milliseconds. */
  createdAt: number;
}

/** One row of the account record, as far as the early users' script reads it. */
export interface EarlyRow {
  id: string;
  /** The launch moment, when the row holds one: the mark that makes the account an early user. */
  foundingLaunchAt: Date | null;
  grantTier: string | null;
  grantSource: string | null;
  grantEndsAt: Date | null;
  /** Stripe's own word for the account's plan, or null. Read only to count who already pays. */
  paidStatus: string | null;
}

/** One account as Clerk lists it, cut down at once to what the script needs. No name, email or mark is kept. */
export function earlyAccountFrom(user: { id: string; createdAt: number }): EarlyAccount {
  return { id: user.id, createdAt: user.createdAt };
}

/** A time that can be compared, or null: only a real Date that holds a real time counts. */
function timeOf(value: unknown): number | null {
  if (!(value instanceof Date)) return null;
  const time = value.getTime();
  return Number.isNaN(time) ? null : time;
}

/**
 * Each account once, in the order first seen. Listing a page at a time while somebody signs up can hand the same
 * account back twice; when the two reads disagree about when it was made, the later time is believed, so a half-read
 * can never make an early user of an account that is not one.
 */
function uniqueAccounts(accounts: readonly EarlyAccount[]): EarlyAccount[] {
  const byId = new Map<string, EarlyAccount>();
  for (const account of accounts) {
    const seen = byId.get(account.id);
    byId.set(account.id, { id: account.id, createdAt: seen === undefined ? account.createdAt : Math.max(seen.createdAt, account.createdAt) });
  }
  return [...byId.values()];
}

/** The rows by account id. The record's primary key already makes each id appear once. */
function rowsById(rows: readonly EarlyRow[]): Map<string, EarlyRow> {
  return new Map(rows.map((row) => [row.id, row]));
}

/** True for a row whose account pays for a plan that is running. */
function pays(row: EarlyRow | undefined): boolean {
  return row !== undefined && row.paidStatus !== null && LIVE_PLAN_WORDS.includes(row.paidStatus);
}

/** A row as the move's rules read one. This script never reads an account's Stripe customer, and those rules never ask it here. */
function forMoveRules(row: EarlyRow): RecordRow {
  return { ...row, stripeCustomerId: null };
}

/**
 * The accounts as the move's two guards read them (`listingRefusal`, `pairingRefusal`): by id alone. No mark is
 * handed over, because this script never reads the old tag or the site owner's role in Clerk.
 */
export function accountsForGuards(accounts: readonly EarlyAccount[]): Parameters<typeof listingRefusal>[0] {
  return accounts.map((account) => ({ id: account.id, handMark: null, siteOwner: false }));
}

/** The rows as the move's pairing guard reads them: by id alone. */
export function rowsForGuards(rows: readonly EarlyRow[]): RecordRow[] {
  return rows.map(forMoveRules);
}

// ---------------------------------------------------------------------------------------------------------------------
// The options
// ---------------------------------------------------------------------------------------------------------------------

/**
 * A moment as typed: the word `now`, an instant, or, for `--free-month-ends-in`, the number of minutes from now at
 * which the free month is to end. That last one is only ever a move's moment, and the launch moment it means is worked
 * out from the script's clock (`momentTyped`).
 */
export type TypedMoment = "now" | Date | { freeMonthEndsInMinutes: number };

/**
 * The fewest minutes `--free-month-ends-in` takes: five more than the two hours before a free month's end in which a
 * plan is charged at once (`FIRST_PAYMENT_LEAD_MS` in `lib/billing/first-payment.ts`; this file may not read it, so
 * its test holds the two together). With fewer there would be no time left to buy a plan whose first payment waits.
 */
export const LEAST_FREE_MONTH_MINUTES = 125;

/** The most: 27 days, under the shortest month, so the launch moment worked out is always in the past. */
export const MOST_FREE_MONTH_MINUTES = 27 * 24 * 60;

/** True for a whole number of minutes `--free-month-ends-in` takes. */
function isFreeMonthMinutes(minutes: unknown): minutes is number {
  return typeof minutes === "number" && Number.isInteger(minutes) && minutes >= LEAST_FREE_MONTH_MINUTES && minutes <= MOST_FREE_MONTH_MINUTES;
}

/** The minutes typed after `--free-month-ends-in`, or null for any other moment and for none. */
export function freeMonthMinutesTyped(typed: TypedMoment | null): number | null {
  return typed !== null && typed !== "now" && !(typed instanceof Date) ? typed.freeMonthEndsInMinutes : null;
}

/** Why `--free-month-ends-in` is never taken on production. The options say it before anything is read, and the verdict says it again. */
const NEVER_ON_PRODUCTION =
  "--free-month-ends-in is never taken with --production: it is for the development copy alone, where it brings a free month's end near for a test sitting.";

/** What the script was asked to do, or why it refuses before doing anything. */
export type EarlyOptions =
  | {
      status: "ok";
      check: boolean;
      production: boolean;
      verbose: boolean;
      launchAt: TypedMoment | null;
      moveLaunchTo: TypedMoment | null;
      launchSlipped: boolean;
      /** The launch day the site and the email named, as `YYYY-MM-DD`, when `--promised-launch-day` was typed. */
      promisedLaunchDay?: string;
    }
  | { status: "refused"; reason: string };

const PLAIN_OPTIONS = ["--check", "--production", "--verbose", "--launch-slipped"];
const MOMENT_OPTIONS = ["--launch-at", "--move-launch-to"];
const FREE_MONTH_OPTION = "--free-month-ends-in";
const PROMISED_DAY_OPTION = "--promised-launch-day";
const KNOWN_OPTIONS = ["--check", "--production", "--verbose", "--launch-at", "--move-launch-to", "--launch-slipped", FREE_MONTH_OPTION, PROMISED_DAY_OPTION];

/** An instant written with its own offset: a day, a time of day, and `Z` or hours and minutes from UTC. */
const INSTANT_FORM = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|[+-]\d{2}:\d{2})$/;

/**
 * The instant a text names, or null. The day and the time of day must be real ones (no 30th of February, no 25th hour:
 * a date that rolled over into another day would be a moment nobody typed), and the offset one that some place has.
 */
function instantOf(text: string): Date | null {
  const found = INSTANT_FORM.exec(text);
  if (found === null) return null;
  const [year, month, day, hour, minute] = found.slice(1, 6).map(Number);
  const second = Number(found[6] ?? "0");
  const millisecond = Number((found[7] ?? "0").padEnd(3, "0"));
  const wall = new Date(0);
  wall.setUTCFullYear(year, month - 1, day);
  wall.setUTCHours(hour, minute, second, millisecond);
  const asTyped =
    wall.getUTCFullYear() === year &&
    wall.getUTCMonth() === month - 1 &&
    wall.getUTCDate() === day &&
    wall.getUTCHours() === hour &&
    wall.getUTCMinutes() === minute &&
    wall.getUTCSeconds() === second;
  if (!asTyped) return null;
  let offsetMinutes = 0;
  const zone = found[8];
  if (zone !== "Z") {
    const hours = Number(zone.slice(1, 3));
    const minutes = Number(zone.slice(4, 6));
    if (hours > 14 || minutes > 59) return null;
    offsetMinutes = (zone.startsWith("-") ? -1 : 1) * (hours * 60 + minutes);
  }
  const time = wall.getTime() - offsetMinutes * MINUTE_MS;
  return Number.isNaN(time) ? null : new Date(time);
}

/** Noon UTC of a day written exactly `YYYY-MM-DD`, or null for anything else and for a day the calendar does not have. */
function noonOfDay(text: string): Date | null {
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? instantOf(`${text}T12:00Z`) : null;
}

/**
 * Reads the script's command-line options. It knows exactly `--check` (read only), `--production` (allow the production
 * Clerk instance's key), `--verbose` (show a failure's own words, scrubbed), `--launch-at <moment>` (the first run says
 * when launch is), `--move-launch-to <moment>` (move a launch moment the record already holds) and `--launch-slipped`
 * (beside a move: launch really did slip by days). A moment is the word `now` or an instant written with its own
 * offset; a date with no time, or a time with no offset, is refused, because the hour it meant would be a guess.
 *
 * It also knows `--free-month-ends-in <minutes>` (plan 30-12): a whole number of minutes, 125 or more. It is a move
 * whose moment is worked out later from the script's clock, so it is handed back as the move's moment. It is refused
 * by name with `--production`, before anything is read, and beside either moment option or `--launch-slipped`.
 *
 * And `--promised-launch-day <YYYY-MM-DD>` (the review of Phase 31): the launch day the site and the email named. It
 * writes nothing of its own. The verdict is held to it, and stops when the days a run would leave are not that day's.
 * On production a run that says or moves the launch moment is refused without it, unless it only looks (`--check`).
 *
 * Anything else is refused by name, so a mistyped `--check` can never become a run that writes. `--check` beside a
 * move is allowed: it shows what the move would do. What was typed where a moment goes is never repeated back.
 */
export function readEarlyOptions(args: readonly string[]): EarlyOptions {
  const refused = (reason: string): EarlyOptions => ({ status: "refused", reason: `${reason} Nothing was read or changed.` });
  const plain = new Set<string>();
  const moments = new Map<string, TypedMoment>();
  let freeMonthEndsIn: number | null = null;
  let promisedLaunchDay: string | undefined;
  for (let at = 0; at < args.length; at += 1) {
    const arg = args[at];
    if (PLAIN_OPTIONS.includes(arg)) {
      plain.add(arg);
      continue;
    }
    if (arg === FREE_MONTH_OPTION) {
      if (freeMonthEndsIn !== null) return refused(`${arg} was typed more than once.`);
      at += 1;
      const typed = at < args.length ? args[at] : "";
      const minutes = /^[1-9][0-9]{0,5}$/.test(typed) ? Number(typed) : 0;
      if (!isFreeMonthMinutes(minutes)) {
        return refused(
          `${arg} needs a whole number of minutes after it, from ${LEAST_FREE_MONTH_MINUTES} to ${MOST_FREE_MONTH_MINUTES}: how far ahead of now the free month is to end.`,
        );
      }
      freeMonthEndsIn = minutes;
      continue;
    }
    if (arg === PROMISED_DAY_OPTION) {
      if (promisedLaunchDay !== undefined) return refused(`${arg} was typed more than once.`);
      at += 1;
      const typed = at < args.length ? args[at] : "";
      if (noonOfDay(typed) === null) return refused(`${arg} needs a day after it, written like 2027-01-12: the launch day the site and the email named.`);
      promisedLaunchDay = typed;
      continue;
    }
    if (!MOMENT_OPTIONS.includes(arg)) {
      const repeated = scrubForPrint(arg).replace(/\s+/g, " ").slice(0, 40);
      return refused(`Unknown option ${repeated}. This script knows only ${KNOWN_OPTIONS.join(", ")}.`);
    }
    if (moments.has(arg)) return refused(`${arg} was typed more than once.`);
    at += 1;
    const typed = at < args.length ? args[at] : "";
    const moment = typed === "now" ? "now" : instantOf(typed);
    if (moment === null) {
      return refused(
        `${arg} needs a moment after it: the word now, or a time written with its own offset, such as 2027-01-05T09:00:00-08:00. A date with no time, or a time with no offset, is not taken.`,
      );
    }
    moments.set(arg, moment);
  }
  const launchAt = moments.get("--launch-at") ?? null;
  const moveLaunchTo = moments.get("--move-launch-to") ?? null;
  const launchSlipped = plain.has("--launch-slipped");
  // Production first, and by name: nothing else typed beside it can let this option through there (T-30-74).
  if (freeMonthEndsIn !== null && plain.has("--production")) return refused(NEVER_ON_PRODUCTION);
  if (freeMonthEndsIn !== null && (launchAt !== null || moveLaunchTo !== null)) {
    return refused(
      `${FREE_MONTH_OPTION} can't be typed with --launch-at or --move-launch-to: it works the launch moment out for itself, and then moves the record's to it.`,
    );
  }
  if (launchAt !== null && moveLaunchTo !== null) {
    return refused(
      "--launch-at and --move-launch-to can't be typed together: the first says when launch is, the second moves a launch moment that is already on the record.",
    );
  }
  if (launchSlipped && moveLaunchTo === null) {
    return refused("--launch-slipped only goes with --move-launch-to: it says a launch that was already marked has slipped by days.");
  }
  // A look writes nothing, so it may go without: the first one is run days before launch day.
  if (plain.has("--production") && !plain.has("--check") && (launchAt !== null || moveLaunchTo !== null) && promisedLaunchDay === undefined) {
    return refused(`On production, a run that writes needs ${PROMISED_DAY_OPTION} and the launch day the site and the email named.`);
  }
  return {
    status: "ok",
    check: plain.has("--check"),
    production: plain.has("--production"),
    verbose: plain.has("--verbose"),
    launchAt,
    moveLaunchTo: freeMonthEndsIn === null ? moveLaunchTo : { freeMonthEndsInMinutes: freeMonthEndsIn },
    launchSlipped,
    ...(promisedLaunchDay === undefined ? {} : { promisedLaunchDay }),
  };
}

/**
 * The instant a typed moment means. The word `now` is the script's own clock, read once at the start of the run and
 * handed in here, so one run uses one instant for every row it writes.
 *
 * For `--free-month-ends-in` it is the launch moment whose free month ends that many minutes after the clock
 * (`launchForFreeMonthEnd`). On a day no launch moment has that end the answer is a time that is not one, which the
 * verdict refuses. It is never nothing, because nothing would read as no move having been typed.
 */
export function momentTyped(typed: TypedMoment | null, clock: Date): Date | null {
  if (typed === null) return null;
  if (typed === "now") return new Date(clock.getTime());
  if (typed instanceof Date) return typed;
  const ends = new Date(clock.getTime() + typed.freeMonthEndsInMinutes * MINUTE_MS);
  return launchForFreeMonthEnd(ends) ?? new Date(Number.NaN);
}

/** A moment as `20:40 UTC on March 31, 2027`: the time of day first, in UTC, which is what the founder is told to wait for. */
function utcTimeText(moment: Date): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(moment);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((found) => found.type === type)?.value ?? "";
  return `${part("hour")}:${part("minute")} UTC on ${part("month")} ${part("day")}, ${part("year")}`;
}

/**
 * Why `--free-month-ends-in` can't go ahead at `now`, in one sentence that says when it can. No launch moment has a
 * free month that ends on the 29th, 30th or 31st after a shorter month, and every later moment of that month is the
 * same, so the first end that has one is the first moment of the next month (UTC). The script will work once its
 * clock is within the minutes asked for of that.
 */
function noLaunchEndsThen(now: number, minutes: number): string {
  const wanted = new Date(now + minutes * MINUTE_MS);
  const nextMonth = Date.UTC(wanted.getUTCFullYear(), wanted.getUTCMonth() + 1, 1);
  const first = Math.ceil((nextMonth - minutes * MINUTE_MS) / MINUTE_MS) * MINUTE_MS;
  return `Refusing to go on: no launch moment has a free month that ends ${minutes} minutes from now. That moment falls on a day the month before it does not have, and by the month rule no free month ends on such a day. It will work from ${utcTimeText(new Date(first))}.`;
}

// ---------------------------------------------------------------------------------------------------------------------
// The one launch moment
// ---------------------------------------------------------------------------------------------------------------------

/** Every distinct launch moment the record holds, earliest first. A record as it should be holds none or exactly one. */
export function heldMoments(rows: readonly EarlyRow[]): Date[] {
  const times = new Set<number>();
  for (const row of rows) {
    const time = timeOf(row.foundingLaunchAt);
    if (time !== null) times.add(time);
  }
  return [...times].sort((a, b) => a - b).map((time) => new Date(time));
}

/** Which launch moment a run uses, or why it must stop before anything is written. */
export type LaunchVerdict =
  | {
      status: "ok";
      /** `first`: no moment was held and this run sets it. `held`: the record's own moment. `move`: the held moment is moved. */
      kind: "first" | "held" | "move";
      /** The one moment this run works with. */
      launchAt: Date;
      /** On a move, the moment the record held before it. */
      movedFrom: Date | null;
      /** True for a move that puts the moment more than 48 hours later: every early user's free month starts again. */
      slip: boolean;
    }
  | { status: "refused"; reason: string };

/**
 * Decides the launch moment for a run (D-01, D-13, T-30-10). It changes nothing itself.
 *
 * - Nothing held and nothing typed is refused: the first run must say when launch is. A move with nothing held is
 *   refused too.
 * - A moment held, and the same one or none typed, goes ahead with the held one. A different one typed is refused.
 * - On a production run a moment that would be written, a first one or a move's, must be within 48 hours of now,
 *   either way: a mistyped year or month is caught here.
 * - On a production run a move to a moment earlier than the held one is refused, whatever else is typed: it would take
 *   days from every early user. A move that puts it more than 48 hours later is refused unless `--launch-slipped` is
 *   typed beside it.
 * - Off production a move may go either way, because that is how the founder's test sitting plays a later day.
 * - A record that holds more than one moment is refused, except by a move, which sets them all to one; a production
 *   move is then judged against the latest of them, so nobody's dates can move earlier.
 * - With `freeMonthEndsIn` (the minutes typed after `--free-month-ends-in`, plan 30-12) the move's moment must be the
 *   launch moment whose free month ends that many minutes after `now`, and nothing else: on production it is refused
 *   by name; with no such moment (a day no launch has that end) it stops and says the first time of day, in UTC, at
 *   which it will work; and a moment that does not end then is refused. After that it is judged as any move is.
 * - With `promisedLaunchDay` (typed after `--promised-launch-day`) a verdict that would go ahead is also held to the days
 *   the site and the email named (`promisedDaysRefusal`). Without it nothing about a verdict changes.
 */
export function launchVerdict({ promisedLaunchDay, ...input }: LaunchQuestion & { promisedLaunchDay?: string }): LaunchVerdict {
  const verdict = momentVerdict(input);
  if (verdict.status === "refused" || promisedLaunchDay === undefined) return verdict;
  const reason = promisedDaysRefusal(promisedLaunchDay, verdict.launchAt);
  return reason === null ? verdict : { status: "refused", reason: `${reason} Nothing was changed.` };
}

/**
 * Why a launch moment does not keep the days a launch day promised, or null when it does. The site and the email worked
 * the free month's last day and the last day for half price out at noon UTC of the launch day (`launchDatesOf` in
 * `lib/launch/launch-day.ts`; this file may not read it, so its test holds the two together). The account records count
 * from the launch moment itself. Both days must come out the same in California and in Hawaii: switched on too early in
 * the day, a shaper in Hawaii would get a day less than was said.
 */
function promisedDaysRefusal(promisedLaunchDay: string, launchAt: Date): string | null {
  const promised = foundingDates(noonOfDay(promisedLaunchDay));
  const given = foundingDates(launchAt);
  if (promised === null || given === null) return `Refusing to go on: ${PROMISED_DAY_OPTION} needs a real day, written like 2027-01-12.`;
  for (const { place, timeZone } of PROMISE_ZONES) {
    for (const [what, end] of [
      ["the free month's last whole day", "freeUntil"],
      ["the last whole day for half price", "halfPriceUntil"],
    ] as const) {
      const said = lastWholeDayText(promised[end], "UTC");
      const would = lastWholeDayText(given[end], timeZone);
      if (would !== said) return `Refusing to go on: from this launch moment ${what} in ${place} would be ${would}, and the launch day promised, ${promisedLaunchDay}, gives ${said}.`;
    }
  }
  return null;
}

/** What the launch moment is decided from. */
interface LaunchQuestion {
  typed: { launchAt: Date | null; moveLaunchTo: Date | null };
  held: readonly Date[];
  now: Date;
  production: boolean;
  slipped: boolean;
  freeMonthEndsIn?: number | null;
}

/** The launch moment itself, by every rule above but the promised days. */
function momentVerdict(input: LaunchQuestion): LaunchVerdict {
  const refused = (reason: string): LaunchVerdict => ({ status: "refused", reason: `${reason} Nothing was changed.` });
  const now = timeOf(input.now);
  if (now === null) return refused("Refusing to go on: this machine's clock did not give a real time.");
  const { launchAt, moveLaunchTo } = input.typed;
  if (launchAt !== null && moveLaunchTo !== null) return refused("Refusing to go on: a launch moment and a move were both typed.");
  const nearEnd = input.freeMonthEndsIn ?? null;
  if (nearEnd !== null) {
    if (input.production) return refused(`Refusing to go on: ${NEVER_ON_PRODUCTION}`);
    if (!isFreeMonthMinutes(nearEnd)) {
      return refused(
        `Refusing to go on: --free-month-ends-in takes a whole number of minutes, from ${LEAST_FREE_MONTH_MINUTES} to ${MOST_FREE_MONTH_MINUTES}.`,
      );
    }
    if (launchAt !== null) return refused("Refusing to go on: --free-month-ends-in moves a launch moment that is on the record. It never sets the first one.");
    const ends = moveLaunchTo === null ? null : foundingDates(moveLaunchTo);
    if (ends === null) return refused(noLaunchEndsThen(now, nearEnd));
    if (ends.freeUntil.getTime() !== now + nearEnd * MINUTE_MS) {
      return refused(`Refusing to go on: the launch moment handed in is not the one whose free month ends ${nearEnd} minutes from now.`);
    }
  }
  const typed = moveLaunchTo ?? launchAt;
  if (typed !== null && foundingDates(typed) === null) return refused("Refusing to go on: the moment typed is not a real time.");
  const farFromNow = (time: number) => Math.abs(time - now) > PRODUCTION_REACH_MS;
  const far = "Refusing to go on: on production a launch moment must be within 48 hours of now, and the one typed is not. Check its year, its day and its hour.";
  const held = [...new Set(input.held.map(timeOf).filter((time): time is number => time !== null))].sort((a, b) => a - b);

  if (held.length === 0) {
    if (moveLaunchTo !== null) {
      return refused("Refusing to go on: no launch moment is on the record yet, so there is nothing to move. The first run says when launch is, with --launch-at.");
    }
    if (launchAt === null) {
      return refused(
        "Refusing to go on: no launch moment is on the record yet, so the first run must say when launch is. Add --launch-at now, or --launch-at with a time written with its own offset.",
      );
    }
    if (input.production && farFromNow(launchAt.getTime())) return refused(far);
    return { status: "ok", kind: "first", launchAt: new Date(launchAt.getTime()), movedFrom: null, slip: false };
  }

  const earliest = held[0];
  const latest = held[held.length - 1];
  if (moveLaunchTo === null) {
    if (held.length > 1) {
      return refused("Refusing to go on: the record holds more than one launch moment, and there must be exactly one. --move-launch-to sets them all to one moment.");
    }
    if (launchAt !== null && launchAt.getTime() !== earliest) {
      return refused(
        `Refusing to go on: a launch moment is already on the record (${momentText(new Date(earliest))}), and the moment typed is a different one. To look at the record, run --check with no moment. To move launch day, use --move-launch-to.`,
      );
    }
    return { status: "ok", kind: "held", launchAt: new Date(earliest), movedFrom: null, slip: false };
  }

  const to = moveLaunchTo.getTime();
  if (held.length === 1 && to === earliest) return { status: "ok", kind: "held", launchAt: new Date(earliest), movedFrom: null, slip: false };
  const slip = to - earliest > SLIP_MS;
  if (input.production) {
    if (to < latest) return refused("Refusing to go on: on production a launch moment can only be moved later.");
    if (farFromNow(to)) return refused(far);
    if (slip && !input.slipped) {
      return refused(
        "Refusing to go on: this would move the launch moment more than 48 hours later, which starts every early user's free month again. If launch really slipped, type --launch-slipped beside it.",
      );
    }
  }
  return { status: "ok", kind: "move", launchAt: new Date(to), movedFrom: new Date(earliest), slip };
}

// ---------------------------------------------------------------------------------------------------------------------
// Who is marked, which plans end, and the site owner's own plan
// ---------------------------------------------------------------------------------------------------------------------

/**
 * Why the accounts' creation times cannot be trusted, or null. Clerk gives the time an account was made as a Unix time
 * in milliseconds. A time before 2020 (which is what a time in seconds reads as), one more than a day ahead of this
 * machine's clock, or something that is no number at all would decide a free month by a guess, so the run stops. No
 * reason names an account.
 */
export function creationTimeRefusal(accounts: readonly EarlyAccount[], now: Date): string | null {
  const latest = now.getTime() + DAY_MS;
  const plausible = (time: unknown) => typeof time === "number" && Number.isFinite(time) && time >= EARLIEST_ACCOUNT_MS && time <= latest;
  const wrong = accounts.filter((account) => !plausible(account.createdAt)).length;
  if (wrong === 0) return null;
  return `Refusing to go on: Clerk gave a creation time that is not a plausible time for this many accounts: ${wrong}. Nothing is guessed about when an account was made. Nothing was changed.`;
}

/** What one run would mark. */
export interface EarlyPlan {
  /** The distinct accounts Clerk listed. */
  listed: number;
  /** Of those, the accounts made before the launch moment. */
  madeBefore: number;
  /** Of those, the accounts whose row already holds a launch moment. Left exactly as they are. */
  alreadyMarked: number;
  /** What is to be written: for each account made before the moment whose row holds none, its id and the moment, and nothing else. */
  toMark: { clerkUserId: string; foundingLaunchAt: Date }[];
  /** Of the accounts to mark, those whose row holds a plan that is running. They keep it and the price they agreed to. */
  toMarkPaying: number;
}

/**
 * Decides who one run marks (FOUND-01, D-14), from the accounts Clerk listed and the rows the record holds. It changes
 * nothing itself. An account is marked when it was made strictly before the launch moment and its row holds no moment
 * yet. An account made at the moment or after it is never marked. A row that already holds a moment is never written
 * again. Every account is treated alike: the site owner's own and a once hand-marked one are an id and the moment too.
 */
export function planEarlyUsers(accounts: readonly EarlyAccount[], rows: readonly EarlyRow[], launchAt: Date): EarlyPlan {
  const byId = rowsById(rows);
  const launch = launchAt.getTime();
  const plan: EarlyPlan = { listed: 0, madeBefore: 0, alreadyMarked: 0, toMark: [], toMarkPaying: 0 };
  for (const account of uniqueAccounts(accounts)) {
    plan.listed += 1;
    if (!(account.createdAt < launch)) continue;
    plan.madeBefore += 1;
    const row = byId.get(account.id);
    if (row !== undefined && timeOf(row.foundingLaunchAt) !== null) {
      plan.alreadyMarked += 1;
      continue;
    }
    plan.toMark.push({ clerkUserId: account.id, foundingLaunchAt: new Date(launch) });
    if (pays(row)) plan.toMarkPaying += 1;
  }
  return plan;
}

/** How many of these accounts hold a plan that is running. Counted for the accounts the database says a run marked. */
export function payingAmong(rows: readonly EarlyRow[], ids: readonly string[]): number {
  const byId = rowsById(rows);
  return [...new Set(ids)].filter((id) => pays(byId.get(id))).length;
}

/**
 * The plans the old Pro tag gave, by where their end stands against the launch moment (D-22): `open` have no end date
 * (a run ends them at the moment), `elsewhere` end at some other instant (after a move they follow the moment), and
 * `settled` already end at the moment, so there is nothing to do. Only a row whose grant source is exactly the hand
 * mark's is counted. The site owner's row, a grant from any other source or from none, and a row with only a paid plan
 * are never counted, whatever their tier or end date.
 */
export function handMarkEndings(rows: readonly EarlyRow[], launchAt: Date): { open: number; elsewhere: number; settled: number } {
  const launch = launchAt.getTime();
  const endings = { open: 0, elsewhere: 0, settled: 0 };
  for (const row of rows) {
    if (row.grantSource !== HAND_MARK_SOURCE) continue;
    if (row.grantEndsAt === null) endings.open += 1;
    else if (timeOf(row.grantEndsAt) === launch) endings.settled += 1;
    else endings.elsewhere += 1;
  }
  return endings;
}

/**
 * How many accounts hold the site owner's own plan (D-21): the rows whose grant source is the site owner's, on the top
 * tier, with no end date. A row from the old tag is never counted, so his plan is told from any other by where its
 * grant came from.
 */
export function siteOwnerPlans(rows: readonly EarlyRow[]): number {
  return rows.filter((row) => row.grantSource === SITE_OWNER_SOURCE && keepsPro(forMoveRules(row))).length;
}

/**
 * Why a production run must stop before it writes, or null. On production the site owner's own plan must be in the
 * record before anyone is marked: the hand-marks script is what writes its row, and a run that found none has either
 * come first or is reading the wrong record. A look is stopped too. More than one such account stops nothing.
 */
export function siteOwnerPlanRefusal(count: number, production: boolean): string | null {
  if (!production || count > 0) return null;
  return "Refusing to go on: no account in the record holds the site owner's own plan, and on production it must be there before anyone is marked. Run the hand-marks script first (scripts/move-hand-marks.ts): it is what writes that plan's row. Nothing was changed.";
}

// ---------------------------------------------------------------------------------------------------------------------
// What the founder is shown
// ---------------------------------------------------------------------------------------------------------------------

/**
 * A moment written out in full for the founder: the weekday, the day and the time of day in Pacific time, which the
 * line names, and the exact instant in brackets. Put together from the parts, so the spaces are plain ones.
 */
export function momentText(moment: Date): string {
  if (timeOf(moment) === null) return "a moment that is not a real time";
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: FOUNDERS_TIME_ZONE,
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(moment);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((found) => found.type === type)?.value ?? "";
  return `${part("weekday")}, ${part("month")} ${part("day")}, ${part("year")} at ${part("hour")}:${part("minute")} ${part("dayPeriod")} Pacific time (${moment.toISOString()})`;
}

/** A count of something, in words: `1 day`, `2 days`. */
function counted(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

/** A length of time in plain words, by its two biggest parts: `12 minutes`, `3 days and 2 hours`. */
function spanText(ms: number): string {
  const minutes = Math.round(Math.abs(ms) / MINUTE_MS);
  if (minutes < 1) return "less than a minute";
  const parts = [
    { count: Math.floor(minutes / (24 * 60)), word: "day" },
    { count: Math.floor((minutes % (24 * 60)) / 60), word: "hour" },
    { count: minutes % 60, word: "minute" },
  ].filter((one) => one.count > 0);
  return parts
    .slice(0, 2)
    .map((one) => counted(one.count, one.word))
    .join(" and ");
}

/**
 * How a `--check` is judged, from the kind of launch moment it works with. A check that would set the first moment, or
 * move it, is a look at what that run would do: nothing has been written for it yet, so nothing can be missing. A check
 * of the moment the record already holds, with nothing new typed, is a read-back: every writing run is behind it, so
 * everything a run must leave has to be there, and the check fails when it is not (an account made before the moment
 * still not marked, a plan from the old Pro tag with no end date or ending at another instant). That is the check the
 * founder types on its own after a run, and its exit code is what he goes by.
 */
export function checkStage(kind: "first" | "held" | "move"): "look" | "read-back" {
  return kind === "held" ? "read-back" : "look";
}

/** What a look or a read-back found. Counts and days only. */
export interface EarlySummary {
  /**
   * `look`: a check of what a first run or a move would do; nothing has been written for it. `read-back`: the record
   * read against what a run must have left, either the fresh read at the end of a run that wrote or a check typed on
   * its own once the record holds its launch moment (`checkStage`).
   */
  stage: "look" | "read-back";
  production: boolean;
  /** The one moment this run works with. */
  launchAt: Date;
  /** On a look at a move, the moment the record holds now. Null otherwise. */
  movedFrom: Date | null;
  /** True on a look at a move of more than 48 hours later. */
  slip: boolean;
  /** The distinct accounts Clerk listed. */
  listed: number;
  /** Accounts made before the launch moment. */
  madeBefore: number;
  /** Accounts made before their launch moment whose row holds one. */
  alreadyMarked: number;
  /** Accounts made before the launch moment whose row holds none. On a look, what a run would mark; after one, a failure. */
  unmarked: number;
  /** Of those, the accounts that pay for a plan that is running. */
  unmarkedPaying: number;
  /** Marked accounts that were made at or after their launch moment. A failure on production. */
  markedMadeAfter: number;
  /** Rows that hold a launch moment whose account Clerk did not list this run. */
  markedNotListed: number;
  /** Every row that holds a launch moment, listed or not. */
  markedRows: number;
  /** How many distinct launch moments the record holds. More than one is a failure. */
  momentsHeld: number;
  /** Plans from the old Pro tag with no end date. */
  handMarkOpen: number;
  /** Plans from the old Pro tag that end at some other instant than the launch moment. */
  handMarkElsewhere: number;
  /** Accounts that hold the site owner's own plan. */
  siteOwnerPlans: number;
  /** That same count as read before the run wrote, or null on a look. */
  siteOwnerPlansBefore: number | null;
  /** The free month's end and the end of the 60 days, or null when the moment gives no dates. */
  freeUntil: Date | null;
  halfPriceUntil: Date | null;
  /** Why the check fails, one fixed sentence each. Empty when it passes. */
  failures: string[];
}

/**
 * Reads the record against the accounts and says what a run would do (a look) or what it left (a read-back). It
 * changes nothing. What fails:
 *
 * - the record holds more than one launch moment;
 * - on a read-back (after a writing run, or a check typed on its own once the record holds its moment), an account
 *   made before the moment is still not marked;
 * - on a read-back, a plan from the old Pro tag has no end date, or ends at an instant that is not the launch moment
 *   (the grant's end and the free month's start must be one instant, so nobody is left with neither);
 * - on production, a marked account that was made at or after its moment (off production that is a plain note, so the
 *   founder's sitting can play a later day);
 * - on production, no account holds the site owner's own plan;
 * - the count of accounts holding the site owner's plan is not what it was before the run wrote.
 *
 * On a look at a move, every held moment is judged as the new one, because that is what the move would leave.
 */
export function summariseEarlyCheck(input: {
  accounts: readonly EarlyAccount[];
  rows: readonly EarlyRow[];
  launchAt: Date;
  movedFrom: Date | null;
  slip: boolean;
  production: boolean;
  stage: "look" | "read-back";
  siteOwnerPlansBefore: number | null;
}): EarlySummary {
  const { accounts, rows, launchAt, production, stage } = input;
  const moving = stage === "look" && input.movedFrom !== null;
  const launch = launchAt.getTime();
  const byId = rowsById(rows);
  const dates = foundingDates(launchAt);
  const endings = handMarkEndings(rows, launchAt);
  const summary: EarlySummary = {
    stage,
    production,
    launchAt,
    movedFrom: moving ? input.movedFrom : null,
    slip: moving && input.slip,
    listed: 0,
    madeBefore: 0,
    alreadyMarked: 0,
    unmarked: 0,
    unmarkedPaying: 0,
    markedMadeAfter: 0,
    markedNotListed: 0,
    markedRows: rows.filter((row) => timeOf(row.foundingLaunchAt) !== null).length,
    momentsHeld: heldMoments(rows).length,
    handMarkOpen: endings.open,
    handMarkElsewhere: endings.elsewhere,
    siteOwnerPlans: siteOwnerPlans(rows),
    siteOwnerPlansBefore: stage === "read-back" ? input.siteOwnerPlansBefore : null,
    freeUntil: dates?.freeUntil ?? null,
    halfPriceUntil: dates?.halfPriceUntil ?? null,
    failures: [],
  };

  const listedIds = new Set<string>();
  for (const account of uniqueAccounts(accounts)) {
    listedIds.add(account.id);
    summary.listed += 1;
    if (account.createdAt < launch) summary.madeBefore += 1;
    const row = byId.get(account.id);
    const mark = row === undefined ? null : timeOf(row.foundingLaunchAt);
    if (mark === null) {
      if (!(account.createdAt < launch)) continue;
      summary.unmarked += 1;
      if (pays(row)) summary.unmarkedPaying += 1;
      continue;
    }
    // A marked account is judged against its own moment, or against the new one when a move is being looked at.
    if (account.createdAt < (moving ? launch : mark)) summary.alreadyMarked += 1;
    else summary.markedMadeAfter += 1;
  }
  for (const row of rows) {
    if (timeOf(row.foundingLaunchAt) !== null && !listedIds.has(row.id)) summary.markedNotListed += 1;
  }

  const wrote = stage === "read-back";
  if (dates === null) summary.failures.push("FAILED: the launch moment is not a time the dates can be worked out from.");
  if (summary.momentsHeld > 1) summary.failures.push(`FAILED: the record holds more than one launch moment: ${summary.momentsHeld}. There must be exactly one.`);
  if (wrote && summary.unmarked > 0) {
    summary.failures.push(`FAILED: accounts made before the launch moment that are still not marked: ${summary.unmarked}. Run it again.`);
  }
  if (wrote && summary.handMarkOpen > 0) summary.failures.push(`FAILED: ${TOP_PLAN} plans from the old Pro tag that still have no end date: ${summary.handMarkOpen}.`);
  if (wrote && summary.handMarkElsewhere > 0) {
    summary.failures.push(`FAILED: ${TOP_PLAN} plans from the old Pro tag that end at some other instant than the launch moment: ${summary.handMarkElsewhere}.`);
  }
  if (production && summary.markedMadeAfter > 0) {
    summary.failures.push(
      `FAILED: marked accounts that were made at or after their launch moment: ${summary.markedMadeAfter}. An account made after launch is never an early user.`,
    );
  }
  if (production && summary.siteOwnerPlans === 0) {
    summary.failures.push("FAILED: no account in the record holds the site owner's own plan. On production it must be there.");
  }
  if (summary.siteOwnerPlansBefore !== null && summary.siteOwnerPlansBefore !== summary.siteOwnerPlans) {
    summary.failures.push(
      `FAILED: the site owner's own plan was on ${counted(summary.siteOwnerPlansBefore, "account")} before this run and is on ${summary.siteOwnerPlans} now. This run must never change it.`,
    );
  }
  return summary;
}

/** True when the check must end in failure. */
export function earlyCheckFails(summary: EarlySummary): boolean {
  return summary.failures.length > 0;
}

/**
 * What a look or a read-back prints: fixed sentences with counts and days. It never says which account a count is
 * about. The two last whole days are the days a notice to shapers may quote (`lastWholeDayText`): each is the day
 * before the one its window ends on, in Pacific time.
 */
export function earlyCheckLines(summary: EarlySummary): string[] {
  const look = summary.stage === "look";
  const moving = look && summary.movedFrom !== null;
  const lines: string[] = [];

  if (moving && summary.movedFrom !== null) {
    const by = summary.launchAt.getTime() - summary.movedFrom.getTime();
    const span = spanText(by);
    lines.push(`This run would move the launch moment ${span} ${by >= 0 ? "later" : "earlier"}, from ${momentText(summary.movedFrom)}.`);
    if (by >= 0) lines.push(`Early users whose free month and ${HALF_PRICE_DAYS} days would end ${span} later, never earlier: ${summary.markedRows}`);
    else lines.push("On production this move would be refused: there a launch moment can only be moved later.");
    if (summary.slip) {
      lines.push(
        `Launch slipped: this run would start every early user's free month again from the new launch moment, and would mark every account made since the old one: ${summary.unmarked}`,
      );
    }
  }

  const the = moving ? "the new launch moment" : "the launch moment";
  lines.push(`Accounts Clerk listed: ${summary.listed}`, `Made before the launch moment: ${summary.madeBefore}`, `Already marked as early users: ${summary.alreadyMarked}`);
  if (look) {
    lines.push(
      `Accounts this run would mark as early users: ${summary.unmarked}`,
      `Of those, accounts that already pay for a plan: ${summary.unmarkedPaying}. They keep the plan and the price they agreed to.`,
      `${TOP_PLAN} plans from the old Pro tag that this run would end at ${the}: ${summary.handMarkOpen + summary.handMarkElsewhere}`,
    );
  } else {
    lines.push(`Made before the launch moment and still not marked: ${summary.unmarked}`);
  }
  lines.push(
    `${TOP_PLAN} plans from the old Pro tag with no end date: ${summary.handMarkOpen}`,
    `${TOP_PLAN} plans from the old Pro tag that end at some other instant than ${the}: ${summary.handMarkElsewhere}`,
  );

  if (summary.siteOwnerPlans === 0) lines.push("The site owner's own plan: no account in the record holds it.");
  else lines.push(`The site owner's own plan: ${TOP_PLAN}, no end date, on ${counted(summary.siteOwnerPlans, "account")}. This run does not change it.`);
  if (summary.siteOwnerPlans > 1) lines.push("More than one account holds the site owner's plan. That stops nothing; it is here so you know.");

  lines.push(
    moving
      ? `Marked accounts that would then read as made at or after the launch moment: ${summary.markedMadeAfter}`
      : `Marked accounts that were made at or after their launch moment: ${summary.markedMadeAfter}`,
  );
  if (summary.markedMadeAfter > 0 && !summary.production) {
    lines.push("That is allowed off production only, where a launch moment may be moved earlier to play a later day.");
  }
  if (summary.markedNotListed > 0) lines.push(`Marked rows whose account Clerk did not list this run: ${summary.markedNotListed}. Nothing is changed for them.`);

  lines.push(`The launch moment: ${momentText(summary.launchAt)}`);
  if (summary.freeUntil !== null && summary.halfPriceUntil !== null) {
    lines.push(
      `The free month's last whole day: ${lastWholeDayText(summary.freeUntil, FOUNDERS_TIME_ZONE)}. It ends ${momentText(summary.freeUntil)}`,
      `The last whole day half price can be started: ${lastWholeDayText(summary.halfPriceUntil, FOUNDERS_TIME_ZONE)}. The ${HALF_PRICE_DAYS} days end ${momentText(summary.halfPriceUntil)}`,
    );
  }

  if (look) lines.push("This was a look: nothing was written.");
  if (summary.failures.length > 0) lines.push(...summary.failures, "This check FAILED. Read the lines that start with FAILED.");
  else if (!look) lines.push("Read back from the record: everything is as it should be.");
  return lines;
}

/**
 * What a run that wrote prints before its read-back: fixed sentences with what the database answered, not what was
 * planned. `moved` is how many rows had their launch moment moved, `marked` how many accounts were marked, and `ended`
 * how many plans from the old Pro tag were given the launch moment as their end.
 */
export function writtenLines(input: { kind: "first" | "held" | "move"; moved: number; marked: number; markedPaying: number; ended: number }): string[] {
  const lines: string[] = [];
  if (input.kind === "move") lines.push(`Early users whose launch moment this run moved: ${input.moved}`);
  lines.push(
    `Accounts marked as early users by this run: ${input.marked}`,
    `Of those, accounts that already pay for a plan: ${input.markedPaying}. They keep the plan and the price they agreed to.`,
    input.kind === "move"
      ? `${TOP_PLAN} plans from the old Pro tag whose end this run set to the new launch moment: ${input.ended}`
      : `${TOP_PLAN} plans from the old Pro tag ended by this run: ${input.ended}`,
  );
  return lines;
}
