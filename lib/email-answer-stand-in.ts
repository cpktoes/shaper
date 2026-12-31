/**
 * The stand-in for a shaper's own answers (Phase 32, plan 32-07; D-11, D-12): the plan they chose and their email
 * answer, kept in one browser's cookie in place of the database. The browser suite is signed out and has no database, so
 * without it nobody could press the switch in App Default Settings there or see an answer on the Your data page.
 *
 * The cookie is opened only where the dev picker is on and nobody is really signed in, which is never in a production
 * build (`lib/email-answer-server.ts`). It holds two parts with a line between them, and a third when a save is to fail:
 * the email answer (`none`, or `yes` or `no` with its moment) and the plan (`none`, or the plan with its moment), as in
 * `yes.1799956800000_good.1799956800000` or `none_none_fails`. To play a shaper who was never asked, set it to
 * `none_none`. Anything not written exactly so is no answer at all.
 *
 * Pure: it reads no cookie, setting or clock of its own.
 */

import { PLAN_CHOICES, type PlanChoice } from "@/lib/db/plan-choice-writes";

export const EMAIL_ANSWER_COOKIE = "shaper-email-answer-stand-in";

/** What the cookie plays. `savesFail` makes every press of the switch fail to save. */
export interface PlayedAnswers {
  readonly email: { readonly saidYes: boolean; readonly answeredAt: Date } | null;
  readonly plan: { readonly choice: PlanChoice; readonly chosenAt: Date } | null;
  readonly savesFail?: boolean;
}

const NONE = "none";
const FAILS = "fails";

/** The cookie's text for these answers. */
export function playedAnswersText({ email, plan, savesFail }: PlayedAnswers): string {
  const parts = [
    email === null ? NONE : `${email.saidYes ? "yes" : "no"}.${email.answeredAt.getTime()}`,
    plan === null ? NONE : `${plan.choice}.${plan.chosenAt.getTime()}`,
  ];
  return (savesFail ? [...parts, FAILS] : parts).join("_");
}

/** One part: null for `none`, the word and its moment, or undefined for anything else. */
function partOf<Word extends string>(text: string, words: readonly Word[]): { word: Word; at: Date } | null | undefined {
  if (text === NONE) return null;
  const [, said, moment] = /^([a-z]+)\.(\d{13})$/.exec(text) ?? [];
  const word = words.find((candidate) => candidate === said);
  return word === undefined ? undefined : { word, at: new Date(Number(moment)) };
}

/** What a cookie's text plays, or null for no cookie and for anything not written exactly as `playedAnswersText` writes it. */
export function playedAnswersOf(text: string | undefined): PlayedAnswers | null {
  const parts = (text ?? "").split("_");
  if (parts.length < 2 || parts.length > 3 || (parts.length === 3 && parts[2] !== FAILS)) return null;
  const email = partOf(parts[0], ["yes", "no"] as const);
  const plan = partOf(parts[1], PLAN_CHOICES);
  if (email === undefined || plan === undefined) return null;
  return {
    email: email && { saidYes: email.word === "yes", answeredAt: email.at },
    plan: plan && { choice: plan.word, chosenAt: plan.at },
    savesFail: parts.length === 3,
  };
}
