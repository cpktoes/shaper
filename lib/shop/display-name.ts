/**
 * The one reader of a typed display name (Phase 21, D-04, D-25; UI-SPEC § K, E14, E15): what a shaper types in App
 * Default Settings' COMMUNITY group, before anything reaches the database.
 *
 * - Anything but text is refused (`not-text`), and so is text holding a control character, which no keyboard types into
 *   a one-line field.
 * - The text is trimmed. Nothing left means "no name": `{ ok: true, name: null }`, which clears the stored name, so the
 *   shaper's public boards show no credit (D-04's default).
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
  | { ok: true; name: string | null }
  | { ok: false; reason: "not-text" | "too-long" | "blocked-name" };

const CONTROL_CHARACTER = /[\u0000-\u001f\u007f]/;

export function readDisplayNameInput(value: unknown): DisplayNameInputResult {
  if (typeof value !== "string") return { ok: false, reason: "not-text" };
  const trimmed = value.trim();
  if (trimmed === "") return { ok: true, name: null };
  if (CONTROL_CHARACTER.test(trimmed)) return { ok: false, reason: "not-text" };
  if (trimmed.length > DISPLAY_NAME_MAX) return { ok: false, reason: "too-long" };
  if (isBlockedName(trimmed)) return { ok: false, reason: "blocked-name" };
  return { ok: true, name: trimmed };
}
