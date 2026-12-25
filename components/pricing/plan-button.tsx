"use client";

/**
 * The button at the foot of a plan's card on the pricing page (Phase 27, BILL-01), and the mark that stands there on the
 * plan a signed-in shaper already has.
 *
 * The free card's Start Designing goes to the home page. A paid card's Choose asks one function, `choosePlan`, and shows
 * what it answers. Until Phase 29 builds checkout that answer is always "Payment isn't open yet.", said under the
 * button, with the address unchanged; Phase 29 changes `choosePlan` and not this file. The button is never greyed and
 * never blocked, so nobody is left pressing something that says nothing.
 */

import { CheckIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import type { PaidTierId, TierId } from "@/lib/entitlements/tier-table";
import { choosePlan } from "@/lib/pricing/choose-plan";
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

function ChooseButton({ tier, name, interval }: { tier: PaidTierId; name: string; interval: PricingInterval }) {
  const [notOpen, setNotOpen] = useState(false);
  return (
    <div className="relative">
      <Button
        type="button"
        data-pricing-choose={tier}
        onClick={() => setNotOpen(choosePlan(tier, interval).kind === "not-open")}
        className={cn(PLAN_BUTTON, CHOOSE_COLOURS)}
      >
        {PRICING_COPY.choose(name)}
      </Button>
      {/* Drawn in the card's own bottom room, so nothing moves when it appears. Always on the page, so a screen reader
          hears the words arrive. */}
      <p role="status" className="absolute inset-x-0 top-full mt-1 text-center text-[13px] leading-4 text-surf-ink">
        {notOpen && <span data-pricing-not-open>{PRICING_COPY.notOpen}</span>}
      </p>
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
