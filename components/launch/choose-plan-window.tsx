"use client";

/**
 * The choose-a-plan window (Phase 32, plan 32-06; D-11): from launch day it asks every signed-in shaper once, on the
 * home page or a design page, which plan they want. An early user is thanked and can keep the GOOD plan free; everyone
 * else can start on the free plan.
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
 * Every word is in `lib/launch/choose-plan-copy.ts`, held to the founder's words page. Mounted beside the strips and
 * never inside a menu, and never printed.
 */

import { useRef, useSyncExternalStore } from "react";
import { answerPlanChoice } from "@/app/actions/plan-choice";
import { LOCK_EDGE } from "@/components/locks/plan-lock-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { lastWholeDayText } from "@/lib/entitlements/founding";
import { CHOOSE_PLAN_COPY } from "@/lib/launch/choose-plan-copy";
import { FREE_CHOICE, type PlanChoiceAsk } from "@/lib/launch/plan-choice-rule";
import { planChoiceShut, shutPlanChoice, subscribeToPlanChoice } from "@/lib/launch/plan-choice-visit";
import { cn } from "@/lib/utils";

const { early: EARLY, everyone: EVERYONE } = CHOOSE_PLAN_COPY;

/** What the server draws, and the browser's first draw to match it: nothing yet. See the header. */
const shutOnTheServer = () => true;

/** Keeps an answer. The window never waits for it, and a failure is nothing a shaper has to act on. */
function keep(pressed: "fair" | "good" | "paid", saidYes: boolean): void {
  void answerPlanChoice(pressed, saidYes).catch(() => {});
}

export function ChoosePlanWindow({ ask }: { /** The server's answer, or null for nothing to ask. */ ask: PlanChoiceAsk | null }) {
  return ask === null ? null : <Asked ask={ask} />;
}

function Asked({ ask }: { ask: PlanChoiceAsk }) {
  const shut = useSyncExternalStore(subscribeToPlanChoice, planChoiceShut, shutOnTheServer);
  return (
    <Dialog open={!shut} disablePointerDismissal>
      {!shut && <Question ask={ask} />}
    </Dialog>
  );
}

function Question({ ask }: { ask: PlanChoiceAsk }) {
  const title = useRef<HTMLHeadingElement | null>(null);
  const early = ask.askedAs === "early";
  const freeDay = ask.days === null ? null : lastWholeDayText(ask.days.freeUntil);
  const halfPriceDay = ask.days === null ? null : lastWholeDayText(ask.days.halfPriceUntil);
  const lines =
    freeDay !== null && halfPriceDay !== null ? [EARLY.freeMonth(freeDay), EARLY.halfPrice(halfPriceDay), EARLY.boards] : [EVERYONE.designing];

  const chooseFree = () => {
    shutPlanChoice();
    keep(FREE_CHOICE[ask.askedAs], false);
  };

  return (
    <DialogContent
      data-print-hide
      data-choose-plan={ask.askedAs}
      showCloseButton={false}
      initialFocus={title}
      overlay={{ className: "print:hidden" }}
      className={cn("max-h-[85dvh] overflow-y-auto bg-surf-panel text-surf-ink sm:max-w-md print:hidden", LOCK_EDGE)}
    >
      <DialogTitle ref={title} tabIndex={-1} className="leading-snug text-surf-ink outline-none">
        {early ? EARLY.title : EVERYONE.title}
      </DialogTitle>
      <div className="flex flex-col gap-2 leading-normal">
        {lines.map((line) => (
          <p key={line} data-choose-plan-line>
            {line}
          </p>
        ))}
      </div>
      <Button type="button" data-lock-exempt data-choose-plan-free onClick={chooseFree} className="h-11 coarse:h-11 w-full font-bold">
        {early ? EARLY.keepFree : EVERYONE.startFree}
      </Button>
      {early && freeDay !== null && (
        <p data-choose-plan-line className="text-[13px] leading-normal text-surf-ink-muted">
          {EARLY.afterFree(freeDay)}
        </p>
      )}
    </DialogContent>
  );
}
