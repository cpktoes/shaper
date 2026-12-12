"use client";

/**
 * The one-way confirm behind a rack card's `Make public…` (Phase 21, D-01, D-03; UI E11, § I): what a shaper without the
 * premium mark sees before an old private board joins the Community Board Shop, because there is no way back short of
 * deleting it. Delete's own sibling (`delete-confirm-dialog.tsx`): the same alert-dialog shell, Cancel's place taken by
 * `Keep Private`, the action `Make Public` in the primary colour (it is not destructive, only final), and its own error
 * slot. Mounted by `board-rack.tsx` beside the rack, never inside the ⋯ menu's popup (a dialog inside a Menu.Popup
 * loses its keys).
 *
 * The confirm only asks; `onConfirm` runs the save and answers what happened, and the rack decides what follows — close
 * on success, send a rude name to Rename, or hand back `error` to show here with the confirm kept open.
 */

import { useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { SHOP_COPY } from "@/lib/shop/shop-copy";

/** The app's primary action (`components/3d/brd-preview-dialog.tsx`'s `PRIMARY_CLASS`), copied so the home page never
 * loads the 3D page's dialog to draw one button. */
const PRIMARY_CLASS = "border-surf-on-accent bg-surf-accent text-surf-on-accent hover:bg-surf-accent/85";

interface MakePublicDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Named in the title, so the shaper sees which board is about to go public for good. */
  boardName: string;
  /** Runs the save; the rack closes the confirm or sets `error`. */
  onConfirm: () => Promise<void>;
  /** The line under the body when the save did not land (`Couldn't make this board public — try again.`). */
  error: string | null;
}

export function MakePublicDialog({ open, onOpenChange, boardName, onConfirm, error }: MakePublicDialogProps) {
  const [busy, setBusy] = useState(false);

  const handleConfirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent data-make-public-dialog>
        <AlertDialogHeader>
          {/* No truncate here on purpose — a long board name wraps within the dialog's width. */}
          <AlertDialogTitle>{SHOP_COPY.rack.confirmTitle(boardName)}</AlertDialogTitle>
          <AlertDialogDescription>{SHOP_COPY.rack.confirmBody}</AlertDialogDescription>
          {error && <p className="text-sm text-destructive">{error}</p>}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{SHOP_COPY.rack.keepPrivate}</AlertDialogCancel>
          <AlertDialogAction className={PRIMARY_CLASS} onClick={() => void handleConfirm()} disabled={busy}>
            {SHOP_COPY.rack.confirmAction}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
