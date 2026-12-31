/**
 * What the choose-a-plan window is drawn from on this request (Phase 32, plan 32-06; D-11, D-12, D-14). Server only: a
 * page's own server file asks here and hands the browser a finished answer.
 *
 * **Whether this account is asked, and as what,** is `lib/plan-choice-asked-server.ts`, which the window's action asks
 * again. The two are apart because this file reaches the price list and nothing a browser can call may
 * (`lib/billing/stripe-isolation.test.ts`).
 *
 * **It fails open.** Anything that can't be read is no window for this request. The log has one fixed line: the
 * database's own error can carry the account's id, so it is never written down.
 *
 * **The prices** are the pricing page's own, from its model, for this shaper. The founders' prices leave the server only
 * inside the view of an account found to be an early user (`lib/early-user-server.ts`), so this file is never imported
 * by anything a browser loads.
 */

import { unstable_rethrow } from "next/navigation";
import { cache } from "react";
import { db } from "@/lib/db/client";
import { latestEmailAnswer } from "@/lib/db/plan-choice-writes";
import { earlyUserViewOf, resolveEarlyUser } from "@/lib/early-user-server";
import type { EarlyUserView } from "@/lib/entitlements/founding";
import { earlyStanding } from "@/lib/entitlements/reader";
import type { AskedAs, OfferedPlan, PlanChoiceAsk, PlayedPlanChoice } from "@/lib/launch/plan-choice-rule";
import { askedNow, playedPlanChoice } from "@/lib/plan-choice-asked-server";
import { buildPricingModel } from "@/lib/pricing/pricing-model";

const DAY_MS = 24 * 60 * 60 * 1000;

/** An early user on the second day of their free month, for the stand-in where the page plays no early user of its own. */
function pretendEarlyUser(now: Date): EarlyUserView | null {
  return earlyUserViewOf(earlyStanding({ grantTier: null, grantEndsAt: null, foundingLaunchAt: new Date(now.getTime() - DAY_MS) }, now));
}

/** The window's plans: the one above the free month's for an early user, both for everyone else. */
function plansFor(askedAs: AskedAs, early: EarlyUserView | null): OfferedPlan[] {
  return buildPricingModel(undefined, undefined, { early, paid: null }).cards.flatMap(({ tier, name, cents, usual }) => {
    if (tier === "free" || cents === null || (askedAs === "early" && tier !== "high")) return [];
    return [{ tier, name, cents: cents.month, usualCents: usual?.month ?? null }];
  });
}

/** What the window is drawn from, or null where an early user's days or prices are not all there. */
function askOf(askedAs: AskedAs, early: EarlyUserView | null, saidYesToEmail: boolean): PlanChoiceAsk | null {
  if (askedAs === "everyone") return { askedAs, days: null, plans: plansFor(askedAs, early), saidYesToEmail };
  if (early === null || early.freeUntil === null || early.halfPriceUntil === null || early.cents === null) return null;
  return { askedAs, days: { freeUntil: early.freeUntil, halfPriceUntil: early.halfPriceUntil }, plans: plansFor(askedAs, early), saidYesToEmail };
}

async function playedAsk({ state, saidYes }: PlayedPlanChoice): Promise<PlanChoiceAsk | null> {
  if (state === "answered") return null;
  const early = await resolveEarlyUser();
  if (state === "everyone") return askOf("everyone", early, saidYes === true);
  return askOf("early", early?.freeUntil ? early : pretendEarlyUser(new Date()), saidYes === true);
}

/** Said in the server's log when it could not be told whether to ask. One fixed sentence: no id and no error text. */
const COULD_NOT_TELL = "plan choice: could not tell whether to ask, so this visit goes on without the window";

/** This request's answer, worked out. `resolvePlanChoiceAsk` is the same thing remembered for the request. */
export async function resolvePlanChoiceAskNow(): Promise<PlanChoiceAsk | null> {
  try {
    const played = await playedPlanChoice();
    if (played !== null) return await playedAsk(played);
    const asked = await askedNow();
    if (asked === null) return null;
    const [early, last] = await Promise.all([resolveEarlyUser(), latestEmailAnswer(db, asked.userId)]);
    return askOf(asked.askedAs, early, last?.saidYes === true);
  } catch (error) {
    // Next's own signal that a page can't be built ahead of time is not a failed read.
    unstable_rethrow(error);
    console.error(COULD_NOT_TELL);
    return null;
  }
}

/** What the window is drawn from on this request, or null for no window. Remembered for the request. */
export const resolvePlanChoiceAsk = cache(resolvePlanChoiceAskNow);
