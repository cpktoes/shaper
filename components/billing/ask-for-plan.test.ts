import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RefreshPlanResult } from "@/app/actions/billing";
import { askForPlan, PLAN_LATER_WAITS_MS, type AskedForPlan } from "./ask-for-plan";

/**
 * The way back from paying asks again (Phase 32, 32-REVIEW-SCREENS WR-02): somebody who has just paid never goes on
 * looking at padlocks because Stripe was slow. `e2e/billing.spec.ts` walks it in a browser.
 */

const FIRST_WAITS = [0, 1000, 1000, 1000, 1000];
const EPIC = { kind: "plan", tier: "high", firstPaymentAt: null } as const;

const read = (path: string) =>
  readFileSync(new URL(path, import.meta.url), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/(^|\s)\/\/.*$/, "$1"))
    .join("\n");

describe("asking for the plan more than once", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  /** Asks with these answers in turn (the last one again and again), and notes when each was asked for. */
  function asking(waits: readonly number[], ...answers: (RefreshPlanResult | Error)[]) {
    const start = Date.now();
    const askedAt: number[] = [];
    const dropping = new AbortController();
    const ask = async () => {
      askedAt.push(Date.now() - start);
      const answer = answers[Math.min(askedAt.length, answers.length) - 1];
      if (answer instanceof Error) throw answer;
      return answer;
    };
    const ended: { as: AskedForPlan | null } = { as: null };
    void askForPlan(ask, waits, dropping.signal).then((as) => (ended.as = as));
    return { askedAt, ended, drop: () => dropping.abort() };
  }

  it("the normal case: the first answer names the plan, and nothing is asked or waited for again", async () => {
    const { askedAt, ended } = asking(FIRST_WAITS, EPIC);
    await vi.advanceTimersByTimeAsync(0);
    expect(ended.as).toEqual(EPIC);
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(askedAt).toEqual([0]);
  });

  it("the later tries are spaced out, end by themselves, and a failed one is only a try", async () => {
    const { askedAt, ended } = asking(PLAN_LATER_WAITS_MS, { kind: "try-again" }, new Error("no network"), { kind: "no-plan" });
    await vi.advanceTimersByTimeAsync(69_999);
    expect(ended.as).toBeNull();
    await vi.advanceTimersByTimeAsync(600_000);
    expect(askedAt).toEqual([10_000, 30_000, 70_000]);
    expect(ended.as).toEqual({ kind: "not-yet" });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("stops at the first try that finds the plan", async () => {
    const { askedAt, ended } = asking(PLAN_LATER_WAITS_MS, { kind: "try-again" }, EPIC);
    await vi.advanceTimersByTimeAsync(600_000);
    expect(askedAt).toEqual([10_000, 30_000]);
    expect(ended.as).toEqual(EPIC);
  });

  it.each(["sign-in", "not-open"] as const)("stops at %s, with nothing to say", async (kind) => {
    const { askedAt, ended } = asking(PLAN_LATER_WAITS_MS, { kind });
    await vi.advanceTimersByTimeAsync(600_000);
    expect(askedAt).toEqual([10_000]);
    expect(ended.as).toEqual({ kind: "nothing-to-say" });
  });

  it("dropped while it waits: no timer is left, and nothing is asked after it", async () => {
    const { askedAt, ended, drop } = asking(PLAN_LATER_WAITS_MS, { kind: "try-again" });
    await vi.advanceTimersByTimeAsync(15_000);
    expect(vi.getTimerCount()).toBe(1);
    drop();
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(600_000);
    expect(askedAt).toEqual([10_000]);
    expect(ended.as).toEqual({ kind: "dropped" });
  });
});

describe("the way back from paying", () => {
  const source = read("./plan-return.tsx");

  it("every try of a return, three times over inside one window, is under the limit on reading Stripe", () => {
    const limit = Number(/const PLAN_READ_LIMIT = (\d+);/.exec(read("../../app/actions/billing.ts"))![1]);
    const first = Number(/PLAN_RETURN_TRIES = (\d+);/.exec(source)![1]);
    expect(first).toBe(FIRST_WAITS.length);
    expect((first + PLAN_LATER_WAITS_MS.length) * 3).toBeLessThan(limit);
  });

  it("asks later only once the first tries have run out, reads the page again at the end whatever was found, and is dropped with the page", () => {
    expect(source.match(/setAskingLater\(true\)/g)).toHaveLength(1);
    expect(source).toMatch(/found\.kind === "not-yet"\) \{\s*setNote\(BILLING_COPY\.stillChecking\);\s*setAskingLater\(true\);/);
    const later = source.slice(source.indexOf("if (!askingLater) return;"), source.indexOf("}, [askingLater, readAgain]);"));
    expect(later).toMatch(/askForPlan\(refreshMyPlan, PLAN_LATER_WAITS_MS, dropping\.signal\)/);
    expect(later).toMatch(/if \(found\.kind === "dropped"\) return;/);
    expect(later).toMatch(/if \(found\.kind === "nothing-to-say"\) return setNote\(null\);\s*readAgain\(\);/);
    expect(later).toMatch(/return \(\) => dropping\.abort\(\);/);
    // A note the shaper has closed stays closed.
    expect(later).toMatch(/setNote\(\(shown\) => \(shown === null \? null : noteFor\(found\)\)\)/);
  });
});
