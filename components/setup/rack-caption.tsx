"use client";

/**
 * The caption under the Board Rack's turned board (Phase 15, UI-SPEC §4): the board's name, its
 * card line, when it was last touched, Open This Board and the ⋯ menu (Rename, Duplicate, Save board as file…
 * — quick 261103-k8o — Lock board, Delete —
 * and, on the computer's rack, Move left / Move right above them, 15-11).
 * The unsaved board's caption is the tag `In progress — not saved`, its name, its card line and
 * Continue This Board, with no date and no ⋯ — as today's in-progress card. That tag is information,
 * never the warning colour: it tells a shaper where their board is, not that something is wrong.
 *
 * The caption reuses the old card's text styles exactly, and its Open This Board is a real button,
 * a sibling of the rack's board buttons and of the ⋯ trigger — never nested in another control, so
 * a click on one can never fire another. The name truncates in CSS, never by a code-level slice, so
 * a long or emoji name is never split mid-letter; screen readers get the whole name from the
 * caption's group name and the ⋯ trigger's own name.
 *
 * Two shapes: `hover` (a computer, 272 wide under the turned board) and `swipe` (a phone, the full
 * width under the floor, used from 15-07).
 *
 * Phase 21 (the Community Board Shop, D-24; UI E16), as the founder chose in sketch 025 on 2026-12-13: where the board
 * stands with the Shop is the Shop's mark right after the name — after the padlock when the board is locked too — a
 * small muted globe for a board in the Shop and a crossed-out eye for one the founder hid, with its note on hover and
 * for a screen reader (`rackShopMark`). The padlock keeps the place a shaper already finds it; the Shop's mark sits next
 * to the ⋯ menu where it is switched on and off, whose row says the same in words (quick 261226-svh).
 *
 * A private board shows a small outlined tag in that place, a crossed-out globe and the word PRIVATE in the main ink
 * (Phase 27, D-28, the founder 2026-12-26). The tag never shrinks: a long name is cut short first, and the caption is
 * exactly as tall as before, since the tag stands lower than the name's own line.
 *
 * The Last touched line says the date alone. A copy opened from the Shop shows `Started from {name}` on a line of its own
 * beneath it, in the same small muted type, cut with an ellipsis only when the name alone is too long, its title holding
 * the whole words (quick 261214-kh4, the founder 2026-12-14, reversing D-24's one line, which cut the original's name off
 * after a few letters). Where its room comes from: on a computer the line hangs into room already free under the row's
 * band and the rack holds still while the pointer is on the caption; on a phone a rack that holds a copy reserves 21 dots
 * for it, for the whole rack (`swipeCaptionHeight`).
 *
 * On a computer the padlock's note and the Shop mark's are drawn by the app the moment the pointer rests on them, centred
 * under the mark as sketch 025 drew them (quick 261213-nt3, `NotedMark`); the Last touched and Started from lines keep
 * their own titles.
 */

import { LockIcon } from "lucide-react";
import { BOARD_LOCK_COPY } from "@/components/design/board-lock-copy";
import { NotedMark } from "@/components/noted-mark";
import { CardMetadataLine } from "@/components/setup/card-metadata-line";
import { RackCardMenu, type RackCardMoves } from "@/components/setup/rack-card-menu";
import { ShopMark } from "@/components/shop/shop-mark";
import { RACK_COPY, movesOffered, rackCaptionLines } from "@/components/setup/rack-config";
import type { RackBoard } from "@/components/setup/use-rack-boards";
import type { RackShopState } from "@/lib/models/rack-models";
import { rackShopMark } from "@/lib/shop/shop-mark";
import { cn } from "@/lib/utils";

interface RackCaptionProps {
  board: RackBoard;
  variant: "hover" | "swipe";
  /** Opens the board: `SetupScreen.handleSelectModel` for a saved board, `goToEditor` for the
   * unsaved one — exactly as the old cards did. */
  onOpen: () => void;
  onRename?: () => void;
  onDuplicate?: () => void;
  /** Save board as file… was chosen from the ⋯ menu (quick 261103-k8o). */
  onSaveAsFile?: () => void;
  onDelete?: () => void;
  /** The lock row of the ⋯ menu was chosen (quick 261008-lsy). */
  onToggleLock?: () => void;
  /** Where the board stands with the Community Board Shop as the rack shows it (Phase 21): the row's own state, or the
   * choice just made for it. */
  shop?: RackShopState;
  /** The tier's answer for private boards (`useEntitlements().has("private-boards")`): which Shop row the ⋯ menu shows. */
  premium?: boolean;
  /** The Shop row that goes both ways was chosen. */
  onTogglePublic?: () => void;
  /** `Make public…` was chosen: the rack opens its one-way confirm. */
  onMakePublic?: () => void;
  /** Whether this is the founder's rack, decided on the server (quick 261213-363): a board he hid offers Unhide. */
  canUnhide?: boolean;
  /** The founder's Unhide was chosen. */
  onUnhide?: () => void;
  /** Whether private boards are padlocked for this shaper (Phase 27, D-13): a public board's ⋯ menu then offers the
   * padlocked Make private. */
  privateLocked?: boolean;
  /** The padlocked Make private was chosen: the rack opens the lock window. */
  onLockedPrivate?: () => void;
  /** Whether the shaper's plan could not be read just now (D-24): the ⋯ menu then says where the board stands and
   * offers nothing to press. */
  planUnread?: boolean;
  /** How much of the private allowance is used, in the heading's own words, or null where nothing is counted (quick
   * 261226-svh, D-02): the second line of the ⋯ menu's Shop row. */
  privateCount?: string | null;
  /** Set after a Duplicate fails: shown under Open This Board until it is tried again (choosing
   * Duplicate again is the retry) or the page reloads. */
  duplicateError?: string | null;
  /** Set after locking or unlocking fails: shown under Open This Board, like `duplicateError`, until
   * the lock row is chosen again. */
  lockError?: string | null;
  /** While a finger carries a board on the swipe rack (15-09): that board's name. The caption block,
   * at its same height, then reads `Moving {name}. Let go where you want it.` and returns to the
   * caption on the drop. */
  carrying?: string | null;
  /** Move left / Move right for the ⋯ menu (15-11) — shown only where `movesOffered` says so: always
   * on the computer's rack, on a phone's only with D-11's switch on (D-12). */
  moves?: RackCardMoves;
  /** The ⋯ menu opened or closed (the rack holds still while it is open). */
  onMenuOpenChange?: (open: boolean) => void;
}

