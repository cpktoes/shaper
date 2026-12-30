import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { AccountRecord } from "@/lib/entitlements/reader";
import { PRICING_ROUTE } from "@/lib/pricing/pricing-route";
import { BILLING_STAND_IN_ROUTE } from "./billing-stand-in";
import {
  PLAN_CHANNEL,
  PLAN_CHECK_EVERY_MS,
  PLAN_RETURN_PATH_KEY,
  STRIPE_READ_APART_MS,
  STRIPE_VISIT_MS,
  pathToRemember,
  planChanged,
  planCheckDue,
  planStamp,
  stampTier,
  stripeReadDue,
} from "./plan-return-rules";
import { HOME_PATH, RETURN_PATHS, safeReturnPath } from "./return-path";

/**
 * Back where they were, and other tabs and devices (Phase 29, plan 29-11; BILL-03, BILL-08; threats T-29-47, T-29-48).
 *
 * The rules a browser follows around a purchase: which page it remembers to come back to, the short text that says
 * what plan an account holds, when a tab may ask for that text again, and when a new text means the page is redrawn.
 * The last part reads the source of the files that use them.
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));
const read = (path: string) => readFileSync(join(REPO_ROOT, path), "utf8");

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/(^|\s)\/\/.*$/, "$1"))
    .join("\n");
}
const code = (path: string) => stripComments(read(path));

/** The text of one function, from its name to the brace that closes it. */
function functionText(source: string, name: string): string {
  const start = source.search(new RegExp(`(?:export )?(?:async )?function ${name}\\(`));
  if (start < 0) throw new Error(`no function ${name}`);
  const open = source.indexOf("{", source.indexOf(")", start));
  let depth = 0;
  for (let at = open; at < source.length; at += 1) {
    if (source[at] === "{") depth += 1;
    else if (source[at] === "}") {
      depth -= 1;
      if (depth === 0) return source.slice(start, at + 1);
    }
  }
  throw new Error(`${name} never closes`);
}

const NOW = new Date("2027-01-10T12:00:00.000Z");
const DAY = 24 * 60 * 60 * 1000;
const inDays = (days: number) => new Date(NOW.getTime() + days * DAY);
const NOTHING: AccountRecord = { grantTier: null, grantEndsAt: null };

describe("the page a browser remembers to come back to", () => {
  it("is kept under one name, for the visit", () => {
    expect(PLAN_RETURN_PATH_KEY).toBe("shaper-plan-return-path");
  });

  it("every page a shaper can be sent back to is remembered, but for the plans page itself", () => {
    for (const path of RETURN_PATHS) expect(pathToRemember(path), path).toBe(path === PRICING_ROUTE ? null : path);
  });

  it.each([[PRICING_ROUTE], ["/terms"], ["/privacy"], ["/contact"]])("%s is never remembered: nobody was working there", (path) => {
    expect(pathToRemember(path)).toBeNull();
  });

  it("the page the browser tests see in place of Stripe's is not one of the app's pages", () => {
    expect(pathToRemember(BILLING_STAND_IN_ROUTE)).toBeNull();
  });

  it("any other page is remembered as it is, and the server decides what it is worth", () => {
    for (const path of ["/shop/some-board", "/test-rack", "/nowhere"]) {
      expect(pathToRemember(path)).toBe(path);
      // The browser never judges it. The server does, and anything not on its list is the home page.
      expect(safeReturnPath(pathToRemember(path))).toBe(HOME_PATH);
    }
  });

  it("nothing at all is no page", () => {
    expect(pathToRemember("")).toBeNull();
    expect(pathToRemember(null)).toBeNull();
  });
});

