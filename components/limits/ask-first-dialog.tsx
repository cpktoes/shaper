"use client";

/**
 * The short box that asks before a press a shaper might not expect (Phase 28, D-08, D-13): duplicating a private board on a
 * plan whose new boards start public, and making a board public when it couldn't be made private again. It is the one-way
 * Make Public box's own sibling (`components/setup/make-public-dialog.tsx`): the same shell, a title, one sentence, a cancel
 * and a confirm in the accent colour, because nothing here is destructive.
 *
 * It only asks, and it knows nothing about boards: its words arrive from `limit-copy.ts` by way of whoever opens it, and
 * `onConfirm` is that screen's own press. While the press runs the confirm is dimmed, so it can't be pressed twice; the
 * screen then closes the box, or hands back `error` to show here with the box kept open. Like every box on the rack it is
 * mounted beside the rack and never inside a menu, where a box loses its focus and its keys.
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

/** The app's primary action, as the Make Public box draws it. */
const PRIMARY_CLASS = "border-surf-on-accent bg-surf-accent text-surf-on-accent hover:bg-surf-accent/85";

interface AskFirstDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Which press is asked about: a copy, or a board going public. */
  kind: "copy" | "public";
  title: string;
  body: string;
  confirm: string;
  cancel: string;
  /** Runs the press; the screen closes the box or sets `error`. */
  onConfirm: () => Promise<void>;
  /** The line under the sentence when the press did not land. */
  error: string | null;
}

export function AskFirstDialog({ open, onOpenChange, kind, title, body, confirm, cancel, onConfirm, error }: AskFirstDialogProps) {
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
      <AlertDialogContent data-ask-first={kind}>
        <AlertDialogHeader>
          {/* A long board name wraps inside the box, one long word included. */}
          <AlertDialogTitle className="wrap-anywhere">{title}</AlertDialogTitle>
          <AlertDialogDescription>{body}</AlertDialogDescription>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel data-ask-first-cancel>{cancel}</AlertDialogCancel>
          <AlertDialogAction data-ask-first-confirm className={PRIMARY_CLASS} onClick={() => void handleConfirm()} disabled={busy}>
            {confirm}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
