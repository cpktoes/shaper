/**
 * How a column of boxes shares its height — the way today's sheet's column does (a flexbox).
 *
 * Some boxes take their own natural height (a `fixed` part). The rest share what is left in proportion to their `grow`
 * figures, and none is ever made shorter than its own content (`minMm`): a box held at its content height is taken out of
 * the sharing and the others split what remains, round after round, until nothing is short. This is exactly the browser's
 * own rule, so a page built with it divides its height the same way today's page does.
 *
 * A page feeds this the heights of what its boxes hold, and gets back the heights its boxes take. Pure: no React, no browser.
 */

export type ColumnPart =
  /** Takes exactly `heightMm`. */
  | { kind: "fixed"; heightMm: number }
  /**
   * Takes a share of the free height by `grow`, but never less than `minMm` (its own content's height; 0 when it has none).
   * `baseMm` is the height its own outline takes before any sharing (a box's top and bottom border: a browser's `flex: 1`
   * starts every box from zero content, so a bordered box keeps its borders and the rest is shared) — 0 for a part with none.
   */
  | { kind: "grow"; grow: number; minMm: number; baseMm?: number };

/**
 * The height each part takes, top to bottom, in a column `heightMm` tall with `gapMm` between neighbours. The heights and
 * the gaps add up to `heightMm` unless the fixed parts and the floors alone are already taller (then every growing part takes
 * its floor, and the column overruns — the caller can see that by summing).
 */
export function shareColumn(heightMm: number, gapMm: number, parts: readonly ColumnPart[]): number[] {
  const free = heightMm - gapMm * Math.max(0, parts.length - 1) - parts.reduce((sum, p) => sum + (p.kind === "fixed" ? p.heightMm : 0), 0);
  const result: number[] = parts.map((p) => (p.kind === "fixed" ? p.heightMm : 0));
  // Parts still sharing; a part leaves this set when the share it would get is below its floor.
  let sharing = parts.map((p, i) => (p.kind === "grow" ? i : -1)).filter((i) => i >= 0);
  let remaining = free;
  for (;;) {
    const total = sharing.reduce((sum, i) => sum + (parts[i] as Extract<ColumnPart, { kind: "grow" }>).grow, 0);
    if (sharing.length === 0 || total <= 0) break;
    // What is left after every sharing part has taken its own outline is split by `grow`; each part keeps its outline too.
    const bases = sharing.map((i) => (parts[i] as Extract<ColumnPart, { kind: "grow" }>).baseMm ?? 0);
    const spare = remaining - bases.reduce((sum, b) => sum + b, 0);
    const shares = sharing.map((i, k) => bases[k] + (spare * (parts[i] as Extract<ColumnPart, { kind: "grow" }>).grow) / total);
    const short = sharing.filter((i, k) => shares[k] < (parts[i] as Extract<ColumnPart, { kind: "grow" }>).minMm);
    if (short.length === 0) {
      sharing.forEach((i, k) => {
        result[i] = shares[k];
      });
      break;
    }
    // Held at its floor, a part leaves the sharing and what it keeps comes out of what is left.
    for (const i of short) {
      const floor = (parts[i] as Extract<ColumnPart, { kind: "grow" }>).minMm;
      result[i] = floor;
      remaining -= floor;
    }
    sharing = sharing.filter((i) => !short.includes(i));
  }
  return result;
}
