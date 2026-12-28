"use server";

/**
 * Server Actions for saving a board (MODL-01). Every action here re-derives the caller's
 * identity from `await auth()` before touching the database and never accepts a client-supplied
 * owner field (RESEARCH.md Pattern 2, Pitfall 3) — lib/db/ownership.test.ts holds both of those
 * properties mechanically.
 *
 * Phase 15 (the Board Rack): a brand-new board stands first in a rack the shaper has arranged
 * (D-01), and a copy stands right after its original — which fixes the rack's order, even in a rack
 * never arranged (D-02, D-16). Renaming and every autosave never move a board (D-03), and deleting
 * one writes nothing to the order: the rack simply skips an id that has no board.
 *
 * Phase 21 (the Community Board Shop): whether a new board is public is decided here, on the server,
 * from the account's tier alone — read on the server from the app's own account record through the one
 * reader (`requireEntitlements`), never from a claim on the session and never from anything the browser
 * sent. An account whose tier starts boards private saves a private board; every other account saves a
 * public one (D-02, D-03, D-20; Phase 25, SRV-02). It is written once, at the insert: no update path names `isPublic` except
 * `setModelPublic`'s, so an edit or an autosave can never change a board's visibility (D-01, D-05).
 * A name that can't be shown in the Shop (`isBlockedName`, D-17) is refused before a board can go
 * public: at a free shaper's first save, a rename of a public board, Make public and Duplicate.
 *
 * Quick 261215-s5k (D-04 as amended by D-36, D-39): every board in the Shop shows its maker, so a write that would put a
 * board there is refused too (`no-display-name`, nothing written) when the account has no display name — read here with
 * `readDisplayNamePreference(userId)`, on the server, never from the browser. That is a free shaper's first save, a
 * Duplicate and Make public; a private write (a Pro shaper's board, every later save, a rename, the lock, a delete) never
 * reads the name. The browser answers the refusal by opening the Pick a display name box.
 *
 * Phase 25 (one tier table behind every check): every check in this file asks the one reader
 * (`lib/entitlements-server.ts`) in place of the session's premium mark. A first save and a copy ask whether new boards
 * start private (`private-by-default`); `setModelPublic` asks whether the account may have private boards at all
 * (`private-boards`). All three decide from the account's own record, through the tier table, so a mark set by hand in
 * Clerk counts for nothing here. If the record can't be read, none of them guesses: each throws before anything is
 * written, because treating a failed read as a free account would publish a Pro shaper's private design.
 *
 * Phase 28 (saved-board limits): with the new tiers on, the three presses that can pass one of a plan's numbers are
 * each counted on the server, inside their own write: a first save and a copy (a new board), and Make Private (one
 * more private board). Each is one batch that first takes a lock on the owner and then writes only while their count
 * is under the number, so two devices at once can never both pass. The count is the database's and the number is the
 * tier table's: nothing the page sends decides either. With no limit in force every one of them sends exactly the
 * statements it always has. Nothing here ever deletes, hides or publishes a board because of a limit.
 */

import { auth } from "@clerk/nextjs/server";
import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { boardCopyName, boardIdOf } from "@/lib/account/import-designs";
import { boardCounts, guardedBoardInsert, guardedCopyBump, guardedGoPrivate, ownerLock, wroteARow } from "@/lib/db/board-writes";
import { copyCountIncrement } from "@/lib/db/copy-count";
import { db } from "@/lib/db/client";
import { readDisplayNamePreference } from "@/lib/db/queries";
import { models, userPreferences } from "@/lib/db/schema";
import { shopWriteTargetOf } from "@/lib/db/shop-writes";
import { requireEntitlements } from "@/lib/entitlements-server";
import { limitsInForce, newBoardRefusal, roomOf, type BoardRefusal, type BoardRoom } from "@/lib/entitlements/board-limits";
import type { Entitlements } from "@/lib/entitlements/reader";
import { resolveCarryOverTipStyle } from "@/lib/fit-defaults-server";
import {
  buildSnapshot,
  hasPhase11Blank,
  parseSnapshot,
  type DesignSnapshotFields,
} from "@/lib/models/design-snapshot";
import { rackShopState, type RackShopState } from "@/lib/models/rack-models";
import {
  saveStandInLock,
  saveStandInName,
  saveStandInPublic,
  standInGoingPrivateRefusal,
  standInNewBoardRefusal,
  standInPublicContext,
} from "@/lib/rack-stand-in-server";
import { isBlockedName } from "@/lib/shop/blocked-words";
import type { ShopRefusalReason } from "@/lib/shop/shop-refusal";
import {
  orderAfterDuplicate,
  orderWithNewBoardFirst,
  parseRackOrderColumn,
  rackOrderColumnValue,
  type SavedRackEntry,
} from "@/lib/models/rack-order";

// ---------------------------------------------------------------------------------------------
// Phase 15 — where a new board or a copy stands in the rack. Module-private: each takes the owner
// only from an exported action below that has already awaited `auth()`, and every statement is
// scoped to that owner (T-15-21).
// ---------------------------------------------------------------------------------------------

