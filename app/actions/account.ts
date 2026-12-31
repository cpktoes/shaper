"use server";

/**
 * Server Actions behind the Your data page in Clerk's account panel (quick 261006-g4u, 2026-10-06):
 * the two things the Privacy Policy promises a signed-in shaper, section 6. Copies
 * `app/actions/rack-order.ts`'s shape: `await auth()` runs before any database statement, and no
 * parameter ever accepts a user id, owner id or Clerk id from the browser — who is asking always
 * comes from the sign-in session. Mechanically enforced by `lib/db/ownership.test.ts` (D-07).
 *
 * Quick 261103-k8o (2026-11-03, R1b, R3) adds Import my designs, which takes the boards of an Export
 * my designs file back: `listMyBoardIds` answers the shaper's own board ids, so the page can say
 * before anything is written what will be added and what is already there, and `importMyDesigns`
 * then adds the boards a few at a time. It only ever ADDS: never an update and never a delete, every
 * board unlocked, a board already on the account left exactly as it is, and the file's settings
 * never read. Pinned by lib/db/ownership.test.ts's "Import my designs only adds" cases.
 *
 * Phase 28 (D-09, D-10, D-18) holds Import my designs to the plan's saved-board numbers, on the server, row by row:
 * with a limit in force every board it adds is written by the same lock and guarded insert a save uses
 * (`lib/db/board-writes.ts`), a board there is no room for is left out and named with the reason, and no board is ever
 * made public or private to make it fit. With no limit in force (the new plans off or at interim) the statements are
 * the ones these actions have always sent.
 *
 * For the browser suite alone, both actions can play that limited import for a signed-out caller (the practice
 * answer, below): the suite has no account and no database, and the tick list still has to be walked. It is dead in a
 * production build, reads no database and writes nothing.
 *
 * Phase 29 (plan 29-07): Delete my account ends the account's paid plan at Stripe before anything is deleted, so a
 * shaper is never charged for an account they can no longer sign in to. That is the one thing here that reaches Stripe,
 * and it does so through billing's own dependencies (`billingDepsForServer`), never a client built here.
 *
 * Nothing here logs a caught error: a Drizzle, Clerk or Stripe error message can carry the account id
 * (the same rule lib/clerk-webhook.ts follows).
 */

import { auth, clerkClient } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { endPlanForOwner } from "@/lib/billing/end-plan";
import { billingDepsForServer } from "@/lib/billing/server-deps";
import { db } from "@/lib/db/client";
import { deleteAccountData } from "@/lib/db/account-deletion";
import { billingRowOf } from "@/lib/db/billing-writes";
import { boardCounts, guardedBoardInsert, ownerLock, wroteARow } from "@/lib/db/board-writes";
import { emailAnswersOf, planChoiceOf } from "@/lib/db/plan-choice-writes";
import { readDisplayNamePreference } from "@/lib/db/queries";
import { models, userPreferences } from "@/lib/db/schema";
import { limitsInForce, roomOf } from "@/lib/entitlements/board-limits";
import { requireEntitlements, resolveEntitlements } from "@/lib/entitlements-server";
import { resolveCarryOverTipStyle } from "@/lib/fit-defaults-server";
import { standInLimitsForRequest, type StandInLimits } from "@/lib/rack-stand-in-server";
import {
  buildDesignsExport,
  endPlanOfAccount,
  isDeleteConfirmed,
  type DeleteMyAccountResult,
  type ExportMyDesignsResult,
  type PlanEndingSteps,
} from "@/lib/account/account-data";
import {
  boardLabel,
  displayNameNeeded,
  importFit,
  orderWithImportedBoardsFirst,
  parseImportNames,
  parseImportRequest,
  planImport,
  readImportEntries,
  type ImportLeftOut,
  type ImportMyDesignsResult,
  type ImportRoom,
  type ListMyBoardIdsResult,
} from "@/lib/account/import-designs";
import { buildSnapshot, hasPhase11Blank } from "@/lib/models/design-snapshot";
import { isBlockedName } from "@/lib/shop/blocked-words";
import {
  parseRackOrderColumn,
  rackOrderColumnValue,
  type SavedRackEntry,
} from "@/lib/models/rack-order";

