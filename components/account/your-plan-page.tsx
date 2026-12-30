"use client";

/**
 * The Your plan page (Phase 29, plan 29-05; D-03, D-05, D-06): what plan a shaper is on, what it costs and the day it
 * renews or ends, with buttons to Stripe's own page for the card, the bills and cancelling.
 *
 * It is drawn in two places from this one component: inside Clerk's account window, beside Your data (the avatar
 * menu's Your plan row, `components/auth/nav-auth-control.tsx`), and in the app's own window (`useYourPlanWindow` below)
 * from the pricing page's Manage Your Plan line and from the failed-card strip's Fix Card
 * (`components/design/card-failed-strip.tsx`).
 *
 * **The server decides everything.** The page asks the server what the plan is as it opens (`readMyPlan`) and draws
 * the one view it is answered with (`lib/billing/plan-view.ts`). A press asks the server for the address of Stripe's
 * page (`openPortal`) and opens it. The page sends which button was pressed and the page it is on, and nothing about who
 * the shaper is or what they pay for.
 *
 * **Stripe's page opens in a tab of its own (quick 261229-1a8)**, so the app stays where it was, with this page open and
 * its words on where to press at Stripe still there to read (`components/billing/stripe-tab.ts`). When the shaper comes
 * back to the app the plan is read again and this page shows the change, keeping what it showed until the answer is in.
 * Where there can be no tab (the browser blocks it, or the app is installed) this one leaves for Stripe instead.
 *
 * **Changing a card (29-SANDBOX.md, 2026-12-28).** The card is changed on the plan's own page at Stripe, under
 * Stripe's button Change payment method, and saving a new card there also pays a missed bill. The app can only open
 * Stripe's front page, so beside Update Card the page says where to press, before the press. Where a payment is owed,
 * Update Card is the main button and Pay Now the second. Nothing here says Pay Now changes the card a plan uses: that
 * is not known.
 *
 * **In place, never in a pop-up.** Clerk's window keeps the keyboard to itself, so nothing here opens a window of the
 * app's own (the Your data page's rule, D-04 of quick 261006-g4u); Stripe's tab is the browser's. Every button is dimmed
 * from a press until Stripe's page is on its way to its tab, or until this tab has left for it, and a press that goes
 * nowhere says so in a line a screen reader hears arrive.
 *
 * **Moving up (plan 29-06).** Under a lower paid plan that is paid up and renewing, the page offers the move to the
 * higher plan, with a line that it costs only the difference. In the app's own window the button puts this window away
 * and asks for the agreement window (`onMoveUp`), where the words are read and ticked. In Clerk's window nothing of
 * the app's own may open, so there the same words are a plain link to the plans page, whose own button does the same.
 * The offer is only a hint: the server decides at the press, from Stripe, whether the plan can move. It is drawn under
 * the plan's own block and outside it, so that block's buttons stay the ones that open Stripe's pages.
 *
 * **Moving up before the first payment (plan 30-12, D-24).** A lower plan bought in the free month and not yet charged
 * has nothing to pay a difference on, so the line above the button says instead that they pay for the higher plan
 * today and it opens right away (plan 32-10, 32-CONTEXT D-14). The button is the same one and asks the same question, for the plan's own
 * period (by the month or by the year): the server answers with the window that buys the higher plan in its place.
 *
 * **An early user (Phase 30, plan 30-07).** The free month, what comes after it, a plan at half price and a plan that ended
 * inside the 60 days each say a sentence or two more, from `lib/billing/early-user-copy.ts`. Every one of them is drawn
 * from what the server's view carries, so a plan that was given, and anyone past the 60 days, reads what they always did.
 * A plan bought in the free month and not yet charged says the day of its first payment where a plan that renews says
 * its renewal's day (plan 30-11, D-24). Cancelled before that payment, it says it won't be charged (plan 30-12).
 *
 * **The FAQ (Phase 31, D-10).** The page's last line is a quiet link to the plan questions and answers, under everything
 * else and outside the plan's own block. It is a plain link that loads the FAQ whole, so Clerk's window closes behind it,
 * and it is drawn only while the FAQ can be opened.
 *
 * The look is Your data's own (`YOUR_DATA_CLASSES`): the live theme's colours, and every button 44 dots tall under a
 * finger. Every word is in `lib/billing/billing-copy.ts`. A day is written in the shaper's own time zone.
 */

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { openPortal, readMyPlan, type MyPlanResult, type OpenPortalResult } from "@/app/actions/billing";
import { YOUR_DATA_CLASSES as CLASSES } from "@/components/account/your-data-classes";
import { closeStripeTab, goToStripe, onPlanReadAgain, openStripeTab } from "@/components/billing/stripe-tab";
import { YourPlanDialog } from "@/components/billing/your-plan-dialog";
import { usePlansPagesOpen } from "@/components/launch/plans-open-provider";
import { BILLING_COPY, type PlanInterval } from "@/lib/billing/billing-copy";
import { EARLY_USER_COPY, cancelledNotChargedLine, firstPaymentLine, freeMonthLines, moveUpHowLine, noPlanLines } from "@/lib/billing/early-user-copy";
import { fixedPlanView, planButtonsOf, planViewDayText, type PlanButton, type PlanView, type PortalPage } from "@/lib/billing/plan-view";
import { TIER_NAMES } from "@/lib/entitlements/tier-table";
import { FAQ_LINKS, FAQ_ROUTE } from "@/lib/faq/faq-links";
import { requestAgreement } from "@/lib/pricing/choose-plan";
import { PRICING_ROUTE } from "@/lib/pricing/pricing-route";
import { cn } from "@/lib/utils";