/** The order the shaper set on their rack (D-03), or `null` when they never arranged it. */
async function readStoredRackOrder(clerkId: string): Promise<string[] | null> {
  const [row] = await db.select({ rackOrder: userPreferences.rackOrder })
    .from(userPreferences)
    .where(eq(userPreferences.clerkUserId, clerkId));
  return parseRackOrderColumn(row?.rackOrder ?? null);
}

/** The shaper's saved boards as the rack's automatic order reads them — newest first, by the
 * three fields that order needs (D-01, D-16). */
async function listRackEntries(clerkId: string): Promise<SavedRackEntry[]> {
  const rows = await db.select({ id: models.id, name: models.name, updatedAt: models.updatedAt })
    .from(models)
    .where(eq(models.clerkUserId, clerkId));
  return rows.map((row) => ({ kind: "saved", id: row.id, name: row.name, updatedAt: row.updatedAt }));
}

/** Writes the whole rack order onto the shaper's own account row (D-01, D-16). */
async function storeRackOrder(clerkId: string, ids: readonly string[]): Promise<void> {
  const value = rackOrderColumnValue(ids);
  await db.insert(userPreferences)
    .values({ clerkUserId: clerkId, rackOrder: value })
    .onConflictDoUpdate({
      target: userPreferences.clerkUserId,
      set: { rackOrder: value, updatedAt: new Date() },
    });
}

/**
 * What `saveModel` answers. `ok: true` carries the row's id; `locked` is present (and true) only when
 * the board is locked: nothing was written (quick 261008-lsy). It happens when the board was locked
 * from another device while this one still had it open; the editor then locks itself too, and the
 * unsaved edit stays on screen. `ok: false` is a first save refused before anything was written,
 * because the board would be public and its name can't be shown in the Shop (Phase 21, D-17) or because the account has
 * no display name to show beside it (`no-display-name`, quick 261215-s5k: the browser opens the Pick a display name box).
 *
 * `isPublic` is present on a first save only (quick 261213-fah): whether the new board joined the Community Board Shop,
 * decided here from the account's tier (D-02, D-03, D-20; Phase 25) and reported so the editor can show the Shop's mark
 * beside Save. The browser never sends it; it only reads the answer.
 *
 * `shop` is present on a save over a saved board that wrote (Phase 27, D-28): where that board stands with the Shop now,
 * read from the row the update itself wrote. A design screen says "Private" from what the browser last remembered, so each
 * save puts it right after a change made in another tab or on another device. A locked board's answer carries none.
 *
 * A first save is also refused, with nothing written, when the account's plan has no room for another board (Phase 28):
 * `board-limit` when the rack is full, `private-limit` when the new board would be private and the private boards are
 * used up. That answer carries `room`, the server's own count beside the plan's numbers, for the window that opens. The
 * board on screen is not touched by it.
 */
export type SaveModelResult =
  | { ok: true; id: string; locked?: true; isPublic?: boolean; shop?: RackShopState }
  | { ok: false; reason: "blocked-name" | "no-display-name" }
  | { ok: false; reason: BoardRefusal; room: BoardRoom };

/** Whether a new board joins the Shop, from a plan's own answer: every plan's does, except the one whose boards start private. */
const startsPublic = (plan: Entitlements) => !plan.has("private-by-default");

/**
 * The new board stands first in a rack the shaper has arranged (D-01), for the guarded write below. With no stored order
 * nothing is written: the automatic order already puts the newest board first. A failed placement is logged and never
 * fails the save.
 */
async function placeNewBoardFirst(userId: string, newId: string): Promise<void> {
  try {
    const stored = await readStoredRackOrder(userId);
    if (stored !== null) {
      await storeRackOrder(userId, orderWithNewBoardFirst(await listRackEntries(userId), stored, newId));
    }
  } catch {
    // The message alone: a database error can carry the account id.
    console.error("Shaper: couldn't place the new board first in the rack");
  }
}

/**
 * The copy stands right after its original, and the whole rack order is stored (D-02, D-16), for the guarded copy
 * below. A failed placement is logged and never fails the duplicate: the copy simply stands first, where the rack puts
 * any board it has no place for.
 */
async function placeCopyBesideOriginal(userId: string, originalId: string, copyId: string): Promise<void> {
  try {
    await storeRackOrder(
      userId,
      orderAfterDuplicate(await listRackEntries(userId), await readStoredRackOrder(userId), originalId, copyId),
    );
  } catch {
    // The message alone: a database error can carry the account id.
    console.error("Shaper: couldn't place the copy beside its original in the rack");
  }
}

/** The Shop board a copy was opened from (21-01's `startedFromBoard`), read with suspicion: an id the
 * database can hold (a dev stand-in's `stand-in-03` is dropped, its name kept) and a name cut at 60. */
function validStartedFrom(startedFromBoard: unknown): { id: string | null; name: string } | null {
  if (typeof startedFromBoard !== "object" || startedFromBoard === null) return null;
  const { id, name } = startedFromBoard as { id?: unknown; name?: unknown };
  const trimmed = typeof name === "string" ? name.trim().slice(0, 60) : "";
  const validId = boardIdOf(id);
  if (trimmed === "" && validId === null) return null;
  return { id: validId, name: trimmed };
}

