import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  type EarlyAccount,
  type EarlyRow,
  accountsForGuards,
  checkStage,
  creationTimeRefusal,
  earlyAccountFrom,
  earlyCheckFails,
  earlyCheckLines,
  freeMonthMinutesTyped,
  handMarkEndings,
  heldMoments,
  launchVerdict,
  LEAST_FREE_MONTH_MINUTES,
  momentText,
  momentTyped,
  MOST_FREE_MONTH_MINUTES,
  payingAmong,
  planEarlyUsers,
  readEarlyOptions,
  rowsForGuards,
  siteOwnerPlanRefusal,
  siteOwnerPlans,
  summariseEarlyCheck,
  writtenLines,
} from "./early-users-plan";
import { FIRST_PAYMENT_LEAD_MS, firstPaymentLaterAt } from "@/lib/billing/first-payment";
import { addDays } from "@/lib/launch/calendar-day";
import { launchDatesOf } from "@/lib/launch/launch-day";
import { foundingDates, foundingWindow, lastWholeDayText } from "./founding";
import { listingRefusal, pairingRefusal } from "./move-plan";
import { type AccountRecord, earlyStanding, entitlementsFor, heldForGood } from "./reader";
import { FEATURE_IDS, TIER_NAMES } from "./tier-table";

/**
 * The rules of the early users' script (Phase 30, plan 30-05; D-01, D-09, D-13, D-14, D-21, D-22): who is marked as an
 * early user, when the launch moment may be set or moved, which plans from the old Pro tag end and when, what the
 * founder is shown before and after, and what stops a run. All of it is decided in plain functions, so every branch is
 * proven here without Clerk or a database. `scripts/mark-early-users.ts` only fetches, asks these, and writes what
 * they hand back; its own text is held in `early-users-source.test.ts`.
 *
 * Account ids here are short and made up. No tier's name is typed: it is read from the tier table.
 */

const SOURCE = readFileSync(fileURLToPath(new URL("./early-users-plan.ts", import.meta.url)), "utf8");

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/\/\/.*$/, ""))
    .join("\n");
}

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Launch day in these tests: a Tuesday, 9 in the morning in Pacific time. */
const LAUNCH = new Date("2027-01-05T17:00:00.000Z");
const at = (from: Date, ms: number) => new Date(from.getTime() + ms);

/** An account made a number of milliseconds from the launch moment (negative is before it). */
const made = (id: string, fromLaunch: number): EarlyAccount => ({ id, createdAt: LAUNCH.getTime() + fromLaunch });

/** A row with nothing on it but what is passed. */
const row = (id: string, over: Partial<EarlyRow> = {}): EarlyRow => ({
  id,
  foundingLaunchAt: null,
  grantTier: null,
  grantSource: null,
  grantEndsAt: null,
  paidStatus: null,
  ...over,
});

/** The row the hand-marks script wrote for an account that carried the old Pro tag. */
const tagged = (id: string, over: Partial<EarlyRow> = {}): EarlyRow => row(id, { grantTier: "high", grantSource: "hand-mark", ...over });
/** The row the hand-marks script wrote for the site owner's own account. */
const ownerRow = (id: string, over: Partial<EarlyRow> = {}): EarlyRow => row(id, { grantTier: "high", grantSource: "site-owner", ...over });

/**
 * What the script's one batch does to the record, statement for statement (the statements themselves are pinned in
 * `early-users-source.test.ts`): on a move every held moment becomes the new one; each account the rules ask for gets a
 * row holding the moment, or the moment written onto its row where that row holds none; and every grant whose source is
 * the hand mark's gets the moment as its end date. Nothing else is changed.
 */
function applyRun(rows: readonly EarlyRow[], accounts: readonly EarlyAccount[], launchAt: Date, moving = false): EarlyRow[] {
  const plan = planEarlyUsers(accounts, rows, launchAt);
  const byId = new Map(rows.map((one) => [one.id, { ...one }]));
  if (moving) for (const one of byId.values()) if (one.foundingLaunchAt !== null) one.foundingLaunchAt = launchAt;
  for (const write of plan.toMark) {
    const existing = byId.get(write.clerkUserId);
    if (existing === undefined) byId.set(write.clerkUserId, row(write.clerkUserId, { foundingLaunchAt: write.foundingLaunchAt }));
    else if (existing.foundingLaunchAt === null) existing.foundingLaunchAt = write.foundingLaunchAt;
  }
  for (const one of byId.values()) if (one.grantSource === "hand-mark") one.grantEndsAt = launchAt;
  return [...byId.values()];
}

describe("readEarlyOptions: what the script was asked to do", () => {
  it("no option at all is a plain run on the development instance with no moment typed", () => {
    expect(readEarlyOptions([])).toEqual({
      status: "ok",
      check: false,
      production: false,
      verbose: false,
      launchAt: null,
      moveLaunchTo: null,
      launchSlipped: false,
    });
  });

  it("each plain option is read, in any order", () => {
    expect(readEarlyOptions(["--verbose", "--production", "--check"])).toMatchObject({ status: "ok", check: true, production: true, verbose: true });
  });

  it("--launch-at takes the word now, or an instant written with its own offset", () => {
    expect(readEarlyOptions(["--launch-at", "now"])).toMatchObject({ status: "ok", launchAt: "now", moveLaunchTo: null });
    expect(readEarlyOptions(["--launch-at", "2027-01-05T09:00:00-08:00"])).toMatchObject({ status: "ok", launchAt: LAUNCH });
    expect(readEarlyOptions(["--launch-at", "2027-01-05T17:00:00Z"])).toMatchObject({ status: "ok", launchAt: LAUNCH });
    expect(readEarlyOptions(["--launch-at", "2027-01-05T17:00Z"])).toMatchObject({ status: "ok", launchAt: LAUNCH });
    expect(readEarlyOptions(["--launch-at", "2027-01-05T18:00:00.250+01:00"])).toMatchObject({ status: "ok", launchAt: at(LAUNCH, 250) });
  });

  it("--move-launch-to takes the same two forms, and --check beside it is allowed: it shows what the move would do", () => {
    expect(readEarlyOptions(["--check", "--move-launch-to", "now"])).toMatchObject({ status: "ok", check: true, launchAt: null, moveLaunchTo: "now" });
    expect(readEarlyOptions(["--move-launch-to", "2027-01-05T09:00:00-08:00", "--launch-slipped", "--production", "--promised-launch-day", "2027-01-05"])).toMatchObject({
      status: "ok",
      moveLaunchTo: LAUNCH,
      launchSlipped: true,
      production: true,
    });
  });

  it.each([
    ["a date with no time", "2027-01-05"],
    ["a time with no offset", "2027-01-05T09:00:00"],
    ["a day the month does not have", "2027-02-30T09:00:00-08:00"],
    ["an hour the day does not have", "2027-01-05T25:00:00-08:00"],
    ["a second the minute does not have", "2027-01-05T09:00:60-08:00"],
    ["an offset no place has", "2027-01-05T09:00:00+19:00"],
    ["a day written the American way", "01/05/2027 9:00 AM"],
    ["a word that is not now", "today"],
    ["the word in capitals", "NOW"],
    ["nothing at all", ""],
  ])("a moment that is %s is refused", (_name, typed) => {
    for (const option of ["--launch-at", "--move-launch-to"]) {
      const read = readEarlyOptions([option, typed]);
      expect(read.status, `${option} ${typed}`).toBe("refused");
      if (read.status === "refused") {
        expect(read.reason).toContain(`${option} needs a moment after it`);
        expect(read.reason).toContain("Nothing was read or changed.");
      }
    }
  });

  it("a moment option with nothing after it, or with another option after it, is refused", () => {
    expect(readEarlyOptions(["--launch-at"]).status).toBe("refused");
    expect(readEarlyOptions(["--launch-at", "--check"]).status).toBe("refused");
    expect(readEarlyOptions(["--move-launch-to", "--production"]).status).toBe("refused");
  });

  it("both moments at once are refused", () => {
    const read = readEarlyOptions(["--launch-at", "now", "--move-launch-to", "now"]);
    expect(read).toEqual({
      status: "refused",
      reason:
        "--launch-at and --move-launch-to can't be typed together: the first says when launch is, the second moves a launch moment that is already on the record. Nothing was read or changed.",
    });
  });

  it("--launch-slipped with no move is refused", () => {
    for (const args of [["--launch-slipped"], ["--launch-slipped", "--launch-at", "now"], ["--check", "--launch-slipped"]]) {
      expect(readEarlyOptions(args)).toEqual({
        status: "refused",
        reason: "--launch-slipped only goes with --move-launch-to: it says a launch that was already marked has slipped by days. Nothing was read or changed.",
      });
    }
  });

  it("an option typed twice is refused", () => {
    expect(readEarlyOptions(["--launch-at", "now", "--launch-at", "now"]).status).toBe("refused");
    expect(readEarlyOptions(["--move-launch-to", "now", "--move-launch-to", "2027-01-05T17:00:00Z"]).status).toBe("refused");
  });

  it.each(["--chekc", "--Check", "check", "--remove-unmarked", "--launch-at=now", "-c", "", "--live", "now"])(
    "the unknown option %j is refused by name, so a mistyped --check can never become a run that writes",
    (unknown) => {
      const read = readEarlyOptions([unknown]);
      expect(read.status).toBe("refused");
      if (read.status === "refused") {
        // Plan 30-12 added --free-month-ends-in, and Phase 31's review --promised-launch-day, so the list of what the
        // script knows names them.
        expect(read.reason).toContain(
          "This script knows only --check, --production, --verbose, --launch-at, --move-launch-to, --launch-slipped, --free-month-ends-in, --promised-launch-day.",
        );
        expect(read.reason).toContain("Nothing was read or changed.");
      }
    },
  );

  it("a key or an account id typed where an option or a moment goes is never repeated back", () => {
    const key = "sk_live_made-up-key-with-words";
    const account = "user_made-up-account";
    for (const args of [[key], [account], ["--launch-at", key], ["--move-launch-to", account]]) {
      const read = readEarlyOptions(args);
      expect(read.status).toBe("refused");
      if (read.status === "refused") {
        expect(read.reason).not.toContain("made-up");
        expect(read.reason).not.toContain("sk_live_");
      }
    }
  });

  it("momentTyped turns the word now into the script's own clock, once, and passes an instant through", () => {
    const clock = at(LAUNCH, 5 * MINUTE);
    expect(momentTyped("now", clock)).toEqual(clock);
    expect(momentTyped(LAUNCH, clock)).toEqual(LAUNCH);
    expect(momentTyped(null, clock)).toBeNull();
  });
});

