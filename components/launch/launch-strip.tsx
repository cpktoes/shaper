"use client";

/**
 * The note on the site until launch day (Phase 31, plan 31-07; D-05, D-06, D-12): one thin strip that says when paid
 * plans start and that every board stays, with What Changes, which opens the small window (`what-changes-window.tsx`).
 * It is the notice in the app that the terms and the privacy page promise before a change.
 *
 * It keeps the failed-card strip's pattern (`components/design/card-failed-strip.tsx`): in the page's own flow above the
 * rack or the drawing and never over it, 36 dots tall on one line, two lines and never three on a phone (width alone),
 * controls a finger's 44 dots (pointer alone), and never printed. Unlike that one, its cross puts it away for good on
 * this device, until launch day moves or passes with plans still off (`lib/launch/strip-dismissal.ts`).
 *
 * **What it says is the server's answer.** `notice` is worked out from the launch day's one setting
 * (`lib/launch-day-server.ts`): nothing with no launch day and nothing once plans are on, so the strip goes by itself on
 * launch day. Once the day has passed with plans still off, its words name no day. The three older strips need plans on
 * and this one needs them not on, so they are never drawn together.
 *
 * **Who reads what** is the server's word too (`signedIn`), never Clerk's in the browser. A signed-in shaper has the
 * strip everywhere it stands, drawn once the page is awake, so it never shows for a moment after it was put away. A
 * visitor has one line with a link to the plans, on the home page only; on the design pages the sign-in banner speaks to
 * them. That line has no cross.
 *
 * Every word is in `lib/launch/launch-copy.ts`, held to the founder's words page.
 */

import { XIcon } from "lucide-react";
import Link from "next/link";
import { useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useEntitlements } from "@/components/entitlements-provider";
import { WhatChangesWindow } from "@/components/launch/what-changes-window";
import { LAUNCH_COPY } from "@/lib/launch/launch-copy";
import type { LaunchNotice } from "@/lib/launch/launch-day";
import { closeLaunchNote, launchNoteClosed, launchNoteMark } from "@/lib/launch/strip-dismissal";
import { PRICING_ROUTE } from "@/lib/pricing/pricing-route";

const COPY = LAUNCH_COPY.strip;

/** The strips' own band: the ground, the room round the line, and never on paper. */
const BAND = "flex flex-none items-center justify-center gap-4 bg-surf-canvas px-6 py-2 text-center max-shell:gap-0 max-shell:px-3 print:hidden";
/** A text control in the line. A finger's 44 dots without a taller strip: the box overflows the line. */
const CONTROL =
  "inline-flex shrink-0 cursor-pointer items-center justify-center font-bold whitespace-nowrap text-surf-accent-ink underline-offset-4 outline-none hover:underline focus-visible:underline coarse:-my-3 coarse:h-11 coarse:min-w-11";

/** How soon after opening a press behind the window still counts as the second half of a double press. */
const DOUBLE_PRESS_MS = 500;

/** The mark is read again whenever the strip is drawn; nothing else on the page changes it. */
const subscribeToNothing = () => () => {};
/** What the server draws, and the browser's first draw to match it: nothing yet. See the header. */
const closedOnTheServer = () => true;

export function LaunchStrip({
  notice,
  newTermsDay,
  newPrivacyDay,
  place,
}: {
  /** The server's answer: what the site may say about launch day on this visit. */
  notice: LaunchNotice;
  /** The day the terms page says the new terms apply, already written out, or null while it says none. */
  newTermsDay: string | null;
  /** The day the privacy page says a new policy takes effect, already written out, or null while it says none. */
  newPrivacyDay: string | null;
  /** Where it stands. A visitor's line is for the home page only. */
  place: "home" | "design";
}) {
  const { signedIn } = useEntitlements();
  if (notice.kind === "none") return null;
  if (signedIn) return <ShaperStrip notice={notice} newTermsDay={newTermsDay} newPrivacyDay={newPrivacyDay} />;
  return place === "home" ? <VisitorStrip notice={notice} /> : null;
}

