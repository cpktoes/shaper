/**
 * How a lift and the rail share the foam: the one home of the rule (quick 261226-skr).
 *
 * A lift is the foam a vee, a belly, the Spiral Vee's vee, the Tri-Plane or a nose concave's Rail Roll takes off, more and
 * more on its way out to the rail. The rail is shaped after it, and a rail has a lower half of its own: under an ordinary
 * rail a short tuck, under a Symmetrical (50/50) rail a long roll that reaches inches in under the board.
 *
 * Until 2026-12-26 both came off in full: the lift thinned the rail, and the rail's own roll was then cut on top. On a
 * short tuck that is right. On a 50/50 rail the roll had already taken the very foam the belly takes, so it came off
 * twice, and a Longboard's 3/8" belly quoted 1.3 L too little.
 *
 * The founder, 2026-12-26 (D-01, D-02), shown the three ways side by side, chose "once, sanded", for "all of them": under a
 * Symmetrical rail the foam comes off once. At each spot the cut or the rail's own roll wins, whichever goes deeper,
 * because a planer cannot take foam that is already gone, and the faint edge where the two meet is sanded round.
 *
 * The litres, the 3D board, the files made from it and RAILS all read the rule here, so they can never drift apart.
 * Every height is in millimetres above the planed flat bottom. Pure: no React, browser or database import.
 */

/**
 * How much the edge between the cut and the roll is sanded: this share of the lift there, less toward the rail's
 * outermost point. A chosen amount, not a formula's: at 1 the log the founder measured fits worse, at 0 the edge is left.
 */
export const LIFT_SANDING = 0.5;

/**
 * The one test of where a lift counts once: a Symmetrical rail that is not a Hard Edge tail. A tail's Hard Edge is cut
 * with its own square tuck whatever its Symmetrical tick says.
 */
export function liftsCountOnce(symmetrical: boolean, hardEdge: boolean): boolean {
  return symmetrical && !hardEdge;
}

/** A point `h` above the planed bottom lifted by `f` of foam off (D-40, D-41), `apex` the height of the rail's outermost
 * point: the vee's or belly's rule — a point on the bottom by exactly `f`, the rail's lower run less the higher it
 * stands, the outermost point not at all; where `f` reaches `apex` the lift's own line. */
export function liftAdded(h: number, f: number, apex: number): number {
  if (f === 0) return h;
  if (!(apex > 0) || f >= apex) return Math.max(h, f);
  return h + f * (1 - Math.min(1, h / apex));
}

/** The higher of two undersides, the edge between them sanded round: the sanding reaches `reach` either side of where they
 * meet and takes at most a quarter of that there. */
function sandedHigher(one: number, other: number, reach: number): number {
  const higher = Math.max(one, other);
  const sanded = reach - Math.abs(one - other);
  return reach > 0 && sanded > 0 ? higher + (sanded * sanded) / (4 * reach) : higher;
}

/** How far the sanding reaches where the lift is `l` and the rail stands `h` high: gone where there is no lift, where there
 * is no roll, and at the rail's outermost point. */
function sandingReach(h: number, l: number, apex: number): number {
  if (!(apex > 0) || l >= apex || h >= apex || h <= 0 || l <= 0) return 0;
  return LIFT_SANDING * l * (1 - h / apex);
}

/**
 * The underside where the rail's own roll stands `h` high and the lift alone would stand `l` high: the higher of the two,
 * with the edge between them sanded round. The sanding reaches `LIFT_SANDING × l × (1 − h / apex)` either side of where
 * they meet. Where the lift or the roll reaches the outermost point's height, or there is no roll, the plain higher of
 * the two.
 */
export function liftOnce(h: number, l: number, apex: number): number {
  return sandedHigher(h, l, sandingReach(h, l, apex));
}

/**
 * The board's underside at a point of the finished rail `h` high, where the sections' cuts take off `sections` in all and
 * the lifts among them `l`, on a station `share` of whose rail is Symmetrical (0 to 1):
 *
 * - `share` 0, or no lift here: `liftAdded` itself, the rule of every other rail, the very same number.
 * - `share` 1: the lift counted once. With no concave here that is `liftOnce`. With one, the rail as that concave alone
 *   leaves it (`liftAdded`, as on any board) is weighed against the bottom as it was cut, lift and concave together: the
 *   higher of the two, sanded the same way. So the finished bottom never stands below the bottom that was cut, which
 *   would put foam back, and as a lift comes up from nothing it starts from the board there was.
 * - Between, where the board runs from one rail to the other: that much of the way from the one to the other.
 *
 * On the flat bottom itself (`h` 0) there is no roll to share the foam with, so every rail reads the cut's own depth.
 */
export function liftedUnderside(h: number, sections: number, l: number, apex: number, share: number): number {
  const added = liftAdded(h, sections, apex);
  if (!(share > 0) || l === 0 || h === 0) return added;
  const concave = Math.max(0, sections - l);
  const once = sandedHigher(liftAdded(h, concave, apex), sections, sandingReach(h, l, apex));
  return share >= 1 ? once : added + (once - added) * share;
}
