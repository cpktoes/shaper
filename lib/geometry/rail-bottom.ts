/**
 * The rail on the bottom it stands on (Phase 17, D-41 — the founder at 17-03's look: "This should represent the angle
 * in the bottom of the displayed rail in the viewer to represent the real rail shape, post bottom contouring … i.e.
 * contour before rail shaping"; and on 2026-11-11, "Always draw it": every concave is drawn too).
 *
 * A vee or a belly is cut before the rails are shaped. It lifts the bottom at the rail by the rail lift and lifts it
 * less toward the stringer, so the ordinary rail RAILS bands is thinner (`railsOnTheBottom` in `design.ts`) and the planed
 * bottom under it falls away toward the stringer at the cut's own angle. RAILS draws each rail in its own frame — x in
 * from the apex (0) toward the stringer, y up from the rail's bottom at its edge — so the rail itself stays exactly
 * where RAILS has always drawn it, and only the bottom inboard of it, and the marks that stand on that bottom, follow
 * the cut down. A concave is cut before the rails are shaped too, but it runs out to nothing at the rail: it lifts
 * nothing there, so the rail RAILS bands is the flat board's own, and the bottom inboard of it hollows UP toward the
 * stringer instead — the same frame, the fall above 0 rather than below.
 *
 * Every drawn point goes through one map, `railPointOnBottom`: a point is moved down by the bottom's fall at its own
 * distance in from the rail, scaled from all of it on the bottom (y = 0) to none of it on the deck (y = the rail's
 * thickness). So a bottom tuck sits ON the planed bottom (never above it, and on a concave's hollow, never below it),
 * the deck and everything on the apex's own column (where the fall is 0) stay put, and with no `bottom` nothing moves
 * at all. A mark outside a concave's reach (where the fall is 0) is the very same point.
 *
 * Channels are different (G-17-6, the founder's ruling of 2026-11-10: "channels are the last cut, made after the rail
 * is shaped"). The vee or belly is cut before the rail is shaped, so it moves the rail's drawing (`railPointOnBottom`);
 * the channels are cut after it, so they never go through that map. They are cut into the drawn bottom and into the
 * finished rail, straight up at each wall's own place (`channelCut`): wherever a channel's floor stands higher than the
 * rail it takes the rail up to it, under the tuck's curve too, and never above the deck. A section no vee or belly lifts
 * shows its channels the same way (the founder, 2026-11-11: "Show channels too"): its bottom has no lift, and the
 * channels are cut into whatever `across` it stands on — flat on a flat bottom, where every map here is the identity
 * and the rail is drawn exactly where it always was, or a concave's hollow ("Always draw it"), the channels' floors
 * held at the deck less the concave under them.
 *
 * A SYMMETRICAL (50/50) RAIL UNDER A LIFT stands the other way round (quick 261226-skr, the founder, 2026-12-26, D-03: it
 * is marked "from full 3\"", before the belly is cut). Its own lower half already takes the foam the belly takes, so the
 * bands are the full board's and stay on its flat bottom (y = 0), where a shaper rules them before the cut; only a
 * concave beside the lift moves them, by the map above. The bottom line is the cut itself, rising off that flat bottom
 * out toward the rail until it meets a band. And the finished rail's underside asks `rail-lift.ts` point by point, the
 * very rule the litres count: the cut or the roll, whichever goes deeper, the edge between them sanded. Such a section is
 * known by its `lifts`; every other section is drawn exactly as above.
 *
 * Pure: no React, browser or database import. A section with no `bottom` is never passed here by the plot.
 */

import type { Point2D } from "./board";
import type { FinishedRail, FinishedRailStep } from "./finished-rail";
import type { RailSectionBottom, RailSectionOutput, RailSegment, RailSegmentKey } from "./rail-bands";
import { liftedUnderside } from "./rail-lift";
import { inchesToMm, mm, type Mm } from "./units";

/** How finely the bottom is sampled across: every 1/8". A vee is straight; a belly's curve reads smooth at this. */
export const RAIL_BOTTOM_STEP: Mm = inchesToMm(1 / 8);