/**
 * Writes one board. `modelId: null` inserts a new row and returns its id; a non-null `modelId`
 * updates that row, constrained on BOTH the row id AND the owning-user column — a shaper who
 * supplies someone else's row id updates nothing rather than someone else's board (T-02-03).
 * The parameter list carries a row reference and nothing more: no user or owner field ever
 * comes from the client.
 *
 * A locked board is never written (quick 261008-lsy, T-lsy-03): the update's WHERE excludes a locked
 * row, and when it matches nothing the row's lock is read — a locked board answers `{ locked: true }`
 * without writing, a missing one throws as before.
 *
 * A first save asks the account's tier whether the new board starts private (Phase 25). If the account's record can't
 * be read the save throws before anything is written, and the board stays open on screen to be saved again. A save over
 * a board that already has a home never asks: an edit can't change who sees a board.
 *
 * With a saved-board limit in force (Phase 28, D-18) a first save is counted on the server. A full rack is refused
 * before any name is judged. Otherwise the board is written by one batch that first takes a lock on the owner and then
 * inserts only while their count is still under the plan's number, so two saves at once can never both pass. With no
 * limit in force (the new tiers off or at interim) none of that runs: the statements are the ones this action has
 * always sent. A save over a saved board is never counted at all (D-04).
 */
