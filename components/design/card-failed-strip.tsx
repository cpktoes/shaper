"use client";

/**
 * The thin strip that says a shaper's card failed and by which day to fix it (Phase 29, plan 29-12; D-06). Stripe emails
 * them too, but an email is easy to miss; this is on the pages they use, the design pages and the rack, while the plan is
 * still kept for them. From day 14 the plan has stopped, the server hands the page nothing, and Your plan carries on.
 *
 * It keeps the full-rack strip's pattern (`rack-full-strip.tsx`): in the page's own flow above the drawing and never over
 * it, 36 dots tall on one line, put away for the rest of the visit by its cross, and never printed. On a phone the
 * sentence takes a second line rather than lose a word (width alone), never a third, and the day is never split across the two.
 *
 * **Who sees it is the server's answer.** `notice` is worked out from the caller's own account record
 * (`lib/billing/card-failed-server.ts`); with none this draws nothing at all. The browser adds two things only it knows:
 * whether the strip was put away this visit, and which day it is where the shaper is. So it draws once the page is awake,
 * never first with another place's day and never for a moment after it was put away.
 *
 * **Fix Card goes the way Your plan's Update Card goes** (`components/account/your-plan-page.tsx`): the server is asked
 * for the address of Stripe's own page (`openPortal`) and the browser leaves for it, with the page it is on for the way
 * back. Nothing here says who the shaper is or what they owe. It is dimmed from the press until the browser has left, and
 * a press that goes nowhere says so in the sentence's place, so the strip never grows.
 *
 * Every word is in `lib/billing/billing-copy.ts`: the card, the day and the plan, and nothing about boards.
 */

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { XIcon } from "lucide-react";
import { openPortal, type OpenPortalResult } from "@/app/actions/billing";
import { BILLING_COPY } from "@/lib/billing/billing-copy";
import { planLastDayText } from "@/lib/billing/plan-view";
import { readCardFailedStripDismissal, shouldShowCardFailedStrip, writeCardFailedStripDismissal } from "@/lib/models/banner-dismissal";

const COPY = BILLING_COPY.cardFailedStrip;
const REFUSALS = BILLING_COPY.yourPlan.refusals;

/** What the strip says for each answer to a press that sends the browser nowhere: Your plan's own words. */
const SAID: Record<Exclude<OpenPortalResult["kind"], "go">, string> = {
  "sign-in": REFUSALS.signedOut,
  "not-open": REFUSALS.notOpen,
  "no-plan": REFUSALS.noPlan,
  "try-again": REFUSALS.tryAgain,
};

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

export function CardFailedStrip({
  notice,
}: {
  /** The server's answer: the instant the plan stops and the plan's name, or null for nothing to say. */
  notice: { fixBy: string; name: string } | null;
}) {
  const dismissed = useSyncExternalStore(subscribeToDismissal, readCardFailedStripDismissal, getServerDismissed);
  const [waiting, setWaiting] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  // Held in a ref as well as on the button, so a second press before the button is redrawn dimmed starts nothing.
  const pressed = useRef(false);

  // Back from Stripe's page by the browser's own Back button, the page comes back just as it was left, with the button
  // still dimmed. Wake it.
  useEffect(() => {
    const cameBack = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      pressed.current = false;
      setWaiting(false);
    };
    window.addEventListener("pageshow", cameBack);
    return () => window.removeEventListener("pageshow", cameBack);
  }, []);

  if (notice === null || !shouldShowCardFailedStrip({ failed: true, dismissed })) return null;
  const day = planLastDayText(notice.fixBy);
  if (day === null) return null;

  const fixCard = async () => {
    if (pressed.current) return;
    pressed.current = true;
    setWaiting(true);
    setSaid(null);
    let result: OpenPortalResult;
    try {
      // The page the shaper is on, for the way back. The server matches it against its own list of the app's pages.
      result = await openPortal("card", window.location.pathname);
    } catch {
      result = { kind: "try-again" };
    }
    if (result.kind === "go") {
      // The button stays dimmed, and a press stays refused, while the browser leaves.
      window.location.assign(result.url);
      return;
    }
    pressed.current = false;
    setWaiting(false);
    setSaid(SAID[result.kind]);
  };

  const handleDismiss = () => {
    writeCardFailedStripDismissal();
    for (const listener of dismissalListeners) listener();
  };

  const [before, after] = COPY.sentence(notice.name, day).split(day);

  return (
    <div
      data-print-hide
      data-card-failed-strip
      className="flex flex-none items-center justify-center gap-4 bg-surf-canvas px-6 py-2 text-center max-shell:gap-0 max-shell:px-3 print:hidden"
    >
      <div className="flex min-w-0 items-center gap-2 max-shell:gap-3">
        {/* This sentence is longer than the full-rack strip's. On the narrowest phones it is drawn a little smaller, by width
            alone, so that it still takes two lines and not three; from about 412 dots it is the app's ordinary size. */}
        <p role="status" aria-live="polite" className="min-w-0 text-balance text-sm text-surf-ink max-shell:text-[length:clamp(0.75rem,3.4vw,0.875rem)]">
          {said ?? (
            <>
              {before}
              {/* The day stays on one line where a phone gives the sentence a second. */}
              <span className="whitespace-nowrap">{day}</span>
              {after}
            </>
          )}
        </p>
        {/* A finger's 44 dots without a taller strip: the box overflows the line, as the cross's square does. */}
        <button
          type="button"
          data-card-failed-fix
          disabled={waiting}
          onClick={() => void fixCard()}
          className="inline-flex shrink-0 cursor-pointer items-center justify-center text-sm font-bold whitespace-nowrap text-surf-accent-ink underline-offset-4 outline-none hover:underline focus-visible:underline disabled:cursor-not-allowed disabled:opacity-60 coarse:-my-3 coarse:h-11 coarse:min-w-11"
        >
          {COPY.fix}
        </button>
      </div>
      {/* The sign-in banner's own square: 32 dots for a mouse, 44 for a finger, overflowing the row instead of stretching
          it, so the strip stays 36 dots tall on one line. On a phone its square reaches the edge of the screen, which gives
          the sentence the room. */}
      <button
        type="button"
        data-card-failed-dismiss
        aria-label={COPY.dismiss}
        onClick={handleDismiss}
        className="flex size-8 coarse:size-11 shrink-0 max-shell:-mr-3 -my-1.5 coarse:-my-3 items-center justify-center rounded-md text-surf-ink-muted transition-colors outline-none hover:text-surf-ink focus-visible:text-surf-ink"
      >
        <XIcon className="size-4" />
      </button>
    </div>
  );
}
