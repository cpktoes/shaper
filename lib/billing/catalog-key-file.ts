/**
 * The rules for the small file the founder writes his live Stripe key in, for the one live run of the catalogue command
 * (Phase 32, D-03, D-04, T-32-03). The command is `scripts/stripe-catalog.ts`. It does the reading and the deleting; this
 * file decides where the key file may be, what it may hold and whether it goes away after, on plain text and plain facts.
 *
 * Why a file at all: a key typed on a command line stays in the terminal's history, and a key in a file inside the project
 * can be read by a build or a preview or end up in git. So the live key has one road: a file outside every checkout, holding
 * that one line and nothing else, deleted when the catalogue is as expected.
 *
 * Only a file read as a key file by the rule below is ever deleted, so the command can't delete anything else; and a file
 * with any other setting in it is refused, so it can't be pointed at his database file (T-32-04).
 *
 * No refusal repeats a line of the file or the place that was typed.
 */

import { type StripeKeyMode, STRIPE_KEY_ENV, classifyStripeKey } from "./stripe-catalog";

/** The setting that names the founder's key file. */
export const KEY_FILE_SETTING = "CATALOG_ENV_FILE";

const NOTHING_DONE = "Nothing was read or changed.";

/** Said when a live run was asked for and no key file was named. */
export const LIVE_NEEDS_THE_FILE = `A live run takes its key only from a small file you write yourself, named by ${KEY_FILE_SETTING}. ${NOTHING_DONE}`;

/** What the command found out about the place the founder typed. */
export interface KeyFilePlace {
  /** The place has `..` in it. */
  stepsBack: boolean;
  /** It is inside a git checkout: this project's, or any other. */
  insideCheckout: boolean;
  /** Something is there. */
  there: boolean;
  /** What is there is a plain file: not a folder, and not a link to a file somewhere else. */
  plainFile: boolean;
}

/** Why the key may not be taken from this place, or null when it may. */
export function placeRefusal(place: KeyFilePlace): string | null {
  // The same sentence the site's other commands say (`STEPS_BACK_REASON` in scripts/build-launch-email.ts).
  if (place.stepsBack) return `Type the place without .. in it. ${NOTHING_DONE}`;
  if (place.insideCheckout) {
    return `The key file is inside the project, where a build or a commit could pick it up. Keep it outside, for example in your Downloads folder. ${NOTHING_DONE}`;
  }
  if (!place.there) return `The key file is not there. ${NOTHING_DONE}`;
  if (!place.plainFile) return `${KEY_FILE_SETTING} must name a plain file, not a folder or a link. ${NOTHING_DONE}`;
  return null;
}

/** The key a file holds, or why the file is not a key file. */
export type KeyFileText = { status: "ok"; key: string } | { status: "refused"; reason: string };

/** The value with the pair of quotes around it taken off, when there is one. */
function withoutQuotes(value: string): string {
  return /^(["'])(.*)\1$/.exec(value)?.[2] ?? value;
}

/**
 * Reads a key file's text: one line, the key's own name and its value, with nothing but blank lines around it. Another
 * setting, a note, or the key without its name is refused, and so is a value that is not a Stripe secret key.
 */
export function keyFromFile(text: string): KeyFileText {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter((line) => line !== "");
  const start = `${STRIPE_KEY_ENV}=`;
  if (lines.length !== 1 || !lines[0].startsWith(start)) {
    return { status: "refused", reason: `The key file must hold one line and nothing else: ${start} with the key after it. ${NOTHING_DONE}` };
  }
  const key = withoutQuotes(lines[0].slice(start.length));
  if (classifyStripeKey(key).status === "refused") {
    return {
      status: "refused",
      reason: `What the key file holds is not a Stripe secret key. Copy the key again and write the file again. ${NOTHING_DONE}`,
    };
  }
  return { status: "ok", key };
}

/** What happens to the key file when a run has ended. */
export type KeyFileEnding = "delete" | "leave and say how" | "leave";

/**
 * A live key's file goes away once the catalogue is as expected: there is nothing more to run. After any other ending it is
 * left for the next run, and the founder is told how to delete it. A practice key's file is never touched.
 */
export function keyFileEnding(mode: StripeKeyMode, asExpected: boolean): KeyFileEnding {
  if (mode !== "live") return "leave";
  return asExpected ? "delete" : "leave and say how";
}

/**
 * A full path as it can be typed in a terminal: short from the home folder where it holds only plain letters, and otherwise
 * whole and in quotes, so a space or anything else in it can't turn the line into another command.
 */
export function typedPath(path: string, home: string | undefined): string {
  if (!/^[A-Za-z0-9._/-]+$/.test(path)) return `'${path.replace(/'/g, "'\\''")}'`;
  const folder = home === undefined || home === "" ? null : `${home.replace(/\/+$/, "")}/`;
  return folder !== null && path.startsWith(folder) ? `~/${path.slice(folder.length)}` : path;
}
