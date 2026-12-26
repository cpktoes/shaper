"use client";

/**
 * A saved rack card's Rename / Duplicate / Delete menu (D-13). Built directly on Base UI's
 * `Menu` primitives, the same way `components/settings-menu.tsx` builds the nav's gear menu —
 * same shell, same positioning, same row-hover treatment — rather than adding a second,
 * shadcn-generated `dropdown-menu` pattern to the app (UI-SPEC).
 *
 * The trigger is icon-only, so it carries an accessible name naming the board it belongs to —
 * a screen-reader user opening a menu on a rack full of boards needs to know which one they just
 * opened. `Menu.Item` (not `Menu.RadioItem`) is used for the rows that are one-shot commands. The one
 * exception is the lock row (quick 261008-lsy): a `Menu.CheckboxItem` between Duplicate and Delete,
 * reading "Lock board" and, ticked, "Board Locked" — a toggle, because a board is either locked or not.
 *
 * Quick 261103-k8o (2026-11-03): Save board as file… sits straight after Duplicate, in plain ink, and
 * works on a locked board too (saving a copy changes nothing). It downloads the one board as a small
 * file, to keep or to send to a friend — `board-rack.tsx`'s `handleSaveAsFile`.
 *
 * Phase 21 (the Community Board Shop, D-01, D-03; UI § I): a Make public row sits between Save board as file… and the
 * lock row. For a premium shaper it is a tick-box row in the lock row's own grammar — `Make public`, and ticked `In the
 * Shop` with a small globe — that goes both ways. For a shaper without the mark, an old private board offers
 * `Make public…`, whose ellipsis says a box follows: the rack's one-way confirm, mounted beside the rack and never inside
 * this popup. A public board without the mark, and any board the founder hid, has no row — its caption says where it
 * stands — except on the founder's own rack, where a board he hid offers `Unhide` in that place, in plain ink (quick
 * 261213-363, the founder's ruling of 2026-12-13). Which row shows is `rackShopRowOf`'s one rule.
 *
 * Phase 27 (D-13): once charging has started, a signed-in shaper whose plan has no private boards finds `Make Private` on
 * a public board, in plain ink with the paid padlock (the accent circle, never the muted padlock of the lock row below).
 * It is not greyed. Choosing it closes the menu and calls `onLockedPrivate`: the rack opens the lock window beside itself,
 * never inside this popup, and nothing about the board changes.
 *
 * Phase 15 (the Move rows, D-12): given `moves`, the menu opens with `Move left` and `Move right`
 * above a divider, then today's three rows exactly as they were. A move that can't happen (the first
 * saved board's Move left, the last board's Move right) is dimmed and inert but keeps its place, so
 * the menu never reshuffles. Which racks pass `moves` is `movesOffered`'s decision, in the caption:
 * the computer's rack always, a phone's only with D-11's switch on. `onOpenChange` tells the rack
 * the menu is open, so it holds still underneath.
 */

import { Menu } from "@base-ui/react/menu";
import { GlobeIcon, LockIcon, MoreVerticalIcon } from "lucide-react";
import { BOARD_LOCK_COPY } from "@/components/design/board-lock-copy";
import { lockedName, lockedNote } from "@/components/locks/lock-copy";
import { LockedNote, PadlockBadge } from "@/components/locks/padlock";
import { RACK_COPY, rackShopRowOf } from "@/components/setup/rack-config";
import type { RackShopState } from "@/lib/models/rack-models";
import { SHOP_COPY } from "@/lib/shop/shop-copy";
import { cn } from "@/lib/utils";

// The minimum-row-height override below is the same idiom volume-controls.tsx, fin-controls.tsx
// and rail-controls.tsx use for a hand-rolled interactive row, so Rename / Duplicate / Delete are
// thumb-sized on a touch pointer without changing their resting appearance to a mouse.
const ROW_CLASS =
  "flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-sm outline-none select-none coarse:min-h-11 data-highlighted:bg-surf-well";

/** A row that can't be chosen — a Move row that can't move, Delete on a locked board: dimmed, no
 * hover wash, the arrow cursor — and inert (Base UI). */
