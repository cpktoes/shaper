"use client";

/**
 * The agreement window (Phase 29, D-01): what a shaper reads and ticks between pressing Choose and Stripe's page.
 *
 * It says, in the app's own words, the plan and its price, that it renews until cancelled, how to cancel, the 14-day
 * refund and that the plan starts straight away, with one box to tick. Stripe's page shows none of this and will not
 * carry our words beside its button, so the yes is taken here, and the server stores it (which words, which plan and
 * price, when, whose account) before it asks Stripe for anything.
 *
 * Drawn once for the whole app, beside the top bar, and opened by a request (`lib/pricing/choose-plan.ts`): the
 * pricing page's own files import no billing code, so the button asks and this window listens. It draws nothing until
 * it is asked for.
 *
 * - The press tells the server which page the shaper was on before the plans page, so paying brings them back to
 *   it with their work, and to the home page when there was none.
 * - It opens at its first line, on any screen. The window itself takes the focus and not the box to tick, which stands
 *   near its foot: on a phone held sideways that scrolled the plan and its price out of sight before they were read.
 * - The button on to Stripe is dimmed until the box is ticked, and from the press until the browser has left: a second
 *   press, however quick, starts nothing.
 * - If the terms changed while the page was open, the server sends its own words back. The window shows those in place
 *   of the old ones with the box unticked again, so what a shaper agrees to is always what the server stores.
 * - The server decides everything: this window sends which plan, the tick, the version of the words it showed and
 *   where to come back to, and does what the answer says. On `go` the browser leaves for Stripe's page.
 * - If the shaper turns out to have a plan already, the window says which it is (in force, or waiting on a payment)
 *   and the page under it is read again, so the plan shows there too.
 * - Every answer but `go` is said in the window, in a line a screen reader hears arrive, and the shaper can try again.
 *
 * **Moving up (plan 29-06).** The same window serves a shaper on the lower paid plan who presses the higher one. That
 * press asks the server first (`moveUpOffer`), because the page can't tell a plan that is paid for from one that was
 * given, and then one of three things opens:
 *
 * - a plan that can move up: this window, with the server's own move-up words (the difference today, that Stripe's
 *   next page shows the exact amount, the day and price it renews at, the same cancel and refund sentences) and the
 *   same one box. Its press goes to `startMoveUp`, which sends no plan, price or amount: only the yes, the words'
 *   version, the page to come back to and the browser's time zone, so the renewal day reads as Your plan's does;
 * - no plan paid for: this window with the first-purchase words, as for anyone;
 * - a plan that can't move from here (ending, a failed card, the higher plan already): the Your plan page in the
 *   app's own window, which says how things stand.
 *
 * A press on a card below the shaper's own asks the same question and opens Your plan where there is a plan paid for.
 * While the server is being asked nothing is drawn, and an answer that opens nothing is said under the card's button.
 *
 * **An early user (Phase 30, D-11).** A shaper who had an account before launch day is handed their own view by the
 * server (`early`, from the root layout): what the paid plans cost them while half price can still be started, and
 * whether the free month is what they are on. For them the first-purchase window draws the early user's words
 * (`lib/billing/early-copy.ts`): their price with the usual one beside it, that half price lasts while the plan keeps
 * running, and when the first payment is. It sends those words' own version. The server works the same words out
 * again from the account's own record before it stores a yes, and it alone picks the price, so a view that has gone
 * stale costs nobody anything: the press comes back with the server's words, unticked. For everyone else `early` is
 * null and the window is exactly what it was.
 *
 * **Bought in the free month, first paid for the day it ends (plan 30-11, D-24).** While an early user's free month is
 * open and its end is at least two hours off, the window says that nothing is paid today and names the day the plan
 * starts, and the words beside the box ask for it to start on that day. The day is the free month's end, from the
 * view the server handed down, written for this browser's time zone; whether it is far enough off is asked of the
 * same rule the server uses (`lib/billing/first-payment.ts`), with this browser's clock, read once as the window
 * opens. The press sends the time zone along, so the server writes the same day. In the free month's last two hours
 * the window says what it always said there: they pay today, and the free month ends today. The server decides
 * again at the press, from its own clock and the account's own record, and its words are the ones a yes is taken for.
 *
 * When the words came back because the price changed (the 60 days in which half price could be started ended while the
 * window stood open), the window says that, with the last day half price could be started in the shaper's own time
 * zone, and never just that the terms changed. The usual price's words take the early ones' place, unticked. A move
 * up says the same when an early user's half-price move met the end of the 60 days (plan 30-04).
 *
 * **The Terms of Service, by their date (Phase 30, D-17).** Every window carries one more line under its sentences,
 * for every buyer: that our Terms of Service, dated the day on their own page, apply to the plan. The root layout hands
 * this window that day as a short text (`termsDay`), read on the server from the Terms page; the window never reads the
 * page itself. A first plan's words and their version are built with it here, and the server builds the same again
 * from its own read before it stores a yes. A move up's words arrive from the server with the line in them. With no
 * day there are no words to agree to: a first plan's window then shows its title and the try-again line in place of
 * the box and the button, and nothing in it can be pressed but Cancel.
 *
 * The middle of that line, the words Terms of Service, is a link to the Terms page (plan 30-06). It opens in a new tab
 * that can't reach back into this one, so the window stays open behind it with its box as it was and the page where it
 * was: a shaper can read the Terms and come back to press the button. Under a finger its tap area is 44 dots tall, taken
 * from the air above and below the words, so the line is no taller and the box's own row is never covered. The line is
 * drawn above the box, where the stored words have it. In the page's own order it comes after the box, so a keyboard's
 * first stop is still the box to tick, as it was before the link was there, and the link is the next.
 *
 * **Who is selling (Phase 30, D-19).** Every window, a first plan's and a move up's, shows the seller's legal name and
 * full street address before the box, in the same type as the price, with a line on how to get it by email. The two
 * are the founder's own and are in no file of the app: as it opens, the window asks the server for them
 * (`sellerLine`), and they arrive only as that answer, never in the page. The block is drawn under the line that names
 * the Terms and above the box, and is no part of the words a yes is stored with. Until the answer has drawn, the box
 * can't be ticked and the button can't be pressed, so nobody agrees before the line is on the screen. A development
 * copy with no settings draws one line that says so and goes on working. A built site with none shows the try-again
 * line where the box and the button would be, and nothing in the window can be pressed but Cancel; the server refuses
 * the same press. An answer that the caller is signed out, or that payment is not open, draws no block and leaves the
 * window as it was: the press is answered that way too, and nothing is sold. The answer is asked for once and kept
 * while the page stays open, so opening a window again asks nothing.
 *
 * Every word comes from `lib/billing/billing-copy.ts` and, for an early user, `lib/billing/early-copy.ts`; the words
 * around the seller come from `lib/billing/seller-line.ts`.
 */

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import {
  moveUpOffer,
  sellerLine,
  startCheckout,
  startMoveUp,
  type MoveUpOfferResult,
  type SellerLineResult,
  type StartCheckoutResult,
  type StartMoveUpResult,
} from "@/app/actions/billing";
import { YourPlanPage } from "@/components/account/your-plan-page";
import { YourPlanDialog } from "@/components/billing/your-plan-dialog";
import { LOCK_EDGE } from "@/components/locks/plan-lock-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  BILLING_COPY,
  TERMS_LINE_ROUTE,
  agreementClosedWords,
  agreementWords,
  agreementWordsVersion,
  offeredLookupKey,
  offeredPlanOf,
  type AgreementWords,
} from "@/lib/billing/billing-copy";
import { EARLY_COPY, earlyAgreementVersion, earlyAgreementWords, replacesLowerPlanOf, type EarlyAgreementInput } from "@/lib/billing/early-copy";
import { firstPaymentLaterAt } from "@/lib/billing/first-payment";
import { PLAN_RETURN_PATH_KEY } from "@/lib/billing/plan-return-rules";
import { planDayText } from "@/lib/billing/plan-view";
import { HOME_PATH } from "@/lib/billing/return-path";
import { SELLER_BY_EMAIL, SELLER_COPY } from "@/lib/billing/seller-line";
import { lastWholeDayText, type EarlyUserView } from "@/lib/entitlements/founding";
import {
  agreementRequest,
  clearAgreementRequest,
  requestAgreement,
  sayUnderPlan,
  subscribeToAgreementRequests,
  type AgreementRequest,
} from "@/lib/pricing/choose-plan";
import { PRICING_COPY } from "@/lib/pricing/pricing-copy";
import { cn } from "@/lib/utils";

