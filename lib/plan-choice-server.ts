/**
 * Whether the choose-a-plan window asks the shaper on this request, and what it is drawn from (Phase 32, plan 32-06;
 * D-11, D-12, D-14). Server only: a page's own server file asks here and hands the browser a finished answer.
 *
 * **The window's own switch** is the server setting `SHAPER_PLAN_CHOICE`, read here and nowhere else, as a literal. It
 * is on only when it is exactly `1`. It is apart from the switch that starts plans, so the window can be turned on after
 * them and off without them. With plans off, or free for everybody, it asks nobody, and a Preview always has them off.
 *
 * **Who** is the rule's answer (`lib/launch/plan-choice-rule.ts`) over the record the one reader has already read for
 * this request (`resolveEntitlements`), and one read of whether the account has chosen. That read is made only for an
 * account that would be asked, and the read of its last email answer only for one that is.
 *
 * **It fails open.** Anything that can't be read is no window for this request. The log has one fixed line: the
 * database's own error can carry the account's id, so it is never written down.
 *
 * **The prices** are the pricing page's own, from its model, for this shaper. The founders' prices leave the server only
 * inside the view of an account found to be an early user (`lib/early-user-server.ts`), so this file is never imported
 * by anything a browser loads.
 *
 * **A stand-in** for a test, or for the founder at a look: one cookie plays the switch, the session and the record. It is
 * opened only where the dev picker is on. `process.env.NODE_ENV` is read as a literal, which Next writes in as
 * "production" when it builds, so on the live site the cookie is never opened.
 */

import { auth } from "@clerk/nextjs/server";
import { cookies } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { cache } from "react";
import { db } from "@/lib/db/client";
import { latestEmailAnswer, planChoiceOf } from "@/lib/db/plan-choice-writes";
import { earlyUserViewOf, resolveEarlyUser } from "@/lib/early-user-server";
import { resolveEntitlements } from "@/lib/entitlements-server";
import type { EarlyUserView } from "@/lib/entitlements/founding";
import { earlyStanding, tierViewEnabled } from "@/lib/entitlements/reader";
import { isFounderClaims } from "@/lib/founder";
import {
  PLAN_CHOICE_COOKIE,
  planChoiceAskedAs,
  playedPlanChoiceOf,
  type AskedAs,
  type OfferedPlan,
  type PlanChoiceAsk,
  type PlanChoiceFacts,
  type PlayedPlanChoice,
} from "@/lib/launch/plan-choice-rule";
import { buildPricingModel } from "@/lib/pricing/pricing-model";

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