describe("launchVerdict: there is one launch moment (D-01, D-13)", () => {
  const NOW = at(LAUNCH, 10 * MINUTE);
  const nothing = { launchAt: null, moveLaunchTo: null };
  const ask = (over: Partial<Parameters<typeof launchVerdict>[0]>) =>
    launchVerdict({ typed: nothing, held: [], now: NOW, production: false, slipped: false, ...over });

  it("no moment held and none typed is refused: the first run must say when launch is", () => {
    const verdict = ask({});
    expect(verdict.status).toBe("refused");
    if (verdict.status === "refused") {
      expect(verdict.reason).toContain("the first run must say when launch is");
      expect(verdict.reason).toContain("Nothing was changed.");
    }
  });

  it("no moment held and one typed is the first run, with the typed moment", () => {
    expect(ask({ typed: { launchAt: LAUNCH, moveLaunchTo: null } })).toEqual({ status: "ok", kind: "first", launchAt: LAUNCH, movedFrom: null, slip: false });
  });

  it("a moment held and none typed goes ahead with the held one", () => {
    expect(ask({ held: [LAUNCH] })).toEqual({ status: "ok", kind: "held", launchAt: LAUNCH, movedFrom: null, slip: false });
  });

  it("a moment held and the very same one typed goes ahead with the held one", () => {
    expect(ask({ held: [LAUNCH], typed: { launchAt: new Date(LAUNCH.getTime()), moveLaunchTo: null } })).toMatchObject({ status: "ok", kind: "held", launchAt: LAUNCH });
  });

  it("a different moment typed later is refused, even one millisecond off, and the word now is a different moment", () => {
    for (const typed of [at(LAUNCH, 1), at(LAUNCH, -1), NOW]) {
      const verdict = ask({ held: [LAUNCH], typed: { launchAt: typed, moveLaunchTo: null } });
      expect(verdict.status).toBe("refused");
      if (verdict.status === "refused") {
        expect(verdict.reason).toContain("a launch moment is already on the record");
        expect(verdict.reason).toContain("Nothing was changed.");
      }
    }
  });

  it("a move with no moment held is refused: there is nothing to move", () => {
    const verdict = ask({ typed: { launchAt: null, moveLaunchTo: NOW } });
    expect(verdict.status).toBe("refused");
    if (verdict.status === "refused") expect(verdict.reason).toContain("there is nothing to move");
  });

  it("on production a first moment 47 hours from now is taken, either way, and one 49 hours from now is refused, either way", () => {
    for (const sign of [1, -1]) {
      expect(ask({ production: true, typed: { launchAt: at(NOW, sign * 47 * HOUR), moveLaunchTo: null } }).status).toBe("ok");
      const far = ask({ production: true, typed: { launchAt: at(NOW, sign * 49 * HOUR), moveLaunchTo: null } });
      expect(far.status).toBe("refused");
      if (far.status === "refused") expect(far.reason).toContain("on production a launch moment must be within 48 hours of now");
    }
  });

  it("off production a first moment may be any real time: the founder's sitting plays other days", () => {
    expect(ask({ typed: { launchAt: at(NOW, -90 * DAY), moveLaunchTo: null } }).status).toBe("ok");
    expect(ask({ typed: { launchAt: at(NOW, 90 * DAY), moveLaunchTo: null } }).status).toBe("ok");
  });

  it("a move to a later moment goes ahead and says where it moved from", () => {
    expect(ask({ production: true, held: [LAUNCH], typed: { launchAt: null, moveLaunchTo: NOW } })).toEqual({
      status: "ok",
      kind: "move",
      launchAt: NOW,
      movedFrom: LAUNCH,
      slip: false,
    });
  });

  it("on production a move to an earlier moment is refused, by one second or by a day, whatever else is typed", () => {
    for (const earlier of [at(LAUNCH, -1000), at(LAUNCH, -1), at(LAUNCH, -DAY)]) {
      for (const slipped of [false, true]) {
        const verdict = ask({ production: true, slipped, held: [LAUNCH], typed: { launchAt: null, moveLaunchTo: earlier } });
        expect(verdict).toEqual({
          status: "refused",
          reason: "Refusing to go on: on production a launch moment can only be moved later. Nothing was changed.",
        });
      }
    }
  });

  it("off production a move to an earlier moment is allowed: that is how the sitting plays day 61", () => {
    const earlier = at(LAUNCH, -61 * DAY);
    expect(ask({ held: [LAUNCH], typed: { launchAt: null, moveLaunchTo: earlier } })).toEqual({
      status: "ok",
      kind: "move",
      launchAt: earlier,
      movedFrom: LAUNCH,
      slip: false,
    });
  });

  it("on production a move of 49 hours is refused without --launch-slipped and allowed with it; one of 47 hours needs no word", () => {
    const held = at(NOW, -49 * HOUR);
    const typed = { launchAt: null, moveLaunchTo: NOW };
    const refused = ask({ production: true, held: [held], typed });
    expect(refused.status).toBe("refused");
    if (refused.status === "refused") {
      expect(refused.reason).toContain("more than 48 hours later");
      expect(refused.reason).toContain("--launch-slipped");
    }
    expect(ask({ production: true, slipped: true, held: [held], typed })).toEqual({ status: "ok", kind: "move", launchAt: NOW, movedFrom: held, slip: true });
    expect(ask({ production: true, held: [at(NOW, -47 * HOUR)], typed })).toMatchObject({ status: "ok", kind: "move", slip: false });
  });

  it("on production a move's own moment must be within 48 hours of now too, with or without the word for a slipped launch", () => {
    for (const slipped of [false, true]) {
      const verdict = ask({ production: true, slipped, held: [LAUNCH], typed: { launchAt: null, moveLaunchTo: at(NOW, 49 * HOUR) } });
      expect(verdict.status).toBe("refused");
    }
  });

  it("a move to the moment already held changes nothing and goes ahead as held", () => {
    expect(ask({ production: true, held: [LAUNCH], typed: { launchAt: null, moveLaunchTo: new Date(LAUNCH.getTime()) } })).toMatchObject({ status: "ok", kind: "held", launchAt: LAUNCH });
  });

  it("a record that holds more than one moment is refused unless the run moves them all to one, and a production move is judged against the latest", () => {
    const two = [LAUNCH, at(LAUNCH, HOUR)];
    const plain = ask({ held: two });
    expect(plain.status).toBe("refused");
    if (plain.status === "refused") expect(plain.reason).toContain("more than one launch moment");
    expect(ask({ held: two, typed: { launchAt: LAUNCH, moveLaunchTo: null } }).status).toBe("refused");
    expect(ask({ production: true, held: two, typed: { launchAt: null, moveLaunchTo: at(LAUNCH, 30 * MINUTE) } }).status).toBe("refused");
    expect(ask({ production: true, held: two, typed: { launchAt: null, moveLaunchTo: at(LAUNCH, 2 * HOUR) } })).toMatchObject({ status: "ok", kind: "move", movedFrom: LAUNCH });
  });

  it("a moment or a clock that is not a real time is refused", () => {
    expect(ask({ typed: { launchAt: new Date("not a time"), moveLaunchTo: null } }).status).toBe("refused");
    expect(ask({ held: [LAUNCH], typed: { launchAt: null, moveLaunchTo: new Date("not a time") } }).status).toBe("refused");
    expect(ask({ now: new Date("not a time"), typed: { launchAt: LAUNCH, moveLaunchTo: null } }).status).toBe("refused");
  });

  it("heldMoments reads each distinct moment once, earliest first, and nothing from a row that holds none", () => {
    const later = at(LAUNCH, HOUR);
    expect(heldMoments([row("a"), row("b", { foundingLaunchAt: later }), row("c", { foundingLaunchAt: LAUNCH }), row("d", { foundingLaunchAt: new Date(LAUNCH.getTime()) })])).toEqual([
      LAUNCH,
      later,
    ]);
    expect(heldMoments([row("a"), tagged("b")])).toEqual([]);
  });
});

describe("planEarlyUsers: who is marked (FOUND-01, D-14)", () => {
  it("an account made one millisecond before the moment is marked, one made at the moment is not, and one made after it is not", () => {
    const plan = planEarlyUsers([made("user_before", -1), made("user_at", 0), made("user_after", 1)], [], LAUNCH);
    expect(plan.toMark).toEqual([{ clerkUserId: "user_before", foundingLaunchAt: LAUNCH }]);
    expect(plan).toMatchObject({ listed: 3, madeBefore: 1, alreadyMarked: 0, toMarkPaying: 0 });
  });

  it("each thing it asks to be written is an account's id and the moment, and nothing else, for every account alike", () => {
    const accounts = [made("user_plain", -DAY), made("user_tagged", -DAY), made("user_owner", -DAY), made("user_billing", -DAY)];
    const rows = [tagged("user_tagged"), ownerRow("user_owner"), row("user_billing", { paidStatus: "active" })];
    const plan = planEarlyUsers(accounts, rows, LAUNCH);
    expect(plan.toMark).toEqual(accounts.map((account) => ({ clerkUserId: account.id, foundingLaunchAt: LAUNCH })));
    for (const write of plan.toMark) expect(Object.keys(write).sort()).toEqual(["clerkUserId", "foundingLaunchAt"]);
  });

  it("a row already marked is left exactly as it is: it is counted and never asked to be written again", () => {
    const earlier = at(LAUNCH, -HOUR);
    const plan = planEarlyUsers([made("user_a", -DAY), made("user_b", -DAY)], [row("user_a", { foundingLaunchAt: earlier })], LAUNCH);
    expect(plan.toMark).toEqual([{ clerkUserId: "user_b", foundingLaunchAt: LAUNCH }]);
    expect(plan.alreadyMarked).toBe(1);
  });

  it("an account made at or after the moment is never marked, however often it is asked", () => {
    const accounts = [made("user_new", 0), made("user_newer", DAY)];
    let rows: EarlyRow[] = [];
    for (let run = 0; run < 3; run += 1) {
      expect(planEarlyUsers(accounts, rows, LAUNCH).toMark).toEqual([]);
      rows = applyRun(rows, accounts, LAUNCH);
    }
    expect(rows).toEqual([]);
  });

  it("a second run with nothing new marks nobody and ends nothing", () => {
    const accounts = [made("user_a", -DAY), made("user_b", -HOUR), made("user_tagged", -DAY), made("user_owner", -DAY), made("user_late", MINUTE)];
    const rows = applyRun([tagged("user_tagged"), ownerRow("user_owner")], accounts, LAUNCH);
    expect(planEarlyUsers(accounts, rows, LAUNCH).toMark).toEqual([]);
    expect(planEarlyUsers(accounts, rows, LAUNCH).alreadyMarked).toBe(4);
    expect(handMarkEndings(rows, LAUNCH)).toEqual({ open: 0, elsewhere: 0, settled: 1 });
    expect(applyRun(rows, accounts, LAUNCH)).toEqual(rows);
  });

  it("a later run with the held moment marks only an account made before it that has none", () => {
    const rows = applyRun([], [made("user_a", -DAY)], LAUNCH);
    const plan = planEarlyUsers([made("user_a", -DAY), made("user_missed", -MINUTE), made("user_new", MINUTE)], rows, LAUNCH);
    expect(plan.toMark).toEqual([{ clerkUserId: "user_missed", foundingLaunchAt: LAUNCH }]);
  });

  it("an account deleted and made again is a new account made after the moment (D-14)", () => {
    const rows = applyRun([], [made("user_first-time", -DAY)], LAUNCH);
    // The webhook removed the old account's row; the new account has a new id and a new creation time.
    const plan = planEarlyUsers([made("user_second-time", DAY)], rows.filter((one) => one.id !== "user_first-time"), LAUNCH);
    expect(plan.toMark).toEqual([]);
  });

  it("the same account listed twice is one account, and when the two reads disagree the later creation time is believed", () => {
    const plan = planEarlyUsers([made("user_a", -DAY), made("user_a", -DAY), made("user_b", -DAY), made("user_b", MINUTE)], [], LAUNCH);
    expect(plan.listed).toBe(2);
    expect(plan.toMark).toEqual([{ clerkUserId: "user_a", foundingLaunchAt: LAUNCH }]);
  });

  it("among the accounts a run marks, those whose row holds a live plan are counted", () => {
    const accounts = [made("user_a", -DAY), made("user_b", -DAY), made("user_c", -DAY), made("user_d", -DAY), made("user_e", -DAY)];
    const rows = [
      row("user_a", { paidStatus: "active" }),
      row("user_b", { paidStatus: "past_due" }),
      row("user_c", { paidStatus: "trialing" }),
      row("user_d", { paidStatus: "canceled" }),
      row("user_e"),
    ];
    expect(planEarlyUsers(accounts, rows, LAUNCH).toMarkPaying).toBe(3);
    expect(payingAmong(rows, ["user_a", "user_d", "user_e", "user_nobody"])).toBe(1);
  });

  it("earlyAccountFrom keeps an account's id and the time it was made, and nothing else about the person", () => {
    const listed = { id: "user_a", createdAt: 1_800_000_000_000, firstName: "Somebody", emailAddresses: ["somebody@example.com"] };
    expect(earlyAccountFrom(listed)).toEqual({ id: "user_a", createdAt: 1_800_000_000_000 });
  });
});

