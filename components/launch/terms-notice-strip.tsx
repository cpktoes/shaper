"use client";

/**
 * The notice of the new terms (Phase 32, plan 32-03; D-10): one thin line on the home page and the design pages that says
 * from which day the new terms apply, with a link to read them. The terms promise 14 days' notice before new ones take
 * effect. No launch email is sent, so this line is that notice, and it stands whatever other strip is there.
 *
 * **Who sees it, and until when, is the server's answer** (`resolveTermsNotice` in `lib/launch-day-server.ts`): everyone
 * signed in, from the day the new page goes up until the day its terms reach the accounts that were here before it. Both
 * days are read from the Terms page. With no answer this draws nothing, so it goes by itself.
 *
 * It keeps the launch strip's shape (`launch-strip.tsx`): in the page's own flow above the rack or the drawing and never
 * over it, 36 dots tall on one line, two lines and never three on a phone (width alone), controls a finger's 44 dots
 * (pointer alone), and never printed. **Its cross puts it away for the visit only**, so it is back at the next one until
 * the day comes (`lib/launch/strip-dismissal.ts`). It is drawn once the page is awake, so it never shows for a moment
 * after it was put away.
 *
 * Every word is in `lib/launch/terms-notice-copy.ts`, held to the founder's words page.
 */

import { XIcon } from "lucide-react";
import Link from "next/link";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { closeTermsNotice, termsNoticeClosed } from "@/lib/launch/strip-dismissal";
import type { TermsNotice } from "@/lib/launch/terms-notice";
import { TERMS_NOTICE_COPY } from "@/lib/launch/terms-notice-copy";
import { TERMS_ROUTE } from "@/lib/legal/documents";

/** The mark is read again whenever the strip is drawn; nothing else on the page changes it. */
const subscribeToNothing = () => () => {};
/** What the server draws, and the browser's first draw to match it: nothing yet. See the header. */
const closedOnTheServer = () => true;

/** The sentence with each of its two days kept on one line where a phone gives the sentence a second. */
function sentenceOf(notice: TermsNotice): ReactNode {
  const days = [notice.noticeDay, notice.newTermsDay];
  return TERMS_NOTICE_COPY.sentence(notice)
    .split(new RegExp(`(${days.join("|")})`))
    .map((part, at) =>
      days.includes(part) ? (
        <span key={at} data-terms-notice-day className="whitespace-nowrap">
          {part}
        </span>
      ) : (
        part
      ),
    );
}

export function TermsNoticeStrip({ notice }: { /** The server's answer, or null for nothing to say. */ notice: TermsNotice | null }) {
  return notice === null ? null : <Strip notice={notice} />;
}

function Strip({ notice }: { notice: TermsNotice }) {
  const thisVisit = useSyncExternalStore(subscribeToNothing, () => termsNoticeClosed(notice.until), closedOnTheServer);
  // Remembered here as well, so the cross works for as long as the page is open where a browser blocks storage.
  const [closedFor, setClosedFor] = useState<string | null>(null);
  if (thisVisit || closedFor === notice.until) return null;

  const putAway = () => {
    closeTermsNotice(notice.until);
    setClosedFor(notice.until);
  };

  return (
    <div
      data-print-hide
      data-terms-notice
      className="flex flex-none items-center justify-center gap-4 bg-surf-canvas px-6 py-2 text-center max-shell:gap-0 max-shell:px-3 print:hidden"
    >
      {/* The link is the line's last words, as the visitor's launch strip has it, and on a phone the letters are a little
          smaller, by width alone: two lines and never three. */}
      <p className="min-w-0 text-balance text-sm text-surf-ink max-shell:text-[length:clamp(0.6875rem,3.1vw,0.875rem)]">
        <span data-terms-notice-words>{sentenceOf(notice)}</span>{" "}
        <Link
          href={TERMS_ROUTE}
          data-terms-notice-link
          className="inline-flex shrink-0 cursor-pointer items-center justify-center font-bold whitespace-nowrap text-surf-accent-ink underline-offset-4 outline-none hover:underline focus-visible:underline coarse:-my-3 coarse:h-11 coarse:min-w-11"
        >
          {TERMS_NOTICE_COPY.link}
        </Link>
      </p>
      {/* The other strips' own square: 32 dots for a mouse, 44 for a finger, overflowing the row instead of stretching it. */}
      <button
        type="button"
        data-terms-notice-close
        aria-label={TERMS_NOTICE_COPY.close}
        onClick={putAway}
        className="flex size-8 coarse:size-11 shrink-0 max-shell:-mr-3 -my-1.5 coarse:-my-3 items-center justify-center rounded-md text-surf-ink-muted transition-colors outline-none hover:text-surf-ink focus-visible:text-surf-ink"
      >
        <XIcon className="size-4" />
      </button>
    </div>
  );
}
