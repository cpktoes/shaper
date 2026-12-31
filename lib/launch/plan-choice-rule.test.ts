import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { foundersCents } from "@/lib/billing/founders-guard";
import { PLAN_CHOICES } from "@/lib/db/plan-choice-writes";
import { earlyStanding, type AccountRecord } from "@/lib/entitlements/reader";
import { TIER_NAMES, TIER_PRICE_CENTS, type TierId } from "@/lib/entitlements/tier-table";
import {
  FREE_CHOICE,
  PLAN_CHOICE_COOKIE,
  PLAN_CHOICE_STATES,
  planChoiceAskedAs,
  planPressOf,
  playedPlanChoiceOf,
  playedPlanChoiceText,
  type PlanChoiceFacts,
} from "./plan-choice-rule";
import { carriesPlanMark } from "./plan-choice-visit";

/**
 * Who the choose-a-plan window asks, and what the server hands it (Phase 32, plan 32-06; D-11, D-12; T-32-50 to T-32-53,
 * T-32-56). The names cw1 to cw3 are the plan's.
 */

const EVERYONE: PlanChoiceFacts = { switchOn: true, plansOn: true, session: true, recordRead: true, owner: false, onFreeMonth: false, onPaidPlan: false, chosen: false };
const EARLY: PlanChoiceFacts = { ...EVERYONE, onFreeMonth: true, onPaidPlan: true };

describe("cw1. who is asked, and as what", () => {
  it("an early user in the free month as one, and every other account as everyone else", () => {
    expect(planChoiceAskedAs(EARLY)).toBe("early");
    expect(planChoiceAskedAs(EVERYONE)).toBe("everyone");
  });

  it.each<[string, Partial<PlanChoiceFacts>]>([
    ["the window's switch is not on", { switchOn: false }],
    ["plans are off, or free for everybody", { plansOn: false }],
    ["nobody is really signed in", { session: false }],
    ["the account's record was not read", { recordRead: false }],
    ["the site owner's account", { owner: true }],
    ["it has already chosen", { chosen: true }],
    ["whether it has chosen could not be read", { chosen: null }],
  ])("%s: don't ask, in either form", (_name, fact) => {
    expect(planChoiceAskedAs({ ...EARLY, ...fact })).toBeNull();
    expect(planChoiceAskedAs({ ...EVERYONE, ...fact })).toBeNull();
  });

  it("on a paid plan that isn't the free month's: don't ask", () => {
    expect(planChoiceAskedAs({ ...EVERYONE, onPaidPlan: true })).toBeNull();
  });

  it("a press is one of the form's own two, and the free one is a choice that can be kept", () => {
    expect(planPressOf("good", "early")).toBe("good");
    expect(planPressOf("fair", "everyone")).toBe("fair");
    for (const askedAs of ["early", "everyone"] as const) {
      expect(planPressOf("paid", askedAs)).toBe("paid");
      for (const other of ["epic", "low", "", null, 1, {}, ["paid"]]) expect(planPressOf(other, askedAs)).toBeNull();
      expect(PLAN_CHOICES).toContain(FREE_CHOICE[askedAs]);
    }
    expect(planPressOf("fair", "early")).toBeNull();
    expect(planPressOf("good", "everyone")).toBeNull();
  });
});

describe("the way back from Stripe's page", () => {
  it("is told by either of its marks, and by nothing else", () => {
    expect(carriesPlanMark("https://www.shaperassistant.com/?plan=welcome")).toBe(true);
    expect(carriesPlanMark("https://www.shaperassistant.com/design/rails?plan=changed#x")).toBe(true);
    for (const address of ["https://www.shaperassistant.com/", "https://www.shaperassistant.com/?plan=epic", "not an address", ""]) expect(carriesPlanMark(address), address).toBe(false);
  });
});

