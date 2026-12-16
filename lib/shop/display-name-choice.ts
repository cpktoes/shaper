/**
 * The rules behind a shaper's one display name (Phase 21, D-36, D-38, D-40; UI-SPEC § K, "Amended 2026-12-12").
 *
 * D-38: two accounts can never show the same name. Names are compared by their key — every space taken out, then
 * lower-cased — so `Salt Line`, `SaltLine`, `salt line` and `S a l t L i n e` are one name (the founder's ruling of
 * 2026-12-14 after his live test, quick 261214-kh5: a space must never make a different name). That key must match the
 * expression of the unique index, which migration 0019 rebuilt under 0018's name
 * (`lower(regexp_replace(display_name, '[\s\u00a0]', '', 'g'))`), and on the real path the database is the one
 * authority: the save action writes and reads the index's answer, never this function. `displayNameKey` serves the
 * browser suite's stand-in and the tests. The index names the no-break space because a database's own `\s` may not cover
 * it; JavaScript's `\s` covers a few more Unicode spaces still, which never reach the database, because
 * `readDisplayNameInput` stores plain spaces only (review WR-03).
 *
 * D-40: "Shaper Assistant" belongs to the founder's own accounts. Its key is a separate, stricter fold — lower case, with
 * every space, dot, hyphen and underscore removed — so `Shaper-Assistant` and `the_shaper.assistant` are caught too. It is
 * one reserved name kept here, beside the key rule, and not on the blocked-word list (D-40 keeps the two apart).
 *
 * D-36: the dialog that asks for a name opens from the server's hand-off alone (`shouldAskDisplayName`).
 *
 * Pure: imports nothing, so a browser component can read it without bringing the word list or the server along.
 */

/** The unique index on the folded name, created by migration 0018 and rebuilt by 0019 under the same name (D-38). */
export const DISPLAY_NAME_KEY_INDEX = "user_preferences_display_name_key_idx";

/** D-38's key: every space taken out, then lower case — the index's own expression (quick 261214-kh5, migration 0019). */
export function displayNameKey(name: string): string {
  return name.replace(/\s/g, "").toLowerCase();
}

/** What the dialog needs to know from the community hand-off. */
export type DisplayNameAskState =
  | { kind: "signed-out" }
  | { kind: "signed-in"; nameRead: boolean; displayName: string | null; askedByServer?: boolean };

/**
 * D-36: ask only a signed-in shaper whose name was read without error and is not there. A failed read (`nameRead: false`)
 * never asks, because the dialog cannot be dismissed and a database hiccup must not trap a shaper behind it.
 *
 * Quick 261215-s5k: the one other thing that asks is the server itself. When it refuses a write that would put a board in
 * the Shop because the account has no name (`askedByServer`), the box opens whatever this tab thought it knew — a stale
 * tab, a failed read, a hand-off from another account. The server has the last word on whether a name exists, and the
 * box closes once a name is saved, which clears the ask.
 */
export function shouldAskDisplayName(state: DisplayNameAskState): boolean {
  if (state.kind !== "signed-in") return false;
  if (state.askedByServer === true) return true;
  return state.nameRead && state.displayName === null;
}

/** The Postgres code for a unique violation. */
const UNIQUE_VIOLATION = "23505";

/** How far down an error's `.cause` chain to look; drizzle wraps the driver's error once. */
const MAX_CAUSE_DEPTH = 5;

/**
 * True when a failed write was refused by D-38's index: somewhere in `error` or its `.cause` chain (at most five links,
 * safe against a cycle) is an object whose `code` is `23505` and whose `constraint` is the index — or names no constraint.
 *
 * Why a 23505 with no `constraint` still reads as taken: the upsert's only other unique key, `clerk_user_id`, is its own
 * conflict target, so it can never raise one. If the driver ever stops carrying `constraint`, a real clash still reads as
 * taken instead of retrying for ever behind a dialog that cannot be closed. A 23505 that names another constraint is not
 * this index's answer and reads as false. Never read from the message text.
 */
export function isDisplayNameTaken(error: unknown): boolean {
  const seen = new Set<unknown>();
  let link: unknown = error;
  for (let depth = 0; depth < MAX_CAUSE_DEPTH; depth += 1) {
    if (link === null || typeof link !== "object" || seen.has(link)) return false;
    seen.add(link);
    const record = link as { code?: unknown; constraint?: unknown; cause?: unknown };
    if (record.code === UNIQUE_VIOLATION) {
      const constraint = record.constraint;
      return constraint === undefined || constraint === null || constraint === "" || constraint === DISPLAY_NAME_KEY_INDEX;
    }
    link = record.cause;
  }
  return false;
}

/**
 * The browser suite's stand-in for D-38's index: a name's key is taken when it is not the session's own current key and
 * either a fixed stand-in name has it or another session holds it.
 */
export function standInNameIsTaken(input: {
  key: string;
  ownKey: string | null;
  fixedKeys: ReadonlySet<string>;
  holder: string | undefined;
  session: string;
}): boolean {
  if (input.key === input.ownKey) return false;
  if (input.fixedKeys.has(input.key)) return true;
  return input.holder !== undefined && input.holder !== input.session;
}

/** D-40: the reserved name, as its key. */
export const RESERVED_NAME_KEY = "shaperassistant";

/** D-40's key: lower case, with every whitespace character, dot, hyphen and underscore removed. */
export function reservedNameKey(name: string): string {
  return name.toLowerCase().replace(/[\s._-]/g, "");
}

/** D-40: true when the name holds "Shaper Assistant" in any spelling the key folds. */
export function isReservedName(name: string): boolean {
  return reservedNameKey(name).includes(RESERVED_NAME_KEY);
}

/** D-40: the one domain whose accounts may take the reserved name. Never a look-alike, never a subdomain. */
export const FOUNDER_EMAIL_DOMAIN = "shaperassistant.com";

/** D-40: true when the text after the email's LAST `@`, lower-cased, is exactly `FOUNDER_EMAIL_DOMAIN`. */
export function emailDomainAllowed(email: string): boolean {
  const at = email.lastIndexOf("@");
  if (at === -1) return false;
  return email.slice(at + 1).toLowerCase() === FOUNDER_EMAIL_DOMAIN;
}
