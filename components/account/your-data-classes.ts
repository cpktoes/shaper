/**
 * The Your data page's own class strings (quick 261006-g4u), shared since quick 261103-k8o by its
 * three sections, so Import my designs draws exactly like Export my designs and Delete my account.
 *
 * The page once pinned the Daylight colours, because Clerk's panel was white in every app theme (D-05,
 * quick 261006-g4u). That was retired on 2026-12-15 (quick 261215-qip, the founder's ruling) once
 * Clerk's panel had begun to follow the page's colour scheme and turned its own dark grey in a dark
 * theme. Clerk now takes the app's own theme colours from app/globals.css, so the page draws in the
 * live theme colours too. Every button grows to a 44-dot row under a touch pointer (`coarse:min-h-11`).
 */
export const YOUR_DATA_CLASSES = Object.freeze({
  section: "flex flex-col gap-2 border-t border-surf-line-faint pt-4",
  title: "text-sm font-semibold text-surf-ink",
  body: "text-sm text-surf-ink-muted",
  buttonBase:
    "inline-flex min-h-9 items-center justify-center self-start rounded-md px-4 text-sm font-medium " +
    "transition-colors outline-none focus-visible:ring-2 focus-visible:ring-surf-accent-ink " +
    "focus-visible:ring-offset-2 focus-visible:ring-offset-surf-panel disabled:cursor-not-allowed disabled:opacity-60 coarse:min-h-11",
  /** The filled accent button (Export my designs, Import). */
  accentButton: "bg-surf-accent text-surf-on-accent hover:brightness-95",
  /** The outlined plain button (Keep my account, Choose a file…, Cancel). */
  outlinedButton:
    "border border-surf-ink text-surf-ink hover:bg-surf-well",
});
