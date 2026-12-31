"use client";

/**
 * D-05's name prompt — opened by `SaveButton` when a signed-in shaper saves an unnamed board.
 * Built on the new shadcn `Dialog`/`Input` primitives, styled to match
 * `replace-board-dialog.tsx`'s surfaces. Copy is verbatim from the UI-SPEC Copywriting Contract.
 *
 * Phase 21 (the Community Board Shop): every board this prompt saves is a NEW board, and a shaper
 * without the premium mark saves a public one, so under the field one muted line says so —
 * `Saved boards join the Community Board Shop. Private boards are a premium feature.` — with
 * `How the Shop works` a plain link to the Privacy page, in the legal pages' own link style (D-02,
 * D-19, D-29). A shaper whose new boards start private sees no line there. Which is which is the tier's
 * answer for private-by-default (`useEntitlements().has("private-by-default")`, Phase 25), the server's
 * hand-off, never a claim read in the browser. A name the Shop can't show is refused by the server
 * (D-17): the store throws `BlockedNameError` and the error slot reads the one refusal sentence,
 * the typed name kept in the field. With no display name on the account the store throws `NoDisplayNameError` after
 * opening the Pick a display name box, and this prompt closes so that box is the only dialog open (quick 261215-s5k).
 * With no room on the rack for another board the store throws `BoardLimitError` after opening the limit window, and this
 * prompt closes the same way, showing no error line (Phase 28).
 *
 * Phase 27 (D-14, D-16, D-31, D-32): once charging has started the line reads by plan, by one rule (`saveBoxLead`): which
 * plan private boards come with; how many the plan has and how many are used; that this plan's boards are saved private; or,
 * for a shaper whose record could not be read, only that saved boards join the Shop. Until then it is the line above, word
 * for word, and none for a shaper whose boards start private. The number used is read from the server as the box opens
 * (`usePrivateCount`), for the plan with a counted allowance alone. Saving never waits for it, and the box keeps room for
 * the longest form of the sentence from the start, so nothing moves when the number lands.
 *
 * Phase 28 (D-06): on a plan with a number of boards, one more line says which one this will be, every time: "This will
 * be board 2 of 3." `useBoardNumberLine` owns the count and the words, and hands over the room to hold for them. With no
 * room left, or a count that can't be read, the line stays empty; with no limit in force it does not exist at all.
 *
 * Phase 32: while this box is open the choose-a-plan window waits (`holdPlanChoice`), so it never opens over a board that
 * is being saved for somebody who has just signed up.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useEntitlements } from "@/components/entitlements-provider";
import { useBoardNumberLine } from "@/components/limits/board-limit-provider";
import { useLock } from "@/components/locks/use-lock";
import { countedPrivateAllowance } from "@/components/setup/rack-config";
import { usePrivateCount } from "@/components/setup/use-private-count";
import { lockTierOf } from "@/lib/entitlements/lock";
import { TIER_NAMES } from "@/lib/entitlements/tier-table";
import { holdPlanChoice } from "@/lib/launch/plan-choice-visit";
import { saveBoxLead, SHOP_COPY } from "@/lib/shop/shop-copy";
import { BlockedNameError, NoDisplayNameError } from "@/lib/shop/shop-refusal";
import { BoardLimitError } from "@/lib/shop/shop-refusal";

/** The legal pages' link style (`components/legal/legal-document.tsx`'s `LINK`), copied so the save box never
 * pulls the Markdown renderer into the browser; `board-name-prompt.test.ts` holds the two strings equal. */
const LINK = "font-bold text-surf-accent-ink underline-offset-4 hover:underline focus-ring-accent";

/** The save box's failure line when the save itself did not land. */
const SAVE_FAILED = "Couldn't save — check your connection and try again.";

interface BoardNamePromptProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Runs the actual save; throws on failure. */
  onSave: (name: string) => Promise<void>;
  /**
   * What the field holds each time the prompt opens (quick 261008-raw): the tab band's "Untitled"
   * opens it with whatever name was already typed into SUMMARY's Board Name box, so nothing the
   * shaper wrote is lost. Omitted (the top bar's Save), the field starts empty as it always has.
   */
  initialName?: string;
  /**
   * The error line the prompt opens with (Phase 21): the top bar's Save sends a name already typed straight to the
   * server, and when the Shop can't show it the prompt opens on that name with the refusal already in its slot.
   */
  initialError?: string | null;
}

