"use client";

/**
 * What the launch strip's button opens (Phase 31, plan 31-07; D-05, D-06, D-12): what changes when plans start, in seven
 * short lines at most, three links, and Close. With the strip it is the notice in the app that the terms and the privacy
 * page promise before a change.
 *
 * The Your plan window's shape (`components/billing/your-plan-dialog.tsx`): the lock windows' panel and edge on the
 * ordinary ground, never taller than the screen, scrolling inside itself when it must, and never on paper. (The ground
 * behind it is every other window's, untouched: `components/locks/locks-source.test.ts` names the few that may ask for
 * anything of their own there.) It starts at its top: the focus goes to the title, because the first thing that can be pressed is a link under the last line, and on
 * a short screen the window would open scrolled down to it. On a narrow screen (width alone) its parts stand closer
 * together, so on an upright iPhone with Safari's bars showing it is whole without scrolling, Close included, until the
 * lines about the new terms and the new Privacy Policy are drawn. With them it is taller than that, and it scrolls.
 *
 * The line about the new terms is drawn only when a day is handed in, and that day is the terms page's own
 * (`resolveNewTermsDay` in `lib/launch-day-server.ts`). Until that page carries one there is no such line. The line about the
 * new Privacy Policy follows it by the same rule, with the privacy page's own day (`resolveNewPrivacyDay`).
 *
 * Every word is in `lib/launch/launch-copy.ts`, held to the founder's words page.
 */

import Link from "next/link";
import { useRef, type RefObject } from "react";
import { LOCK_EDGE } from "@/components/locks/plan-lock-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { TIER_NAMES } from "@/lib/entitlements/tier-table";
import { LAUNCH_COPY } from "@/lib/launch/launch-copy";
import type { LaunchNotice } from "@/lib/launch/launch-day";
import { TERMS_ROUTE } from "@/lib/legal/documents";
import { PRICING_ROUTE } from "@/lib/pricing/pricing-route";
import { PRIVACY_ROUTE } from "@/lib/privacy/copy";
import { cn } from "@/lib/utils";

const COPY = LAUNCH_COPY.window;

/** The three links, in the words page's order. */
const LINKS = [
  { href: PRICING_ROUTE, words: COPY.links.pricing },
  { href: TERMS_ROUTE, words: COPY.links.terms },
  { href: PRIVACY_ROUTE, words: COPY.links.privacy },
] as const;

export function WhatChangesWindow({
  notice,
  newTermsDay,
  newPrivacyDay,
  open,
  onOpenChange,
  finalFocus,
}: {
  notice: LaunchNotice;
  /** The day the terms page says the new terms apply, already written out, or null for no such line. */
  newTermsDay: string | null;
  /** The day the privacy page says a new policy takes effect, already written out, or null for no such line. */
  newPrivacyDay: string | null;
  open: boolean;
  /** Called with what asked for the change: `outside-press` is a press on the ground behind the window. */
  onOpenChange: (open: boolean, details: { reason: string }) => void;
  /** The button that opened the window, which has the focus again once it closes. Safari never focuses a pressed button. */
  finalFocus: RefObject<HTMLElement | null>;
}) {
  const title = useRef<HTMLHeadingElement | null>(null);
  const lines = [
    COPY.freeMonth(notice, TIER_NAMES),
    COPY.needsHigh(notice, TIER_NAMES),
    COPY.needsLow(notice, TIER_NAMES),
    COPY.halfPrice(notice),
    COPY.newTerms(newTermsDay),
    COPY.newPrivacy(newPrivacyDay),
    COPY.email,
  ].filter((line) => line !== null);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-print-hide
        data-launch-window
        showCloseButton={false}
        initialFocus={title}
        finalFocus={finalFocus}
        className={cn("max-h-[85dvh] max-shell:gap-2 overflow-y-auto bg-surf-panel text-surf-ink sm:max-w-md print:hidden", LOCK_EDGE)}
      >
        <DialogTitle ref={title} tabIndex={-1} className="leading-snug text-surf-ink outline-none">
          {COPY.title(notice)}
        </DialogTitle>
        <div className="flex flex-col gap-2.5 max-shell:gap-1.5 leading-normal">
          {lines.map((line) => (
            <p key={line} data-launch-window-line>
              {line}
            </p>
          ))}
        </div>
        <ul className="flex flex-col items-start gap-1.5 coarse:gap-0">
          {LINKS.map(({ href, words }) => (
            <li key={href}>
              <Link
                href={href}
                data-launch-window-link
                // The window closes as the page it covers is left.
                onClick={() => onOpenChange(false, { reason: "link" })}
                className="focus-ring-accent rounded-sm font-bold text-surf-accent-ink underline-offset-4 hover:underline coarse:inline-flex coarse:min-h-11 coarse:items-center"
              >
                {words}
              </Link>
            </li>
          ))}
        </ul>
        <div className="flex justify-end">
          <DialogClose render={<Button type="button" variant="outline" data-lock-exempt data-launch-window-close />}>{COPY.close}</DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