/** The app's primary button, as the lock window's See Plans. */
const PRIMARY_CLASS = "border-surf-on-accent bg-surf-accent text-surf-on-accent hover:bg-surf-accent/85";

/**
 * The Terms link inside the line that names them: the app's link colour, underlined so it reads as a link without its
 * colour, and never broken across two lines. A coarse pointer: the tap area is 44 dots tall, centred on the words,
 * without moving a line, the way the footer's links do it (`components/site-footer.tsx`). A fixed height and not so
 * many dots added above and below: an Android phone draws these words two dots shorter than an iPhone does, and the
 * added dots came to 42 there. The box's row starts 16 dots under the line, so the two never overlap.
 */
const TERMS_LINK =
  "rounded-xs font-bold whitespace-nowrap text-surf-accent-ink underline underline-offset-3 focus-ring-accent " +
  "coarse:relative coarse:after:absolute coarse:after:inset-x-0 coarse:after:top-1/2 coarse:after:h-11 coarse:after:-translate-y-1/2 coarse:after:content-['']";

/** The mark the move-up window carries where a first purchase's carries its plan's lookup key. */
const MOVE_UP_MARK = "move-up";

/** What the window says for each answer to a first purchase's press that keeps it open. */
const SAID: Record<Exclude<StartCheckoutResult["kind"], "go" | "have-plan" | "words-changed">, string> = {
  "sign-in": BILLING_COPY.refusals.signedOut,
  "not-open": BILLING_COPY.refusals.notOpen,
  "not-agreed": BILLING_COPY.refusals.notAgreed,
  "too-many": BILLING_COPY.refusals.tooMany,
  unfinished: BILLING_COPY.refusals.unfinished,
  "not-yet": BILLING_COPY.refusals.notYet,
  "try-again": BILLING_COPY.refusals.tryAgain,
};

