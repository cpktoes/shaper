/**
 * MAKES THE THANK-YOU EMAIL (Phase 31, plan 31-04; D-04, D-14): two files, `launch-email.txt` and `launch-email.html`,
 * with their days filled in. It sends nothing. The founder sends the email himself from his own Resend page, by the
 * steps on `31-SEND-SHEET.md`.
 *
 * WHO RUNS IT, AND WHEN
 * The founder, or an agent for him, on the day he sends. It reads no key.
 *
 * HOW TO RUN IT, from the repository's root:
 *
 *   npx --no-install tsx scripts/build-launch-email.ts --launch-day <YYYY-MM-DD> --send-day <YYYY-MM-DD> --out <folder>
 *
 * The launch day must be the day the pricing page shows. The send day is the day the email goes. The day the new pages
 * went live and the day the new terms start are read from the live terms page. The rule for all four is
 * `launchEmailRefusal` in `lib/launch/launch-email.ts`. Anything refused ends here with exit code 1, its reason in one
 * sentence, and nothing written.
 *
 * WHAT IT TOUCHES
 * It reads `content/legal/terms.md` and writes the two files into the folder, over older ones of the same names. The
 * folder may not be inside a checkout, so an email with real days in it is never committed. It reads no setting and
 * reaches no service.
 */

import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { launchDatesOf } from "@/lib/launch/launch-day";
import { shortDayText } from "@/lib/launch/calendar-day";
import { launchEmail, launchEmailRefusal } from "@/lib/launch/launch-email";
import { LEGAL_DOCUMENTS } from "@/lib/legal/documents";
import { effectiveDayOf, newTermsDayOf } from "@/lib/legal/fill-days";

const USAGE = "Usage: npx --no-install tsx scripts/build-launch-email.ts --launch-day <YYYY-MM-DD> --send-day <YYYY-MM-DD> --out <folder>";
const OPTIONS = ["--launch-day", "--send-day", "--out"] as const;

/** A path with every link in the part of it that exists followed, so a link can't hide where a file would land. */
function realPlace(place: string): string {
  const full = resolve(place);
  if (existsSync(full)) return realpathSync(full);
  const parent = dirname(full);
  return parent === full ? full : join(realPlace(parent), basename(full));
}

/** True when a file or folder at this place, there yet or not, would be inside a git checkout: this one or any other. */
export function insideCheckout(place: string): boolean {
  for (let at = realPlace(place); ; at = dirname(at)) {
    if (existsSync(join(at, ".git"))) return true;
    if (dirname(at) === at) return false;
  }
}

/** The whole command, on the repository at `root`: what it says, and its exit code. */
export function buildLaunchEmailCommand(args: readonly string[], root: string): { exitCode: 0 | 1; lines: string[] } {
  const refused = (reason: string) => ({ exitCode: 1 as const, lines: ["Refused. Nothing was written.", reason] });

  const given = new Map<string, string>();
  for (let at = 0; at < args.length; at += 2) {
    const [option, value] = [args[at], args[at + 1]];
    if (!OPTIONS.some((known) => known === option) || given.has(option)) return refused(`This command does not take ${option} here. ${USAGE}`);
    if (value === undefined || value === "" || value.startsWith("--")) return refused(`${option} needs a value after it. ${USAGE}`);
    given.set(option, value);
  }
  const [launchDay, sendDay, out] = OPTIONS.map((option) => given.get(option));
  if (launchDay === undefined || sendDay === undefined || out === undefined) return refused(`All three options are needed. ${USAGE}`);
  if (insideCheckout(out)) return refused("The folder is inside the project. Pick one outside it, so an email with real days in it is never committed.");

  const terms = readFileSync(join(root, LEGAL_DOCUMENTS.terms.file), "utf8");
  const newTermsDay = newTermsDayOf(terms);
  const refusal = launchEmailRefusal({ launchDay, sendDay, noticeDay: effectiveDayOf(terms), newTermsDay });
  if (refusal !== null) return refused(refusal);
  const dates = launchDatesOf(launchDay);
  if (dates === null || newTermsDay === null) return refused("The days could not be worked out.");

  const days = { ...dates, newTermsDay: shortDayText(newTermsDay) };
  const email = launchEmail(days);
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "launch-email.txt"), `${email.text}\n`);
  writeFileSync(join(out, "launch-email.html"), `${email.html}\n`);
  return {
    exitCode: 0,
    lines: [
      `Subject: ${email.subject}`,
      `Preview line: ${email.preview}`,
      `From: ${email.from}`,
      `Replies to: ${email.replyTo}`,
      "",
      `Plans start: ${days.launchDay}`,
      `Last free day: ${days.lastFreeDay}`,
      `Last day for half price: ${days.halfPriceDay}`,
      `New terms start: ${days.newTermsDay}`,
      "",
      `Written: launch-email.txt and launch-email.html, in ${resolve(out)}`,
      `Check: the pricing page must show ${days.launchDay} as the day plans start.`,
    ],
  };
}

// Only when it is run as a script: a test and the list command read this file and must never run it.
if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const { exitCode, lines } = buildLaunchEmailCommand(process.argv.slice(2), fileURLToPath(new URL("..", import.meta.url)));
  for (const line of lines) (exitCode === 0 ? console.log : console.error)(line);
  process.exitCode = exitCode;
}
