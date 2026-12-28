"use client";

/**
 * The thin strip at the top of the design pages that says the rack is full (Phase 28, D-01): a shaper whose plan has no
 * room for another board can still open and shape any board, and this tells them before they press Save. It shows for a
 * board that has never been saved, and never while a saved board is open, because saving over that one still works.
 *
 * It keeps the sign-in banner's pattern (`components/auth/sign-in-banner.tsx`): in the page's own flow above the drawing
 * and never over it, 36 dots tall on one line, put away for the rest of the visit by its cross, and never printed. The two
 * can't be seen together, because the banner is for a visitor and this is for a signed-in shaper. On a phone the sentence
 * takes a second line rather than lose a word, and the gaps around it are slimmer (width alone, like the rest of the
 * phone's chrome).
 *
 * Whether it shows is `shouldShowRackFullStrip` (`lib/models/banner-dismissal.ts`) and every word is `stripWords`
 * (`components/limits/limit-copy.ts`). The count it reads is the page's one known count. This strip asks for it once for a
 * never-saved board as the page loads, whether or not it has been put away, because Save reads the same count to say the
 * rack is full before it asks for a name (D-14). With no limit in force it asks nothing and draws nothing.
 */

import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";
import { XIcon } from "lucide-react";
import { useDesign } from "@/components/design/design-store";
import { useEntitlements } from "@/components/entitlements-provider";
import { looksFull } from "@/components/limits/board-count";
import { useBoardLimit } from "@/components/limits/board-limit-provider";
import { LIMIT_COPY, stripWords } from "@/components/limits/limit-copy";
import { limitsInForce, nextTierOf, roomOf } from "@/lib/entitlements/board-limits";
import { readRackFullStripDismissal, shouldShowRackFullStrip, writeRackFullStripDismissal } from "@/lib/models/banner-dismissal";
import { PRICING_ROUTE } from "@/lib/pricing/pricing-route";

/** Same-tab listeners, as the sign-in banner's: the browser's own `storage` event only reaches other tabs. */
const dismissalListeners = new Set<() => void>();

function subscribeToDismissal(onStoreChange: () => void) {
  dismissalListeners.add(onStoreChange);
  return () => dismissalListeners.delete(onStoreChange);
}

/** Must match what the server rendered: it cannot see sessionStorage, so not dismissed. */
function getServerDismissed(): boolean {
  return false;
}

export function RackFullStrip() {
  const entitlements = useEntitlements();
  const { modelId } = useDesign();
  const { count, askCountOnLoad } = useBoardLimit();
  const dismissed = useSyncExternalStore(subscribeToDismissal, readRackFullStripDismissal, getServerDismissed);

  const limits = limitsInForce(entitlements);
  const neverSaved = modelId === null;
  const asking = limits !== null && entitlements.signedIn && neverSaved;
  useEffect(() => {
    // Nothing to cancel: the answer lands in the page's known count, and a strip that has gone simply never reads it.
    if (asking) void askCountOnLoad();
  }, [asking, askCountOnLoad]);

  const show = shouldShowRackFullStrip({
    limited: limits !== null,
    signedIn: entitlements.signedIn,
    neverSaved,
    full: looksFull(limits, count),
    dismissed,
  });
  if (!show || limits === null || count === null) return null;

  const words = stripWords(roomOf(entitlements.tier, limits, count));

  const handleDismiss = () => {
    writeRackFullStripDismissal();
    for (const listener of dismissalListeners) listener();
  };

  return (
    <div
      data-print-hide
      data-rack-full-strip
      className="flex flex-none items-center justify-center gap-4 bg-surf-canvas px-6 py-2 text-center max-shell:gap-2 max-shell:px-3 print:hidden"
    >
      <div className="flex min-w-0 items-center gap-2 max-shell:gap-3">
        <p className="min-w-0 text-balance text-sm text-surf-ink">
          {/* "3 of 3" stays on one line where a phone gives the sentence a second. */}
          {words.text.split(/(\d+ of \d+)/).map((part, i) =>
            i % 2 === 1 ? (
              <span key={i} className="whitespace-nowrap">
                {part}
              </span>
            ) : (
              part
            ),
          )}
        </p>
        {nextTierOf(entitlements.tier) !== null && (
          // A finger's 44 dots without a taller strip: the box overflows the line, as the cross's square does.
          <Link
            href={PRICING_ROUTE}
            data-rack-full-see-plans
            className="inline-flex shrink-0 items-center text-sm font-bold whitespace-nowrap text-surf-accent-ink underline-offset-4 outline-none hover:underline focus-visible:underline coarse:-my-3 coarse:h-11"
          >
            {LIMIT_COPY.seePlans}
          </Link>
        )}
      </div>
      {/* The sign-in banner's own square: 32 dots for a mouse, 44 for a finger, overflowing the row instead of stretching
          it, so the strip stays 36 dots tall on one line. */}
      <button
        type="button"
        data-rack-full-dismiss
        aria-label={words.dismissLabel}
        onClick={handleDismiss}
        className="flex size-8 coarse:size-11 shrink-0 -my-1.5 coarse:-my-3 items-center justify-center rounded-md text-surf-ink-muted transition-colors outline-none hover:text-surf-ink focus-visible:text-surf-ink"
      >
        <XIcon className="size-4" />
      </button>
    </div>
  );
}