/** The same, for a move up's press. */
const MOVE_UP_SAID: Record<Exclude<StartMoveUpResult["kind"], "go" | "your-plan" | "words-changed">, string> = {
  "sign-in": BILLING_COPY.refusals.signedOut,
  "not-open": BILLING_COPY.refusals.notOpen,
  "not-agreed": BILLING_COPY.refusals.notAgreed,
  "too-many": BILLING_COPY.refusals.tooMany,
  "try-again": BILLING_COPY.refusals.tryAgain,
};

/**
 * The page the shaper was on before the plans page, as this tab remembered it (`components/billing/plan-return.tsx`),
 * or null. It is only ever sent to the server, which matches it against its own list of the app's pages: the browser
 * never goes to it.
 */
function rememberedPath(): string | null {
  try {
    return window.sessionStorage.getItem(PLAN_RETURN_PATH_KEY);
  } catch {
    // A browser that keeps no memory for the visit: they come back to the home page.
    return null;
  }
}

/**
 * The time zone this browser is set to, for the server to write a day in (a plan's renewal day, or the day of a first
 * payment that waits), or null where the browser will not say. Your plan writes its days in the same zone, so they
 * read alike.
 */
function browserTimeZone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone ?? null;
  } catch {
    return null;
  }
}

/** What one press on the window's button came to, whichever kind of window it is. */
type PressAnswer =
  /** Leave for Stripe's page. */
  | { kind: "go"; url: string }
  /**
   * The server's own words, to be shown unticked. `words` is null only when the plan itself is not on offer. `why` is
   * `price` when the price is what changed, and `halfPriceEndedAt` is then the moment half price ended.
   */
  | { kind: "words-changed"; words: AgreementWords | null; version: string; why: "price" | "words"; halfPriceEndedAt: string | null }
  /** The plan can't move up after all: Your plan says how it stands. */
  | { kind: "your-plan" }
  /** A line to say in the window. `readAgain`: the page under the window is read again as well. */
  | { kind: "said"; line: string; readAgain?: boolean };

/** What the window shows for a request: one of the two sets of words, or the Your plan page in its own window. */
type View =
  | { kind: "buy"; lookupKey: string }
  | { kind: "move-up"; words: AgreementWords; version: string }
  | { kind: "your-plan" };

