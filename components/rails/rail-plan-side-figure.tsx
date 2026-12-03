"use client";

/**
 * The INSTRUCTIONS tab's "Turning Marks Into Rail Bands" figure (RAIL-05, D-01/D-02) — the
 * prototype's own fixed example board: a plan-view PNG traced with hand-drawn deck-mark, rail-mark
 * and tuck overlays, a side-view SVG strip carrying the same marks, the `@12"`/`@Center`/`@12"`
 * station labels and the "Taper Tuck to a Sharp Edge" note. It is a teaching illustration of a
 * generic board, never the shaper's own outline (D-01) — nothing here reads the design store.
 *
 * The ported data (the path strings, the viewBoxes, the colour/width/dash maps) lives in
 * `rail-reference-paths.ts`, pinned against the prototype's own source by a parity test. This file
 * lays the four columns out as one box that fits the space its caller gives it, up to the
 * prototype's own rendered size (never the prototype's own hard-coded `0.7492` transform, UI-SPEC
 * "The figure's fit") — a shaper needs the whole example board on screen at once, not stretched
 * wide enough to run off the bottom of the column — filters the ported paths by `visibleGroups`,
 * and reads its two literal figures — the station labels and the tail-distance range — through the
 * display boundary (RAIL-06).
 *
 * `fit` (quick 260910-kz2, PRNT-05) decides which dimension that space is measured in. `"width"`
 * (the default) is today's exact behaviour, unchanged: the drawing takes its WIDTH from a fixed
 * flex-basis and derives its height from the aspect ratio — what the RAILS tab's own scrolling
 * INSTRUCTIONS page asks for, since it has no fixed box to fit and the figure should simply be as
 * big as its own cap allows. `"height"` takes the drawing's HEIGHT from the box its caller hands it
 * and derives the width instead — what the printed Rail Band Instructions sheet asks for, because a
 * sheet of paper has a FIXED amount of height to divide between this figure and the example rail
 * beside it, and the old width-only sizing had no way to shrink when that height ran out: it simply
 * clipped, silently, with the example rail drawing squeezed to nothing below it.
 *
 * Beside that drawing sits an OPTIONAL key (quick 260910-jfp, PRNT-05) — a colour-dot-plus-name
 * list naming every line the shaper left ticked, drawn in the blank paper that was already there
 * and costing no vertical space. It is opt-in via `showLineKey` (default `false`): the RAILS tab's
 * INSTRUCTIONS page already shows the same nine names as tick boxes and does not want a second,
 * unclickable copy beside its own drawing, so only `RailInstructionsSheet` (the printed order
 * form's third sheet) asks for it. It is also deliberately not drawn at all below
 * `KEY_ROW_MIN_WIDTH_PX` of row width — squeezed narrower than that, a wrapped label could grow
 * taller than the drawing itself, and the founder's whole reason for choosing this placement is
 * that it costs nothing.
 */

import type { ReactNode } from "react";
import { useUnits } from "@/components/units-provider";
import { stationLabel } from "@/lib/geometry/measure-display";
import {
  PLAN_REF_IMAGE_SRC,
  PLAN_REF_PATHS,
  PLAN_REF_VIEWBOX,
  REF_DASH_PX,
  REF_GROUP_SCREEN_COLORS,
  REF_GROUP_DEFAULT_WIDTH,
  REF_GROUP_WIDTHS,
  SIDE_REF_PATHS,
  SIDE_REF_VIEWBOX,
  type RailReferenceGroup,
  type RailReferencePath,
} from "./rail-reference-paths";
import {
  FIGURE_COLUMNS,
  FIGURE_CONTENT_WIDTH,
  FIGURE_GAP,
  FIGURE_HEIGHT,
  FIGURE_MAX_CARD_HEIGHT_PX,
  FIGURE_MAX_RENDERED_WIDTH,
  KEY_FONT_SIZE_PX,
  KEY_GAP_PX,
  KEY_LINE_HEIGHT,
  KEY_ROW_MIN_WIDTH_PX,
  LABEL_FONT_CQW,
  NOTE_LINE_HEIGHT,
  NOTE_TOP_PERCENT,
  RAIL_REFERENCE_LEGEND,
  STATION_LABEL_TOP_PERCENT,
  formatTaperTuckRange,
  taperNoteLines,
} from "./rail-plan-side-frame";

// The figure's frame (its columns, label places, size caps, key sizes, legend entries and the taper note's words) lives in
// `rail-plan-side-frame.ts`, a plain module the printed Rail Band Instructions page reads too (quick 261202-v6c, plan 06);
// re-exported here so every import of these names from this file is unchanged.
export { FIGURE_MAX_CARD_HEIGHT_PX, KEY_ROW_MIN_WIDTH_PX, RAIL_REFERENCE_LEGEND, formatTaperTuckRange };

/** The 9px round colour dot both the RAILS tab's clickable ticks (`RailLegendTicks`) and this
 * figure's own printed, unclickable key draw — one swatch expression, so a dot and the line it
 * names can never resolve to different ink (both read `entry.color`, which is always
 * `REF_GROUP_SCREEN_COLORS[key]`, the same map `refPathElements` below strokes the paths with). */
