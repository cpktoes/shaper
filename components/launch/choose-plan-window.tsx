"use client";

/**
 * The choose-a-plan window (Phase 32, plan 32-06; D-11, D-12, D-14): from launch day it asks every signed-in shaper once,
 * on the home page or a design page, which plan they want. An early user is thanked and can keep the plan of their free
 * month free, or get the plan above it at half price. Everyone else can start on the free plan, or choose a paid one.
 *
 * **Whether it asks, and as what, is the server's answer** (`resolvePlanChoiceAsk` in `lib/plan-choice-server.ts`). With
 * none this draws nothing. It draws nothing on the server either: it opens once the page is awake, so its days are
 * written in the shaper's own time zone.
 *
 * **It has no cross, and nobody is trapped by that.** One press on the free choice closes it at once, without waiting for
 * the answer to be kept. If it could not be kept, the server asks again at the next visit and never in this one
 * (`lib/launch/plan-choice-visit.ts`). Escape and a press on the ground behind it do nothing, so it is never closed by a
 * slip. The page beneath is never read again or moved.
 *
 * **It buys nothing itself.** A paid plan's button is the pricing page's own (`components/pricing/plan-button.tsx`),
 * which asks for the payment window that is drawn once for the whole app. This window listens for that request, keeps
 * the answer about email, and is shut while the payment window is there, so two windows are never one over the other.
 * If the button has a line to say instead (payment is not open, or the plan could not be read), this window stands
 * again with that line under the button and the free choice still in it.
 *
 * **The box about news and offers is a question of its own and never required.** It starts unticked, or as the shaper's
 * own last answer. Whatever is pressed keeps its state with it, yes or no, when they touched it or have never answered.
 * A box they left alone is not a new answer: this window may have stood open while they changed their mind in another
 * tab, and then the newer answer stands (32-REVIEW-SCREENS IN-02). Compare the Plans keeps nothing.
 *
 * **One thing at a time.** It waits while the Pick a display name box is up, by that box's own rule
 * (`shouldAskDisplayName`), and while a board is named and saved for the first time (`holdPlanChoice`). It opens by itself
 * once they are answered, in the same visit.
 *
 * **Where it stays shut:** on the order form's page, and on the way back from Stripe's page.
 *
 * On a small screen it is never taller than the screen and scrolls inside itself, and it starts at its title. Every word
 * but a paid plan's name, price and button is in `lib/launch/choose-plan-copy.ts`, held to the founder's words page.
 * Mounted beside the strips and never inside a menu, and never printed.
 */

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { answerPlanChoice } from "@/app/actions/plan-choice";
import { useCommunity } from "@/components/community-provider";
import { LOCK_EDGE } from "@/components/locks/plan-lock-dialog";
import { PlanButton } from "@/components/pricing/plan-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { lastWholeDayText } from "@/lib/entitlements/founding";
import type { PaidTierId } from "@/lib/entitlements/tier-table";
import { CHOOSE_PLAN_COPY, EMAIL_BOX_STARTS_TICKED } from "@/lib/launch/choose-plan-copy";
import { FREE_CHOICE, type OfferedPlan, type PlanChoiceAsk, type PlanPress } from "@/lib/launch/plan-choice-rule";
import { planChoiceHeld, planChoiceShut, reopenPlanChoice, shutPlanChoice, subscribeToPlanChoice } from "@/lib/launch/plan-choice-visit";
import { agreementRequest, lineUnderPlan, subscribeToAgreementRequests } from "@/lib/pricing/choose-plan";
import { priceText } from "@/lib/pricing/price-text";
import { PRICING_COPY } from "@/lib/pricing/pricing-copy";
import { PRICING_ROUTE } from "@/lib/pricing/pricing-route";
import { shouldAskDisplayName } from "@/lib/shop/display-name-choice";
import { cn } from "@/lib/utils";

