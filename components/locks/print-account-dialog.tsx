"use client";

/**
 * The small window a visitor gets at Print once charging starts (Phase 27, D-12, D-19). Printing what the free plan
 * includes stays free, and it takes an account: "Printing is free with an account", one line, and two buttons, Sign In
 * and Sign Up. Nothing is locked here and no plan is named, so the window carries no padlock and no price.
 *
 * Both buttons open the app's one sign-in card (`SignInDialog`), each under its own heading. The card is rendered
 * inside this window, never beside it: a window inside a window closes on its own and gives focus back to the one
 * under it, while two windows side by side would fight over Escape and focus.
 *
 * The window closes itself once the server says the shaper is signed in, and it prints nothing by itself. A phone
 * blocks a tab that a tap did not open, so the shaper presses Print again, and that press prints.
 *
 * Whoever opens it renders it, in its own part of the page, like the lock window. A screen opens it at the top of its
 * print handler when `usePrintNeedsAccount()` is true, before it opens a tab or makes a file. With the plans switched
 * off, or in the time before charging starts, that is never true, so this window is never seen on the live site today.
 *
 * Every word comes from `lock-copy.ts`. This file reads nothing of the board and writes nothing.
 */

import { useEffect, useRef, useState } from "react";
import { SignInDialog, type SignInStart } from "@/components/auth/sign-in-dialog";
import { useEntitlements } from "@/components/entitlements-provider";
import { LOCK_COPY } from "@/components/locks/lock-copy";
import { CARD_OVER_LOCK, LOCK_EDGE, LOCK_OVERLAY } from "@/components/locks/plan-lock-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/** The app's primary button, in the accent colour, on the shared button's default look like the lock window's See Plans. */
const SIGN_UP_CLASS = "border-surf-on-accent bg-surf-accent text-surf-on-accent hover:bg-surf-accent/85 hover:text-surf-on-accent";

export interface PrintAccountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PrintAccountDialog({ open, onOpenChange }: PrintAccountDialogProps) {
  const { signedIn } = useEntitlements();
  const signInRef = useRef<HTMLButtonElement>(null);
  const [cardOpen, setCardOpen] = useState(false);
  // Which button opened the card. Kept after the card closes, so its heading does not change while it fades out.
  const [start, setStart] = useState<SignInStart>("sign-in");

  // Signed in: there is nothing left to ask. The shaper presses Print again, and that press prints.
  useEffect(() => {
    if (open && signedIn) onOpenChange(false);
  }, [open, signedIn, onOpenChange]);

  const openCard = (which: SignInStart) => {
    setStart(which);
    setCardOpen(true);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-print-account
        overlay={LOCK_OVERLAY}
        // Focus starts on Sign In (D-12): most shapers who print already have an account.
        initialFocus={signInRef}
        className={cn("max-h-[85dvh] overflow-y-auto bg-surf-panel text-surf-ink sm:max-w-sm", LOCK_EDGE)}
      >
        <DialogHeader>
          {/* Room on the right for the window's own close button, so a long title never runs under it. */}
          <DialogTitle data-print-account-title className="pr-8 leading-snug text-surf-ink coarse:pr-10">
            {LOCK_COPY.print.title}
          </DialogTitle>
          <DialogDescription data-print-account-body className="text-surf-ink">
            {LOCK_COPY.print.body}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button ref={signInRef} type="button" variant="outline" data-lock-exempt data-print-account-sign-in onClick={() => openCard("sign-in")}>
            {LOCK_COPY.print.signIn}
          </Button>
          <Button type="button" data-lock-exempt data-print-account-sign-up onClick={() => openCard("sign-up")} className={SIGN_UP_CLASS}>
            {LOCK_COPY.print.signUp}
          </Button>
        </div>
        <SignInDialog
          open={cardOpen}
          onOpenChange={setCardOpen}
          title={start === "sign-up" ? LOCK_COPY.print.signUpHeading : LOCK_COPY.print.signInHeading}
          start={start}
          overWindow={CARD_OVER_LOCK}
          refreshOnSignIn
          onSeePricing={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