/** How far past a section's own plot edge the bottom is sampled, so a plot drawn on the three sections' shared axis
 * (whose left edge can sit further in than this section's own) still finds its bottom there. */
export const RAIL_BOTTOM_REACH: Mm = inchesToMm(6);

/** A straight run of the finished rail is drawn as this many pieces on the bottom, so it follows a belly's curve. */
export const RAIL_BOTTOM_LINE_PIECES = 24;

/** How finely the channels are sampled across, and the longest piece the finished rail is drawn in where a channel is
 * cut into it: every 1/64" (G-17-6). */
export const RAIL_CHANNEL_STEP: Mm = inchesToMm(1 / 64);

/** Either side of a wall the channels are read this close to it (millimetres): the floor at its deepest on one side,
 * the next channel's peak on the other. A pair closer than this in height is no wall at all. */
const WALL_GAP = 1e-6;

/** What the channels cut, as `design.ts` hands them over: the foam they take off this far in from the rail, and every
 * wall's distance in from the rail (both sides of the stringer). */
export interface RailSectionChannels {
  cutIn: (inFromRail: Mm) => Mm;
  wallsIn: readonly Mm[];
}

/**
 * One section's bottom: the rail lift there, and the bottom across from `RAIL_BOTTOM_REACH` inboard of the plot's own
 * left edge out to the apex, from `liftIn` — the foam the vees, bellies and concaves take off this far in from the
 * rail (`design.ts` reads it off `sectionsFoamOff`, D-05; a concave's is above the lift, so its `across` stands above
 * 0). With `channels`, the channels' cut over the same reach (`channelCut`): a sample every 1/64" and two at every
 * wall, so each wall stands straight up at its own place — and held so that no channel's floor stands above the
 * section's deck (`boardThickness`), on a concave's hollow too. With `liftsIn` (a Symmetrical section with a lift) the
 * bottom is measured from the full board's flat bottom instead, and carries what the lifts take of it (`lifts`).
 */
export function railSectionBottom(
  output: RailSectionOutput,
  lift: Mm,
  liftIn: (inFromRail: Mm) => Mm,
  channels?: RailSectionChannels,
  liftsIn?: (inFromRail: Mm) => Mm,
): RailSectionBottom {
  const reach = -output.bounds.xAxisMin + RAIL_BOTTOM_REACH;
  const count = Math.ceil(reach / RAIL_BOTTOM_STEP);
  const from = liftsIn ? 0 : lift;
  const across: Point2D[] = [];
  const lifts: Point2D[] = [];
  const sample = (inFromRail: Mm) => {
    across.push({ x: mm(-inFromRail), y: mm(liftIn(inFromRail) - from) });
    if (liftsIn) lifts.push({ x: mm(-inFromRail), y: liftsIn(inFromRail) });
  };
  // A vee turns at the stringer, so a Symmetrical section, whose finished rail is held to the litres', reads it there too.
  const { stringer } = output;
  for (let k = count; k >= 1; k--) {
    const inFromRail = mm((reach * k) / count);
    if (liftsIn && stringer !== undefined && stringer > inFromRail && stringer < (reach * (k + 1)) / count) sample(stringer);
    sample(inFromRail);
  }
  across.push({ x: mm(0), y: mm(lift - from) });
  if (liftsIn) lifts.push({ x: mm(0), y: liftsIn(mm(0)) });
  const bottom: RailSectionBottom = liftsIn ? { lift, across, lifts } : { lift, across };
  if (!channels) return bottom;
  const deck = output.boardThickness;
  const channelCut = railChannelCut(reach, channels, (x, v) => Math.min(v, deck - readAcross(across, mm(x))));
  return channelCut ? { ...bottom, channelCut } : bottom;
}

/** The channels' cut over `reach` in from the rail, x ascending to the apex — or undefined when it is 0 everywhere.
 * `hold` keeps a value at `x` from taking the floor above the deck. */