describe("the short text that says what plan an account holds", () => {
  it("is the plan alone for an account with no record, or a record with nothing in it", () => {
    expect(planStamp("free", null, NOW)).toBe("free||");
    expect(planStamp("free", NOTHING, NOW)).toBe("free||");
  });

  it("carries the plan and the moment a paid plan stops counting", () => {
    const record: AccountRecord = { ...NOTHING, paidTier: "low", paidStatus: "active", paidPeriodEnd: inDays(20), paidCancelAt: null, pastDueSince: null };
    const stamp = planStamp("low", record, NOW);
    expect(stamp.startsWith("low|")).toBe(true);
    expect(stamp).toContain(inDays(20 + 3).toISOString());
    expect(stampTier(stamp)).toBe("low");
  });

  it("changes when the plan is cancelled, when it renews, when its card fails and when it moves up, with the plan's name the same or not", () => {
    const paid: AccountRecord = { ...NOTHING, paidTier: "low", paidStatus: "active", paidPeriodEnd: inDays(20), paidCancelAt: null, pastDueSince: null };
    const stamps = [
      planStamp("free", NOTHING, NOW),
      planStamp("low", paid, NOW),
      planStamp("low", { ...paid, paidCancelAt: inDays(20) }, NOW),
      planStamp("low", { ...paid, paidPeriodEnd: inDays(50) }, NOW),
      planStamp("low", { ...paid, paidStatus: "past_due", paidPeriodEnd: inDays(-2), pastDueSince: inDays(-2) }, NOW),
      planStamp("high", { ...paid, paidTier: "high" }, NOW),
    ];
    expect(new Set(stamps).size).toBe(stamps.length);
  });

  it("carries a gift's end too", () => {
    const gift = planStamp("high", { grantTier: "high", grantEndsAt: inDays(30) }, NOW);
    expect(gift).toBe(`high||${inDays(30).toISOString()}`);
    expect(planStamp("high", { grantTier: "high", grantEndsAt: null }, NOW)).toBe("high||");
    expect(gift).not.toBe(planStamp("high", { grantTier: "high", grantEndsAt: inDays(31) }, NOW));
  });

  it("is the same text for the same facts, whenever it is asked", () => {
    const record: AccountRecord = { ...NOTHING, paidTier: "high", paidStatus: "active", paidPeriodEnd: inDays(200), paidCancelAt: null, pastDueSince: null };
    expect(planStamp("high", record, NOW)).toBe(planStamp("high", record, inDays(1)));
  });

  it("names no account, no customer and no price: only the plan and up to two moments", () => {
    const record: AccountRecord = { grantTier: "high", grantEndsAt: inDays(30), paidTier: "low", paidStatus: "active", paidPeriodEnd: inDays(20), paidCancelAt: null, pastDueSince: null };
    expect(planStamp("high", record, NOW)).toMatch(/^high\|[0-9T:.Z-]*\|[0-9T:.Z-]*$/);
  });

  it("the plan is read back off the front of it", () => {
    expect(stampTier("free||")).toBe("free");
    expect(stampTier("high|2027-01-01T00:00:00.000Z|")).toBe("high");
    expect(stampTier("")).toBe("");
  });
});

describe("when a tab that comes to the front may ask", () => {
  it("at once the first time, then no more than once in thirty seconds", () => {
    expect(PLAN_CHECK_EVERY_MS).toBe(30_000);
    expect(planCheckDue(1_000, null)).toBe(true);
    expect(planCheckDue(1_000, 1_000)).toBe(false);
    expect(planCheckDue(30_999, 1_000)).toBe(false);
    expect(planCheckDue(31_000, 1_000)).toBe(true);
    expect(planCheckDue(500_000, 1_000)).toBe(true);
  });

  it("a clock that went backwards does not shut the tab out for good", () => {
    expect(planCheckDue(1_000, 90_000)).toBe(true);
  });
});