/** A view, and the press it answers. */
interface Found {
  serial: number;
  view: View;
}

/** The first-purchase window for a request's plan. */
const buyView = (request: AgreementRequest): View => ({ kind: "buy", lookupKey: offeredLookupKey(request.tier, request.interval) });

/**
 * What to show for a press that asked the server first, or null for an answer that opens nothing. `ask` is a press on
 * the plan above the shaper's own; `see` is a press on a plan below it.
 */
function viewFor(request: AgreementRequest, answer: MoveUpOfferResult): View | null {
  if (request.want === "see") return answer.kind === "your-plan" || answer.kind === "move-up" ? { kind: "your-plan" } : null;
  switch (answer.kind) {
    case "move-up":
      return { kind: "move-up", words: answer.words, version: answer.wordsVersion };
    case "buy":
    // Signed out in the server's eyes: the first-purchase window, whose own press says to sign in again.
    case "sign-in":
      return buyView(request);
    case "your-plan":
      return { kind: "your-plan" };
    case "not-open":
    case "try-again":
      return null;
  }
}

/** A first purchase's press, as the window reads it. */
async function pressToBuy(lookupKey: string, ticked: boolean, version: string): Promise<PressAnswer> {
  const answer = await startCheckout(lookupKey, ticked, version, rememberedPath() ?? HOME_PATH, browserTimeZone());
  switch (answer.kind) {
    case "go":
      return answer;
    case "words-changed":
      return { kind: "words-changed", words: answer.words, version: answer.version, why: answer.why, halfPriceEndedAt: answer.halfPriceEndedAt };
    case "have-plan":
      // The server has just read their plan from Stripe: the page under the window is read again, so it shows.
      return { kind: "said", line: answer.unlocked ? BILLING_COPY.refusals.havePlan : BILLING_COPY.refusals.planWaiting, readAgain: true };
    default:
      return { kind: "said", line: SAID[answer.kind] };
  }
}

/** A move up's press, as the window reads it. Nothing names the plan, the price or an amount. */
async function pressToMoveUp(ticked: boolean, version: string): Promise<PressAnswer> {
  const answer = await startMoveUp(ticked, version, rememberedPath() ?? HOME_PATH, browserTimeZone());
  switch (answer.kind) {
    case "go":
      return answer;
    case "words-changed":
      // The server says why, as for a first purchase: the price, when an early user's 60 days ended under this window.
      return { kind: "words-changed", words: answer.words, version: answer.wordsVersion, why: answer.why, halfPriceEndedAt: answer.halfPriceEndedAt };
    case "your-plan":
      return { kind: "your-plan" };
    default:
      return { kind: "said", line: MOVE_UP_SAID[answer.kind] };
  }
}

/** The answers that draw the seller's block: who is selling, or that a development copy has no settings for it. */
type SellerDrawn = Extract<SellerLineResult, { kind: "seller" | "not-set" }>;

/** The seller's line as the server answered it, kept while this page stays open so a window opened again asks nothing. */
let sellerKept: SellerDrawn | null = null;
/** The one ask under way, shared by every window that opens before it is answered. */
let sellerAsking: Promise<SellerLineResult> | null = null;

/**
 * Asks the server who is selling, once. An answer that draws a block is kept for the page's life. Any other (signed
 * out, payment not open, or a site that can't show its seller just now) is not kept, so the next window asks again. A
 * call that fails is read as a site with no seller to show: nothing can then be ticked or pressed.
 */
function askSellerLine(): Promise<SellerLineResult> {
  sellerAsking ??= sellerLine()
    .catch((): SellerLineResult => ({ kind: "missing" }))
    .then((answer) => {
      if (answer.kind === "seller" || answer.kind === "not-set") sellerKept = answer;
      else sellerAsking = null;
      return answer;
    });
  return sellerAsking;
}

/** The seller's line for a window that has just opened: null until the server has answered, then its answer. */
function useSellerLine(): SellerLineResult | null {
  const [answer, setAnswer] = useState<SellerLineResult | null>(sellerKept);
  useEffect(() => {
    if (sellerKept !== null) return;
    let gone = false;
    void askSellerLine().then((said) => {
      if (!gone) setAnswer(said);
    });
    return () => {
      gone = true;
    };
  }, []);
  return answer;
}

