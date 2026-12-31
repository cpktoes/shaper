import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CHOOSE_PLAN_COPY, EMAIL_QUESTION_VERSION, PLAN_CHOICE_VERSION } from "./choose-plan-copy";
import { PLAN_CHOICE_COOKIE, type AskedAs } from "./plan-choice-rule";

/**
 * The one action of the choose-a-plan window (`app/actions/plan-choice.ts`; Phase 32, plan 32-06): cw6 and the kept half
 * of cw12. It is here because the unit suite looks for tests under `lib/` and `components/` only.
 */

const caller = vi.hoisted(() => ({ userId: null as string | null, asked: null as unknown, played: null as unknown }));
vi.mock("@clerk/nextjs/server", () => ({ auth: async () => ({ userId: caller.userId }) }));
vi.mock("@/lib/plan-choice-asked-server", () => ({
  askedNow: async () => {
    if (caller.asked instanceof Error) throw caller.asked;
    return caller.asked;
  },
  playedPlanChoice: async () => caller.played,
}));
vi.mock("@/lib/db/client", () => ({ db: {} }));

const written = vi.hoisted(() => ({ rows: [] as [string, Record<string, unknown>][], fails: null as string | null, answers: true }));
vi.mock("@/lib/db/plan-choice-writes", () => {
  const write = (name: string) => async (_db: unknown, row: Record<string, unknown>) => {
    if (written.fails === name) throw new Error(`failed for ${String(row.clerkUserId)}`);
    written.rows.push([name, row]);
    return written.answers;
  };
  return { recordEmailAnswer: write("email"), recordPlanChoice: write("choice") };
});

const jar = vi.hoisted(() => ({ set: [] as [string, string][] }));
vi.mock("next/headers", () => ({ cookies: async () => ({ set: (name: string, value: string) => jar.set.push([name, value]) }) }));

const { answerPlanChoice } = await import("@/app/actions/plan-choice");

let account = 0;
/** Plays a signed-in account this server has not heard from yet, and how the server would ask it. */
function asked(askedAs: AskedAs | null): string {
  account += 1;
  const userId = `user_${account}`;
  Object.assign(caller, { userId, asked: askedAs === null ? null : { userId, askedAs } });
  return userId;
}

const emailRow = (clerkUserId: string, saidYes: boolean) => [
  "email",
  { clerkUserId, saidYes, place: "choose-a-plan", wordsVersion: EMAIL_QUESTION_VERSION, words: `${CHOOSE_PLAN_COPY.email.label}\n${CHOOSE_PLAN_COPY.email.line}` },
];
const choiceRow = (clerkUserId: string, choice: string, askedAsEarlyUser: boolean) => ["choice", { clerkUserId, choice, askedAsEarlyUser, wordsVersion: PLAN_CHOICE_VERSION }];

