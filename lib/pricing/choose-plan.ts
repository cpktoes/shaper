/**
 * What pressing Choose on the pricing page does (Phase 27; checkout since Phase 29).
 *
 * Two things live here, both plain TypeScript with no React, no browser API and no network.
 *
 * **The rule** (`choosePlan`). From what the page knows (is the shaper signed in, which plan do they hold, could their
 * plan be read) and which card was pressed, it answers one of five things:
 *
 * - `sign-in`: nobody is signed in, so the sign-in card opens first.
 * - `not-open`: their plan could not be read just now. Nothing is sold on a guess; the button says so and they can
 *   press again.
 * - `agree`: they hold no paid plan and the card is a paid one, so the agreement window opens (the price, that it
 *   renews, the refund, and a box to tick) before Stripe's page.
 * - `ask`: they hold a paid plan and the card is the one above it (plan 29-06). The page can't tell a plan that is
 *   paid for from one that was given, so the server is asked: a plan that is paid for moves up, paying only the
 *   difference, and a plan that was given buys as anyone does.
 * - `your-plan`: the card is the plan they hold or one below it. Changing down is done in Your plan, never by buying.
 *
 * The rule decides what the screen does and nothing more. Whether a checkout is really started is decided again on
 * the server, from the account itself (`app/actions/billing.ts`).
 *
 * **The request** (`requestAgreement` and the functions after it). The agreement window is drawn once for the whole
 * app, beside the top bar, and not by the pricing page: the page's files import no billing code, so that Stripe's
 * price list can never be carried into them (`components/pricing/pricing-source.test.ts`). So the button asks for the
 * window here and the window listens here. The short line a card shows under its own button, for a press that opens
 * no window, is kept here too. Nothing in the request is trusted by the server either.
 *
 * A request also says what the press wants (`want`): the first-purchase window at once (`agree`), the server asked
 * first for a move up, a first purchase or Your plan (`ask`), or Your plan where the server finds a plan paid for
 * (`see`, for a press on a card below the shaper's own).
 */

import { TIER_IDS, type PaidTierId, type TierId } from "@/lib/entitlements/tier-table";
import type { PricingInterval } from "./pricing-model";

/** What the page knows about the shaper pressing the button. */
export interface ChooseFacts {
  signedIn: boolean;
  /** The plan they hold now. */
  held: TierId;
  /** True when their plan could not be read, and `held` is only the stand-in answer. */
  unreadable: boolean;
}

/** What the screen does about a press. */
export type ChoosePlanResult = { kind: "sign-in" } | { kind: "not-open" } | { kind: "agree" } | { kind: "ask" } | { kind: "your-plan" };

export function choosePlan(facts: ChooseFacts, tier: PaidTierId): ChoosePlanResult {
  if (!facts.signedIn) return { kind: "sign-in" };
  if (facts.unreadable) return { kind: "not-open" };
  if (TIER_IDS.indexOf(tier) <= TIER_IDS.indexOf(facts.held)) return { kind: "your-plan" };
  // On a paid plan already, pressing the one above it: a move up or a first purchase, which only the server can tell.
  if (facts.held !== "free") return { kind: "ask" };
  return { kind: "agree" };
}

/**
 * What a press wants of the window. `agree`: the first-purchase window, at once. `ask`: the server is asked first,
 * and answers a move up, a first purchase or Your plan. `see`: Your plan, where the server finds a plan paid for.
 */
export type AgreementWant = "agree" | "ask" | "see";

/** A press that asks for the agreement window: which plan, paid how often, and what the press wants. */
export interface AgreementRequest {
  tier: PaidTierId;
  interval: PricingInterval;
  /** Goes up by one with every press, so the same plan asked for twice is two requests. */
  serial: number;
  want: AgreementWant;
}

let request: AgreementRequest | null = null;
let serial = 0;
let lines: Partial<Record<PaidTierId, string>> = {};
const listeners = new Set<() => void>();

function tell(): void {
  for (const listener of listeners) listener();
}

/**
 * Asks for the agreement window for one plan: at once, or after the server has been asked (`want`). Any line under a
 * card is cleared: it belonged to an earlier press.
 */
export function requestAgreement(tier: PaidTierId, interval: PricingInterval, want: AgreementWant = "agree"): void {
  serial += 1;
  request = { tier, interval, serial, want };
  lines = {};
  tell();
}

/** The request the window is showing, or null. The same object until the next change. */
export function agreementRequest(): AgreementRequest | null {
  return request;
}

/** Puts the request away: the window was closed, or the browser is on its way to Stripe's page. */
export function clearAgreementRequest(): void {
  if (request === null) return;
  request = null;
  tell();
}

/** Sets the line to show under one plan's card, or clears it with null. */
export function sayUnderPlan(tier: PaidTierId, line: string | null): void {
  const next = { ...lines };
  if (line === null) delete next[tier];
  else next[tier] = line;
  lines = next;
  tell();
}

/** The line to show under one plan's card, or null. */
export function lineUnderPlan(tier: PaidTierId): string | null {
  return lines[tier] ?? null;
}

/** Tells a listener about every change above. Answers the function that stops it. */
export function subscribeToAgreementRequests(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