/** The server asks for no window: one only ever follows a press. */
function noRequest(): AgreementRequest | null {
  return null;
}

/**
 * What the early user's words for one plan are made from, or null when this shaper is shown the normal words: nobody's
 * view, a view with no prices (half price can no longer be started), or a plan that is not on offer.
 * `firstPaymentDay` is the day a plan bought now is first paid for, already written out, or null for a plan charged at
 * the purchase.
 */
function earlyWordsFor(lookupKey: string, early: EarlyUserView | null, termsDay: string, firstPaymentDay: string | null): EarlyAgreementInput | null {
  const plan = offeredPlanOf(lookupKey);
  if (plan === null || early === null || early.cents === null) return null;
  return {
    lookupKey: plan.lookupKey,
    earlyCents: early.cents[plan.tier][plan.interval],
    usualCents: plan.cents,
    freeMonth: early.freeUntil !== null,
    termsDay,
    firstPaymentDay,
    // The top plan, for a shaper whose lower plan was bought in the free month and not yet charged: the window says
    // it takes that plan's place. The server decides the same from its own record, and its words are the ones kept.
    replacesLowerPlan: replacesLowerPlanOf(plan.tier, firstPaymentDay !== null, early.firstPaymentAt == null ? null : early.firstPaymentTier),
  };
}

/**
 * The day a plan bought at `nowMs` is first paid for, written for a time zone (this browser's own when none is
 * named), or null when it is charged at the purchase: nobody's view, no free month open, or its end less than two
 * hours off. The free month's end is the server's, from the view; the rule is the one the server uses at the press.
 */
function firstPaymentDayFor(early: EarlyUserView | null, nowMs: number, timeZone: string | null): string | null {
  const later = firstPaymentLaterAt(early?.freeMonthEnds, nowMs);
  return later === null ? null : planDayText(later, timeZone ?? undefined);
}