const caller = vi.hoisted(() => ({
  userId: null as string | null,
  claims: null as unknown,
  tier: "free" as string,
  live: true,
  unreadable: false,
  view: null as string | null,
  early: null as unknown,
  heldForGood: false,
}));
vi.mock("@clerk/nextjs/server", () => ({ auth: async () => ({ userId: caller.userId, sessionClaims: caller.claims }) }));
vi.mock("@/lib/entitlements-server", () => ({
  resolveEntitlements: async () => ({ ...caller, signedIn: caller.userId !== null, entitlements: { tier: caller.tier, live: caller.live } }),
}));
vi.mock("@/lib/billing-stand-in-server", () => ({ billingStandInForRequest: async () => null }));
vi.mock("@/lib/db/client", () => ({ db: {} }));
vi.mock("@/lib/db/queries", () => ({ readPaidPlanFacts: vi.fn() }));

const kept = vi.hoisted(() => ({ choice: null as unknown, email: null as unknown, reads: [] as string[] }));
vi.mock("@/lib/db/plan-choice-writes", async (original) => {
  const read = (name: string, value: () => unknown) => async (_db: unknown, id: string) => {
    kept.reads.push(`${name} ${id}`);
    const answer = value();
    if (answer instanceof Error) throw answer;
    return answer;
  };
  return { ...(await original<object>()), planChoiceOf: read("choice", () => kept.choice), latestEmailAnswer: read("email", () => kept.email) };
});

const jar = vi.hoisted(() => ({ values: {} as Record<string, string>, opened: 0 }));
vi.mock("next/headers", () => ({
  cookies: async () => {
    jar.opened += 1;
    return { get: (name: string) => (Object.hasOwn(jar.values, name) ? { name, value: jar.values[name] } : undefined) };
  },
}));

const { resolvePlanChoiceAskNow } = await import("@/lib/plan-choice-server");

const SETTING = ["SHAPER", "PLAN_CHOICE"].join("_");
const ID = "user_a_real_account";
const NOW = new Date("2027-01-10T18:00:00Z");
const LAUNCH = new Date("2027-01-04T15:00:00Z");
const LONG_AGO = new Date("2026-11-20T15:00:00Z");

/** Plays one signed-in account by its record: what the one reader would answer for it. */
function account(tier: TierId, record: Partial<AccountRecord> = {}): void {
  Object.assign(caller, { userId: ID, tier, early: earlyStanding({ grantTier: null, grantEndsAt: null, ...record }, NOW) });
}