const DISABLED_CLASS = "data-disabled:cursor-default data-disabled:opacity-50";

/** The Move rows (D-12): one place left or right, each disabled when the board is already at that end. */
export interface RackCardMoves {
  canMoveLeft: boolean;
  canMoveRight: boolean;
  onMoveLeft: () => void;
  onMoveRight: () => void;
}

interface RackCardMenuProps {
  /** Named in the trigger's accessible name and used nowhere else — the menu's own callbacks
   * already close over which board they act on. */
  boardName: string;
  onRename: () => void;
  onDuplicate: () => void;
  /** Save board as file… was chosen (quick 261103-k8o). */
  onSaveAsFile: () => void;
  onDelete: () => void;
  /** Whether this board is locked (quick 261008-lsy): the lock row is ticked and Delete is greyed
   * (Rename and Duplicate still work). */
  locked: boolean;
  /** The lock row was chosen: lock the board if it is open to change, unlock it if it is locked. */
  onToggleLock: () => void;
  /** Where the board stands with the Community Board Shop (Phase 21): which Make public row, if any, it offers. */
  shop: RackShopState;
  /** The tier's answer for private boards, as the server handed it down (`useEntitlements().has("private-boards")`). */
  premium: boolean;
  /** The premium tick-box row was chosen: public if private, private if public. */
  onTogglePublic: () => void;
  /** `Make public…` was chosen: the rack opens its one-way confirm. */
  onMakePublic: () => void;
  /** Whether this is the founder's rack, as the server decided it (quick 261213-363): a board he hid offers Unhide. */
  canUnhide?: boolean;
  /** Unhide was chosen: the board goes back in the Shop. */
  onUnhide?: () => void;
  /** Whether private boards are padlocked for this shaper (Phase 27, D-13): a public board then offers Make Private. */
  privateLocked?: boolean;
  /** The padlocked Make Private was chosen: the rack opens the lock window. It never changes the board. */
  onLockedPrivate?: () => void;
  /** Whether the shaper's plan could not be read just now (D-24): the menu then offers no Make public row of any kind. */
  planUnread?: boolean;
  /** Move left / Move right above a divider (the hover rack; the swipe rack only with D-11 on). */
  moves?: RackCardMoves;
  /** The menu opened or closed. */
  onOpenChange?: (open: boolean) => void;
  className?: string;
}