function railChannelCut(
  reach: number,
  { cutIn, wallsIn }: RailSectionChannels,
  hold: (x: number, v: number) => number,
): Point2D[] | undefined {
  // Read `inFromRail` in from the rail, held against the deck at `x` (where the point is drawn).
  const read = (inFromRail: number, x = -inFromRail) => {
    const v = cutIn(mm(inFromRail));
    return Number.isFinite(v) ? hold(x, v) : 0;
  };
  const walls = [...new Set(wallsIn.filter((p) => Number.isFinite(p) && p > 0 && p < reach))].sort((a, b) => b - a);
  const count = Math.ceil(reach / RAIL_CHANNEL_STEP);
  const cut: Point2D[] = [];
  let w = 0;
  // In from the rail, from the reach out to the apex: x = −inFromRail ascends. Each wall goes in before the first sample
  // outboard of it; a sample within the gap of a wall is left out (the wall's own two points stand there).
  for (let k = count; k >= 0; k--) {
    const inFromRail = (reach * k) / count;
    while (w < walls.length && walls[w] > inFromRail - WALL_GAP) {
      const p = walls[w++];
      // In x order: the side further in from the rail first (on this side of the stringer, the channel's deep floor),
      // then the side nearer the rail.
      const left = read(p + WALL_GAP, -p);
      const right = read(p - WALL_GAP, -p);
      if (Math.abs(left - right) > WALL_GAP) cut.push({ x: mm(-p), y: mm(left) }, { x: mm(-p), y: mm(right) });
    }
    if (walls.some((p) => Math.abs(p - inFromRail) <= WALL_GAP)) continue;
    cut.push({ x: mm(-inFromRail), y: mm(read(inFromRail)) });
  }
  return cut.some((p) => p.y !== 0) ? cut : undefined;
}

/** How far the planed bottom stands below the rail's own bottom at `x` (negative under a vee or a belly), read
 * straight between the samples and held at the end sample beyond them. On a Symmetrical section with a lift, how far the
 * cut stands above the full board's flat bottom. */
export function railBottomFall(bottom: RailSectionBottom, x: Mm): Mm {
  return readAcross(bottom.across, x);
}

/** A line of points, x ascending, read at `x`: straight between points, held at the ends beyond them, and at a wall's
 * own x (two points at one x) its first — inboard — value. */
function readAcross(points: readonly Point2D[], x: Mm): Mm {
  if (x <= points[0].x) return points[0].y;
  const last = points[points.length - 1];
  if (x >= last.x) return last.y;
  let lo = 0;
  let hi = points.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (points[mid].x < x) lo = mid;
    else hi = mid;
  }
  const a = points[lo];
  const b = points[hi];
  if (b.x === x) return b.y;
  const t = (x - a.x) / (b.x - a.x);
  return mm(a.y + (b.y - a.y) * t);
}

/** How far the channels take the bottom up above the planed bottom at `x` — 0 with no channels. */
function railChannelDepth(bottom: RailSectionBottom, x: Mm): Mm {
  return bottom.channelCut ? readAcross(bottom.channelCut, x) : mm(0);
}

/** How far the lifts alone take the bottom up at `x` on a Symmetrical section — 0 on every other. */
function railLiftsAt(bottom: RailSectionBottom, x: Mm): Mm {
  return bottom.lifts ? readAcross(bottom.lifts, x) : mm(0);
}

/** The drawn bottom's height at `x`: the vee's or belly's fall, plus the channels cut into it. */
export function railDrawnBottom(bottom: RailSectionBottom, x: Mm): Mm {
  return mm(railBottomFall(bottom, x) + railChannelDepth(bottom, x));
}

/**
 * A point of the rail's drawing, moved onto the bottom it stands on: down by the bottom's fall at its own x, all of it
 * on the bottom (y = 0), none of it at `thickness` (the deck), in proportion between. On a Symmetrical section with a lift
 * the marks stand on the bottom before the cut, so only a concave's part of it moves them.
 */
