/**
 * Whether the shaper looking at this page has a card that failed, and the day to fix it by (Phase 29, plan 29-12; D-06):
 * what the thin strip on the design pages and above the rack is handed (`components/design/card-failed-strip.tsx`).
 *
 * **Who, and from where.** The caller's own account, from the session, and that account's own record, read through the
 * one query the plan reader uses (`readAccountEntitlement`). Whether the card has failed, until when the plan is kept
 * and which plan it is are the reader's own rule (`paidStanding`), so the strip says the same day and the same name as
 * Your plan and is gone at the moment the plan stops, on day 14.
 *
 * **Everyone else gets nothing:** a visitor, a shaper on the free plan, a plan that is paid up, a plan that can't be
 * read, a failed card with no first-failure time stored (there is no day to name), and everybody while the go-live
 * switch is off or at interim. Only a plan Stripe calls past due is a failed card: an active plan with an unpaid bill
 * waiting (a declined move up) is not one, and the record holds nothing that could make it look like one.
 *
 * **What it costs.** The answer is remembered for the request, as the plan reader's is, so a page asks for the record at
 * most once more than it already does; and a shaper the reader answers with the free plan has no paid plan standing, so
 * for them the record is not read a second time at all. Nothing is asked of Stripe and nothing is written.
 *
 * **The browser suite.** With no session, only the suite's own stand-in is ever answered (`lib/billing-stand-in-server.ts`:
 * never in a production build), from the facts its cookie names, by the same rule.
 *
 * What the page is handed is a day and a plan's name, and nothing else.
 */

import { cache } from "react";
import { billingStandInForRequest } from "@/lib/billing-stand-in-server";
import { readAccountEntitlement } from "@/lib/db/queries";
import { resolveEntitlements } from "@/lib/entitlements-server";
import { paidStanding, type AccountRecord } from "@/lib/entitlements/reader";
import { TIER_NAMES } from "@/lib/entitlements/tier-table";
import { billingStandInFacts } from "./billing-stand-in";

/** A failed card to tell this shaper about, or null for nothing to say. */
export type CardFailedNotice = {
  /** The instant the plan stops unless the card is fixed, as text. The page writes its last day in the shaper's own time zone. */
  fixBy: string;
  /** The plan's name, to be followed by the word plan. */
  name: string;
} | null;

/** The notice a record is worth at `now`: only a paid plan the reader still counts, and only while its card is failing. */
export function cardFailedNoticeOf(record: AccountRecord | null, now: Date): CardFailedNotice {
  const standing = paidStanding(record, now);
  if (standing === null || standing.fixBy === null) return null;
  // The day the plan stops, as Your plan has it: the fourteenth day, or a cancel time that comes sooner.
  return { fixBy: standing.until.toISOString(), name: TIER_NAMES[standing.tier] };
}

/** Works out this request's answer. `resolveCardFailedNotice` below is the same thing remembered for the request. */
export async function resolveCardFailedNoticeNow(): Promise<CardFailedNotice> {
  const { userId, unreadable, entitlements } = await resolveEntitlements();
  if (!entitlements.live || unreadable || entitlements.tier === "free") return null;

  const now = new Date();
  if (userId === null) {
    const choice = await billingStandInForRequest();
    return choice === null ? null : cardFailedNoticeOf({ grantTier: null, grantEndsAt: null, ...billingStandInFacts(choice, now) }, now);
  }

  try {
    return cardFailedNoticeOf(await readAccountEntitlement(userId), now);
  } catch {
    // Never the id and never the caught error: the database's own message can carry the account's id.
    console.error("Shaper: whether an account's card failed could not be read");
    return null;
  }
}

/** Whether the caller's card failed and the day to fix it by. Worked out once per request, however many places ask. */
export const resolveCardFailedNotice = cache(resolveCardFailedNoticeNow);
