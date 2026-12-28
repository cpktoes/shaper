/**
 * The Board Rack's one settings-and-words file (Phase 15).
 *
 * D-11's prepared fallback is the single constant `PHONE_MOVE_VIA_MENU`. Inside the app it is read
 * only as the default of the four functions below — `holdToMoveEnabled`, `movesOffered`,
 * `rackHintText` and `rackHeadingLine` — which components call instead of reading the constant.
 * Flipping it to `true` turns off hold-and-slide on phones and iPads (the swipe rack) and gives
 * their ⋯ menu Move left / Move right instead, with the heading's hint saying `tap ⋯ to move`. Left
 * `false`, a finger holds a board to move it and its ⋯ menu offers no Move rows (D-12). A mouse is
 * the same either way: it drags, and its ⋯ menu always offers both moves.
 *
 * Every word the rack says, from UI-SPEC § Copywriting, lives once in `RACK_COPY`, exactly as the
 * spec has it (American spelling, the em dash, straight apostrophes). The dialogs' words are not
 * here: they belong to the dialogs and are unchanged.
 *
 * No React import, so the browser tests can import this file to know which way the switch is set.
 */

import { headingCountWords, overLineWords, type OverLineWords } from "@/components/limits/limit-copy";
import { headingCount, roomOf, type BoardLimits } from "@/lib/entitlements/board-limits";
import type { TierId } from "@/lib/entitlements/tier-table";
import type { RackShopState } from "@/lib/models/rack-models";
import { SHOP_COPY } from "@/lib/shop/shop-copy";

/** D-11: false — phones and iPads hold a board to move it. True — they move it from the ⋯ menu. */
export const PHONE_MOVE_VIA_MENU = false;

/** Which rack a device gets (D-04): `hover` for a mouse or trackpad, `swipe` for a finger. */
export type RackKind = "hover" | "swipe";

/** Whether holding a board picks it up: only on the swipe rack, and only with the switch off. */
export function holdToMoveEnabled(kind: RackKind, viaMenu: boolean = PHONE_MOVE_VIA_MENU): boolean {
  return kind === "swipe" && !viaMenu;
}

/** Whether a board's ⋯ menu offers Move left / Move right: always on the hover rack; on the swipe
 * rack only with the switch on (D-11), never otherwise (D-12). */
export function movesOffered(kind: RackKind, viaMenu: boolean = PHONE_MOVE_VIA_MENU): boolean {
  return kind === "hover" || viaMenu;
}

/** The plain count on the heading's line: `1 board`, `{n} boards`. */
export function rackCountText(count: number): string {
  return count === 1 ? "1 board" : `${count} boards`;
}

/** The hint on the heading's line, for the rack the device gets. */
export function rackHintText(kind: RackKind, viaMenu: boolean = PHONE_MOVE_VIA_MENU): string {
  if (kind === "hover") return RACK_COPY.hints.hover;
  return viaMenu ? RACK_COPY.hints.swipeViaMenu : RACK_COPY.hints.swipe;
}

/** The muted line beside the heading, always shown (D-08): the count, a middle dot, the hint —
 * `15 boards · point to turn, drag to move`. */
export function rackHeadingLine(count: number, kind: RackKind, viaMenu: boolean = PHONE_MOVE_VIA_MENU): string {
  return `${rackCountText(count)} · ${rackHintText(kind, viaMenu)}`;
}

/**
 * How many of a shaper's saved boards count but can't stand on the rack (Phase 28), or null when the list of saved boards
 * could not be read. One corrupt board is left off the rack (`rackModelsFromRows`), and the server still counts it, so the
 * heading does too. Null is not nought: with no list there is no count, and the heading then claims nothing.
 */
export function rackSavedElsewhere(read: boolean, rows: number, onRack: number): number | null {
  return read ? rows - onRack : null;
}

/** What the rack's heading says: its one muted line, and the line under it for a shaper over their plan's number. */
export interface RackHeading {
  line: string;
  over: OverLineWords | null;
}