const { early: EARLY, everyone: EVERYONE, email: EMAIL } = CHOOSE_PLAN_COPY;

/** The order form's page. A shaper there is printing, so they are asked on the next page they open. */
const ORDER_FORM_PAGE = "/design/summary";

/** Each plan's band, the theme's own colours, as its card on the pricing page has it. */
const BAND: Record<PaidTierId, string> = {
  low: "bg-surf-tier-low-band text-surf-tier-low-ink",
  high: "bg-surf-tier-high-band text-surf-tier-high-ink",
};

/** The app's primary button, and the pricing page's own for the free plan. Both are 44 dots tall, for a mouse as well. */
const FREE_BUTTON = "h-11 coarse:h-11 w-full text-sm font-bold";
const FREE_COLOURS = {
  early: "border-surf-on-accent bg-surf-accent text-surf-on-accent hover:bg-surf-accent/85",
  everyone: "border-surf-line bg-surf-ground text-surf-ink hover:bg-surf-well",
} as const;

/** What the server draws, and the browser's first draw to match it: nothing yet. See the header. */
const shutOnTheServer = () => true;
const heldOnTheServer = () => false;
const noRequest = () => null;
const noLine = () => null;

/** Keeps an answer; `saidYes` is null when the box gave none. The window never waits for it, and a failure is nothing a shaper has to act on. */
function keep(pressed: PlanPress, saidYes: boolean | null): void {
  void answerPlanChoice(pressed, saidYes).catch(() => {});
}

/** A press on a paid plan's button in this window. `request` is the payment window's own number for it, once it is asked for. */
interface PaidPress {
  tier: PaidTierId;
  saidYes: boolean | null;
  request: number | null;
}

/** Follows a paid press: the payment window asked for, or a line under the button in its place. Answers what notes one. */
function usePaidPress(): (tier: PaidTierId, saidYes: boolean | null) => void {
  const press = useRef<PaidPress | null>(null);
  useEffect(
    () =>
      subscribeToAgreementRequests(() => {
        const mine = press.current;
        if (mine === null) return;
        const request = agreementRequest();
        if (request !== null) {
          if (mine.request === null) {
            mine.request = request.serial;
            shutPlanChoice();
            // After the payment window has asked the server its own question: Next sends one at a time, and that one is waited for.
            window.setTimeout(() => keep("paid", mine.saidYes));
          } else if (mine.request !== request.serial) press.current = null; // A later press, from somewhere else.
        } else if (lineUnderPlan(mine.tier) !== null) {
          press.current = null;
          reopenPlanChoice();
        }
      }),
    [],
  );
  return useCallback((tier, saidYes) => {
    press.current = { tier, saidYes, request: null };
  }, []);
}

/** True while the Pick a display name box is up (`components/community/display-name-dialog.tsx`), by the rule that opens it. */
function useNaming(): boolean {
  const { handoff, displayName, askedByServer } = useCommunity();
  return shouldAskDisplayName(handoff.kind === "signed-in" ? { kind: "signed-in", nameRead: handoff.nameRead, displayName, askedByServer } : { kind: "signed-out" });
}

export function ChoosePlanWindow({ ask }: { /** The server's answer, or null for nothing to ask. */ ask: PlanChoiceAsk | null }) {
  return ask === null ? null : <Asked ask={ask} />;
}