describe("creationTimeRefusal: nothing is guessed about when an account was made", () => {
  const NOW = at(LAUNCH, HOUR);

  it("plausible times in milliseconds are allowed, up to a day ahead of this machine's clock", () => {
    expect(creationTimeRefusal([made("user_a", -400 * DAY), made("user_b", 0), { id: "user_c", createdAt: NOW.getTime() + DAY }], NOW)).toBeNull();
  });

  it.each([
    ["a time in seconds, which reads as 1970", LAUNCH.getTime() / 1000],
    ["a time before 2020", Date.UTC(2019, 11, 31)],
    ["a time more than a day ahead of now", LAUNCH.getTime() + HOUR + DAY + 1],
    ["no time at all", Number.NaN],
    ["a text", "2027-01-01" as unknown as number],
    ["nothing", undefined as unknown as number],
  ])("%s stops the run", (_name, createdAt) => {
    const refusal = creationTimeRefusal([made("user_a", -DAY), { id: "user_secret", createdAt }], NOW);
    expect(refusal).toBe(
      "Refusing to go on: Clerk gave a creation time that is not a plausible time for this many accounts: 1. Nothing is guessed about when an account was made. Nothing was changed.",
    );
    expect(refusal).not.toContain("user_");
  });
});

describe("handMarkEndings: only a grant from the old Pro tag ends (D-22)", () => {
  it("two open hand-mark grants beside the site owner's row, a paid plan's row and a row with no grant count two", () => {
    const rows = [tagged("user_a"), tagged("user_b"), ownerRow("user_owner"), row("user_paying", { paidStatus: "active" }), row("user_plain")];
    expect(handMarkEndings(rows, LAUNCH)).toEqual({ open: 2, elsewhere: 0, settled: 0 });
  });

  it("a record where they already end at the moment counts none to do", () => {
    const rows = [tagged("user_a", { grantEndsAt: LAUNCH }), tagged("user_b", { grantEndsAt: new Date(LAUNCH.getTime()) }), ownerRow("user_owner")];
    expect(handMarkEndings(rows, LAUNCH)).toEqual({ open: 0, elsewhere: 0, settled: 2 });
  });

  it("a hand-mark grant that ends at some other instant is counted on its own: after a move it follows the moment", () => {
    const rows = [tagged("user_a", { grantEndsAt: at(LAUNCH, -HOUR) }), tagged("user_b", { grantEndsAt: at(LAUNCH, 1) }), tagged("user_c")];
    expect(handMarkEndings(rows, LAUNCH)).toEqual({ open: 1, elsewhere: 2, settled: 0 });
  });

  it.each([
    ["the site owner's row with no end date", ownerRow("user_x")],
    ["the site owner's row with an end date", ownerRow("user_x", { grantEndsAt: at(LAUNCH, DAY) })],
    ["a grant from some other source", row("user_x", { grantTier: "high", grantSource: "founding-months" })],
    ["a grant with no source", row("user_x", { grantTier: "high" })],
    ["a row with no grant", row("user_x")],
    ["a paid plan's row with no grant", row("user_x", { paidStatus: "active" })],
    ["a source written in other letters", row("user_x", { grantTier: "high", grantSource: "Hand-Mark" })],
  ])("%s is never counted, whatever its tier or end date", (_name, other) => {
    expect(handMarkEndings([other], LAUNCH)).toEqual({ open: 0, elsewhere: 0, settled: 0 });
  });

  it("a paid plan on a hand-mark row changes nothing about it: the grant still ends", () => {
    expect(handMarkEndings([tagged("user_a", { paidStatus: "active" })], LAUNCH)).toEqual({ open: 1, elsewhere: 0, settled: 0 });
  });
});

describe("the site owner's own plan is out of the script's reach (D-21)", () => {
  it("one site owner's row beside two hand-mark rows counts 1, the endings count 2, and his account is written like any other", () => {
    const rows = [ownerRow("user_owner"), tagged("user_a"), tagged("user_b")];
    const accounts = [made("user_owner", -DAY), made("user_a", -DAY), made("user_b", -DAY)];
    expect(siteOwnerPlans(rows)).toBe(1);
    expect(handMarkEndings(rows, LAUNCH).open).toBe(2);
    expect(planEarlyUsers(accounts, rows, LAUNCH).toMark[0]).toEqual({ clerkUserId: "user_owner", foundingLaunchAt: LAUNCH });
    const after = applyRun(rows, accounts, LAUNCH);
    expect(after.find((one) => one.id === "user_owner")).toEqual(ownerRow("user_owner", { foundingLaunchAt: LAUNCH }));
    expect(siteOwnerPlans(after)).toBe(1);
  });

  it("hand-mark rows alone count 0: a row from the old tag is never taken for his", () => {
    expect(siteOwnerPlans([tagged("user_a"), tagged("user_b")])).toBe(0);
  });

  it.each([
    ["with an end date", ownerRow("user_x", { grantEndsAt: at(LAUNCH, 365 * DAY) })],
    ["on the lower tier", ownerRow("user_x", { grantTier: "low" })],
    ["with no tier", ownerRow("user_x", { grantTier: null })],
  ])("a site owner's row %s is not his plan as it should be, and is not counted", (_name, other) => {
    expect(siteOwnerPlans([other])).toBe(0);
  });

  it("on production a count of none stops the run before any write, look-first included, and says which script comes first", () => {
    expect(siteOwnerPlanRefusal(siteOwnerPlans([tagged("user_a"), tagged("user_b")]), true)).toBe(
      "Refusing to go on: no account in the record holds the site owner's own plan, and on production it must be there before anyone is marked. Run the hand-marks script first (scripts/move-hand-marks.ts): it is what writes that plan's row. Nothing was changed.",
    );
  });

  it("on production one account, or more than one, is allowed; off production nothing is refused", () => {
    expect(siteOwnerPlanRefusal(1, true)).toBeNull();
    expect(siteOwnerPlanRefusal(2, true)).toBeNull();
    expect(siteOwnerPlanRefusal(0, false)).toBeNull();
  });
});

describe("a move to a later moment, with accounts made between the old moment and the new one", () => {
  const LATER = at(LAUNCH, 12 * MINUTE);
  const before = [made("user_a", -DAY), made("user_tagged", -DAY), made("user_owner", -DAY)];
  const between = [made("user_between-a", MINUTE), made("user_between-b", 11 * MINUTE)];
  const after = [made("user_at-the-new-one", 12 * MINUTE), made("user_after", 13 * MINUTE)];
  const firstRun = applyRun([tagged("user_tagged"), ownerRow("user_owner")], before, LAUNCH);
  const accounts = [...before, ...between, ...after];
  const moved = applyRun(firstRun, accounts, LATER, true);
  const byId = new Map(moved.map((one) => [one.id, one]));

  it("every held moment becomes the new one", () => {
    expect(heldMoments(firstRun)).toEqual([LAUNCH]);
    expect(heldMoments(moved)).toEqual([LATER]);
    for (const account of before) expect(byId.get(account.id)?.foundingLaunchAt).toEqual(LATER);
  });

  it("the end date of every grant whose source is the hand mark's becomes the new one too, and the site owner's grant has none still", () => {
    expect(firstRun.find((one) => one.id === "user_tagged")?.grantEndsAt).toEqual(LAUNCH);
    expect(handMarkEndings(firstRun, LATER)).toEqual({ open: 0, elsewhere: 1, settled: 0 });
    expect(byId.get("user_tagged")).toMatchObject({ grantTier: "high", grantSource: "hand-mark", grantEndsAt: LATER, foundingLaunchAt: LATER });
    expect(handMarkEndings(moved, LATER)).toEqual({ open: 0, elsewhere: 0, settled: 1 });
    expect(byId.get("user_owner")).toEqual(ownerRow("user_owner", { foundingLaunchAt: LATER }));
  });

  it("the accounts made in between are marked", () => {
    expect(planEarlyUsers(accounts, firstRun, LATER).toMark).toEqual(between.map((account) => ({ clerkUserId: account.id, foundingLaunchAt: LATER })));
    for (const account of between) expect(byId.get(account.id)?.foundingLaunchAt).toEqual(LATER);
  });

  it("an account made at or after the new moment is not", () => {
    for (const account of after) expect(byId.has(account.id)).toBe(false);
  });

  it("no account's free month or 60 days ends earlier than it did", () => {
    const was = foundingDates(LAUNCH)!;
    for (const one of moved) {
      const now = foundingDates(one.foundingLaunchAt)!;
      expect(now.freeUntil.getTime()).toBeGreaterThanOrEqual(was.freeUntil.getTime());
      expect(now.halfPriceUntil.getTime()).toBeGreaterThanOrEqual(was.halfPriceUntil.getTime());
      expect(now.halfPriceUntil.getTime() - was.halfPriceUntil.getTime()).toBe(12 * MINUTE);
    }
  });

  it("the read-back is clean with --production", () => {
    const summary = summariseEarlyCheck({ accounts, rows: moved, launchAt: LATER, movedFrom: null, slip: false, production: true, stage: "read-back", siteOwnerPlansBefore: 1 });
    expect(summary).toMatchObject({ listed: 7, madeBefore: 5, alreadyMarked: 5, unmarked: 0, markedMadeAfter: 0, momentsHeld: 1, handMarkOpen: 0, handMarkElsewhere: 0, siteOwnerPlans: 1 });
    expect(summary.failures).toEqual([]);
    expect(earlyCheckFails(summary)).toBe(false);
  });
});