export async function saveModel(
  modelId: string | null,
  name: string,
  snapshot: unknown,
  startedFromBoard: { id: string; name: string } | null = null,
): Promise<SaveModelResult> {
  const { userId } = await auth();
  if (!userId) {
    // The browser suite has no account and no database, so on a test server it can play a shaper whose rack is full
    // (Phase 28): the practice rack answers a first save's refusal here. It answers null in a production build, without
    // its practice counts, and for a visitor no limit applies to, and then the answer is the one it has always been.
    if (modelId === null) {
      const practice = await standInNewBoardRefusal(startsPublic);
      if (practice !== null) return { ok: false, ...practice };
    }
    throw new Error("Sign in to save a board.");
  }

  const trimmed = name.trim();
  if (!trimmed) throw new Error("Board needs a name.");

  // The client sends the raw seven design fields (design-store's `designSnapshotFields`), not
  // a versioned envelope — wrapping first, then parsing, validates the payload without asking
  // the client to know about versions. Validated before it ever reaches the database — a
  // malformed snapshot never gets written (T-02-05).
  //
  // A browser tab left open across the Phase 12 update still sends a blank with no cut of its own;
  // that is carried over here by its SHAPE (Pitfall 5 — the envelope below always says the current
  // version) with the shaper's own Tip Style (D-14). The Tip Style is looked up only for such a
  // blank, so an ordinary save costs no extra read, and the lookup never throws.
  const incoming = buildSnapshot(snapshot as DesignSnapshotFields);
  const design = parseSnapshot(incoming, {
    tipStyle: hasPhase11Blank(incoming) ? await resolveCarryOverTipStyle() : undefined,
  });

  // What the row stores is the envelope, not the bare fields: the read path
  // (the rack parsing each row, in app/page.tsx) requires `version` to be present, and the
  // version number is what lets Phase 4 grow the format without migrating existing rows.
  // The snapshot's embedded boardName is pinned to the row's name column here at the write
  // boundary — `name` is the authoritative label, and a reopened board restores its name from
  // the snapshot, so letting the two drift would hand the shaper back a nameless board.
  const envelope = buildSnapshot({ ...design, boardName: trimmed });

  if (modelId === null) {
    // Phase 21 (D-02, D-03, D-20) and Phase 25 (SRV-02): public or private is the account's tier's answer, asked of
    // the one reader over the account's own record, and nothing the browser sent or the session claims. A record that
    // could not be read is never answered as a free account: that would publish a Pro shaper's private design, so the
    // save stops here with nothing written. A would-be-public board with a name the Shop can't show is refused here
    // too, before any statement runs, so nothing is saved (D-17); a private board's name is never checked.
    const entitlements = await requireEntitlements();
    const isPublic = !entitlements.has("private-by-default");
    // Phase 28 (D-18, D-14): the plan's two numbers, or null when no limit is in force (the new tiers off or at
    // interim), in which case every line below runs exactly as it always has. With a limit, the account's boards are
    // counted now and a full rack is refused at once, before any name is judged: a shaper is never asked for a name
    // and then told there is no room. This early count only saves a wasted step; the guarded write further down is what
    // decides.
    const limits = limitsInForce(entitlements);
    if (limits !== null) {
      const counts = await boardCounts(db, userId);
      const refusal = newBoardRefusal(limits, counts, isPublic);
      if (refusal !== null) return { ok: false, reason: refusal, room: roomOf(entitlements.tier, limits, counts) };
    }
    if (isPublic && isBlockedName(trimmed)) return { ok: false, reason: "blocked-name" };
    // Quick 261215-s5k (D-04 as amended by D-36, D-39): a board in the Shop shows its maker, so a would-be-public first
    // save from an account with no display name is refused here too, before anything is written. A Pro shaper's private
    // board never reads the name. This includes the first save of a copy opened from the Shop.
    if (isPublic && (await readDisplayNamePreference(userId)) === null) return { ok: false, reason: "no-display-name" };

    // A copy opened from the Shop (D-12): the new row remembers its original by name (and by id when
    // the id is a real one), and the original's count of copies goes up by one in the SAME batch — one
    // round trip, the database adding the one itself. An original deleted or hidden in the meantime
    // matches no row; the copy still saves. Nothing on the original names who copied it.
    //
    // The browser names the original, so the server checks it (review WR-02): an id that is not a board in the Shop
    // (private, hidden or gone) is not believed — neither its id nor its name is stored, so a crafted request can
    // neither raise a private board's count nor manufacture a "Started from" line. A dev stand-in's id was already
    // dropped above and keeps its name.
    let startedFrom = validStartedFrom(startedFromBoard);
    if (startedFrom?.id) {
      let inTheShop = false;
      try {
        inTheShop = (await shopWriteTargetOf(startedFrom.id, userId)) !== null;
      } catch {
        // The message alone: a database error can carry the account id.
        console.error("Shaper: couldn't check the board this copy started from");
      }
      if (!inTheShop) startedFrom = null;
    }
    const startedFromId = startedFrom?.id ?? null;
    const startedFromName = startedFrom && startedFrom.name !== "" ? startedFrom.name : null;

    // Phase 28 (D-18): with a limit in force the board is written by one batch, which is one transaction. It takes a
    // lock on the owner, so a second save of theirs waits for this one, and then inserts only while their count is
    // still under the plan's number. The id is made here so a copy's count can name the new row, and is raised only
    // where that row exists. No row back means there was no room after all (another device saved first): nothing was
    // written, and the answer is the refusal with freshly read numbers.
    if (limits !== null) {
      const id = crypto.randomUUID();
      const [, made] = await db.batch([
        ownerLock(db, userId),
        guardedBoardInsert(db, { id, owner: userId, name: trimmed, snapshot: envelope, isPublic, startedFromId, startedFromName }, limits),
        ...(startedFromId === null ? [] : [guardedCopyBump(db, startedFromId, id)]),
      ]);
      if (!wroteARow(made)) {
        const counts = await boardCounts(db, userId);
        return {
          ok: false,
          reason: newBoardRefusal(limits, counts, isPublic) ?? "board-limit",
          room: roomOf(entitlements.tier, limits, counts),
        };
      }
      await placeNewBoardFirst(userId, id);
      revalidatePath("/");
      if (isPublic) revalidatePath("/shop");
      return { ok: true, id, isPublic };
    }

    const insert = db.insert(models)
      .values({ clerkUserId: userId, name: trimmed, snapshot: envelope, isPublic, startedFromId, startedFromName })
      .returning({ id: models.id });
    const [row] = startedFromId === null ? await insert : (await db.batch([insert, copyCountIncrement(startedFromId)]))[0];

    // D-01: in a rack the shaper has arranged, the new board stands first — right where the unsaved
    // board stood. With no stored order nothing is written: the automatic order already puts the
    // newest board first. A failed placement is logged and never fails the save.
    try {
      const stored = await readStoredRackOrder(userId);
      if (stored !== null) {
        await storeRackOrder(userId, orderWithNewBoardFirst(await listRackEntries(userId), stored, row.id));
      }
    } catch {
      // The message alone: a database error can carry the account id.
      console.error("Shaper: couldn't place the new board first in the rack");
    }

    revalidatePath("/");
    if (isPublic) revalidatePath("/shop");
    return { ok: true, id: row.id, isPublic };
  }

  // Phase 21 (D-17, review WR-01): a public board's name is shown in the Shop, and `renameModel` refuses a name the
  // Shop can't show — a save that CHANGES the name holds the same rule, because a server action is reachable by a
  // crafted request as well as by the buttons. The row is read (owner-scoped) only when the name is blocked, so an
  // ordinary save costs no extra read, and a board that already carries its name is saved as before.
  if (isBlockedName(trimmed)) {
    const [existing] = await db.select({ isPublic: models.isPublic, name: models.name })
      .from(models)
      .where(and(eq(models.id, modelId), eq(models.clerkUserId, userId)));
    if (existing?.isPublic && existing.name !== trimmed) return { ok: false, reason: "blocked-name" };
  }

  // A row that no longer belongs to this shaper (deleted from another tab/device, or a stale id
  // left over from some other desync) matches nothing here — the WHERE clause already stops the
  // write from touching someone else's board, but without checking the returned row this would
  // still report success for a save that wrote nothing at all. `.returning` makes the zero-rows
  // case visible so the caller finds out its "Saved" would have been a lie, the same way
  // renameModel/duplicateModel already refuse on a source row that doesn't resolve.
  const [row] = await db.update(models)
    .set({ name: trimmed, snapshot: envelope, updatedAt: new Date() })
    .where(and(eq(models.id, modelId), eq(models.clerkUserId, userId), sql`${models.locked} is not true`))
    .returning({ id: models.id, isPublic: models.isPublic, hiddenAt: models.hiddenAt });
  if (!row) {
    const [current] = await db.select({ locked: models.locked })
      .from(models)
      .where(and(eq(models.id, modelId), eq(models.clerkUserId, userId)));
    if (current?.locked === true) return { ok: true, id: modelId, locked: true };
    throw new Error("Couldn't find that board.");
  }
  revalidatePath("/");
  return { ok: true, id: row.id, shop: rackShopState(row) };
}