const COPY = BILLING_COPY.yourPlan;
const MOVE_UP = BILLING_COPY.moveUp;

/** What the page says for each answer to a press that opens nothing. */
const SAID: Record<Exclude<OpenPortalResult["kind"], "go">, string> = {
  "sign-in": COPY.refusals.signedOut,
  "not-open": COPY.refusals.notOpen,
  "no-plan": COPY.refusals.noPlan,
  "try-again": COPY.refusals.tryAgain,
};

/** Each button's word, and the mark the browser tests find it by. */
const BUTTONS: Record<PlanButton, { word: string; mark: string }> = {
  card: { word: COPY.buttons.card, mark: "data-your-plan-card" },
  pay: { word: COPY.buttons.pay, mark: "data-your-plan-pay" },
  bills: { word: COPY.buttons.bills, mark: "data-your-plan-bills" },
  cancel: { word: COPY.buttons.cancel, mark: "data-your-plan-cancel" },
  "see-plans": { word: COPY.buttons.seePlans, mark: "data-your-plan-see-plans" },
};

/** True where a payment is owed: there the card is the main button, since a new card on Stripe's page also pays it. */
const owes = (view: PlanView) => view.kind === "card-failed" || view.kind === "stopped";

/** The plan's name as the view's first line, or null for a view that names none. */
function titleOf(view: PlanView): string | null {
  switch (view.kind) {
    case "paid":
    case "ending":
    case "card-failed":
    case "stopped":
    case "granted":
    // An early user's free month (Phase 30): the plan they are on for nothing, named as a plan that was given is.
    case "free-month":
      return view.name === null ? null : COPY.planName(view.name);
    case "none":
      // A plan that has ended leaves the account on the free plan, which is what the heading names.
      return COPY.planName(TIER_NAMES.free);
    case "unreadable":
    case "not-open":
      return null;
  }
}

/** The view's sentences, one to a line, in the order they are read. `day` is the view's own day, already written out. */
function linesOf(view: PlanView, day: string | null): string[] {
  const price = view.priceText !== null && view.interval !== null ? COPY.price[view.interval](view.priceText) : null;
  // Under the price wherever a price is said, and only when it is the early user's.
  const half = price !== null && view.halfPrice ? EARLY_USER_COPY.yourPlan.halfPrice : null;
  const name = view.name;
  switch (view.kind) {
    case "paid":
      // A plan bought in the free month and not yet charged says when its first payment is, where a plan that renews
      // says its renewal's day (Phase 30, D-24).
      return [price, half, firstPaymentLine(view) ?? (day === null ? null : COPY.renews(day))].filter((line) => line !== null);
    case "ending":
      // A plan bought in the free month and cancelled before its first payment is told it won't be charged (Phase 30,
      // D-24). Every other cancelled plan reads the sentence it always did. The line on taking it back stays under.
      return day === null ? [COPY.unreadable] : [cancelledNotChargedLine(view) ?? COPY.ending(day), COPY.keepIt];
    case "card-failed":
      return day === null || name === null ? [COPY.unreadable] : [price, half, COPY.cardFailed(name, day)].filter((line) => line !== null);
    case "stopped":
      return name === null ? [COPY.unreadable] : [price, half, COPY.stopped(name)].filter((line) => line !== null);
    case "granted":
      return name === null ? [COPY.unreadable] : [COPY.granted(name), day === null ? null : COPY.grantedUntil(day)].filter((line) => line !== null);
    case "none":
      return noPlanLines(view.ended ? COPY.ended(name) : COPY.free, view);
    case "free-month":
      return freeMonthLines(view);
    case "unreadable":
      return [COPY.unreadable];
    case "not-open":
      return [COPY.notOpen];
  }
}