// ---------------------------------------------------------------------------------------------
// Where imported boards stand in the rack (PC17). Module-private, the shape app/design/actions.ts
// keeps: each takes the owner only from an exported action below that has already awaited
// `auth()`, and every statement is scoped to that owner. Never exported — an export of a
// "use server" file is a callable action.
// ---------------------------------------------------------------------------------------------

/** The order the shaper set on their rack, or `null` when they never arranged it. */
async function readStoredRackOrder(clerkId: string): Promise<string[] | null> {
  const [row] = await db.select({ rackOrder: userPreferences.rackOrder })
    .from(userPreferences)
    .where(eq(userPreferences.clerkUserId, clerkId));
  return parseRackOrderColumn(row?.rackOrder ?? null);
}

/** The shaper's saved boards as the rack's automatic order reads them. */
async function listRackEntries(clerkId: string): Promise<SavedRackEntry[]> {
  const rows = await db.select({ id: models.id, name: models.name, updatedAt: models.updatedAt })
    .from(models)
    .where(eq(models.clerkUserId, clerkId));
  return rows.map((row) => ({ kind: "saved", id: row.id, name: row.name, updatedAt: row.updatedAt }));
}

/** Writes the whole rack order onto the shaper's own account row. */
async function storeRackOrder(clerkId: string, ids: readonly string[]): Promise<void> {
  const value = rackOrderColumnValue(ids);
  await db.insert(userPreferences)
    .values({ clerkUserId: clerkId, rackOrder: value })
    .onConflictDoUpdate({
      target: userPreferences.clerkUserId,
      set: { rackOrder: value, updatedAt: new Date() },
    });
}

// ---------------------------------------------------------------------------------------------
// Import my designs' practice answer (Phase 28, T-28-26), for the browser suite alone. The suite is
// signed out and has no database, so on a test server a signed-out caller with the practice counts is
// answered as a shaper with those counts and no boards. `standInLimitsForRequest` is the one way in:
// it answers null in a production build (its literal-environment guard), without the practice flag or
// the practice counts cookie, for a visitor, for a plan that couldn't be read and with the new plans
// off or at interim, and it holds the reader, so neither action names it for a practice answer. These
// two helpers read no database and write nothing. Module-private, like the rack helpers above.
// ---------------------------------------------------------------------------------------------

/** The practice shaper's room, built the way a real account's is: a plan whose boards start private never needs the name. */
function practiceImportRoom(practice: StandInLimits): ImportRoom {
  const startsPrivate = practice.entitlements.has("private-by-default");
  return {
    ...roomOf(practice.tier, practice.limits, practice.counts),
    named: startsPrivate ? true : practice.named,
    startsPrivate,
  };
}

/**
 * What a limited import would answer for the practice shaper, who has no boards: the request is read by the real
 * rules, and the fit rule the page's own list reads says which boards would land and which would be left out, and
 * why. Nothing is stored, so every call is answered against the practice counts as the cookie gives them.
 */
function practiceImportAnswer(practice: StandInLimits, boards: unknown, includeCopies: unknown): ImportMyDesignsResult {
  const request = parseImportRequest(boards, includeCopies);
  if (request === null) return { imported: false, reason: "invalid" };
  const read = readImportEntries(request.entries, {});
  const plan = planImport(read.boards, new Set<string>(), request.includeCopies);
  const room = practiceImportRoom(practice);
  if (plan.writes.length > 0 && displayNameNeeded(room)) return { imported: false, reason: "no-display-name" };
  const fit = importFit(
    plan.writes.map((write, i) => ({ key: String(i), name: write.name, unshowable: isBlockedName(write.name) })),
    room,
  );
  const leftOut: ImportLeftOut[] = [];
  for (const row of fit.rows) if (row.reason !== null) leftOut.push({ name: row.name, reason: row.reason });
  return { imported: true, added: fit.rows.length - leftOut.length, alreadyThere: 0, copies: 0, failed: read.failed, leftOut };
}

