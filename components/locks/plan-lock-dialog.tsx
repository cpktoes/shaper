"use client";

/**
 * The small window a locked control opens (Phase 27, D-07; BILL-07). One sentence on what the control does, which tier
 * has it and what that tier costs, with two ways out: Not Now, which closes the window, and See Plans, which goes to
 * the pricing page. A press on a locked control never goes to the pricing page directly, and the open board is
 * untouched either way.
 *
 * Whoever opens it renders it, inside its own part of the page (a locked button in a popup renders this inside that
 * popup). It is never mounted once for the whole app: two windows side by side would fight over Escape and focus,
 * while a window inside a window closes on its own and leaves the one under it open.
 *
 * See Plans is a link the app follows without reloading, so the board on the screen, its undo history and a traced
 * photo are all still there when the shaper comes back.
 *
 * A visitor also gets one line under the words (D-11): "Already have a plan?" and a text button, Sign in, which opens
 * the app's one sign-in card inside this window, over a dimmed ground of its own. A signed-in shaper never sees the
 * line. If the visitor signs in while the window is open it closes itself: the page then knows their plan, and the
 * control is open or still padlocked on its own account. Whether the shaper is signed in is the server's own word
 * (`useEntitlements().signedIn`), never asked of Clerk here.
 *
 * Every word comes from `lock-copy.ts`. The plotter roll's width in the One Long Sheet's sentence follows the shaper's
 * own system. This file reads nothing of the board and writes nothing.
 */

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { SignInDialog } from "@/components/auth/sign-in-dialog";
import { useEntitlements } from "@/components/entitlements-provider";
import { LOCK_COPY, lockWindowWords, type LockSubject } from "@/components/locks/lock-copy";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useUnits } from "@/components/units-provider";
import { formatMark } from "@/lib/geometry/measure-display";
import { LONG_SHEET_ROLL_WIDTH_MM } from "@/lib/geometry/template";
import { PRICING_ROUTE } from "@/lib/pricing/pricing-route";
import { cn } from "@/lib/utils";

/**
 * The app's primary button, in the accent colour. Built on the shared button's default look, not its outline one, whose
 * own dark-theme fill would paint over the accent and leave the button grey.
 */
const SEE_PLANS_CLASS = "border-surf-on-accent bg-surf-accent text-surf-on-accent hover:bg-surf-accent/85 hover:text-surf-on-accent";

/**
 * The ground behind a lock window: black at half strength, drawn even when the window opens inside another one, so the
 * window beneath steps back. The print window wears the same.
 */
export const LOCK_OVERLAY = { forceRender: true, className: "bg-black/50" };
/** A lock window's own edge, in the stronger line colour, so it can be seen in the dark themes too. */
export const LOCK_EDGE = "ring-surf-line";
/**
 * The sign-in card a small window opens over itself: the same edge, on a ground drawn the same way but half as dark. It
 * is the second dimmed ground on the screen, and at the first one's strength the page behind went black in the dark
 * themes. The print window passes it too.
 */
export const CARD_OVER_LOCK = { ground: { ...LOCK_OVERLAY, className: "bg-black/25" }, edge: LOCK_EDGE };

export interface PlanLockDialogProps {
  /** Which locked thing was pressed: picks the window's title and sentence. */
  subject: LockSubject;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * Also told when the shaper leaves for the pricing page (See Plans, or the link under the sign-in card), for a pop-up
   * under this window that would otherwise cover it.
   */
  onSeePlans?: () => void;
}

export function PlanLockDialog({ subject, open, onOpenChange, onSeePlans }: PlanLockDialogProps) {
  const { system } = useUnits();
  const { signedIn } = useEntitlements();
  const notNowRef = useRef<HTMLButtonElement>(null);
  const [signInOpen, setSignInOpen] = useState(false);
  const words = lockWindowWords(subject, formatMark(LONG_SHEET_ROLL_WIDTH_MM, system));

  // A visitor who signs in while the window is open: it closes itself. Only that turn, from signed out to signed in,
  // closes it; a shaper who was signed in all along opened this window on purpose and keeps it.
  const wasSignedIn = useRef(signedIn);
  useEffect(() => {
    const justSignedIn = signedIn && !wasSignedIn.current;
    wasSignedIn.current = signedIn;
    if (open && justSignedIn) onOpenChange(false);
  }, [open, signedIn, onOpenChange]);

  const leaveForPricing = () => {
    onOpenChange(false);
    onSeePlans?.();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-plan-lock={subject}
        showCloseButton={false}
        overlay={LOCK_OVERLAY}
        // Focus starts on Not Now (D-07): Enter or Space on a window nobody asked for closes it, and never leaves the page.
        initialFocus={notNowRef}
        className={cn("max-h-[85dvh] overflow-y-auto bg-surf-panel text-surf-ink sm:max-w-sm", LOCK_EDGE)}
      >
        <DialogHeader>
          <DialogTitle data-plan-lock-title className="leading-snug text-surf-ink">
            {words.title}
          </DialogTitle>
          <DialogDescription data-plan-lock-body className="text-surf-ink">
            {words.body}
          </DialogDescription>
          {!signedIn && (
            <p data-plan-lock-visitor className="text-sm text-surf-ink-muted">
              {LOCK_COPY.visitor.question}{" "}
              <button
                type="button"
                data-lock-exempt
                data-plan-lock-sign-in
                // Safari gives focus to a button only if it has a tab index: with it, closing the card comes back here.
                tabIndex={0}
                onClick={() => setSignInOpen(true)}
                // A text button in the line: 44 dots tall for a finger, with no change to the line a mouse sees.
                className="cursor-pointer rounded-sm font-bold text-surf-accent-ink underline-offset-4 hover:underline focus-ring-accent coarse:inline-flex coarse:min-h-11 coarse:items-center"
              >
                {LOCK_COPY.visitor.signIn}
              </button>
            </p>
          )}
        </DialogHeader>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <DialogClose render={<Button ref={notNowRef} type="button" variant="outline" data-lock-exempt data-plan-lock-not-now />}>
            {LOCK_COPY.notNow}
          </DialogClose>
          <Link
            href={PRICING_ROUTE}
            data-plan-lock-see-plans
            onClick={leaveForPricing}
            className={cn(buttonVariants(), SEE_PLANS_CLASS)}
          >
            {LOCK_COPY.seePlans}
          </Link>
        </div>
        {!signedIn && (
          <SignInDialog
            open={signInOpen}
            onOpenChange={setSignInOpen}
            title={LOCK_COPY.visitor.signInHeading}
            overWindow={CARD_OVER_LOCK}
            refreshOnSignIn
            onSeePricing={leaveForPricing}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