export function BoardNamePrompt({
  open,
  onOpenChange,
  onSave,
  initialName = "",
  initialError = null,
}: BoardNamePromptProps) {
  const { tier, live, unreadable, signedIn, limits, has } = useEntitlements();
  const privateLock = useLock("private-boards");
  // How many private boards the plan has, when that is a number to count against, and how many are used (D-31).
  const allowance = countedPrivateAllowance({ limits, signedIn, planUnread: unreadable });
  const used = usePrivateCount(open, allowance);
  // Which board this will be, on a plan that saves a number of them (Phase 28, D-06). Null where no limit applies.
  const boardNumber = useBoardNumberLine(open);
  const lead = saveBoxLead({
    live,
    unreadable,
    // Whether this tier starts new boards private (Phase 25).
    startsPrivate: has("private-by-default"),
    locked: privateLock === "padlock",
    privateTierName: TIER_NAMES[lockTierOf("private-boards")],
    ownTierName: TIER_NAMES[tier],
    allowance,
    used,
  });
  useEffect(() => (open ? holdPlanChoice() : undefined), [open]);
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<string | null>(initialError);
  const [saving, setSaving] = useState(false);
  // Re-filled on every open, adjusted during render (the same pattern as rename-dialog.tsx's
  // `wasOpen`): the existing reset on close below still clears a stale name for the no-initial case.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setName(initialName);
      setError(initialError);
      setSaving(false);
    }
  }

  const handleOpenChange = (next: boolean) => {
    onOpenChange(next);
    if (!next) {
      // Reset for the next time this prompt opens — a stale name or error from a previous,
      // possibly different, board must never carry over.
      setName("");
      setError(null);
      setSaving(false);
    }
  };

  const handleSubmit = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Board needs a name.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSave(trimmed);
      handleOpenChange(false);
    } catch (caught) {
      // No display name on the account (quick 261215-s5k): the Pick a display name box is open, so this prompt closes and
      // leaves it the only dialog.
      if (caught instanceof NoDisplayNameError) {
        handleOpenChange(false);
        return;
      }
      // No room on the rack for another board (Phase 28): the limit window is open and says why, so this prompt closes
      // and leaves it the only dialog. No error line, and the name is not kept for a later try.
      if (caught instanceof BoardLimitError) {
        handleOpenChange(false);
        return;
      }
      setError(caught instanceof BlockedNameError ? SHOP_COPY.blockedName : SAVE_FAILED);
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="border-surf-line-faint bg-surf-panel text-surf-ink sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-surf-ink">Name this board</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="board-name-input" className="text-xs font-semibold text-surf-ink-muted">
            Board name
          </label>
          <Input
            id="board-name-input"
            autoFocus
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError(null);
            }}
            placeholder="e.g. 6'2 Fish"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void handleSubmit();
              }
            }}
          />
          {error && <p className="text-sm text-destructive">{error}</p>}
          {boardNumber !== null && (
            // One cell, as the Shop line's below: the words, and an unseen copy of the longest they can be.
            <div className="grid *:[grid-area:1/1]">
              {boardNumber.words !== null && (
                <p data-save-box-board-number className="mt-1 text-xs text-surf-ink-muted">
                  {boardNumber.words}
                </p>
              )}
              <p aria-hidden data-save-box-board-number-room className="invisible mt-1 text-xs">
                {boardNumber.room}
              </p>
            </div>
          )}
          {lead !== null && (
            // One cell: the line, and under it an unseen copy of its longest form ("none yet" outruns any number), so
            // the box is as tall before the number lands as after.
            <div className="grid *:[grid-area:1/1]">
              <p data-save-box-shop-line className="mt-1 text-xs text-surf-ink-muted">
                {lead}
                <Link href="/privacy" className={LINK}>
                  {SHOP_COPY.saveBox.link}
                </Link>
              </p>
              {allowance !== null && (
                <p aria-hidden data-save-box-room className="invisible mt-1 text-xs">
                  {SHOP_COPY.saveBox.leadAllowance(allowance, 0)}
                  <span className="font-bold">{SHOP_COPY.saveBox.link}</span>
                </p>
              )}
            </div>
          )}
        </div>
        <DialogFooter>
          <Button onClick={() => void handleSubmit()} disabled={saving}>
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