export function YourPlanPage({
  heading = true,
  onMoveUp,
}: {
  /** False where the window around the page already says its name (the app's own window from the pricing page). */
  heading?: boolean;
  /**
   * In the app's own window: what Move Up does, which is to put this window away and ask for the agreement window.
   * It is handed the period the plan on the page is paid by. Left out in Clerk's window, where the same words are a
   * link to the plans page.
   */
  onMoveUp?: (interval: PlanInterval) => void;
}) {
  // Not yet answered: null. The server's answer otherwise, which is a view or that nobody is signed in.
  const [answer, setAnswer] = useState<MyPlanResult | null>(null);
  // Which button's press is on its way to Stripe's page.
  const [waiting, setWaiting] = useState<PortalPage | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  // True from a press until its answer is dealt with, and for good once this tab is leaving. Held in a ref as well
  // as on the buttons, so a second press in the same instant, before the buttons are redrawn dimmed, starts nothing.
  const pressed = useRef(false);
  const faqOpen = usePlansPagesOpen();

  useEffect(() => {
    // Which asking is the latest. An older answer that arrives after a newer asking is dropped, as is any once the page has gone.
    let asked = 0;
    const read = () => {
      asked += 1;
      const mine = asked;
      readMyPlan().then(
        (found) => {
          if (mine === asked) setAnswer(found);
        },
        () => {
          // The first asking says it couldn't be read. A later one leaves what is on the page.
          if (mine === asked) setAnswer((before) => before ?? fixedPlanView("unreadable"));
        },
      );
    };
    read();
    // And again whenever the app has found that the plan may have changed: back from Stripe's tab, or told by another one.
    const stop = onPlanReadAgain(read);
    return () => {
      asked = -1;
      stop();
    };
  }, []);

  // Where this tab itself went to Stripe's page, the browser's own Back button brings the page back just as it was left,
  // with its buttons still dimmed. Wake them.
  useEffect(() => {
    const cameBack = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      pressed.current = false;
      setWaiting(null);
    };
    window.addEventListener("pageshow", cameBack);
    return () => window.removeEventListener("pageshow", cameBack);
  }, []);

  const open = async (page: PortalPage) => {
    if (pressed.current) return;
    pressed.current = true;
    setWaiting(page);
    setSaid(null);
    // Inside the press and before the server is asked: a browser blocks a tab that is opened any later.
    const tab = openStripeTab();
    let result: OpenPortalResult;
    try {
      // The page the shaper is on, for the way back. The server matches it against its own list of the app's pages.
      result = await openPortal(page, window.location.pathname);
    } catch {
      result = { kind: "try-again" };
    }
    // Where this tab is the one leaving, the buttons stay dimmed and a press stays refused until it has.
    if (result.kind === "go" && goToStripe(tab, result.url) === "here") return;
    pressed.current = false;
    setWaiting(null);
    if (result.kind === "go") return;
    closeStripeTab(tab);
    setSaid(SAID[result.kind]);
  };

  // `after` is drawn under the plan's own block and outside it: the offer to move up.
  const frame = (kind: string, body: ReactNode, after: ReactNode = null) => (
    <div className="flex flex-col gap-4 text-surf-ink">
      <div data-your-plan={kind} className="flex flex-col gap-4 text-surf-ink">
        {heading && <h1 className="text-base font-semibold text-surf-ink">{COPY.label}</h1>}
        {body}
      </div>
      {after}
      {/* Drawn once the page has its answer, so it never moves down under a press. */}
      {faqOpen && answer !== null && (
        <a
          href={FAQ_ROUTE}
          data-your-plan-faq
          className="self-start rounded-sm text-sm text-surf-ink-muted underline underline-offset-4 hover:text-surf-ink focus-ring-accent coarse:inline-flex coarse:min-h-11 coarse:items-center"
        >
          {FAQ_LINKS.link}
        </a>
      )}
    </div>
  );

  if (answer === null) {
    return frame(
      "checking",
      <p className={CLASSES.body} role="status" aria-live="polite">
        {COPY.checking}
      </p>,
    );
  }
  if (answer.kind === "sign-in") return frame("sign-in", <p className={CLASSES.body}>{COPY.signIn}</p>);

  const view = answer;
  const title = titleOf(view);
  const lines = linesOf(view, planViewDayText(view));
  const buttons = planButtonsOf(view);
  const owed = owes(view);
  const higher = TIER_NAMES.high;
  const moveUpLook = cn(CLASSES.buttonBase, CLASSES.accentButton);

  return frame(
    view.kind,
    <>
      <section className={CLASSES.section} aria-labelledby={title === null ? undefined : "your-plan-name"}>
        {title !== null && (
          <h2 id="your-plan-name" data-your-plan-name className={CLASSES.title}>
            {title}
          </h2>
        )}
        {lines.map((line) => (
          <p key={line} data-your-plan-line className={CLASSES.body}>
            {line}
          </p>
        ))}
      </section>

      {buttons.length > 0 && (
        <section className={CLASSES.section}>
          {/* Where to press on Stripe's page, said before the press. */}
          {buttons.includes("card") && (
            <p data-your-plan-card-how className={CLASSES.body}>
              {owed ? COPY.cardHowOwed : COPY.cardHow}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {buttons.map((button) => {
              const { word, mark } = BUTTONS[button];
              // One main button at most: the card where a payment is owed, See Plans where there is no plan.
              const main = button === "see-plans" || (button === "card" && owed);
              const look = cn(CLASSES.buttonBase, main ? CLASSES.accentButton : CLASSES.outlinedButton);
              if (button === "see-plans") {
                // A plain link that loads the plans page whole, so Clerk's window closes behind it.
                return (
                  <a key={button} href={PRICING_ROUTE} {...{ [mark]: "" }} className={look}>
                    {word}
                  </a>
                );
              }
              return (
                <button key={button} type="button" {...{ [mark]: "" }} disabled={waiting !== null} onClick={() => void open(button)} className={look}>
                  {word}
                </button>
              );
            })}
          </div>
          {buttons.includes("pay") && (
            <p data-your-plan-pay-how className={CLASSES.body}>
              {COPY.payHow}
            </p>
          )}
          {/* Always in the page, so a screen reader hears the words arrive. */}
          <p role="status" aria-live="polite" data-your-plan-said className="text-sm text-surf-warning-ink empty:hidden">
            {said}
          </p>
        </section>
      )}
    </>,
    view.canMoveUp && (
      <section data-your-plan-move-up-block className={CLASSES.section}>
        <p data-your-plan-move-up-how className={CLASSES.body}>
          {/* A plan not yet charged has no difference to pay: the higher plan is paid for today, and opens right away. */}
          {moveUpHowLine(view) ?? MOVE_UP.how(higher)}
        </p>
        {onMoveUp ? (
          <button type="button" data-your-plan-move-up disabled={waiting !== null} onClick={() => onMoveUp(view.interval ?? "month")} className={moveUpLook}>
            {MOVE_UP.button(higher)}
          </button>
        ) : (
          // A plain link that loads the plans page whole, so Clerk's window closes behind it.
          <a href={PRICING_ROUTE} data-your-plan-move-up className={moveUpLook}>
            {MOVE_UP.button(higher)}
          </a>
        )}
      </section>
    ),
  );
}

/** How soon after opening a press behind the window still counts as the second half of a double press. */
const DOUBLE_PRESS_MS = 500;

/**
 * The Your plan page in the app's own window, for whatever opens it: `show` is what the button does, and `planWindow` is
 * drawn beside that button and never inside a menu. The page inside is first drawn when the window is opened, so nothing
 * is asked of the server until then. `opener` is the button, which has the focus again once the window closes.
 */
export function useYourPlanWindow(opener: RefObject<HTMLElement | null>): { show: () => void; planWindow: ReactNode } {
  const [open, setOpen] = useState(false);
  // How many times the window has been opened. Each opening is a new page, so the plan is read again; and the page
  // stays drawn while the window closes, so its words never blank out on the way.
  const [opening, setOpening] = useState(0);
  const openedAt = useRef(0);
  const show = () => {
    openedAt.current = performance.now();
    setOpening((count) => count + 1);
    setOpen(true);
  };
  // Move Up puts this window away and asks for the agreement window, which asks the server what the plan can do.
  const moveUp = (interval: PlanInterval) => {
    setOpen(false);
    requestAgreement("high", interval, "ask");
  };
  // The second half of a double press lands behind the window that the first half opened, and must not shut it.
  const change = (next: boolean, { reason }: { reason: string }) => {
    if (!next && reason === "outside-press" && performance.now() - openedAt.current < DOUBLE_PRESS_MS) return;
    setOpen(next);
  };
  const planWindow = (
    <YourPlanDialog open={open} onOpenChange={change} finalFocus={opener}>
      {opening > 0 && <YourPlanPage key={opening} heading={false} onMoveUp={moveUp} />}
    </YourPlanDialog>
  );
  return { show, planWindow };
}

/**
 * The pricing page's line for a shaper on a paid plan (D-03, "the pricing page links to it"): Manage Your Plan, which
 * opens the Your plan page in the app's own window, mounted here beside the line.
 */
export function ManageYourPlan({ className }: { className?: string }) {
  const line = useRef<HTMLButtonElement | null>(null);
  const { show, planWindow } = useYourPlanWindow(line);
  return (
    <>
      <button
        ref={line}
        type="button"
        data-manage-your-plan
        onClick={show}
        // A text button in the line: 44 dots tall for a finger, with no change to the line a mouse sees.
        className={cn(
          "cursor-pointer rounded-sm text-sm font-bold text-surf-accent-ink underline-offset-4 hover:underline focus-ring-accent coarse:inline-flex coarse:min-h-11 coarse:items-center",
          className,
        )}
      >
        {COPY.manage}
      </button>
      {planWindow}
    </>
  );
}