/**
 * The heading's words for every plan and count (Phase 28, D-05, D-11, D-16): `2 of 3 boards`, then the same middle dot and
 * hint as ever. The rule for how a plan counts is `headingCount` and the words are `limit-copy.ts`'s, so nothing here can
 * say "12 of 3": over the number the line is the plain count and `over` carries the sentence that says the rest.
 *
 * `boardsOnRack` is every board standing on the rack, the unsaved one included, which is what today's line counts. The
 * plan's number is about saved boards alone: `savedOnRack` and the ones that could not be drawn (`savedElsewhere`). With
 * no limit in force, or a list that could not be read, it is today's own line (`rackHeadingLine`) and nothing more.
 */
export function rackHeadingFor({
  limits,
  tier,
  savedOnRack,
  savedElsewhere,
  boardsOnRack,
  kind,
  viaMenu = PHONE_MOVE_VIA_MENU,
}: {
  limits: BoardLimits | null;
  tier: TierId;
  savedOnRack: number;
  savedElsewhere: number | null;
  boardsOnRack: number;
  kind: RackKind;
  viaMenu?: boolean;
}): RackHeading {
  if (limits === null || savedElsewhere === null) return { line: rackHeadingLine(boardsOnRack, kind, viaMenu), over: null };
  const saved = savedOnRack + savedElsewhere;
  const counts = headingCount(limits, tier, saved);
  const said = counts === "of-limit" ? headingCountWords(saved, limits.savedBoards) : rackCountText(saved);
  return {
    line: `${said} · ${rackHintText(kind, viaMenu)}`,
    // The over line is about saved boards only; the private number is not in its words.
    over: counts === "over" ? overLineWords(roomOf(tier, limits, { saved, private: 0 })) : null,
  };
}

/**
 * How many private boards a plan has, when that is a number of its own to count against, or null (Phase 27, D-29, D-31):
 * the one rule for which plans have a private count, asked by the rack's heading below and by the save box.
 *
 * Only a plan whose private boards are counted apart from its saved boards has one. So null with no limit on either (the
 * live site before charging starts), with no private boards at all, and where every saved board may be private; null too
 * for a visitor, and while a shaper's plan can't be read.
 */
export function countedPrivateAllowance({
  limits,
  signedIn,
  planUnread,
}: {
  limits: { savedBoards: number | null; privateBoards: number | null };
  signedIn: boolean;
  planUnread: boolean;
}): number | null {
  const { savedBoards, privateBoards } = limits;
  if (!signedIn || planUnread || savedBoards === null || privateBoards === null) return null;
  return privateBoards === 0 || privateBoards === savedBoards ? null : privateBoards;
}

/**
 * How much of the private allowance is used, beside the heading's line, or null where there is nothing to say (Phase 27,
 * D-29, the founder 2026-12-26: "how many of the private board allowance you've used"): `2 of 5 private boards used`.
 *
 * Only a plan with a counted allowance has one to read (`countedPrivateAllowance` above). A count over the allowance is
 * said as it is, since nothing is ever taken away. `used` is the rack's own count of private boards (`rackPrivateFigure`
 * below): every board that is not public, so a private board the founder also hid is still one, as the server counts it.
 */
export function rackPrivateCountText({
  used,
  limits,
  signedIn,
  planUnread,
}: {
  used: number;
  limits: { savedBoards: number | null; privateBoards: number | null };
  signedIn: boolean;
  planUnread: boolean;
}): string | null {
  const allowance = countedPrivateAllowance({ limits, signedIn, planUnread });
  return allowance === null ? null : RACK_COPY.privateUsed(used, allowance);
}

/**
 * The rack's own count of private boards (Phase 28): every saved board on it that is not public, which is exactly what
 * the server counts (`privateBoardsOf` in `lib/db/board-writes.ts`), so the heading's number and the number a save or a
 * Make Private is held to always agree.
 *
 * `shopOf` is where a board stands as the rack shows it now, with a press made on this page already applied, so the
 * count moves with the press and not a moment later. A board the founder hid is counted by its own row
 * (`countsPrivate`): its mark says only `hidden`, and nothing a shaper or the founder can press on a hidden board
 * (his Unhide) changes whether it is public. The unsaved board is never counted.
 */