/** What `renameModel` answers: renamed, or refused because the board is public and the new name can't
 * be shown in the Shop (Phase 21, D-17). A database failure still throws. */
export type RenameModelResult = { ok: true } | { ok: false; reason: "blocked-name" };

/**
 * Renames one board (D-13). Constrained on BOTH the row id AND the owning-user column, exactly
 * like `saveModel`'s update — a shaper passing another shaper's row id changes nothing (T-02-03).
 * The name column is unbounded text and stored verbatim: no normalization, no case folding, no
 * length cap. A name is a label, not an identity — two of a shaper's boards may share one, and
 * the row id remains the identity.
 *
 * There is deliberately no lock check: the board lock protects the design, never the name (the
 * founder, 2026-10-08), so a locked board can still be renamed — from the Board Rack and from the
 * name in the design screens' tab band (quick 261008-raw). Signed out, only the practice rack's
 * stand-in can take a rename (see above); the live site always asks for sign-in.
 */
export async function renameModel(modelId: string, name: string): Promise<RenameModelResult> {
  const { userId } = await auth();

  const trimmed = name.trim();
  if (!trimmed) throw new Error("Board needs a name.");

  if (!userId) {
    // A signed-out caller never reaches the database. On the practice rack used by the browser tests
    // (`/test-rack`, test servers only) the new name goes to the practice rack's in-memory stand-in
    // (`lib/rack-stand-in-server.ts`, quick 261008-raw); anywhere else nothing is written and the
    // shaper is told to sign in, exactly as before.
    if (await saveStandInName(modelId, trimmed)) return { ok: true };
    throw new Error("Sign in to rename a board.");
  }

  // The rename must reach the snapshot's embedded boardName too, not just the name column —
  // reopening restores the name from the snapshot, and the next autosave writes that restored
  // name back to the column, so a column-only rename silently reverts on the first edit after
  // reopening. Same write-boundary invariant saveModel and duplicateModel hold: the column and
  // the embedded name never drift. The ownership-scoped read means a foreign row id reads
  // nothing and the action refuses (T-02-03), with duplicateModel's exact wording so the
  // message leaks nothing about whether the row exists.
  const [source] = await db.select({ snapshot: models.snapshot, isPublic: models.isPublic })
    .from(models)
    .where(and(eq(models.id, modelId), eq(models.clerkUserId, userId)));
  if (!source) throw new Error("Couldn't find that board.");
  // Phase 21 (D-17): a public board's new name is shown in the Shop, so a name the Shop can't show is
  // refused before anything is written. A private board's name is the shaper's own business.
  if (source.isPublic && isBlockedName(trimmed)) return { ok: false, reason: "blocked-name" };

  // A board still stored with a Phase 11 blank is carried over by its shape with the shaper's own
  // Tip Style (D-14, Pitfall 5), exactly as the rack reads it — and re-stored with the same five
  // station thicknesses.
  const design = parseSnapshot(source.snapshot, {
    tipStyle: hasPhase11Blank(source.snapshot) ? await resolveCarryOverTipStyle() : undefined,
  });
  const envelope = buildSnapshot({ ...design, boardName: trimmed });

  await db.update(models)
    .set({ name: trimmed, snapshot: envelope, updatedAt: new Date() })
    .where(and(eq(models.id, modelId), eq(models.clerkUserId, userId)));
  revalidatePath("/");
  if (source.isPublic) revalidatePath("/shop");
  return { ok: true };
}

/**
 * What `duplicateModel` answers. `saved: true` carries the copy's id. `saved: false` means nothing was written, and
 * says why: the copy would be public and its name can't be shown in the Shop (Phase 21, D-17), the account has no
 * display name to show beside it (quick 261215-s5k), or the plan has no room for another board (Phase 28, D-17).
 * That last answer carries `room`, the server's own count beside the plan's numbers, for the window the rack opens.
 */
export type DuplicateModelResult =
  | { saved: true; id: string }
  | { saved: false; reason: "blocked-name" | "no-display-name" }
  | { saved: false; reason: BoardRefusal; room: BoardRoom };