export function railPointOnBottom(bottom: RailSectionBottom, thickness: Mm, p: Point2D): Point2D {
  const fall = railBottomFall(bottom, p.x) - railLiftsAt(bottom, p.x);
  if (fall === 0) return p;
  const share = thickness > 0 ? 1 - p.y / thickness : 1;
  return { x: p.x, y: mm(p.y + fall * share) };
}

/** The planed bottom as a drawn line from `from` to `to` (both x, `from` the further inboard): the two ends and every
 * sample between them — with channels, the channels' own points too, each wall two points at its own x. */
export function railBottomLine(bottom: RailSectionBottom, from: Mm, to: Mm): Point2D[] {
  const cut = bottom.channelCut;
  if (!cut) {
    const line: Point2D[] = [{ x: from, y: railBottomFall(bottom, from) }];
    for (const p of bottom.across) if (p.x > from && p.x < to) line.push(p);
    line.push({ x: to, y: railBottomFall(bottom, to) });
    return line;
  }
  const between: Point2D[] = [];
  const cutXs = new Set<number>();
  for (const p of cut) {
    if (p.x > from && p.x < to) {
      between.push({ x: p.x, y: mm(railBottomFall(bottom, p.x) + p.y) });
      cutXs.add(p.x);
    }
  }
  for (const p of bottom.across) {
    if (p.x > from && p.x < to && !cutXs.has(p.x)) between.push({ x: p.x, y: mm(p.y + railChannelDepth(bottom, p.x)) });
  }
  // Stable: a wall's two points keep their order.
  between.sort((a, b) => a.x - b.x);
  return [{ x: from, y: railDrawnBottom(bottom, from) }, ...between, { x: to, y: railDrawnBottom(bottom, to) }];
}

/**
 * The planed bottom's drawn line from `from` to `to`, carried on under the tuck band where a channel reaches the last
 * bottom mark (the founder, 2026-11-14: "Carry the line under the tuck"). Without channels, or where the drawn bottom
 * at `to` stands no higher than the band's foot, this is `railBottomLine` exactly. Otherwise the channel's floor at the
 * last mark stands above the planed bottom the band rises from, and the line would end in the air; so it goes on
 * outboard along the drawn bottom — the channels' own points, walls and all — until it meets the band (the straight
 * line from `bandFoot`, the band's point at `to`, to `bandTop`, both already on the bottom), and ends at the meeting
 * point exactly. Should the floor stand above the whole band (no stock board does), the line ends under the band's top.
 */
export function railBottomLineToBand(bottom: RailSectionBottom, from: Mm, to: Mm, bandFoot: Point2D, bandTop: Point2D): Point2D[] {
  const line = railBottomLine(bottom, from, to);
  if (!bottom.channelCut || bandTop.x <= to) return line;
  const bandY = (x: number) => bandFoot.y + ((bandTop.y - bandFoot.y) * (x - bandFoot.x)) / (bandTop.x - bandFoot.x);
  const end = line[line.length - 1];
  if (end.y <= bandY(end.x) + 1e-9) return line;
  const onward = railBottomLine(bottom, to, bandTop.x);
  let prev = onward[0];
  for (let k = 1; k < onward.length; k++) {
    const p = onward[k];
    const gapPrev = prev.y - bandY(prev.x);
    const gap = p.y - bandY(p.x);
    if (gap <= 1e-9) {
      // The crossing lies on the piece from `prev` to `p` (a wall's two points share an x: the crossing is the wall).
      const t = p.x === prev.x ? 1 : gapPrev / (gapPrev - gap);
      const x = mm(prev.x + (p.x - prev.x) * t);
      line.push({ x, y: mm(bandY(x)) });
      return line;
    }
    line.push(p);
    prev = p;
  }
  return line;
}

/** The bands that take foam off, and the board's thickness line: whichever of them the cut meets first ends its line. */
const TUCK_BANDS: ReadonlySet<RailSegmentKey> = new Set<RailSegmentKey>(["tuck1", "tuck2"]);
const DECK_BANDS: ReadonlySet<RailSegmentKey> = new Set<RailSegmentKey>(["band1", "band2", "domedBand", "boardConn"]);