describe("cw6. the action", () => {
  const logged = vi.spyOn(console, "error").mockImplementation(() => {});
  beforeEach(() => {
    Object.assign(caller, { userId: null, asked: null, played: null });
    Object.assign(written, { rows: [], fails: null, answers: true });
    jar.set = [];
    logged.mockClear();
  });
  afterEach(() => expect(jar.set).toEqual([]));

  it("keeps the email answer, yes or no, with the words shown, and then the free choice of the form that was asked", async () => {
    for (const saidYes of [true, false]) {
      written.rows = [];
      const early = asked("early");
      expect(await answerPlanChoice("good", saidYes)).toBe("saved");
      const other = asked("everyone");
      expect(await answerPlanChoice("fair", saidYes)).toBe("saved");
      expect(written.rows).toEqual([emailRow(early, saidYes), choiceRow(early, "good", true), emailRow(other, saidYes), choiceRow(other, "fair", false)]);
    }
  });

  it("cw12. a paid plan's button keeps the email answer and no choice", async () => {
    const id = asked("early");
    expect(await answerPlanChoice("paid", true)).toBe("saved");
    expect(written.rows).toEqual([emailRow(id, true)]);
  });

  it("in02. a box the shaper left alone sends no answer: their last one stands, and the choice is kept", async () => {
    const id = asked("everyone");
    expect(await answerPlanChoice("fair", null)).toBe("saved");
    expect(written.rows).toEqual([choiceRow(id, "fair", false)]);
    written.rows = [];
    asked("early");
    expect(await answerPlanChoice("paid", null)).toBe("saved");
    expect(written.rows).toEqual([]);
  });

  it("the same answer again, and another tab's choice a moment earlier, are saved and not failures", async () => {
    asked("early");
    written.answers = false;
    expect(await answerPlanChoice("good", false)).toBe("saved");
    expect(logged).not.toHaveBeenCalled();
  });

  it.each<[string, () => void, unknown, unknown]>([
    ["nobody signed in", () => {}, "fair", true],
    ["an account that is not asked", () => asked(null), "fair", true],
    ["the other form's free choice", () => asked("early"), "fair", true],
    ["a choice nobody is offered", () => asked("everyone"), "epic", true],
    ["a press that is not a word", () => asked("everyone"), { choice: "fair" }, true],
    ["a box that is neither ticked nor unticked", () => asked("everyone"), "fair", "yes"],
    ["no box at all", () => asked("everyone"), "fair", undefined],
  ])("%s: not saved, and nothing written", async (_name, play, pressed, saidYes) => {
    play();
    expect(await answerPlanChoice(pressed, saidYes)).toBe("not-saved");
    expect(written.rows).toEqual([]);
  });

  it("a write that fails is not saved, with one fixed line in the log, and an email answer that fails leaves no choice", async () => {
    for (const fails of ["email", "choice"]) {
      written.rows = [];
      written.fails = fails;
      const id = asked("early");
      expect(await answerPlanChoice("good", true)).toBe("not-saved");
      expect(written.rows.filter(([name]) => name === "choice")).toEqual([]);
      expect(logged.mock.calls).toEqual([[expect.not.stringContaining(id)]]);
      logged.mockClear();
    }
    written.fails = null;
    asked("early");
    caller.asked = new Error("failed for user_x");
    expect(await answerPlanChoice("good", true)).toBe("not-saved");
    expect(logged.mock.calls).toEqual([[expect.not.stringContaining("user_x")]]);
  });

  it("one account may answer twenty times in ten minutes, and another is not held back by it", async () => {
    asked("everyone");
    for (let press = 0; press < 20; press += 1) expect(await answerPlanChoice("paid", false)).toBe("saved");
    expect(await answerPlanChoice("fair", false)).toBe("not-saved");
    asked("everyone");
    expect(await answerPlanChoice("fair", false)).toBe("saved");
  });

  it("asks who is calling before anything else, and takes no account from the browser", () => {
    const source = readFileSync(new URL("../../app/actions/plan-choice.ts", import.meta.url), "utf8");
    const [, parameters, body] = /export async function answerPlanChoice\(([^)]*)\)[^{]*\{([\s\S]*)$/.exec(source)!;
    expect(parameters).toBe("pressed: unknown, saidYes: unknown");
    expect(body.trimStart().startsWith("const { userId } = await auth();")).toBe(true);
    expect(source.match(/export async function/g)).toHaveLength(1);
  });
});

describe("cw3. the action with the stand-in's cookie in play", () => {
  beforeEach(() => {
    asked("early");
    written.rows = [];
    jar.set = [];
  });
  afterEach(() => expect(written.rows).toEqual([]));

  it.each([
    ["early", "good", true, "answered_yes"],
    ["everyone", "fair", false, "answered_no"],
    ["early", "paid", true, "early_yes"],
    ["everyone", "paid", false, "everyone_no"],
  ])("%s, %s pressed, box %s: the cookie moves to %s and the database is not touched", async (state, pressed, saidYes, next) => {
    caller.played = { state, saidYes: null };
    expect(await answerPlanChoice(pressed, saidYes)).toBe("saved");
    expect(jar.set).toEqual([[PLAN_CHOICE_COOKIE, next]]);
  });

  it("in02. no answer from the box: the cookie moves on with the answer it held", async () => {
    caller.played = { state: "early", saidYes: false };
    expect(await answerPlanChoice("good", null)).toBe("saved");
    expect(jar.set).toEqual([[PLAN_CHOICE_COOKIE, "answered_no"]]);
  });

  it.each([["save-fails", "good"], ["answered", "good"], ["early", "fair"]])("%s, %s pressed: not saved, and the cookie stays", async (state, pressed) => {
    caller.played = { state, saidYes: null };
    expect(await answerPlanChoice(pressed, true)).toBe("not-saved");
    expect(jar.set).toEqual([]);
  });
});
