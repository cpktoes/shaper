import type { Page } from "@playwright/test";
import { billingStandInFacts, billingStandInLaunch, type BillingStandInChoice } from "../../lib/billing/billing-stand-in";
import { entitlementsFor } from "../../lib/entitlements/reader";
import type { TierId } from "../../lib/entitlements/tier-table";
import { billingStandIn } from "./billing";
import { asShaper } from "./plan";

/**
 * The suite's early users (Phase 30, plan 30-02): a signed-in shaper who had an account before launch day.
 *
 * The stand-in for Stripe has six choices that also say when the pretend shaper's launch moment was
 * (`lib/billing/billing-stand-in.ts`): `early-free`, `early-last-week`, `early-after-free`, `early-after-60`,
 * `early-good-month` and `early-good-late`. What a launch moment is worth is the server's to say, by the reader's own
 * rule, exactly as for a real account: a free month on the lower paid plan, and 60 days in which a plan can be started
 * at half price.
 *
 * `asEarlyUser(page, choice)` plays a signed-in shaper on the plan that choice gives them and sets the stand-in's
 * cookie. The plan is asked of the reader's own rule for the same pretend record the server builds (no grant, the
 * choice's paid facts and its launch moment), so nothing about the free month is decided here: in the free month that
 * is the lower paid plan, with a paid plan it is that plan, and past the free month with no plan it is the free one.
 *
 * To play an account marked by hand (held on the top plan with no end date), which shows no free month and is sold
 * nothing, use `asShaper(page, "high")` with `billingStandIn(page, choice)` in its place.
 *
 * Call it before the first `goto`.
 */
export async function asEarlyUser(page: Page, choice: EarlyChoice): Promise<void> {
  await asShaper(page, earlyUserTier(choice, new Date()));
  await billingStandIn(page, choice);
}

/** The stand-in's choices that are early users. */
export type EarlyChoice = Extract<BillingStandInChoice, `early-${string}`>;

/** The plan a choice's pretend shaper is on at `now`, by the reader's own rule with the new rules on. */
export function earlyUserTier(choice: EarlyChoice, now: Date): TierId {
  const record = { grantTier: null, grantEndsAt: null, ...billingStandInFacts(choice, now), foundingLaunchAt: billingStandInLaunch(choice, now) };
  return entitlementsFor({ record, mode: "on", signedIn: true, view: null, now }).tier;
}