/**
 * The bottom line to draw for a section, in the section's millimetres, or null where the plain straight connector is
 * drawn (a section whose bottom is flat there). The one line RAILS' plot and the printed plot both draw.
 *
 * - On every section but a Symmetrical one with a lift: the planed bottom out to the last bottom mark, carried on under the
 *   tuck band where a channel reaches that mark (`railBottomLineToBand`).
 * - On a Symmetrical section with a lift (D-03): the cut itself, rising off the flat bottom the marks stand on, out to the
 *   last bottom mark and on until it meets the highest tuck band standing over it, and ending there. Where the board is so
 *   thin that the cut reaches the deck's bands first, it ends on them; where it meets no band at all, at the rail's edge.
 */
export function railBottomDrawn(output: RailSectionOutput): Point2D[] | null {
  const { bottom, segments, boardThickness } = output;
  const conn = segments.find((seg) => seg.key === "bottomConn");
  if (!bottom || !conn) return null;
  const on = (p: Point2D) => railPointOnBottom(bottom, boardThickness, p);
  if (bottom.lifts) return cutLineToBand(bottom, conn, segments, on);
  // The tuck band that rises from the last bottom mark (Tuck 1 on a single tuck, Tuck 2 otherwise; none on a Hard Edge).
  const band = segments.find((seg) => TUCK_BANDS.has(seg.key) && seg.p2.x === conn.p2.x && seg.p2.y === conn.p2.y);
  const foot = on(conn.p2);
  return railBottomLineToBand(bottom, conn.p1.x, conn.p2.x, foot, band ? on(band.p1) : foot);
}

/** The cut's line on a Symmetrical section with a lift, from the stringer's side out to the first band it meets. */
function cutLineToBand(
  bottom: RailSectionBottom,
  conn: RailSegment,
  segments: readonly RailSegment[],
  on: (p: Point2D) => Point2D,
): Point2D[] {
  const last = conn.p2.x;
  const line = railBottomLine(bottom, conn.p1.x, last);
  // No higher than the band's own foot: the line ends at the last bottom mark, as it does on a flat board.
  if (line[line.length - 1].y <= on(conn.p2).y + 1e-9) return line;
  const bands = segments
    .filter((seg) => TUCK_BANDS.has(seg.key) || DECK_BANDS.has(seg.key))
    .map((seg) => {
      const [a, b] = [on(seg.p1), on(seg.p2)].sort((p, q) => p.x - q.x);
      const y = (x: number) => a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x);
      // above 0 while the line has not met it: over a tuck band, under a deck band
      const side = DECK_BANDS.has(seg.key) ? -1 : 1;
      return { from: a.x, to: b.x, y, gap: (p: { x: number; y: number }) => side * (p.y - y(p.x)) };
    });
  const onward = railBottomLine(bottom, last, mm(0));
  let prev = onward[0];
  for (const p of onward.slice(1)) {
    let met: Point2D | null = null;
    for (const band of bands) {
      if (p.x < band.from || prev.x > band.to) continue;
      // The piece from `prev` to `p`, held to the band's own reach (a wall's two points share an x).
      const at = (x: number) => (p.x === prev.x ? p : { x: mm(x), y: mm(prev.y + ((p.y - prev.y) * (x - prev.x)) / (p.x - prev.x)) });
      const start = at(Math.max(prev.x, band.from));
      const end = at(Math.min(p.x, band.to));
      if (band.gap(end) > 1e-9) continue;
      const before = p.x === prev.x ? band.gap(prev) : band.gap(start);
      const t = before <= 0 ? 0 : before / (before - band.gap(end));
      const x = mm(start.x + (end.x - start.x) * t);
      if (!met || x < met.x) met = { x, y: mm(band.y(x)) };
    }
    if (met) return [...line, met];
    line.push(p);
    prev = p;
  }
  return line;
}

/** The lowest the bottom falls anywhere from `from` out to the apex — 0 when it never falls below the rail's own
 * bottom — so a plot can make room for it. */
