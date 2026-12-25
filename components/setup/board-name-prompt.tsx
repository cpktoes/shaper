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
 * D-19, D-29). A shaper whose new boards start private sees no line. Which is which is the tier's
 * answer for private-by-default (`useEntitlements().has("private-by-default")`, Phase 25), the server's
 * hand-off, never a claim read in the browser. A name the Shop can't show is refused by the server
 * (D-17): the store throws `BlockedNameError` and the error slot reads the one refusal sentence,
 * the typed name kept in the field. With no display name on the account the store throws `NoDisplayNameError` after
 * opening the Pick a display name box, and this prompt closes so that box is the only dialog open (quick 261215-s5k).
 *
 * Phase 27 (D-14, D-16): once charging has started the line reads by plan, by one rule (`saveBoxLead`): which plan private
 * boards come with, or that a board can be made private from the rack, or, for a shaper whose record could not be read,
 * only that saved boards join the Shop. Until then it is the line above, word for word.
 */

import { useState } from "react";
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
import { useLock } from "@/components/locks/use-lock";
import { lockTierOf } from "@/lib/entitlements/lock";
import { TIER_NAMES } from "@/lib/entitlements/tier-table";
import { SHOP_COPY } from "@/lib/shop/shop-copy";
import { saveBoxLead } from "@/lib/shop/shop-copy";
import { BlockedNameError, NoDisplayNameError } from "@/lib/shop/shop-refusal";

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
  // The line says new boards start public, so it asks whether this tier starts them private (Phase 25).
  const premium = useEntitlements().has("private-by-default");
  const { live, unreadable } = useEntitlements();
  const privateLock = useLock("private-boards");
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
          {!premium && (
            <p data-save-box-shop-line className="mt-1 text-xs text-surf-ink-muted">
              {!live && <>{SHOP_COPY.saveBox.lead}</>}
              {live &&
                saveBoxLead({
                  live,
                  unreadable,
                  locked: privateLock === "padlock",
                  tierName: TIER_NAMES[lockTierOf("private-boards")],
                })}
              <Link href="/privacy" className={LINK}>
                {SHOP_COPY.saveBox.link}
              </Link>
            </p>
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