function Asked({ ask }: { ask: PlanChoiceAsk }) {
  const page = usePathname();
  const shut = useSyncExternalStore(subscribeToPlanChoice, planChoiceShut, shutOnTheServer);
  const held = useSyncExternalStore(subscribeToPlanChoice, planChoiceHeld, heldOnTheServer);
  const naming = useNaming();
  const paying = useSyncExternalStore(subscribeToAgreementRequests, agreementRequest, noRequest) !== null;
  // The box as the shaper left it, or null until they touch it. Kept here and not in the window, so it is as it was if the
  // window stands again.
  const [touched, setTouched] = useState<boolean | null>(null);
  const saidYes = touched ?? ask.saidYesToEmail ?? EMAIL_BOX_STARTS_TICKED;
  // Their answer, or null for none: they have answered before, and left the box alone.
  const answer = ask.saidYesToEmail === null ? saidYes : touched;
  const notePaidPress = usePaidPress();
  const title = useRef<HTMLHeadingElement | null>(null);

  const chooseFree = () => {
    shutPlanChoice();
    keep(FREE_CHOICE[ask.askedAs], answer);
  };

  return (
    <Dialog open={!shut && !held && !naming && !paying && page !== ORDER_FORM_PAGE} disablePointerDismissal>
      <DialogContent
        data-print-hide
        data-choose-plan={ask.askedAs}
        showCloseButton={false}
        initialFocus={title}
        overlay={{ className: "print:hidden" }}
        className={cn(
          "max-h-[85dvh] max-shell:gap-3 overflow-y-auto bg-surf-panel text-surf-ink sm:max-w-md print:hidden",
          // A short screen: as tall as it can be and wider, so the free choice is on the screen before anything is scrolled.
          "[@media(max-height:500px)]:max-h-[calc(100dvh-1rem)] [@media(max-height:500px)]:max-w-[min(42rem,calc(100%-2rem))] [@media(max-height:500px)]:gap-2.5",
          LOCK_EDGE,
        )}
      >
        <DialogTitle ref={title} tabIndex={-1} className="text-lg leading-snug font-bold text-surf-ink outline-none">
          {ask.askedAs === "early" ? EARLY.title : EVERYONE.title}
        </DialogTitle>
        <Choices ask={ask} saidYes={saidYes} onSaidYes={setTouched} onFree={chooseFree} onPaid={(tier) => notePaidPress(tier, answer)} />
        <Link
          href={PRICING_ROUTE}
          data-choose-plan-compare
          className="focus-ring-accent justify-self-center rounded-sm font-bold text-surf-accent-ink underline-offset-4 hover:underline coarse:inline-flex coarse:min-h-11 coarse:items-center"
        >
          {CHOOSE_PLAN_COPY.compare}
        </Link>
      </DialogContent>
    </Dialog>
  );
}

/** What is said and what can be pressed, in the order a shaper meets it: the box is above every choice, since each one keeps it. */
function Choices({
  ask,
  saidYes,
  onSaidYes,
  onFree,
  onPaid,
}: {
  ask: PlanChoiceAsk;
  saidYes: boolean;
  onSaidYes: (saidYes: boolean) => void;
  onFree: () => void;
  onPaid: (tier: PaidTierId) => void;
}) {
  const early = ask.askedAs === "early";
  const freeDay = lastWholeDayText(ask.days?.freeUntil ?? null);
  const halfPriceDay = lastWholeDayText(ask.days?.halfPriceUntil ?? null);
  const lines = freeDay !== null && halfPriceDay !== null ? [EARLY.freeMonth(freeDay), EARLY.halfPrice(halfPriceDay), EARLY.boards] : [EVERYONE.designing];

  return (
    <>
      <div className="flex flex-col gap-2 leading-normal">
        {lines.map((line) => (
          <Line key={line} day={line.includes(`${freeDay}`) ? freeDay : halfPriceDay}>
            {line}
          </Line>
        ))}
      </div>
      <EmailBox saidYes={saidYes} onSaidYes={onSaidYes} />
      <div className="flex flex-col gap-1.5">
        <Button type="button" data-lock-exempt data-choose-plan-free onClick={onFree} className={cn(FREE_BUTTON, FREE_COLOURS[ask.askedAs])}>
          {early ? EARLY.keepFree : EVERYONE.startFree}
        </Button>
        {freeDay !== null && (
          <Line day={freeDay} className="text-center text-[13px] text-surf-ink-muted">
            {EARLY.afterFree(freeDay)}
          </Line>
        )}
      </div>
      <div className="flex flex-col gap-2 border-t border-surf-line pt-3">
        <Line>{early ? EARLY.high : EVERYONE.paid}</Line>
        <ul className="flex flex-col gap-2">
          {ask.plans.map((plan) => (
            <PaidPlan key={plan.tier} plan={plan} inFreeMonth={early} onPress={() => onPaid(plan.tier)} />
          ))}
        </ul>
      </div>
    </>
  );
}

