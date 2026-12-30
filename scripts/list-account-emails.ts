/**
 * MAKES THE LIST OF ADDRESSES FOR THE THANK-YOU EMAIL (Phase 31, plan 31-04; D-04, D-14): a file with one column, the
 * address of every account, to load into Resend. The steps are on `31-SEND-SHEET.md`.
 *
 * WHO RUNS IT, AND WHEN
 * The founder, at his sitting. Never an agent, not even with --check. On the day he sends, so anyone who has deleted
 * their account since is not on it.
 *
 * HOW TO RUN IT, from the repository's root. `<file>` is a small file he writes by hand that holds one line, the
 * production Clerk instance's CLERK_SECRET_KEY. Look first, with --check, which writes nothing:
 *
 *   LIST_ENV_FILE=<file> npx --no-install tsx scripts/list-account-emails.ts --production --check
 *   LIST_ENV_FILE=<file> npx --no-install tsx scripts/list-account-emails.ts --production --out <list>
 *
 * WHERE THE LIST MAY GO
 * Outside the repository, to a file that is not there yet. Only he can read it. It is other people's addresses, so it
 * is deleted as soon as Resend has it.
 *
 * WHAT IT TOUCHES
 * It only reads Clerk, and changes no account. It reads that one key and no other setting; with LIST_ENV_FILE unset it
 * takes the key from the environment, as the site's other commands do. It prints counts and the list's place, never an
 * address, the key or the settings file's name. A failure prints its kind and none of its words.
 *
 * Clerk's own export is not used: its file also holds password digests.
 */

import { existsSync, readFileSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";
import { classifyClerkKey, keyUse } from "@/lib/entitlements/move-plan";
import { accountEmails, countLines, emailCsv, listEveryAccount, listFailureLine, readListOptions, type AccountsClient } from "@/lib/launch/account-list";
import { STEPS_BACK_REASON, insideCheckout, stepsBack } from "./build-launch-email";

/** Why the list may not go to this place, or null. */
function placeRefusal(place: string): string | null {
  if (stepsBack(place)) return `${STEPS_BACK_REASON} Nothing was read.`;
  if (insideCheckout(place)) return "The list can't go inside the project. Pick a place outside it. Nothing was read.";
  if (existsSync(place)) return "There is already a file at that place. Pick another name. Nothing was read.";
  const folder = dirname(resolve(place));
  if (!existsSync(folder) || !statSync(folder).isDirectory()) return "The folder for the list is not there. Nothing was read.";
  return null;
}

/** The key, from the founder's file when he names one, otherwise from the environment. Null when there is none. */
function secretKey(env: Record<string, string | undefined>): string | null {
  const file = env.LIST_ENV_FILE;
  if (file === undefined || file === "") return env.CLERK_SECRET_KEY || null;
  return existsSync(file) ? parseEnv(readFileSync(file, "utf8")).CLERK_SECRET_KEY || null : null;
}

/** The whole command, with its settings and its way to Clerk handed in: what it says, and its exit code. */
export async function listAccountEmailsCommand(
  args: readonly string[],
  env: Record<string, string | undefined>,
  clientFor: (key: string) => Promise<AccountsClient>,
): Promise<{ exitCode: 0 | 1; lines: string[] }> {
  const refused = (reason: string) => ({ exitCode: 1 as const, lines: [reason] });
  try {
    const options = readListOptions(args);
    if (options.status === "refused") return refused(options.reason);
    const place = options.check ? null : options.out;
    const wrongPlace = place === null ? null : placeRefusal(place);
    if (wrongPlace !== null) return refused(wrongPlace);

    const key = secretKey(env);
    if (key === null) return refused("CLERK_SECRET_KEY did not reach this command. Nothing was read.");
    const use = keyUse(classifyClerkKey(key), options.production);
    if (use.status === "refused") return refused(use.reason);

    const list = accountEmails(await listEveryAccount(await clientFor(key)));
    const lines = [`Clerk instance: ${use.instance}`, ...countLines(list)];
    if (place === null) return { exitCode: 0, lines: [...lines, "This was a look: nothing was written."] };
    // For his eyes alone, and never over a file that is there.
    writeFileSync(place, emailCsv(list.addresses), { mode: 0o600, flag: "wx" });
    return { exitCode: 0, lines: [...lines, `Written: ${resolve(place)}`, "Delete that file once Resend has the list."] };
  } catch (error) {
    return refused(listFailureLine(error));
  }
}

// Only when it is run as a script: a test that reads this file must never reach Clerk.
if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  void listAccountEmailsCommand(process.argv.slice(2), process.env, async (key) => {
    const { createClerkClient } = await import("@clerk/nextjs/server");
    return createClerkClient({ secretKey: key });
  }).then(({ exitCode, lines }) => {
    for (const line of lines) (exitCode === 0 ? console.log : console.error)(line);
    process.exitCode = exitCode;
  });
}
