"use server";

/**
 * Server Actions for paying (Phase 29, BILL-02): starting a checkout, and reading the caller's own plan again on the
 * way back from Stripe's page.
 *
 * **Who is always the session.** Each action awaits `auth()` first and takes no account, customer or plan id: the
 * account is the signed-in caller's own, and the Stripe customer is the one stored on that account's record
 * (`lib/db/ownership.test.ts` walks this file).
 *
 * **What the browser sends is checked, never trusted.** `startCheckout` takes which plan (a lookup key), the tick, the
 * version of the words that were shown and the page to come back to. Each arrives as `unknown`. The key is matched
 * against the four plans on offer, the tick must be exactly true, the version must be this build's, and the page is
 * matched against the app's own pages (`lib/billing/return-path.ts`). The site to come back to is the browser's own
 * Origin matched against a fixed list, never echoed. No price, amount or customer is ever taken from the browser.
 *
 * **Payment is open only where the new rules are on.** Each action asks the one reader (`requireEntitlements`) and
 * goes on only when its answer is live, so with the go-live switch off or at interim these actions do nothing at all.
 * They also need a Stripe key that may be used here (`lib/billing/stripe-client.ts`); without one, payment is not open.
 *
 * **Unlocking is not done here.** A checkout that is paid for unlocks nothing by itself: the plan is read from Stripe
 * on the server (`syncForOwner`) and the reader decides. `refreshMyPlan` is that read, for the page the shaper lands
 * on. Anyone can call it at any time; it can only ever write what Stripe says about the caller's own customer.
 *
 * Stripe, the database and the clock all come from `billingDepsForServer()`. A failure is logged as a fixed line and
 * the kind of error, never a message, a key or an id, and the caller is told to try again.
 */

import { auth } from "@clerk/nextjs/server";
import { headers } from "next/headers";
import { startCheckoutFor } from "@/lib/billing/checkout";
import { allowedOrigin, safeReturnPath } from "@/lib/billing/return-path";
import { billingDepsForServer } from "@/lib/billing/server-deps";
import { describeStripeError } from "@/lib/billing/stripe-client";
import { syncForOwner } from "@/lib/billing/sync";
import { requireEntitlements } from "@/lib/entitlements-server";
import type { PaidTierId } from "@/lib/entitlements/tier-table";

/** What starting a checkout answers. Only `go` sends the browser anywhere. */
export type StartCheckoutResult =
  /** Send the browser to Stripe's page at this address. */
  | { kind: "go"; url: string }
  | { kind: "sign-in" }
  /** Payment is not open here: the new rules are not on, there is no usable key, or this is not the app's own site. */
  | { kind: "not-open" }
  /** They already have a plan. `unlocked` is false when it is waiting on a payment. */
  | { kind: "have-plan"; unlocked: boolean }
  | { kind: "words-changed" }
  | { kind: "not-agreed" }
  | { kind: "too-many" }
  | { kind: "try-again" };

/** What reading the caller's plan again answers. */
export type RefreshPlanResult =
  | { kind: "sign-in" }
  | { kind: "not-open" }
  /** A paid plan is in force, on this tier. */
  | { kind: "plan"; tier: PaidTierId }
  /** No paid plan is in force yet. On the way back from paying, the page asks again in a moment. */
  | { kind: "no-plan" }
  | { kind: "try-again" };

/** True when the caller's plan could be read and the new rules are on. False for off and interim; a throw for unreadable. */
async function paymentIsOpen(): Promise<boolean> {
  return (await requireEntitlements()).live;
}

export async function startCheckout(lookupKey: unknown, agreed: unknown, wordsVersion: unknown, returnTo: unknown): Promise<StartCheckoutResult> {
  const { userId } = await auth();
  if (!userId) return { kind: "sign-in" };

  let open: boolean;
  try {
    open = await paymentIsOpen();
  } catch {
    // Their plan could not be read. Nothing is sold on a guess.
    return { kind: "try-again" };
  }
  if (!open) return { kind: "not-open" };

  const deps = billingDepsForServer();
  if (deps === null) return { kind: "not-open" };

  const origin = allowedOrigin((await headers()).get("origin"));
  if (origin === null) return { kind: "not-open" };

  try {
    const outcome = await startCheckoutFor(deps, {
      clerkUserId: userId,
      lookupKey,
      agreed,
      wordsVersion,
      origin,
      returnPath: safeReturnPath(returnTo),
    });
    switch (outcome.kind) {
      case "go":
        return { kind: "go", url: outcome.url };
      case "have-plan":
        return { kind: "have-plan", unlocked: outcome.unlocked };
      case "not-agreed":
      case "words-changed":
      case "too-many":
        return { kind: outcome.kind };
      case "unknown-plan":
        return { kind: "not-open" };
      case "price-mismatch":
        console.error("billing: Stripe's price for a plan is not the tier table's, so nothing was sold");
        return { kind: "try-again" };
      case "no-address":
        console.error("billing: Stripe made a checkout and gave no address for it");
        return { kind: "try-again" };
    }
  } catch (error) {
    console.error("billing: a checkout could not be started:", describeStripeError(error));
    return { kind: "try-again" };
  }
}

export async function refreshMyPlan(): Promise<RefreshPlanResult> {
  const { userId } = await auth();
  if (!userId) return { kind: "sign-in" };

  let open: boolean;
  try {
    open = await paymentIsOpen();
  } catch {
    return { kind: "try-again" };
  }
  if (!open) return { kind: "not-open" };

  const deps = billingDepsForServer();
  if (deps === null) return { kind: "not-open" };

  try {
    const synced = await syncForOwner(deps, userId);
    if (synced.kind !== "synced" || synced.standing === null) return { kind: "no-plan" };
    return { kind: "plan", tier: synced.standing.tier };
  } catch (error) {
    console.error("billing: a plan could not be read from Stripe:", describeStripeError(error));
    return { kind: "try-again" };
  }
}
