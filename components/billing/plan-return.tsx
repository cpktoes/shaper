"use client";

/**
 * The landing after Stripe's page (Phase 29): when a shaper comes back from paying, this reads their plan again and
 * tells them what they are on.
 *
 * Stripe sends the browser back to one of the app's own pages with a mark on the address, `?plan=welcome`
 * (`lib/billing/return-path.ts`). The mark says where the browser has been and nothing about what the shaper has:
 * anyone can type it, and all it does is make this ask the server.
 *
 * 1. The mark is taken off the address at once, so a reload or a copied link never repeats it.
 * 2. The server is asked to read the shaper's own plan from Stripe (`refreshMyPlan`). Stripe can be a moment behind
 *    its own page, so while the answer is not yet a plan it is asked again, up to five times, a second apart.
 * 3. With a plan in force: a note names it, and the page is read again so every lock on it opens. For a plan an early
 *    user bought in their free month, which is first paid for the day that month ends (Phase 30, D-24), the note says
 *    more, with the day written for this browser's time zone: for the lower plan, the one the free month already
 *    gives, which day the plan starts and that nothing is paid until then; for the top plan, that it is open and which
 *    day its first payment is.
 * 4. Still none after five tries: the note says Stripe is still being asked, and it is, three times more, 10, 30 and 70
 *    seconds after that. The plan is found by one of them, or arrives by Stripe's own message; either way the page is read
 *    again at the end, so nobody who has paid goes on looking at padlocks (Phase 32, 32-REVIEW-SCREENS WR-02). This
 *    goes on while the shaper walks between the app's pages, which keep this part and the plan it drew them for, and it
 *    ends when the app is left. A note they have closed stays closed.
 *
 * Mounted once, beside the top bar. It draws nothing at all unless the address carried the mark, and nothing for a
 * visitor who is signed out or where payment is not open.
 *
 * **Back from changing a plan (plan 29-05).** Stripe's own page for the card, the bills and cancelling sends the
 * browser back with the other mark, `?plan=changed`, whatever was done there. That mark is taken off the address the
 * same way, the server is asked once to read the plan from Stripe, and the page is read again, here and in this
 * browser's other tabs. No note is shown: nothing was bought, and Your plan says how things stand. Stripe's page is
 * usually in a tab of its own by then (`components/billing/stripe-tab.ts`), so the app opens again in that tab; the tab
 * the shaper left is one of the others, and shows the change as well.
 *
 * Four quiet jobs ride along (plan 29-11; the third is quick 261229-1a8), each by the rules in `lib/billing/plan-return-rules.ts`:
 *
 * - **Back where they were.** On every move between pages it remembers the page the shaper is on, in this tab's own
 *   memory for the visit, unless nobody works there (the plans page, Terms, Privacy, Contact). The agreement window
 *   sends that page to the server with the press, and the server sends them back to it after paying. The board they
 *   were shaping is already kept by the design screens themselves as the page is left
 *   (`components/design/design-store.tsx`), so it is there when they land.
 * - **Other tabs.** When the asking above finds a plan, this browser's other tabs are told on one named channel, and
 *   each reads its page again, so every lock on them opens with no reload. A Your plan page open there reads again too.
 * - **Back from Stripe's tab.** Once Your plan has opened Stripe's page beside this tab, coming back here reads the plan
 *   from Stripe, with no wait of thirty seconds, and then the page and an open Your plan page are read again.
 * - **Other devices.** When a tab comes to the front, for a signed-in shaper with the plans live and no more than once
 *   in thirty seconds, it asks the server for the short text that says what plan they hold (`myPlanStamp`) and reads the
 *   page again when that text shows a change. A plan bought on a phone shows on the computer that way.
 */

import { XIcon } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { myPlanStamp, refreshMyPlan } from "@/app/actions/billing";
import { askForPlan, PLAN_LATER_WAITS_MS, type FoundPlan } from "@/components/billing/ask-for-plan";
import { planReadAgain, stripeOpenedMs } from "@/components/billing/stripe-tab";
import { useEntitlements } from "@/components/entitlements-provider";
import { BILLING_COPY } from "@/lib/billing/billing-copy";
import { planStartsNote } from "@/lib/billing/early-user-copy";
import { PLAN_CHANNEL, PLAN_RETURN_PATH_KEY, pathToRemember, planChanged, planCheckDue, stripeReadDue } from "@/lib/billing/plan-return-rules";
import { PLAN_MARK, PLAN_MARK_CHANGED, planMarkOf, type PlanMarkValue } from "@/lib/billing/return-path";
import { TIER_NAMES } from "@/lib/entitlements/tier-table";

