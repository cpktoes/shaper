/**
 * MARKS THE EARLY USERS, AND ENDS THE PLANS THE OLD PRO TAG GAVE (Phase 30, plan 30-05; D-01, D-09, D-14, D-21, D-22).
 *
 * Everyone who had an account before launch is an early user: one free month on the lower paid plan, then half price
 * for as long as they stay on a paid plan. What makes an account an early user is one stored moment on its record, the
 * launch moment, and this script is the only thing that writes it. The founder runs it himself, on launch day, after
 * looking first.
 *
 * What it does, and what it can never do:
 *
 * - It only reads Clerk. It lists the accounts, keeps each one's id and the time it was made, and nothing else about
 *   a person. It never reads the old Pro tag there and never changes an account.
 * - A run with `--check` writes nothing. With a first moment or a move typed, it says, in counts and plain days,
 *   exactly what that run would do. Typed on its own once the record holds its launch moment, it is the read-back: it
 *   fails, with exit code 1, when an account made before the moment is not marked or a plan from the old Pro tag has
 *   no end date or ends at another instant.
 * - A real run is one batch, written together or not at all. It writes two columns and no other:
 *     1. the launch moment, onto the record of every account made before that moment that has none (a new row holding
 *        only the account and the moment, or the moment written onto a row that exists and holds none);
 *     2. the end date of a grant, and only of a grant whose source is the hand mark's: every plan the old Pro tag gave
 *        is given the launch moment as its end date, so it ends at the very instant the free month starts and no
 *        account is ever left with neither (D-22).
 *   It never sets a grant's tier or source, never deletes a row, and never touches a board or any other table.
 * - The site owner's own plan is out of its reach: the one statement that names a grant's column carries its own
 *   condition, the hand mark's source, and his row's source is the site owner's. Every look and every read-back counts
 *   the accounts that hold his plan and says so on a line of its own. On production a run stops before it writes when
 *   no account holds it, and the read-back fails when the count after the run is not the count before it (D-21).
 * - There is one launch moment. The first writing run sets it (`--launch-at`). A later run uses the moment the record
 *   holds and marks only accounts made before it that have none. A different moment typed later is refused.
 * - `--move-launch-to` moves the moment: every row that holds one gets the new one, accounts made before the new one
 *   are marked, and the plans the old tag gave end at the new one, all in the same batch. On production it can only
 *   move later, and by more than 48 hours only with `--launch-slipped`, because a later moment starts every early
 *   user's free month again. Off production it may move either way, so the founder's test sitting can play a later day.
 * - `--free-month-ends-in <minutes>` is for the development copy, and is refused with `--production` before anything is
 *   read. It is there so a free month's end, and with it a first payment, falls a few hours ahead: far enough that there
 *   is time to buy before the last two hours, when a plan is charged at once. The minutes are a whole number, 125 or
 *   more. It works out the launch moment whose free month ends that many minutes from now, and then does exactly what
 *   `--move-launch-to` does with it: every row that holds a launch moment gets the new one, the accounts made after it
 *   included. The new moment is about a month ago, so the line that counts marked accounts made at or after their
 *   launch moment is expected here: those are the sitting's own test accounts. It marks nobody new who was made after
 *   the new moment. It comes second, after `--move-launch-to now` has marked the new test accounts. On the 29th to the
 *   31st after a shorter month no launch moment has that end: then it stops, writes nothing, and says the first time of
 *   day (UTC) at which it will work.
 * - `--promised-launch-day <YYYY-MM-DD>` is the launch day the site and the email named. With it, a run stops before
 *   anything is written when the free month's last day or the last day for half price would not be the one they named, in
 *   California or in Hawaii. Without it nothing about the hour is asked, so a sitting on the development copy leaves it
 *   out. On production, a run that writes a launch moment is refused without it.
 * - An account made at the launch moment or after it is never marked, however often this runs (D-14).
 * - Before any run (a check included) it proves it read every account, that each account's creation time is a
 *   plausible time, and that the Clerk key and the database belong together. Nothing is written until all three pass.
 * - It prints counts, fixed sentences and days only: never an account id, a name, an email, a key or an address. A
 *   failure prints the error's kind and code; `--verbose` adds the error's own words with all of those taken out.
 * - Every run that writes ends with the same summary as `--check`, from a fresh read, and exits 1 when it fails.
 *
 * Options: `--check`, `--launch-at <moment>`, `--move-launch-to <moment>`, `--launch-slipped`, `--production` (needed
 * with the production Clerk instance's key, and refused with a development key), `--verbose`, and, on development
 * only, `--free-month-ends-in <minutes>`, and, for launch day, `--promised-launch-day <YYYY-MM-DD>`. A moment is the word
 * `now` or a time written with its own offset, such as 2027-01-05T09:00:00-08:00. Anything else is refused by name.
 *
 * Commands (no npm script; `--no-install` means npx can only ever run the tsx and the Vercel command already on this
 * machine):
 *
 *   on development, look first, then for real, then read back:
 *     npx --no-install vercel env run -- npx --no-install tsx scripts/mark-early-users.ts --check --launch-at now
 *     npx --no-install vercel env run -- npx --no-install tsx scripts/mark-early-users.ts --launch-at now
 *     npx --no-install vercel env run -- npx --no-install tsx scripts/mark-early-users.ts --check
 *
 *   on development, for a sitting that watches a first payment the same afternoon: mark the new test accounts, then
 *   bring the free month's end to 200 minutes from now (look first with --check, as for any move):
 *     npx --no-install vercel env run -- npx --no-install tsx scripts/mark-early-users.ts --move-launch-to now
 *     npx --no-install vercel env run -- npx --no-install tsx scripts/mark-early-users.ts --check --free-month-ends-in 200
 *     npx --no-install vercel env run -- npx --no-install tsx scripts/mark-early-users.ts --free-month-ends-in 200
 *
 *   Production is the founder's alone, on launch day, from a file he writes by hand holding the production branch's
 *   DATABASE_URL and the production Clerk instance's CLERK_SECRET_KEY, named by EARLY_ENV_FILE:
 *     EARLY_ENV_FILE=<file> npx --no-install tsx scripts/mark-early-users.ts --production --check --launch-at now --promised-launch-day <YYYY-MM-DD>
 *     EARLY_ENV_FILE=<file> npx --no-install tsx scripts/mark-early-users.ts --production --launch-at now --promised-launch-day <YYYY-MM-DD>
 *     EARLY_ENV_FILE=<file> npx --no-install tsx scripts/mark-early-users.ts --production --check --promised-launch-day <YYYY-MM-DD>
 *
 * Where the settings come from: when EARLY_ENV_FILE is set, the three settings this script reads are dropped from the
 * shell first and that file is loaded, so nothing left over in the shell can stand in for a line the file lacks. When it
 * is unset, the process environment is used exactly as it arrived. The script has no file of its own to fall back on.
 * The database client connects the moment it loads, so it is imported only after the settings and the key are judged.
 */