describe("neither at no instant: a once hand-marked account is never left with no plan (D-22, T-30-57)", () => {
  /** The record exactly as the script leaves a once hand-marked account, built by the script's own rules. */
  const left = applyRun([tagged("user_tagged")], [made("user_tagged", -100 * DAY)], LAUNCH)[0];
  const record: AccountRecord = { grantTier: left.grantTier, grantEndsAt: left.grantEndsAt, foundingLaunchAt: left.foundingLaunchAt };
  const dates = foundingDates(LAUNCH)!;
  const on = (now: Date) => entitlementsFor({ record, mode: "on", signedIn: true, view: null, now });

  it("the script leaves the top tier, the hand mark's source, and an end date equal to the launch moment", () => {
    expect(left).toEqual(tagged("user_tagged", { grantEndsAt: LAUNCH, foundingLaunchAt: LAUNCH }));
  });

  it("one millisecond before the moment: the top tier from the grant, and no early standing yet", () => {
    const now = at(LAUNCH, -1);
    expect(on(now).tier).toBe("high");
    expect(earlyStanding(record, now)).toBeNull();
    expect(heldForGood(record, now)).toBe(false);
  });

  it.each([
    ["at the moment", 0],
    ["one millisecond after it", 1],
  ])("%s: the lower paid tier from the free month, the two dates, and not held for good", (_name, ms) => {
    const now = at(LAUNCH, ms);
    expect(on(now).tier).toBe("low");
    expect(earlyStanding(record, now)).toEqual({ freeUntil: dates.freeUntil, halfPriceUntil: dates.halfPriceUntil, halfPriceEndedAt: null, freeMonthEnds: dates.freeUntil, firstPaymentAt: null });
    expect(heldForGood(record, now)).toBe(false);
  });

  it("one millisecond before the free month ends it is still the lower paid tier, and at its end the free month is over", () => {
    expect(on(at(dates.freeUntil, -1)).tier).toBe("low");
    expect(on(dates.freeUntil).tier).toBe("free");
  });

  it("at no instant from the day before launch to the free month's last millisecond is it the free tier", () => {
    const from = LAUNCH.getTime() - DAY;
    const to = dates.freeUntil.getTime() - 1;
    const instants = [from, LAUNCH.getTime() - 1, LAUNCH.getTime(), LAUNCH.getTime() + 1, to];
    for (let step = 1; step < 500; step += 1) instants.push(from + Math.floor(((to - from) * step) / 500));
    for (const time of instants) expect(on(new Date(time)).tier, new Date(time).toISOString()).not.toBe("free");
  });

  it("at interim, after the moment, the account has what every signed-in shaper has, and a new board no longer starts private", () => {
    const interim = (now: Date) => entitlementsFor({ record, mode: "interim", signedIn: true, view: null, now });
    const everyone = entitlementsFor({ record: null, mode: "interim", signedIn: true, view: null, now: at(LAUNCH, 1) });
    const after = interim(at(LAUNCH, 1));
    for (const feature of FEATURE_IDS) expect(after.has(feature), feature).toBe(everyone.has(feature));
    expect(after.limits).toEqual(everyone.limits);
    expect(after.has("private-by-default")).toBe(false);
    expect(interim(at(LAUNCH, -1)).has("private-by-default")).toBe(true);
  });
});