export function railBottomLowest(bottom: RailSectionBottom, from: Mm): Mm {
  let lowest = Math.min(0, railBottomFall(bottom, from));
  for (const p of bottom.across) if (p.x >= from) lowest = Math.min(lowest, p.y);
  return mm(lowest);
}

/**
 * The finished rail standing on the bottom: every point through `railPointOnBottom`, and every straight run cut into
 * `RAIL_BOTTOM_LINE_PIECES` so the flat along the bottom follows the cut rather than cutting across it. Its curves
 * keep their own steps, their control points moved by the same map (the map is all but straight over a blend's few
 * millimetres).
 *
 * Then the channels, cut last (G-17-6): every run of the underside that a channel reaches — a straight run or a curve
 * of the tuck — is drawn in pieces no longer than 1/64" across, put at the channels' own points, each raised to the
 * channel's floor wherever the floor stands above the rail (never above the deck), and at every wall it crosses two
 * points at the wall's own x — walking toward the stringer, the outboard (shallow) one first, then the deep one — so
 * the wall stands straight up. Everything above the underside, and every run no channel reaches, is drawn exactly as
 * without channels.
 *
 * On a Symmetrical section with a lift, `finishedRailLiftedOnce`.
 */
export function finishedRailOnBottom(rail: FinishedRail, bottom: RailSectionBottom, thickness: Mm): FinishedRail {
  if (bottom.lifts) return finishedRailLiftedOnce(rail, bottom, thickness);
  const on = (p: Point2D) => railPointOnBottom(bottom, thickness, p);
  const span = channelSpan(bottom);
  const underside = span ? undersideFrom(rail) : rail.steps.length;
  const steps: FinishedRailStep[] = [];
  let at = rail.start;
  let pen = on(rail.start);
  const lineTo = (to: Point2D) => {
    if (to.x === pen.x && to.y === pen.y) return;
    steps.push({ kind: "line", to });
    pen = to;
  };
  rail.steps.forEach((step, index) => {
    const run = span && index >= underside ? runOf(at, step, on) : null;
    if (run && overlaps(run.xs, span!)) {
      for (const p of channelPieces(bottom, run, thickness)) lineTo(p);
    } else if (step.kind === "line") {
      for (let k = 1; k <= RAIL_BOTTOM_LINE_PIECES; k++) {
        const t = k / RAIL_BOTTOM_LINE_PIECES;
        const to = on({ x: mm(at.x + (step.to.x - at.x) * t), y: mm(at.y + (step.to.y - at.y) * t) });
        steps.push({ kind: "line", to });
        pen = to;
      }
    } else if (step.kind === "quad") {
      const to = on(step.to);
      steps.push({ kind: "quad", control: on(step.control), to });
      pen = to;
    } else {
      const to = on(step.to);
      steps.push({ kind: "cubic", c1: on(step.c1), c2: on(step.c2), to });
      pen = to;
    }
    at = step.to;
  });
  return { start: on(rail.start), steps, samples: rail.samples.map(on), chain: rail.chain.map(on) };
}

/**
 * The finished rail of a Symmetrical section with a lift (quick 261226-skr, D-01, D-03): the very rail the litres count.
 * The deck side is the flat board's own, as no cut in the bottom moves a deck. The underside goes point by point through `liftedUnderside`, the litres' own
 * rule, in pieces no longer than 1/64" (the higher of two shapes cannot be followed by a curve's guide points), and the
 * channels are then cut up into it as on every other section. Where a cut reaches the deck before the rail's edge, on a
 * very thin board, the foam ends there in one point, deck and bottom both, as `bottomedHalfSection` ends the litres'.
 */
