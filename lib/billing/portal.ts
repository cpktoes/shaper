/**
 * Which of Stripe's own pages a Your plan button opens (Phase 29, plan 29-05; D-03, D-05), and the request Stripe is
 * sent for it. Stripe's page is its Customer Portal: a page on Stripe's site where a shaper sees their plan, changes
 * the card, reads their bills and cancels.
 *
 * **Made on the press, never kept.** A page's address lets whoever holds it into one customer's card, bills and plan
 * for a few minutes. So one is made only when a button is pressed, handed straight to that browser, and never stored,
 * logged or drawn into a page (threat T-29-25).
 *
 * **Whose page.** The customer and the plan come from the one row handed in, which the action reads for the signed-in
 * caller and nobody else. Nothing here takes a customer or a plan from anywhere else (threat T-29-24).
 *
 * **Only the manage setup is ever opened.** What Stripe's page offers is decided by the setup it is opened with
 * (`portal-configs.ts`). This file opens the one marked `manage`, where a plan cannot be moved down or switched between
 * monthly and yearly, and no other (threat T-29-27). It finds that setup by its mark, never by a pasted id, and keeps
 * the id in memory for the life of this server: one server holds one Stripe key, so one setup. A setup that can't be
 * found, or that two setups claim to be, opens nothing.
 *
 * That holds whatever price the plan is on, an early user's half price included (Phase 30, plan 30-04): the row this
 * file is handed carries no price, so no price can pick a setup. The old `founders` setup, where a plan on a half price
 * once had its card and cancelling looked after and could be moved between four prices, is retired. The six move-up
 * setups are opened by `move-up.ts` alone, each straight on confirming its one change.
 *
 * **What each button opens.**
 *
 * - The card and the bills: the setup's front page, and nothing opened straight away.
 * - Cancelling: straight on cancelling the row's one plan, and back to the app when it is done. A plan that is already
 *   cancelled opens the front page instead, where Stripe's own button keeps it.
 * - Paying what is owed: the latest bill's own pay page when that bill is open, else the front page, where Stripe
 *   lists what is owed. Only for a plan whose renewal failed (Stripe's `past_due`). A plan that is `active` can have
 *   an open bill too: after a move up whose payment was declined, Stripe leaves the plan active with that bill open
 *   and the change waiting (29-SANDBOX.md). That is not a failed renewal, so its bill is never opened from here, and
 *   Stripe is not even asked for it.
 *
 * **Why the card opens the front page and not Stripe's new-card page.** Stripe can open its page straight on a form
 * for a new card. The founder tried it in the sandbox on 2026-12-28 (29-SANDBOX.md): that form changes only the
 * customer's default card. The plan keeps its own card, goes on charging the old one, and a failed payment stays
 * failed, while the shaper believes it is fixed. With Managed Payments the app may not set the plan's card itself.
 * What does work is the front page, then the plan, then Stripe's button Change payment method: one press there
 * charged the missed bill to the new card, made the plan active and made that card the plan's own. So the card
 * button opens the front page, the Your plan page says where to press, and `PortalSessionParams` has no way to ask for
 * the other page at all (`portal.test.ts` holds that for every page and every kind of plan).
 *
 * Every return goes to one of the app's own pages on the app's own site (`return-path.ts`), with the mark that makes
 * the page read the plan again.
 *
 * Server only. Stripe is handed in (`PortalStripe`), so every rule here is tested with a stand-in and no network.
 */

import type { PortalPage } from "./plan-view";
import { findPortalSetupId, type ObservedPortalSetup } from "./portal-configs";
import { PLAN_MARK_CHANGED, withPlanMark, type ReturnPath } from "./return-path";

export type { PortalPage } from "./plan-view";

/** The setup this file opens, by its mark, and the only one. */
export const PORTAL_SETUP_OPENED = "manage";

/**
 * The request Stripe is sent for one visit to its page. The only thing a visit can open straight away is cancelling:
 * there is no way to write a request here for Stripe's new-card page. See the header.
 */
export interface PortalSessionParams {
  customer: string;
  configuration: string;
  return_url: string;
  flow_data?: {
    type: "subscription_cancel";
    subscription_cancel: { subscription: string };
    after_completion: { type: "redirect"; redirect: { return_url: string } };
  };
}

/** A bill as far as this file reads one: Stripe's word for its state, and the address of its own pay page. */
export interface PortalBill {
  status: string | null;
  payPage: string | null;
}

/** The three requests this file makes of Stripe. The server's own are in `stripe-client.ts`. */
export interface PortalStripe {
  /** The switched-on portal setups, as Stripe holds them. */
  portalSetups(): Promise<ObservedPortalSetup[]>;
  /** Makes one visit to Stripe's page and answers its address, or null when Stripe gave none. */
  createPortalSession(params: PortalSessionParams): Promise<string | null>;
  /** A customer's newest bill, or null when they have none. */
  latestBill(customerId: string): Promise<PortalBill | null>;
}

export interface PortalDeps {
  portal: PortalStripe;
}

