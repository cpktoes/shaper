/**
 * Which way the board's skin faces at a point of its wire lines, and whether that point lies in a hollow, for the
 * Community Board Shop preview's 3D drawing (quick 261212-w0v; the founder, 2026-12-13: "yes, add lines all the way down
 * too"). The drawing puts each piece of each line over the board's fill where the skin there faces the eye, so at level
 * the rings run all the way down the near rail; a channel's or a concave's pieces only from their own side.
 *
 * Built once per board in the background worker beside the surface (lib/shop/shop-wire.ts); the page's own bundle never
 * loads this module, so it may take the surface module's values.
 *
 * Pure (CLAUDE.md Rule 1): no React, browser or database import.
 */

import { SURFACE_FACE, type BoardSurface, type Vec3 } from "./board-surface";

/**
 * A point more than this far inside its section's outer hull, in millimetres, is in a hollow (a channel, a concave). At
 * this tolerance no flat-bottomed board has one; at 0.5 mm a concave's shallow edge let stray lines through at level
 * (measured at plan time).
 */
export const WIRE_HOLLOW_MM = 0.05;

/**
 * The facing at a point in the surface's own axes (before any centring): the skin's outward normal there, unit length,
 * and `hollow` — 0 on the section's outer hull, 1 in a hollow on the deck's side, −1 on the bottom's.
 */
export type FacingAt = (point: Vec3) => { normal: Vec3; hollow: -1 | 0 | 1 };

type YZ = [number, number];

/** The convex hull of a ring's points across the board (Andrew's monotone chain), collinear points dropped. */
function hull(points: { v: number; p: YZ }[]): { v: number; p: YZ }[] {
  const sorted = [...points].sort((a, b) => a.p[0] - b.p[0] || a.p[1] - b.p[1]);
  if (sorted.length < 3) return sorted;
  const cross = (o: YZ, a: YZ, b: YZ) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: typeof sorted) => {
    const out: typeof sorted = [];
    for (const q of list) {
      while (out.length >= 2 && cross(out[out.length - 2].p, out[out.length - 1].p, q.p) <= 0) out.pop();
      out.push(q);
    }
    out.pop();
    return out;
  };
  return [...half(sorted), ...half([...sorted].reverse())];
}

/** The square of the distance from (`py`, `pz`) to the segment from `a` to `b`. */
function toSegmentSquared(py: number, pz: number, a: YZ, b: YZ): number {
  const dy = b[0] - a[0];
  const dz = b[1] - a[1];
  const run = dy * dy + dz * dz;
  const t = run > 0 ? Math.max(0, Math.min(1, ((py - a[0]) * dy + (pz - a[1]) * dz) / run)) : 0;
  const ey = py - a[0] - t * dy;
  const ez = pz - a[1] - t * dz;
  return ey * ey + ez * ez;
}

/**
 * The board's facing, from its surface: each vertex's normal the area-weighted sum of the deck's and the bottom's faces
 * touching it (as the 3D screen's smooth shading sums them — a channel's wall would lean the normal at its top edge
 * sideways), or of every face touching it where neither does (a notch wall's or a cap's own vertex). A point takes the
 * nearest vertex of the surface's rings either side of it. A ring's hull is worked out the first time a vertex on it is
 * asked about, and kept.
 */
