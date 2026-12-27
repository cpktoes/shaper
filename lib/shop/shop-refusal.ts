/**
 * The Community Board Shop's refusals (Phase 21): a Server Action that will not do what it was asked answers with a
 * value, never a throw, so the dialog that asked can show the right words (21-RESEARCH.md Pattern 3).
 *
 * `BlockedNameError` is the one exception: the store throws it when an action answers `blocked-name`, and the dialogs
 * that show the refusal line (the save box, Rename, Make public) catch it by class.
 *
 * `NoDisplayNameError` is its twin for `no-display-name` (quick 261215-s5k): the store throws it when a first save is
 * refused because the account has no display name, after it has asked the community provider to open the Pick a
 * display name box. The Save button catches it by class and waits for the name instead of showing a failure.
 *
 * `BoardLimitError` is the same again for a first save refused because the rack is full (Phase 28): the store throws
 * it after it has asked the limit window to open. The Save button and the name box catch it by class and stay quiet:
 * the window says what happened, so no failure line is shown and nothing is kept to try again later.
 *
 * `private-limit` (Phase 28) is Make Private refused because every private board the plan keeps is used. It has no
 * line of its own anywhere: the Board Rack opens the limit window with the numbers the server answered beside it
 * (`setModelPublic`'s answer carries them), and the board stays as it was.
 */

export type ShopRefusalReason =
  | "blocked-name"
  | "no-display-name"
  | "signed-out"
  | "not-founder"
  | "not-premium"
  | "private-limit"
  | "not-public"
  | "own-board"
  | "too-many-reports";

export type ShopRefusal = { ok: false; reason: ShopRefusalReason };

export class BlockedNameError extends Error {
  constructor(message = "blocked-name") {
    super(message);
    this.name = "BlockedNameError";
  }
}

export class NoDisplayNameError extends Error {
  constructor(message = "no-display-name") {
    super(message);
    this.name = "NoDisplayNameError";
  }
}

export class BoardLimitError extends Error {
  constructor(message = "board-limit") {
    super(message);
    this.name = "BoardLimitError";
  }
}
