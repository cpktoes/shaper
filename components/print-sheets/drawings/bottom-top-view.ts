/**
 * The bottom seen from above, as page-description items placed in a box on the paper — the Bottom Contours page's first part.
 *
 * It draws what today's page draws (`bottom-contours-sheet.tsx`'s `TopView`), from the very same pure answers
 * (`components/summary/bottom-sheet-draw.ts`, which in turn reads `lib/geometry/bottom-draw.ts`): the board's outline hollow; inside
 * it, clipped to the outline, a wash of shade for every 1/32" of depth and a faint line at every 1/16", the stringer, the wide
 * point, the front fins' station and every pencil line a shaper would rule; the fins across the top; above the board the wide point
 * and the front fins ticked and named; under it a row for each cut, its span ruled and its Start, Deepest and End ticked and
 * named, with a dotted line down the board at each cut's deepest station.
 *
 * The picture is worked out in its own dots (660 across); the box takes it at one millimetres-per-dot, so every width, dash and
 * size scales with it. Nothing here holds a layout number: widths, dashes, type sizes and tick lengths are
 * `ORDER_FORM_LAYOUT.bottomPages.topView`'s.
 *
 * Pure: no React, no browser.
 */
import { bottomSheetRowName, type BottomTopViewPlan } from "@/components/summary/bottom-sheet-draw";
import { BOTTOM_TOP_VIEW } from "@/components/summary/bottom-sheet-fit";
import { ORDER_FORM_LAYOUT } from "../order-form-layout";
import { ruleItem, textItem, type SheetItem } from "../sheet-page";
import { parsePath } from "../sheet-path";
import { mmToPoints, textWidthMm } from "../sheet-text";

const L = ORDER_FORM_LAYOUT;
const V = L.bottomPages.topView;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** What the top view's box needs to be the right shape: the box's height for a width, from the picture's own aspect. */
export function topViewHeightMm(plan: Pick<BottomTopViewPlan, "box">, widthMm: number): number {
  return (widthMm * plan.box.height) / BOTTOM_TOP_VIEW.width;
}

/** A run of words with a name and a value after it, anchored the way the label placement chose; the name's tracking counts after its last letter. */
function nameAndValue(
  name: string,
  value: string,
  anchorX: number,
  anchor: "start" | "middle" | "end",
  y: number,
  k: number,
  part: string,
): SheetItem[] {
  const namePt = mmToPoints(V.labelDots * k);
  const valuePt = mmToPoints(V.valueDots * k);
  // The name is followed by a space in the name's own type; the value follows in its own.
  const nameRun = `${name} `;
  const nameW = textWidthMm(nameRun, namePt, 700, V.labelTrackingEm);
  const valueW = textWidthMm(value, valuePt, 500);
  const total = nameW + valueW;
  const x0 = anchor === "start" ? anchorX : anchor === "end" ? anchorX - total : anchorX - total / 2;
  return [
    textItem({ x: x0, y, text: nameRun, sizePt: namePt, weight: 700, color: L.palette.inkMuted, letterSpacingEm: V.labelTrackingEm, part: `${part}-name` }),
    textItem({ x: x0 + nameW, y, text: value, sizePt: valuePt, weight: 500, color: L.palette.inkMuted, part: `${part}-value` }),
  ];
}

/**
 * The top view in `box` (millimetres on the paper): the picture, 660 dots across, is scaled to the box's width. Returns one
 * group clipped to the box, as the viewer's own svg clips to its view box.
 */
