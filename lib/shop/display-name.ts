/**
 * The one reader of a typed display name (Phase 21, D-04, D-25; UI-SPEC § K, E14, E15): what a shaper types in App
 * Default Settings' COMMUNITY group, before anything reaches the database.
 *
 * - Anything but text is refused (`not-text`), and so is text holding a control character, which no keyboard types into
 *   a one-line field.
 * - The text is trimmed, and every run of spaces of any kind (a no-break space included) becomes one ASCII space. Nothing left is refused (`empty`): since D-36 (2026-12-12) every signed-in shaper has a display
 *   name, chosen once in the dialog that cannot be dismissed, so a name can be changed but never cleared — an empty name
 *   would put a board in the Shop with no maker, which the D-04 amendment rules out.
 * - More than 32 characters is refused (`too-long`); the field's own `maxLength` is a convenience, this is the rule.
 * - A name the blocked-word filter catches is refused (`blocked-name`), and the field says so in the house's one sentence.
 *
 * Server-only in practice: it imports the blocked-word filter, so only `app/actions/display-name.ts` imports it and
 * nothing under `components/` ever does (T-21-12, pinned by `display-name.test.ts`). The field reads the 32 from
 * `display-name-limit.ts`. Pure: no React, no browser API, no database.
 */
import { isBlockedName } from "./blocked-words";
import { DISPLAY_NAME_MAX } from "./display-name-limit";

export { DISPLAY_NAME_MAX };

export type DisplayNameInputResult =
  | { ok: true; name: string }
  | { ok: false; reason: "not-text" | "too-long" | "blocked-name" | "empty" };

const CONTROL_CHARACTER = /[\u0000-\u001f\u007f]/;

export function readDisplayNameInput(value: unknown): DisplayNameInputResult {
  if (typeof value !== "string") return { ok: false, reason: "not-text" };
  const trimmed = value.trim();
  if (trimmed === "") return { ok: false, reason: "empty" };
  if (CONTROL_CHARACTER.test(trimmed)) return { ok: false, reason: "not-text" };
  // Every run of spaces — a no-break space from Option-Space or a paste, an ideographic space, any Unicode space — becomes
  // one plain space BEFORE the length, blocked-word and reserved checks and before anything is stored, so names are stored
  // with plain spaces. They are compared with every space taken out (migration 0019, quick 261214-kh5, matching
  // `displayNameKey`), so a no-break space can never make a look-alike either way: `Chris K` typed with one is the same
  // name as `Chris K`, and as `ChrisK` (review WR-03).
  const name = trimmed.replace(/\s+/g, " ");
  if (name.length > DISPLAY_NAME_MAX) return { ok: false, reason: "too-long" };
  if (isBlockedName(name)) return { ok: false, reason: "blocked-name" };
  return { ok: true, name };
}
