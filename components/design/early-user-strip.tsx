"use client";

/**
 * The thin strip in the last week of an early user's free month (Phase 30, plan 30-07; D-12): which plan is free, the last
 * day it is, what keeping it costs them, and a way to the plans. It is on the pages they use, above the drawing and above
 * the rack.
 *
 * It keeps the failed-card strip's pattern (`card-failed-strip.tsx`): in the page's own flow and never over it, 36 dots
 * tall on one line, two lines and never three on a phone (width alone), put away for the rest of the visit by its cross,
 * and never printed. The two are never drawn together: the page hands this one nothing while a card is failing.
 *
 * **Who sees it is the server's answer.** `notice` is worked out from the caller's own account record
 * (`resolveEarlyStripNotice` in `lib/early-user-server.ts`), with the price in it; with none this draws nothing at all.
 * The browser adds two things only it knows: whether the strip was put away this visit, and which day it is where the
 * shaper is. So it draws once the page is awake.
 *
 * Every word is in `lib/billing/early-user-copy.ts`.
 */

import { XIcon } from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { EARLY_USER_COPY, type EarlyStripNotice } from "@/lib/billing/early-user-copy";
import { lastWholeDayText } from "@/lib/entitlements/founding";
import { readEarlyStripDismissal, shouldShowEarlyStrip, writeEarlyStripDismissal } from "@/lib/models/banner-dismissal";
import { PRICING_ROUTE } from "@/lib/pricing/pricing-route";

const COPY = EARLY_USER_COPY.strip;

/** Same-tab listeners, as the sign-in banner's: the browser's own `storage` event only reaches other tabs. */
const dismissalListeners = new Set<() => void>();

function subscribeToDismissal(onStoreChange: () => void) {
  dismissalListeners.add(onStoreChange);
  return () => dismissalListeners.delete(onStoreChange);
}

/** What the server draws, and the browser's first draw to match it: nothing yet. See the header. */
function getServerDismissed(): boolean {
  return true;
}

export function EarlyUserStrip({
  notice,
}: {
  /** The server's answer: when the free month ends and what the plan costs this early user, or null for nothing to say. */
  notice: EarlyStripNotice | null;
}) {
  const dismissed = useSyncExternalStore(subscribeToDismissal, readEarlyStripDismissal, getServerDismissed);
  if (!shouldShowEarlyStrip({ notice, dismissed })) return null;
  const day = notice === null ? null : lastWholeDayText(notice.freeMonthEnds);
  if (notice === null || day === null) return null;

  const handleDismiss = () => {
    writeEarlyStripDismissal();
    for (const listener of dismissalListeners) listener();
  };
  const [before, after] = COPY.sentence(day, notice.monthCents).split(day);

  return (
    <div
      data-print-hide
      data-early-user-strip
      className="flex flex-none items-center justify-center gap-4 bg-surf-canvas px-6 py-2 text-center max-shell:gap-0 max-shell:px-3 print:hidden"
    >
      {/* This sentence is the longest of the strips'. So the way to the plans is its last words, not a column of its own beside
          it, and on a phone the letters are a little smaller, by width alone: two lines and never three. */}
      <p className="min-w-0 text-balance text-sm text-surf-ink max-shell:text-[length:clamp(0.6875rem,3.1vw,0.875rem)]">
        <span data-early-user-strip-words>
          {before}
          {/* The day stays on one line where a phone gives the sentence a second. */}
          <span data-early-user-strip-day className="whitespace-nowrap">
            {day}
          </span>
          {after}
        </span>{" "}
        {/* A finger's 44 dots without a taller strip: the box overflows the line, as the cross's square does. */}
        <Link
          href={PRICING_ROUTE}
          data-early-user-strip-plans
          className="inline-flex items-center justify-center font-bold whitespace-nowrap text-surf-accent-ink underline-offset-4 outline-none hover:underline focus-visible:underline coarse:-my-3 coarse:h-11 coarse:min-w-11"
        >
          {COPY.seePlans}
        </Link>
      </p>
      {/* The sign-in banner's own square: 32 dots for a mouse, 44 for a finger, overflowing the row instead of stretching it. */}
      <button
        type="button"
        data-early-user-strip-dismiss
        aria-label={COPY.dismiss}
        onClick={handleDismiss}
        className="flex size-8 coarse:size-11 shrink-0 max-shell:-mr-3 -my-1.5 coarse:-my-3 items-center justify-center rounded-md text-surf-ink-muted transition-colors outline-none hover:text-surf-ink focus-visible:text-surf-ink"
      >
        <XIcon className="size-4" />
      </button>
    </div>
  );
}
