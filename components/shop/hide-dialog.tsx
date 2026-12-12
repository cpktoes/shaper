"use client";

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

interface HideDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Named in the title, so the founder sees which board is about to leave the Shop. */
  boardName: string;
  /** Runs the hide; throws (or rejects) when it fails, which keeps this confirm open with the failed line. */
  onHide: () => Promise<void>;
}

/**
 * Hide from the Shop's confirm — the founder's alone (Phase 21, 21-03; UI-SPEC § H, E10). The delete confirm's grammar
 * (`delete-confirm-dialog.tsx`): the board's name in the title, one sentence, `Cancel` and a destructive `Hide Board`. A
 * failed hide keeps it open with `Couldn't hide this board — try again.` in its error slot; a hide that lands closes it,
 * and the preview with it.
 */
export function HideDialog({ open, onOpenChange, boardName, onHide }: HideDialogProps) {
  const [error, setError] = useState<string | null>(null);
  const [hiding, setHiding] = useState(false);
  // The delete confirm's render-phase reset: a fresh opening carries no error or in-flight state from the last.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setError(null);
      setHiding(false);
    }
  }

  const handleHide = async () => {
    setError(null);
    setHiding(true);
    try {
      await onHide();
      onOpenChange(false);
    } catch {
      setError(SHOP_COPY.hide.failed);
      setHiding(false);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent data-shop-hide-dialog>
        <AlertDialogHeader>
          {/* No truncation: a long name wraps inside the dialog's width. */}
          <AlertDialogTitle>{SHOP_COPY.hide.title(boardName)}</AlertDialogTitle>
          <AlertDialogDescription>{SHOP_COPY.hide.body}</AlertDialogDescription>
          {error && (
            <p data-shop-hide-error className="text-sm text-destructive">
              {error}
            </p>
          )}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel data-lock-exempt>{SHOP_COPY.hide.cancel}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            data-lock-exempt
            data-shop-hide-confirm
            onClick={() => void handleHide()}
            disabled={hiding}
          >
            {SHOP_COPY.hide.confirm}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
