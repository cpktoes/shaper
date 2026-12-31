/**
 * Asking the server for a shaper's plan more than once (Phase 29; Phase 32, 32-REVIEW-SCREENS WR-02). Used on the way
 * back from paying (`components/billing/plan-return.tsx`), where Stripe can be a moment behind its own page.
 *
 * Each round is a list of waits, one before each try. It ends at the first answer that is one: the plan, or that there is
 * nothing to say. When it is dropped the wait under way is taken back at once, so nothing is left running.
 */

import type { RefreshPlanResult } from "@/app/actions/billing";

/** The tries after the first five, behind the note that Stripe is still being asked: 10, 30 and 70 seconds after it shows. */
export const PLAN_LATER_WAITS_MS = [10_000, 20_000, 40_000] as const;

export type FoundPlan = Extract<RefreshPlanResult, { kind: "plan" }>;

/** The plan; nothing to say (signed out, or payment is not open); not yet, after every try; or dropped on the way. */
export type AskedForPlan = FoundPlan | { kind: "nothing-to-say" | "not-yet" | "dropped" };

/** Waits, or answers at once when dropped, with the timer taken back. */
function waited(ms: number, dropped: AbortSignal): Promise<void> {
  return new Promise((done) => {
    if (dropped.aborted) return done();
    const over = () => {
      clearTimeout(timer);
      dropped.removeEventListener("abort", over);
      done();
    };
    const timer = setTimeout(over, ms);
    dropped.addEventListener("abort", over);
  });
}

export async function askForPlan(ask: () => Promise<RefreshPlanResult>, waits: readonly number[], dropped: AbortSignal): Promise<AskedForPlan> {
  for (const wait of waits) {
    if (wait > 0) await waited(wait, dropped);
    if (dropped.aborted) return { kind: "dropped" };
    let answer: RefreshPlanResult;
    try {
      answer = await ask();
    } catch {
      answer = { kind: "try-again" };
    }
    if (dropped.aborted) return { kind: "dropped" };
    if (answer.kind === "plan") return answer;
    // Signed out, or payment is not open here: the mark was typed, or the session ended.
    if (answer.kind === "sign-in" || answer.kind === "not-open") return { kind: "nothing-to-say" };
  }
  return { kind: "not-yet" };
}