describe("cw2, cw3. the server's answer", () => {
  const logged = vi.spyOn(console, "error").mockImplementation(() => {});

  function server({ nodeEnv = "production", picker, setting = "1" }: { nodeEnv?: string; picker?: string; setting?: string } = {}) {
    vi.stubEnv("NODE_ENV", nodeEnv);
    vi.stubEnv("SHAPER_TIER_PICKER", picker);
    vi.stubEnv(SETTING, setting);
  }

  beforeEach(() => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
    Object.assign(caller, { userId: null, claims: null, tier: "free", live: true, unreadable: false, view: null, early: null, heldForGood: false });
    Object.assign(kept, { choice: null, email: null, reads: [] });
    Object.assign(jar, { values: {}, opened: 0 });
    logged.mockClear();
    server();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("an early user in the free month: their own two ends, and the plan above at half price", async () => {
    account("low", { foundingLaunchAt: LAUNCH });
    expect(await resolvePlanChoiceAskNow()).toEqual({
      askedAs: "early",
      days: { freeUntil: "2027-02-04T15:00:00.000Z", halfPriceUntil: "2027-03-05T15:00:00.000Z" },
      plans: [{ tier: "high", name: TIER_NAMES.high, cents: foundersCents("high", "month"), usualCents: TIER_PRICE_CENTS.high.month }],
      saidYesToEmail: null,
    });
    expect(kept.reads.sort()).toEqual([`choice ${ID}`, `email ${ID}`]);
  });

  it("everyone else: both paid plans at the usual price, and no days", async () => {
    account("free");
    const usual = (tier: "low" | "high") => ({ tier, name: TIER_NAMES[tier], cents: TIER_PRICE_CENTS[tier].month, usualCents: null });
    expect(await resolvePlanChoiceAskNow()).toEqual({ askedAs: "everyone", days: null, plans: [usual("low"), usual("high")], saidYesToEmail: null });
  });

  it("an early user whose free month is over is asked as everyone else, at the prices the pricing page shows them", async () => {
    account("free", { foundingLaunchAt: LONG_AGO });
    const ask = await resolvePlanChoiceAskNow();
    expect(ask?.askedAs).toBe("everyone");
    expect(ask?.days).toBeNull();
    expect(ask?.plans.map(({ cents, usualCents }) => [cents, usualCents])).toEqual((["low", "high"] as const).map((tier) => [foundersCents(tier, "month"), TIER_PRICE_CENTS[tier].month]));
  });

  it("the last email answer is handed on, yes or no, and an account never asked has none", async () => {
    account("free");
    for (const [email, said] of [[{ saidYes: true }, true], [{ saidYes: false }, false], [null, null]] as const) {
      kept.email = email;
      expect((await resolvePlanChoiceAskNow())?.saidYesToEmail).toBe(said);
    }
  });

  it("asks nobody unless its own switch is exactly 1, and then looks at nothing", async () => {
    account("free");
    for (const setting of [undefined, "", "0", "true", "on", " 1", "1 ", "interim"]) {
      vi.stubEnv(SETTING, setting);
      expect(await resolvePlanChoiceAskNow(), String(setting)).toBeNull();
    }
    expect(kept.reads).toEqual([]);
  });

  it.each<[string, () => void]>([
    ["plans off, or free for everybody", () => Object.assign(caller, { live: false })],
    ["a visitor, or the suite's pretend shaper", () => Object.assign(caller, { userId: null })],
    ["an account given the top plan with no end date", () => Object.assign(caller, { tier: "high", heldForGood: true })],
    ["the site owner's mark on the session", () => Object.assign(caller, { claims: { metadata: { role: "founder" } } })],
    ["a record that could not be read", () => Object.assign(caller, { unreadable: true })],
    ["a view picked in See the App As", () => Object.assign(caller, { view: "free" })],
    ["a paid plan in force", () => account("low", { paidTier: "low", paidStatus: "active", paidPeriodEnd: new Date("2027-02-08T00:00:00Z"), paidAmountCents: 600 })],
    [
      "a plan bought in the free month, waiting for its first payment",
      () => account("low", { foundingLaunchAt: LAUNCH, paidTier: "low", paidStatus: "active", paidPeriodEnd: new Date("2027-02-04T15:00:00Z"), paidAmountCents: 300 }),
    ],
    ["a plan given by hand inside the free month", () => account("high", { foundingLaunchAt: LAUNCH, grantTier: "high", grantEndsAt: new Date("2027-06-01T00:00:00Z") })],
  ])("%s: no window, and its choice is never read", async (_name, play) => {
    account("free");
    play();
    expect(await resolvePlanChoiceAskNow()).toBeNull();
    expect(kept.reads).toEqual([]);
    expect(logged).not.toHaveBeenCalled();
  });

  it("an account that has chosen is not asked, whichever plan it chose", async () => {
    for (const choice of PLAN_CHOICES) {
      account("free");
      kept.choice = { choice };
      expect(await resolvePlanChoiceAskNow()).toBeNull();
    }
    expect(kept.reads.every((read) => read.startsWith("choice"))).toBe(true);
  });

  it("a read that fails is no window and one fixed line in the log, with nothing of the account or the error in it", async () => {
    const said = new Set<string>();
    for (const [choice, email] of [[new Error(`failed for ${ID}`), null], [null, new Error(`failed for ${ID}`)]]) {
      account("free");
      Object.assign(kept, { choice, email });
      expect(await resolvePlanChoiceAskNow()).toBeNull();
      expect(logged).toHaveBeenCalledTimes(1);
      expect(logged.mock.calls[0]).toHaveLength(1);
      said.add(String(logged.mock.calls[0][0]));
      logged.mockClear();
    }
    expect(said.size).toBe(1);
    expect([...said][0]).not.toMatch(/user_|failed for/);
  });

  it("cw3. the cookie plays each form where the picker is on, with no switch, no session and no read", async () => {
    server({ nodeEnv: "development", picker: "1", setting: undefined });
    const plays = async (value: string) => {
      jar.values = { [PLAN_CHOICE_COOKIE]: value };
      return resolvePlanChoiceAskNow();
    };
    for (const state of ["early", "save-fails"]) {
      const early = await plays(state);
      expect(early?.askedAs).toBe("early");
      expect(new Date(early!.days!.freeUntil).getTime()).toBeGreaterThan(NOW.getTime());
      expect(early?.plans.map(({ cents }) => cents)).toEqual([foundersCents("high", "month")]);
    }
    expect((await plays("everyone"))?.plans.map(({ cents }) => cents)).toEqual([TIER_PRICE_CENTS.low.month, TIER_PRICE_CENTS.high.month]);
    expect((await plays("everyone_yes"))?.saidYesToEmail).toBe(true);
    expect((await plays("early_no"))?.saidYesToEmail).toBe(false);
    expect((await plays("early"))?.saidYesToEmail).toBeNull();
    expect(await plays("answered")).toBeNull();
    expect(await plays("anything")).toBeNull();
    expect(kept.reads).toEqual([]);
  });

  it("cw3. a built app never opens the cookie, nor does a development server without the picker", async () => {
    jar.values = { [PLAN_CHOICE_COOKIE]: "early" };
    for (const values of [{ nodeEnv: "production", picker: "1" }, { nodeEnv: "development" }]) {
      server(values);
      expect(await resolvePlanChoiceAskNow()).toBeNull();
    }
    expect(jar.opened).toBe(0);
  });

  it("the cookie's text is read back as it was written, and nothing else is", () => {
    for (const state of PLAN_CHOICE_STATES) for (const saidYes of [null, true, false]) expect(playedPlanChoiceOf(playedPlanChoiceText({ state, saidYes }))).toEqual({ state, saidYes });
    for (const raw of [undefined, "", "Early", "early_", "early_maybe", "early_yes_yes"]) expect(playedPlanChoiceOf(raw)).toBeNull();
  });
});

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

function filesUnder(folder: string): { path: string; source: string }[] {
  return readdirSync(join(REPO_ROOT, folder), { recursive: true, encoding: "utf8" })
    .filter((name) => /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name))
    .map((name) => ({ path: relative(REPO_ROOT, join(REPO_ROOT, folder, name)), source: readFileSync(join(REPO_ROOT, folder, name), "utf8") }));
}

