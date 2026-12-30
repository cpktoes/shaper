/**
 * PUTS THE NEW TERMS AND PRIVACY PAGE LIVE: fills the days into the drafts and writes the two live pages.
 *
 * WHO RUNS IT, AND WHEN
 * An agent, on the founder's word, on the day the new pages go live. Never before that day, and never on a branch that
 * will not be pushed the same day: the pages say they are in force from the notice day. If the days move, run it again
 * with the new ones. The drafts keep their slots, so it always starts from them.
 *
 * HOW TO RUN IT, from the repository's root. Look first, with --check, which writes nothing:
 *
 *   npx --no-install tsx scripts/fill-legal-days.ts --notice-day 2027-01-05 --new-terms-day 2027-01-20 --check
 *   npx --no-install tsx scripts/fill-legal-days.ts --notice-day 2027-01-05 --new-terms-day 2027-01-20
 *
 * The notice day is the day the pages go live. The new-terms day is the day the new terms reach an account that already
 * exists. The privacy page's own day is not typed: it is the day after the notice day.
 *
 * The rules are in `lib/legal/fill-days.ts`. The notice day is today or tomorrow in California, or the one the new terms
 * already carry. Once the live terms carry a new-terms day the email may have named it, so an earlier one is refused.
 * When the email has not gone, add `--the-email-has-not-gone`. Anything refused ends here with exit code 1, its reason in
 * one sentence, and neither page written.
 *
 * WHAT IT TOUCHES
 * It reads the two files in `content/legal/drafts/` and the live terms' own days, and writes `content/legal/terms.md` and
 * `content/legal/privacy.md`. It reads this machine's clock, no setting, and reaches no service. It prints days, file names and commands, never a line of a page.
 */

import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { addDays, longDayText, pacificDayAt } from "@/lib/launch/calendar-day";
import { LEGAL_DOCUMENTS } from "@/lib/legal/documents";
import {
  EMAIL_NOT_SENT_OPTION,
  LegalDaysRefusal,
  NEW_TERMS_NOTICE_DAYS,
  PAGES_LIVE_BEFORE_EMAIL_DAYS,
  effectiveDayOf,
  fillLegalDays,
  goLiveDaysRefusal,
  newPrivacyDayFor,
  newTermsDayOf,
  type LegalDays,
} from "@/lib/legal/fill-days";

const USAGE = `Usage: npx --no-install tsx scripts/fill-legal-days.ts --notice-day <YYYY-MM-DD> --new-terms-day <YYYY-MM-DD> [--check] [${EMAIL_NOT_SENT_OPTION}]`;

/** Why the command stopped before the rule was asked. */
class CommandRefusal extends Error {}

function readOptions(args: readonly string[]): LegalDays & { check: boolean; emailNotSent: boolean } {
  const days = new Map<string, string>();
  let check = false;
  let emailNotSent = false;
  for (let at = 0; at < args.length; at += 1) {
    const option = args[at];
    if (option === "--check") {
      check = true;
    } else if (option === EMAIL_NOT_SENT_OPTION) {
      emailNotSent = true;
    } else if ((option === "--notice-day" || option === "--new-terms-day") && !days.has(option)) {
      const day = args[(at += 1)];
      if (day === undefined || day.startsWith("--")) throw new CommandRefusal(`${option} needs a day after it. ${USAGE}`);
      days.set(option, day);
    } else {
      throw new CommandRefusal(`This command does not take ${option} here. ${USAGE}`);
    }
  }
  const noticeDay = days.get("--notice-day");
  if (noticeDay === undefined) throw new CommandRefusal(`The notice day is missing. ${USAGE}`);
  return { noticeDay, newTermsDay: days.get("--new-terms-day"), check, emailNotSent };
}

/** The draft of a live page: the file of the same name in the drafts folder beside it. */
const draftOf = (file: string) => `${dirname(file)}/drafts/${basename(file)}`;

function readPage(root: string, file: string, name: string): string {
  try {
    return readFileSync(join(root, file), "utf8");
  } catch {
    throw new CommandRefusal(`${name} ${file} is missing or can't be read.`);
  }
}

/** The days the email can be sent on, first and last, in words. */
function sendingDays(noticeDay: string, newTermsDay: string): string {
  const first = addDays(noticeDay, PAGES_LIVE_BEFORE_EMAIL_DAYS);
  const last = addDays(newTermsDay, -NEW_TERMS_NOTICE_DAYS);
  return first === last ? `on ${longDayText(first)} only` : `from ${longDayText(first)} to ${longDayText(last)}`;
}

/** The whole command, on the repository at `root` and on a day in California: what it says, and its exit code. */
export function fillLegalDaysCommand(args: readonly string[], root: string, today: string): { exitCode: 0 | 1; lines: string[] } {
  try {
    const { check, emailNotSent, ...days } = readOptions(args);
    const files = [LEGAL_DOCUMENTS.terms.file, LEGAL_DOCUMENTS.privacy.file] as const;
    // Both pages are filled before either is written, so a refusal leaves both as they were.
    const [terms, privacy] = files.map((file) => fillLegalDays(readPage(root, draftOf(file), "The draft"), days));
    const noticeDay = effectiveDayOf(terms);
    const privacyDay = effectiveDayOf(privacy);
    const newTermsDay = newTermsDayOf(terms);
    if (noticeDay === null || newTermsDay === null || privacyDay === null || privacyDay !== newPrivacyDayFor(noticeDay)) {
      throw new CommandRefusal("The drafts' dated lines do not read back as the days that were filled in, so neither page was written.");
    }
    const liveTerms = readPage(root, files[0], "The live page");
    const live = { noticeDay: effectiveDayOf(liveTerms), newTermsDay: newTermsDayOf(liveTerms) };
    const refusal = goLiveDaysRefusal({ noticeDay, newTermsDay }, { today, live, emailNotSent });
    if (refusal !== null) throw new CommandRefusal(refusal);
    if (!check) {
      writeFileSync(join(root, files[0]), terms);
      writeFileSync(join(root, files[1]), privacy);
    }
    return {
      exitCode: 0,
      lines: [
        `The new pages go live on ${longDayText(noticeDay)} (the notice day).`,
        `The new privacy page applies from ${longDayText(privacyDay)}, the day after.`,
        `The new terms reach an account that already exists on ${longDayText(newTermsDay)} (the new-terms day).`,
        `The email can be sent ${sendingDays(noticeDay, newTermsDay)}.`,
        "",
        ...(check
          ? [`This was a look: nothing was written. Without --check it writes ${files.join(" and ")}.`]
          : [
              `Written: ${files.join(" and ")}.`,
              "",
              "In the same commit, in this order:",
              "1. Write the two older words pages again, because each quotes the terms' date:",
              "   WRITE_PHASE29_WORDS=1 npx vitest run components/billing/phase29-words.test.ts",
              "   WRITE_PHASE30_WORDS=1 npx vitest run components/billing/phase30-words.test.ts",
              "2. Run every unit test: npm test",
              "3. Commit the two pages and the two words pages together.",
            ]),
      ],
    };
  } catch (error) {
    if (error instanceof LegalDaysRefusal || error instanceof CommandRefusal) return { exitCode: 1, lines: ["Refused. Nothing was written.", error.message] };
    throw error;
  }
}

// Only when it is run as a script: a test that reads this file must never write a page.
if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const { exitCode, lines } = fillLegalDaysCommand(process.argv.slice(2), fileURLToPath(new URL("..", import.meta.url)), pacificDayAt(new Date()));
  for (const line of lines) (exitCode === 0 ? console.log : console.error)(line);
  process.exitCode = exitCode;
}
