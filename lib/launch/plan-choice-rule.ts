/**
 * Who the choose-a-plan window asks, and as what (Phase 32, plan 32-06; D-11). From launch day every signed-in shaper is
 * asked once which plan they want. This is the one rule for it: the page asks it before it draws the window, and the
 * action asks it again before it keeps an answer (`lib/plan-choice-asked-server.ts`).
 *
 * - `early`: the free month is what the account is on. The window thanks them and offers to keep the free plan.
 * - `everyone`: every other account that is asked, an early user whose free month is over among them.
 * - null: don't ask. Every doubt ends here, so nobody is ever stopped by a window that should not be there.
 *
 * **The choice decides nothing.** What an account may open is its record's answer alone, before and after. So a shaper
 * who never answers still has the free month, and nothing about access may read a choice.
 *
 * Pure: it reads no setting, cookie, record or clock. What it answers is plain, so a page may hand it to the browser.
 */

import type { PaidTierId } from "@/lib/entitlements/tier-table";

/** As what a shaper is asked. */
export type AskedAs = "early" | "everyone";

/** What the server knows about the caller. Each is asked in this order, and the first that says no is the answer. */
export interface PlanChoiceFacts {
  /** The window's own switch. */
  switchOn: boolean;
  /** Plans are on: not off, and not free for everybody. */
  plansOn: boolean;
  /** A real signed-in session, never a stand-in's. */
  session: boolean;
  /** The account's own record was read. False for a read that failed, and for a picked view, which reads none. */
  recordRead: boolean;
  /** The site owner's account, and any account given the top plan with no end date. Neither is ever sold a plan. */
  owner: boolean;
  /** The free month is what the account is on. */
  onFreeMonth: boolean;
  /** The account is on a paid plan by the reader's own answer. In the free month that is true too. */
  onPaidPlan: boolean;
  /** Whether it has chosen already. Null when that could not be read. */
  chosen: boolean | null;
}

export function planChoiceAskedAs(facts: PlanChoiceFacts): AskedAs | null {
  if (!facts.switchOn || !facts.plansOn || !facts.session || !facts.recordRead || facts.owner) return null;
  // On a paid plan that isn't the free month's: bought, waiting for its first payment, or given by hand.
  if (facts.onPaidPlan && !facts.onFreeMonth) return null;
  if (facts.chosen !== false) return null;
  return facts.onFreeMonth ? "early" : "everyone";
}

/** What was pressed: one of the two free choices, by the plan it names, or a paid plan's button. */
export type PlanPress = "fair" | "good" | "paid";

/** The free choice each form of the window offers, as it is kept. */
export const FREE_CHOICE = { early: "good", everyone: "fair" } as const satisfies Record<AskedAs, PlanPress>;

/**
 * The press a browser sent, or null for anything this form of the window has no button for. So a window that stood open
 * while the free month ended can't keep an answer to words that are no longer true.
 */
export function planPressOf(value: unknown, askedAs: AskedAs): PlanPress | null {
  if (value === "paid") return value;
  return value === FREE_CHOICE[askedAs] ? FREE_CHOICE[askedAs] : null;
}

/** One paid plan in the window: its name, and its price by the month as the pricing page has it for this shaper. */
export interface OfferedPlan {
  readonly tier: PaidTierId;
  readonly name: string;
  readonly cents: number;
  /** The usual price, where the one above is an early user's. */
  readonly usualCents: number | null;
}

/** Everything the window is drawn from. No answer at all is no window. */
export interface PlanChoiceAsk {
  readonly askedAs: AskedAs;
  /** The end of the free month and of the 60 days, as instants, for an early user. The screen names the last whole day of each. */
  readonly days: { readonly freeUntil: string; readonly halfPriceUntil: string } | null;
  readonly plans: readonly OfferedPlan[];
  /** The account's last answer about email, or null for an account that has never answered. */
  readonly saidYesToEmail: boolean | null;
}

/**
 * The cookie that plays the window for one browser: a test's own, or the founder's at a look. It stands in for the
 * switch, the session and the record. The server opens it only where the dev picker is on, which is never in a
 * production build, and with it in play nothing is written.
 */
export const PLAN_CHOICE_COOKIE = "shaper-choose-plan-stand-in";

/** What the cookie can play: each form not yet asked, already answered, and the early form with a save that fails. */
export const PLAN_CHOICE_STATES = ["early", "everyone", "answered", "save-fails"] as const;
export type PlanChoiceState = (typeof PLAN_CHOICE_STATES)[number];

export interface PlayedPlanChoice {
  readonly state: PlanChoiceState;
  /** The last answer about email, or null for none. */
  readonly saidYes: boolean | null;
}

/** The cookie's text: the state alone, or with the last answer about email, `everyone_yes`. */
export function playedPlanChoiceText({ state, saidYes }: PlayedPlanChoice): string {
  return saidYes === null ? state : `${state}_${saidYes ? "yes" : "no"}`;
}

/** What the cookie plays, or null for no cookie and for any other text. */
export function playedPlanChoiceOf(raw: string | undefined): PlayedPlanChoice | null {
  for (const state of PLAN_CHOICE_STATES) {
    for (const saidYes of [null, true, false]) {
      if (raw === playedPlanChoiceText({ state, saidYes })) return { state, saidYes };
    }
  }
  return null;
}