describe("the switch, the server's file and the choice stay where they belong", () => {
  const files = ["app", "components", "lib"].flatMap(filesUnder);

  it("the switch's name stands in one file, once in its code as a literal, and has no public twin", () => {
    expect(files.length).toBeGreaterThan(400);
    expect(files.filter(({ source }) => source.includes(SETTING)).map(({ path }) => path)).toEqual(["lib/plan-choice-asked-server.ts"]);
    const { source } = files.find(({ path }) => path === "lib/plan-choice-asked-server.ts")!;
    expect(source.match(new RegExp(`process\\.env\\.${SETTING} === "1"`, "g"))).toHaveLength(1);
    expect(source).not.toContain(`PUBLIC_${SETTING}`);
  });

  it("no browser file and nothing under components imports the server's two files, and the action takes only the one that knows no price", () => {
    const importersOf = (name: string) => files.filter(({ source }) => source.includes(`from "@/lib/${name}"`));
    const [drawing, asking] = ["plan-choice-server", "plan-choice-asked-server"].map(importersOf);
    expect(drawing.map(({ path }) => path).sort()).toEqual(["app/design/layout.tsx", "app/page.tsx"]);
    expect(asking.map(({ path }) => path).sort()).toEqual(["app/actions/plan-choice.ts", "lib/plan-choice-server.ts"]);
    for (const { path, source } of [...drawing, ...asking]) expect(source.startsWith('"use client"'), path).toBe(false);
  });

  it("nothing that decides what an account may open, or what is paid, knows of a choice", () => {
    const deciding = files.filter(({ path }) => /^(lib\/(entitlements|billing)\/|lib\/entitlements-server|app\/actions\/billing)/.test(path));
    expect(deciding.length).toBeGreaterThan(20);
    for (const { path, source } of deciding) expect(source, path).not.toMatch(/plan-choice|planChoice|emailAnswer/i);
  });
});