/**
 * Branches a copy of one of the shaper's own boards (D-09/D-13) — the deliberate way to riff on a
 * shape now that Save writes over the board that was opened. Reads the source row through an
 * ownership-scoped select, so a row id that is not this shaper's reads nothing and the action
 * refuses rather than copying someone else's board (T-02-12): the snapshot written into the new
 * row always comes from that read, never from anything the client passed in. The source row is
 * left untouched.
 *
 * The copy no longer floats to the top of the rack: it stands right after its original, and that
 * fixes the rack's order — even in a rack the shaper never arranged — so the copy stays beside its
 * original from then on (Phase 15 D-02, D-16).
 *
 * The copy is always unlocked, whatever the original is (quick 261008-lsy; the founder: "Duplicates
 * of locked boards should be unlocked by default"): the source's lock is never read.
 *
 * Whether the copy starts private is asked of the account's tier, as a first save asks (Phase 25). If the account's
 * record can't be read no copy is made: this throws before the insert and the rack says it couldn't duplicate.
 *
 * With a saved-board limit in force (Phase 28, D-17, D-18) a copy is a new board and is counted like one. A full rack
 * is refused before any name is judged. Otherwise the copy is written by one batch that first takes a lock on the
 * owner and then inserts only while their count is still under the plan's number, so two copies at once can never
 * both pass. Whether the copy is public is decided by the tier alone, before the limit is read, and never changed
 * because of which room is left. With no limit in force none of that runs: the statements are the ones this action has
 * always sent. A board that is not the caller's is answered as it always was, before anything is counted.
 */
export async function duplicateModel(modelId: string): Promise<DuplicateModelResult> {
  const { userId } = await auth();
  if (!userId) {
    // The browser suite has no account and no database, so on a test server it can play a shaper whose rack is full
    // (Phase 28): the practice rack answers a copy's refusal here, as it answers a first save's. It answers null in a
    // production build, without its practice counts, and for a visitor no limit applies to, and then the answer is the
    // one it has always been.
    const practice = await standInNewBoardRefusal(startsPublic);
    if (practice !== null) return { saved: false, ...practice };
    throw new Error("Sign in to duplicate a board.");
  }

  const [source] = await db.select({ name: models.name, snapshot: models.snapshot })
    .from(models)
    .where(and(eq(models.id, modelId), eq(models.clerkUserId, userId)));
  if (!source) throw new Error("Couldn't find that board.");

  // Validated on the way back in, same as a save (T-02-05) — a corrupt or stale source snapshot
  // is never written forward into a new row unchecked. A Phase 11 blank is carried over by its
  // shape with the shaper's own Tip Style (D-14, Pitfall 5), exactly as the rack reads it.
  const design = parseSnapshot(source.snapshot, {
    tipStyle: hasPhase11Blank(source.snapshot) ? await resolveCarryOverTipStyle() : undefined,
  });
  // One copy-name rule with Import my designs' copies (quick 261103-k8o, PC18).
  const copyName = boardCopyName(source.name);
  const envelope = buildSnapshot({ ...design, boardName: copyName });

  // Phase 21 (D-02, D-17) and Phase 25 (SRV-02): a copy is a new board, public or private by the same rule as a first
  // save — the account's tier, asked of the one reader, with an unreadable record stopping the copy before it is
  // written. A would-be-public copy whose name can't be shown in the Shop is refused before it is written.
  const entitlements = await requireEntitlements();
  const isPublic = !entitlements.has("private-by-default");
  // Phase 28 (D-17, D-18): the plan's two numbers, or null when no limit is in force (the new tiers off or at interim),
  // in which case every line below runs exactly as it always has. With a limit, the account's boards are counted now
  // and a full rack is refused at once, before any name is judged. This early count only saves a wasted step; the
  // guarded write further down is what decides.
  const limits = limitsInForce(entitlements);
  if (limits !== null) {
    const counts = await boardCounts(db, userId);
    const refusal = newBoardRefusal(limits, counts, isPublic);
    if (refusal !== null) return { saved: false, reason: refusal, room: roomOf(entitlements.tier, limits, counts) };
  }
  if (isPublic && isBlockedName(copyName)) return { saved: false, reason: "blocked-name" };
  // Quick 261215-s5k (D-04 as amended by D-36, D-39): a copy that would be public shows its maker, so an account with no
  // display name is refused here too, before anything is written. A Pro shaper's private copy never reads the name.
  if (isPublic && (await readDisplayNamePreference(userId)) === null) return { saved: false, reason: "no-display-name" };

  // Phase 28 (D-18): with a limit in force the copy is written by one batch, which is one transaction. It takes a lock
  // on the owner, so a second save or copy of theirs waits for this one, and then inserts only while their count is
  // still under the plan's number. The id is made here. The copy is unlocked, as every copy is: the guarded insert
  // leaves the lock at its unset default. No row back means there was no room after all (another device saved first):
  // nothing was written, and the answer is the refusal with freshly read numbers.
  if (limits !== null) {
    const id = crypto.randomUUID();
    const [, made] = await db.batch([
      ownerLock(db, userId),
      guardedBoardInsert(db, { id, owner: userId, name: copyName, snapshot: envelope, isPublic, startedFromId: null, startedFromName: null }, limits),
    ]);
    if (!wroteARow(made)) {
      const counts = await boardCounts(db, userId);
      return {
        saved: false,
        reason: newBoardRefusal(limits, counts, isPublic) ?? "board-limit",
        room: roomOf(entitlements.tier, limits, counts),
      };
    }
    await placeCopyBesideOriginal(userId, modelId, id);
    revalidatePath("/");
    if (isPublic) revalidatePath("/shop");
    return { id, saved: true };
  }

  const [row] = await db.insert(models)
    .values({ clerkUserId: userId, name: copyName, snapshot: envelope, locked: false, isPublic })
    .returning({ id: models.id });

  // D-02 / D-16: the copy stands right after its original, and the whole rack order is stored. A
  // failed placement is logged and never fails the duplicate — the copy simply stands first, where
  // the rack puts any board it has no place for.
  try {
    await storeRackOrder(
      userId,
      orderAfterDuplicate(await listRackEntries(userId), await readStoredRackOrder(userId), modelId, row.id),
    );
  } catch {
    // The message alone: a database error can carry the account id.
    console.error("Shaper: couldn't place the copy beside its original in the rack");
  }

  revalidatePath("/");
  if (isPublic) revalidatePath("/shop");
  return { id: row.id, saved: true };
}

