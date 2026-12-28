/**
 * Request-time glue for the browser suite's stand-in for Stripe (Phase 29, plan 29-11), in the shape of
 * `lib/rack-stand-in-server.ts`: read the build's own settings and the request's own cookie, and hand back the choice
 * the pure rules (`lib/billing/billing-stand-in.ts`) understand.
 *
 * The answer is a choice only when all four are true, asked in this order:
 *
 * 1. The stand-in is on: not a production build, and the suite's flag exactly "1". `process.env.NODE_ENV` and the flag
 *    are passed as literal property accesses, never through a variable, because that literal form is what Next writes
 *    in as "production" when it builds. In a real build this function answers null at its first line, and the
 *    request's cookies are never opened.
 * 2. Nobody is signed in. A real account is never answered from a cookie, even on a dev server.
 * 3. The server itself counts this visitor as a signed-in shaper, which signed out only the suite's own pretend shaper
 *    is (`lib/entitlements-server.ts`, through `e2e/helpers/plan.ts`). A plain visitor is asked to sign in, as on the
 *    live site.
 * 4. The cookie names one of the choices exactly.
 *
 * Reached only from the Server Actions in `app/actions/billing.ts`, on the server. Nothing under `components/` may
 * import it (`lib/billing/billing-stand-in.test.ts` holds that, and each line above).
 */

import { auth } from "@clerk/nextjs/server";
import { cookies } from "next/headers";
import { BILLING_STAND_IN_COOKIE, billingStandInChoice, billingStandInEnabled, type BillingStandInChoice } from "./billing/billing-stand-in";
import { resolveEntitlements } from "./entitlements-server";

/** What Stripe would say about the suite's pretend shaper on this request, or null wherever the stand-in is not in play. */
export async function billingStandInForRequest(): Promise<BillingStandInChoice | null> {
  if (!billingStandInEnabled({ nodeEnv: process.env.NODE_ENV, flag: process.env.SHAPER_BILLING_STAND_IN })) return null;
  const { userId } = await auth();
  if (userId) return null;
  if (!(await resolveEntitlements()).signedIn) return null;
  return billingStandInChoice((await cookies()).get(BILLING_STAND_IN_COOKIE)?.value);
}