/**
 * Export my designs (D-02): every saved board of the signed-in shaper and their settings row, as
 * stored, and since Phase 32 (plan 32-07) the plan they chose and their answers about email, built
 * into the download file by `buildDesignsExport`. Signed out, nothing is read and
 * the answer is `exported: false`. A database failure rejects; the page says the export failed.
 */
export async function exportMyDesigns(): Promise<ExportMyDesignsResult> {
  const { userId } = await auth();
  if (!userId) return { exported: false };

  const rows = await db.select()
    .from(models)
    .where(eq(models.clerkUserId, userId));
  const preferenceRows = await db.select()
    .from(userPreferences)
    .where(eq(userPreferences.clerkUserId, userId))
    .limit(1);

  const [plan, emailAnswers] = await Promise.all([planChoiceOf(db, userId), emailAnswersOf(db, userId)]);

  return { exported: true, file: buildDesignsExport(rows, preferenceRows[0] ?? null, new Date(), { plan, emailAnswers }) };
}

/**
 * Import my designs' preview (PC13): the signed-in shaper's own board ids, so the page can say which of a
 * file's boards are already on the account before anything is written. Read only — one select of the
 * boards — so looking can never write. Signed out, nothing is read.
 *
 * Phase 28 (D-09, D-21): with a saved-board limit in force the same read also says how much room the plan has (the
 * server's own count, the plan's numbers, whether the account has a display name and whether its boards start
 * private) and, for each name the page hands over, whether the Shop can't show it. That is all the page needs to offer
 * the right boards; the Shop's word list never leaves the server, and Import itself decides every row again. The names
 * are whatever the browser sends, so they are only ever judged against the Shop's rule: a list that is too long, a name
 * that is too long or anything that is not a list of strings counts as no names at all.
 *
 * With no limit in force (the new plans off or at interim) or a plan that couldn't be read, nothing is counted, no name
 * is judged and the answer is exactly what it always was. This action writes nothing, so it asks the reader in the form
 * that answers "couldn't read" instead of throwing: a shaper whose plan can't be read still sees their preview.
 */
export async function listMyBoardIds(names?: unknown): Promise<ListMyBoardIdsResult> {
  const { userId } = await auth();
  if (!userId) {
    // The browser suite has no account and no database, so on a test server it can play a shaper with a limited rack
    // (Phase 28): the practice answer is a signed-in shaper with no boards and the practice room. The helper answers
    // null in a production build, without its practice counts and wherever no limit applies, and then the answer is
    // the one it has always been.
    const practice = await standInLimitsForRequest();
    if (practice !== null) {
      return {
        signedIn: true,
        ids: [],
        room: practiceImportRoom(practice),
        unshowable: parseImportNames(names).map((name) => isBlockedName(name)),
      };
    }
    return { signedIn: false };
  }

  const rows = await db.select({ id: models.id })
    .from(models)
    .where(eq(models.clerkUserId, userId));
  const ids = rows.map((row) => row.id);

  const resolved = await resolveEntitlements();
  const limits = limitsInForce({
    limits: resolved.entitlements.limits,
    unreadable: resolved.unreadable,
    signedIn: resolved.signedIn,
  });
  if (limits === null) return { signedIn: true, ids };

  // The room, by the lines Import itself reads it with below: a plan whose boards start private never reads the name.
  const startsPrivate = resolved.entitlements.has("private-by-default");
  const named = startsPrivate ? true : (await readDisplayNamePreference(userId)) !== null;
  const room: ImportRoom = {
    ...roomOf(resolved.entitlements.tier, limits, await boardCounts(db, userId)),
    named,
    startsPrivate,
  };
  return { signedIn: true, ids, room, unshowable: parseImportNames(names).map((name) => isBlockedName(name)) };
}

