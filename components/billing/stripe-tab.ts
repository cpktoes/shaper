/**
 * Stripe's own page in a tab of its own (quick 261229-1a8). The founder, on his paying walk: "when I click Update card
 * under Your Plan, it takes away from the app and over to the stripe pages. Can we open the stripe page as a new tab so
 * it's easier to get back to the app?" So Update Card, Billing History, Cancel Plan and Pay Now
 * (`components/account/your-plan-page.tsx`) open Stripe beside the app. Buying a plan and moving up stay in the one tab:
 * they end back in the app by themselves.
 *
 * **The tab is opened empty inside the press, then sent on**, as the PDF's tab is (`components/template/print-pdf.ts`): a
 * browser blocks a tab opened any later, and the server has to be asked for the address first. Before it is sent on its
 * link back to this page is cut, so nothing on another site can move the app's own tab. Where the server has no address
 * the tab is closed again.
 *
 * **Without a tab, this tab goes, as it always did**: where the browser blocks it, where the tab was closed before the
 * address came, and in the app installed on a Home Screen or a computer. An installed app has no tabs, and what it does
 * with one, and whether it notices the shaper coming back from it, is not known. (A browser that fills the whole screen is
 * still a browser, and gets its tab.) The same where the shaper took the empty
 * tab to another site before the address came: a browser then refuses to let its link be cut, so that tab is closed, since
 * left open it could move a tab that is about to be on Stripe's page. A press never ends in nothing: one of these buttons
 * is how a plan is cancelled.
 *
 * **Coming back.** This file remembers when it last opened Stripe, so the next returns to the app's tab read the plan from
 * Stripe itself (`components/billing/plan-return.tsx`), and it carries the word from there to an open Your plan page.
 * Both live in this tab's own memory and nothing is kept.
 */

import { readInAppWindow } from "@/components/install/use-install-advice";

/** When this tab last opened Stripe's page beside it, or null for never. */
let openedMs: number | null = null;

/** The open Your plan pages, each told when the plan has been read again. */
const readers = new Set<() => void>();

/** An empty tab for Stripe's page, or null where this tab must go instead. Call it inside the press, before any wait. */
export function openStripeTab(): Window | null {
  try {
    if (readInAppWindow()) return null;
    const tab = window.open("", "_blank");
    // A browser inside another app may have no second tab to give and hand back the app's own: that is no tab.
    return tab === window ? null : tab;
  } catch {
    return null;
  }
}

/** Closes the tab, where there is one and it can be closed. It never throws, so whatever the page does next is done. */
export function closeStripeTab(tab: Window | null): void {
  try {
    tab?.close();
  } catch {
    // Not the app's to close.
  }
}

/** Sends the browser to Stripe's page: in `tab`, or in this one where there is none. Answers which of the two went. */
export function goToStripe(tab: Window | null, url: string): "beside" | "here" {
  try {
    if (tab !== null && !tab.closed) {
      tab.opener = null;
      tab.location.replace(url);
      openedMs = Date.now();
      return "beside";
    }
  } catch {
    // No longer the app's to send: it is on another site, or is no real tab (see the header).
    closeStripeTab(tab);
  }
  window.location.assign(url);
  return "here";
}

/** When this tab last opened Stripe's page beside it, or null for never. */
export const stripeOpenedMs = (): number | null => openedMs;

/** Calls `read` each time the plan has been read again. Answers how to stop. */
export function onPlanReadAgain(read: () => void): () => void {
  readers.add(read);
  return () => {
    readers.delete(read);
  };
}

/** The plan has been read again: every open Your plan page reads it too. */
export function planReadAgain(): void {
  for (const read of [...readers]) read();
}
