"use client";

/**
 * The button at the foot of a plan's card on the pricing page (Phase 27, BILL-01), and the mark that stands there on the
 * plan a signed-in shaper already has.
 *
 * The free card's Start Designing goes to the home page. A paid card's Choose asks one rule, `choosePlan`, what to do
 * with what the page knows about the shaper (Phase 29):
 *
 * - Signed out: the app's sign-in card opens, and the card pressed is remembered in this tab for the visit. Once the
 *   page knows the shaper is signed in, the same plan is chosen for them by itself, as if they had pressed again: the
 *   agreement window opens, or the line under the button says why not. Closing the sign-in card without signing in
 *   forgets the card. (Plan 29-11.)
 * - Their plan could not be read: a line under the button says so, and they can press again.
 * - No paid plan, and a paid card pressed: the agreement window is asked for. It is drawn once for the whole app,
 *   beside the top bar (`components/billing/agreement-window.tsx`), so this file imports no billing code; it asks
 *   through `lib/pricing/choose-plan.ts` and shows, under the button, whatever line the window writes back.
 * - On the lower paid plan, pressing the higher one (plan 29-06): the window is asked for the same way, and asks the
 *   server first. A plan that is paid for is offered the move up, paying only the difference; a plan that was given
 *   buys as anyone does; a plan that can't move from here opens Your plan.
 * - A card below the plan they hold: a line says they are on a higher plan, and where the server finds a plan they
 *   pay for, Your plan opens, since that is where a plan is changed.
 *
 * An early user in the free month (Phase 30, D-06, D-24): the plan the free month gives them is already theirs, so its
 * card carries the Your plan mark, and under it a button to keep that plan. That button asks for the agreement window
 * for that same plan, which is not a move to another plan: `choosePlan` would send it to Your plan, so it asks
 * directly. Whether the free month really is what they are on was the server's answer when it drew the page, and the
 * server decides again at the press.
 *
 * Nothing is paid on the day a plan is bought in the free month (D-24): the first payment waits for the day the free
 * month ends. So neither button says that paying starts now. The one that keeps the plan says what it costs, the price
 * its card shows for the period picked, handed down by the card. The other paid card's button says that plan can be had
 * now, in place of Choose, and is pressed exactly as Choose is. After the free month it is Choose again. Both buttons
 * keep the one mark the tests find them by.
 *
 * The button is never greyed and never blocked, so nobody is left pressing something that says nothing.
 */