describe("summariseEarlyCheck: what the founder is shown, before and after", () => {
  const TOP = TIER_NAMES.high;
  const before = [made("user_a", -DAY), made("user_b", -HOUR), made("user_tagged-a", -DAY), made("user_tagged-b", -DAY), made("user_owner", -300 * DAY)];
  const accounts = [...before, made("user_late", MINUTE)];
  const firstRows = [tagged("user_tagged-a"), tagged("user_tagged-b"), ownerRow("user_owner"), row("user_b", { paidStatus: "active" })];
  const look = (over: Partial<Parameters<typeof summariseEarlyCheck>[0]> = {}) =>
    summariseEarlyCheck({ accounts, rows: firstRows, launchAt: LAUNCH, movedFrom: null, slip: false, production: true, stage: "look", siteOwnerPlansBefore: null, ...over });
  const marked = applyRun(firstRows, accounts, LAUNCH);
  const readBack = (over: Partial<Parameters<typeof summariseEarlyCheck>[0]> = {}) =>
    summariseEarlyCheck({ accounts, rows: marked, launchAt: LAUNCH, movedFrom: null, slip: false, production: true, stage: "read-back", siteOwnerPlansBefore: 1, ...over });

  it("the look before the first run: its counts", () => {
    expect(look()).toMatchObject({
      listed: 6,
      madeBefore: 5,
      alreadyMarked: 0,
      unmarked: 5,
      unmarkedPaying: 1,
      handMarkOpen: 2,
      handMarkElsewhere: 0,
      siteOwnerPlans: 1,
      markedMadeAfter: 0,
      momentsHeld: 0,
      failures: [],
    });
  });

  it("the look before the first run, word for word: counts and days, the days in Pacific time with the exact instant in brackets", () => {
    expect(earlyCheckLines(look())).toEqual([
      "Accounts Clerk listed: 6",
      "Made before the launch moment: 5",
      "Already marked as early users: 0",
      "Accounts this run would mark as early users: 5",
      "Of those, accounts that already pay for a plan: 1. They keep the plan and the price they agreed to.",
      `${TOP} plans from the old Pro tag that this run would end at the launch moment: 2`,
      `${TOP} plans from the old Pro tag with no end date: 2`,
      `${TOP} plans from the old Pro tag that end at some other instant than the launch moment: 0`,
      `The site owner's own plan: ${TOP}, no end date, on 1 account. This run does not change it.`,
      "Marked accounts that were made at or after their launch moment: 0",
      "The launch moment: Tuesday, January 5, 2027 at 9:00 AM Pacific time (2027-01-05T17:00:00.000Z)",
      "The free month's last whole day: Feb 4, 2027. It ends Friday, February 5, 2027 at 9:00 AM Pacific time (2027-02-05T17:00:00.000Z)",
      "The last whole day half price can be started: Mar 5, 2027. The 60 days end Saturday, March 6, 2027 at 9:00 AM Pacific time (2027-03-06T17:00:00.000Z)",
      "This was a look: nothing was written.",
    ]);
  });

  it("the read-back after the real run, word for word", () => {
    expect(earlyCheckLines(readBack())).toEqual([
      "Accounts Clerk listed: 6",
      "Made before the launch moment: 5",
      "Already marked as early users: 5",
      "Made before the launch moment and still not marked: 0",
      `${TOP} plans from the old Pro tag with no end date: 0`,
      `${TOP} plans from the old Pro tag that end at some other instant than the launch moment: 0`,
      `The site owner's own plan: ${TOP}, no end date, on 1 account. This run does not change it.`,
      "Marked accounts that were made at or after their launch moment: 0",
      "The launch moment: Tuesday, January 5, 2027 at 9:00 AM Pacific time (2027-01-05T17:00:00.000Z)",
      "The free month's last whole day: Feb 4, 2027. It ends Friday, February 5, 2027 at 9:00 AM Pacific time (2027-02-05T17:00:00.000Z)",
      "The last whole day half price can be started: Mar 5, 2027. The 60 days end Saturday, March 6, 2027 at 9:00 AM Pacific time (2027-03-06T17:00:00.000Z)",
      "Read back from the record: everything is as it should be.",
    ]);
    expect(earlyCheckFails(readBack())).toBe(false);
  });

  it("a check with nothing typed, after the run: nothing left to mark or to end, and no failure", () => {
    const summary = look({ rows: marked });
    expect(summary).toMatchObject({ unmarked: 0, handMarkOpen: 0, handMarkElsewhere: 0, alreadyMarked: 5, momentsHeld: 1, failures: [] });
    const lines = earlyCheckLines(summary);
    expect(lines).toContain("Accounts this run would mark as early users: 0");
    expect(lines).toContain(`${TOP} plans from the old Pro tag that this run would end at the launch moment: 0`);
    expect(lines).toContain(`${TOP} plans from the old Pro tag with no end date: 0`);
  });

  it("what a writing run says it did is what the database answered, in fixed sentences", () => {
    expect(writtenLines({ kind: "first", moved: 0, marked: 5, markedPaying: 1, ended: 2 })).toEqual([
      "Accounts marked as early users by this run: 5",
      "Of those, accounts that already pay for a plan: 1. They keep the plan and the price they agreed to.",
      `${TOP} plans from the old Pro tag ended by this run: 2`,
    ]);
    expect(writtenLines({ kind: "held", moved: 0, marked: 0, markedPaying: 0, ended: 0 })).toEqual([
      "Accounts marked as early users by this run: 0",
      "Of those, accounts that already pay for a plan: 0. They keep the plan and the price they agreed to.",
      `${TOP} plans from the old Pro tag ended by this run: 0`,
    ]);
    expect(writtenLines({ kind: "move", moved: 5, marked: 2, markedPaying: 1, ended: 2 })).toEqual([
      "Early users whose launch moment this run moved: 5",
      "Accounts marked as early users by this run: 2",
      "Of those, accounts that already pay for a plan: 1. They keep the plan and the price they agreed to.",
      `${TOP} plans from the old Pro tag whose end this run set to the new launch moment: 2`,
    ]);
  });

  it("after a writing run, an account made before the moment that is still not marked fails", () => {
    const summary = readBack({ accounts: [...accounts, made("user_missed", -MINUTE)] });
    expect(summary.unmarked).toBe(1);
    expect(summary.failures).toEqual(["FAILED: accounts made before the launch moment that are still not marked: 1. Run it again."]);
    expect(earlyCheckFails(summary)).toBe(true);
    expect(earlyCheckLines(summary).at(-1)).toBe("This check FAILED. Read the lines that start with FAILED.");
  });

  describe("a check typed on its own, once the record holds its launch moment, is a read-back and fails as one", () => {
    // Nothing typed (or the very moment the record holds): every writing run is behind it, so what a run must leave must be there.
    const alone = (over: Partial<Parameters<typeof summariseEarlyCheck>[0]> = {}) =>
      summariseEarlyCheck({ accounts, rows: marked, launchAt: LAUNCH, movedFrom: null, slip: false, production: true, stage: checkStage("held"), siteOwnerPlansBefore: null, ...over });

    it("checkStage: the record's own moment is read back; a first moment and a move are looked at", () => {
      expect(checkStage("held")).toBe("read-back");
      expect(checkStage("first")).toBe("look");
      expect(checkStage("move")).toBe("look");
    });

    it("with everything in place it passes, and says so in the read-back's own words", () => {
      const summary = alone();
      expect(summary.failures).toEqual([]);
      expect(earlyCheckFails(summary)).toBe(false);
      const lines = earlyCheckLines(summary);
      expect(lines).toContain("Made before the launch moment and still not marked: 0");
      expect(lines).toContain(`${TOP} plans from the old Pro tag with no end date: 0`);
      expect(lines.at(-1)).toBe("Read back from the record: everything is as it should be.");
      expect(lines).not.toContain("This was a look: nothing was written.");
    });

    it("an account made before the moment that is not marked fails it", () => {
      const summary = alone({ accounts: [...accounts, made("user_missed", -MINUTE)] });
      expect(summary.failures).toEqual(["FAILED: accounts made before the launch moment that are still not marked: 1. Run it again."]);
      expect(earlyCheckFails(summary)).toBe(true);
    });

    it("a plan from the old Pro tag left with no end date fails it, and so does one that ends at another instant", () => {
      const open = alone({ rows: marked.map((one) => (one.id === "user_tagged-a" ? { ...one, grantEndsAt: null } : one)) });
      expect(open.failures).toEqual([`FAILED: ${TOP} plans from the old Pro tag that still have no end date: 1.`]);
      expect(earlyCheckFails(open)).toBe(true);
      const elsewhere = alone({ rows: marked.map((one) => (one.id === "user_tagged-b" ? { ...one, grantEndsAt: new Date(LAUNCH.getTime() + MINUTE) } : one)) });
      expect(elsewhere.failures).toEqual([`FAILED: ${TOP} plans from the old Pro tag that end at some other instant than the launch moment: 1.`]);
      expect(earlyCheckFails(elsewhere)).toBe(true);
    });

    it("an account made after the moment is nothing left to mark: the check still passes", () => {
      const summary = alone({ accounts: [...accounts, made("user_later-still", DAY)] });
      expect(summary.unmarked).toBe(0);
      expect(earlyCheckFails(summary)).toBe(false);
    });

    it("the look before the first run, and the look at a move, still fail on none of these: nothing has been written for them yet", () => {
      const first = summariseEarlyCheck({ accounts, rows: firstRows, launchAt: LAUNCH, movedFrom: null, slip: false, production: true, stage: checkStage("first"), siteOwnerPlansBefore: null });
      expect(first.unmarked).toBeGreaterThan(0);
      expect(first.handMarkOpen).toBe(2);
      expect(earlyCheckFails(first)).toBe(false);
      const later = new Date(LAUNCH.getTime() + 10 * MINUTE);
      const move = summariseEarlyCheck({ accounts, rows: marked, launchAt: later, movedFrom: LAUNCH, slip: false, production: true, stage: checkStage("move"), siteOwnerPlansBefore: null });
      expect(move.unmarked).toBe(1);
      expect(earlyCheckFails(move)).toBe(false);
    });
  });

  it("the same account is no failure on a look: it is what a run would mark", () => {
    const summary = look({ rows: marked, accounts: [...accounts, made("user_missed", -MINUTE)] });
    expect(summary.unmarked).toBe(1);
    expect(summary.failures).toEqual([]);
  });

  it("a record that holds more than one moment fails, on a look and on a read-back", () => {
    const two = marked.map((one) => (one.id === "user_a" ? { ...one, foundingLaunchAt: at(LAUNCH, HOUR) } : one));
    for (const summary of [look({ rows: two }), readBack({ rows: two })]) {
      expect(summary.momentsHeld).toBe(2);
      expect(summary.failures).toContain("FAILED: the record holds more than one launch moment: 2. There must be exactly one.");
    }
  });

  it("after a writing run, a hand-mark grant left with no end date fails", () => {
    const open = marked.map((one) => (one.id === "user_tagged-a" ? { ...one, grantEndsAt: null } : one));
    const summary = readBack({ rows: open });
    expect(summary.handMarkOpen).toBe(1);
    expect(summary.failures).toEqual([`FAILED: ${TOP} plans from the old Pro tag that still have no end date: 1.`]);
  });

  it("after a writing run, a hand-mark grant that ends at another instant fails", () => {
    const off = marked.map((one) => (one.id === "user_tagged-b" ? { ...one, grantEndsAt: at(LAUNCH, 1) } : one));
    const summary = readBack({ rows: off });
    expect(summary.handMarkElsewhere).toBe(1);
    expect(summary.failures).toEqual([`FAILED: ${TOP} plans from the old Pro tag that end at some other instant than the launch moment: 1.`]);
  });

  it("the site owner's line for one account, and a --production summary that fails for none", () => {
    expect(earlyCheckLines(readBack())).toContain(`The site owner's own plan: ${TOP}, no end date, on 1 account. This run does not change it.`);
    const none = marked.map((one) => (one.id === "user_owner" ? row("user_owner", { foundingLaunchAt: LAUNCH }) : one));
    const summary = look({ rows: none });
    expect(summary.siteOwnerPlans).toBe(0);
    expect(summary.failures).toEqual(["FAILED: no account in the record holds the site owner's own plan. On production it must be there."]);
    expect(earlyCheckLines(summary)).toContain("The site owner's own plan: no account in the record holds it.");
  });

  it("off production no account holding the site owner's plan is a plain line and no failure", () => {
    const none = marked.map((one) => (one.id === "user_owner" ? row("user_owner", { foundingLaunchAt: LAUNCH }) : one));
    expect(look({ rows: none, production: false }).failures).toEqual([]);
    expect(readBack({ rows: none, production: false, siteOwnerPlansBefore: 0 }).failures).toEqual([]);
  });

  it("one before the run and none after it fails: the count must be the count as it was", () => {
    const ended = marked.map((one) => (one.id === "user_owner" ? { ...one, grantEndsAt: LAUNCH } : one));
    const summary = readBack({ rows: ended });
    expect(summary.siteOwnerPlans).toBe(0);
    expect(summary.failures).toContain("FAILED: the site owner's own plan was on 1 account before this run and is on 0 now. This run must never change it.");
    expect(earlyCheckFails(summary)).toBe(true);
  });

  it("two accounts holding the site owner's plan pass with a plain note", () => {
    const two = [...marked, ownerRow("user_owner-two", { foundingLaunchAt: LAUNCH })];
    const summary = readBack({ rows: two, accounts: [...accounts, made("user_owner-two", -DAY)], siteOwnerPlansBefore: 2 });
    expect(summary.failures).toEqual([]);
    const lines = earlyCheckLines(summary);
    expect(lines).toContain(`The site owner's own plan: ${TOP}, no end date, on 2 accounts. This run does not change it.`);
    expect(lines).toContain("More than one account holds the site owner's plan. That stops nothing; it is here so you know.");
  });

  it("a marked account made at or after its moment is a failure with --production and a plain note without it", () => {
    const late = [...marked, row("user_late", { foundingLaunchAt: LAUNCH })];
    const production = readBack({ rows: late });
    expect(production.markedMadeAfter).toBe(1);
    expect(production.failures).toEqual(["FAILED: marked accounts that were made at or after their launch moment: 1. An account made after launch is never an early user."]);
    const development = readBack({ rows: late, production: false });
    expect(development.markedMadeAfter).toBe(1);
    expect(development.failures).toEqual([]);
    expect(earlyCheckLines(development)).toContain("Marked accounts that were made at or after their launch moment: 1");
    expect(earlyCheckLines(development)).toContain("That is allowed off production only, where a launch moment may be moved earlier to play a later day.");
  });

  it("a move to an earlier moment off production is written and noted: every marked account then reads as made after it, and the run still passes", () => {
    const earlier = at(LAUNCH, -400 * DAY);
    const moved = applyRun(marked, accounts, earlier, true);
    const summary = summariseEarlyCheck({ accounts, rows: moved, launchAt: earlier, movedFrom: null, slip: false, production: false, stage: "read-back", siteOwnerPlansBefore: 1 });
    expect(summary).toMatchObject({ madeBefore: 0, alreadyMarked: 0, unmarked: 0, markedMadeAfter: 5, handMarkOpen: 0, handMarkElsewhere: 0 });
    expect(summary.failures).toEqual([]);
  });

  it("a marked row whose account Clerk did not list is counted on a line of its own and stops nothing", () => {
    const summary = readBack({ rows: [...marked, row("user_gone", { foundingLaunchAt: LAUNCH })] });
    expect(summary.markedNotListed).toBe(1);
    expect(summary.failures).toEqual([]);
    expect(earlyCheckLines(summary)).toContain("Marked rows whose account Clerk did not list this run: 1. Nothing is changed for them.");
  });

  it("the look before a move, just after the switch: what would move, who would be marked, and that the old tag's plans end at the new moment", () => {
    const later = at(LAUNCH, 12 * MINUTE);
    const summary = look({ rows: marked, accounts: [...accounts, made("user_between", 5 * MINUTE)], launchAt: later, movedFrom: LAUNCH });
    expect(summary).toMatchObject({ unmarked: 2, handMarkOpen: 0, handMarkElsewhere: 2, markedRows: 5, failures: [] });
    const lines = earlyCheckLines(summary);
    expect(lines).toContain("This run would move the launch moment 12 minutes later, from Tuesday, January 5, 2027 at 9:00 AM Pacific time (2027-01-05T17:00:00.000Z).");
    expect(lines).toContain("Early users whose free month and 60 days would end 12 minutes later, never earlier: 5");
    expect(lines).toContain("Accounts this run would mark as early users: 2");
    expect(lines).toContain(`${TOP} plans from the old Pro tag that this run would end at the new launch moment: 2`);
    expect(lines).toContain("The launch moment: Tuesday, January 5, 2027 at 9:12 AM Pacific time (2027-01-05T17:12:00.000Z)");
  });

  it("the look before a slipped launch says, in those words and with the count, that every free month starts again", () => {
    const later = at(LAUNCH, 3 * DAY + 2 * HOUR);
    const since = [made("user_since-a", DAY), made("user_since-b", 2 * DAY)];
    const summary = look({ rows: marked, accounts: [...accounts, ...since], launchAt: later, movedFrom: LAUNCH, slip: true });
    const lines = earlyCheckLines(summary);
    expect(lines).toContain("This run would move the launch moment 3 days and 2 hours later, from Tuesday, January 5, 2027 at 9:00 AM Pacific time (2027-01-05T17:00:00.000Z).");
    expect(lines).toContain("Launch slipped: this run would start every early user's free month again from the new launch moment, and would mark every account made since the old one: 3");
  });

  it("the look before a move to an earlier moment, off production, says so and that production would refuse it", () => {
    const earlier = at(LAUNCH, -61 * DAY);
    const lines = earlyCheckLines(look({ rows: marked, production: false, launchAt: earlier, movedFrom: LAUNCH }));
    expect(lines).toContain("This run would move the launch moment 61 days earlier, from Tuesday, January 5, 2027 at 9:00 AM Pacific time (2027-01-05T17:00:00.000Z).");
    expect(lines).toContain("On production this move would be refused: there a launch moment can only be moved later.");
    // The site owner's account was made 300 days before launch, so it alone is still made before a moment 61 days earlier.
    expect(lines).toContain("Marked accounts that would then read as made at or after the launch moment: 4");
  });

  it("no line names an account, whatever the ids are", () => {
    const secretAccounts = [made("user_secret_1", -DAY), made("user_secret_2", MINUTE)];
    const secretRows = [tagged("user_secret_1"), ownerRow("user_secret_3"), row("user_secret_2", { foundingLaunchAt: LAUNCH })];
    for (const stage of ["look", "read-back"] as const) {
      for (const production of [true, false]) {
        const summary = summariseEarlyCheck({ accounts: secretAccounts, rows: secretRows, launchAt: LAUNCH, movedFrom: at(LAUNCH, -HOUR), slip: true, production, stage, siteOwnerPlansBefore: 2 });
        const printed = earlyCheckLines(summary).join("\n");
        expect(printed).not.toContain("user_");
        expect(printed).not.toContain("secret");
        expect(summary.failures.join("\n")).not.toContain("user_");
      }
    }
    expect(writtenLines({ kind: "move", moved: 1, marked: 1, markedPaying: 0, ended: 1 }).join("\n")).not.toContain("user_");
  });

  it("every line is its fixed words with only numbers and days changing", () => {
    const blank = (lines: string[]) => lines.map((line) => line.replace(/\d+/g, "#"));
    const one = earlyCheckLines(look());
    const other = earlyCheckLines(
      summariseEarlyCheck({
        accounts: [...accounts, made("user_x", -DAY), made("user_y", -DAY)],
        rows: [...firstRows, tagged("user_x")],
        launchAt: LAUNCH,
        movedFrom: null,
        slip: false,
        production: true,
        stage: "look",
        siteOwnerPlansBefore: null,
      }),
    );
    expect(blank(other)).toEqual(blank(one));
  });

  it("momentText writes a day out in full in Pacific time, in winter and in summer, with the exact instant in brackets", () => {
    expect(momentText(LAUNCH)).toBe("Tuesday, January 5, 2027 at 9:00 AM Pacific time (2027-01-05T17:00:00.000Z)");
    expect(momentText(new Date("2027-07-04T19:05:00.000Z"))).toBe("Sunday, July 4, 2027 at 12:05 PM Pacific time (2027-07-04T19:05:00.000Z)");
    expect(momentText(new Date("2027-01-06T08:00:00.000Z"))).toBe("Wednesday, January 6, 2027 at 12:00 AM Pacific time (2027-01-06T08:00:00.000Z)");
  });
});