/**
 * Deletes one of the shaper's own boards (D-13). Constrained on both the row id and the owning-
 * user column, same as every other mutation here. There is no soft-delete column and no trash
 * table: D-13 decided the confirm dialog is the safety, so this really does remove the row
 * (T-02-13, accepted).
 *
 * A locked board cannot be deleted (quick 261008-lsy, T-lsy-02), even by a stale page or a crafted
 * call: the delete's WHERE excludes a locked row, and when nothing was deleted a locked board throws
 * "Unlock this board before deleting it." (the delete dialog already shows its own failure line).
 * A board that is simply gone stays a quiet no-op.
 */
export async function deleteModel(modelId: string): Promise<void> {
  const { userId } = await auth();
  if (!userId) throw new Error("Sign in to delete a board.");

  const deleted = await db.delete(models)
    .where(and(eq(models.id, modelId), eq(models.clerkUserId, userId), sql`${models.locked} is not true`))
    .returning({ id: models.id, isPublic: models.isPublic });
  if (deleted.length === 0) {
    const [current] = await db.select({ locked: models.locked })
      .from(models)
      .where(and(eq(models.id, modelId), eq(models.clerkUserId, userId)));
    if (current?.locked === true) throw new Error("Unlock this board before deleting it.");
  }
  revalidatePath("/");
  // A public board that is gone leaves the Shop too (review IN-05), as every other visibility-changing action says so.
  if (deleted.some((row) => row.isPublic)) revalidatePath("/shop");
}

/** What `setModelLocked` answers: whether the lock was stored. */
export interface SetModelLockedResult {
  saved: boolean;
}

/**
 * Locks or unlocks one of the shaper's own boards (quick 261008-lsy — "protect a board from
 * accidentally getting changed"). Constrained on both the row id and the owning-user column, same
 * as every other mutation here: another shaper's board id updates nothing and the action refuses
 * (T-lsy-01). Only the `locked` column is written — never the design and never `updatedAt`, so
 * "Last touched" keeps meaning when the board itself last changed and a board in a never-arranged
 * rack does not jump to the front because it was locked.
 *
 * A signed-out caller never reaches the database. On the practice rack used by the browser tests
 * (`/test-rack`, test servers only) the lock goes to the practice rack's in-memory stand-in
 * (`lib/rack-stand-in-server.ts`); anywhere else it writes nothing and says so (`saved: false`).
 * A value that is not a real boolean, or an empty board id, is refused before any database work
 * (T-lsy-04).
 */
export async function setModelLocked(modelId: string, locked: boolean): Promise<SetModelLockedResult> {
  const { userId } = await auth();
  if (!userId) return { saved: await saveStandInLock(modelId, locked) };

  if (typeof locked !== "boolean" || typeof modelId !== "string" || modelId.length === 0) {
    return { saved: false };
  }

  const [row] = await db.update(models)
    .set({ locked })
    .where(and(eq(models.id, modelId), eq(models.clerkUserId, userId)))
    .returning({ id: models.id });
  if (!row) throw new Error("Couldn't find that board.");
  revalidatePath("/");
  return { saved: true };
}

/**
 * What `setModelPublic` answers: stored, or a refusal the rack shows in words (Phase 21). One refusal carries more than
 * its reason (Phase 28, D-07): `private-limit`, a board that can't go private because every private board the plan
 * keeps is used, answers `room`, the server's own count beside the plan's numbers, for the window the rack opens.
 */
export type SetModelPublicResult =
  | { ok: true }
  | { ok: false; reason: Exclude<ShopRefusalReason, "private-limit"> }
  | { ok: false; reason: "private-limit"; room: BoardRoom };

