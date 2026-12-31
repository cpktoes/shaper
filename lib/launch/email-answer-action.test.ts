import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EMAIL_ANSWER_COOKIE, playedAnswersOf, playedAnswersText, type PlayedAnswers } from "@/lib/email-answer-stand-in";
import { TIER_NAMES } from "@/lib/entitlements/tier-table";
import { CHOOSE_PLAN_COPY, EMAIL_QUESTION_VERSION } from "./choose-plan-copy";

/**
 * The switch in App Default Settings and the Your data page's lines, as the server sees them (Phase 32, plan 32-07; D-11,
 * D-12): the three actions, and what Export my designs holds of the answers, against a fake session, a fake store and a
 * fake cookie jar, so nothing here reaches Clerk or a database. The store's own rules are held in
 * `lib/db/plan-choice-writes.test.ts`; what a shaper sees in `e2e/email-answer.spec.ts`.
 *
 * It stands here and not beside the actions, because the unit suite walks `lib/` and `components/` alone.
 */

const ACCOUNT = "user_made-up-shaper";
const ASKED = new Date("2027-01-14T20:00:00.000Z");
/** What a failed database read or write says: it carries the account's id, so none of it may reach the log. */
const DATABASE_ERROR = new Error(`Failed query: params: ${ACCOUNT}`);

const session = vi.hoisted(() => ({ userId: null as string | null }));
const jar = vi.hoisted(() => new Map<string, string>());
const opened = vi.hoisted(() => ({ jar: 0 }));
const store = vi.hoisted(() => ({
  recordEmailAnswer: vi.fn(),
  latestEmailAnswer: vi.fn(),
  emailAnswersOf: vi.fn(),
  planChoiceOf: vi.fn(),
}));

vi.mock("@clerk/nextjs/server", () => ({ auth: vi.fn(async () => ({ userId: session.userId })), clerkClient: vi.fn() }));
vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => {
    opened.jar += 1;
    return {
      get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
      set: (name: string, value: string) => void jar.set(name, value),
    };
  }),
}));
// An account with no board and no settings of its own, for the export.
vi.mock("@/lib/db/client", () => ({ db: { select: () => ({ from: () => ({ where: () => Object.assign(Promise.resolve([]), { limit: async () => [] }) }) }) } }));
vi.mock("@/lib/db/plan-choice-writes", async (original) => ({ ...(await original<typeof import("@/lib/db/plan-choice-writes")>()), ...store }));

import { exportMyDesigns } from "@/app/actions/account";
import { myEmailAnswer, myKeptAnswers, setEmailAnswer } from "@/app/actions/email-answer";

const said: string[] = [];