export function RailLegendSwatch({ color }: { color: string }) {
  return (
    <span className="inline-block h-[9px] w-[9px] flex-shrink-0 rounded-full" style={{ background: color }} />
  );
}

function widthPercent(column: number): string {
  return `${(column / FIGURE_CONTENT_WIDTH) * 100}%`;
}

/** Renders one ported path array, filtered by `visibleGroups` — the side view's own `black` board
 * outline is never gated (the prototype's `show` map hardcodes it `true`, Rails.dc.html line
 * 1386), so it always renders regardless of the legend. */
function refPathElements(paths: RailReferencePath[], visibleGroups: Set<RailReferenceGroup>): ReactNode[] {
  return paths
    .filter((p) => p.group === "black" || visibleGroups.has(p.group))
    .map((p, i) => (
      <path
        key={`${p.group}-${i}`}
        d={p.d}
        fill="none"
        stroke={REF_GROUP_SCREEN_COLORS[p.group]}
        strokeWidth={REF_GROUP_WIDTHS[p.group] ?? REF_GROUP_DEFAULT_WIDTH}
        strokeDasharray={REF_DASH_PX[p.dash] ?? "none"}
      />
    ));
}

/** A label's font size, tied to the figure's own container width rather than the viewport's — the
 * same `clamp(min, N cqw, max)` idiom `app/design/summary/order-form.css` already establishes for
 * a surface that scales as one box. This needs no change for the new render-size cap above: at the
 * capped `FIGURE_MAX_RENDERED_WIDTH` (373.85px) this clamp computes to 373.85 * 0.032 = 11.96px,
 * which is the prototype's own 16px label at its own 0.7492 rendering (16 * 0.7492 = 11.99px). The
 * container query already tracks the capped box, so the cap brings the labels to the prototype's
 * size automatically. The key beside the drawing (quick 260910-jfp) takes the same number in px —
 * see `KEY_FONT_SIZE_PX` below. */
const LABEL_FONT_SIZE = `clamp(9px, ${LABEL_FONT_CQW}cqw, 20px)`;

/**
 * The plan and side reference figure (RAIL-05). `visibleGroups` decides which of the nine
 * gateable line families draw — the board outline, side strip and station labels are unaffected
 * by the set and always render (RAIL-05 empty-state: unticking every box never blanks the box).
 *
 * `showLineKey` (quick 260910-jfp, default `false`) asks for the printed key beside the drawing —
 * see this file's head comment for who asks for it and why. The key itself only ever appears when
 * `showLineKey` is true AND at least one line is ticked, so there is nothing left behind — no
 * heading, no empty column, no border round nothing — when every line is unticked.
 *
 * `fit` (quick 260910-kz2, default `"width"`) decides which dimension the figure fits itself to —
 * see this file's head comment for the two modes and who asks for which.
 */
