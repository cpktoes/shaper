/**
 * Whether the choose-a-plan window asks the account on this request, and as what (Phase 32, plan 32-06; D-11, D-14).
 * Server only. The page asks before it draws the window (`lib/plan-choice-server.ts`), and the window's action asks again
 * before it keeps an answer (`app/actions/plan-choice.ts`). It reaches no price and nothing of Stripe's.
 *
 * **The window's own switch** is the server setting `SHAPER_PLAN_CHOICE`, read here and nowhere else, as a literal. It
 * is on only when it is exactly `1`. It is apart from the switch that starts plans, so the window can be turned on after
 * them and off without them. With plans off, or free for everybody, it asks nobody, and a Preview always has them off.
 *
 * **Who** is the rule's answer (`lib/launch/plan-choice-rule.ts`) over the record the one reader has already read for
 * this request (`resolveEntitlements`), and one read of whether the account has chosen. That read is made only for an
 * account that would be asked.
 *
 * **A stand-in** for a test, or for the founder at a look: one cookie plays the switch, the session and the record. It is
 * opened only where the dev picker is on. `process.env.NODE_ENV` is read as a literal, which Next writes in as
 * "production" when it builds, so on the live site the cookie is never opened.
 */

import { auth } from "@clerk/nextjs/server";
import { cookies } from "next/headers";
import { db } from "@/lib/db/client";
import { planChoiceOf } from "@/lib/db/plan-choice-writes";
import { resolveEntitlements } from "@/lib/entitlements-server";
import { tierViewEnabled } from "@/lib/entitlements/reader";
import { isFounderClaims } from "@/lib/founder";
import { PLAN_CHOICE_COOKIE, planChoiceAskedAs, playedPlanChoiceOf, type AskedAs, type PlanChoiceFacts, type PlayedPlanChoice } from "@/lib/launch/plan-choice-rule";

/** What the stand-in's cookie plays on this request, or null. Never opened in a production build. */
export async function playedPlanChoice(): Promise<PlayedPlanChoice | null> {
  if (!tierViewEnabled({ nodeEnv: process.env.NODE_ENV, flag: process.env.SHAPER_TIER_PICKER })) return null;
  return playedPlanChoiceOf((await cookies()).get(PLAN_CHOICE_COOKIE)?.value);
}

/** The account the caller is signed in to and how it is asked, or null for an account that is not. A failed read throws. */
export async function askedNow(): Promise<{ userId: string; askedAs: AskedAs } | null> {
  // Asked first, so with the window off nothing else is looked at.
  const switchOn = process.env.SHAPER_PLAN_CHOICE === "1";
  if (!switchOn) return null;
  const { userId, unreadable, view, entitlements, early, heldForGood } = await resolveEntitlements();
  if (userId === null) return null;
  const { sessionClaims } = await auth();
  const facts: PlanChoiceFacts = {
    switchOn,
    plansOn: entitlements.live,
    session: true,
    recordRead: !unreadable && view === null,
    owner: heldForGood || isFounderClaims(sessionClaims),
    onFreeMonth: early !== null && early.freeUntil !== null,
    onPaidPlan: entitlements.tier !== "free",
    chosen: false,
  };
  if (planChoiceAskedAs(facts) === null) return null;
  const askedAs = planChoiceAskedAs({ ...facts, chosen: (await planChoiceOf(db, userId)) !== null });
  return askedAs === null ? null : { userId, askedAs };
}
