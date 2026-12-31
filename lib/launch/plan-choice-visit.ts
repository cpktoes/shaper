/**
 * The choose-a-plan window, kept shut for the rest of a visit (Phase 32, plan 32-06). Two things keep it shut:
 *
 * - **An answer.** One press closes it, whether or not the answer could be kept, and it stays closed for the visit. If
 *   nothing was kept, or a plan was left unbought, the server asks again at the next one. The mark is in the visit's own
 *   storage, and in this page's memory as well for a browser that blocks storage.
 * - **The way back from Stripe's page.** That page's address carries a mark (`lib/billing/return-path.ts`), and the app
 *   takes it off at once, often before this window is awake. So the address this load came with is read from the
 *   browser's own record of the load, which nothing changes. The window stays shut for as long as that page is open.
 */

import { PLAN_MARK, planMarkOf } from "@/lib/billing/return-path";

export const PLAN_CHOICE_ANSWERED_KEY = "shaper-choose-plan-answered";
const ANSWERED = "yes";

let answeredHere = false;
const listeners = new Set<() => void>();

function changed(): void {
  for (const listener of listeners) listener();
}

function answeredThisVisit(): boolean {
  if (answeredHere) return true;
  try {
    return sessionStorage.getItem(PLAN_CHOICE_ANSWERED_KEY) === ANSWERED;
  } catch {
    return false;
  }
}

/** True when an address carries either of the marks Stripe's page sends a shaper back with. */
export function carriesPlanMark(address: string): boolean {
  try {
    return planMarkOf(new URL(address).searchParams.get(PLAN_MARK)) !== null;
  } catch {
    return false;
  }
}

function cameBackFromStripe(): boolean {
  if (carriesPlanMark(window.location.href)) return true;
  const load = performance.getEntriesByType?.("navigation")[0];
  return load !== undefined && carriesPlanMark(load.name);
}

/** True while the window stays shut in this browser, whatever the server asks. */
export function planChoiceShut(): boolean {
  return answeredThisVisit() || cameBackFromStripe();
}

/** Keeps the window shut for the rest of this visit. */
export function shutPlanChoice(): void {
  answeredHere = true;
  try {
    sessionStorage.setItem(PLAN_CHOICE_ANSWERED_KEY, ANSWERED);
  } catch {
    // Storage blocked: it stays shut for as long as this page is open.
  }
  changed();
}

/** Opens it again: the paid plan's button had something to say in place of the payment window. */
export function reopenPlanChoice(): void {
  answeredHere = false;
  try {
    sessionStorage.removeItem(PLAN_CHOICE_ANSWERED_KEY);
  } catch {
    // Nothing was kept.
  }
  changed();
}

/** Tells a listener about every change above. Answers the function that stops it. */
export function subscribeToPlanChoice(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
