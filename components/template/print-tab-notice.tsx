"use client";

/**
 * The Print strip in the app's own tab (quick 261219-x69; the founder, 2026-12-19: "Add a visible print button too").
 *
 * What the shaper sees: in Safari on a Mac, once a printout's PDF has opened in its own tab, the app's tab shows a strip
 * right under the top bar reading "Your printout is open in another tab." with a Print button (asks that tab to print
 * again), a Show Tab button (brings that tab to the front) and a cross (hides the strip and leaves the PDF open). The strip
 * goes by itself about a second after the PDF's tab is closed.
 *
 * Why in the app's tab and not the PDF's: Safari's own PDF viewer has no Print button, and wrapping the PDF in a page of the
 * app's own makes Safari print a grey box (quick 261218-vwe). So the button lives in the tab the shaper pressed Print in.
 *
 * Why a strip in the page and not a floating pill: no floating spot is clear of a button on every page that prints
 * (bottom-centre covers the board file preview's Print Overview and RAILS' "turn off Fit to page" line, top-centre covers the
 * screen tabs, bottom-left covers the sidebar's controls). Like the sign-in strip (components/auth/sign-in-banner.tsx) this one
 * sits in the page's flow under the top bar and covers nothing; it pushes the page down a little while it shows.
 *
 * RAILS' View Full Sized window and the board file preview stay open after Print. While one is open this strip is behind it
 * (blurred by its backdrop, not pressable), and that is accepted: the window's own Print is already a visible Print button,
 * and closing the window uncovers the strip. It is never portalled or raised above a window.
 *
 * Only components/template/print-pdf.ts decides when the strip shows, and every print stays in that file: this one calls no
 * print method, only `printOpenTabAgain`. It reads none of CLAUDE.md's three screen switches (width, pointer, height): it
 * exists only for Safari on a Mac with a mouse or trackpad, chosen in print-pdf.ts by browser and pointer, and it simply wraps
 * on a narrow window.
 */

import { useSyncExternalStore } from "react";
import { XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  dismissPrintTabNotice,
  isPrintTabNoticeShown,
  printOpenTabAgain,
  showOpenPrintTab,
  subscribeToPrintTabNotice,
} from "@/components/template/print-pdf";

/** Every word on the strip, in one place. */
export const PRINT_TAB_NOTICE_WORDS = {
  message: "Your printout is open in another tab.",
  print: "Print",
  show: "Show Tab",
  dismiss: "Dismiss",
} as const;

/** The strip's look and words alone, with its three buttons handed in. */
export function PrintTabNoticeBar({
  onPrint,
  onShow,
  onDismiss,
}: {
  onPrint: () => void;
  onShow: () => void;
  onDismiss: () => void;
}) {
  return (
    <div
      data-print-tab-notice
      data-print-hide
      className="flex flex-none flex-wrap items-center justify-center gap-3 bg-surf-canvas px-6 py-1.5 text-center text-surf-ink print:hidden"
    >
      <p role="status" aria-live="polite" className="text-sm text-surf-ink">
        {PRINT_TAB_NOTICE_WORDS.message}
      </p>
      <Button
        type="button"
        size="sm"
        data-print-tab-notice-print
        onClick={onPrint}
        className="border-surf-on-accent bg-surf-accent text-surf-on-accent hover:bg-surf-accent/85"
      >
        {PRINT_TAB_NOTICE_WORDS.print}
      </Button>
      <Button type="button" size="sm" variant="outline" data-print-tab-notice-show onClick={onShow}>
        {PRINT_TAB_NOTICE_WORDS.show}
      </Button>
      {/* The sign-in strip's cross: a 32-dot square (44 under a finger) that overflows the row rather than stretching it. */}
      <button
        type="button"
        aria-label={PRINT_TAB_NOTICE_WORDS.dismiss}
        data-print-tab-notice-dismiss
        onClick={onDismiss}
        className="flex size-8 coarse:size-11 shrink-0 -my-1.5 coarse:-my-3 items-center justify-center rounded-md text-surf-ink-muted transition-colors outline-none hover:text-surf-ink focus-visible:text-surf-ink"
      >
        <XIcon className="size-4" />
      </button>
    </div>
  );
}

/** The server cannot know about a tab, so it renders nothing and hydration agrees. */
function getServerShown(): boolean {
  return false;
}

/** The strip, wired to the PDF's tab: renders nothing at all while no printout's tab is open. */
export function PrintTabNotice() {
  const shown = useSyncExternalStore(subscribeToPrintTabNotice, isPrintTabNoticeShown, getServerShown);
  if (!shown) return null;
  return <PrintTabNoticeBar onPrint={printOpenTabAgain} onShow={showOpenPrintTab} onDismiss={dismissPrintTabNotice} />;
}