describe("the early users' accounts and rows, as the move's two guards read them", () => {
  const accounts = [made("user_a", -DAY), made("user_b", -DAY), made("user_a", -DAY)];
  const rows = [tagged("user_a", { foundingLaunchAt: LAUNCH }), row("user_c", { paidStatus: "active" })];

  it("the list is proved whole by the move's own rule: the distinct accounts read must equal Clerk's total", () => {
    expect(listingRefusal(accountsForGuards(accounts), 2)).toBeNull();
    expect(listingRefusal(accountsForGuards(accounts), 3)).toContain("the accounts were not read whole");
    expect(listingRefusal(accountsForGuards(accounts), undefined)).toContain("the accounts were not read whole");
  });

  it("the key and the database are proved to belong together by the move's own rule", () => {
    expect(pairingRefusal({ accounts: accountsForGuards(accounts), rows: rowsForGuards(rows), ownersInDatabase: 4, ownersListed: 0 })).toBeNull();
    expect(pairingRefusal({ accounts: accountsForGuards([made("user_x", -DAY)]), rows: rowsForGuards(rows), ownersInDatabase: 4, ownersListed: 0 })).toContain(
      "the Clerk key and the database do not belong together",
    );
  });

  it("the guards are handed ids and no mark: this script never reads the old tag or the site owner's role in Clerk", () => {
    expect(accountsForGuards(accounts)).toEqual([
      { id: "user_a", handMark: null, siteOwner: false },
      { id: "user_b", handMark: null, siteOwner: false },
      { id: "user_a", handMark: null, siteOwner: false },
    ]);
    expect(rowsForGuards(rows).map((one) => one.id)).toEqual(["user_a", "user_c"]);
  });
});