export function surfaceFacing(surface: Pick<BoardSurface, "positions" | "indices" | "faceKinds" | "rings">): FacingAt {
  const { positions, indices, faceKinds, rings } = surface;
  const vertexCount = positions.length / 3;
  const smooth = new Float64Array(3 * vertexCount);
  const every = new Float64Array(3 * vertexCount);
  for (let t = 0; t < indices.length / 3; t++) {
    const [a, b, c] = [indices[3 * t], indices[3 * t + 1], indices[3 * t + 2]];
    const u = [positions[3 * b] - positions[3 * a], positions[3 * b + 1] - positions[3 * a + 1], positions[3 * b + 2] - positions[3 * a + 2]];
    const w = [positions[3 * c] - positions[3 * a], positions[3 * c + 1] - positions[3 * a + 1], positions[3 * c + 2] - positions[3 * a + 2]];
    // Twice the area along the face's outward normal: the area weighting comes free.
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const faceOfSkin = faceKinds[t] === SURFACE_FACE.upper || faceKinds[t] === SURFACE_FACE.bottom;
    for (const v of [a, b, c]) {
      for (let k = 0; k < 3; k++) {
        every[3 * v + k] += n[k];
        if (faceOfSkin) smooth[3 * v + k] += n[k];
      }
    }
  }
  const normalOf = (v: number): Vec3 => {
    let n = [smooth[3 * v], smooth[3 * v + 1], smooth[3 * v + 2]];
    if (n[0] === 0 && n[1] === 0 && n[2] === 0) n = [every[3 * v], every[3 * v + 1], every[3 * v + 2]];
    const size = Math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]);
    return size > 0 ? [n[0] / size, n[1] / size, n[2] / size] : [0, 0, 0];
  };

  // Each ring's hull, worked out when first needed: the hull's own vertices, its edges, and the ring's mid-height.
  const hulls = new Map<number, { on: Set<number>; edges: [YZ, YZ][]; mid: number }>();
  const hullOf = (r: number) => {
    let found = hulls.get(r);
    if (!found) {
      const points: { v: number; p: YZ }[] = [];
      let [low, high] = [Infinity, -Infinity];
      for (const piece of rings[r].pieces) {
        for (let k = 0; k < piece.count; k++) {
          const v = piece.first + k;
          const p: YZ = [positions[3 * v + 1], positions[3 * v + 2]];
          points.push({ v, p });
          [low, high] = [Math.min(low, p[1]), Math.max(high, p[1])];
        }
      }
      const loop = hull(points);
      found = {
        on: new Set(loop.map((q) => q.v)),
        edges: loop.map((q, i): [YZ, YZ] => [q.p, loop[(i + 1) % loop.length].p]),
        mid: (low + high) / 2,
      };
      hulls.set(r, found);
    }
    return found;
  };
  // Each vertex's answer once worked out (2 for not yet): a long line's point and a ring's point often share one.
  const hollowKept = new Int8Array(vertexCount).fill(2);
  const tolerance = WIRE_HOLLOW_MM * WIRE_HOLLOW_MM;
  const hollowOf = (r: number, v: number): -1 | 0 | 1 => {
    const kept = hollowKept[v];
    if (kept !== 2) return kept as -1 | 0 | 1;
    const { on, edges, mid } = hullOf(r);
    let answer: -1 | 0 | 1 = 0;
    if (!on.has(v)) {
      const [py, pz] = [positions[3 * v + 1], positions[3 * v + 2]];
      let near = false;
      for (let i = 0; i < edges.length && !near; i++) near = toSegmentSquared(py, pz, edges[i][0], edges[i][1]) <= tolerance;
      if (!near) answer = pz >= mid ? 1 : -1;
    }
    hollowKept[v] = answer;
    return answer;
  };

  return (point) => {
    const x = point[0];
    // The first ring at or past the point's station.
    let [lo, hi] = [0, rings.length - 1];
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (rings[m].station < x) lo = m + 1;
      else hi = m;
    }
    const candidates =
      Math.abs(rings[lo].station - x) <= 1e-6 ? [lo] : lo > 0 && Math.abs(rings[lo - 1].station - x) <= 1e-6 ? [lo - 1] : [Math.max(0, lo - 1), lo];
    let best = -1;
    let bestRing = -1;
    let bestDistance = Infinity;
    for (const r of candidates) {
      for (const piece of rings[r].pieces) {
        for (let v = piece.first; v < piece.first + piece.count; v++) {
          const dx = positions[3 * v] - point[0];
          const dy = positions[3 * v + 1] - point[1];
          const dz = positions[3 * v + 2] - point[2];
          const d = dx * dx + dy * dy + dz * dz;
          if (d < bestDistance) {
            best = v;
            bestRing = r;
            bestDistance = d;
          }
        }
      }
    }
    if (best < 0) return { normal: [0, 0, 0], hollow: 0 };
    return { normal: normalOf(best), hollow: hollowOf(bestRing, best) };
  };
}