export function RackCardMenu({
  boardName,
  onRename,
  onDuplicate,
  onSaveAsFile,
  onDelete,
  locked,
  onToggleLock,
  shop,
  premium,
  onTogglePublic,
  onMakePublic,
  canUnhide = false,
  onUnhide = () => {},
  privateLocked = false,
  onLockedPrivate = () => {},
  planUnread = false,
  moves,
  onOpenChange,
  className,
}: RackCardMenuProps) {
  const shopRow = rackShopRowOf({ shop, premium, canUnhide, privateLocked, planUnread });
  return (
    <Menu.Root onOpenChange={onOpenChange ? (open) => onOpenChange(open) : undefined}>
      {/* Same fixed-square idiom phone-menu.tsx uses for its own icon-only trigger — 28px drawn
          at rest (a 16px icon plus 6px of padding each side) grows to a 44px square on a touch
          pointer, with the icon centred inside it. The trigger is positioned over the card's
          corner by its caller (board-rack-card.tsx), so at 44px it covers more of the card's
          corner on a touch device by design. */}
      <Menu.Trigger
        aria-label={`Board actions for ${boardName}`}
        className={cn(
          "flex cursor-pointer items-center justify-center rounded-md border border-surf-line-faint bg-surf-canvas p-1.5 text-surf-ink-muted transition-colors outline-none coarse:size-11 hover:border-surf-accent-ink hover:text-surf-ink focus-visible:ring-2 focus-visible:ring-surf-accent-ink data-popup-open:text-surf-ink",
          className,
        )}
      >
        <MoreVerticalIcon aria-hidden className="size-4" />
      </Menu.Trigger>

      <Menu.Portal>
        <Menu.Positioner side="bottom" align="end" sideOffset={10} className="isolate z-50">
          <Menu.Popup className="min-w-64 origin-(--transform-origin) rounded-lg border border-surf-line-faint bg-surf-panel p-1.5 shadow-lg outline-none duration-100 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95">
            {moves && (
              <>
                <Menu.Item
                  disabled={!moves.canMoveLeft}
                  onClick={moves.onMoveLeft}
                  className={cn(ROW_CLASS, DISABLED_CLASS, "text-surf-ink")}
                >
                  {RACK_COPY.moveLeft}
                </Menu.Item>
                <Menu.Item
                  disabled={!moves.canMoveRight}
                  onClick={moves.onMoveRight}
                  className={cn(ROW_CLASS, DISABLED_CLASS, "text-surf-ink")}
                >
                  {RACK_COPY.moveRight}
                </Menu.Item>
                <Menu.Separator className="my-1 h-px bg-surf-line-faint" />
              </>
            )}
            <Menu.Item onClick={onRename} className={cn(ROW_CLASS, "text-surf-ink")}>
              Rename
            </Menu.Item>
            <Menu.Item onClick={onDuplicate} className={cn(ROW_CLASS, "text-surf-ink")}>
              Duplicate
            </Menu.Item>
            <Menu.Item onClick={onSaveAsFile} className={cn(ROW_CLASS, "text-surf-ink")}>
              {RACK_COPY.saveAsFile}
            </Menu.Item>
            {shopRow === "tick" && (
              <Menu.CheckboxItem
                data-rack-make-public
                checked={shop === "public"}
                closeOnClick
                onCheckedChange={() => onTogglePublic()}
                className={cn(ROW_CLASS, "text-surf-ink")}
              >
                {shop === "public" ? SHOP_COPY.rack.inShop : SHOP_COPY.rack.makePublic}
                {shop === "public" && <GlobeIcon aria-hidden className="ml-auto size-4 text-surf-ink-muted" />}
              </Menu.CheckboxItem>
            )}
            {shopRow === "one-way" && (
              <Menu.Item data-rack-make-public onClick={onMakePublic} className={cn(ROW_CLASS, "text-surf-ink")}>
                {SHOP_COPY.rack.makePublicDots}
              </Menu.Item>
            )}
            {/* The founder's own hidden board (quick 261213-363): Unhide puts something back, so it is plain ink. */}
            {shopRow === "unhide" && (
              <Menu.Item data-rack-unhide onClick={onUnhide} className={cn(ROW_CLASS, "text-surf-ink")}>
                {SHOP_COPY.rack.unhide}
              </Menu.Item>
            )}
            {shopRow === "locked-private" && (
              <LockedNote note={lockedNote(SHOP_COPY.rack.makePrivate, "private-boards")} menuRow>
                <Menu.Item
                  data-rack-make-private
                  aria-label={lockedName(SHOP_COPY.rack.makePrivate, "private-boards")}
                  onClick={onLockedPrivate}
                  className={cn(ROW_CLASS, "text-surf-ink")}
                >
                  {SHOP_COPY.rack.makePrivate}
                  <PadlockBadge className="static ml-auto flex-none" />
                </Menu.Item>
              </LockedNote>
            )}
            <Menu.CheckboxItem
              checked={locked}
              closeOnClick
              onCheckedChange={() => onToggleLock()}
              className={cn(ROW_CLASS, "text-surf-ink")}
            >
              {locked ? BOARD_LOCK_COPY.boardLocked : BOARD_LOCK_COPY.lockBoard}
              {locked && <LockIcon aria-hidden className="ml-auto size-4 text-surf-ink-muted" />}
            </Menu.CheckboxItem>
            {/* The one item that should draw the eye differently (UI-SPEC Visual Focal Points) —
                the only place this color appears on the rack. */}
            {/* Greyed while the board is locked (quick 261008-lsy): Rename still works, and the server
                refuses a delete of a locked board even if one is asked for directly. */}
            <Menu.Item disabled={locked} onClick={onDelete} className={cn(ROW_CLASS, DISABLED_CLASS, "text-surf-warning-ink")}>
              Delete
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