function finishedRailLiftedOnce(rail: FinishedRail, bottom: RailSectionBottom, thickness: Mm): FinishedRail {
  const first = undersideFrom(rail);
  const outermost = rail.steps[first - 1].to;
  const under = (p: Point2D): Point2D => {
    const y = liftedUnderside(p.y, railBottomFall(bottom, p.x), railLiftsAt(bottom, p.x), outermost.y, 1);
    return y === p.y ? p : { x: p.x, y: mm(y) };
  };
  const deckLine: Point2D[] = [rail.start];
  const bottomLine: Point2D[] = [];
  let at = rail.start;
  rail.steps.forEach((step, index) => {
    const flat = runOf(at, step, (p) => p);
    if (index < first) {
      for (const t of flat.ts.slice(1)) deckLine.push(flat.at(t));
    } else {
      const ts = flat.straight ? pieces(Math.hypot(step.to.x - at.x, step.to.y - at.y)) : flat.ts;
      const run: Run = { ...flat, at: (t) => under(flat.at(t)), ts };
      const points = bottom.channelCut ? channelPieces(bottom, run, thickness) : ts.map(run.at);
      bottomLine.push(...(bottomLine.length > 0 ? points.slice(1) : points));
    }
    at = step.to;
  });
  const end = foamEnd(deckLine, bottomLine);
  const steps = end
    ? [...deckLine.filter((p, k) => k > 0 && p.x < end.x), end, ...bottomLine.slice(end.from)].map((to): FinishedRailStep => ({ kind: "line", to }))
    : [...rail.steps.slice(0, first), ...bottomLine.slice(1).map((to): FinishedRailStep => ({ kind: "line", to }))];
  return { start: rail.start, steps, samples: rail.samples, chain: rail.chain };
}

/** Where along 0 to 1 a straight run of this length is sampled, so that no piece is longer than `RAIL_CHANNEL_STEP`. */
function pieces(length: number): number[] {
  const n = Math.max(1, Math.ceil(length / RAIL_CHANNEL_STEP));
  return Array.from({ length: n + 1 }, (_, k) => k / n);
}

/**
 * Where the foam ends on a board so thin that the lifted underside reaches the deck before the rail's edge: walked out
 * from the stringer, the first place the two meet, found by halving. `from` is the first underside point inboard of it.
 * Null on every board whose rail keeps its edge.
 */
function foamEnd(deckLine: readonly Point2D[], bottomLine: readonly Point2D[]): (Point2D & { from: number }) | null {
  const deckAt = (x: number) => readAcross(deckLine, mm(x));
  for (let k = bottomLine.length - 2; k >= 0; k--) {
    const inner = bottomLine[k + 1];
    const outer = bottomLine[k];
    // At the rail's outermost point (index 0) deck and underside meet on every board: that is no end before the edge.
    if (outer.y - deckAt(outer.x) <= 1e-9) continue;
    let inside = 0;
    let outside = 1;
    for (let i = 0; i < 48; i++) {
      const mid = (inside + outside) / 2;
      const y = inner.y + (outer.y - inner.y) * mid;
      if (y < deckAt(inner.x + (outer.x - inner.x) * mid)) inside = mid;
      else outside = mid;
    }
    const x = mm(inner.x + (outer.x - inner.x) * outside);
    return { x, y: mm(deckAt(x)), from: k + 1 };
  }
  return null;
}

/** One step of the rail as a run, standing on the bottom exactly as it is drawn without channels: where it is at `t`
 * (0 at its start, 1 at its end), the x of every point that shapes it (its ends and guide points), and the `t`s it is
 * sampled at — a straight run its two ends, a curve finely enough that no piece between two samples is longer than
 * `RAIL_CHANNEL_STEP` across or along. */
interface Run {
  at: (t: number) => Point2D;
  xs: number[];
  ts: number[];
  straight: boolean;
}