export function RailPlanSideFigure({
  visibleGroups,
  showLineKey = false,
  fit = "width",
}: {
  visibleGroups: Set<RailReferenceGroup>;
  showLineKey?: boolean;
  fit?: "width" | "height";
}) {
  const { system } = useUnits();
  const keyEntries = RAIL_REFERENCE_LEGEND.filter((e) => visibleGroups.has(e.key));

  return (
    // Pinned to the prototype's own literal light values in every theme (UI-SPEC Color) — the
    // PNG background cannot invert for a dark theme, so this one card stays light on purpose, the
    // same reasoning app/globals.css's @media print block already pins Daylight tokens for print.
    // In the height-driven mode (quick 260910-kz2) the card fills the box its caller hands it and
    // lays out as a column, so the row below can take that height rather than the row's own
    // content dictating it — the width-driven mode's classes are untouched, byte for byte.
    <div
      className={
        fit === "height"
          ? "flex h-full w-full flex-col rounded-lg border border-surf-line-faint bg-surf-ground p-3.5"
          : "mx-auto w-full rounded-lg border border-surf-line-faint bg-surf-ground p-3.5"
      }
      data-rail-figure
    >
      {/* The row holding the drawing and its optional key (quick 260910-jfp). `justify-center`
          reproduces today's own `mx-auto` the moment the key is absent — whether because
          `showLineKey` is off, every line is unticked, or the key's own container query below has
          hidden it on a narrow page — since the drawing is then the row's only item. When the key
          IS shown, `justify-center` is a no-op: the key's own `flex-1` has already claimed every
          pixel of free space, which is what pushes the drawing flush left with the key in the
          blank column to its right.

          In the height-driven mode (quick 260910-kz2) the row is also the column's flexible
          child (`min-h-0 flex-1`), allowed to shrink all the way to nothing — it is what actually
          divides the card's own height between the drawing and (if drawn) the key. */}
      <div
        className={
          fit === "height"
            ? "@container/rail-key flex min-h-0 w-full flex-1 items-start justify-center"
            : "@container/rail-key flex w-full items-start justify-center"
        }
        style={{ gap: `${KEY_GAP_PX}px` }}
      >
        <div
          className="@container relative min-w-0"
          style={
            fit === "height"
              ? {
                  // The drawing's HEIGHT leads here, filling the row, with its WIDTH derived from
                  // the aspect ratio it already declares — the opposite of the width-driven
                  // branch below. `maxWidth: "100%"` is an inert guard against the row ever
                  // running out of width before it runs out of height (considered and measured at
                  // plan time: it never binds on any real page, since the height runs out first).
                  aspectRatio: `${FIGURE_CONTENT_WIDTH} / ${FIGURE_HEIGHT}`,
                  height: "100%",
                  width: "auto",
                  maxWidth: "100%",
                }
              : {
                  aspectRatio: `${FIGURE_CONTENT_WIDTH} / ${FIGURE_HEIGHT}`,
                  flex: `0 1 ${FIGURE_MAX_RENDERED_WIDTH}px`,
                }
          }
        >
          <div className="absolute inset-0 flex" style={{ gap: `${(FIGURE_GAP / FIGURE_CONTENT_WIDTH) * 100}%` }}>
            <div className="relative h-full flex-none" style={{ width: widthPercent(FIGURE_COLUMNS.plan) }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- a plain img on purpose: it must be loaded when the page prints, and next/image lazy-loads it through an image optimiser this app does not use */}
              <img
                src={PLAN_REF_IMAGE_SRC}
                alt="Plan and side view of an example board showing where the rail sections sit"
                className="absolute inset-0 h-full w-full [filter:var(--surf-raster-filter)] [mix-blend-mode:var(--surf-raster-blend)]"
              />
              <svg
                viewBox={PLAN_REF_VIEWBOX}
                preserveAspectRatio="none"
                className="absolute inset-0 h-full w-full"
                aria-hidden="true"
              >
                {refPathElements(PLAN_REF_PATHS, visibleGroups)}
              </svg>
            </div>

            <div
              className="relative h-full flex-none text-surf-ink"
              style={{ width: widthPercent(FIGURE_COLUMNS.label), fontSize: LABEL_FONT_SIZE }}
            >
              <span
                className="absolute inset-x-0 text-center whitespace-nowrap"
                style={{ top: `${STATION_LABEL_TOP_PERCENT.upper}%`, transform: "translateY(-50%)" }}
              >
                {stationLabel(system)}
              </span>
              <span
                className="absolute inset-x-0 text-center whitespace-nowrap"
                style={{ top: `${STATION_LABEL_TOP_PERCENT.center}%`, transform: "translateY(-50%)" }}
              >
                @Center
              </span>
              <span
                className="absolute inset-x-0 text-center whitespace-nowrap"
                style={{ top: `${STATION_LABEL_TOP_PERCENT.lower}%`, transform: "translateY(-50%)" }}
              >
                {stationLabel(system)}
              </span>
            </div>

            <div className="relative h-full flex-none" style={{ width: widthPercent(FIGURE_COLUMNS.side) }}>
              <svg
                viewBox={SIDE_REF_VIEWBOX}
                preserveAspectRatio="none"
                className="absolute inset-0 h-full w-full"
                aria-hidden="true"
              >
                {refPathElements(SIDE_REF_PATHS, visibleGroups)}
              </svg>
            </div>

            <div className="relative h-full flex-none" style={{ width: widthPercent(FIGURE_COLUMNS.note) }}>
              <div
                className="absolute left-0 text-surf-ink"
                style={{ top: `${NOTE_TOP_PERCENT}%`, fontSize: LABEL_FONT_SIZE, lineHeight: NOTE_LINE_HEIGHT }}
              >
                {taperNoteLines(system).map((line, i) => (
                  <span key={line}>
                    {i > 0 && <br />}
                    {line}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {showLineKey && keyEntries.length > 0 && (
          // A KEY, not a control (founder decision 3): no checkbox, no touch target, nothing
          // clickable — the ticks stay where they already are, on the RAILS screen and under the
          // Summary's own print buttons. `hidden @min-[486px]/rail-key:block` is the one guard
          // that keeps this from ever costing the figure a pixel of height: below that row width
          // the key simply is not drawn, and `justify-center` above re-centres the drawing exactly
          // as it is today. `min-w-0` plus wrapping labels mean the key's own min-content
          // contribution is its longest WORD, not its longest label, so it can never widen the
          // sheet even before the container query removes it.
          <ul
            data-rail-line-key
            className="hidden min-w-0 flex-1 @min-[486px]/rail-key:block"
            style={{ fontSize: `${KEY_FONT_SIZE_PX}px`, lineHeight: KEY_LINE_HEIGHT }}
          >
            {keyEntries.map((entry) => (
              <li key={entry.key} className="flex items-baseline gap-1.5 text-surf-ink [overflow-wrap:break-word]">
                <RailLegendSwatch color={entry.color} />
                <span className="min-w-0">{entry.label}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