export function rackPrivateFigure<Model extends { shop: RackShopState; countsPrivate: boolean }>(
  boards: readonly { model: Model | null }[],
  shopOf: (model: Model) => RackShopState,
): number {
  return boards.filter(({ model }) => model !== null && rackCountsPrivate(model, shopOf)).length;
}

/** Whether one saved board counts as private as the rack shows it now: the rule `rackPrivateFigure` counts by, asked too
 * before a copy of the board is made (Phase 28, D-13), so a private board the founder hid is asked about like any other. */
export function rackCountsPrivate<Model extends { shop: RackShopState; countsPrivate: boolean }>(
  model: Model,
  shopOf: (model: Model) => RackShopState,
): boolean {
  return model.shop === "hidden" ? model.countsPrivate : shopOf(model) === "private";
}

/** The Shop row a saved board's ⋯ menu shows: the one that goes both ways, the one-way `Make public…`, the padlocked Make
 * private, the words alone with nothing to press, the founder's Unhide, or none. */
export type RackShopRow = "toggle" | "one-way" | "locked-private" | "words" | "unhide" | null;

/**
 * Which Shop row a saved board's ⋯ menu shows: the one rule, read by `rack-card-menu.tsx` (quick 261226-svh, D-01). The
 * menu always says where a board that is not hidden stands, and offers a press only where there is one to make:
 * - a board the founder hid has no row, except on the founder's own rack, where it offers Unhide (Phase 21 D-17, D-26;
 *   quick 261213-363). `canUnhide` is the server's word on whether this is the founder, and it changes nothing for a board
 *   that is not hidden;
 * - while a shaper's plan can't be read, the words alone, whichever state the switch is in (Phase 27, D-24, the founder,
 *   2026-12-25). The one-way box says a board "can't be made private again", which is untrue for a shaper whose plan has
 *   private boards;
 * - a plan with private boards goes both ways, public or private at once (Phase 21, D-03);
 * - without them, a private board offers the one-way `Make public…`, which opens its box (Phase 21, D-01);
 * - and a public one says so in words only, or, once charging has started, offers a signed-in shaper the padlocked Make
 *   private, which explains which plan private boards come with and changes nothing (Phase 27, D-13). `privateLocked` says
 *   whether that is so. It is false with the go-live switch off or at interim, for a visitor, and for a shaper whose record
 *   could not be read (D-16), so a paying shaper is never told they have no plan.
 */
export function rackShopRowOf({
  shop,
  premium,
  canUnhide,
  privateLocked = false,
  planUnread = false,
}: {
  shop: RackShopState;
  premium: boolean;
  canUnhide: boolean;
  privateLocked?: boolean;
  planUnread?: boolean;
}): RackShopRow {
  if (shop === "hidden") return canUnhide ? "unhide" : null;
  if (planUnread) return "words";
  if (premium) return "toggle";
  if (shop === "private") return "one-way";
  return privateLocked ? "locked-private" : "words";
}

/** The words on that row: where the board stands, then what the press does, in the founder's words of 2026-12-26 (quick
 * 261226-svh, D-01). The padlocked row reads exactly as the open one does. */
export function rackShopRowWords({ row, shop }: { row: Exclude<RackShopRow, null>; shop: RackShopState }): string {
  const words = SHOP_COPY.rack;
  switch (row) {
    case "toggle":
      return shop === "public" ? words.makePrivate : words.makePublic;
    case "one-way":
      return words.makePublicDots;
    case "locked-private":
      return words.makePrivate;
    case "words":
      return shop === "public" ? words.isPublic : words.isPrivate;
    case "unhide":
      return words.unhide;
  }
}

