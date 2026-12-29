/**
 * MOVES THE HAND-MARKED PRO ACCOUNTS INTO THE APP'S OWN ACCOUNT RECORD (Phase 25, D-08 to D-15), AND FROM LAUNCH DAY
 * KEEPS THE SITE OWNER'S OWN ROW AND NOTHING ELSE (Phase 30, that phase's D-21 and D-22).
 *
 * Before launch day. Before the tiers, the founder made an account Pro by setting a mark on it by hand in Clerk. The
 * app stopped reading that mark. So that no shaper lost anything, this script copies every account that carries the
 * mark, and the site owner's own account, into the `account_entitlements` table as the high tier with no end date,
 * each row saying where its grant came from (`hand-mark`, or `site-owner`). It ran BEFORE the code that ignores the
 * mark shipped. Until a launch moment is on the record it does exactly what it always did, as set out below.
 *
 * From launch day. As soon as any row of the record holds a launch moment (the early users' script,
 * `scripts/mark-early-users.ts`, writes it), this script's one job is the site owner's own row: it writes that row
 * where it is missing, checks it, and counts the accounts still carrying the old mark in Clerk. It gives nothing for a
 * mark, however often it runs and whatever Clerk lists, and it takes nothing back: `--remove-unmarked` is refused, and
 * its delete and its update can never reach a row that holds a launch moment.
 *
 * Why (Phase 30, D-22): the founder ruled that everyone signed up before launch gets the same deal, so the plans the
 * old mark gave end at the launch moment and those shapers are early users like everyone else. A mark left in Clerk
 * must therefore never hand the top plan back, and removing a row would take an early user's mark with it. Clearing
 * the marks in Clerk is the founder's own hand, and nothing here waits for it.
 *
 * What it does, and what it can never do:
 *
 * - It only reads Clerk. It lists the accounts and never changes one: the old mark stays where it is (D-09).
 * - A normal run only adds. Its one write is an insert. Where an account has no row it makes one. Where the account's
 *   row already holds a grant, or any part of one, it does nothing, so running it again changes nothing, a mark set
 *   later is picked up by the next run, and a row something else wrote is never overwritten (D-11).
 *   A normal run never changes a row that already holds a grant.
 * - Since billing (Phase 29) an account can have a row with no grant on it at all: billing makes one the first time a
 *   shaper presses Choose. For a marked account, the same insert writes the grant ONTO that row, so a hand-marked
 *   shaper who looked at paying before this ran keeps Pro. It writes the three grant columns and never one of billing's.
 * - Pro is taken back only by `--remove-unmarked` (D-15), only from rows that were written from a hand mark and whose
 *   account Clerk listed this run without any mark: never the site owner's row, never a row something else wrote and
 *   never the row of an account Clerk did not list. It prints how many. It refuses when the accounts Clerk listed and
 *   the record plainly do not belong together.
 * - It takes Pro back one of two ways (Phase 29). A row with no Stripe customer holds nothing but the grant and is
 *   deleted. A row WITH a Stripe customer also holds the shaper's paid plan, so the row is kept and only its three
 *   grant columns are cleared: the one update in this file. Each statement tests the Stripe customer again in the
 *   database, so a shaper who pressed Choose a moment before is never deleted.
 * - It also refuses a removal when hand-mark rows exist and not one listed account still carries the hand mark: the
 *   marks look cleared (Phase 32), and removing would take Pro from everyone.
 * - From launch day a removal is refused outright, ahead of those reasons (Phase 30). And the delete and the update
 *   each test, in the database itself, that the row holds no launch moment: even a run that got past the refusal could
 *   never delete or empty a row that holds an early user's mark.
 * - Before any run (a check included) it proves it read every account: the distinct accounts read must equal the total
 *   Clerk reports, and on `--production` one of them must be the site owner's own. Otherwise it stops and says so.
 * - Before any run (a check included) it counts, never names, who owns a board in the database and how many of those
 *   Clerk listed, and stops when none is listed: a key beside the wrong database. Nothing is written until that passes.
 * - It prints counts and fixed sentences only (D-13): never an account id, a name, an email, a key or an address. A
 *   failure prints the error's kind and code; `--verbose` adds the error's own words with all of those taken out.
 * - Every run that may write ends with the same read-back as `--check`, and exits 1 when a marked account is missing
 *   from the record or its row would not keep it Pro.
 *
 * Options: `--check` (read only: writes nothing), `--production` (needed with the production Clerk instance's key, and
 * refused with a development key), `--verbose`, `--remove-unmarked`. Anything else is refused by name.
 *
 * Commands (no npm script; `--no-install` means npx can only ever run the tsx and the Vercel command already on this
 * machine):
 *
 *   on development, move and read back:
 *     npx --no-install vercel env run -- npx --no-install tsx scripts/move-hand-marks.ts
 *   on development, read only:
 *     npx --no-install vercel env run -- npx --no-install tsx scripts/move-hand-marks.ts --check
 *
 *   Production is the founder's alone, at go-live, from a file he writes by hand holding the production branch's
 *   DATABASE_URL and the production Clerk instance's CLERK_SECRET_KEY, named by MOVE_ENV_FILE:
 *     MOVE_ENV_FILE=<file> npx --no-install tsx scripts/move-hand-marks.ts --production
 *     MOVE_ENV_FILE=<file> npx --no-install tsx scripts/move-hand-marks.ts --production --check
 *
 * Where the settings come from: when MOVE_ENV_FILE is set, the three settings this script reads are dropped from the
 * shell first and that file is loaded, so nothing left over in the shell can stand in for a line the file lacks. When it
 * is unset, the process environment is used exactly as it arrived. The script has no file of its own to fall back on.
 * The database client connects the moment it loads, so it is imported only after the settings and the key are judged.
 */