/** One sentence. Its day, where it has one, is never broken over two rows. */
function Line({ day = null, className, children }: { day?: string | null; className?: string; children: string }) {
  const at = day === null ? -1 : children.indexOf(day);
  return (
    <p data-choose-plan-line className={cn("leading-normal", className)}>
      {day === null || at < 0 ? (
        children
      ) : (
        <>
          {children.slice(0, at)}
          <span className="whitespace-nowrap">{day}</span>
          {children.slice(at + day.length)}
        </>
      )}
    </p>
  );
}

/** One box, in a row 44 dots tall so a finger can't miss it, and the line under it. */
function EmailBox({ saidYes, onSaidYes }: { saidYes: boolean; onSaidYes: (saidYes: boolean) => void }) {
  const line = useId();
  return (
    <div className="rounded-lg bg-surf-well px-3 pt-1 pb-2.5">
      <label className="flex min-h-11 cursor-pointer items-center gap-3 leading-snug font-bold">
        <input
          type="checkbox"
          data-lock-exempt
          data-choose-plan-email
          aria-describedby={line}
          checked={saidYes}
          onChange={(event) => onSaidYes(event.target.checked)}
          className="size-5 shrink-0 accent-surf-accent"
        />
        <span>{EMAIL.label}</span>
      </label>
      <p id={line} data-choose-plan-email-line className="pl-8 text-[13px] leading-normal">
        {EMAIL.line}
      </p>
    </div>
  );
}

/** One paid plan: its name in its own colours, its price by the month, and the pricing page's own button for it. */
function PaidPlan({ plan: { tier, name, cents, usualCents }, inFreeMonth, onPress }: { plan: OfferedPlan; inFreeMonth: boolean; onPress: () => void }) {
  const readLine = useCallback(() => lineUnderPlan(tier), [tier]);
  // The button writes its own line under itself. It takes no room there, so the row makes some.
  const said = useSyncExternalStore(subscribeToAgreementRequests, readLine, noLine) !== null;
  return (
    <li data-choose-plan-paid={tier} className="overflow-hidden rounded-[10px] border border-surf-line bg-surf-ground">
      <div className="flex items-stretch gap-3 max-shell:gap-2">
        <h3 data-choose-plan-name className={cn("flex w-16 max-shell:w-14 shrink-0 items-center justify-center text-base font-extrabold", BAND[tier])}>
          {name}
        </h3>
        <div className={cn("flex min-w-0 flex-1 items-center justify-between gap-2 py-2 pr-2", said && "pb-11")}>
          {/* On a narrow screen how often stands under the price, so the button has its whole width beside them. */}
          <p data-choose-plan-price className="flex items-baseline gap-x-1 max-shell:flex-col">
            <span className="text-[22px] leading-none font-extrabold tracking-[-0.03em]">{priceText(cents)}</span> <span className="whitespace-nowrap">{PRICING_COPY.aMonth}</span>
          </p>
          <div onClickCapture={onPress} className="w-[9.75rem] shrink-0">
            <PlanButton tier={tier} name={name} interval="month" current={false} freeMonth={inFreeMonth} />
          </div>
        </div>
      </div>
      {usualCents !== null && (
        <p data-choose-plan-usual className="border-t border-surf-line px-3 py-1.5 text-[13px] leading-normal font-bold">
          {PRICING_COPY.early.halfPrice(`${priceText(usualCents)} ${PRICING_COPY.aMonth}`)}
        </p>
      )}
    </li>
  );
}
