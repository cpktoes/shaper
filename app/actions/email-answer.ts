"use server";

/**
 * Server Actions for the shaper's answer to "may we email you news and offers?" (Phase 32, plan 32-07; D-12): reading it
 * for the switch in App Default Settings, and changing it there. And, for the Your data page, reading what is kept: that
 * answer and the plan they chose (D-11).
 *
 * Each awaits `auth()` first and works for the session's own account. None takes an account from the browser
 * (`lib/db/ownership.test.ts` walks this file). `setEmailAnswer` takes one thing, as `unknown`, and only true and false
 * are answers: the place, the version and the words kept beside it are the server's own.
 *
 * A failure is an answer and never an error on the screen: the switch and the lines are not drawn when they can't be
 * read, and the switch stays as it was when a change can't be saved. The log gets one fixed line, never the database's
 * own error, which can carry the account's id.
 *
 * One account may change its answer `CHANGE_LIMIT` times in `CHANGE_WINDOW_MS`. The count is kept in this server copy's
 * memory (`lib/rate-limit/visitor-window.ts` says what that does and does not hold back).
 */

import { auth } from "@clerk/nextjs/server";
import { emailAnswerFor, keepEmailAnswer, keptAnswersFor, type MyEmailAnswer, type MyKeptAnswers } from "@/lib/email-answer-server";
import { peekVisitorWindow, recordVisitorHit, type VisitorWindowStore } from "@/lib/rate-limit/visitor-window";

/** How many times one account may change its answer inside the window below. */
const CHANGE_LIMIT = 20;
/** Ten minutes. */
const CHANGE_WINDOW_MS = 10 * 60 * 1000;
/** Each account's counted changes still inside the window. */
const changes: VisitorWindowStore = new Map();

/** What a press of the switch answers: `saved` is true when that answer now stands. */
export type SetEmailAnswerResult = { saved: boolean };

/** The signed-in shaper's last answer, that there is none yet, or that it is not known: nobody signed in, or a failed read. */
export async function myEmailAnswer(): Promise<MyEmailAnswer> {
  const { userId } = await auth();
  try {
    return await emailAnswerFor(userId);
  } catch {
    console.error("email answer: an answer could not be read");
    return { known: false };
  }
}

/** What is kept of the signed-in shaper's answers, or that it is not known: nobody signed in, or a failed read. */
export async function myKeptAnswers(): Promise<MyKeptAnswers> {
  const { userId } = await auth();
  try {
    return await keptAnswersFor(userId);
  } catch {
    console.error("email answer: what is kept could not be read");
    return { known: false };
  }
}

/** Keeps a yes or a no for the signed-in shaper. */
export async function setEmailAnswer(saidYes: unknown): Promise<SetEmailAnswerResult> {
  const { userId } = await auth();
  if (typeof saidYes !== "boolean") return { saved: false };
  if (userId) {
    const nowMs = Date.now();
    if (!peekVisitorWindow({ store: changes, key: userId, nowMs, limit: CHANGE_LIMIT, windowMs: CHANGE_WINDOW_MS }).allowed) return { saved: false };
    recordVisitorHit({ store: changes, key: userId, nowMs, windowMs: CHANGE_WINDOW_MS });
  }
  try {
    return { saved: await keepEmailAnswer(userId, saidYes) };
  } catch {
    console.error("email answer: an answer could not be saved");
    return { saved: false };
  }
}
