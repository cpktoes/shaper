/**
 * The pure parts of the saved-board limit's proof (Phase 28, D-18). `scripts/check-board-limits.ts` runs the app's own
 * statements against a real database; what it can be wrong about without one lives here and is tested on its own:
 * the account it invents, what it says about a race, and what it says about a failure.
 *
 * Nothing here imports anything, so nothing here can reach a database.
 */

/** Every row the check writes belongs to an account that starts like this, which no real account id does. */
export const CHECK_OWNER_PREFIX = "check-board-limits-";

/** How many times in a row each race is run. */
export const CHECK_ROUNDS = 5;

/** How many saves, or Make Private changes, are sent at the same moment. */
export const CHECK_TOGETHER = 8;

/** The account id the check invents for one run, from the random letters it is handed. */
export function inventedOwner(random: string): string {
  return `${CHECK_OWNER_PREFIX}${random}`;
}

/** Whether a race held: exactly `cap` writes landed. More means the limit was passed; fewer means one was lost. */
export function raceVerdict(landed: number, cap: number): { passed: boolean; line: string } {
  const counted = `${landed} landed and the limit was ${cap}`;
  if (landed > cap) return { passed: false, line: `${counted}: more got in than the limit allows` };
  if (landed < cap) return { passed: false, line: `${counted}: a write that should have landed did not` };
  return { passed: true, line: counted };
}

/** A surprise: the database did something the app does not expect. Its words are the check's own, never a driver's. */
export class CheckSurprise extends Error {}

/** A short plain word, such as an error's kind or a database's code. Anything else could hold a host, and is left out. */
const PLAIN_WORD = /^[A-Za-z0-9_]{1,40}$/;

/** An error's kind and code, never its message. */
function kindAndCode(error: unknown): string {
  const named = error instanceof Error ? error.name : typeof error;
  const kind = PLAIN_WORD.test(named) ? named : "error";
  const raw = typeof error === "object" && error !== null && "code" in error ? (error as { code: unknown }).code : undefined;
  const code = (typeof raw === "string" || typeof raw === "number") && PLAIN_WORD.test(String(raw)) ? String(raw) : null;
  const words = `${/^[aeiou]/i.test(kind) ? "an" : "a"} ${kind}`;
  return code === null ? words : `${words}, code ${code}`;
}

/**
 * A failure in words that never quote the database: a driver's own message can name the database's host, and the query
 * builder's wrapper quotes the statement and its parameters. So only the kind and the code are ever answered, with the
 * driver's kind and code from inside the wrapper when there is one.
 */
export function describeCheckFailure(error: unknown): string {
  if (error instanceof CheckSurprise) return error.message;
  const cause = error instanceof Error ? error.cause : undefined;
  if (cause instanceof Error) return `${kindAndCode(error)} (from ${kindAndCode(cause)})`;
  return kindAndCode(error);
}