export function RackCaption({
  board,
  variant,
  onOpen,
  onRename = () => {},
  onDuplicate = () => {},
  onSaveAsFile = () => {},
  onDelete = () => {},
  onToggleLock = () => {},
  shop = "private",
  premium = false,
  onTogglePublic = () => {},
  onMakePublic = () => {},
  canUnhide = false,
  onUnhide = () => {},
  privateLocked = false,
  onLockedPrivate = () => {},
  planUnread = false,
  privateCount = null,
  duplicateError = null,
  lockError = null,
  carrying = null,
  moves,
  onMenuOpenChange,
}: RackCaptionProps) {
  const saved = board.kind === "saved" && board.model !== null;
  const menuMoves = movesOffered(variant === "hover" ? "hover" : "swipe") ? moves : undefined;

  if (variant === "swipe" && carrying !== null) {
    return (
      <p data-rack-carrying className="w-full px-4 pt-2 text-xs leading-[1.4] font-normal text-surf-ink-muted">
        {RACK_COPY.carryingPrefix}
        <span className="font-semibold text-surf-ink">{carrying}</span>
        {RACK_COPY.carryingSuffix}
      </p>
    );
  }

  // The date line, and a copy's Started from line beneath it (quick 261214-kh4); both null for the unsaved board. The
  // board's Shop state is the mark after its name, never words here (sketch 025).
  const { lastTouched, startedFrom } =
    saved && board.model
      ? rackCaptionLines(board.model.updatedAt, board.model.startedFromName)
      : { lastTouched: null, startedFrom: null };

  return (
    <div
      role="group"
      aria-label={RACK_COPY.captionGroup(board.name)}
      data-rack-caption={board.key}
      className={cn("flex flex-col text-left", variant === "hover" ? "w-68" : "w-full px-4 pt-2")}
    >
      {!saved && (
        <span className="mb-1 text-xs leading-[1.4] font-bold tracking-architectural text-surf-ink-muted uppercase">
          {RACK_COPY.unsavedTag}
        </span>
      )}
      <div className="flex min-w-0 items-center gap-2">
        <span className="block min-w-0 truncate text-[20px] leading-[1.2] font-semibold text-foreground">
          {board.name}
        </span>
        {/* A locked board's padlock (quick 261008-lsy): small, right after the name, in muted ink —
            a lock is information, never the warning colour. */}
        {board.model?.locked && (
          <NotedMark note={BOARD_LOCK_COPY.padlock} align="center" className="shrink-0 text-surf-ink-muted">
            <LockIcon aria-hidden className="size-4" />
          </NotedMark>
        )}
        {/* The Shop's mark (sketch 025): after the padlock, a globe for a board in the Shop, a crossed eye for one the
            founder hid, both in muted ink like the padlock, and the PRIVATE tag for a private board (D-28). The unsaved
            board has none. */}
        {saved && <ShopMark face={rackShopMark(shop)} iconClassName="size-4" noteAlign="center" tag="always" />}
        {saved && (
          <RackCardMenu
            className="ml-auto"
            boardName={board.name}
            onRename={onRename}
            onDuplicate={onDuplicate}
            onSaveAsFile={onSaveAsFile}
            onDelete={onDelete}
            locked={board.model?.locked ?? false}
            onToggleLock={onToggleLock}
            shop={shop}
            premium={premium}
            onTogglePublic={onTogglePublic}
            onMakePublic={onMakePublic}
            canUnhide={canUnhide}
            onUnhide={onUnhide}
            privateLocked={privateLocked}
            onLockedPrivate={onLockedPrivate}
            planUnread={planUnread}
            privateCount={privateCount}
            moves={menuMoves}
            onOpenChange={onMenuOpenChange}
          />
        )}
      </div>
      <span className="mt-1 block">
        <CardMetadataLine summary={board.summary} />
      </span>
      {lastTouched !== null && (
        <span data-rack-caption-line title={lastTouched} className="mt-1 block truncate text-xs leading-[1.4] text-surf-ink-muted">
          {lastTouched}
        </span>
      )}
      {startedFrom !== null && (
        <span data-rack-started-from title={startedFrom} className="mt-1 block truncate text-xs leading-[1.4] text-surf-ink-muted">
          {startedFrom}
        </span>
      )}
      <button
        type="button"
        onClick={onOpen}
        className="focus-ring-accent mt-2 cursor-pointer self-start rounded-sm text-left text-xs leading-[1.4] font-semibold tracking-architectural text-surf-accent-ink uppercase coarse:min-h-11"
      >
        {saved ? RACK_COPY.open : RACK_COPY.continueBoard}
      </button>
      {duplicateError && <p className="mt-1 text-xs leading-[1.4] text-surf-warning-ink">{duplicateError}</p>}
      {lockError && <p className="mt-1 text-xs leading-[1.4] text-surf-warning-ink">{lockError}</p>}
    </div>
  );
}