describe("--free-month-ends-in: a free month's end brought near, for a sitting on the development copy (plan 30-12, D-24)", () => {
  /** The script's own clock in these tests: an odd second, as a real one is. 200 minutes on is Feb 10, 9:50 in the evening UTC. */
  const CLOCK = new Date("2027-02-10T18:30:20.500Z");
  const NEAR = { freeMonthEndsInMinutes: 200 };
  const ok = { status: "ok", check: false, production: false, verbose: false, launchAt: null, launchSlipped: false };
  const reasonOf = (args: string[]) => {
    const read = readEarlyOptions(args);
    if (read.status !== "refused") throw new Error(`accepted: ${JSON.stringify(read)}`);
    return read.reason;
  };

  describe("the option", () => {
    it("takes a whole number of minutes, and is a move whose moment is still to be worked out", () => {
      expect(readEarlyOptions(["--free-month-ends-in", "200"])).toEqual({ ...ok, moveLaunchTo: NEAR });
      expect(readEarlyOptions(["--check", "--free-month-ends-in", "200"])).toEqual({ ...ok, check: true, moveLaunchTo: NEAR });
      expect(readEarlyOptions(["--free-month-ends-in", "125", "--verbose"])).toEqual({ ...ok, verbose: true, moveLaunchTo: { freeMonthEndsInMinutes: 125 } });
      expect(readEarlyOptions(["--free-month-ends-in", String(MOST_FREE_MONTH_MINUTES)])).toMatchObject({
        status: "ok",
        moveLaunchTo: { freeMonthEndsInMinutes: MOST_FREE_MONTH_MINUTES },
      });
    });

    it("125 minutes is the least, and 27 days the most, so the launch moment it works out is always in the past", () => {
      expect(LEAST_FREE_MONTH_MINUTES).toBe(125);
      expect(MOST_FREE_MONTH_MINUTES).toBe(27 * 24 * 60);
      // The least is past the two hours in which a plan is charged at once, so there is time to buy.
      expect(LEAST_FREE_MONTH_MINUTES * MINUTE).toBeGreaterThan(FIRST_PAYMENT_LEAD_MS);
    });

    it.each(["124", "0", "-200", "200.5", "2h", "now", "", "1e3", "0200", "2027-01-05T17:00:00Z", String(27 * 24 * 60 + 1), "99999999999"])(
      "refuses %j after it: a whole number of minutes, 125 or more",
      (typed) => {
        const reason = reasonOf(["--free-month-ends-in", typed]);
        expect(reason).toContain(`--free-month-ends-in needs a whole number of minutes after it, from ${LEAST_FREE_MONTH_MINUTES} to ${MOST_FREE_MONTH_MINUTES}`);
        expect(reason).toContain("Nothing was read or changed.");
      },
    );

    it("refuses it with nothing after it, with another option after it, and typed twice", () => {
      expect(reasonOf(["--free-month-ends-in"])).toContain("--free-month-ends-in needs a whole number of minutes");
      expect(reasonOf(["--free-month-ends-in", "--check"])).toContain("--free-month-ends-in needs a whole number of minutes");
      expect(reasonOf(["--free-month-ends-in", "200", "--free-month-ends-in", "300"])).toContain("--free-month-ends-in was typed more than once.");
    });

    it.each([
      [["--free-month-ends-in", "200", "--production"]],
      [["--production", "--free-month-ends-in", "200"]],
      [["--production", "--check", "--free-month-ends-in", "200"]],
      [["--free-month-ends-in", "200", "--production", "--launch-slipped"]],
      [["--free-month-ends-in", "200", "--production", "--move-launch-to", "now"]],
    ])("with --production it is refused by name, before anything is read (T-30-74): %j", (args) => {
      expect(readEarlyOptions(args)).toEqual({
        status: "refused",
        reason:
          "--free-month-ends-in is never taken with --production: it is for the development copy alone, where it brings a free month's end near for a test sitting. Nothing was read or changed.",
      });
    });

    it("it can't be typed beside a launch moment or a move: it works its own moment out", () => {
      for (const other of [["--launch-at", "now"], ["--move-launch-to", "now"], ["--move-launch-to", "2027-01-05T17:00:00Z"]]) {
        for (const args of [["--free-month-ends-in", "200", ...other], [...other, "--free-month-ends-in", "200"]]) {
          const reason = reasonOf(args);
          expect(reason).toContain("--free-month-ends-in can't be typed with --launch-at or --move-launch-to");
          expect(reason).toContain("Nothing was read or changed.");
        }
      }
    });

    it("--launch-slipped does not go with it: that word is for a production move", () => {
      expect(reasonOf(["--free-month-ends-in", "200", "--launch-slipped"])).toContain("--launch-slipped only goes with --move-launch-to");
    });

    it("a key typed where the minutes go is never repeated back", () => {
      const reason = reasonOf(["--free-month-ends-in", "sk_live_made-up-key-with-words"]);
      expect(reason).not.toContain("made-up");
      expect(reason).not.toContain("sk_live_");
    });

    it("freeMonthMinutesTyped says the minutes of this option, and nothing for any other moment", () => {
      expect(freeMonthMinutesTyped(NEAR)).toBe(200);
      expect(freeMonthMinutesTyped("now")).toBeNull();
      expect(freeMonthMinutesTyped(LAUNCH)).toBeNull();
      expect(freeMonthMinutesTyped(null)).toBeNull();
    });
  });

  describe("the launch moment it works out", () => {
    it("is the one whose free month ends that many minutes after the script's clock, to the millisecond", () => {
      const moment = momentTyped(NEAR, CLOCK);
      expect(moment).toEqual(new Date("2027-01-10T21:50:20.500Z"));
      expect(foundingDates(moment)?.freeUntil.getTime()).toBe(CLOCK.getTime() + 200 * MINUTE);
    });

    it("when no launch has that end it is a time that is not one, never nothing: nothing would read as no move typed", () => {
      const moment = momentTyped(NEAR, new Date("2027-03-29T10:00:00.000Z"));
      expect(moment).not.toBeNull();
      expect(Number.isNaN(moment?.getTime())).toBe(true);
    });
  });

  describe("the verdict", () => {
    const HELD = at(CLOCK, -MINUTE);
    const ask = (clock: Date, over: Partial<Parameters<typeof launchVerdict>[0]> = {}) =>
      launchVerdict({
        typed: { launchAt: null, moveLaunchTo: momentTyped(NEAR, clock) },
        held: [HELD],
        now: clock,
        production: false,
        slipped: false,
        freeMonthEndsIn: 200,
        ...over,
      });
    const refusedFor = (verdict: ReturnType<typeof launchVerdict>) => {
      if (verdict.status !== "refused") throw new Error(`went ahead: ${JSON.stringify(verdict)}`);
      return verdict.reason;
    };

    it("is a move of the record's launch moment to the one worked out, which is what --move-launch-to does", () => {
      const worked = new Date("2027-01-10T21:50:20.500Z");
      expect(ask(CLOCK)).toEqual({ status: "ok", kind: "move", launchAt: worked, movedFrom: HELD, slip: false });
      // The very verdict --move-launch-to gives for that moment typed out.
      expect(ask(CLOCK)).toEqual(launchVerdict({ typed: { launchAt: null, moveLaunchTo: worked }, held: [HELD], now: CLOCK, production: false, slipped: false }));
    });

    it("with nothing on the record there is nothing to move, as for any move", () => {
      expect(refusedFor(ask(CLOCK, { held: [] }))).toContain("no launch moment is on the record yet, so there is nothing to move");
    });

    it("on production it is refused by name, whatever reached it (T-30-74)", () => {
      const reason = refusedFor(ask(CLOCK, { production: true }));
      expect(reason).toContain("--free-month-ends-in is never taken with --production");
      expect(reason).toContain("Nothing was changed.");
    });

    it.each([
      ["Mar 29, 2027", "2027-03-29T10:00:00.000Z", "20:40 UTC on March 31, 2027"],
      ["Mar 30, 2027", "2027-03-30T10:00:00.000Z", "20:40 UTC on March 31, 2027"],
      ["Mar 31, 2027, up to the last minute that will not work", "2027-03-31T20:39:59.999Z", "20:40 UTC on March 31, 2027"],
      ["Dec 31, 2026", "2026-12-31T05:00:00.000Z", "20:40 UTC on December 31, 2026"],
      ["May 31, 2027, reached from the evening before", "2027-05-30T21:00:00.000Z", "20:40 UTC on May 31, 2027"],
    ])("when no launch has that end (%s) it stops, and says the first time of day at which it will work", (_name, clock, first) => {
      const reason = refusedFor(ask(new Date(clock)));
      expect(reason).toContain("no launch moment has a free month that ends 200 minutes from now");
      expect(reason).toContain(`It will work from ${first}.`);
      expect(reason).toContain("Nothing was changed.");
    });

    it("at the time it names it works, and a millisecond before it does not", () => {
      const first = new Date("2027-03-31T20:40:00.000Z");
      expect(ask(first)).toMatchObject({ status: "ok", kind: "move", launchAt: new Date("2027-03-01T00:00:00.000Z") });
      expect(ask(at(first, -1)).status).toBe("refused");
    });

    it("the time it names moves with the minutes asked for", () => {
      const reason = refusedFor(
        launchVerdict({
          typed: { launchAt: null, moveLaunchTo: momentTyped({ freeMonthEndsInMinutes: 125 }, new Date("2027-03-29T10:00:00.000Z")) },
          held: [HELD],
          now: new Date("2027-03-29T10:00:00.000Z"),
          production: false,
          slipped: false,
          freeMonthEndsIn: 125,
        }),
      );
      expect(reason).toContain("It will work from 21:55 UTC on March 31, 2027.");
    });

    it("with the minutes typed and no moment handed in it stops: it never goes on as a plain run", () => {
      expect(refusedFor(ask(CLOCK, { typed: { launchAt: null, moveLaunchTo: null } }))).toContain("no launch moment has a free month that ends 200 minutes from now");
    });

    it("a moment whose free month does not end then is refused: only the one worked out is ever written", () => {
      for (const other of [at(new Date("2027-01-10T21:50:20.500Z"), 1), CLOCK, LAUNCH]) {
        expect(refusedFor(ask(CLOCK, { typed: { launchAt: null, moveLaunchTo: other } }))).toContain("is not the one whose free month ends 200 minutes from now");
      }
    });

    it("it never sets the first launch moment", () => {
      expect(ask(CLOCK, { typed: { launchAt: new Date("2027-01-10T21:50:20.500Z"), moveLaunchTo: null } }).status).toBe("refused");
    });

    it.each([124, 0, -200, 200.5, Number.NaN, 27 * 24 * 60 + 1])("minutes that are not a whole number from 125 (%s) are refused here as well", (minutes) => {
      expect(ask(CLOCK, { freeMonthEndsIn: minutes }).status).toBe("refused");
    });

    it("with no minutes handed in, every verdict is what it was before the option", () => {
      const before = { typed: { launchAt: null, moveLaunchTo: at(LAUNCH, 12 * MINUTE) }, held: [LAUNCH], now: at(LAUNCH, 13 * MINUTE), production: false, slipped: false };
      expect(launchVerdict({ ...before, freeMonthEndsIn: null })).toEqual(launchVerdict(before));
    });
  });

  describe("a sitting: --move-launch-to now, then --free-month-ends-in 200", () => {
    /** An account from long ago, and a test account made two minutes before the sitting's second command. */
    const old: EarlyAccount = { id: "user_old", createdAt: CLOCK.getTime() - 90 * DAY };
    const fresh: EarlyAccount = { id: "user_fresh-test", createdAt: CLOCK.getTime() - 2 * MINUTE };
    /** Made after the first command, so nothing ever marked it. */
    const later: EarlyAccount = { id: "user_made-later", createdAt: CLOCK.getTime() - 30 * 1000 };
    const firstLaunch = at(CLOCK, -60 * DAY);
    const start = applyRun([], [old], firstLaunch);

    // 1. --move-launch-to now, a minute before: the fresh test account is marked with that moment.
    const movedAt = at(CLOCK, -MINUTE);
    const first = launchVerdict({ typed: { launchAt: null, moveLaunchTo: momentTyped("now", movedAt) }, held: heldMoments(start), now: movedAt, production: false, slipped: false });
    const afterMove = applyRun(start, [old, fresh], movedAt, true);

    // 2. --free-month-ends-in 200, by the script's own steps.
    const options = readEarlyOptions(["--free-month-ends-in", "200"]);
    if (options.status !== "ok") throw new Error("the option was refused");
    const verdict = launchVerdict({
      typed: { launchAt: momentTyped(options.launchAt, CLOCK), moveLaunchTo: momentTyped(options.moveLaunchTo, CLOCK) },
      held: heldMoments(afterMove),
      now: CLOCK,
      production: options.production,
      slipped: options.launchSlipped,
      freeMonthEndsIn: freeMonthMinutesTyped(options.moveLaunchTo),
    });
    if (verdict.status !== "ok") throw new Error(verdict.reason);
    const accounts = [old, fresh, later];
    const afterNear = applyRun(afterMove, accounts, verdict.launchAt, verdict.kind === "move");
    const rowOf = (id: string) => afterNear.find((one) => one.id === id);

    it("the first command marked the test account a minute ago", () => {
      expect(first).toMatchObject({ status: "ok", kind: "move", launchAt: movedAt });
      expect(afterMove.find((one) => one.id === "user_fresh-test")?.foundingLaunchAt).toEqual(movedAt);
    });

    it("the second moves every row that holds a launch moment to the one worked out, the account made after it included", () => {
      expect(verdict).toMatchObject({ kind: "move", launchAt: new Date("2027-01-10T21:50:20.500Z"), movedFrom: movedAt });
      expect(fresh.createdAt).toBeGreaterThan(verdict.launchAt.getTime());
      expect(rowOf("user_fresh-test")?.foundingLaunchAt).toEqual(verdict.launchAt);
      expect(rowOf("user_old")?.foundingLaunchAt).toEqual(verdict.launchAt);
      expect(heldMoments(afterNear)).toEqual([verdict.launchAt]);
    });

    it("the test account reads as an early user with exactly 200 minutes of free month left, and half price open", () => {
      const window = foundingWindow(rowOf("user_fresh-test")?.foundingLaunchAt, CLOCK);
      expect(window).toMatchObject({ early: true, freeMonthOpen: true, halfPriceOpen: true });
      expect((window.dates?.freeUntil.getTime() ?? 0) - CLOCK.getTime()).toBe(200 * MINUTE);

      const record: AccountRecord = { grantTier: null, grantEndsAt: null, foundingLaunchAt: rowOf("user_fresh-test")?.foundingLaunchAt ?? null };
      const standing = earlyStanding(record, CLOCK);
      expect(standing?.freeUntil).toEqual(at(CLOCK, 200 * MINUTE));
      expect(standing?.freeMonthEnds).toEqual(at(CLOCK, 200 * MINUTE));
      expect(entitlementsFor({ record, mode: "on", signedIn: true, view: null, now: CLOCK }).tier).toBe("low");
      // A minute before the free month ends it is still open, and at its end it is over.
      expect(earlyStanding(record, at(CLOCK, 199 * MINUTE))?.freeUntil).toEqual(at(CLOCK, 200 * MINUTE));
      expect(entitlementsFor({ record, mode: "on", signedIn: true, view: null, now: at(CLOCK, 200 * MINUTE) }).tier).toBe("free");
    });

    it("a plan bought then has its first payment at that end: there is time to buy before the last two hours", () => {
      const ends = at(CLOCK, 200 * MINUTE);
      expect(firstPaymentLaterAt(ends, CLOCK.getTime())).toEqual(ends);
      expect(firstPaymentLaterAt(ends, CLOCK.getTime() + 80 * MINUTE)).toEqual(ends);
      // Inside the last two hours a plan is charged at once.
      expect(firstPaymentLaterAt(ends, CLOCK.getTime() + 81 * MINUTE)).toBeNull();
    });

    it("it marks nobody new who was made after the new moment: that account has no row and is no early user", () => {
      expect(planEarlyUsers(accounts, afterMove, verdict.launchAt).toMark).toEqual([]);
      expect(rowOf("user_made-later")).toBeUndefined();
      expect(afterNear).toHaveLength(2);
    });

    it("the look before it says how far the moment would move back, and that the account made after it is allowed off production", () => {
      const summary = summariseEarlyCheck({
        accounts,
        rows: afterMove,
        launchAt: verdict.launchAt,
        movedFrom: verdict.movedFrom,
        slip: verdict.slip,
        production: false,
        stage: checkStage(verdict.kind),
        siteOwnerPlansBefore: null,
      });
      expect(summary).toMatchObject({ stage: "look", markedMadeAfter: 1, alreadyMarked: 1, unmarked: 0 });
      expect(summary.failures).toEqual([]);
      const lines = earlyCheckLines(summary);
      expect(lines[0]).toMatch(/^This run would move the launch moment 30 days and 20 hours earlier, from /);
      expect(lines).toContain("Marked accounts that would then read as made at or after the launch moment: 1");
      expect(lines).toContain("That is allowed off production only, where a launch moment may be moved earlier to play a later day.");
      expect(lines).toContain("This was a look: nothing was written.");
    });

    it("the read-back after it passes, with the same note about the account made after the moment", () => {
      const summary = summariseEarlyCheck({ accounts, rows: afterNear, launchAt: verdict.launchAt, movedFrom: null, slip: false, production: false, stage: "read-back", siteOwnerPlansBefore: 0 });
      expect(summary).toMatchObject({ markedMadeAfter: 1, unmarked: 0, momentsHeld: 1 });
      expect(earlyCheckFails(summary)).toBe(false);
      const lines = earlyCheckLines(summary);
      expect(lines).toContain("Marked accounts that were made at or after their launch moment: 1");
      expect(lines).toContain("That is allowed off production only, where a launch moment may be moved earlier to play a later day.");
      expect(lines).toContain("Read back from the record: everything is as it should be.");
    });

    it("a plan the old Pro tag gave ends at the new moment, as on any move, and the site owner's own plan is not touched", () => {
      const rows = applyRun([tagged("user_tagged", { foundingLaunchAt: movedAt, grantEndsAt: movedAt }), ownerRow("user_owner", { foundingLaunchAt: movedAt })], [], verdict.launchAt, true);
      expect(rows.find((one) => one.id === "user_tagged")).toMatchObject({ grantEndsAt: verdict.launchAt, foundingLaunchAt: verdict.launchAt });
      expect(rows.find((one) => one.id === "user_owner")).toEqual(ownerRow("user_owner", { foundingLaunchAt: verdict.launchAt }));
    });
  });

  describe("the script", () => {
    const script = readFileSync(fileURLToPath(new URL("../../scripts/mark-early-users.ts", import.meta.url)), "utf8");
    const header = script.split("*/")[0].replace(/\s*\n \*\s*/g, " ");
    const code = stripComments(script);

    it("hands the minutes to the verdict beside the moment worked out from its own clock, and has no path of its own for the option", () => {
      expect(code).toMatch(/typed: \{ launchAt: momentTyped\(options\.launchAt, clock\), moveLaunchTo: momentTyped\(options\.moveLaunchTo, clock\) \},/);
      expect(code).toMatch(/slipped: options\.launchSlipped,\s*freeMonthEndsIn: freeMonthMinutesTyped\(options\.moveLaunchTo\),\s*\}\);/);
      expect(code.match(/freeMonth/g) ?? []).toHaveLength(3);
      // The move is still the one statement, taken whenever the verdict is a move.
      expect(code.match(/verdict\.kind === "move"/g) ?? []).toHaveLength(1);
    });

    it("the help text names the option and says it is for the development copy, never production", () => {
      expect(header).toContain("`--free-month-ends-in <minutes>`");
      expect(header).toContain("for the development copy");
      expect(header).toContain("refused with `--production`");
      expect(header).toContain("a whole number, 125 or more");
    });

    it("the help text says what it is for: a first payment a few hours ahead, with time to buy before the last two hours", () => {
      expect(header).toContain("so a free month's end, and with it a first payment, falls a few hours ahead");
      expect(header).toContain("far enough that there is time to buy before the last two hours, when a plan is charged at once");
    });

    it("the help text says it comes after --move-launch-to now, and that the note about accounts made after the moment is expected", () => {
      expect(header).toContain("It comes second, after `--move-launch-to now`");
      expect(header).toContain("is expected here");
      expect(header).toContain("npx --no-install vercel env run -- npx --no-install tsx scripts/mark-early-users.ts --free-month-ends-in 200");
    });

    it("the help text says what happens on a day no launch has that end", () => {
      expect(header).toContain("it stops, writes nothing, and says the first time of day (UTC) at which it will work");
    });
  });
});