beforeEach(() => {
  session.userId = ACCOUNT;
  jar.clear();
  opened.jar = 0;
  said.length = 0;
  store.recordEmailAnswer.mockReset().mockResolvedValue(true);
  store.latestEmailAnswer.mockReset().mockResolvedValue(null);
  store.emailAnswersOf.mockReset().mockResolvedValue([]);
  store.planChoiceOf.mockReset().mockResolvedValue(null);
  vi.stubEnv("SHAPER_TIER_PICKER", "1");
  for (const way of ["error", "warn", "log", "info"] as const) vi.spyOn(console, way).mockImplementation((...words) => void said.push(words.map(String).join(" ")));
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const play = (answers: PlayedAnswers) => jar.set(EMAIL_ANSWER_COOKIE, playedAnswersText(answers));
const played = () => playedAnswersOf(jar.get(EMAIL_ANSWER_COOKIE));

/** One line, and nothing of the error or the account in it. */
function expectOneFixedLine() {
  expect(said).toHaveLength(1);
  expect(said[0]).toMatch(/^email answer: /);
  expect(said[0]).not.toContain(ACCOUNT);
  expect(said[0]).not.toContain("Failed query");
}

describe("ea1. reading the answer", () => {
  it.each([true, false])("answers what the account's last answer was: %s", async (saidYes) => {
    store.latestEmailAnswer.mockResolvedValue({ saidYes, answeredAt: ASKED, clerkUserId: ACCOUNT, words: "x" });
    expect(await myEmailAnswer()).toEqual({ known: true, saidYes });
    expect(store.latestEmailAnswer).toHaveBeenCalledExactlyOnceWith(expect.anything(), ACCOUNT);
  });

  it("answers that there is none yet", async () => {
    expect(await myEmailAnswer()).toEqual({ known: true, saidYes: null });
  });

  it("answers not known for nobody signed in, and asks the database nothing", async () => {
    session.userId = null;
    expect(await myEmailAnswer()).toEqual({ known: false });
    expect(store.latestEmailAnswer).not.toHaveBeenCalled();
    expect(said).toEqual([]);
  });

  it("answers not known when the read fails, with one fixed line in the log", async () => {
    store.latestEmailAnswer.mockRejectedValue(DATABASE_ERROR);
    expect(await myEmailAnswer()).toEqual({ known: false });
    expectOneFixedLine();
  });
});

describe("ea2. changing it", () => {
  it.each([true, false])("adds %s for the session's own account, with the place, the version and the words shown", async (saidYes) => {
    expect(await setEmailAnswer(saidYes)).toEqual({ saved: true });
    expect(store.recordEmailAnswer).toHaveBeenCalledExactlyOnceWith(expect.anything(), {
      clerkUserId: ACCOUNT,
      saidYes,
      place: "app-default-settings",
      wordsVersion: EMAIL_QUESTION_VERSION,
      words: `${CHOOSE_PLAN_COPY.email.label}\n${CHOOSE_PLAN_COPY.email.settingsLine}`,
    });
  });

  it("the same answer again is saved, though the store adds no row", async () => {
    store.recordEmailAnswer.mockResolvedValue(false);
    expect(await setEmailAnswer(true)).toEqual({ saved: true });
    expect(said).toEqual([]);
  });

  it("saves nothing for nobody signed in", async () => {
    session.userId = null;
    expect(await setEmailAnswer(true)).toEqual({ saved: false });
    expect(store.recordEmailAnswer).not.toHaveBeenCalled();
  });

  it.each(["yes", 1, null, undefined, { saidYes: true }, [true]])("saves nothing for %j: only true and false are answers", async (sent) => {
    expect(await setEmailAnswer(sent)).toEqual({ saved: false });
    expect(store.recordEmailAnswer).not.toHaveBeenCalled();
  });

  it("answers not saved when the save fails, with one fixed line in the log", async () => {
    store.recordEmailAnswer.mockRejectedValue(DATABASE_ERROR);
    expect(await setEmailAnswer(true)).toEqual({ saved: false });
    expectOneFixedLine();
  });

  it("stops at twenty presses in ten minutes for one account, and holds no other account back", async () => {
    session.userId = "user_made-up-presser";
    for (let press = 0; press < 20; press += 1) expect(await setEmailAnswer(press % 2 === 0)).toEqual({ saved: true });
    expect(await setEmailAnswer(true)).toEqual({ saved: false });
    expect(store.recordEmailAnswer).toHaveBeenCalledTimes(20);
    session.userId = "user_made-up-neighbour";
    expect(await setEmailAnswer(true)).toEqual({ saved: true });
  });
});

describe("ea7. the stand-in cookie", () => {
  beforeEach(() => {
    session.userId = null;
  });

  it("keeps the answer in the cookie alone, with its moment, and leaves the plan as it was", async () => {
    const plan = { choice: "good", chosenAt: ASKED } as const;
    play({ email: null, plan });
    expect(await myEmailAnswer()).toEqual({ known: true, saidYes: null });
    expect(await setEmailAnswer(true)).toEqual({ saved: true });
    expect(await myEmailAnswer()).toEqual({ known: true, saidYes: true });
    expect(played()?.plan).toEqual(plan);
    expect(Math.abs(played()!.email!.answeredAt.getTime() - Date.now())).toBeLessThan(60_000);
    expect(store.recordEmailAnswer).not.toHaveBeenCalled();
    expect(store.latestEmailAnswer).not.toHaveBeenCalled();
  });

  it("the same answer again keeps its first moment, as the store does", async () => {
    play({ email: { saidYes: true, answeredAt: ASKED }, plan: null });
    expect(await setEmailAnswer(true)).toEqual({ saved: true });
    expect(played()?.email).toEqual({ saidYes: true, answeredAt: ASKED });
  });

  it("one value makes the save fail and changes nothing", async () => {
    play({ email: { saidYes: true, answeredAt: ASKED }, plan: null, savesFail: true });
    expect(await setEmailAnswer(false)).toEqual({ saved: false });
    expect(await myEmailAnswer()).toEqual({ known: true, saidYes: true });
  });

  it("a real session is never answered from the cookie, and never writes to it", async () => {
    play({ email: { saidYes: true, answeredAt: ASKED }, plan: null });
    const before = jar.get(EMAIL_ANSWER_COOKIE);
    session.userId = ACCOUNT;
    expect(await myEmailAnswer()).toEqual({ known: true, saidYes: null });
    expect(await setEmailAnswer(false)).toEqual({ saved: true });
    expect(jar.get(EMAIL_ANSWER_COOKIE)).toBe(before);
    expect(opened.jar).toBe(0);
  });

  it.each([
    ["a built app", "production", "1"],
    ["a server without the picker", "development", ""],
  ])("%s never opens it", async (_where, nodeEnv, flag) => {
    vi.stubEnv("NODE_ENV", nodeEnv);
    vi.stubEnv("SHAPER_TIER_PICKER", flag);
    play({ email: { saidYes: true, answeredAt: ASKED }, plan: null });
    expect(await myEmailAnswer()).toEqual({ known: false });
    expect(await setEmailAnswer(false)).toEqual({ saved: false });
    expect(opened.jar).toBe(0);
  });

  it("its text comes back as it was written, and anything else is no answer", () => {
    for (const email of [null, { saidYes: true, answeredAt: ASKED }, { saidYes: false, answeredAt: ASKED }]) {
      for (const plan of [null, { choice: "fair", chosenAt: ASKED }, { choice: "epic", chosenAt: ASKED }] as const) {
        for (const savesFail of [false, true]) expect(playedAnswersOf(playedAnswersText({ email, plan, savesFail }))).toEqual({ email, plan, savesFail });
      }
    }
    for (const text of [undefined, "", "none", "yes", "yes_none", "none_none_none", "none_low.1799956800000", "yes.soon_none", "YES.1799956800000_none", "none_none_fails_"]) {
      expect(playedAnswersOf(text), String(text)).toBeNull();
    }
  });
});

describe("yd1, yd2. what the Your data page is told", () => {
  const CHOSEN = new Date("2027-01-12T20:00:00.000Z");

  it("the last email answer and the plan's name, each with its moment and nothing else of the row", async () => {
    store.latestEmailAnswer.mockResolvedValue({ saidYes: true, answeredAt: ASKED, clerkUserId: ACCOUNT, words: "x", place: "choose-a-plan" });
    store.planChoiceOf.mockResolvedValue({ choice: "good", chosenAt: CHOSEN, clerkUserId: ACCOUNT, askedAsEarlyUser: true });
    expect(await myKeptAnswers()).toEqual({
      known: true,
      email: { saidYes: true, answeredAt: ASKED.toISOString() },
      plan: { name: TIER_NAMES.low, chosenAt: CHOSEN.toISOString() },
    });
    expect(store.latestEmailAnswer).toHaveBeenCalledExactlyOnceWith(expect.anything(), ACCOUNT);
    expect(store.planChoiceOf).toHaveBeenCalledExactlyOnceWith(expect.anything(), ACCOUNT);
  });

  it.each([
    ["fair", TIER_NAMES.free],
    ["good", TIER_NAMES.low],
    ["epic", TIER_NAMES.high],
  ])("a stored %s is the %s plan", async (choice, name) => {
    store.planChoiceOf.mockResolvedValue({ choice, chosenAt: CHOSEN });
    expect(await myKeptAnswers()).toMatchObject({ plan: { name } });
  });

  it("neither kept: known, and empty (yd4: so is a deleted account's)", async () => {
    expect(await myKeptAnswers()).toEqual({ known: true, email: null, plan: null });
  });

  it("not known for nobody signed in, and for a read that failed, with one fixed line in the log", async () => {
    store.planChoiceOf.mockRejectedValue(DATABASE_ERROR);
    expect(await myKeptAnswers()).toEqual({ known: false });
    expectOneFixedLine();
    session.userId = null;
    store.latestEmailAnswer.mockClear();
    expect(await myKeptAnswers()).toEqual({ known: false });
    expect(store.latestEmailAnswer).not.toHaveBeenCalled();
  });

  it("the stand-in's cookie plays both, for a caller with no session alone", async () => {
    play({ email: { saidYes: false, answeredAt: ASKED }, plan: { choice: "epic", chosenAt: CHOSEN } });
    expect(await myKeptAnswers()).toEqual({ known: true, email: null, plan: null });
    session.userId = null;
    expect(await myKeptAnswers()).toEqual({
      known: true,
      email: { saidYes: false, answeredAt: ASKED.toISOString() },
      plan: { name: TIER_NAMES.high, chosenAt: CHOSEN.toISOString() },
    });
  });
});

describe("yd3. Export my designs", () => {
  it("holds the choice and every email answer, oldest first, and never the account's id", async () => {
    const answer = { id: "a", clerkUserId: ACCOUNT, saidYes: true, answeredAt: ASKED, place: "choose-a-plan", wordsVersion: "v", words: "The words." };
    store.planChoiceOf.mockResolvedValue({ clerkUserId: ACCOUNT, choice: "good", askedAsEarlyUser: true, wordsVersion: "v", chosenAt: ASKED });
    store.emailAnswersOf.mockResolvedValue([answer, { ...answer, id: "b", saidYes: false, place: "app-default-settings" }]);
    const result = await exportMyDesigns();
    if (!result.exported) throw new Error("nothing was exported");
    const at = ASKED.toISOString();
    expect(result.file.whatYouToldUs).toEqual({
      plan: { choice: "good", chosenAt: at },
      emailAnswers: [
        { saidYes: true, answeredAt: at, place: "choose-a-plan", words: "The words." },
        { saidYes: false, answeredAt: at, place: "app-default-settings", words: "The words." },
      ],
    });
    expect(store.planChoiceOf).toHaveBeenCalledExactlyOnceWith(expect.anything(), ACCOUNT);
    expect(store.emailAnswersOf).toHaveBeenCalledExactlyOnceWith(expect.anything(), ACCOUNT);
    expect(JSON.stringify(result.file)).not.toContain(ACCOUNT);
  });

  it("holds an empty place for a shaper who told us nothing, and reads nothing for nobody signed in", async () => {
    expect(await exportMyDesigns()).toMatchObject({ exported: true, file: { whatYouToldUs: { plan: null, emailAnswers: [] } } });
    session.userId = null;
    store.planChoiceOf.mockClear();
    expect(await exportMyDesigns()).toEqual({ exported: false });
    expect(store.planChoiceOf).not.toHaveBeenCalled();
  });
});
