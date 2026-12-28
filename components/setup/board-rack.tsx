"use client";

/**
 * The Board Rack (Phase 15) — the home page's section for the shaper's boards, above "Shape a New
 * Board" for anyone with saved boards or a board in progress. It replaces Phase 2's "Your Boards"
 * card grid: every board stands on its tail at one scale on one floor line, the unsaved board
 * first, and the board being looked at turns to show its outline with its caption under it.
 *
 * The heading reads `Board Rack`, with the count and a hint beside it, always shown (D-08) — both
 * phrasings of the hint are in the markup and the pointer picks which shows (`coarse:`), so even
 * the words are right on the first paint. The order is worked out here through `applyStoredOrder`,
 * the one ordering rule (`lib/models/rack-order.ts`): the unsaved board first, then the shaper's own
 * order if they have arranged the rack, else the most recently touched first (D-01 to D-03).
 *
 * This section owns which board is turned (`turnedKey`): on arrival, the board open in the editor
 * (or the first board) — D-07 — and when a board leaves the rack, the next one along. It also owns
 * D-13's Rename / Duplicate / Delete, unchanged from the old card grid: one `RenameDialog` and one
 * `DeleteConfirmDialog` for the whole rack, with the lifted state, and the per-board duplicate
 * error, now shown in the turned board's caption. While a dialog is open the rack holds still.
 *
 * Renders nothing at all with no boards: no heading, no rack, no hint (signed out, a failed or slow
 * board list, or simply no boards — `app/page.tsx`'s Suspense fallback passes `models={[]}`), so the
 * presets stand where the rack would have been. Before the rack mounts, the server renders the
 * heading, the line and an empty box of the rack's first-paint height, and the rack draws into it
 * from data already on the page — no spinner, no network wait. No notice, banner or "what's new"
 * announces the change (D-15).
 *
 * It also owns moving a board (15-09): every move is the one pure rule (`moveInOrder` on the saved
 * boards, the unsaved board refused before it — R9), shown at once and saved in the background by
 * `useRackOrder`, and said in the status pill (`RackStatus`, the rack's one live region). On a touch
 * screen a board is held and slid (the swipe rack), only while D-11's switch leaves the hold on. On a
 * computer (15-11) a board is dragged, or moved one place from its ⋯ menu or with Alt + arrow
 * (`handleMoveOneStep`, which a keyboard on either rack reaches); while a ⋯ menu is open the rack
 * holds still, as it does under a dialog.
 *
 * Phase 21 (the Community Board Shop, D-01, D-03, D-17; UI § I): it also owns each board's Shop row. A premium
 * shaper's row goes both ways at once (`handleTogglePublic`); a shaper without the mark opens the one-way confirm
 * (`MakePublicDialog`, mounted here beside the rack's other dialogs and never inside the ⋯ menu's popup). A name the
 * Shop can't show is sent to Rename with the refusal line already in its slot. Whether the shaper carries the mark is
 * the tier's answer for private boards (`useEntitlements().has("private-boards")`, the server's hand-off; Phase 25);
 * `setModelPublic` decides again on the server either way.
 *
 * Quick 261213-363 (the founder's ruling of 2026-12-13): on the founder's own rack a board he hid offers Unhide, which puts
 * it back in the Shop at once (`handleUnhide`). Whether this is the founder is `canUnhide`, one boolean the server decided;
 * `unhideModel` decides again on the server.
 *
 * Phase 27 (D-13): once charging has started, a signed-in shaper whose plan has no private boards finds a padlocked Make
 * private on a public board. Choosing it opens the lock window, mounted here beside the rack's other dialogs, and does
 * nothing else: no save, no change to the board, nothing in the status pill.
 *
 * Phase 27 (D-29): on a plan whose private boards are counted apart from its saved boards, the heading's line also says
 * how many of the allowance are used (`rackPrivateCountText`), and the same line stands under the words of each board's Shop
 * row in the ⋯ menu (quick 261226-svh, D-02). The rack holds every saved board, with no paging, so it is
 * counted here from the boards themselves: it moves with the press. Since Phase 28 it counts what the server counts,
 * every board that is not public, so a private board the founder also hid is one here too.
 *
 * Phase 28 (D-02, D-07, D-17): with the new plans on, the server can refuse Duplicate at a full rack and Make Private
 * when every private board the plan keeps is used. Either refusal opens the one limit window (`showLimit`, mounted in
 * the root layout) with the numbers the server answered, and changes nothing here: no copy, no error line, and the
 * board's Shop row and mark read as they did before the press. The menu's rows are never padlocked or reworded for
 * it; the press is always offered and the window explains. While the window is open the rack holds still.
 *
 * Phase 28 (D-05, D-11): with a limit in force the heading counts the saved boards against the plan (`rackHeadingFor`), and
 * a shaper with more boards than the plan saves reads the plain count and one line under it that says every board is kept.
 * That is all that changes: a board over the number stands on the rack like any other, with every menu row it had (D-12).
 *
 * Phase 28 (D-08, D-13): two presses ask first, in one short box (`AskFirstDialog`, mounted here beside the others). Duplicate
 * on a private board, on a plan whose copies start in the Shop; and Make Public when the shaper has more private boards than
 * the plan keeps, so it couldn't be made private again. Cancel asks the server nothing. Everywhere else, and wherever no
 * limit is in force, both presses go straight through as they always have.
 */

