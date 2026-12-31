"use server";

/**
 * The one Server Action of the choose-a-plan window (Phase 32, plan 32-06; D-11, D-12). It keeps which plan a shaper
 * chose, once, and their answer about news and offers by email.
 *
 * **Who is always the session.** It takes which button was pressed and the box's answer, both as `unknown`,
 * and no account. It decides again on the server whether this account is one that is asked, and as what
 * (`lib/plan-choice-asked-server.ts`); an account that isn't asked gets "not saved" and nothing is written.
 *
 * **What it keeps.** The email answer first, yes or no, with the words that were shown, then the choice. In that order,
 * so an answer that can't be kept leaves the account not yet asked, and it is asked again. A paid plan's button keeps the
 * email answer alone: the plan itself is that shaper's choice, once it is bought. No answer from the box (`null`: they
 * have answered before and left it alone) keeps none, and the last one stands.
 *
 * **It gives nobody a plan.** Nothing that decides what an account may open reads either row.
 *
 * One account may answer `ANSWER_LIMIT` times in ten minutes, counted in this server copy's memory
 * (`lib/rate-limit/visitor-window.ts`). A failure is logged as one fixed line, never the error, which can carry the
 * account's id. While the stand-in's cookie is in play nothing is written: the cookie itself moves on.
 */

import { auth } from "@clerk/nextjs/server";
import { cookies } from "next/headers";
import { db } from "@/lib/db/client";
import { recordEmailAnswer, recordPlanChoice } from "@/lib/db/plan-choice-writes";
import { CHOOSE_PLAN_COPY, EMAIL_QUESTION_VERSION, PLAN_CHOICE_VERSION } from "@/lib/launch/choose-plan-copy";
import { PLAN_CHOICE_COOKIE, planPressOf, playedPlanChoiceText, type PlayedPlanChoice } from "@/lib/launch/plan-choice-rule";
import { askedNow, playedPlanChoice } from "@/lib/plan-choice-asked-server";
import { peekVisitorWindow, recordVisitorHit, type VisitorWindowStore } from "@/lib/rate-limit/visitor-window";

export type PlanChoiceResult = "saved" | "not-saved";

const ANSWER_LIMIT = 20;
const ANSWER_WINDOW_MS = 10 * 60 * 1000;
/** Each account's answers still inside the window. */
const answers: VisitorWindowStore = new Map();

/** Counts one more answer for an account, or answers false at the limit. */
function counted(userId: string): boolean {
  const nowMs = Date.now();
  if (!peekVisitorWindow({ store: answers, key: userId, nowMs, limit: ANSWER_LIMIT, windowMs: ANSWER_WINDOW_MS }).allowed) return false;
  recordVisitorHit({ store: answers, key: userId, nowMs, windowMs: ANSWER_WINDOW_MS });
  return true;
}

/** The email question as the window showed it: its label, and the line under it. */
const EMAIL_WORDS = [CHOOSE_PLAN_COPY.email.label, CHOOSE_PLAN_COPY.email.line].join("\n");

/** The stand-in's answer: the cookie says what is left to ask, and nothing is written anywhere else. */
async function answerPlayed({ state, saidYes: before }: PlayedPlanChoice, pressed: unknown, saidYes: boolean | null): Promise<PlanChoiceResult> {
  if (state === "answered" || state === "save-fails") return "not-saved";
  const press = planPressOf(pressed, state);
  if (press === null) return "not-saved";
  const next = playedPlanChoiceText({ state: press === "paid" ? state : "answered", saidYes: saidYes ?? before });
  (await cookies()).set(PLAN_CHOICE_COOKIE, next, { path: "/", sameSite: "lax" });
  return "saved";
}

export async function answerPlanChoice(pressed: unknown, saidYes: unknown): Promise<PlanChoiceResult> {
  const { userId } = await auth();
  if (saidYes !== null && typeof saidYes !== "boolean") return "not-saved";
  const played = await playedPlanChoice();
  if (played !== null) return answerPlayed(played, pressed, saidYes);
  if (!userId || !counted(userId)) return "not-saved";
  try {
    const asked = await askedNow();
    if (asked === null || asked.userId !== userId) return "not-saved";
    const press = planPressOf(pressed, asked.askedAs);
    if (press === null) return "not-saved";
    // False only says the answer is the one already kept, which is no failure.
    if (saidYes !== null) await recordEmailAnswer(db, { clerkUserId: userId, saidYes, place: "choose-a-plan", wordsVersion: EMAIL_QUESTION_VERSION, words: EMAIL_WORDS });
    // False here is another tab's answer, a moment earlier: the account has chosen.
    if (press !== "paid") await recordPlanChoice(db, { clerkUserId: userId, choice: press, askedAsEarlyUser: asked.askedAs === "early", wordsVersion: PLAN_CHOICE_VERSION });
    return "saved";
  } catch {
    console.error("plan choice: an answer could not be kept");
    return "not-saved";
  }
}