describe("when a tab that comes to the front reads the plan from Stripe itself (quick 261229-1a8)", () => {
  const OPENED = 1_000_000;

  it("never, where it has not sent the shaper to Stripe in a tab of its own", () => {
    expect(stripeReadDue(OPENED, null, null)).toBe(false);
    expect(stripeReadDue(OPENED, null, 5)).toBe(false);
  });

  it("the first time after a press, however soon and however late, and whatever was read before it", () => {
    for (const after of [0, 1_500, STRIPE_VISIT_MS, 3 * 60 * 60_000]) {
      expect(stripeReadDue(OPENED + after, OPENED, null), `${after}`).toBe(true);
      expect(stripeReadDue(OPENED + after, OPENED, OPENED - 1), `${after}`).toBe(true);
    }
  });

  it("every time for ten minutes after the press, and then the quiet check has it again", () => {
    expect(STRIPE_VISIT_MS).toBe(600_000);
    expect(stripeReadDue(OPENED + 5_000, OPENED, OPENED + 2_000)).toBe(true);
    expect(stripeReadDue(OPENED + STRIPE_VISIT_MS - 1, OPENED, OPENED + 2_000)).toBe(true);
    expect(stripeReadDue(OPENED + STRIPE_VISIT_MS, OPENED, OPENED + 2_000)).toBe(false);
  });

  it("not twice within two seconds: a window that hears of one return twice, or is clicked about in, reads once", () => {
    expect(STRIPE_READ_APART_MS).toBe(2_000);
    const read = OPENED + 5_000;
    expect(stripeReadDue(read, OPENED, read)).toBe(false);
    expect(stripeReadDue(read + STRIPE_READ_APART_MS - 1, OPENED, read)).toBe(false);
    expect(stripeReadDue(read + STRIPE_READ_APART_MS, OPENED, read)).toBe(true);
  });

  it("a new press is always read, however short a time ago the last read was", () => {
    expect(stripeReadDue(OPENED + 1, OPENED, OPENED - 1)).toBe(true);
    expect(stripeReadDue(OPENED, OPENED, OPENED - 1)).toBe(true);
  });
});

describe("when the answer means the page is drawn again", () => {
  it("the first answer is held against the plan the page was drawn for", () => {
    expect(planChanged({ stamp: "low|x|", lastStamp: null, pageTier: "low" })).toBe(false);
    expect(planChanged({ stamp: "low|x|", lastStamp: null, pageTier: "free" })).toBe(true);
    expect(planChanged({ stamp: "free||", lastStamp: null, pageTier: "high" })).toBe(true);
  });

  it("every later answer is held against the one before it", () => {
    expect(planChanged({ stamp: "low|x|", lastStamp: "low|x|", pageTier: "low" })).toBe(false);
    expect(planChanged({ stamp: "low|y|", lastStamp: "low|x|", pageTier: "low" })).toBe(true);
    expect(planChanged({ stamp: "high|x|", lastStamp: "low|x|", pageTier: "low" })).toBe(true);
    // The page has already been drawn again for the last answer, so the plan it was first drawn for no longer counts.
    expect(planChanged({ stamp: "low|x|", lastStamp: "low|x|", pageTier: "free" })).toBe(false);
  });
});