export function AgreementWindow({
  early = null,
  termsDay = null,
}: {
  /** What this shaper is owed as an early user, worked out by the server, or null for everyone else. */
  early?: EarlyUserView | null;
  /**
   * The day the Terms of Service are dated, as their own page writes it, read by the server and handed down by the
   * root layout. Null when the server could not read it: then no first plan can be agreed to here.
   */
  termsDay?: string | null;
}) {
  const router = useRouter();
  const shown = useSyncExternalStore(subscribeToAgreementRequests, agreementRequest, noRequest);
  // What the server answered for a press that had to ask it first, kept with the press it answers.
  const [found, setFound] = useState<Found | null>(null);
  // What the request shows now: at once for a first purchase, and nothing while the server is being asked.
  const answered = shown !== null && found !== null && found.serial === shown.serial ? found.view : null;
  const view: View | null = shown === null ? null : shown.want === "agree" ? buyView(shown) : answered;
  const agreement = view !== null && view.kind !== "your-plan" ? view : null;
  const planOpen = view !== null && view.kind === "your-plan";

  // What was last shown stays drawn while its window closes, so its words never blank out on the way.
  const [drawn, setDrawn] = useState<Found | null>(null);
  if (shown !== null && agreement !== null && (drawn === null || drawn.serial !== shown.serial || drawn.view.kind !== agreement.kind)) {
    setDrawn({ serial: shown.serial, view: agreement });
  }
  // The press Your plan was last opened for. Each opening is a new page, so the plan is read again.
  const [planFor, setPlanFor] = useState<number | null>(null);
  if (shown !== null && planOpen && planFor !== shown.serial) setPlanFor(shown.serial);

  // A press that asks the server first: a move up, a first purchase, Your plan, or a line under the card's button.
  useEffect(() => {
    if (shown === null || shown.want === "agree") return;
    const request = shown;
    let gone = false;
    void moveUpOffer(browserTimeZone())
      .catch((): MoveUpOfferResult => ({ kind: "try-again" }))
      .then((answer) => {
        // Put away, or pressed again, while the server was answering: this answer belongs to nothing now.
        if (gone || agreementRequest()?.serial !== request.serial) return;
        const next = viewFor(request, answer);
        if (next !== null) {
          setFound({ serial: request.serial, view: next });
          return;
        }
        clearAgreementRequest();
        // A press on a card below their own has said its line already.
        if (request.want === "ask") sayUnderPlan(request.tier, answer.kind === "not-open" ? PRICING_COPY.notOpen : PRICING_COPY.cantCheck);
      });
    return () => {
      gone = true;
    };
  }, [shown]);

  // Back from Stripe's page by the browser's own Back button, the page comes back just as it was left, with this
  // window still waiting. Put it away.
  useEffect(() => {
    const cameBack = (event: PageTransitionEvent) => {
      if (event.persisted) clearAgreementRequest();
    };
    window.addEventListener("pageshow", cameBack);
    return () => window.removeEventListener("pageshow", cameBack);
  }, []);

  const handleOpenChange = (open: boolean) => {
    if (!open) clearAgreementRequest();
  };

  // The server found the plan can't move up after all: this press now shows Your plan, and the page is read again.
  const showYourPlan = (serial: number) => {
    setFound({ serial, view: { kind: "your-plan" } });
    router.refresh();
  };

  return (
    <>
      <Dialog open={agreement !== null} onOpenChange={handleOpenChange}>
        {/* A new press is a new window: nothing ticked, nothing said. */}
        {drawn !== null && drawn.view.kind === "buy" && (
          <BuyContent key={drawn.serial} serial={drawn.serial} lookupKey={drawn.view.lookupKey} early={early} termsDay={termsDay} />
        )}
        {drawn !== null && drawn.view.kind === "move-up" && (
          <AgreementContent
            key={drawn.serial}
            serial={drawn.serial}
            mark={MOVE_UP_MARK}
            words={drawn.view.words}
            version={drawn.view.version}
            press={pressToMoveUp}
            onYourPlan={() => showYourPlan(drawn.serial)}
          />
        )}
      </Dialog>
      {/* Beside the agreement window and never inside it or a menu: one window at a time. */}
      <YourPlanDialog open={planOpen} onOpenChange={handleOpenChange}>
        {planFor !== null && <YourPlanPage key={planFor} heading={false} onMoveUp={(interval) => requestAgreement("high", interval, "ask")} />}
      </YourPlanDialog>
    </>
  );
}

/**
 * The first-purchase window for one plan: its own words, and a press that starts a checkout. An early user who can
 * still start at half price reads the early user's words and sends their version; everyone else, and an early user
 * whose words can't be said from the view, reads the normal ones. Either way the server has the last word on both.
 *
 * Both sets of words name the Terms of Service by the day the server handed down, and so do their versions. With no
 * day neither can be built, and the window that opens can only be closed (`ClosedContent`).
 */
function BuyContent({ serial, lookupKey, early, termsDay }: { serial: number; lookupKey: string; early: EarlyUserView | null; termsDay: string | null }) {
  // This browser's clock and time zone, read once as the window opens: a window is drawn for one opening, and the
  // server decides again at the press.
  const [opened] = useState(() => ({ ms: Date.now(), timeZone: browserTimeZone() }));
  const said = termsDay === null ? null : earlyWordsFor(lookupKey, early, termsDay, firstPaymentDayFor(early, opened.ms, opened.timeZone));
  const earlyWords = said === null ? null : earlyAgreementWords(said);
  const earlyVersion = said === null ? null : earlyAgreementVersion(said);
  const mine = earlyWords !== null && earlyVersion !== null ? { words: earlyWords, version: earlyVersion } : null;
  const words = mine?.words ?? agreementWords(lookupKey, termsDay);
  const version = mine?.version ?? agreementWordsVersion(termsDay);
  if (words === null || version === null) {
    // No day to name the Terms by, so no words to agree to: the plan's title, the try-again line, and Cancel.
    const closed = agreementClosedWords(lookupKey);
    return closed === null ? null : <ClosedContent mark={lookupKey} title={closed.title} cancel={closed.cancel} />;
  }
  return (
    <AgreementContent serial={serial} mark={lookupKey} words={words} version={version} press={(ticked, sent) => pressToBuy(lookupKey, ticked, sent)} />
  );
}