/**
 * Import my designs (R1b, R3, PC21): one call's boards, at most 25, from a file the page has read.
 *
 * 1. Who is asking comes from the sign-in session alone. Signed out, nothing happens.
 * 2. A request that is not a list of 1 to 25 boards with a real yes-or-no for copies is refused
 *    before any statement.
 * 3. Every board is read again here by the page's own rule (the save reader plus the rack's
 *    drawing check); a board that fails is named and never written. The shaper's Tip Style is
 *    looked up only when a board still carries a blank from before Phase 12, as Duplicate does.
 * 4. The account's own ids are read and `planImport` decides, exactly as the preview did: a board
 *    already on the account is left exactly as it is, a locked one included.
 * 5. Each board is ONE insert of its own, unlocked, so one bad board never rolls back another. A new
 *    board keeps its file id when that id is free (PC15); on a clash — another account's board,
 *    never touched — it goes in again with a fresh id. A copy always takes a fresh id. Never an
 *    update, never a delete.
 * 6. In a rack the shaper has arranged, everything added stands at the front (PC17); a failed
 *    placement never fails the import. Both dates are the database's own, now (PC14).
 * 7. Phase 21 (D-02, D-17): an imported board is a new board, so it is public or private by the rule a
 *    first save follows — private on a tier whose new boards start private, public on every other. Phase 25
 *    (SRV-02): that is asked of the one reader over the account's own record (`requireEntitlements`), never
 *    read from a claim on the session. If the record can't be read the import stops before any board is
 *    written, because guessing "free" would put a Pro shaper's boards in the Shop; the page says it couldn't
 *    import and the shaper tries again.
 *    The import keeps every board: one whose name can't be shown in the Shop is saved PRIVATE instead
 *    of being refused, and its ⋯ menu's Make public… is the way in once it is renamed.
 *    Quick 261215-s5k: with no display name on the account every board is imported private too (a board in the Shop
 *    shows its maker), and Make public… is the way in once a name is chosen. A Pro shaper's boards never read the name.
 * 8. Phase 28 (D-09, D-10, D-18): with a saved-board limit in force, steps 5 and 7 change in three ways, and nothing
 *    the page sends can alter any of them (the action still takes its two parameters and no count, number or plan).
 *    - Every board is written by ONE batch of its own: a lock on the owner, then an insert that writes only while the
 *      owner's boards are still under the plan's numbers. So an import can never pass a number, however many calls or
 *      devices are at it. It first keeps the file's id; when that writes nothing (the id is taken, or there was no
 *      room) it tries once more under an id made here. Nothing back from both means no room.
 *    - A board there is no room for is left out and named in `leftOut` with the one reason to tell the shaper
 *      (`importFit`'s, the rule the page's own list reads). Whether a board is public or private is decided first, by
 *      the same line as always, and is never changed to make it fit: a board that would be private with no private
 *      board left is left out without a write.
 *    - An account with no display name and no private board left would have every board left out, so it is told a
 *      display name is needed before anything is written.
 *    With no limit in force none of that runs.
 */
