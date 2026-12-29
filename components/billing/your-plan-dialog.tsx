"use client";

/**
 * The app's own window for the Your plan page (Phase 29, plan 29-05; D-03): the same page a shaper finds in the
 * account window beside Your data, opened from the pricing page's Manage Your Plan line and from the failed-card strip's
 * Fix Card (plan 29-12).
 *
 * It is only the window: the heading, room for the page, and Close. What it holds is handed in, so this file knows
 * nothing about a plan. The lock windows' panel and edge on the ordinary ground every other window stands on, as the
 * agreement window has: this one was asked for.
 *
 * Mounted beside what opens it and never inside a menu: a window inside a menu loses its typing and its keys to the
 * menu (the phone's sign-in box did, 2026-10-18). Never on paper: it can be open over a design page.
 */

import type { ReactNode, RefObject } from "react";
import { LOCK_EDGE } from "@/components/locks/plan-lock-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { BILLING_COPY } from "@/lib/billing/billing-copy";
import { cn } from "@/lib/utils";

export function YourPlanDialog({
  open,
  onOpenChange,
  finalFocus,
  children,
}: {
  open: boolean;
  /** Called with what asked for the change: `outside-press` is a press on the ground behind the window. */
  onOpenChange: (open: boolean, details: { reason: string }) => void;
  /** The button that opened the window, which has the focus again once it closes. Safari never focuses a pressed button. */
  finalFocus?: RefObject<HTMLElement | null>;
  children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-your-plan-dialog
        showCloseButton={false}
        finalFocus={finalFocus}
        overlay={{ className: "print:hidden" }}
        className={cn("max-h-[85dvh] overflow-y-auto bg-surf-panel text-surf-ink sm:max-w-md print:hidden", LOCK_EDGE)}
      >
        <DialogTitle className="leading-snug text-surf-ink">{BILLING_COPY.yourPlan.label}</DialogTitle>
        {children}
        <div className="flex justify-end">
          <DialogClose render={<Button type="button" variant="outline" data-lock-exempt data-your-plan-close />}>{BILLING_COPY.yourPlan.close}</DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