/**
 * Makes one of the shaper's own boards public, or (only on a tier that has private boards) private again (Phase 21,
 * D-01, D-02, D-03; Phase 25, SRV-02).
 *
 * - Who is asking comes from the session alone (D-20), and whether they may have private boards comes from the one
 *   reader over the account's own record (`lib/entitlements-server.ts`), never from the session's claims; the browser
 *   only names the board and the wish.
 * - Without private boards a board can only go one way: asked to make one private, this refuses with `not-premium`
 *   before any statement (D-02).
 * - If the account's record can't be read, going private is not decided at all: this throws before any statement, the
 *   board stays as it was, and the rack says it couldn't save. A failed read is never treated as a free account here.
 * - Going public, the board's OWN stored name is read and checked (D-17): a name the Shop can't show answers
 *   `blocked-name`, and the rack sends the shaper to Rename. A board that is not this shaper's reads nothing and answers
 *   `not-public` — it can't be made public by them.
 * - Going public also needs the account to have a display name, read on the server (quick 261215-s5k; D-04 as amended by
 *   D-36, D-39): without one this answers `no-display-name` and writes nothing, and the rack opens the Pick a display name
 *   box. Going private never reads the name.
 * - The update writes `isPublic` and nothing else — not the design, not `updatedAt`, so "Last touched" keeps meaning
 *   when the board itself last changed — constrained on both the row id and the owner, like every mutation here.
 * - It never clears `hiddenAt`: a board the founder hid stays out of the Shop whatever this says.
 * - With a saved-board limit in force (Phase 28, D-07, D-18) going private is held to the plan's private number inside
 *   the write: one batch takes a lock on the owner and then changes the board only while it is private already or
 *   their private boards are under the number, so two boards going private at once can never both pass. When nothing
 *   was changed, one read of the caller's own row tells why: their own public board means the private boards are used
 *   (`private-limit`, with the server's numbers), and a board that is not theirs gets the answer it always got and no
 *   numbers. Going public is never counted. With no limit in force today's one update runs, unchanged.
 */
export async function setModelPublic(modelId: string, isPublic: boolean): Promise<SetModelPublicResult> {
  const { userId } = await auth();
  if (!userId) {
    // A signed-out caller never reaches the database. On the practice rack used by the browser tests
    // (`/test-rack`, test servers only) the same three rules run against the practice rack's in-memory
    // stand-in, the private-boards question answered by the one reader (which, signed out on a test
    // server, hears the brand stand-in's cookie); anywhere else nothing is written and the shaper is told
    // to sign in.
    const practice = await standInPublicContext(modelId);
    if (practice.kind === "off") return { ok: false, reason: "signed-out" };
    if (!isPublic && !(await requireEntitlements()).has("private-boards")) {
      return { ok: false, reason: "not-premium" };
    }
    // Phase 28: the practice rack can play a shaper whose private boards are all used. It answers null without its
    // practice counts and wherever no limit is in force, and then nothing here changes.
    if (!isPublic) {
      const limit = await standInGoingPrivateRefusal();
      if (limit !== null) return { ok: false, ...limit };
    }
    if (isPublic && practice.name === null) return { ok: false, reason: "not-public" };
    if (isPublic && practice.name !== null && isBlockedName(practice.name)) return { ok: false, reason: "blocked-name" };
    return (await saveStandInPublic(modelId, isPublic)) ? { ok: true } : { ok: false, reason: "signed-out" };
  }

  if (typeof isPublic !== "boolean" || typeof modelId !== "string" || modelId.length === 0) {
    return { ok: false, reason: "not-public" };
  }
  if (!isPublic) {
    // Going private is decided by the one reader over the account's own record, before any statement. A record that
    // could not be read is never answered as a free account: nothing is decided and nothing is written.
    const entitlements = await requireEntitlements();
    if (!entitlements.has("private-boards")) return { ok: false, reason: "not-premium" };
    // Phase 28 (D-07, D-18): with a limit in force the board goes private by one batch, which is one transaction. It
    // takes a lock on the owner, so a second press of theirs waits for this one, and then changes the board only while
    // it is private already or their private boards are still under the plan's number. Nothing is counted here first:
    // the database decides, inside the write.
    const limits = limitsInForce(entitlements);
    if (limits !== null) {
      const [, changed] = await db.batch([
        ownerLock(db, userId),
        guardedGoPrivate(db, { id: modelId, owner: userId }, limits.privateBoards),
      ]);
      if (changed.length === 0) {
        // Nothing was changed. One read of the caller's own row tells why. No row: the board is not theirs, and the
        // answer is the one it always was, with no numbers. Their own board, still public: the private boards are
        // used, and the answer carries the server's own count. (Their own board, private by now: another device got
        // there first, and what was asked for is so.)
        const [board] = await db.select({ isPublic: models.isPublic })
          .from(models)
          .where(and(eq(models.id, modelId), eq(models.clerkUserId, userId)));
        if (!board) return { ok: false, reason: "not-public" };
        if (board.isPublic) {
          return { ok: false, reason: "private-limit", room: roomOf(entitlements.tier, limits, await boardCounts(db, userId)) };
        }
      }
      revalidatePath("/");
      revalidatePath("/shop");
      return { ok: true };
    }
  }

  if (isPublic) {
    const [board] = await db.select({ name: models.name })
      .from(models)
      .where(and(eq(models.id, modelId), eq(models.clerkUserId, userId)));
    if (!board) return { ok: false, reason: "not-public" };
    if (isBlockedName(board.name)) return { ok: false, reason: "blocked-name" };
    if ((await readDisplayNamePreference(userId)) === null) return { ok: false, reason: "no-display-name" };
  }

  const [row] = await db.update(models)
    .set({ isPublic })
    .where(and(eq(models.id, modelId), eq(models.clerkUserId, userId)))
    .returning({ id: models.id });
  if (!row) return { ok: false, reason: "not-public" };
  revalidatePath("/");
  revalidatePath("/shop");
  return { ok: true };
}
