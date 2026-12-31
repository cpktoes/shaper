/**
 * What a shaper has told us, on the server (Phase 32, plan 32-07; D-11, D-12): their answer to the email question, read
 * and changed, and the plan they chose, read for the Your data page. Reached only
 * from the Server Actions in `app/actions/email-answer.ts`, which hand it the session's account and nothing a browser sent.
 *
 * - **A real account** is read from and written to the store (`lib/db/plan-choice-writes.ts`), and never the cookie.
 * - **Nobody signed in** has no answer, unless the stand-in's cookie plays one (`lib/email-answer-stand-in.ts`). The
 *   cookie is opened only where the dev picker is on. `process.env.NODE_ENV` and the flag are read as literal property
 *   accesses, because that literal form is what Next writes in as "production" when it builds: in a real build the
 *   cookie is never opened, so nothing a visitor sends can show or change an answer. Where it is in play nothing is
 *   written to the database.
 *
 * What is kept with an answer is what the shaper was shown: the label and the line under the switch, as the words file
 * has them, and that wording's version. No email is sent from here, and what an account may open never reads the answer.
 *
 * A failed read or write throws. The caller logs a fixed line, because a database error can carry the account's id.
 */

import { cookies } from "next/headers";
import { db } from "./db/client";
import { latestEmailAnswer, planChoiceOf, recordEmailAnswer, type PlanChoice } from "./db/plan-choice-writes";
import { EMAIL_ANSWER_COOKIE, playedAnswersOf, playedAnswersText, type PlayedAnswers } from "./email-answer-stand-in";
import { tierViewEnabled } from "./entitlements/reader";
import { TIER_NAMES } from "./entitlements/tier-table";
import { CHOOSE_PLAN_COPY, EMAIL_QUESTION_VERSION } from "./launch/choose-plan-copy";

/** What the switch is told: whether the answer is known, and then what it was. `null` is a shaper never asked. */
export type MyEmailAnswer = { known: false } | { known: true; saidYes: boolean | null };

/** What the Your data page is told: the last email answer and the plan chosen, each null when there is none. A moment is text. */
export type MyKeptAnswers =
  | { known: false }
  | { known: true; email: { saidYes: boolean; answeredAt: string } | null; plan: { name: string; chosenAt: string } | null };

/** A stored choice's plan, by the name the screens use. */
const PLAN_NAMES: Record<PlanChoice, string> = { fair: TIER_NAMES.free, good: TIER_NAMES.low, epic: TIER_NAMES.high };

const NOT_KNOWN = { known: false } as const;

/** What this browser's cookie plays, or null wherever the stand-in is not in play. Only for a caller with no session. */
async function playedAnswers(): Promise<PlayedAnswers | null> {
  if (!tierViewEnabled({ nodeEnv: process.env.NODE_ENV, flag: process.env.SHAPER_TIER_PICKER })) return null;
  return playedAnswersOf((await cookies()).get(EMAIL_ANSWER_COOKIE)?.value);
}

/** The account's last answer. `userId` is the session's own, or null for nobody signed in. */
export async function emailAnswerFor(userId: string | null): Promise<MyEmailAnswer> {
  if (userId !== null) return { known: true, saidYes: (await latestEmailAnswer(db, userId))?.saidYes ?? null };
  const played = await playedAnswers();
  return played === null ? NOT_KNOWN : { known: true, saidYes: played.email?.saidYes ?? null };
}

/** Keeps an answer pressed in App Default Settings. True when it now stands, the same answer pressed again among them. */
export async function keepEmailAnswer(userId: string | null, saidYes: boolean): Promise<boolean> {
  if (userId !== null) {
    const { label, settingsLine } = CHOOSE_PLAN_COPY.email;
    // Its false means "the same answer as last time", which adds no row and is no failure. A failure throws.
    await recordEmailAnswer(db, {
      clerkUserId: userId,
      saidYes,
      place: "app-default-settings",
      wordsVersion: EMAIL_QUESTION_VERSION,
      words: `${label}\n${settingsLine}`,
    });
    return true;
  }
  const played = await playedAnswers();
  if (played === null || played.savesFail) return false;
  if (played.email?.saidYes !== saidYes) {
    (await cookies()).set(EMAIL_ANSWER_COOKIE, playedAnswersText({ ...played, email: { saidYes, answeredAt: new Date() } }), { path: "/", sameSite: "lax" });
  }
  return true;
}

/** The last email answer and the plan chosen, for the account's own Your data page. Only what the page draws is handed on. */
export async function keptAnswersFor(userId: string | null): Promise<MyKeptAnswers> {
  const played = userId === null ? await playedAnswers() : null;
  if (userId === null && played === null) return NOT_KNOWN;
  const [email, plan] = userId === null ? [played!.email, played!.plan] : await Promise.all([latestEmailAnswer(db, userId), planChoiceOf(db, userId)]);
  return {
    known: true,
    email: email && { saidYes: email.saidYes, answeredAt: email.answeredAt.toISOString() },
    plan: plan && { name: PLAN_NAMES[plan.choice as PlanChoice], chosenAt: plan.chosenAt.toISOString() },
  };
}
