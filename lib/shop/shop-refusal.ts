/**
 * The Community Board Shop's refusals (Phase 21): a Server Action that will not do what it was asked answers with a
 * value, never a throw, so the dialog that asked can show the right words (21-RESEARCH.md Pattern 3).
 *
 * `BlockedNameError` is the one exception: the store throws it when an action answers `blocked-name`, and the dialogs
 * that show the refusal line (the save box, Rename, Make public) catch it by class.
 */

export type ShopRefusalReason =
  | "blocked-name"
  | "signed-out"
  | "not-founder"
  | "not-premium"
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