export async function importMyDesigns(boards: unknown, includeCopies: unknown): Promise<ImportMyDesignsResult> {
  const { userId } = await auth();
  if (!userId) {
    // The practice answer (Phase 28), as in the preview's read above: what a limited import would add and leave out
    // for the browser suite's practice shaper, with nothing read from the database and nothing written. Null in a
    // production build and wherever no practice limit applies, and then the answer is the one it has always been.
    const practice = await standInLimitsForRequest();
    if (practice !== null) return practiceImportAnswer(practice, boards, includeCopies);
    return { imported: false, reason: "signed-out" };
  }

  const request = parseImportRequest(boards, includeCopies);
  if (request === null) return { imported: false, reason: "invalid" };

  // Phase 25 (SRV-02): whether these boards start private is the account's tier's answer, asked of the one reader over
  // the account's own record — after the request is known to be worth reading (a refused request still costs no read)
  // and before anything else. A record that could not be read is never answered as a free account: nothing is imported.
  // `premium` keeps its name: it is true for an account whose new boards start private.
  const entitlements = await requireEntitlements();
  // Phase 28 (D-18): the plan's two numbers, or null when no limit is in force (the new plans off or at interim), in
  // which case every line below runs exactly as it always has.
  const limits = limitsInForce(entitlements);
  const premium = entitlements.has("private-by-default");

  // Quick 261215-s5k (D-04 as amended by D-36, D-39): a board that goes public shows its maker, so with no display name
  // every board is imported private — the import keeps every board, as it does for a name the Shop can't show (D-17).
  // A Pro shaper's boards are private anyway, so the name is never read for them.
  const named = premium ? true : (await readDisplayNamePreference(userId)) !== null;

  const needsTipStyle = request.entries.some((entry) => hasPhase11Blank(entry.design));
  const read = readImportEntries(request.entries, {
    tipStyle: needsTipStyle ? await resolveCarryOverTipStyle() : undefined,
  });
  const failed = [...read.failed];

  const accountRows = await db.select({ id: models.id })
    .from(models)
    .where(eq(models.clerkUserId, userId));
  const plan = planImport(read.boards, new Set(accountRows.map((row) => row.id)), request.includeCopies);

  // Phase 28 (D-10): with a limit in force and something to write, the account's boards are counted once now. This
  // count only saves wasted steps (a board that plainly has no room is left out without a write); the guarded insert
  // below is what decides. An account with no display name and no private board left is told so here, before anything
  // is written, instead of having every board left out.
  const leftOut: ImportLeftOut[] = [];
  let room: ImportRoom | null = null;
  if (limits !== null && plan.writes.length > 0) {
    room = { ...roomOf(entitlements.tier, limits, await boardCounts(db, userId)), named, startsPrivate: premium };
    if (displayNameNeeded(room)) return { imported: false, reason: "no-display-name" };
  }

  const addedIds: string[] = [];
  let added = 0;
  let copies = 0;
  for (const write of plan.writes) {
    const snapshot = buildSnapshot({ ...write.board.fields, boardName: write.name });
    const isPublic = premium ? false : named && !isBlockedName(write.name);
    if (limits !== null && room !== null) {
      // Phase 28 (D-09, D-10, D-18): the limited write. Whether the board is public was decided on the line above,
      // before any room is looked at, and is never changed here.
      try {
        const candidate = { key: "", name: write.name, unshowable: isBlockedName(write.name) };
        let reason = importFit([candidate], room).rows[0].reason;
        if (reason === null) {
          const board = { owner: userId, name: write.name, snapshot, isPublic, startedFromId: null, startedFromName: null };
          let id: string | undefined;
          if (write.kind === "new" && write.keepId !== null) {
            const [, kept] = await db.batch([
              ownerLock(db, userId),
              guardedBoardInsert(db, { ...board, id: write.keepId }, limits, { keepId: true }),
            ]);
            if (wroteARow(kept)) id = write.keepId;
          }
          if (id === undefined) {
            const freshId = crypto.randomUUID();
            const [, fresh] = await db.batch([ownerLock(db, userId), guardedBoardInsert(db, { ...board, id: freshId }, limits)]);
            if (wroteARow(fresh)) id = freshId;
          }
          if (id === undefined) {
            // Nothing was written though the count had room: another device saved first. The numbers are read again,
            // for this board's reason and for every board after it.
            room = { ...room, ...(await boardCounts(db, userId)) };
            reason = importFit([candidate], room).rows[0].reason ?? "room";
          } else {
            addedIds.push(id);
            if (write.kind === "copy") copies += 1;
            else added += 1;
            room = { ...room, saved: room.saved + 1, private: room.private + (isPublic ? 0 : 1) };
          }
        }
        if (reason !== null) leftOut.push({ name: write.name, reason });
      } catch {
        // Not logged: the error can carry the account id.
        failed.push(boardLabel(write.board.name, write.board.position));
      }
      continue;
    }
    try {
      let id: string | undefined;
      if (write.kind === "new" && write.keepId !== null) {
        const [kept] = await db.insert(models)
          .values({ id: write.keepId, clerkUserId: userId, name: write.name, snapshot, locked: false, isPublic })
          .onConflictDoNothing({ target: models.id })
          .returning({ id: models.id });
        id = kept?.id;
      }
      if (id === undefined) {
        const [fresh] = await db.insert(models)
          .values({ clerkUserId: userId, name: write.name, snapshot, locked: false, isPublic })
          .returning({ id: models.id });
        id = fresh.id;
      }
      addedIds.push(id);
      if (write.kind === "copy") copies += 1;
      else added += 1;
    } catch {
      // Not logged: the error can carry the account id.
      failed.push(boardLabel(write.board.name, write.board.position));
    }
  }

  if (addedIds.length > 0) {
    try {
      const stored = await readStoredRackOrder(userId);
      if (stored !== null) {
        await storeRackOrder(userId, orderWithImportedBoardsFirst(await listRackEntries(userId), stored, addedIds));
      }
    } catch {
      // Logged without the error, which can carry the account id; the boards are already in.
      console.error("Shaper: couldn't place imported boards first in the rack");
    }
    revalidatePath("/");
    if (!premium) revalidatePath("/shop");
  }

  if (limits !== null) return { imported: true, added, alreadyThere: plan.alreadyThere.length, copies, failed, leftOut };
  return { imported: true, added, alreadyThere: plan.alreadyThere.length, copies, failed };
}