/** How many times the server is asked, and how long between. */
export const PLAN_RETURN_TRIES = 5;
export const PLAN_RETURN_WAIT_MS = 1000;

/** The wait before each of those tries: none before the first. */
const FIRST_WAITS_MS = Array.from({ length: PLAN_RETURN_TRIES }, (_, attempt) => (attempt === 0 ? 0 : PLAN_RETURN_WAIT_MS));

/**
 * What is said of a plan that was found. The lower plan bought in the free month and not yet charged: the day it starts.
 * Every other plan, the top plan bought in the free month among them (it was paid for on Stripe's page): that they are on it.
 */
const noteFor = (plan: FoundPlan) => planStartsNote(plan.tier, plan.firstPaymentAt) ?? BILLING_COPY.onPlan(TIER_NAMES[plan.tier]);

export function PlanReturn() {
  const router = useRouter();
  const pathname = usePathname();
  const [note, setNote] = useState<string | null>(null);
  // The first tries found no plan, and the note says Stripe is still being asked.
  const [askingLater, setAskingLater] = useState(false);
  // The mark the address carried when the page loaded: not yet read (null), a mark still to be answered, or none
  // (false, and false again once it has been answered). Stripe always sends the browser back with a full page load,
  // so once is enough.
  const marked = useRef<PlanMarkValue | false | null>(null);

  const { signedIn, live, tier } = useEntitlements();
  // The plan this page is drawn for, for the quiet check's first answer.
  const pageTier = useRef(tier);
  useEffect(() => {
    pageTier.current = tier;
  }, [tier]);
  // The last stamp the server answered with, and when it was last asked. Null: not yet.
  const lastStamp = useRef<string | null>(null);
  const lastAsked = useRef<number | null>(null);
  // This browser's other tabs.
  const channel = useRef<BroadcastChannel | null>(null);

  // When the plan was last read from Stripe because the shaper came back from its tab, and whether one is on its way.
  const lastRead = useRef<number | null>(null);
  const reading = useRef(false);

  // The plan has just been read from Stripe: this page is about to be drawn for it, an open Your plan page reads it too,
  // and this browser's other tabs are told to do the same.
  const readAgain = useCallback(() => {
    router.refresh();
    lastStamp.current = null;
    planReadAgain();
    channel.current?.postMessage(PLAN_MARK);
  }, [router]);

  // Back where they were: remember the page being worked on. Only ever sent to the server, by the agreement window.
  useEffect(() => {
    const path = pathToRemember(pathname);
    if (path === null) return;
    try {
      window.sessionStorage.setItem(PLAN_RETURN_PATH_KEY, path);
    } catch {
      // A browser that keeps no memory for the visit: paying brings them back to the home page.
    }
  }, [pathname]);

  // Other tabs: told that the plan changed, read this page again. The message says nothing; the server is asked.
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const tabs = new BroadcastChannel(PLAN_CHANNEL);
    tabs.onmessage = () => {
      // The page is about to be drawn for the new plan, so the next quiet check starts from that.
      lastStamp.current = null;
      planReadAgain();
      router.refresh();
    };
    channel.current = tabs;
    return () => {
      channel.current = null;
      tabs.close();
    };
  }, [router]);

  // Back from Stripe's tab, and other devices: a tab that comes to the front reads the plan from Stripe where it has just
  // sent the shaper there; otherwise it asks what plan they hold, and reads the page again on a change.
  useEffect(() => {
    if (!signedIn || !live) return;
    let gone = false;
    const check = async () => {
      if (document.visibilityState !== "visible") return;
      const nowMs = Date.now();
      // Coming to the front is heard twice, as the tab showing and as the window having the keyboard: one reading answers both.
      if (reading.current) return;
      if (stripeReadDue(nowMs, stripeOpenedMs(), lastRead.current)) {
        reading.current = true;
        lastRead.current = nowMs;
        lastAsked.current = nowMs;
        const read = await refreshMyPlan().catch(() => null);
        reading.current = false;
        // Signed out somewhere else: an open Your plan page reads itself, and stops showing the last account's plan.
        if (read?.kind === "sign-in") planReadAgain();
        // Signed out, or payment is not open here: nothing else to read again.
        if (gone || read?.kind === "sign-in" || read?.kind === "not-open") return;
        readAgain();
        return;
      }
      if (!planCheckDue(nowMs, lastAsked.current)) return;
      lastAsked.current = nowMs;
      let answer: Awaited<ReturnType<typeof myPlanStamp>>;
      try {
        answer = await myPlanStamp();
      } catch {
        return;
      }
      if (gone || answer.kind !== "stamp") return;
      const changed = planChanged({ stamp: answer.stamp, lastStamp: lastStamp.current, pageTier: pageTier.current });
      lastStamp.current = answer.stamp;
      if (!changed) return;
      planReadAgain();
      router.refresh();
    };
    const cameToFront = () => void check();
    document.addEventListener("visibilitychange", cameToFront);
    window.addEventListener("focus", cameToFront);
    return () => {
      gone = true;
      document.removeEventListener("visibilitychange", cameToFront);
      window.removeEventListener("focus", cameToFront);
    };
  }, [signedIn, live, router, readAgain]);

  useEffect(() => {
    if (marked.current === null) {
      const address = new URL(window.location.href);
      marked.current = planMarkOf(address.searchParams.get(PLAN_MARK)) ?? false;
      if (marked.current) {
        address.searchParams.delete(PLAN_MARK);
        const rest = address.searchParams.toString();
        router.replace(`${pathname}${rest ? `?${rest}` : ""}${address.hash}`, { scroll: false });
      }
    }
    if (!marked.current) return;

    // An asking that is cut short (the page changed under it) is dropped, and this starts again from the first try.
    if (marked.current === PLAN_MARK_CHANGED) {
      let stale = false;
      // Back from Stripe's own page for the card, the bills or cancelling: one read of the plan, and no note.
      void refreshMyPlan()
        .catch(() => null)
        .then((answer) => {
          if (stale) return;
          marked.current = false;
          // Signed out, or payment is not open here: the mark was typed, or the session ended. Nothing to read again.
          if (answer !== null && (answer.kind === "sign-in" || answer.kind === "not-open")) return;
          readAgain();
        });
      return () => {
        stale = true;
      };
    }

    const dropping = new AbortController();
    void askForPlan(refreshMyPlan, FIRST_WAITS_MS, dropping.signal).then((found) => {
      if (found.kind === "dropped") return;
      marked.current = false;
      if (found.kind === "plan") {
        readAgain();
        setNote(noteFor(found));
      } else if (found.kind === "not-yet") {
        setNote(BILLING_COPY.stillChecking);
        setAskingLater(true);
      }
    });
    return () => dropping.abort();
  }, [pathname, router, readAgain]);

  // Behind that note: a few more tries, spaced out. Apart from the first ones, so a walk to another page doesn't end them.
  useEffect(() => {
    if (!askingLater) return;
    const dropping = new AbortController();
    void askForPlan(refreshMyPlan, PLAN_LATER_WAITS_MS, dropping.signal).then((found) => {
      if (found.kind === "dropped") return;
      setAskingLater(false);
      if (found.kind === "nothing-to-say") return setNote(null);
      // With the plan or without it: Stripe's own message may have opened the account in the meantime.
      readAgain();
      if (found.kind === "plan") setNote((shown) => (shown === null ? null : noteFor(found)));
    });
    return () => dropping.abort();
  }, [askingLater, readAgain]);

  if (note === null) return null;
  return (
    <div data-plan-note data-print-hide className="flex flex-none items-center justify-center gap-3 bg-surf-canvas px-6 py-1.5 text-center text-surf-ink max-shell:px-3 print:hidden">
      <p role="status" aria-live="polite" className="min-w-0 text-sm text-balance text-surf-ink">
        {note}
      </p>
      {/* The sign-in strip's cross: a 32-dot square (44 under a finger) that overflows the row rather than stretching it. It
          stays beside the words when a phone gives them a second line, and never takes a line of its own. */}
      <button
        type="button"
        aria-label={BILLING_COPY.dismissNote}
        data-plan-note-dismiss
        onClick={() => setNote(null)}
        className="flex size-8 coarse:size-11 shrink-0 -my-1.5 coarse:-my-3 items-center justify-center rounded-md text-surf-ink-muted transition-colors outline-none hover:text-surf-ink focus-visible:text-surf-ink"
      >
        <XIcon className="size-4" />
      </button>
    </div>
  );
}
