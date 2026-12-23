/**
 * Whether the 25-an-hour count's check may run where it has been started (Phase 26, code review IN-03). The check
 * (`scripts/check-pro-file-cap.ts`) writes 25 rows and deletes them, so it is for the development database only, and it
 * must stop before it connects to anything else.
 *
 * A database's address does not say which database it is, and this app never reads or prints one. So the proof is the
 * one `scripts/move-hand-marks.ts` uses: the Clerk key that arrives beside the address. The Development settings Vercel
 * hands a command hold the development database's address and the development Clerk instance's key together; the
 * founder's hand-written production file holds production's address and, at most, production's key. The check runs only
 * when:
 *
 * - no option was typed (it has none: an option typed by mistake is refused by name, never ignored);
 * - Vercel does not say the environment is anything but development (Production, and Preview, which reads the
 *   production database too);
 * - a database address is in the process;
 * - the Clerk key in the process is the development instance's. No key at all is refused, as production's key is.
 *
 * What this cannot see: a process deliberately given the development Clerk key and the production database's address
 * would not be stopped. Nothing in the repository's commands makes one.
 *
 * Pure: the settings and the typed options are handed in, and the key is never part of an answer.
 */

import { classifyClerkKey } from "@/lib/entitlements/move-plan";

/** As much of the process's settings as the guard reads. */
export interface CapCheckSettings {
  VERCEL_ENV?: string;
  DATABASE_URL?: string;
  CLERK_SECRET_KEY?: string;
}

const NOTHING_CHANGED = "Nothing was read or changed.";

/** Why the check must not run here, in one plain line, or null when it may. Never quotes a setting's value. */
export function capCheckRefusal(settings: CapCheckSettings, typed: readonly string[], howToRun: string): string | null {
  if (typed.length > 0) {
    // Only the option's own name, cut short: never a whole argument, which could be a pasted address.
    const name = typed[0].split("=")[0].slice(0, 24);
    return `Stopped: this check takes no options, and it was given ${JSON.stringify(name)}. ${NOTHING_CHANGED} Run it as: ${howToRun}`;
  }
  const vercel = settings.VERCEL_ENV;
  if (vercel !== undefined && vercel !== "" && vercel !== "development") {
    return `Stopped: this check writes rows, and Vercel says this is not the development environment. ${NOTHING_CHANGED}`;
  }
  if (!settings.DATABASE_URL) {
    return `Stopped: no database address in this process. ${NOTHING_CHANGED} Run it as: ${howToRun}`;
  }
  const instance = classifyClerkKey(settings.CLERK_SECRET_KEY);
  if (instance === "production") {
    return `Stopped: this check writes rows, and the Clerk key beside the database address is the production instance's. ${NOTHING_CHANGED}`;
  }
  if (instance !== "development") {
    return `Stopped: this check writes rows, and it runs only with the Development settings, which hold the development Clerk key beside the development database's address. No such key is in this process. ${NOTHING_CHANGED} Run it as: ${howToRun}`;
  }
  return null;
}