describe("the channel between one browser's tabs", () => {
  it("goes by one name", () => {
    expect(PLAN_CHANNEL).toBe("shaper-plan");
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// The source of the files that use the rules.

const ACTIONS = "app/actions/billing.ts";
const RETURN = "components/billing/plan-return.tsx";
const WINDOW = "components/billing/agreement-window.tsx";

describe("the stamp is the caller's own, read and never written (T-29-48)", () => {
  const source = code(ACTIONS);
  const body = functionText(source, "myPlanStamp");

  it("takes nothing from the browser", () => {
    expect(source).toMatch(/export async function myPlanStamp\(\): Promise<PlanStampResult>/);
  });

  it("finds out who is asking before anything else, and reads that account's record alone", () => {
    expect(body).toMatch(/\{\s*const \{ userId \} = await auth\(\);\s*if \(!userId\) return standIn\w+\(\);/);
    expect(body.match(/readAccountEntitlement\(([^)]*)\)/g)).toEqual(["readAccountEntitlement(userId)"]);
    expect(body.indexOf("await auth()")).toBeLessThan(body.indexOf("requireEntitlements("));
    expect(body.indexOf("requireEntitlements(")).toBeLessThan(body.indexOf("readAccountEntitlement("));
  });

  it("asks nothing of Stripe and writes nothing", () => {
    expect(body).not.toMatch(/billingDepsForServer|syncForOwner|startCheckoutFor|stripe/i);
    expect(body).not.toMatch(/\b(insert|update|delete|upsert|set|save|write|record)\w*\(/i);
    // Not counted against the limit on reading Stripe either: it never reads Stripe.
    expect(body).not.toMatch(/recordVisitorHit|peekVisitorWindow/);
  });

  it("says nothing of a plan where the plans are not live, or the account could not be read", () => {
    expect(body).toMatch(/if \(!\w+\.live\) return \{ kind: "not-open" \};/);
    expect(body.match(/kind: "try-again"/g)!.length).toBeGreaterThanOrEqual(2);
  });
});

describe("the remembered page is only ever sent to the server (T-29-47)", () => {
  it("the window sends it as the page to come back to, and the home page when there is none", () => {
    const source = code(WINDOW);
    // Plan 30-11 (D-24): the browser's time zone follows it, for the day of a first payment that waits.
    expect(source).toMatch(/startCheckout\(lookupKey, ticked, [^,]+, rememberedPath\(\) \?\? HOME_PATH, browserTimeZone\(\)\)/);
    expect(source.match(/startCheckout\(/g)).toHaveLength(1);
  });

  it.each([[WINDOW], [RETURN]])("%s never goes to it, links to it or hands it to the router", (file) => {
    const source = code(file);
    // What is read back out of the browser's memory is named in one place in each file.
    const reads = source.match(/sessionStorage\.getItem\(PLAN_RETURN_PATH_KEY\)/g) ?? [];
    expect(reads.length).toBeLessThanOrEqual(1);
    for (const use of [/location\.(assign|replace|href)\s*[(=]\s*rememberedPath/, /router\.(push|replace)\(\s*rememberedPath/, /href=\{rememberedPath/]) {
      expect(source, file).not.toMatch(use);
    }
  });

  it("the only address the window ever goes to is the one the server answered with", () => {
    const source = code(WINDOW);
    expect(source.match(/location\.\w+\([^)]*\)/g)).toEqual(["location.assign(answer.url)"]);
  });

  it("the page is remembered through the rule, and written nowhere but this tab's own memory for the visit", () => {
    const source = code(RETURN);
    expect(source).toMatch(/const path = pathToRemember\(pathname\);/);
    expect(source).toMatch(/sessionStorage\.setItem\(PLAN_RETURN_PATH_KEY, path\)/);
    expect(source).not.toMatch(/localStorage|document\.cookie/);
  });
});

describe("other tabs and the tab that comes to the front", () => {
  const source = code(RETURN);

  it("a tab that found a plan tells the others, and a tab that is told reads its page again", () => {
    expect(source).toMatch(/new BroadcastChannel\(PLAN_CHANNEL\)/);
    expect(source).toContain(".postMessage(");
    expect(source).toMatch(/\.onmessage = \(\) => \{[^}]*router\.refresh\(\);\s*\}/);
    // An open Your plan page is told wherever the page is read again (the answer from Stripe, another tab's word, the quiet
    // check), and once more where the read finds nobody signed in, so it stops showing the last account's plan.
    expect(source.match(/planReadAgain\(\);/g)).toHaveLength(4);
    expect(source).toMatch(/if \(read\?\.kind === "sign-in"\) planReadAgain\(\);/);
    expect(source.match(/router\.refresh\(\);/g)).toHaveLength(3);
    // What is said on the channel is a fixed word: nothing about the account or the plan rides on it.
    expect(source.match(/\.postMessage\(([^)]*)\)/g)).toEqual([".postMessage(PLAN_MARK)"]);
  });

  it("the quiet check is only for a signed-in shaper with the plans live, and goes through the two rules", () => {
    expect(source).toMatch(/if \(!signedIn \|\| !live\) return;/);
    expect(source).toContain("planCheckDue(");
    expect(source).toContain("planChanged(");
    expect(source).toContain("myPlanStamp()");
    expect(source).toMatch(/addEventListener\("visibilitychange"/);
    expect(source).toMatch(/addEventListener\("focus"/);
    // Back from Stripe's tab comes first, and asks through the limited read of Stripe, once for the two events of one return.
    expect(source).toMatch(/if \(reading\.current\) return;\s*if \(stripeReadDue\(nowMs, stripeOpenedMs\(\), lastRead\.current\)\) \{/);
    expect(source.indexOf("stripeReadDue(nowMs")).toBeLessThan(source.indexOf("planCheckDue(nowMs"));
    // It never draws a note and never moves the page: all it can do is read the page again.
    const check = source.slice(source.indexOf("planCheckDue("), source.indexOf('addEventListener("visibilitychange"'));
    expect(check).not.toMatch(/setNote|router\.(push|replace)|location\./);
  });
});