function runOf(start: Point2D, step: FinishedRailStep, on: (p: Point2D) => Point2D): Run {
  if (step.kind === "line") {
    // A straight run's every point moved by the map, as its 24 pieces are without channels.
    const b = step.to;
    return {
      at: (t) => on(t === 1 ? b : { x: mm(start.x + (b.x - start.x) * t), y: mm(start.y + (b.y - start.y) * t) }),
      xs: [start.x, b.x],
      ts: [0, 1],
      straight: true,
    };
  }
  // A curve drawn through its moved guide points, as it is without channels.
  const a = on(start);
  const guide = step.kind === "quad" ? [a, on(step.control), on(step.to)] : [a, on(step.c1), on(step.c2), on(step.to)];
  const at =
    guide.length === 3
      ? (t: number) => {
          const u = 1 - t;
          const [p0, p1, p2] = guide;
          return { x: mm(u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x), y: mm(u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y) };
        }
      : (t: number) => {
          const u = 1 - t;
          const [p0, p1, p2, p3] = guide;
          return {
            x: mm(u ** 3 * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t ** 3 * p3.x),
            y: mm(u ** 3 * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t ** 3 * p3.y),
          };
        };
  // The curve is never longer, nor wider across, than the line through its guide points.
  let length = 0;
  for (let i = 1; i < guide.length; i++) length += Math.hypot(guide[i].x - guide[i - 1].x, guide[i].y - guide[i - 1].y);
  const n = Math.max(8, Math.ceil(length / RAIL_CHANNEL_STEP));
  return { at, xs: guide.map((p) => p.x), ts: Array.from({ length: n + 1 }, (_, k) => k / n), straight: false };
}

function overlaps(xs: number[], [lo, hi]: [number, number]): boolean {
  return Math.max(...xs) >= lo && Math.min(...xs) <= hi;
}

/** The `t` between `t0` and `t1` where the run stands at `x` (which lies between the two): exact on a straight run, by
 * halving on a curve (its x runs one way between two of its fine samples). */
function tAt(run: Run, x: number, t0: number, t1: number): number {
  const x0 = run.at(t0).x;
  const x1 = run.at(t1).x;
  if (run.straight) return t0 + ((x - x0) / (x1 - x0)) * (t1 - t0);
  let lo = t0;
  let hi = t1;
  const rising = x1 > x0;
  for (let k = 0; k < 52; k++) {
    const mid = (lo + hi) / 2;
    if (run.at(mid).x < x === rising) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/**
 * A run of the rail cut by the channels: the channels' own points put in between its samples, every point raised to
 * the channel's floor where that stands higher (and held at the deck), and a wall crossed drawn as two points at its
 * x, in the order the run walks.
 */
function channelPieces(bottom: RailSectionBottom, run: Run, thickness: Mm): Point2D[] {
  const cut = bottom.channelCut!;
  const raised = (p: Point2D, depth: number): Point2D => {
    const floor = Math.min(railBottomFall(bottom, p.x) + depth, thickness);
    return floor > p.y ? { x: p.x, y: mm(floor) } : p;
  };
  const first = run.at(run.ts[0]);
  const out: Point2D[] = [raised(first, railChannelDepth(bottom, first.x))];
  for (let i = 1; i < run.ts.length; i++) {
    const t0 = run.ts[i - 1];
    const t1 = run.ts[i];
    const a = run.at(t0);
    const b = run.at(t1);
    const lo = Math.min(a.x, b.x);
    const hi = Math.max(a.x, b.x);
    const inside = cut.filter((p) => p.x > lo && p.x < hi);
    if (b.x < a.x) inside.reverse();
    for (const p of inside) out.push(raised({ ...run.at(tAt(run, p.x, t0, t1)), x: p.x }, p.y));
    out.push(raised(b, railChannelDepth(bottom, b.x)));
  }
  return out;
}

/** Where the channels cut anything, as [lowest x, highest x] — from the point before the first that is not 0 to the
 * point after the last — or null when they cut nothing. */
function channelSpan(bottom: RailSectionBottom): [number, number] | null {
  const cut = bottom.channelCut;
  if (!cut) return null;
  const first = cut.findIndex((p) => p.y !== 0);
  if (first < 0) return null;
  let last = cut.length - 1;
  while (cut[last].y === 0) last--;
  return [cut[Math.max(0, first - 1)].x, cut[Math.min(cut.length - 1, last + 1)].x];
}

/** The index of the first underside step: the one after the step that ends at the curve's largest x (the apex). */
function undersideFrom(rail: FinishedRail): number {
  let best = 0;
  rail.steps.forEach((step, index) => {
    if (step.to.x > rail.steps[best].to.x) best = index;
  });
  return best + 1;
}