/**
 * The words of a saved board's caption under its card line (quick 261214-kh4, the founder 2026-12-14): `Last touched
 * {date}` alone, and for a copy opened from the Shop `Started from {name}` as a line of its own beneath it — null for a
 * board that is not a copy (an empty name is not a copy). The name comes back whole: the caption's CSS cuts a long one
 * with an ellipsis, never this code, so a long or emoji name is never split mid-letter.
 */
export function rackCaptionLines(
  updatedAt: Date,
  startedFromName: string | null,
): { lastTouched: string; startedFrom: string | null } {
  return {
    lastTouched: RACK_COPY.lastTouched(updatedAt),
    startedFrom: startedFromName ? SHOP_COPY.rack.captionStartedFrom(startedFromName) : null,
  };
}

/**
 * Whether any board on a rack is a copy opened from the Shop (quick 261214-kh4): the one rule both racks read. A phone's
 * rack that holds one keeps room for the copy's Started from line under the caption for the whole rack — from the first
 * paint (`board-rack.tsx`) and once drawn (`swipe-rack.tsx`) — so swiping onto or off the copy never moves the page.
 */
export function rackShowsStartedFrom(
  boards: readonly { model: { startedFromName: string | null } | null }[],
): boolean {
  return boards.some((board) => Boolean(board.model?.startedFromName));
}

/** How a card has always dated a board's last touch: `Oct 4, 2026`. */
function formatRackDate(date: Date | string): string {
  if (typeof date === "string") return date;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/** Every word on the rack, from UI-SPEC § Copywriting. */
export const RACK_COPY = {
  heading: "Board Rack",
  unsavedTag: "In progress — not saved",
  untitled: "Untitled Board",
  open: "Open This Board",
  continueBoard: "Continue This Board",
  lastTouched: (date: Date | string) => `Last touched ${formatRackDate(date)}`,

  moved: (name: string) => `Moved ${name}. The rack keeps your order.`,
  unsavedStaysFirst: "The unsaved board stays first until it's saved",
  alreadyFirst: (name: string) => `${name} is already first.`,
  alreadyLast: (name: string) => `${name} is already last.`,
  saveFailed: "Couldn't save the new order — try again.",
  carryingPrefix: "Moving ",
  carryingSuffix: ". Let go where you want it.",

  duplicated: (name: string) => `Duplicated ${name}. The copy stands next to it.`,
  deleted: (name: string) => `Deleted ${name}.`,
  duplicateFailed: "Couldn't duplicate — try again.",

  // Save board as file… on a saved board's ⋯ menu (quick 261103-k8o, PC5/PC11): the row, what is
  // spoken once the file is on its way, and what shows if the browser refused it.
  saveAsFile: "Save board as file…",
  savedAsFile: (fileName: string) => `Saved as ${fileName}.`,
  saveAsFileFailed: "Couldn't save this board as a file. Try again.",

  privateUsed: (used: number, allowance: number) =>
    `${used} of ${allowance} private ${allowance === 1 ? "board" : "boards"} used`,

  groupName: "Boards in your rack",
  hoverInstructions:
    "Use the left and right arrow keys to look along the rack, Enter to open the board, and Alt with an arrow key to move it one place.",
  swipeInstructions:
    "Swipe, or use the left and right arrow keys, to look along the rack. Press Enter to open the board.",
  // A locked board (quick 261008-lsy) says so after its name — the sideways name beside it has no
  // padlock picture, so this is where a screen reader hears it.
  boardLabel: (name: string, line: string, i: number, n: number, locked = false) =>
    `${name}, ${locked ? "locked, " : ""}${line}, board ${i} of ${n}`,
  unsavedBoardLabel: (name: string, line: string, n: number) =>
    `${name}, in progress and not saved, ${line}, board 1 of ${n}`,
  captionGroup: (name: string) => `${name} actions`,

  moveLeft: "Move left",
  moveRight: "Move right",

  hints: {
    hover: "point to turn, drag to move",
    swipe: "hold to move",
    swipeViaMenu: "tap ⋯ to move",
  },
} as const;