describe("--promised-launch-day: the days a run would write are the days the site and the email named (Phase 31's review, WR-02)", () => {
  const DAY = "2027-01-12";
  /** An instant on launch day by California's winter clock. */
  const clock = (time: string, day = DAY) => new Date(`${day}T${time}:00-08:00`);
  const nothing = { launchAt: null, moveLaunchTo: null };
  const ask = (launchAt: Date, promisedLaunchDay: string | undefined, over: Partial<Parameters<typeof launchVerdict>[0]> = {}) =>
    launchVerdict({ typed: { launchAt, moveLaunchTo: null }, held: [], now: launchAt, production: true, slipped: false, promisedLaunchDay, ...over });
  const reasonOf = (verdict: ReturnType<typeof launchVerdict>) => (verdict.status === "refused" ? verdict.reason : null);

  describe("the option", () => {
    it("takes a day written YYYY-MM-DD, beside any other option", () => {
      expect(readEarlyOptions(["--production", "--check", "--launch-at", "now", "--promised-launch-day", DAY])).toEqual({
        status: "ok",
        check: true,
        production: true,
        verbose: false,
        launchAt: "now",
        moveLaunchTo: null,
        launchSlipped: false,
        promisedLaunchDay: DAY,
      });
      expect(readEarlyOptions(["--promised-launch-day", DAY, "--move-launch-to", "now"])).toMatchObject({ status: "ok", promisedLaunchDay: DAY });
      expect(readEarlyOptions(["--check", "--promised-launch-day", DAY])).toMatchObject({ status: "ok", promisedLaunchDay: DAY });
    });

    it("on production it can't be left off a run that writes a launch moment, and a look may go without it", () => {
      for (const args of [["--launch-at", "now"], ["--move-launch-to", "now"], ["--move-launch-to", "now", "--launch-slipped"]]) {
        const refusal = readEarlyOptions(["--production", ...args]);
        expect(refusal.status === "refused" && refusal.reason).toContain("needs --promised-launch-day");
        expect(readEarlyOptions([...args, "--promised-launch-day", DAY, "--production"])).toMatchObject({ status: "ok", promisedLaunchDay: DAY });
        expect(readEarlyOptions(["--production", "--check", ...args]).status).toBe("ok");
        expect(readEarlyOptions(args).status).toBe("ok");
      }
      expect(readEarlyOptions(["--production"]).status).toBe("ok");
    });

    it("left out, no day is promised", () => {
      const read = readEarlyOptions(["--launch-at", "now"]);
      expect(read.status === "ok" && read.promisedLaunchDay).toBeUndefined();
    });

    it.each(["", "now", "2027-1-12", "2027-02-30", "2027-01-12T09:00:00-08:00", "Jan 12, 2027", " 2027-01-12", "--check"])("refuses %j after it, and says nothing back", (typed) => {
      expect(readEarlyOptions(["--promised-launch-day", typed])).toEqual({
        status: "refused",
        reason: "--promised-launch-day needs a day after it, written like 2027-01-12: the launch day the site and the email named. Nothing was read or changed.",
      });
    });

    it("refuses it with nothing after it, and typed twice", () => {
      expect(readEarlyOptions(["--launch-at", "now", "--promised-launch-day"]).status).toBe("refused");
      expect(readEarlyOptions(["--promised-launch-day", DAY, "--promised-launch-day", DAY]).status).toBe("refused");
    });
  });

  it.each(["04:00", "09:00", "12:00", "15:59"])("at %s in California on the promised day the run goes ahead, as it would without the option", (time) => {
    const verdict = ask(clock(time), DAY);
    expect(verdict).toMatchObject({ status: "ok", kind: "first", launchAt: clock(time) });
    expect(verdict).toEqual(ask(clock(time), undefined));
  });

  it("just after midnight in California it stops, because a shaper in Hawaii would get a day less, and says which day and where", () => {
    expect(reasonOf(ask(clock("00:30"), DAY))).toBe(
      "Refusing to go on: from this launch moment the free month's last whole day in Hawaii would be Feb 10, 2027, and the launch day promised, 2027-01-12, gives Feb 11, 2027. Nothing was changed.",
    );
  });

  it("the evening before, and any other day, it stops", () => {
    for (const day of ["2027-01-11", "2027-01-13", "2027-02-12", "2026-01-12"]) expect(reasonOf(ask(clock("12:00"), day)), day).toContain("Refusing to go on: from this launch moment");
    expect(reasonOf(ask(clock("20:00", "2027-01-11"), DAY))).toContain("Refusing to go on: from this launch moment");
  });

  it("late on a day after the 28th, the free month would end a day early in California too, and it stops", () => {
    const verdict = ask(clock("17:00", "2027-01-29"), "2027-01-29");
    expect(reasonOf(verdict)).toContain("last whole day in California would be Feb 26, 2027");
    expect(reasonOf(verdict)).toContain("gives Feb 27, 2027");
  });

  it("on the 28th to the 31st the free month can end on the same day from another launch day, and the half-price day tells them apart", () => {
    expect(reasonOf(ask(clock("12:00", "2027-01-29"), "2027-01-28"))).toContain("the last whole day for half price in California would be Mar 29, 2027");
  });

  it("a move and a read-back are held to it as a first run is", () => {
    const held = [clock("12:00")];
    const moved = (time: string) => ask(clock(time), DAY, { typed: { launchAt: null, moveLaunchTo: clock(time) }, held });
    expect(moved("12:10")).toMatchObject({ status: "ok", kind: "move" });
    expect(reasonOf(moved("23:50"))).toBeNull();
    expect(reasonOf(ask(clock("00:10", "2027-01-13"), DAY, { typed: { launchAt: null, moveLaunchTo: clock("00:10", "2027-01-13") }, held }))).toContain("Refusing to go on: from this launch moment");
    expect(ask(clock("12:00"), DAY, { typed: nothing, held })).toMatchObject({ status: "ok", kind: "held" });
    expect(reasonOf(ask(clock("12:00"), "2027-01-19", { typed: nothing, held }))).toContain("Refusing to go on: from this launch moment");
  });

  it("a run that would be refused anyway keeps its own reason", () => {
    expect(reasonOf(ask(clock("12:00"), "2027-01-19", { typed: nothing }))).toContain("the first run must say when launch is");
  });

  it("without it nothing is asked, at any hour: the founder's sittings on the development copy use the script as it was", () => {
    for (const time of ["00:00", "03:00", "17:00", "23:59"]) {
      for (const production of [false, true]) {
        expect(ask(clock(time), undefined, { production })).toEqual({ status: "ok", kind: "first", launchAt: clock(time), movedFrom: null, slip: false });
      }
    }
  });

  it("it goes ahead on exactly the hours at which the record's days are the ones the site and the email named, in California and in Hawaii", () => {
    // The site's and the email's own rule is the judge. The script's rules may not import it, so it is asked here.
    const zones = ["America/Los_Angeles", "Pacific/Honolulu"];
    let taken = 0;
    for (let day = "2027-01-01"; day < "2028-03-02"; day = addDays(day, 11)) {
      const said = launchDatesOf(day)!;
      for (let hour = -6; hour < 40; hour += 3) {
        const launchAt = at(new Date(`${day}T00:00:00Z`), hour * HOUR);
        const dates = foundingDates(launchAt)!;
        const kept = zones.every((zone) => lastWholeDayText(dates.freeUntil, zone) === said.lastFreeDay && lastWholeDayText(dates.halfPriceUntil, zone) === said.halfPriceDay);
        expect(ask(launchAt, day).status, `${day}, hour ${hour}`).toBe(kept ? "ok" : "refused");
        if (kept) taken += 1;
      }
    }
    expect(taken).toBeGreaterThan(100);
  });

  describe("the script", () => {
    const script = readFileSync(fileURLToPath(new URL("../../scripts/mark-early-users.ts", import.meta.url)), "utf8");

    it("hands the promised day to the verdict, which is judged before the check and before any write", () => {
      const code = stripComments(script);
      expect(code).toMatch(/const verdict = launchVerdict\(\{\s*promisedLaunchDay: options\.promisedLaunchDay,/);
      expect(code.match(/promisedLaunchDay/g)).toHaveLength(2);
      expect(code.indexOf("options.promisedLaunchDay")).toBeLessThan(code.search(/if\s*\(options\.check\)\s*\{/));
      expect(code.indexOf("options.promisedLaunchDay")).toBeLessThan(code.search(/\.\s*batch\s*\(/));
    });

    it("its help text puts the option on the production lines", () => {
      const lines = script.split("\n").filter((line) => line.includes("EARLY_ENV_FILE=<file> npx"));
      expect(lines).toHaveLength(3);
      for (const line of lines) expect(line).toContain("--promised-launch-day <YYYY-MM-DD>");
    });
  });
});

describe("the early users' rules reach nothing but the dates, the move's rules and the tier table", () => {
  const CODE = stripComments(SOURCE);

  it("its only imports are ./founding, ./move-plan and ./tier-table", () => {
    const imports = [...CODE.matchAll(/(?:^|\n)\s*import\s+[^;]*?from\s+["']([^"']+)["']/g)].map((found) => found[1]);
    expect(imports.sort()).toEqual(["./founding", "./move-plan", "./tier-table"]);
    expect(CODE).not.toMatch(/\bimport\s*\(|\brequire\s*\(/);
  });

  it("it names no database, no Clerk package, no file access and no setting", () => {
    expect(CODE).not.toMatch(/drizzle|@clerk|node:|process\.env|\bfetch\s*\(/);
  });

  it("the days it prints are the one rule's days", () => {
    expect(CODE).toMatch(/foundingDates\(/);
    expect(CODE).toMatch(/lastWholeDayText\(/);
    expect(CODE).toContain('"America/Los_Angeles"');
  });

  it("which row is the site owner's and which came from the old tag is the move's own word, never typed again here", () => {
    expect(CODE).toMatch(/\bSITE_OWNER_SOURCE\b/);
    expect(CODE).toMatch(/\bHAND_MARK_SOURCE\b/);
    expect(CODE).toMatch(/\bkeepsPro\(/);
    expect(CODE).not.toMatch(/["'`]hand-mark["'`]|["'`]site-owner["'`]/);
  });

  it("it types no tier's name: the name it prints is read from the tier table", () => {
    for (const name of Object.values(TIER_NAMES)) expect(CODE).not.toMatch(new RegExp(`\\b${name}\\b`));
    expect(CODE).toMatch(/TIER_NAMES\.high/);
  });
});