import { existsSync } from "node:fs";
import path from "node:path";
// Both pure: neither opens a connection or reads a setting, so they are safe to load before anything is judged.
import { accountFromClerk, type ClerkAccount } from "../lib/entitlements/hand-mark";
import {
  type RecordRow,
  checkFails,
  checkLines,
  classifyClerkKey,
  failureLine,
  keyUse,
  listingRefusal,
  moveLines,
  moveRows,
  pairingRefusal,
  planMove,
  readMoveOptions,
  removalRefusal,
  siteOwnerRefusal,
  summariseCheck,
} from "../lib/entitlements/move-plan";
import type { GrantSource } from "../lib/entitlements/tier-table";

/** The most accounts Clerk hands back in one list. */
const PAGE_SIZE = 500;

/** How many account ids go into one count of who owns a board: far under the database's limit on one statement's values. */
const OWNER_CHUNK = 1000;

/** A stop for the paging loop: far more accounts than the site has, so reaching it means the list was mis-read. */
const MAX_PAGES = 400;

async function main(): Promise<void> {
  // 1. Options first: a refusal happens before any setting is read or any request is sent.
  const options = readMoveOptions(process.argv.slice(2));
  if (options.status === "refused") {
    console.error(options.reason);
    process.exitCode = 1;
    return;
  }

  // 2. Where the settings come from. MOVE_ENV_FILE is the founder's, for a production run; unset everywhere else.
  const settingsFile = process.env.MOVE_ENV_FILE;
  if (settingsFile !== undefined && settingsFile !== "") {
    delete process.env.DATABASE_URL;
    delete process.env.DATABASE_URL_UNPOOLED;
    delete process.env.CLERK_SECRET_KEY;
    const resolved = path.resolve(process.cwd(), settingsFile);
    if (!existsSync(resolved)) {
      console.error("MOVE_ENV_FILE names a file that is not there. Nothing was read or changed.");
      process.exitCode = 1;
      return;
    }
    process.loadEnvFile(resolved);
  }

  // 3. The key guard, before anything that could connect is loaded.
  const secretKey = process.env.CLERK_SECRET_KEY;
  if (!process.env.DATABASE_URL || !secretKey) {
    console.error(
      "DATABASE_URL or CLERK_SECRET_KEY did not reach this script. Nothing was read or changed. On development run it as: npx --no-install vercel env run -- npx --no-install tsx scripts/move-hand-marks.ts",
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

  // 4. List every account, oldest first, a page at a time. Clerk cannot filter by a mark, so each one is looked at
  // here and cut down at once to its marks: nothing else about a person is kept.
  const { createClerkClient } = await import("@clerk/nextjs/server");
  const clerk = createClerkClient({ secretKey });
  const accounts: ClerkAccount[] = [];
  let totalCount: number | undefined;
  for (let page = 0; ; page += 1) {
    if (page >= MAX_PAGES) throw new Error("Clerk kept handing back full pages, so the accounts were not read whole.");
    const listed = await clerk.users.getUserList({ limit: PAGE_SIZE, offset: page * PAGE_SIZE, orderBy: "+created_at" });
    for (const user of listed.data) accounts.push(accountFromClerk(user));
    totalCount = listed.totalCount;
    if (listed.data.length < PAGE_SIZE) break;
  }

  // 4b. Was the list read whole? Clerk's total must equal the distinct accounts read (an account deleted while the pages
  // were read would otherwise be skipped silently, and the read-back below reuses this very list), and a production run
  // must find the site owner's own account. Both before the database is even loaded.
  const listingStop = listingRefusal(accounts, totalCount) ?? siteOwnerRefusal(accounts, options.production);
  if (listingStop !== null) {
    console.error(listingStop);
    process.exitCode = 1;
    return;
  }

  // 5. Read the record, each row with its Stripe customer and its launch moment beside the grant. Relative imports on
  // purpose: the script always uses the lib/ files that sit next to it.
  const { and, countDistinct, eq, inArray, isNotNull, isNull, sql } = await import("drizzle-orm");
  const { db } = await import("../lib/db/client");
  const { accountEntitlements, models } = await import("../lib/db/schema");
  const readRecord = (): Promise<RecordRow[]> =>
    db
      .select({
        id: accountEntitlements.clerkUserId,
        grantTier: accountEntitlements.grantTier,
        grantSource: accountEntitlements.grantSource,
        grantEndsAt: accountEntitlements.grantEndsAt,
        stripeCustomerId: accountEntitlements.stripeCustomerId,
        foundingLaunchAt: accountEntitlements.foundingLaunchAt,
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
  const pairing = pairingRefusal({ accounts, rows, ownersInDatabase: Number(owners), ownersListed });
  if (pairing !== null) {
    console.error(pairing);
    process.exitCode = 1;
    return;
  }

  // 6. --check: read only. Nothing below this block runs, and nothing in it writes.
  if (options.check) {
    const summary = summariseCheck(accounts, rows);
    for (const line of checkLines(summary)) console.log(line);
    if (checkFails(summary)) process.exitCode = 1;
    return;
  }

  // 7. A run that may write. Removing is refused outright, before any write, when launch day is on the record (Phase
  // 30: there is nothing left to take back) or when the accounts and the record do not belong together.
  if (options.removeUnmarked) {
    const refusal = removalRefusal(accounts, rows);
    if (refusal !== null) {
      console.error(refusal);
      process.exitCode = 1;
      return;
    }
  }
  const plan = planMove(accounts, rows);
  const toWrite = moveRows(plan);

  // The one write of a normal run. Where an account has no row, one is made. Where its row holds no grant at all (a row
  // billing made, or one the early users' script made), the grant is written onto it and nothing else on the row is
  // touched. Where its row holds any part of a grant, the database itself does nothing. What it hands back is what it
  // really wrote. From launch day the rules hand it the site owner's own row at most (Phase 30, D-22), so its condition
  // is as it was: his grant must still be written onto a row that holds a launch moment and no grant.
  const written =
    toWrite.length > 0
      ? await db
          .insert(accountEntitlements)
          .values(toWrite)
          .onConflictDoUpdate({
            target: accountEntitlements.clerkUserId,
            set: { grantTier: sql`excluded.grant_tier`, grantSource: sql`excluded.grant_source`, grantEndsAt: sql`excluded.grant_ends_at` },
            setWhere: and(isNull(accountEntitlements.grantTier), isNull(accountEntitlements.grantSource), isNull(accountEntitlements.grantEndsAt)),
          })
          .returning({ key: accountEntitlements.clerkUserId })
      : [];

  // D-15: the one removal, only when asked, and only of rows written from a hand mark that have no Stripe customer and
  // hold no launch moment (Phase 30: a row with an early user's mark is never deleted). What it hands back is what the
  // database really removed.
  const removed =
    options.removeUnmarked && plan.removable.length > 0
      ? await db
          .delete(accountEntitlements)
          .where(
            and(
              inArray(accountEntitlements.clerkUserId, plan.removable),
              eq(accountEntitlements.grantSource, "hand-mark" satisfies GrantSource),
              isNull(accountEntitlements.stripeCustomerId),
              isNull(accountEntitlements.foundingLaunchAt),
            ),
          )
          .returning({ key: accountEntitlements.clerkUserId })
      : [];

  // D-15, since billing: a hand-mark row that has a Stripe customer also holds the shaper's paid plan, so it is kept and
  // only its three grant columns are cleared. The one update in this file, only when asked, and never on a row that
  // holds a launch moment (Phase 30). What it hands back is what the database really cleared.
  const cleared =
    options.removeUnmarked && plan.clearable.length > 0
      ? await db
          .update(accountEntitlements)
          .set({ grantTier: null, grantSource: null, grantEndsAt: null })
          .where(
            and(
              inArray(accountEntitlements.clerkUserId, plan.clearable),
              eq(accountEntitlements.grantSource, "hand-mark" satisfies GrantSource),
              isNotNull(accountEntitlements.stripeCustomerId),
              isNull(accountEntitlements.foundingLaunchAt),
            ),
          )
          .returning({ key: accountEntitlements.clerkUserId })
      : [];

  const moved = written.length;
  const removedCount = options.removeUnmarked ? removed.length : null;
  const clearedCount = options.removeUnmarked ? cleared.length : null;
  for (const line of moveLines({ instance: use.instance, accounts, plan, moved, removed: removedCount, cleared: clearedCount })) console.log(line);

  // The same read-back as --check, from a fresh read, decides how the run ends.
  const summary = summariseCheck(accounts, await readRecord());
  for (const line of checkLines(summary)) console.log(line);
  if (checkFails(summary)) process.exitCode = 1;
}

main().catch((error: unknown) => {
  console.error(failureLine(error, process.argv.includes("--verbose")));
  process.exitCode = 1;
});
