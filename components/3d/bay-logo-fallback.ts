/**
 * What the 3D bay does when a logo's picture fails to load (Phase 19 code review, IN-06). A stored picture always passed
 * the PNG header check, but a picture whose body will not decode used to leave the four wall planes invisible and
 * `data-bay-logos` never ready — a bare wall nobody designed. The rule, kept pure so it is tested without a drawing
 * context (it imports nothing, least of all three.js):
 *
 * - `ignore`: the scene is gone, or a newer hanging has begun — this picture's failure is no longer anyone's business,
 *   exactly as a late success is dropped (`generation`, research Pitfall 9);
 * - `founders`: the failed picture was the shaper's — hang the founder's two logos instead, through the same guard;
 * - `settle`: the failed picture was the founder's own — there is nothing left to fall back to, so count it as settled so
 *   the bay still reports its logos ready, and the wall stays bare.
 */

export type LogoLoadFailure = "ignore" | "founders" | "settle";

export function logoLoadFailure(input: {
  /** The scene has been disposed. */
  gone: boolean;
  /** This picture belongs to the hanging now current (not a newer one's predecessor). */
  current: boolean;
  /** This picture is a shaper's own (a brand logo), not one of the founder's two. */
  shapers: boolean;
}): LogoLoadFailure {
  if (input.gone || !input.current) return "ignore";
  return input.shapers ? "founders" : "settle";
}