type Shown = Exclude<LaunchNotice, { kind: "none" }>;

/** A sentence with its launch day, if it names one, kept on one line where a phone gives the sentence a second. */
function sentenceOf(notice: Shown, sentence: string | null): ReactNode {
  if (sentence === null || notice.kind !== "dated") return sentence;
  if (!sentence.includes(notice.dates.launchDay)) return sentence;
  const [before, after] = sentence.split(notice.dates.launchDay);
  return (
    <>
      {before}
      <span data-launch-strip-day className="whitespace-nowrap">
        {notice.dates.launchDay}
      </span>
      {after}
    </>
  );
}

function ShaperStrip({ notice, newTermsDay, newPrivacyDay }: { notice: Shown; newTermsDay: string | null; newPrivacyDay: string | null }) {
  const onThisDevice = useSyncExternalStore(subscribeToNothing, () => launchNoteClosed(notice), closedOnTheServer);
  // Remembered here as well, so the cross works for as long as the page is open where a browser blocks storage.
  const [closedFor, setClosedFor] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const openedAt = useRef(0);
  const opener = useRef<HTMLButtonElement | null>(null);

  if (onThisDevice || closedFor === launchNoteMark(notice)) return null;

  const show = () => {
    openedAt.current = performance.now();
    setOpen(true);
  };
  // The second half of a double press lands behind the window that the first half opened, and must not shut it.
  const change = (next: boolean, { reason }: { reason: string }) => {
    if (!next && reason === "outside-press" && performance.now() - openedAt.current < DOUBLE_PRESS_MS) return;
    setOpen(next);
  };
  const putAway = () => {
    closeLaunchNote(notice);
    setClosedFor(launchNoteMark(notice));
  };

  return (
    <>
      <div data-print-hide data-launch-strip="shaper" className={BAND}>
        <div className="flex min-w-0 items-center gap-2 max-shell:gap-3">
          <p data-launch-strip-words className="min-w-0 text-balance text-sm text-surf-ink max-shell:text-[length:clamp(0.6875rem,3.2vw,0.875rem)]">
            {sentenceOf(notice, COPY.shaper(notice))}
          </p>
          <button ref={opener} type="button" data-launch-strip-changes onClick={show} className={`${CONTROL} text-sm`}>
            {COPY.button}
          </button>
        </div>
        {/* The sign-in banner's own square: 32 dots for a mouse, 44 for a finger, overflowing the row instead of stretching it. */}
        <button
          type="button"
          data-launch-strip-close
          aria-label={COPY.close}
          onClick={putAway}
          className="flex size-8 coarse:size-11 shrink-0 max-shell:-mr-3 -my-1.5 coarse:-my-3 items-center justify-center rounded-md text-surf-ink-muted transition-colors outline-none hover:text-surf-ink focus-visible:text-surf-ink"
        >
          <XIcon className="size-4" />
        </button>
      </div>
      {/* Beside the strip and never inside a menu, which would take its keys. */}
      <WhatChangesWindow notice={notice} newTermsDay={newTermsDay} newPrivacyDay={newPrivacyDay} open={open} onOpenChange={change} finalFocus={opener} />
    </>
  );
}

function VisitorStrip({ notice }: { notice: Shown }) {
  return (
    <div data-print-hide data-launch-strip="visitor" className={BAND}>
      {/* The longest of the lines, so its link is its last words, and on a phone the letters are a little smaller, by width
          alone: two lines and never three. The early user's strip does the same. */}
      <p className="min-w-0 text-balance text-sm text-surf-ink max-shell:text-[length:clamp(0.6875rem,3.1vw,0.875rem)]">
        <span data-launch-strip-words>{sentenceOf(notice, COPY.visitor(notice))}</span>{" "}
        <Link href={PRICING_ROUTE} data-launch-strip-plans className={CONTROL}>
          {COPY.visitorLink}
        </Link>
      </p>
    </div>
  );
}