/** The window's panel and edge, shared by the window itself and the one that can only be closed. */
const WINDOW_CLASS = cn("max-h-[85dvh] overflow-y-auto bg-surf-panel text-surf-ink sm:max-w-sm", LOCK_EDGE);

/**
 * The window when its words can't be built (the day the Terms are dated could not be read): the plan's title, the
 * try-again line where the box and the button would be, and Cancel. There is no box and no button on to Stripe's page,
 * so nothing can be agreed to and nothing is sent to the server.
 */
function ClosedContent({ mark, title, cancel }: { mark: string; title: string; cancel: string }) {
  const windowRef = useRef<HTMLDivElement>(null);
  return (
    <DialogContent ref={windowRef} initialFocus={windowRef} data-agreement={mark} data-agreement-closed showCloseButton={false} className={WINDOW_CLASS}>
      <DialogHeader>
        <DialogTitle data-agreement-title className="leading-snug text-surf-ink">
          {title}
        </DialogTitle>
        <DialogDescription role="status" data-agreement-said className="text-[13px] leading-4 text-surf-ink">
          {BILLING_COPY.refusals.tryAgain}
        </DialogDescription>
      </DialogHeader>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <DialogClose render={<Button type="button" variant="outline" data-lock-exempt data-agreement-cancel />}>{cancel}</DialogClose>
      </div>
    </DialogContent>
  );
}

/**
 * The window itself: the words it is handed, one box, and a button whose press it is handed too. It knows nothing
 * about which kind of window it is; `mark` is what the browser tests find it by.
 */