import { existsSync } from "node:fs";
import path from "node:path";
// All pure: none opens a connection or reads a setting, so they are safe to load before anything is judged.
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
  heldMoments,
  launchVerdict,
  momentTyped,
  payingAmong,
  planEarlyUsers,
  readEarlyOptions,
  rowsForGuards,
  siteOwnerPlanRefusal,
  siteOwnerPlans,
  summariseEarlyCheck,
  writtenLines,
} from "../lib/entitlements/early-users-plan";
import { classifyClerkKey, failureLine, keyUse, listingRefusal, pairingRefusal } from "../lib/entitlements/move-plan";
import type { GrantSource } from "../lib/entitlements/tier-table";

/** The most accounts Clerk hands back in one list. */
const PAGE_SIZE = 500;

/** How many account ids go into one count of who owns a board: far under the database's limit on one statement's values. */
const OWNER_CHUNK = 1000;

/** How many accounts one statement marks: far under the database's limit on one statement's values. Every part is in the one batch. */
const MARK_CHUNK = 1000;

/** A stop for the paging loop: far more accounts than the site has, so reaching it means the list was mis-read. */
const MAX_PAGES = 400;

async function main(): Promise<void> {
  // 1. Options first: a refusal happens before any setting is read or any request is sent.
  const options = readEarlyOptions(process.argv.slice(2));
  if (options.status === "refused") {
    console.error(options.reason);
    process.exitCode = 1;
    return;
  }

  // The script's own clock, read once. The word `now` means this instant for every row this run writes.
  const clock = new Date();

  // 2. Where the settings come from. EARLY_ENV_FILE is the founder's, for a production run; unset everywhere else.
  const settingsFile = process.env.EARLY_ENV_FILE;
  if (settingsFile !== undefined && settingsFile !== "") {
    delete process.env.DATABASE_URL;
    delete process.env.DATABASE_URL_UNPOOLED;
    delete process.env.CLERK_SECRET_KEY;
    const resolved = path.resolve(process.cwd(), settingsFile);
    if (!existsSync(resolved)) {
      console.error("EARLY_ENV_FILE names a file that is not there. Nothing was read or changed.");
      process.exitCode = 1;
      return;
    }
    process.loadEnvFile(resolved);
  }

  // 3. The key guard, before anything that could connect is loaded.
  const secretKey = process.env.CLERK_SECRET_KEY;
  if (!process.env.DATABASE_URL || !secretKey) {
    console.error(
      "DATABASE_URL or CLERK_SECRET_KEY did not reach this script. Nothing was read or changed. On development run it as: npx --no-install vercel env run -- npx --no-install tsx scripts/mark-early-users.ts --check",
    );
    process.exitCode = 1;
    return;
  }
  const use = keyUse(classifyClerkKey(secretKey), options.production);
  if (use.status === "refused") {
    console.error(use.reason);
    process.exitCode = 1;
    return;
  }
  console.log(`Clerk instance: ${use.instance}`);

  // 4. List every account, oldest first, a page at a time. Each one is cut down at once to its id and the time it was
  // made: nothing else about a person is kept, and the old Pro tag is never read.
  const { createClerkClient } = await import("@clerk/nextjs/server");
  const clerk = createClerkClient({ secretKey });
  const accounts: EarlyAccount[] = [];
  let totalCount: number | undefined;
  for (let page = 0; ; page += 1) {
    if (page >= MAX_PAGES) throw new Error("Clerk kept handing back full pages, so the accounts were not read whole.");
    const listed = await clerk.users.getUserList({ limit: PAGE_SIZE, offset: page * PAGE_SIZE, orderBy: "+created_at" });
    for (const user of listed.data) accounts.push(earlyAccountFrom(user));
    totalCount = listed.totalCount;
    if (listed.data.length < PAGE_SIZE) break;
  }

  // 4b. Was the list read whole, and is every creation time a plausible time? Clerk's total must equal the distinct
  // accounts read (an account deleted while the pages were read would otherwise be skipped silently), and nothing is
  // guessed about when an account was made. Both before the database is even loaded.
  const listingStop = listingRefusal(accountsForGuards(accounts), totalCount) ?? creationTimeRefusal(accounts, clock);
  if (listingStop !== null) {
    console.error(listingStop);
    process.exitCode = 1;
    return;
  }

  // 5. Read the record: for each row its account, its launch moment, its grant, and Stripe's word for its plan, and no
  // more. Relative imports on purpose: the script always uses the lib/ files that sit next to it.
  const { and, countDistinct, eq, inArray, isNotNull, isNull, ne, or, sql } = await import("drizzle-orm");
  const { db } = await import("../lib/db/client");
  const { accountEntitlements, models } = await import("../lib/db/schema");
  const readRecord = (): Promise<EarlyRow[]> =>
    db
      .select({
        id: accountEntitlements.clerkUserId,
        foundingLaunchAt: accountEntitlements.foundingLaunchAt,
        grantTier: accountEntitlements.grantTier,
        grantSource: accountEntitlements.grantSource,
        grantEndsAt: accountEntitlements.grantEndsAt,
        paidStatus: accountEntitlements.paidStatus,
      })
      .from(accountEntitlements);
  const rows = await readRecord();

  // 5b. The pairing check, for every run and before anything is written: do the Clerk key and the database belong
  // together? Two counts of who owns a board (how many owners there are, how many of them Clerk listed), never who.
  const [{ owners }] = await db.select({ owners: countDistinct(models.clerkUserId) }).from(models);
  const listedIds = [...new Set(accounts.map((account) => account.id))];
  let ownersListed = 0;
  for (let at = 0; at < listedIds.length; at += OWNER_CHUNK) {
    const [{ owners: here }] = await db
      .select({ owners: countDistinct(models.clerkUserId) })
      .from(models)
      .where(inArray(models.clerkUserId, listedIds.slice(at, at + OWNER_CHUNK)));
    ownersListed += Number(here);
  }
  const pairing = pairingRefusal({ accounts: accountsForGuards(accounts), rows: rowsForGuards(rows), ownersInDatabase: Number(owners), ownersListed });
  if (pairing !== null) {
    console.error(pairing);
    process.exitCode = 1;
    return;
  }

  // 6. The one launch moment: the record's own, the first one typed, or a move. A wrong value stops here, before any write.
  // --free-month-ends-in is a move too: its moment is worked out from the clock, and the verdict is told the minutes so
  // it can hold the moment to them and stop on a day no launch moment has that end.
  // With --promised-launch-day it also stops here when the days it would write are not the ones the site and the email named.
  const verdict = launchVerdict({
    promisedLaunchDay: options.promisedLaunchDay,
    typed: { launchAt: momentTyped(options.launchAt, clock), moveLaunchTo: momentTyped(options.moveLaunchTo, clock) },
    held: heldMoments(rows),
    now: clock,
    production: options.production,
    slipped: options.launchSlipped,
    freeMonthEndsIn: freeMonthMinutesTyped(options.moveLaunchTo),
  });
  if (verdict.status === "refused") {
    console.error(verdict.reason);
    process.exitCode = 1;
    return;
  }

  // 6b. The site owner's own plan, counted before anything is written. On production a count of none stops the run,
  // a look included: the hand-marks script writes that plan's row, and it comes first.
  const ownerPlansBefore = siteOwnerPlans(rows);
  const ownerStop = siteOwnerPlanRefusal(ownerPlansBefore, options.production);
  if (ownerStop !== null) {
    console.error(ownerStop);
    process.exitCode = 1;
    return;
  }

  // 7. --check: read only. Nothing below this block runs, and nothing in it writes. A check of a first moment or of
  // a move is a look at what that run would do. A check typed on its own, of the moment the record already holds, is
  // the read-back: it fails when anything a run must leave is missing.
  if (options.check) {
    const summary = summariseEarlyCheck({
      accounts,
      rows,
      launchAt: verdict.launchAt,
      movedFrom: verdict.movedFrom,
      slip: verdict.slip,
      production: options.production,
      stage: checkStage(verdict.kind),
      siteOwnerPlansBefore: null,
    });
    for (const line of earlyCheckLines(summary)) console.log(line);
    if (earlyCheckFails(summary)) process.exitCode = 1;
    return;
  }

  // 8. A run that writes: one batch, written together or not at all.
  const moment = verdict.launchAt;
  const plan = planEarlyUsers(accounts, rows, moment);
  const parts: (typeof plan.toMark)[] = [];
  for (let at = 0; at < plan.toMark.length; at += MARK_CHUNK) parts.push(plan.toMark.slice(at, at + MARK_CHUNK));

  // The ending (D-22): every grant whose source is the hand mark's gets the launch moment as its end date. The
  // statement's own condition names that source, so the database itself can reach no other row: never the site owner's.
  // It names no account, and it sets the end date and nothing else: the tier and the source stay on the row.
  const ending = db
    .update(accountEntitlements)
    .set({ grantEndsAt: moment })
    .where(
      and(
        eq(accountEntitlements.grantSource, "hand-mark" satisfies GrantSource),
        or(isNull(accountEntitlements.grantEndsAt), ne(accountEntitlements.grantEndsAt, moment)),
      ),
    )
    .returning({ key: accountEntitlements.clerkUserId });

  // The move, only for --move-launch-to: every row that holds a launch moment gets the new one.
  const moving =
    verdict.kind === "move"
      ? [
          db
            .update(accountEntitlements)
            .set({ foundingLaunchAt: moment })
            .where(isNotNull(accountEntitlements.foundingLaunchAt))
            .returning({ key: accountEntitlements.clerkUserId }),
        ]
      : [];

  // The mark: a new row holding only the account and the moment, or the moment written onto a row that holds none.
  // A row that already holds a moment is left exactly as it is by the database itself.
  const marking = parts.map((part) =>
    db
      .insert(accountEntitlements)
      .values(part)
      .onConflictDoUpdate({
        target: accountEntitlements.clerkUserId,
        set: { foundingLaunchAt: sql`excluded.founding_launch_at` },
        setWhere: isNull(accountEntitlements.foundingLaunchAt),
      })
      .returning({ key: accountEntitlements.clerkUserId }),
  );

  // All of it goes together or not at all, so the old tag's plans can never end without the free month starting. The
  // order inside changes nothing but one count: the move comes before the mark, so what it answers is the rows that
  // held a moment before this run. What each statement hands back is what the database really wrote.
  const [ended, ...others] = await db.batch([ending, ...moving, ...marking]);
  const movedCount = others.slice(0, moving.length).reduce((sum, answer) => sum + answer.length, 0);
  const markedKeys = others.slice(moving.length).flatMap((answer) => answer.map((one) => one.key));
  const done = { kind: verdict.kind, moved: movedCount, marked: markedKeys.length, markedPaying: payingAmong(rows, markedKeys), ended: ended.length };
  for (const line of writtenLines(done)) console.log(line);

  // The same summary as --check, from a fresh read, decides how the run ends.
  const summary = summariseEarlyCheck({
    accounts,
    rows: await readRecord(),
    launchAt: moment,
    movedFrom: null,
    slip: false,
    production: options.production,
    stage: "read-back",
    siteOwnerPlansBefore: ownerPlansBefore,
  });
  for (const line of earlyCheckLines(summary)) console.log(line);
  if (earlyCheckFails(summary)) process.exitCode = 1;
}

main().catch((error: unknown) => {
  console.error(failureLine(error, process.argv.includes("--verbose")));
  process.exitCode = 1;
});
