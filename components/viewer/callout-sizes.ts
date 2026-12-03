/**
 * The pinned callout sizes, in plain constants any module can read — React or not.
 *
 * Moved here, unchanged, out of `callout-primitives.tsx` (quick 261202-v6c, plan 03) so the printed order form's pure page
 * description can read the same sizes the live viewers pin their words to, without importing a React component file.
 * `callout-primitives.tsx` re-exports both, so every existing import keeps working.
 */

/**
 * Target on-screen sizes, in CSS pixels, for a viewer that pins its callout text.
 *
 * The board outline is geometry and must scale with the drawing — a template cannot fake
 * proportion. A dimension *label* is not geometry, it is UI, and should read the same
 * whether the drawing is large or small. Sizes in SVG user units cannot do that: what
 * lands on screen is `units x fitScale`, and each viewer has a different fit scale that
 * moves with window height. Measured at 1280x800 the same callout rendered 18.4px on the
 * outline, 23.9px on fins and 11.2px on the rail plots.
 *
 * `value` matches the data in the tables (`text-sm`), which is what the founder asked
 * these to equal; `name` sits a step below so a chip does not become the loudest thing on
 * the drawing. Both stay under the 18px screen title.
 */
export const CALLOUT_PX = { value: 14, name: 11, dim: 14, chipW: 104, chipH: 32 } as const;

/**
 * Estimated viewBox width of one character at the pinned 11px bold callout face (`CALLOUT_PX.name`
 * above), measured against "Domed Taper" (11 characters, 83 viewBox px at render scale 0.893, i.e.
 * about 74 px at scale 1) — roughly 6.7 viewBox px per character. Safe to use as an estimate at any
 * render scale: the face is pinned in *screen* px (`pinnedCalloutSizes`, below), so a label's
 * viewBox width shrinks as the plot renders larger, making this scale-1 calibration conservative
 * (over-wide, never under-wide) on bigger renders, such as the order form's third sheet at roughly
 * scale 2.3 — and conservative again for the rail plot's non-bold axis-tick face, which is narrower
 * than the bold callout face this was measured against.
 *
 * Lives here, not with any one caller, because both the rail plot's own axis-tick labels
 * (`components/rails/rail-section-plot.tsx`) and the mark-name callouts
 * (`components/rails/rail-callouts.ts`) draw the same pinned face and need the same estimate — one
 * shared constant, not a second copy that could drift (08-08).
 */
export const CALLOUT_CHAR_PX = 6.7;

/**
 * Floor on the fit scale used for pinning. Below this a pinned chip would outgrow even the
 * widened gutter above; in a window that short the drawing is small anyway, so letting the
 * callouts scale down with it is a better failure mode than clipping one. Derived from the
 * gutter budget: OUTLINE_CHIP_RIGHT_X - OUTLINE_VIEW_MIN_X, less a small margin, against
 * CALLOUT_PX.chipW.
 *
 * Moved here, unchanged, out of `callout-primitives.tsx` (quick 261202-v6c, plan 06) so the printed Rail Band Instructions page
 * can pin its mark names to the same size the RAILS screen does; `callout-primitives.tsx` re-exports it.
 */
export const MIN_PINNED_FIT_SCALE = 0.66;

/** Half-length of a `DimensionTick`'s 45-degree slash, in SVG user units (moved here, unchanged, with the constant above). */
export const CALLOUT_TICK_SIZE = 4;