/** What this file reads of a shaper's own row. */
export interface PortalRow {
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  paidStatus: string | null;
  paidCancelAt: Date | null;
}

export type PortalAnswer =
  /** Send the browser to this address. */
  | { kind: "go"; url: string }
  /** The account has no customer at Stripe, or no plan that can be cancelled. */
  | { kind: "no-plan" }
  | { kind: "try-again" };

/** Stripe's word for a plan whose renewal failed: the one state whose bill may be paid on its own page from here. */
const PAY_PAGE_STATUS = "past_due";

/** Stripe's words for a plan that can be cancelled from here: one that is running, with a card that works or not. */
const CANCELLABLE = ["active", "trialing", "past_due"];

/**
 * The request for one page, or null when the row has no customer or, for cancelling, no plan to cancel. The pay page
 * is not asked for here: with no bill to open it is the front page.
 */
export function portalSessionParams(input: { page: PortalPage; row: PortalRow; setupId: string; returnUrl: string }): PortalSessionParams | null {
  const { page, row, setupId, returnUrl } = input;
  if (row.stripeCustomerId === null || row.stripeCustomerId === "") return null;
  const front: PortalSessionParams = { customer: row.stripeCustomerId, configuration: setupId, return_url: returnUrl };
  if (page !== "cancel") return front;

  if (row.stripeSubscriptionId === null || row.stripeSubscriptionId === "" || !CANCELLABLE.includes(row.paidStatus ?? "")) return null;
  // Already cancelled: the front page, where Stripe's own button keeps the plan.
  if (row.paidCancelAt !== null) return front;
  return {
    ...front,
    flow_data: {
      type: "subscription_cancel",
      subscription_cancel: { subscription: row.stripeSubscriptionId },
      after_completion: { type: "redirect", redirect: { return_url: returnUrl } },
    },
  };
}

/** The manage setup's id, once found. Held in this server copy's memory alone. */
let keptSetupId: string | null = null;

/** Forgets the kept setup, so the next press looks for it again. For tests, and for a setup Stripe no longer takes. */
export function forgetPortalSetup(): void {
  keptSetupId = null;
}

/** True for Stripe's own answer that the thing asked for does not exist. */
function isMissing(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: unknown }).code === "resource_missing";
}

async function findSetup(deps: PortalDeps): Promise<string | null> {
  return findPortalSetupId(await deps.portal.portalSetups(), PORTAL_SETUP_OPENED);
}

/**
 * The address of the Stripe page a button opens, for the shaper whose row is handed in. A failure of Stripe's is left
 * to the caller, who logs its kind and answers "try again".
 */
export async function portalAddressFor(
  deps: PortalDeps,
  input: { page: PortalPage; row: PortalRow | null; origin: string; returnPath: ReturnPath },
): Promise<PortalAnswer> {
  const { page, row } = input;
  if (row === null || row.stripeCustomerId === null || row.stripeCustomerId === "") return { kind: "no-plan" };

  // Only a failed renewal has a bill to pay from here. See the header.
  if (page === "pay" && row.paidStatus === PAY_PAGE_STATUS) {
    const payPage = await payPageFor(deps, row.stripeCustomerId);
    if (payPage !== null) return { kind: "go", url: payPage };
  }

  const returnUrl = `${input.origin}${withPlanMark(input.returnPath, PLAN_MARK_CHANGED)}`;
  const paramsWith = (setupId: string) => portalSessionParams({ page, row, setupId, returnUrl });
  // Whether there is anything to open does not depend on the setup, so it is settled before Stripe is asked.
  if (paramsWith(PORTAL_SETUP_OPENED) === null) return { kind: "no-plan" };

  const wasKept = keptSetupId !== null;
  let setupId = keptSetupId ?? (await findSetup(deps));
  if (setupId === null) return { kind: "try-again" };

  let url: string | null;
  try {
    url = await deps.portal.createPortalSession(paramsWith(setupId)!);
  } catch (error) {
    keptSetupId = null;
    // A setup found just now that Stripe refuses is a real failure. One kept from earlier may have been made again
    // under a new id since, so it is looked for once more before giving up.
    if (!wasKept || !isMissing(error)) throw error;
    const again = await findSetup(deps);
    if (again === null || again === setupId) throw error;
    setupId = again;
    url = await deps.portal.createPortalSession(paramsWith(setupId)!);
  }
  keptSetupId = setupId;
  return url === null || url === "" ? { kind: "try-again" } : { kind: "go", url };
}

/**
 * The address of the page where a customer's latest bill can be paid, when that bill is open and has one. Null for a
 * bill that is paid, not yet sent, written off or voided, and for no bill or no customer.
 */
export async function payPageFor(deps: PortalDeps, stripeCustomerId: string | null): Promise<string | null> {
  if (stripeCustomerId === null || stripeCustomerId === "") return null;
  const bill = await deps.portal.latestBill(stripeCustomerId);
  if (bill === null || bill.status !== "open" || bill.payPage === null || bill.payPage === "") return null;
  return bill.payPage;
}