import {
  useCallback,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { unhideModel } from "@/app/actions/shop";
import { deleteModel, duplicateModel, renameModel, setModelLocked, setModelPublic } from "@/app/design/actions";
import { useEntitlements } from "@/components/entitlements-provider";
import { useCommunity } from "@/components/community-provider";
import { BOARD_LOCK_COPY } from "@/components/design/board-lock-copy";
import { useDesign } from "@/components/design/design-store";
import { AskFirstDialog } from "@/components/limits/ask-first-dialog";
import { useBoardLimit } from "@/components/limits/board-limit-provider";
import { copyAskWords, publicAskWords, type AskWords, type OverLineWords } from "@/components/limits/limit-copy";
import { useCoarsePointer } from "@/components/design/use-viewer-media";
import { PlanLockDialog } from "@/components/locks/plan-lock-dialog";
import { useLock } from "@/components/locks/use-lock";
import { downloadBoardFile } from "@/components/setup/board-file-download";
import { DeleteConfirmDialog } from "@/components/setup/delete-confirm-dialog";
import { HoverRack } from "@/components/setup/hover-rack";
import { MakePublicDialog } from "@/components/setup/make-public-dialog";
import { RackCaption } from "@/components/setup/rack-caption";
import {
  RACK_COPY,
  holdToMoveEnabled,
  rackCountsPrivate,
  rackHeadingFor,
  rackPrivateCountText,
  rackPrivateFigure,
  rackShowsStartedFrom,
  type RackKind,
} from "@/components/setup/rack-config";
import { RackStatus, useRackStatus, type RackStatusAvoid } from "@/components/setup/rack-status";
import { RenameDialog } from "@/components/setup/rename-dialog";
import { SwipeRack } from "@/components/setup/swipe-rack";
import { useRackBoards, type RackBoard, type RackBoardEntry, type RackFocusRequest } from "@/components/setup/use-rack-boards";
import { useRackOrder } from "@/components/setup/use-rack-order";
import { asksBeforePublic, limitsInForce } from "@/lib/entitlements/board-limits";
import { DROP_STRIP } from "@/lib/geometry/rack-layout";
import type { RackModel, RackShopState } from "@/lib/models/rack-models";
import { PRICING_ROUTE } from "@/lib/pricing/pricing-route";
import { SHOP_COPY } from "@/lib/shop/shop-copy";
import {
  IN_PROGRESS_KEY,
  applyStoredOrder,
  moveInOrder,
  moveOneStep,
  rackIndexToSavedIndex,
  turnedKeyAfterRemoval,
  turnedKeyOnArrival,
} from "@/lib/models/rack-order";

export type BoardRackEntry = { kind: "in-progress" } | { kind: "saved"; model: RackModel };

interface BoardRackProps {
  entries: BoardRackEntry[];
  /** The shaper's stored order (D-03): saved board ids, or null / absent for the automatic order. */
  rackOrder?: readonly string[] | null;
  /** Saved boards that count but could not be put on the rack; null when the list could not be read (Phase 28), and the
   * heading is then the plain line. */
  savedElsewhere?: number | null;
  onSelectModel: (model: RackModel) => void;
  onContinue: () => void;
  /** The founder's mark, decided on the server and handed down as one boolean (quick 261213-363): a board he hid offers
   * Unhide in its ⋯ menu. */
  canUnhide?: boolean;
}

const subscribeToNothing = () => () => {};

/** Which board is turned, and the keys it was worked out against (React's "adjust state while
 * rendering" pattern: when the keys change, the turned board is worked out again during render). */
interface TurnState {
  joined: string;
  keys: readonly string[];
  turned: string | null;
}

/** The ask-first box (Phase 28): which press it is about, the board, and its words as they stood at the press, so they
 * neither change under the shaper while the press runs nor blank out while the box closes. */
interface AskFirst {
  kind: "copy" | "public";
  model: RackModel;
  words: AskWords;
  error: string | null;
  open: boolean;
}

export function BoardRack({
  entries,
  rackOrder = null,
  savedElsewhere = null,
  onSelectModel,
  onContinue,
  canUnhide = false,
}: BoardRackProps) {
  // Read for delete (see handleDeleteConfirm below) and for rename (see handleRenameConfirm) —
  // renaming the board currently open in the editor changes the store's label too, or the next
  // autosave would silently write the old name back over the rename.
  const {
    modelId,
    setModelId,
    setBoardName,
    setOpenBoardLocked,
    setOpenBoardShop,
    noteRenamed,
    flushAutosave,
    locked: openBoardLocked,
  } = useDesign();
  const [renamingModel, setRenamingModel] = useState<RackModel | null>(null);
  /** The line Rename opens with: set when Make public was refused for the board's name (Phase 21, D-17). */
  const [renameError, setRenameError] = useState<string | null>(null);
  const [deletingModel, setDeletingModel] = useState<RackModel | null>(null);
  /** The board whose one-way Make public confirm is open (Phase 21, D-03), and the confirm's failure line. */
  const [makingPublic, setMakingPublic] = useState<RackModel | null>(null);
  const [makePublicError, setMakePublicError] = useState<string | null>(null);
  /** The Shop state just chosen for a board, against the row the rack holds now: the menu's words change at once and the caption
   * follows, until the page redraws with the saved state on a new row (as `chosenLocks` does for the lock). */
  const [chosenShop, setChosenShop] = useState<Record<string, { model: RackModel; shop: RackShopState }>>({});
  const premium = useEntitlements().has("private-boards");
  // Padlocked only once charging has started, for somebody signed in whose plan lacks private boards; never for a shaper
  // whose record could not be read (the lock then answers open, D-16).
  const privateLock = useLock("private-boards");
  // While the plan can't be read, no Shop row is offered (D-24): the one-way box would be untrue for a paying shaper.
  const { signedIn, unreadable: planUnread } = useEntitlements();
  // The plan and its two board counts, for the heading's line: the private count (D-29) and the saved one (Phase 28).
  const { limits, tier } = useEntitlements();
  /** The limits in force, or null: the plans off or at interim, a visitor, or a plan that can't be read. */
  const boardLimits = limitsInForce({ limits, unreadable: planUnread, signedIn });
  /** Whether the plan's new boards, copies included, start private. */
  const startsPrivate = useEntitlements().has("private-by-default");
  const privateLocked = privateLock === "padlock" && signedIn;
  const [privateLockOpen, setPrivateLockOpen] = useState(false);
  // The shaper's plan now has private boards: the window is closed for good, so it can never come back on its own.
  if (privateLockOpen && !privateLocked) setPrivateLockOpen(false);
  // The server refusing a board's way into the Shop for want of a display name opens the Pick a display name box
  // (quick 261215-s5k); the shaper presses Duplicate or Make public again once a name is saved.
  const { askForDisplayName } = useCommunity();
  // The server refusing a copy or a Make Private for the plan's numbers opens the limit window (Phase 28).
  const { showLimit, shown: limitShown } = useBoardLimit();
  /** The board whose Shop row was pressed last. A refusal that comes back about any other board opens no window: by
   * then the shaper has moved on, and a window about a board they are no longer on would only confuse. */
  const lastShopPress = useRef<RackModel | null>(null);
  /** The same for Duplicate: the board it was pressed on last. */
  const lastCopyPress = useRef<RackModel | null>(null);
  /** The box that asks before a copy of a private board, or before a board that couldn't be made private again goes public. */
  const [askFirst, setAskFirst] = useState<AskFirst | null>(null);
  const askFirstOpen = askFirst !== null && askFirst.open;
  const [duplicateErrors, setDuplicateErrors] = useState<Record<string, string>>({});
  /** A board's lock row failed (quick 261008-lsy): the words shown under its Open This Board. */
  const [lockErrors, setLockErrors] = useState<Record<string, string>>({});
  /** The lock just chosen for a board, against the row the rack holds now. A row only learns of a lock
   * once the server has answered and the page has redrawn, so Open This Board pressed in that moment
   * reads this first, and the board opens the way the shaper just left it. The redraw brings a new row
   * with the lock on it, so nothing here outlives that moment. */
  const chosenLocks = useRef(new WeakMap<RackModel, boolean>());
  const [focusRequest, setFocusRequest] = useState<RackFocusRequest | null>(null);
  /** Puts the focus on board `key` — a new request every time, even for the board asked for last. */
  const requestFocus = (key: string) => setFocusRequest((prev) => ({ key, n: (prev?.n ?? 0) + 1 }));
  /** The name of the board a finger is carrying (the swipe caption becomes the carrying line). */
  const [carrying, setCarrying] = useState<string | null>(null);
  /** True while a caption's ⋯ menu is open: the rack holds still underneath (UI-SPEC §6). */
  const [menuOpen, setMenuOpen] = useState(false);
  const headingId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  /** UI E09: the status pill never covers the caption's controls. On the swipe rack the empty band
   * between the floor and the caption's first line is where it goes when its usual place would. */
  const pillAvoid = useCallback((): RackStatusAvoid => {
    const section = sectionRef.current;
    if (!section) return { controls: [], centreY: null };
    const controls = Array.from(section.querySelectorAll("[data-rack-caption] button")).map((control) =>
      control.getBoundingClientRect(),
    );
    const scroller = section.querySelector("[data-rack-scroller]");
    const firstLine = section.querySelector("[data-rack-caption]")?.firstElementChild;
    if (!scroller || !firstLine) return { controls, centreY: null };
    const floor = scroller.getBoundingClientRect().bottom - DROP_STRIP;
    return { controls, centreY: (floor + firstLine.getBoundingClientRect().top) / 2 };
  }, []);
  const status = useRackStatus();
  const { announce } = status;
  // The shaper's order: their newest move at once, saved in the background; a failed save puts the
  // board back (the hook does) and says so here.
  const { order, commit, flushAndSettle } = useRackOrder(rackOrder ?? null, () => announce(RACK_COPY.saveFailed));

  // The server can't know the pointer or the width, and the rack's room is measured in the browser,
  // so the rack itself mounts on the client only (server: false, client: true).
  const mounted = useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );
  // D-04: a mouse hovers, a finger swipes — the pointer decides which rack, never the window's width
  // (CLAUDE.md Layout: the `coarse` pointer switch's new job). A touch screen of any size gets the
  // swipe rack; a mouse at any width, the hover rack. `turnedKey` lives here, so a device that turns
  // from one kind to the other keeps the same board turned.
  const kind: RackKind = useCoarsePointer() ? "swipe" : "hover";

  // The rack's order: the one rule in lib/models/rack-order.ts, never re-derived here.
  const rackEntries: RackBoardEntry[] = useMemo(
    () =>
      applyStoredOrder(
        entries.map((entry) =>
          entry.kind === "in-progress"
            ? { kind: "in-progress" as const }
            : {
                kind: "saved" as const,
                id: entry.model.id,
                name: entry.model.name,
                updatedAt: entry.model.updatedAt,
                model: entry.model,
              },
        ),
        order,
      ),
    [entries, order],
  );
  const boards = useRackBoards(rackEntries);
  // Whether a board on the rack is a copy from the Shop: a phone's rack then keeps 21 dots for its Started from line,
  // from the first paint (quick 261214-kh4).
  const showsStartedFrom = rackShowsStartedFrom(boards);

  const keys = boards.map((board) => board.key);
  const joined = keys.join("\n");
  const hasInProgress = keys.includes(IN_PROGRESS_KEY);
  const [turnState, setTurnState] = useState<TurnState>(() => ({
    joined,
    keys,
    turned: turnedKeyOnArrival(keys, modelId, hasInProgress),
  }));
  let turnedKey = turnState.turned;
  if (turnState.joined !== joined) {
    turnedKey = turnedKeyAfterRemoval(turnState.keys, keys, turnState.turned);
    // A turned board that left the rack (a delete) hands the turn — and the focus — to the next one.
    if (turnState.turned !== null && !keys.includes(turnState.turned) && turnedKey !== null) requestFocus(turnedKey);
    setTurnState({ joined, keys, turned: turnedKey });
  }

  // Quick 261208-ktp (the founder, 2026-12-08): "Can we center the rack on the screen and just grow
  // it until it overflows to the next row"; "Fully fill top row before adding a single then second
  // board in second row"; "screen sizes dictate how many fit on a row. Phones may act differently, a
  // single row that scrolls thru the available screen space." On a computer the rack is one centred
  // block as wide as its top row needs, between the cards' column and the room the page gives it.
  // The room and that floor are read here, from two zero-height sizers that span the section, and
  // never from the block itself: a block sized from a measure of its own box would keep resizing the
  // box it measures. The hover rack lays out in the room and reports the width it draws at.
  const roomRef = useRef<HTMLDivElement>(null);
  const floorRef = useRef<HTMLDivElement>(null);
  const [rackRoom, setRackRoom] = useState({ roomWidth: 0, floorWidth: 0 });
  const [blockWidth, setBlockWidth] = useState<number | null>(null);
  const hasBoards = boards.length > 0;
  useLayoutEffect(() => {
    const roomSizer = roomRef.current;
    const floorSizer = floorRef.current;
    if (!roomSizer || !floorSizer) return;
    const read = () => {
      const roomWidth = Math.round(roomSizer.getBoundingClientRect().width * 100) / 100;
      const floorWidth = Math.round(floorSizer.getBoundingClientRect().width * 100) / 100;
      setRackRoom((prev) =>
        prev.roomWidth === roomWidth && prev.floorWidth === floorWidth ? prev : { roomWidth, floorWidth },
      );
    };
    const observer = new ResizeObserver(read);
    observer.observe(roomSizer);
    observer.observe(floorSizer);
    return () => observer.disconnect();
  }, [hasBoards]);

  if (boards.length === 0) return null;

  const openKey = hasInProgress ? IN_PROGRESS_KEY : modelId;
  const frozen =
    renamingModel !== null || deletingModel !== null || makingPublic !== null || privateLockOpen || askFirstOpen || limitShown !== null || menuOpen;
  // The saved boards in the order they stand, from the boards the rack DRAWS: drop places and the
  // Move rows are worked out against those, so a board the browser couldn't draw (left out by
  // useRackBoards) never shifts a move by one place (code review IN-01).
  const savedIds = boards.flatMap((board) => (board.model ? [board.model.id] : []));

  const setTurned = (key: string) => {
    setTurnState((prev) => (prev.turned === key ? prev : { ...prev, turned: key }));
  };

  const clearDuplicateError = (id: string) => {
    setDuplicateErrors((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  // Before Rename, Duplicate or Delete runs, every order save — one already on its way and a move
  // still waiting behind it — has landed (or failed) first, so the action re-reads the order the rack
  // shows and nothing saves over it afterwards (T-15-27, code review WR-01).
  const handleRenameConfirm = async (name: string) => {
    await flushAndSettle();
    if (!renamingModel) return;
    const result = await renameModel(renamingModel.id, name);
    // A public board's new name the Shop can't show (Phase 21, D-17): the dialog shows the refusal and nothing changed.
    if (!result.ok) return result;
    // The board being renamed may be the one open in the editor right now — the shared store
    // still holds its old name, and the next autosave would write that stale name straight back
    // over the rename we just confirmed. Keeping the store in sync is what stops that.
    // A locked board refuses design changes in the store, so its name is kept in step without one.
    if (renamingModel.id === modelId) {
      if (openBoardLocked) noteRenamed(name);
      else setBoardName(name);
    }
  };

  const handleDeleteConfirm = async () => {
    await flushAndSettle();
    if (!deletingModel) return;
    const deleted = deletingModel;
    await deleteModel(deleted.id);
    // The deleted board may be the one open in the editor right now — the design stays on
    // screen exactly as it was (D-13 doesn't touch it), but modelId is cleared so the next Save
    // creates a fresh row instead of trying to write over one that no longer exists.
    if (modelId === deleted.id) setModelId(null);
    // Spoken, not shown; the turn — and the focus — go to the next board in order (the previous
    // when it was last), UI E10.
    announce(RACK_COPY.deleted(deleted.name), { visible: false });
    const next = turnedKeyAfterRemoval(keys, keys.filter((key) => key !== deleted.id), turnedKey);
    if (next !== null) requestFocus(next);
  };

  const askBefore = (kind: AskFirst["kind"], model: RackModel, words: AskWords) =>
    setAskFirst({ kind, model, words, error: null, open: true });
  /** Closes the ask-first box if it is about `model` (any board when left out). Its words stay drawn as it fades. */
  const closeAskFirst = (model?: RackModel) =>
    setAskFirst((prev) => (prev === null || (model !== undefined && prev.model !== model) ? prev : { ...prev, open: false }));

  /** The box's confirm: runs the press the box stood in front of. The box closes once it has landed, or once the refusal has
   * a window of its own; a press that failed keeps it open with the reason. An answer about a box since cancelled, or about
   * another board, changes nothing here. */
  const handleAskFirstConfirm = async () => {
    const asked = askFirst;
    if (!asked) return;
    const settle = (next: Partial<AskFirst>) =>
      setAskFirst((prev) => (prev !== null && prev.open && prev.model === asked.model && prev.kind === asked.kind ? { ...prev, ...next } : prev));
    settle({ error: null });
    if (asked.kind === "copy") {
      settle((await handleDuplicate(asked.model)) ? { open: false } : { error: RACK_COPY.duplicateFailed });
    } else {
      settle((await handleTogglePublic(asked.model)) ? { open: false } : { error: SHOP_COPY.rack.publicFailed });
    }
  };

  /** Duplicate was pressed (Phase 28, D-13). A copy of a private board asks first where the copy would be public: a plan with
   * a limit in force whose new boards don't start private. Any other copy is made at once. */
  const handleDuplicatePress = (model: RackModel) => {
    lastCopyPress.current = model;
    if (boardLimits !== null && !startsPrivate && rackCountsPrivate(model, shopOf)) askBefore("copy", model, copyAskWords());
    else void handleDuplicate(model);
  };

  /** Answers false only when the copy failed for no reason of its own, so the ask-first box can stay open and say so. */
  const handleDuplicate = async (model: RackModel): Promise<boolean> => {
    clearDuplicateError(model.id);
    await flushAndSettle();
    try {
      const result = await duplicateModel(model.id);
      if (!result.saved) {
        // Every refusal below is said somewhere else, so the ask-first box goes first: only one box is ever open.
        closeAskFirst(model);
        switch (result.reason) {
          case "no-display-name":
            // No display name on the account (quick 261215-s5k): nothing was written; the name box opens.
            askForDisplayName();
            return true;
          case "blocked-name":
            // A would-be-public copy whose name the Shop can't show (Phase 21, D-17): nothing was written.
            setDuplicateErrors((prev) => ({ ...prev, [model.id]: SHOP_COPY.blockedName }));
            announce(SHOP_COPY.blockedName, { visible: false });
            return true;
          case "board-limit":
          case "private-limit":
            // The plan has no room for another board (Phase 28, D-17): nothing was written. The limit window says so
            // with the server's own numbers; no error line is shown and the rack is as it was. Dropped when Duplicate has
            // been pressed on another board since, whose own answer is on its way.
            if (lastCopyPress.current === model) {
              showLimit({ kind: "copy", reason: result.reason, room: result.room, name: model.name });
            }
            return true;
          default: {
            // Every reason the server can answer is handled above: a new one stops the build here.
            const unhandled: never = result;
            return unhandled;
          }
        }
      }
      // The copy stands beside its original (D-02, D-16) — said to a screen reader, no pill.
      announce(RACK_COPY.duplicated(model.name), { visible: false });
      return true;
    } catch {
      setDuplicateErrors((prev) => ({ ...prev, [model.id]: RACK_COPY.duplicateFailed }));
      announce(RACK_COPY.duplicateFailed, { visible: false });
      return false;
    }
  };

  /**
   * Save board as file… (quick 261103-k8o, 2026-11-03, PC5): the board exactly as its card shows it —
   * the saved board — downloaded as one small file, to keep or to send to a friend. The download starts
   * at once, inside the tap, with nothing awaited before it (unlike Duplicate, which waits for order
   * saves): Safari, an iPhone's above all, refuses a download that starts after the tap has gone stale.
   * A locked board saves too, since saving a copy changes nothing. Spoken when it works; a refusal from
   * the browser is shown in the status pill.
   */
  const handleSaveAsFile = (model: RackModel) => {
    try {
      const fileName = downloadBoardFile(model.name, model.snapshot);
      announce(RACK_COPY.savedAsFile(fileName), { visible: false });
    } catch {
      announce(RACK_COPY.saveAsFileFailed);
    }
  };

  /**
   * The lock row of a board's ⋯ menu (quick 261008-lsy): locks the board if it is open to change,
   * unlocks it if it is locked. Any order save still on its way lands first, like Rename and
   * Duplicate. When the board is the one open in the editor, the editor learns of the new lock at
   * once. Spoken, not shown.
   */
  const handleToggleLock = async (model: RackModel) => {
    const next = !model.locked;
    chosenLocks.current.set(model, next);
    setLockErrors((prev) => {
      if (!(model.id in prev)) return prev;
      const rest = { ...prev };
      delete rest[model.id];
      return rest;
    });
    await flushAndSettle();
    // Locking the board that is open: an edit still waiting for its autosave is sent first. The
    // server takes actions one at a time per browser, so that save reaches it ahead of the lock.
    if (next && model.id === modelId) flushAutosave();
    const failure = next ? BOARD_LOCK_COPY.lockFailed : BOARD_LOCK_COPY.unlockFailed;
    try {
      const result = await setModelLocked(model.id, next);
      if (!result.saved) throw new Error("The lock was not stored.");
    } catch {
      chosenLocks.current.delete(model);
      // Opened with the choice in that moment, the board goes back to what the server still holds.
      setOpenBoardLocked(model.id, !next);
      setLockErrors((prev) => ({ ...prev, [model.id]: failure }));
      announce(failure, { visible: false });
      return;
    }
    setOpenBoardLocked(model.id, next);
    announce(next ? BOARD_LOCK_COPY.locked(model.name) : BOARD_LOCK_COPY.unlocked(model.name), { visible: false });
  };

  /** Where a board stands with the Shop as the rack shows it: the choice just made for it, else its own row's state. */
  const shopOf = (model: RackModel): RackShopState => {
    const chosen = chosenShop[model.id];
    return chosen && chosen.model === model ? chosen.shop : model.shop;
  };
  const chooseShop = (model: RackModel, shop: RackShopState | null) =>
    setChosenShop((prev) => {
      const next = { ...prev };
      if (shop === null) delete next[model.id];
      else next[model.id] = { model, shop };
      return next;
    });

  /** The shaper's private boards, counted from the shaper's boards as the server counts
   * them (`rackPrivateFigure`, Phase 28), every one that is not public, with a press made here already applied. */
  const privateFigure = rackPrivateFigure(boards, shopOf);
  /** How much of the private allowance is used, or null (D-29). The heading's line and the ⋯ menu's row both draw this one
   * value. */
  const privateCount = rackPrivateCountText({
    used: privateFigure,
    limits,
    signedIn,
    planUnread,
  });

  /** The heading's words for each rack. The saved boards are counted from the entries, so one this browser could not draw
   * still counts; the unsaved board is never in the number (D-16). */
  const headingFor = (rack: RackKind) =>
    rackHeadingFor({
      limits: boardLimits,
      tier,
      savedOnRack: entries.filter((entry) => entry.kind === "saved").length,
      savedElsewhere,
      boardsOnRack: boards.length,
      kind: rack,
    });
  /** The line for a shaper over the plan's number: the same for either rack. */
  const overLine = headingFor(kind).over;

  /** Rename, opened on a board whose name the Shop refused, with the refusal already in its slot (D-17). */
  const renameAfterRefusal = (model: RackModel) => {
    setRenameError(SHOP_COPY.blockedName);
    setRenamingModel(model);
  };

  /**
   * A premium shaper's Shop row (Phase 21, D-03; UI E12): public if private, private again if public. The row's words
   * change at once and the caption follows; any order save still on its way lands first, like Lock. A refusal for the
   * board's name opens Rename with the refusal line; any other failure puts the row back as it was and says so in the
   * rack's status pill. Once the server says yes, the board open in the editor, if it is this one, takes the new state
   * too, so its Shop's mark on the design pages follows (quick 261213-fah). On any failure it goes back with the row: it
   * may have been opened with the choice while the save was on its way.
   *
   * Make Private refused because every private board the plan keeps is used (Phase 28, D-07) is one of those
   * failures: the row and the board's mark go back to what they were, and the limit window opens with the server's
   * numbers in place of the status pill. The row itself is never padlocked or reworded for it.
   *
   * Answers false only when the save failed for no reason of its own, so the ask-first box can stay open and say so.
   */
  const handleTogglePublic = async (model: RackModel): Promise<boolean> => {
    const next = shopOf(model) !== "public";
    lastShopPress.current = model;
    chooseShop(model, next ? "public" : "private");
    await flushAndSettle();
    try {
      const result = await setModelPublic(model.id, next);
      if (result.ok) {
        setOpenBoardShop(model.id, next ? "public" : "private");
        return true;
      }
      chooseShop(model, null);
      // Opened with the choice in that moment, the board goes back to what the server still holds (Phase 27, D-28).
      setOpenBoardShop(model.id, model.shop);
      if (result.reason === "blocked-name") {
        closeAskFirst(model);
        renameAfterRefusal(model);
        return true;
      }
      if (result.reason === "no-display-name") {
        closeAskFirst(model);
        askForDisplayName();
        return true;
      }
      if (result.reason === "private-limit") {
        // Dropped when the shaper has pressed another board's Shop row since: the row above already went back.
        if (lastShopPress.current === model) showLimit({ kind: "private", reason: result.reason, room: result.room, name: model.name });
        return true;
      }
      announce(SHOP_COPY.rack.toggleFailed);
    } catch {
      chooseShop(model, null);
      setOpenBoardShop(model.id, model.shop);
      announce(SHOP_COPY.rack.toggleFailed);
    }
    return false;
  };

  /** The row that goes both ways was pressed. Making a board public asks first only when it couldn't be made private again:
   * the shaper has more private boards than the plan keeps (Phase 28, D-08). Otherwise it switches at once. */
  const handleTogglePublicPress = (model: RackModel) => {
    if (boardLimits !== null && shopOf(model) === "private" && asksBeforePublic(boardLimits, privateFigure)) {
      askBefore("public", model, publicAskWords(privateFigure, boardLimits.privateBoards, tier, model.name));
    } else void handleTogglePublic(model);
  };

  /**
   * The founder's Unhide (quick 261213-363, the founder's ruling of 2026-12-13): the caption shows the globe at once and
   * the Shop row comes back; any order save still on its way lands first, like Lock. On success nothing more — the
   * action's answer draws the page again with the real row. Any failure puts the caption back to Hidden from the Shop and
   * says so in the rack's status pill. On success the board open in the editor, if it is this one, shows the globe in
   * place of the crossed eye on the design pages (quick 261213-fah).
   */
  const handleUnhide = async (model: RackModel) => {
    chooseShop(model, "public");
    await flushAndSettle();
    try {
      const result = await unhideModel(model.id);
      if (result.ok) {
        setOpenBoardShop(model.id, "public");
        return;
      }
    } catch {
      // Put back below, like a refusal.
    }
    chooseShop(model, null);
    setOpenBoardShop(model.id, model.shop);
    announce(SHOP_COPY.hidden.unhideFailed);
  };

  /** `Make public…` (Phase 21, D-01; UI E11): the one-way confirm opens for this board. */
  const handleMakePublic = (model: RackModel) => {
    setMakePublicError(null);
    setMakingPublic(model);
  };

  /** The confirm's Make Public: closes on success (the caption gains the globe and the row goes), sends a name the
   * Shop can't show to Rename, and otherwise keeps the confirm open with its failure line. On success the board open in
   * the editor, if it is this one, shows the globe on the design pages too (quick 261213-fah). */
  const handleMakePublicConfirm = async () => {
    const model = makingPublic;
    if (!model) return;
    setMakePublicError(null);
    await flushAndSettle();
    try {
      const result = await setModelPublic(model.id, true);
      if (result.ok) {
        chooseShop(model, "public");
        setOpenBoardShop(model.id, "public");
        setMakingPublic(null);
        return;
      }
      if (result.reason === "blocked-name") {
        setMakingPublic(null);
        renameAfterRefusal(model);
        return;
      }
      if (result.reason === "no-display-name") {
        // Close the confirm first so only one modal dialog is open, then ask for the name (quick 261215-s5k).
        setMakingPublic(null);
        askForDisplayName();
        return;
      }
    } catch {
      // Shown below, like any other failure.
    }
    setMakePublicError(SHOP_COPY.rack.publicFailed);
  };

  /** Opens a board exactly as the old cards did: the saved board through the setup screen's
   * `handleSelectModel` (with its replace-board check), the unsaved one straight to the editor. The board goes with its
   * Shop state as the rack shows it (quick 261213-fah), so a Make public made a moment ago — before the server's redraw
   * of the rack has landed — already shows its mark on the design pages. */
  const openBoard = (board: RackBoard) => {
    if (board.model) {
      onSelectModel({
        ...board.model,
        locked: chosenLocks.current.get(board.model) ?? board.model.locked,
        shop: shopOf(board.model),
      });
    } else {
      onContinue();
    }
  };

  /**
   * A board let go at rack place `toRackIndex` (R8, R9): the one pure rule moves it among the saved
   * boards — a place in front of the unsaved board becomes the first place behind it — the rack shows
   * the new order at once, saves it in the background and says so. The unsaved board itself is
   * refused, with the words saying why. Dropping a board where it already stands says nothing.
   */
  const handleMove = (key: string, toRackIndex: number): "moved" | "same" | "refused" => {
    if (key === IN_PROGRESS_KEY) {
      announce(RACK_COPY.unsavedStaysFirst);
      return "refused";
    }
    const board = boards.find((candidate) => candidate.key === key);
    if (!board) return "same";
    const next = moveInOrder(savedIds, key, rackIndexToSavedIndex(toRackIndex, hasInProgress));
    if (next.every((id, i) => id === savedIds[i])) return "same";
    commit(next);
    announce(RACK_COPY.moved(board.name));
    return "moved";
  };

  /**
   * One place left (`-1`) or right (`1`) — ⋯ → Move left / Move right and Alt + arrow (R8): the one
   * pure rule (`moveOneStep` on the saved boards), shown at once, saved in the background and said.
   * The unsaved board never moves, and nothing passes in front of it (R9): Alt + ← on the first
   * saved board behind it says so, as the unsaved board itself does. At an end of the rack it says
   * the board is already first or last.
   */
  const handleMoveOneStep = (key: string, direction: -1 | 1) => {
    if (key === IN_PROGRESS_KEY) {
      announce(RACK_COPY.unsavedStaysFirst);
      return;
    }
    const board = boards.find((candidate) => candidate.key === key);
    if (!board) return;
    const step = moveOneStep(savedIds, key, direction);
    if (step.outcome === "moved") {
      commit(step.ids);
      announce(RACK_COPY.moved(board.name));
    } else if (step.outcome === "first") {
      announce(hasInProgress ? RACK_COPY.unsavedStaysFirst : RACK_COPY.alreadyFirst(board.name));
    } else if (step.outcome === "last") {
      announce(RACK_COPY.alreadyLast(board.name));
    }
  };

  const handleOpenKey = (key: string) => {
    const board = boards.find((candidate) => candidate.key === key);
    if (board) openBoard(board);
  };

  const renderCaption = (board: RackBoard) => {
    const model = board.model;
    const savedIndex = model ? savedIds.indexOf(model.id) : -1;
    return (
      <RackCaption
        board={board}
        variant={kind}
        onOpen={() => openBoard(board)}
        onRename={model ? () => setRenamingModel(model) : undefined}
        onDuplicate={model ? () => handleDuplicatePress(model) : undefined}
        onSaveAsFile={model ? () => handleSaveAsFile(model) : undefined}
        onDelete={model ? () => setDeletingModel(model) : undefined}
        onToggleLock={model ? () => void handleToggleLock(model) : undefined}
        shop={model ? shopOf(model) : "private"}
        premium={premium}
        onTogglePublic={model ? () => handleTogglePublicPress(model) : undefined}
        onMakePublic={model ? () => handleMakePublic(model) : undefined}
        canUnhide={canUnhide}
        onUnhide={model ? () => void handleUnhide(model) : undefined}
        privateLocked={privateLocked}
        onLockedPrivate={() => setPrivateLockOpen(true)}
        planUnread={planUnread}
        privateCount={privateCount}
        duplicateError={model ? (duplicateErrors[model.id] ?? null) : null}
        lockError={model ? (lockErrors[model.id] ?? null) : null}
        carrying={kind === "swipe" ? carrying : null}
        moves={
          savedIndex >= 0
            ? {
                canMoveLeft: savedIndex > 0,
                canMoveRight: savedIndex < savedIds.length - 1,
                onMoveLeft: () => handleMoveOneStep(board.key, -1),
                onMoveRight: () => handleMoveOneStep(board.key, 1),
              }
            : undefined
        }
        onMenuOpenChange={setMenuOpen}
      />
    );
  };

  return (
    // A phone-width override brings this section's bottom gap down to 32px (the scale's step
    // for a gap between major stacked blocks), replacing the desktop's 48px.
    <section ref={sectionRef} aria-labelledby={headingId} className="mb-12 max-shell:mb-8">
      {/* The two sizers (quick 261208-ktp), zero height and no margins so nothing below moves: the
          room is the section's whole width; the floor carries the same three caps as the cards'
          column, `data-setup-column` in setup-screen.tsx (64rem less its gutters, under every gutter
          rule), so a short rack lines up with the cards. Tests w4, w5 and w7 in
          e2e/board-rack.spec.ts pin the two in step. */}
      <div ref={roomRef} aria-hidden="true" data-rack-room className="h-0" />
      <div
        ref={floorRef}
        aria-hidden="true"
        data-rack-floor
        className="mx-auto h-0 max-w-[60rem] max-shell:max-w-[62rem] [@media(max-height:500px)]:max-w-[62rem]"
      />
      {/* The rack's block: centred, as wide as the hover rack draws. Before the rack has drawn (the
          server and the first pass) and for the swipe rack, the cards' column — the room the rack
          had before the page widened. */}
      <div
        data-rack-block
        className={
          mounted && kind === "hover" && blockWidth !== null
            ? "mx-auto"
            : "mx-auto max-w-[60rem] max-shell:max-w-[62rem] [@media(max-height:500px)]:max-w-[62rem]"
        }
        style={mounted && kind === "hover" && blockWidth !== null ? { width: blockWidth } : undefined}
      >
        {/* The count and hint sit to the right of the heading on one muted line, and wrap under it on
            a very narrow screen rather than squeezing it. */}
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
          {/* The phone-width heading size below is one step smaller than the headline's own
              phone-width size in setup-screen.tsx, keeping the two sizes' order — both already
              exist in the app. */}
          <h2
            id={headingId}
            className="text-xl max-shell:text-base leading-[1.2] font-display text-surf-ink uppercase tracking-architectural font-bold"
          >
            {RACK_COPY.heading}
          </h2>
          {/* The private count (D-29) is its own piece in the main ink, never split from its number: on a computer it
              stands at the end of the line, and on a phone the two go under the heading together. */}
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-xs leading-[1.4] font-semibold text-surf-ink-muted">
            <p>
              <span className="coarse:hidden">{headingFor("hover").line}</span>
              <span className="hidden coarse:inline">{headingFor("swipe").line}</span>
            </p>
            {privateCount !== null && (
              <p data-rack-private-count className="whitespace-nowrap text-surf-ink">
                {privateCount}
              </p>
            )}
          </div>
        </div>
        {overLine !== null && <OverLine words={overLine} />}
        {/* On a short screen (D-06, height alone) the gap under the heading is 8, so the rack takes the
            screen; the swipe rack's own 16-dot top room tucks up into whichever gap applies. */}
        <div className="mt-6 max-shell:mt-4 [@media(max-height:500px)]:mt-2">
          {mounted ? (
            kind === "swipe" ? (
              <SwipeRack
                boards={boards}
                turnedKey={turnedKey}
                openKey={openKey}
                frozen={frozen}
                onTurn={setTurned}
                onOpen={handleOpenKey}
                caption={renderCaption}
                focusRequest={focusRequest}
                onMove={handleMove}
                onMoveOneStep={handleMoveOneStep}
                holdEnabled={holdToMoveEnabled(kind)}
                onCarry={setCarrying}
              />
            ) : (
              <HoverRack
                boards={boards}
                turnedKey={turnedKey}
                openKey={openKey}
                frozen={frozen}
                onTurn={setTurned}
                onOpen={handleOpenKey}
                caption={renderCaption}
                focusRequest={focusRequest}
                onMove={handleMove}
                onMoveOneStep={handleMoveOneStep}
                roomWidth={rackRoom.roomWidth}
                floorWidth={rackRoom.floorWidth}
                onBlockWidth={setBlockWidth}
              />
            )
          ) : (
            // The first-paint box, the rack's own height for each pointer, chosen in CSS because the
            // server can't know the pointer (UI-SPEC E11): one hover row on a computer, the swipe rack's
            // whole box on a touch screen — its 16-dot top room tucked into the gap, as the rack does —
            // so a phone's "Shape a New Board" never jumps when the rack draws in. A rack holding a copy from the Shop
            // takes the box 21 dots taller, the room its swipe rack keeps for the copy's Started from line (quick
            // 261214-kh4); each class is written whole so Tailwind sees it.
            <div
              aria-hidden="true"
              className={
                showsStartedFrom
                  ? "h-[520px] coarse:-mt-4 coarse:h-(--rack-swipe-h-started-from)"
                  : "h-[520px] coarse:-mt-4 coarse:h-(--rack-swipe-h)"
              }
            />
          )}
        </div>
      </div>
      <RenameDialog
        open={renamingModel !== null}
        onOpenChange={(next) => {
          if (!next) {
            setRenamingModel(null);
            setRenameError(null);
          }
        }}
        currentName={renamingModel?.name ?? ""}
        onRename={handleRenameConfirm}
        initialError={renameError}
      />
      <MakePublicDialog
        open={makingPublic !== null}
        onOpenChange={(next) => {
          if (!next) setMakingPublic(null);
        }}
        boardName={makingPublic?.name ?? ""}
        onConfirm={handleMakePublicConfirm}
        error={makePublicError}
      />
      <AskFirstDialog
        open={askFirstOpen}
        onOpenChange={(next) => {
          if (!next) closeAskFirst();
        }}
        kind={askFirst?.kind ?? "copy"}
        title={askFirst?.words.title ?? ""}
        body={askFirst?.words.body ?? ""}
        confirm={askFirst?.words.confirm ?? ""}
        cancel={askFirst?.words.cancel ?? ""}
        onConfirm={handleAskFirstConfirm}
        error={askFirst?.error ?? null}
      />
      {/* The padlocked Make private's window: beside the rack, outside every menu, where it keeps its focus and keys. */}
      {privateLocked && <PlanLockDialog subject="private-boards" open={privateLockOpen} onOpenChange={setPrivateLockOpen} />}
      <DeleteConfirmDialog
        open={deletingModel !== null}
        onOpenChange={(next) => {
          if (!next) setDeletingModel(null);
        }}
        boardName={deletingModel?.name ?? ""}
        onConfirm={handleDeleteConfirm}
      />
      <RackStatus message={status.message} visible={status.visible} fading={status.fading} serial={status.serial}
        avoid={pillAvoid}
      />
    </section>
  );
}

/**
 * The one line under the heading for a shaper with more boards than the plan saves (Phase 28, D-11, D-15), in the muted ink
 * the heading's own line uses. Its last words are the link to the plans page; the rest is plain text. On a touch screen the
 * link is a thumb tall without the line growing: its box overflows the line above and below, and stands over the rack's
 * empty top room rather than under it.
 */
function OverLine({ words }: { words: OverLineWords }) {
  const { text, linkWords } = words;
  const at = linkWords === null ? -1 : text.lastIndexOf(linkWords);
  return (
    <p data-rack-over-line className="mt-2 text-xs leading-[1.4] text-surf-ink-muted">
      {linkWords === null || at < 0 ? (
        text
      ) : (
        <>
          {text.slice(0, at)}
          <Link
            href={PRICING_ROUTE}
            data-rack-over-see-plans
            className="font-bold whitespace-nowrap text-surf-accent-ink underline-offset-4 outline-none hover:underline focus-visible:underline coarse:relative coarse:z-10 coarse:-my-3.5 coarse:inline-flex coarse:h-11 coarse:items-center"
          >
            {linkWords}
          </Link>
          {text.slice(at + linkWords.length)}
        </>
      )}
    </p>
  );
}
