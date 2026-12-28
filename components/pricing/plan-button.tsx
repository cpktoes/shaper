"use client";

/**
 * The button at the foot of a plan's card on the pricing page (Phase 27, BILL-01), and the mark that stands there on the
 * plan a signed-in shaper already has.
 *
 * The free card's Start Designing goes to the home page. A paid card's Choose asks one rule, `choosePlan`, what to do
 * with what the page knows about the shaper (Phase 29):
 *
 * - Signed out: the app's sign-in card opens.
 * - Their plan could not be read: a line under the button says so, and they can press again.
 * - A plan above the one they hold: the agreement window is asked for. It is drawn once for the whole app, beside the
 *   top bar (`components/billing/agreement-window.tsx`), so this file imports no billing code; it asks through
 *   `lib/pricing/choose-plan.ts` and shows, under the button, whatever line the window writes back.
 * - The plan they hold or one below it: a line says where a plan is changed.
 *
 * The button is never greyed and never blocked, so nobody is left pressing something that says nothing.
 */

import { CheckIcon } from "lucide-react";
import Link from "next/link";
import { useCallback, useState, useSyncExternalStore } from "react";
import { SignInDialog } from "@/components/auth/sign-in-dialog";
import { useEntitlements } from "@/components/entitlements-provider";
import { Button, buttonVariants } from "@/components/ui/button";
import type { PaidTierId, TierId } from "@/lib/entitlements/tier-table";
import { choosePlan, lineUnderPlan, requestAgreement, sayUnderPlan, subscribeToAgreementRequests } from "@/lib/pricing/choose-plan";
import { PRICING_COPY } from "@/lib/pricing/pricing-copy";
import type { PricingInterval } from "@/lib/pricing/pricing-model";
import { cn } from "@/lib/utils";

/**
 * Full width, and 44 dots tall for a mouse and a finger alike: the approved mock-up's button. Both buttons are built on
 * the shared button's default look, not its outline one, whose own dark-theme fill would paint over these colours.
 */
const PLAN_BUTTON = "h-11 coarse:h-11 w-full text-sm font-bold";
const START_COLOURS = "border-surf-line bg-surf-ground text-surf-ink hover:bg-surf-well";
/** The app's primary button, in the accent colour. */
const CHOOSE_COLOURS = "border-surf-on-accent bg-surf-accent text-surf-on-accent hover:bg-surf-accent/85";

function YourPlan({ className }: { className?: string }) {
  return (
    <p data-pricing-your-plan className={cn("flex items-center justify-center gap-1.5 text-sm font-bold text-surf-ink", className)}>
      <CheckIcon aria-hidden className="size-4 text-surf-accent-ink" />
      {PRICING_COPY.yourPlan}
    </p>
  );
}

/** The server draws no line: a line only ever follows a press. */
function noLine(): string | null {
  return null;
}

/**
 * The line under a paid card's button or mark. Drawn in the card's own bottom room, so nothing moves when it appears,
 * and always on the page, so a screen reader hears the words arrive.
 */
function PlanLine({ tier }: { tier: PaidTierId }) {
  const readLine = useCallback(() => lineUnderPlan(tier), [tier]);
  const line = useSyncExternalStore(subscribeToAgreementRequests, readLine, noLine);
  return (
    <p role="status" className="absolute inset-x-0 top-full mt-1 text-center text-[13px] leading-4 text-surf-ink">
      {line !== null && <span data-pricing-line>{line}</span>}
    </p>
  );
}

function ChooseButton({ tier, name, interval }: { tier: PaidTierId; name: string; interval: PricingInterval }) {
  const { signedIn, tier: held, unreadable } = useEntitlements();
  const [signInOpen, setSignInOpen] = useState(false);

  const press = () => {
    const answer = choosePlan({ signedIn, held, unreadable }, tier);
    if (answer.kind === "sign-in") setSignInOpen(true);
    else if (answer.kind === "agree") requestAgreement(tier, interval);
    else sayUnderPlan(tier, answer.kind === "not-open" ? PRICING_COPY.cantCheck : PRICING_COPY.onHigherPlan);
  };

  return (
    <div className="relative">
      <Button type="button" data-pricing-choose={tier} onClick={press} className={cn(PLAN_BUTTON, CHOOSE_COLOURS)}>
        {PRICING_COPY.choose(name)}
      </Button>
      <PlanLine tier={tier} />
      {/* Beside the button, never inside a menu. Opened as every other sign-in card in the app is. */}
      {!signedIn && <SignInDialog open={signInOpen} onOpenChange={setSignInOpen} title={PRICING_COPY.signInToChoose} />}
    </div>
  );
}

export function PlanButton({
  tier,
  name,
  interval,
  current,
}: {
  tier: TierId;
  name: string;
  interval: PricingInterval;
  /** True on the plan this signed-in shaper has. */
  current: boolean;
}) {
  if (tier === "free") {
    return (
      <div className="flex flex-col gap-2">
        {current && <YourPlan />}
        <Link href="/" data-pricing-start className={cn(buttonVariants(), PLAN_BUTTON, START_COLOURS)}>
          {PRICING_COPY.start}
        </Link>
      </div>
    );
  }
  if (current) return <YourPlan className="h-11 rounded-lg bg-surf-well" />;
  return <ChooseButton tier={tier} name={name} interval={interval} />;
}