export function drawBottomTopView(plan: BottomTopViewPlan, box: Rect, options: { part?: string } = {}): SheetItem[] {
  const part = options.part ?? "bottom-top";
  const k = box.w / BOTTOM_TOP_VIEW.width;
  // A picture dot to the page: x from the box's left, y from the cropped top of the picture (the page leaves off the empty room above its labels).
  const px = (x: number) => box.x + x * k;
  const py = (y: number) => box.y + (y - plan.box.top) * k;
  const place = { scaleX: k, scaleY: k, offsetX: box.x, offsetY: box.y - plan.box.top * k };
  const dash = (dots: readonly number[]) => dots.map((d) => d * k);
  const items: SheetItem[] = [];

  // The board's outline, hollow.
  const outline = parsePath(plan.paths.board, place);
  items.push({ kind: "path", d: outline, stroke: L.palette.ink, strokeMm: V.boardStrokeDots * k, join: "miter", part: `${part}-board` });

  // Inside the outline: the shade, the contour lines, the construction lines and the pencil lines.
  const inside: SheetItem[] = [];
  for (const level of plan.paths.shade) {
    inside.push({
      kind: "group",
      opacity: V.shadeOpacity,
      part: `${part}-shade`,
      items: [{ kind: "path", d: parsePath(level.d, place), fill: L.palette.inkMuted, part: `${part}-shade-level` }],
    });
  }
  for (const level of plan.paths.contours) {
    inside.push({ kind: "path", d: parsePath(level.d, place), stroke: L.palette.stationLine, strokeMm: V.hairDots * k, part: `${part}-contour` });
  }
  const { X, Y, edgeAt } = plan;
  const board = plan.frame.length;
  inside.push(
    ruleItem({
      x1: px(X(board)),
      y1: py(Y(0)),
      x2: px(X(0)),
      y2: py(Y(0)),
      widthMm: V.hairDots * k,
      color: L.palette.stationLine,
      dash: dash(V.stringerDashDots),
      part: `${part}-stringer`,
    }),
  );
  const across = (station: number, name: string, dashDots: readonly number[]) =>
    ruleItem({
      x1: px(X(station)),
      y1: py(Y(-edgeAt(station))),
      x2: px(X(station)),
      y2: py(Y(edgeAt(station))),
      widthMm: V.hairDots * k,
      color: L.palette.stationLine,
      dash: dash(dashDots),
      part: `${part}-${name}`,
    });
  // The wide point and the front fins are the same two stations the upper rail names.
  for (const mark of plan.upperMarks) inside.push(across(mark.station, mark.key === "wide" ? "widepoint" : "front-fins", mark.key === "wide" ? V.widepointDashDots : V.stationDashDots));
  for (const line of plan.paths.pencil) {
    inside.push(
      line.kind === "trough"
        ? { kind: "path", d: parsePath(line.d, place), stroke: L.palette.stationLine, strokeMm: V.hairDots * k, dash: dash(V.troughDashDots), part: `${part}-pencil-trough` }
        : { kind: "path", d: parsePath(line.d, place), stroke: L.palette.pencilLine, strokeMm: V.hairDots * k, part: `${part}-pencil` },
    );
  }
  // Each cut's deepest station, dotted across the board: where its section below is taken.
  for (const { cut, lower } of plan.rows) {
    inside.push(
      ruleItem({
        x1: px(X(lower.deepest)),
        y1: py(Y(-edgeAt(lower.deepest))),
        x2: px(X(lower.deepest)),
        y2: py(Y(edgeAt(lower.deepest))),
        widthMm: V.hairDots * k,
        color: L.palette.ink,
        dash: dash(V.troughDashDots),
        part: `${part}-deepest-${cut.key}`,
      }),
    );
  }
  items.push({ kind: "group", clipPath: outline, items: inside, part: `${part}-inside` });

  // The fins across the top of the picture, each a rounded-capped line from its trailing to its leading edge.
  for (const fin of plan.fins) {
    items.push(
      ruleItem({
        x1: px(X(fin.from[0])),
        y1: py(Y(fin.from[1])),
        x2: px(X(fin.to[0])),
        y2: py(Y(fin.to[1])),
        widthMm: V.finStrokeDots * k,
        color: L.palette.accentInk,
        cap: "round",
        part: `${part}-fin`,
      }),
    );
  }

  // Above the board: the wide point and the front fins, a tick from the board's edge to the label rail and the label if it has room.
  const labelPt = mmToPoints(V.labelDots * k);
  plan.upperMarks.forEach((mark, i) => {
    items.push(
      ruleItem({
        x1: px(X(mark.station)),
        y1: py(Y(-edgeAt(mark.station)) - V.upperTickOverDots),
        x2: px(X(mark.station)),
        y2: py(plan.yRail + V.upperTickOverDots),
        widthMm: V.hairDots * k,
        color: L.palette.inkMuted,
        part: `${part}-upper-tick`,
      }),
    );
    const placed = plan.upper[i];
    if (placed.show) {
      const width = textWidthMm(placed.text, labelPt, 700, V.labelTrackingEm);
      const x = px(BOTTOM_TOP_VIEW.gutter + placed.textX);
      const left = placed.anchor === "start" ? x : placed.anchor === "end" ? x - width : x - width / 2;
      items.push(
        textItem({ x: left, y: py(plan.yRail), text: placed.text, sizePt: labelPt, weight: 700, color: L.palette.inkMuted, letterSpacingEm: V.labelTrackingEm, part: `${part}-upper-label` }),
      );
    }
  });

  // Under the board: a row for each cut — its name, its span ruled from Start to End, the three stations ticked and named.
  plan.rows.forEach(({ cut, lower, xs, placed }, r) => {
    const top = plan.box.rowsTop + r * BOTTOM_TOP_VIEW.row;
    items.push(
      textItem({
        x: px(0),
        y: py(top + V.rowNameBaselineDots),
        text: bottomSheetRowName(cut),
        sizePt: labelPt,
        weight: 700,
        color: L.palette.inkMuted,
        letterSpacingEm: V.labelTrackingEm,
        part: `${part}-row-name`,
      }),
      ruleItem({
        x1: px(Math.min(...xs)),
        y1: py(top + V.rowRuleDots),
        x2: px(Math.max(...xs)),
        y2: py(top + V.rowRuleDots),
        widthMm: V.hairDots * k,
        color: L.palette.ink,
        part: `${part}-row-rule`,
      }),
    );
    lower.marks.forEach((mark, i) => {
      items.push(
        ruleItem({
          x1: px(xs[i]),
          y1: py(top + V.rowTickTopDots),
          x2: px(xs[i]),
          y2: py(top + V.rowTickFootDots),
          widthMm: V.hairDots * k,
          color: L.palette.ink,
          part: `${part}-row-tick`,
        }),
      );
      if (placed[i].show) {
        items.push(...nameAndValue(mark.name, mark.value, px(BOTTOM_TOP_VIEW.gutter + placed[i].textX), placed[i].anchor, py(top + V.rowLabelBaselineDots), k, `${part}-row-label`));
      }
    });
  });

  return [{ kind: "group", clip: { ...box }, items, part }];
}
