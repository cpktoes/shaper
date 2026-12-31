import type { DisplayNameSave } from "@/components/community-provider";
import { LIMIT_COPY } from "@/components/limits/limit-copy";
import { IMPORT_MAX_BOARDS, type ImportLeftOut, type ImportTotals } from "@/lib/account/import-designs";
import { REFUND_DAYS } from "@/lib/billing/billing-copy";
import { CONTACT_ADDRESS } from "@/lib/contact/message";
import { TIER_NAMES, type TierId } from "@/lib/entitlements/tier-table";
import { SHOP_COPY } from "@/lib/shop/shop-copy";
import { BOARD_FILE_MAX_BYTES } from "@/lib/models/board-file";

/** "board" or "boards". */
function boards(count: number): string {
  return count === 1 ? "board" : "boards";
}

/** Names in a sentence: "A", "A and B", "A, B and C", and past `shown` the first ones and a count
 * ("A, B, C, D, E, F and 7 more"). */
function nameList(names: readonly string[], shown = 6): string {
  if (names.length > shown) return `${names.slice(0, shown).join(", ")} and ${names.length - shown} more`;
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** What a file would bring in, counted: "3 new boards", "3 new boards and 2 copies", or "2 boards to add as copies". */
function fileHolds(newBoards: number, copies: number): string {
  if (newBoards === 0) return `${copies} ${boards(copies)} to add as ${copies === 1 ? "a copy" : "copies"}`;
  const fresh = `${newBoards} new ${boards(newBoards)}`;
  return copies === 0 ? fresh : `${fresh} and ${copies} ${copies === 1 ? "copy" : "copies"}`;
}

/**
 * Every word on the Your data page in Clerk's account panel (quick 261006-g4u, 2026-10-06, D-06),
 * in sentence case like the panel around it. The support address is the Contact page's own, never
 * retyped here.
 */
export const YOUR_DATA_COPY = Object.freeze({
  pageLabel: "Your data",
  heading: "Your data",
  intro: "Everything Shaper Assistant keeps for your account: your saved boards, your App Default Settings and what you told us.",
  export: Object.freeze({
    title: "Export my designs",
    body:
      "Download every saved board, your settings and what you told us as one file, exactly as the app stores them " +
      "(in millimetres, whichever units you view in). Keep it as your own copy.",
    button: "Export my designs",
    busy: "Preparing your file…",
    done: (fileName: string, boardCount: number) =>
      `Downloaded ${fileName}: ${boardCount} saved ${boardCount === 1 ? "board" : "boards"}.`,
    doneNone: (fileName: string) =>
      `Downloaded ${fileName}. You have no saved boards yet, so it holds your settings only.`,
    signedOut: "You've been signed out. Sign in again to export your designs.",
    failed: `Couldn't export your designs. Try again, or email ${CONTACT_ADDRESS}.`,
  }),
  // Quick 261103-k8o, plan 02 (PC23): Import my designs, between Export and Delete. The founder's
  // ruling R3: say what will happen before anything is written, and never change a board already there.
  import: Object.freeze({
    title: "Import my designs",
    body:
      "Add the boards from an Export my designs file to your account. Boards already on your account are " +
      "never changed, and your settings stay as they are.",
    button: "Choose a file…",
    busy: "Reading your file…",
    fromFile: (fileName: string) => `From ${fileName}:`,
    nameList,
    willAdd: (count: number, names: readonly string[]) =>
      count === 0 ? "No new boards to add." : `${count} ${boards(count)} will be added: ${nameList(names)}.`,
    alreadyThere: (count: number) =>
      count === 1
        ? "1 is already on your account and will be left exactly as it is."
        : `${count} are already on your account and will be left exactly as they are.`,
    unreadable: (count: number, labels: readonly string[]) =>
      `${count} ${boards(count)} in the file couldn't be read and will be skipped: ${nameList(labels)}.`,
    copiesBox: (count: number) =>
      count === 1
        ? 'Also add the file\'s version of that board as a copy ("Copy of …")'
        : `Also add the file's versions of those ${count} as copies ("Copy of …")`,
    nothingToAdd:
      "Every board in this file is already on your account. Tick the box to add the file's versions as copies.",
    /**
     * The tick list a file of two or more new boards becomes while a saved-board limit is in force (Phase 28, D-09, D-10,
     * D-22). A plan's name is read from the tier table and is always "the … plan" inside a sentence (D-23); every number
     * is the server's.
     */
    choose: Object.freeze({
      /** What the file has, and how much room the plan has left for it. */
      countLine: (count: { newBoards: number; copies: number; tier: TierId; roomFor: number }) =>
        `This file has ${fileHolds(count.newBoards, count.copies)}. The ${TIER_NAMES[count.tier]} plan has ` +
        `${count.roomFor === 0 ? "no room left" : `room for ${count.roomFor}`}.`,
      /**
       * How to make room, said only when the file holds more than fits (D-02's two ways: this one, and See Plans after
       * it). Over the plan's number one board deleted is not enough, so it names the number to get under.
       */
      makeRoom: ({ boards: total, saved, savedLimit }: { boards: number; saved: number; savedLimit: number }) => {
        if (total <= savedLimit - saved) return null;
        if (saved > savedLimit) return `To make room, get under ${savedLimit} saved boards.`;
        return total === 1
          ? "To make room, delete a board from your rack."
          : "To make room for more, delete boards from your rack.";
      },
      /** On a plan whose boards start in the Shop, before anything is added: D-13's own words, for Import (D-25). */
      inShop: (count: number) => (count === 1 ? "This board will be in the Shop." : "Boards you add will be in the Shop."),
      chosenLine: (chosen: number, total: number) => `${chosen} of ${total} chosen`,
      listLabel: "Boards in this file",
      tickAll: "Tick all that fit",
      untickAll: "Untick all",
      seePlans: LIMIT_COPY.seePlans,
      /** Said on a row that fits as a private board, on a plan whose boards usually start in the Shop. */
      comesPrivate: "Comes in private.",
      /** After the line about boards already on the account. */
      takesNoRoom: (count: number) => (count === 1 ? "It takes no room." : "They take no room."),
      /** Why a row can't be ticked. `needsDisplayName`: the account has none, and giving one would let the board in. */
      rowReason: (reason: ImportLeftOut["reason"], needsDisplayName: boolean) => {
        if (reason === "room") return "No room left.";
        if (reason === "name") return "The Shop can't show this name.";
        return needsDisplayName ? "Needs a display name." : "No private board left.";
      },
      /** Over the name box on a row the Shop's rule left out (D-21), and the box's own spoken label. */
      renameHint: "Give it another name to add it.",
      renameLabel: (name: string) => `Another name for ${name}`,
      /** On Import while the server is being asked again. */
      checking: "Checking…",
    }),
    /**
     * The display name, asked for in the section itself (D-21). The label, Save and every refusal are the app's own
     * words for them, read from the Shop's copy and never written again here.
     */
    displayName: Object.freeze({
      label: SHOP_COPY.settings.label,
      lead: "Your account has no display name yet, and the Shop shows one with every board. Pick one here and these boards can go in.",
      save: SHOP_COPY.displayNameChoice.save,
      refusal: (reason: Extract<DisplayNameSave, { ok: false }>["reason"]) => {
        if (reason === "blocked-name") return SHOP_COPY.blockedName;
        if (reason === "failed") return SHOP_COPY.rack.toggleFailed;
        return SHOP_COPY.displayNameChoice[reason];
      },
    }),
    /** The boards that did not come in and could not have, listed under the line that ends the import (D-09). */
    leftOut: Object.freeze({
      title: (count: number) => `${count} ${boards(count)} ${count === 1 ? "was" : "were"} left out.`,
      reason: (reason: ImportLeftOut["reason"], count: number) => {
        if (reason === "room") return "No room left on your plan:";
        if (reason === "name") return `The Shop can't show ${count === 1 ? "this name" : "these names"}:`;
        return `No room for ${count === 1 ? "a private board" : "private boards"}:`;
      },
    }),
    importButton: "Import",
    cancel: "Cancel",
    importing: (done: number, total: number) => `Importing… ${done} of ${total}`,
    done: (totals: ImportTotals) => {
      const parts: string[] = [];
      if (totals.added > 0) parts.push(`${totals.added} ${boards(totals.added)}`);
      if (totals.copies > 0) parts.push(`${totals.copies} ${totals.copies === 1 ? "copy" : "copies"}`);
      const total = totals.added + totals.copies;
      let line =
        total === 0
          ? "Nothing was added."
          : `Added ${parts.join(" and ")} to your account. ` +
            `${total === 1 ? "It stands" : "They stand"} at the front of your Board Rack.`;
      if (totals.alreadyThere > 0) {
        line +=
          totals.alreadyThere === 1
            ? " 1 already on your account was left as it was."
            : ` ${totals.alreadyThere} already on your account were left as they were.`;
      }
      if (totals.failed.length > 0) {
        const count = totals.failed.length;
        line += ` ${count} couldn't be read and ${count === 1 ? "was" : "were"} skipped: ${nameList(totals.failed)}.`;
      }
      return line;
    },
    partial: (added: number) =>
      `Something went wrong part-way: ${added} ${boards(added)} ${added === 1 ? "was" : "were"} added before it ` +
      "stopped. Choose the same file again to add the rest. Boards already on your account are never changed.",
    tooBig: `That file is too big (over ${BOARD_FILE_MAX_BYTES / (1024 * 1024)} MB).`,
    notOurs: "That file isn't an Export my designs file from Shaper Assistant.",
    noBoards: "That file holds no boards.",
    tooMany: `That file holds more than ${IMPORT_MAX_BOARDS} boards, more than one import can take.`,
    readFailed: "Couldn't read that file. Try again.",
    checkFailed: `Couldn't check the boards on your account. Try again, or email ${CONTACT_ADDRESS}.`,
    failed: `Couldn't import your designs. Try again, or email ${CONTACT_ADDRESS}.`,
    signedOut: "You've been signed out. Sign in again to import your designs.",
  }),
  delete: Object.freeze({
    title: "Delete my account",
    body: "Permanently deletes your account, every saved board and your settings.",
    button: "Delete my account…",
    confirmHeading: "Delete your account for good?",
    consequences: Object.freeze([
      "Every saved board on your account is deleted. Use Export my designs above first if you want a copy.",
      "Your settings are deleted: units, fit and tip defaults, blank makers, starred blanks, your rack order and your brand.",
      "Your account is closed and you're signed out.",
      "There's no undo. We can't bring any of it back.",
    ]),
    /**
     * One more line in the box, for a shaper with a paid plan alone (Phase 29, plan 29-07): deleting the account ends
     * the plan at once. It is read before the delete is pressed, so it says when the plan ends and never "now". `name`
     * is the plan's name from the tier table, always followed by the word plan. The refund rule is the agreement's own,
     * in its own number of days. One short sentence, and nothing in it can be read as more money back than was paid (the
     * founder, 2026-12-29: "simple direct and short").
     */
    planEnds: (name: string | null) =>
      `Your ${name === null ? "plan" : `${name} plan`} ends as soon as your account is deleted, and you aren't charged again. ` +
      `Ask within ${REFUND_DAYS} days of your first payment for a full refund.`,
    fieldLabel: "Type DELETE to confirm",
    confirmButton: "Delete my account forever",
    cancel: "Keep my account",
    busy: "Deleting…",
    done: "Done. Your account, saved boards and settings are deleted. Signing you out…",
    accountNotClosed:
      "Your saved boards and settings are deleted, but your account couldn't be closed. " +
      `Press Delete my account forever again, or email ${CONTACT_ADDRESS}.`,
    /** The paid plan could not be ended at Stripe, so the delete stopped before it removed anything. */
    planNotEnded: `We couldn't end your plan, so nothing was deleted. Try again, or email ${CONTACT_ADDRESS}.`,
    signedOut: "You've been signed out. Sign in again to delete your account.",
    failed: `Something went wrong. Try again, or email ${CONTACT_ADDRESS}.`,
  }),
});

/**
 * The delete box's line about a paid plan, or null when it has none to show (Phase 29, plan 29-07). Only a plan Stripe
 * is still running gets it: one that renews, one cancelled and running out its paid time, and one kept while its card
 * is failing. Everyone else reads the box exactly as it has always been: no plan, a plan that has already stopped, a
 * plan given by Shaper Assistant (nothing is charged for it), a plan that couldn't be read, and a signed-out caller.
 * `view` is what Your plan's own read answers.
 */
export function deletePlanLine(view: { kind: string; name?: string | null }): string | null {
  if (view.kind !== "paid" && view.kind !== "ending" && view.kind !== "card-failed") return null;
  return YOUR_DATA_COPY.delete.planEnds(view.name ?? null);
}
