/**
 * The longest display name a shaper can keep (Phase 21, D-04; UI-SPEC § K, E15): 32 characters. `Shaped by ` and 32 W's
 * is 422.8 dots at 14/400, two lines in the preview at 352 and one at 760; a longer name would push the header to three.
 *
 * In its own file, with nothing brought in, so the settings field can read the number without pulling `display-name.ts`
 * — and through it the blocked-word list — into the browser (T-21-12). `display-name.ts` re-exports it.
 */
export const DISPLAY_NAME_MAX = 32;
