/**
 * Reads SVG path data (the `d` of a `<path>`: the wordmark, the rail reference figures, a finished rail) into the page
 * description's path commands, placed in a box.
 *
 * Understood: absolute and relative `M L H V C Q Z`. A quadratic curve is turned into the cubic curve that draws exactly the
 * same shape (its two control points sit two-thirds of the way from each end to the quadratic's one), so a page description
 * only ever has to know lines and cubics. Anything else is refused loudly rather than drawn wrong.
 *
 * Pure: no React, no browser.
 */
import type { SheetPathCommand } from "./sheet-page";

/** Where a path lands: every x becomes `x * scaleX + offsetX`, every y `y * scaleY + offsetY`. */
export interface PathPlacement {
  scaleX: number;
  scaleY: number;
  offsetX: number;
  offsetY: number;
}

const IDENTITY: PathPlacement = { scaleX: 1, scaleY: 1, offsetX: 0, offsetY: 0 };

/** How many numbers each command takes, per repeat. */
const ARITY: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, Q: 4, Z: 0 };

function tokens(d: string): (string | number)[] {
  const out: (string | number)[] = [];
  const pattern = /([a-zA-Z])|(-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)/g;
  let leftover = d.replace(pattern, (_, letter: string | undefined, number: string | undefined) => {
    out.push(letter !== undefined ? letter : Number(number));
    return "";
  });
  leftover = leftover.replace(/[\s,]/g, "");
  if (leftover.length > 0) throw new Error(`The path has something this reader does not understand: "${leftover.slice(0, 20)}".`);
  return out;
}

/** The path as description commands, placed by `placement` (untouched coordinates when omitted). */
export function parsePath(d: string, placement: PathPlacement = IDENTITY): SheetPathCommand[] {
  const { scaleX, scaleY, offsetX, offsetY } = placement;
  const px = (x: number) => x * scaleX + offsetX;
  const py = (y: number) => y * scaleY + offsetY;
  const list = tokens(d);
  const out: SheetPathCommand[] = [];
  let i = 0;
  // The pen, and where the current shape began (where a close returns to), in the path's own coordinates.
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  let command = "";
  const number = (): number => {
    const value = list[i++];
    if (typeof value !== "number") throw new Error("The path ran out of numbers for its last command.");
    return value;
  };
  while (i < list.length) {
    const head = list[i];
    if (typeof head === "string") {
      command = head;
      i += 1;
      if (!(head.toUpperCase() in ARITY)) throw new Error(`The path uses "${head}", which this reader does not draw.`);
    } else if (command === "") {
      throw new Error("The path does not start with a command.");
    }
    const upper = command.toUpperCase();
    const relative = command !== upper;
    if (upper === "Z") {
      out.push({ op: "Z" });
      cx = sx;
      cy = sy;
      continue;
    }
    const ox = relative ? cx : 0;
    const oy = relative ? cy : 0;
    switch (upper) {
      case "M": {
        cx = ox + number();
        cy = oy + number();
        sx = cx;
        sy = cy;
        out.push({ op: "M", x: px(cx), y: py(cy) });
        // Extra pairs after a move are lines.
        command = relative ? "l" : "L";
        break;
      }
      case "L": {
        cx = ox + number();
        cy = oy + number();
        out.push({ op: "L", x: px(cx), y: py(cy) });
        break;
      }
      case "H": {
        cx = ox + number();
        out.push({ op: "L", x: px(cx), y: py(cy) });
        break;
      }
      case "V": {
        cy = oy + number();
        out.push({ op: "L", x: px(cx), y: py(cy) });
        break;
      }
      case "C": {
        const x1 = ox + number();
        const y1 = oy + number();
        const x2 = ox + number();
        const y2 = oy + number();
        const x = ox + number();
        const y = oy + number();
        out.push({ op: "C", x1: px(x1), y1: py(y1), x2: px(x2), y2: py(y2), x: px(x), y: py(y) });
        cx = x;
        cy = y;
        break;
      }
      case "Q": {
        const qx = ox + number();
        const qy = oy + number();
        const x = ox + number();
        const y = oy + number();
        // The cubic that draws the same curve: control points two-thirds of the way from each end to the quadratic's.
        out.push({
          op: "C",
          x1: px(cx + (2 / 3) * (qx - cx)),
          y1: py(cy + (2 / 3) * (qy - cy)),
          x2: px(x + (2 / 3) * (qx - x)),
          y2: py(y + (2 / 3) * (qy - y)),
          x: px(x),
          y: py(y),
        });
        cx = x;
        cy = y;
        break;
      }
    }
  }
  return out;
}

/** A circle as four curves (the page description has no circle): centre `(cx, cy)`, radius `r`. */
export function circlePath(cx: number, cy: number, r: number): SheetPathCommand[] {
  const k = 0.5522847498 * r;
  return [
    { op: "M", x: cx + r, y: cy },
    { op: "C", x1: cx + r, y1: cy + k, x2: cx + k, y2: cy + r, x: cx, y: cy + r },
    { op: "C", x1: cx - k, y1: cy + r, x2: cx - r, y2: cy + k, x: cx - r, y: cy },
    { op: "C", x1: cx - r, y1: cy - k, x2: cx - k, y2: cy - r, x: cx, y: cy - r },
    { op: "C", x1: cx + k, y1: cy - r, x2: cx + r, y2: cy - k, x: cx + r, y: cy },
    { op: "Z" },
  ];
}
