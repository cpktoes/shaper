/**
 * What pressing Choose on the pricing page does (Phase 27). Today it starts nothing: checkout is not built, so the
 * answer is `not-open` and the button says "Payment isn't open yet."
 *
 * Phase 29 changes this one function to start checkout for the plan and interval it is handed. The buttons
 * (`components/pricing/plan-button.tsx`) only ask it and show its answer, so they never change.
 */

import type { PaidTierId } from "@/lib/entitlements/tier-table";
import type { PricingInterval } from "./pricing-model";

/** What came of a press. One answer until checkout exists. */
export interface ChoosePlanResult {
  kind: "not-open";
}

export function choosePlan(tier: PaidTierId, interval: PricingInterval): ChoosePlanResult {
  // The two are what checkout will need. Until then every plan answers alike.
  void tier;
  void interval;
  return { kind: "not-open" };
}