/**
 * What Delete my account's plan step is handed: the account's own record, read by the account it is asked for, and
 * billing's own way to end everything that account holds at Stripe. Stripe is reached only through
 * `billingDepsForServer()`, which answers nothing on a server with no key it may use.
 */
const PLAN_ENDING: PlanEndingSteps = {
  customerOf: async (accountId) => (await billingRowOf(db, accountId))?.stripeCustomerId ?? null,
  ender: () => {
    const deps = billingDepsForServer();
    return deps === null ? null : (accountId) => endPlanForOwner(deps, accountId);
  },
};

/**
 * Delete my account (D-03; Phase 29, plan 29-07), in this order, and never another:
 *
 * 1. Who is asking comes from the sign-in session alone. Signed out, nothing happens.
 * 2. The typed word is checked again here, so a request that skipped the page's confirmation
 *    removes nothing (`not-confirmed`).
 * 3. The shaper's paid plan is ended at Stripe, at once: every plan their own record's Stripe
 *    customer holds is cancelled and any checkout still open is closed. An account with no record,
 *    or whose record never reached Stripe, skips this step and Stripe is not asked. If the plan
 *    can't be ended (Stripe can't be reached, or this server holds no Stripe key) the answer is
 *    `plan-not-ended` and NOTHING is deleted: a deleted account must never go on being charged.
 *    Pressing again is safe, a plan already ended is simply found ended. The customer itself is
 *    kept at Stripe, and so is the record of what the shaper agreed to when they paid: both are
 *    evidence of a sale, and neither is in the batch below.
 * 4. The shaper's saved boards, settings and saved blanks (quick 261016-mkb) leave the database in
 *    ONE all-or-nothing batch (`deleteAccountData`, the same delete Clerk's user.deleted message
 *    runs), and the account's record with its Stripe customer goes with them. If it fails it
 *    rejects with nothing removed, and the page says so.
 * 5. Only then is the account closed in Clerk. Data goes first so this action itself guarantees
 *    the rows are gone, even where Clerk's message can never arrive (the local dev server). If
 *    Clerk refuses, the answer is `account-not-closed`: the boards and settings are already gone,
 *    and pressing again is safe: step 3 then finds no record and is skipped, step 4 finds nothing
 *    and step 5 is retried. Clerk's later user.deleted message likewise finds nothing and is
 *    answered as handled.
 */
export async function deleteMyAccount(confirmation: string): Promise<DeleteMyAccountResult> {
  const { userId } = await auth();
  if (!userId) return { deleted: false, reason: "signed-out" };

  if (typeof confirmation !== "string" || !isDeleteConfirmed(confirmation)) {
    return { deleted: false, reason: "not-confirmed" };
  }

  if ((await endPlanOfAccount(PLAN_ENDING, userId)) === "not-ended") {
    // Logged without the error or the account: either can name the shaper.
    console.error("Shaper: an account's plan couldn't be ended, so the account was not deleted");
    return { deleted: false, reason: "plan-not-ended" };
  }

  await deleteAccountData(db, userId);

  try {
    await (await clerkClient()).users.deleteUser(userId);
  } catch {
    // Not logged: Clerk's error can carry the account id.
    return { deleted: false, reason: "account-not-closed" };
  }

  return { deleted: true };
}
