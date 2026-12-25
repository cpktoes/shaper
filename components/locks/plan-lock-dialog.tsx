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
 * Every word comes from `lock-copy.ts`. The plotter roll's width in the One Long Sheet's sentence follows the shaper's
 * own system. This file reads nothing of the board and writes nothing.
 */

import Link from "next/link";
import { useRef } from "react";
import { LOCK_COPY, lockWindowWords, type LockSubject } from "@/components/locks/lock-copy";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useUnits } from "@/components/units-provider";
import { formatMark } from "@/lib/geometry/measure-display";
import { LONG_SHEET_ROLL_WIDTH_MM } from "@/lib/geometry/template";
import { PRICING_ROUTE } from "@/lib/pricing/pricing-route";
import { cn } from "@/lib/utils";

/** The app's primary button, in the accent colour (the Board file preview's Save and Open as a Board wear the same). */
const SEE_PLANS_CLASS = "border-surf-on-accent bg-surf-accent text-surf-on-accent hover:bg-surf-accent/85 hover:text-surf-on-accent";

export interface PlanLockDialogProps {
  /** Which locked thing was pressed: picks the window's title and sentence. */
  subject: LockSubject;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PlanLockDialog({ subject, open, onOpenChange }: PlanLockDialogProps) {
  const { system } = useUnits();
  const notNowRef = useRef<HTMLButtonElement>(null);
  const words = lockWindowWords(subject, formatMark(LONG_SHEET_ROLL_WIDTH_MM, system));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-plan-lock={subject}
        showCloseButton={false}
        // Focus starts on Not Now (D-07): Enter or Space on a window nobody asked for closes it, and never leaves the page.
        initialFocus={notNowRef}
        className="max-h-[85dvh] overflow-y-auto border-surf-line-faint bg-surf-panel text-surf-ink sm:max-w-sm"
      >
        <DialogHeader>
          <DialogTitle data-plan-lock-title className="leading-snug text-surf-ink">
            {words.title}
          </DialogTitle>
          <DialogDescription data-plan-lock-body className="text-surf-ink">
            {words.body}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <DialogClose render={<Button ref={notNowRef} type="button" variant="outline" data-lock-exempt data-plan-lock-not-now />}>
            {LOCK_COPY.notNow}
          </DialogClose>
          <Link
            href={PRICING_ROUTE}
            data-plan-lock-see-plans
            onClick={() => onOpenChange(false)}
            className={cn(buttonVariants({ variant: "outline" }), SEE_PLANS_CLASS)}
          >
            {LOCK_COPY.seePlans}
          </Link>
        </div>
      </DialogContent>
    </Dialog>
  );
}