function AgreementContent({
  serial,
  mark,
  words: first,
  version: firstVersion,
  press,
  onYourPlan,
}: {
  /** The press this window answers. */
  serial: number;
  mark: string;
  words: AgreementWords;
  version: string;
  /** Sends the yes to the server with the version of the words being shown, and reads its answer. */
  press: (ticked: boolean, version: string) => Promise<PressAnswer>;
  /** For a move up: the plan can't move after all. */
  onYourPlan?: () => void;
}) {
  const router = useRouter();
  const [ticked, setTicked] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  // The server's own words and their version, once it has said the ones this page came with are out of date.
  const [fresh, setFresh] = useState<{ words: AgreementWords; version: string } | null>(null);
  // True from a press until its answer is dealt with, and for good once the browser is leaving. Held in a ref as well
  // as on the button, so a second press in the same instant, before the button has been redrawn dimmed, starts nothing.
  const pressed = useRef(false);

  // What takes the focus as the window opens, so it stays at its first line (see the header).
  const windowRef = useRef<HTMLDivElement>(null);
  // The Terms line's own name on the page, so the box can say it is what the yes is given under.
  const termsId = useId();
  // The seller's block's own name on the page, so the box says who is selling as well.
  const sellerId = useId();

  // Who is selling, asked of the server as the window opens. Null until it has answered.
  const seller = useSellerLine();
  // A built site with no seller to show: the try-again line stands where the box and the button would be.
  const noSeller = seller !== null && seller.kind === "missing";
  // Nothing can be ticked or pressed until the server has answered, and never on a site with no seller to show.
  const sellerAnswered = seller !== null && !noSeller;
  const sellerDrawn = seller !== null && (seller.kind === "seller" || seller.kind === "not-set") ? seller : null;

  const words = fresh?.words ?? first;

  const go = async () => {
    if (!sellerAnswered || !ticked || waiting || pressed.current) return;
    pressed.current = true;
    setWaiting(true);
    setSaid(null);
    let answer: PressAnswer;
    try {
      answer = await press(ticked, fresh?.version ?? firstVersion);
    } catch {
      answer = { kind: "said", line: BILLING_COPY.refusals.tryAgain };
    }
    // Closed while the server was answering: they changed their mind, so nothing more happens here.
    if (agreementRequest()?.serial !== serial) return;
    if (answer.kind === "go") {
      // The button stays dimmed, and a press stays refused, while the browser leaves.
      window.location.assign(answer.url);
      return;
    }
    pressed.current = false;
    setWaiting(false);
    if (answer.kind === "words-changed") {
      // The new words take the old ones' place, and the yes given to the old ones is not carried over to them.
      if (answer.words !== null) setFresh({ words: answer.words, version: answer.version });
      setTicked(false);
      // The price is what changed: say so, with the last whole day half price could be started, in this browser's own
      // time zone. With no day to name, and for every other change, the sentence is the one it always was.
      const lastDay = answer.why === "price" ? lastWholeDayText(answer.halfPriceEndedAt) : null;
      setSaid(lastDay !== null ? EARLY_COPY.priceChanged(lastDay) : BILLING_COPY.refusals.wordsChanged);
      return;
    }
    if (answer.kind === "your-plan") {
      onYourPlan?.();
      return;
    }
    setSaid(answer.line);
    if (answer.readAgain) router.refresh();
  };

  return (
    <DialogContent
      ref={windowRef}
      initialFocus={windowRef}
      data-agreement={mark}
      data-agreement-no-seller={noSeller ? "" : undefined}
      showCloseButton={false}
      // The lock windows' panel and edge, on the ordinary ground every other window stands on: this one was asked for.
      className={WINDOW_CLASS}
    >
      <DialogHeader>
        <DialogTitle data-agreement-title className="leading-snug text-surf-ink">
          {words.title}
        </DialogTitle>
        <DialogDescription render={<div />} data-agreement-lines className="flex flex-col gap-1.5 text-surf-ink">
          {words.lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </DialogDescription>
      </DialogHeader>
      {/*
        The line that names the Terms of Service by their date, and under it the box. They are written here the other
        way round and drawn bottom to top: on the screen the line stands above the box, as the stored words have it,
        and in the page's own order the box comes first, so it is still a keyboard's first stop and the link the next.
        Anything added between the two on the screen is written between them here: the seller's block is.
      */}
      <div className="flex flex-col-reverse gap-4">
        {/* One box, in a row 44 dots tall so a finger can't miss it. Not drawn at all on a site with no seller to show. */}
        {!noSeller && (
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-bold text-surf-ink">
            <input
              type="checkbox"
              data-lock-exempt
              data-agreement-tick
              aria-describedby={sellerDrawn === null ? termsId : `${termsId} ${sellerId}`}
              checked={ticked}
              disabled={waiting || !sellerAnswered}
              onChange={(event) => setTicked(event.target.checked)}
              className="size-5 shrink-0 accent-surf-accent"
            />
            <span>{words.tick}</span>
          </label>
        )}
        {/*
          Who is selling (D-19): under the stored words and above the box, in the price sentence's own type and never
          smaller. No part of the stored words. The name and the address are the server's answer and nothing else's.
        */}
        {sellerDrawn !== null && (
          <div id={sellerId} data-agreement-seller={sellerDrawn.kind} className="flex flex-col gap-1.5 text-sm break-words text-surf-ink">
            {sellerDrawn.kind === "seller" ? (
              <>
                <p data-agreement-seller-sold-by>{SELLER_COPY.soldBy(sellerDrawn.name, sellerDrawn.address)}</p>
                <p data-agreement-seller-by-email>{SELLER_BY_EMAIL}</p>
              </>
            ) : (
              <p data-agreement-seller-not-set>{SELLER_COPY.notSet}</p>
            )}
          </div>
        )}
        {/* Six dots under the last sentence, as one sentence stands under another: the rest of the gap is taken back. */}
        <p id={termsId} data-agreement-terms className="-mt-2.5">
          {words.terms.before}
          <a href={TERMS_LINE_ROUTE} target="_blank" rel="noopener noreferrer" data-agreement-terms-link className={TERMS_LINK}>
            {words.terms.link}
          </a>
          {words.terms.after}
        </p>
      </div>
      {/* Always in the window, so a screen reader hears the words arrive. */}
      <p role="status" data-agreement-said className="min-h-4 text-[13px] leading-4 text-surf-ink empty:hidden">
        {noSeller ? BILLING_COPY.refusals.tryAgain : said}
      </p>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <DialogClose render={<Button type="button" variant="outline" data-lock-exempt data-agreement-cancel />}>{words.cancel}</DialogClose>
        {!noSeller && (
          <Button type="button" data-lock-exempt data-agreement-go disabled={!sellerAnswered || !ticked || waiting} onClick={go} className={PRIMARY_CLASS}>
            {words.go}
          </Button>
        )}
      </div>
    </DialogContent>
  );
}