import { useUser } from "@clerk/nextjs";
import { CheckIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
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

/** Where the card a visitor pressed is kept while they sign in: this tab's own memory, for the visit. */
const CHOSEN_KEY = "shaper-plan-chosen";
const INTERVALS: readonly PricingInterval[] = ["month", "year"];
/** What is kept: the plan's own id and how it is paid, and nothing else. */
const chosenText = (tier: PaidTierId, interval: PricingInterval) => `${tier}:${interval}`;

function rememberChosen(tier: PaidTierId, interval: PricingInterval): void {
  try {
    window.sessionStorage.setItem(CHOSEN_KEY, chosenText(tier, interval));
  } catch {
    // A browser that keeps no memory for the visit: they press Choose again once signed in.
  }
}

function forgetChosen(): void {
  try {
    window.sessionStorage.removeItem(CHOSEN_KEY);
  } catch {
    // Nothing was kept.
  }
}

/** How this card was to be paid when a visitor pressed it, or null when it is not the card they pressed. */
function chosenInterval(tier: PaidTierId): PricingInterval | null {
  try {
    const kept = window.sessionStorage.getItem(CHOSEN_KEY);
    return INTERVALS.find((interval) => chosenText(tier, interval) === kept) ?? null;
  } catch {
    return null;
  }
}

/** What a signed-in shaper's choice of a plan does: the agreement window, or the line under the button that says why not. */
function carryOut(answer: Exclude<ReturnType<typeof choosePlan>, { kind: "sign-in" }>, tier: PaidTierId, interval: PricingInterval): void {
  switch (answer.kind) {
    case "agree":
    case "ask":
      // `ask`: the window asks the server first whether this is a move up, a first purchase or one for Your plan.
      requestAgreement(tier, interval, answer.kind);
      return;
    case "your-plan":
      // The request first, since a new request clears every line; then the line, which stays whatever the server says.
      requestAgreement(tier, interval, "see");
      sayUnderPlan(tier, PRICING_COPY.onHigherPlan);
      return;
    case "not-open":
      sayUnderPlan(tier, PRICING_COPY.cantCheck);
      return;
  }
}

/**
 * Sign in, then carry on. When this is the card a visitor pressed before signing in, and the page now knows them as
 * signed in, the same plan is chosen for them once. The page only learns of a sign-in when it is read again, so it is
 * read again here the moment the sign-in card reports a session (the sign-in card reads the page again only for the
 * lock windows, `components/locks/locks-source.test.ts`).
 */
function useCarryOnAfterSignIn(tier: TierId, current: boolean): void {
  const { signedIn, tier: held, unreadable } = useEntitlements();
  const { isSignedIn } = useUser();
  const router = useRouter();

  useEffect(() => {
    if (tier === "free") return;
    const interval = chosenInterval(tier);
    if (interval === null) return;
    if (!signedIn) {
      if (isSignedIn === true) router.refresh();
      return;
    }
    // Once only: a reload, or the next visit to this page, chooses nothing by itself.
    forgetChosen();
    // Signed in, it turns out to be the plan they already hold: its card shows the mark, and there is nothing to choose.
    if (current) return;
    const answer = choosePlan({ signedIn, held, unreadable }, tier);
    if (answer.kind !== "sign-in") carryOut(answer, tier, interval);
  }, [tier, current, signedIn, held, unreadable, isSignedIn, router]);
}

function ChooseButton({ tier, name, interval, inFreeMonth = false }: { tier: PaidTierId; name: string; interval: PricingInterval; inFreeMonth?: boolean }) {
  const { signedIn, tier: held, unreadable } = useEntitlements();
  const { isSignedIn } = useUser();
  const [signInOpen, setSignInOpen] = useState(false);

  const press = () => {
    const answer = choosePlan({ signedIn, held, unreadable }, tier);
    if (answer.kind === "sign-in") {
      rememberChosen(tier, interval);
      setSignInOpen(true);
    } else carryOut(answer, tier, interval);
  };

  const handleSignInOpen = (open: boolean) => {
    setSignInOpen(open);
    // Closed without signing in: they changed their mind, so nothing is chosen for them later.
    if (!open && isSignedIn !== true) forgetChosen();
  };

  return (
    <div className="relative">
      {/* In an early user's free month the button says the plan can be had now, and carries that button's own mark. */}
      <Button
        type="button"
        data-pricing-choose={inFreeMonth ? undefined : tier}
        data-pricing-start-paying={inFreeMonth ? tier : undefined}
        onClick={press}
        className={cn(PLAN_BUTTON, CHOOSE_COLOURS)}
      >
        {inFreeMonth ? PRICING_COPY.early.getPlanNow(name) : PRICING_COPY.choose(name)}
      </Button>
      <PlanLine tier={tier} />
      {/* Beside the button, never inside a menu. Opened as every other sign-in card in the app is. */}
      {!signedIn && <SignInDialog open={signInOpen} onOpenChange={handleSignInOpen} title={PRICING_COPY.signInToChoose} />}
    </div>
  );
}

/**
 * The free month's own card, for an early user: the Your plan mark, and under it the button that keeps this same plan
 * once the free month ends. The agreement window says what that costs, that nothing is paid today, and the day the
 * plan starts.
 *
 * With its price the label is the longest on any card, so where the three cards stand side by side on a narrow screen,
 * and only there, it is written a size smaller, to stay on one line inside the button. The card's own width decides.
 */
function StartPaying({ tier, name, interval, price }: { tier: PaidTierId; name: string; interval: PricingInterval; price: string }) {
  return (
    <div className="@container flex flex-col gap-2">
      <YourPlan className="h-11 rounded-lg bg-surf-well" />
      <Button
        type="button"
        data-pricing-start-paying={tier}
        onClick={() => requestAgreement(tier, interval, "agree")}
        className={cn(PLAN_BUTTON, "@max-[235px]:text-xs", CHOOSE_COLOURS)}
      >
        {PRICING_COPY.early.keepPlan(name, price, interval)}
      </Button>
    </div>
  );
}

export function PlanButton({
  tier,
  name,
  interval,
  current,
  freeMonth = false,
  price = null,
}: {
  tier: TierId;
  name: string;
  interval: PricingInterval;
  /** True on the plan this signed-in shaper has. */
  current: boolean;
  /** True on a paid card for an early user while the free month is what they are on, as the server said. */
  freeMonth?: boolean;
  /** The price the card shows for the period picked, as it is written there. Only the free month's own card says it. */
  price?: string | null;
}) {
  useCarryOnAfterSignIn(tier, current);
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
  if (current) return freeMonth && price !== null ? <StartPaying tier={tier} name={name} interval={interval} price={price} /> : <YourPlan className="h-11 rounded-lg bg-surf-well" />;
  return <ChooseButton tier={tier} name={name} interval={interval} inFreeMonth={freeMonth} />;
}
