"use client";

/**
 * The Pick the Tips view's stage (Phase 23, 23-03; D-04, D-05, D-09): the chosen picture, upright as stored and never
 * mirrored, zoomed and panned by the viewers' own zoom, with the two numbered crosshair markers on it.
 *
 * The pointer rules are sketch 028's, with one change for the mouse (WR-05, the hint says "drag the photo to move it"):
 * - a press within reach of a marker slides that marker;
 * - otherwise a finger's press places the next missing tip right there and slides it until the press is let go;
 * - otherwise a mouse press on empty picture is a click or a drag, told apart by how far it travels: let go within
 *   `PRESS_CLICK_MAX_DOTS` it places the next missing tip where it was let go; dragged farther it moves the picture
 *   (once zoomed in) and places nothing, whether or not both tips are in;
 * - a second finger landing starts a pinch: it takes back a tip that same press placed and ends any slide.
 *
 * Every pick goes from the pointer to picture pixels through the stage's own screen matrix, then through
 * `clampToPhoto`, so a tip can never leave the picture. The stage reports its picks, its phase and which tip a press last
 * placed or took (so the view's arrow keys follow it, quick 261220-j91); it holds no control
 * (every button of the view lives in `pick-tips-dialog.tsx`) and reads no store.
 */
import {
  type MutableRefObject,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useSvgClientSize } from "@/components/viewer/callout-primitives";
import { useViewerZoom } from "@/components/viewer/zoom-viewport";
import { formatViewBox } from "@/components/viewer/zoom-math";
import { useCoarsePointer } from "@/components/design/use-viewer-media";
import { clampToPhoto, type PhotoPoint } from "@/lib/geometry/photo-guide";
import type { LoadedPhoto } from "./photo-guide-store";
import { PHOTO_GUIDE_COPY } from "./photo-guide-copy";
import { PickTipsLoupe } from "./pick-tips-loupe";
import {
  PICK_MARKER_RADIUS_DOTS,
  PICK_STAGE_PAD_DOTS,
  pressIsDrag,
  STRINGER_OVERRUN_DOTS,
  type DotPoint,
  fitPhotoToStage,
  loupeFactor,
  loupeLabel,
  loupeMatrix,
  loupePlace,
  loupeRadiusDots,
  markerAt,
  nextTipToPlace,
  nudgeDots,
  type PartialTips,
  pixelsPerDot,
  type Rect,
  stringerDirection,
  stringerEnds,
  type Tip,
  viewCentre,
} from "./pick-tips-layout";

export type PickPhase = "place-nose" | "place-tail" | "slide-nose" | "slide-tail" | "fine-tune";

export type StagePicks = PartialTips<PhotoPoint>;

/**
 * What the view's tip chips ask of the stage from the keyboard (WR-07): a tip not yet placed goes to the middle of the part
 * of the picture on screen, and a placed one moves with the arrow keys. The stage fills this in and empties it again.
 */
export interface PickStageKeys {
  /** Places `tip` at the middle of the view when it is not placed yet. Answers whether it placed one. */
  placeAtCentre: (tip: Tip) => boolean;
  /** Handles an arrow key for `tip` (placing it at the middle first when it has none yet). Answers whether it was an arrow. */
  nudge: (tip: Tip, key: string, shift: boolean) => boolean;
}

export interface PickTipsStageProps {
  photo: LoadedPhoto;
  picks: StagePicks;
  onPicksChange: (picks: StagePicks) => void;
  onPhaseChange: (phase: PickPhase) => void;
  /** Filled with the keyboard's way in while the stage is on screen. */
  keysRef?: MutableRefObject<PickStageKeys | null>;
  /** Told which tip a press placed or took, so the view's arrow keys can follow it. */
  onTipTouched?: (tip: Tip) => void;
}

/** A slide in progress: which pointer, which tip, whether this press placed it, and where the marker sat from the
 * pointer when it was taken (so taking a marker a few dots off its centre never makes it jump). */
interface Slide {
  pointerId: number;
  tip: Tip;
  placed: boolean;
  offset: DotPoint;
}

/** A mouse press on empty picture while a tip is still to place: a click that has not been let go, or a drag of the photo. */
interface Press {
  pointerId: number;
  start: DotPoint;
  dragged: boolean;
}

export function PickTipsStage({ photo, picks, onPicksChange, onPhaseChange, keysRef, onTipTouched }: PickTipsStageProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const stage = useSvgClientSize(svgRef);
  const coarse = useCoarsePointer();
  const fit = fitPhotoToStage(photo, stage, PICK_STAGE_PAD_DOTS);
  const baseViewBox = formatViewBox(fit.viewBox);

  // The latest picks, kept in step with every change this stage makes, so the listeners that run between renders (a
  // pinch's first touch, a burst of moves) always build on the newest.
  const picksRef = useRef(picks);
  useLayoutEffect(() => {
    picksRef.current = picks;
  }, [picks]);
  const slideRef = useRef<Slide | null>(null);
  const pressRef = useRef<Press | null>(null);
  const [slide, setSlide] = useState<{ tip: Tip; pointer: DotPoint } | null>(null);

  function commit(next: StagePicks) {
    picksRef.current = next;
    onPicksChange(next);
  }

  function endSlide() {
    slideRef.current = null;
    setSlide(null);
  }

  const { zoom, viewBox, view, svgProps, isPinching } = useViewerZoom(svgRef, baseViewBox, {
    // One finger is this stage's at every zoom (it places and slides a tip); two fingers are the zoom's.
    touch: "viewer",
    // Two quick taps (placing a tip, then tapping its marker) must never throw the pinched-in zoom away.
    doubleTapReset: false,
    // A mouse drag moves the picture at any time (once zoomed in), unless a marker is being slid.
    canPanFrom: () => slideRef.current === null,
    // A second finger: the press that placed a tip was the start of a pinch, so that tip is taken back.
    onPinchStart: () => {
      const current = slideRef.current;
      if (!current) return;
      if (current.placed) commit({ ...picksRef.current, [current.tip]: null });
      endSlide();
    },
  });
  const unit = pixelsPerDot(fit.dotsPerPixel, zoom);

  const next = nextTipToPlace(picks);
  const phase: PickPhase = slide
    ? slide.tip === "nose"
      ? "slide-nose"
      : "slide-tail"
    : next === "nose"
      ? "place-nose"
      : next === "tail"
        ? "place-tail"
        : "fine-tune";
  useEffect(() => {
    onPhaseChange(phase);
  }, [phase, onPhaseChange]);

  /** The pointer in dots from the stage's corner, and a picture point carried to the same dots and back. */
  function frame(svg: SVGSVGElement) {
    const matrix = svg.getScreenCTM();
    if (!matrix) return null;
    const rect = svg.getBoundingClientRect();
    const inverse = matrix.inverse();
    return {
      dotsOf(client: { x: number; y: number }): DotPoint {
        return { x: client.x - rect.left, y: client.y - rect.top };
      },
      toDots(p: PhotoPoint): DotPoint {
        const s = new DOMPoint(p.x, p.y).matrixTransform(matrix);
        return { x: s.x - rect.left, y: s.y - rect.top };
      },
      toPicture(dots: DotPoint): PhotoPoint {
        const p = new DOMPoint(dots.x + rect.left, dots.y + rect.top).matrixTransform(inverse);
        return clampToPhoto({ x: p.x, y: p.y }, photo);
      },
    };
  }

  function onPointerDown(event: ReactPointerEvent<SVGSVGElement>) {
    if (isPinching()) return;
    if (event.pointerType !== "touch" && event.button !== 0) return;
    const svg = event.currentTarget;
    const f = frame(svg);
    if (!f) return;
    const pointer = f.dotsOf({ x: event.clientX, y: event.clientY });
    const current = picksRef.current;
    const markers = {
      nose: current.nose ? f.toDots(current.nose) : null,
      tail: current.tail ? f.toDots(current.tail) : null,
    };
    const hit = markerAt(pointer, markers, coarse);
    let taken: Slide | null = null;
    if (hit) {
      const at = markers[hit] as DotPoint;
      taken = { pointerId: event.pointerId, tip: hit, placed: false, offset: { x: at.x - pointer.x, y: at.y - pointer.y } };
    } else {
      const tip = nextTipToPlace(current);
      if (tip && event.pointerType === "touch") {
        commit({ ...current, [tip]: f.toPicture(pointer) });
        taken = { pointerId: event.pointerId, tip, placed: true, offset: { x: 0, y: 0 } };
      } else if (tip) {
        // A mouse press: a click places the tip when it is let go, a drag moves the photo (WR-05).
        pressRef.current = { pointerId: event.pointerId, start: pointer, dragged: false };
        svg.setPointerCapture(event.pointerId);
      }
    }
    if (taken) {
      onTipTouched?.(taken.tip);
      svg.setPointerCapture(event.pointerId);
      slideRef.current = taken;
      setSlide({ tip: taken.tip, pointer });
      return;
    }
    svgProps.onPointerDown?.(event);
  }

  function onPointerMove(event: ReactPointerEvent<SVGSVGElement>) {
    const current = slideRef.current;
    if (current && current.pointerId === event.pointerId) {
      if (isPinching()) return;
      const f = frame(event.currentTarget);
      if (!f) return;
      const pointer = f.dotsOf({ x: event.clientX, y: event.clientY });
      const point = f.toPicture({ x: pointer.x + current.offset.x, y: pointer.y + current.offset.y });
      commit({ ...picksRef.current, [current.tip]: point });
      setSlide({ tip: current.tip, pointer });
      return;
    }
    const press = pressRef.current;
    if (press && press.pointerId === event.pointerId && !press.dragged) {
      const rect = event.currentTarget.getBoundingClientRect();
      press.dragged = pressIsDrag(press.start, { x: event.clientX - rect.left, y: event.clientY - rect.top });
    }
    svgProps.onPointerMove?.(event);
  }

  function onPointerEnd(event: ReactPointerEvent<SVGSVGElement>, cancelled: boolean) {
    const current = slideRef.current;
    if (current && current.pointerId === event.pointerId) {
      endSlide();
      return;
    }
    const press = pressRef.current;
    if (press && press.pointerId === event.pointerId) {
      pressRef.current = null;
      const tip = nextTipToPlace(picksRef.current);
      const f = cancelled || press.dragged || !tip ? null : frame(event.currentTarget);
      if (f && tip) {
        commit({ ...picksRef.current, [tip]: f.toPicture(f.dotsOf({ x: event.clientX, y: event.clientY })) });
        onTipTouched?.(tip);
      }
    }
    if (cancelled) svgProps.onPointerCancel?.(event);
    else svgProps.onPointerUp?.(event);
  }

  const placing = next !== null;
  // The part of the picture's frame on screen: the level lines run right across it.
  const shown: Rect = view ?? fit.viewBox;

  // The keyboard's way in (WR-07): every render leaves the newest `shown` and `unit` in reach of the chips' key handlers.
  useLayoutEffect(() => {
    if (!keysRef) return;
    const placeAtCentre = (tip: Tip): boolean => {
      if (picksRef.current[tip]) return false;
      commit({ ...picksRef.current, [tip]: clampToPhoto(viewCentre(shown), photo) });
      return true;
    };
    keysRef.current = {
      placeAtCentre,
      nudge(tip, key, shift) {
        const step = nudgeDots(key, shift);
        if (!step) return false;
        // A first press places the tip at the middle; the next presses move it.
        if (placeAtCentre(tip)) return true;
        const held = picksRef.current[tip];
        if (!held) return true;
        commit({ ...picksRef.current, [tip]: clampToPhoto({ x: held.x + step.x * unit, y: held.y + step.y * unit }, photo) });
        return true;
      },
    };
    return () => {
      keysRef.current = null;
    };
  });
  const stringer = picks.nose && picks.tail ? stringerEnds(picks.nose, picks.tail, STRINGER_OVERRUN_DOTS * unit) : null;

  // The loupe, while a marker is held: above the pointer, the picture inside at `loupeFactor` times the stage.
  let loupe: ReactNode = null;
  const held = slide ? picks[slide.tip] : null;
  if (slide && held && fit.dotsPerPixel > 0) {
    const radius = loupeRadiusDots(coarse);
    const place = loupePlace(slide.pointer, stage, radius);
    loupe = (
      <PickTipsLoupe
        photo={photo}
        cx={place.cx}
        cy={place.cy}
        radius={radius}
        matrix={loupeMatrix(held, place, fit.dotsPerPixel * zoom * loupeFactor(zoom))}
        stringer={stringerDirection(picks)}
        label={loupeLabel(zoom)}
      />
    );
  }

  return (
    <>
      <svg
        ref={svgRef}
        data-pick-stage
        viewBox={viewBox}
        preserveAspectRatio="xMidYMid meet"
        className="absolute inset-0 block h-full w-full select-none"
        // One finger places and slides a tip and the page behind never scrolls (`touch: "viewer"` sets none).
        style={{
          ...svgProps.style,
          touchAction: "none",
          cursor: placing || slide ? "crosshair" : (svgProps.style?.cursor ?? "crosshair"),
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(event) => onPointerEnd(event, false)}
        onPointerCancel={(event) => onPointerEnd(event, true)}
      >
        <image
          data-pick-image
          href={photo.url}
          x={0}
          y={0}
          width={photo.width}
          height={photo.height}
          preserveAspectRatio="none"
        />
        {picks.nose && <LevelLine which="nose" y={picks.nose.y} shown={shown} unit={unit} />}
        {picks.tail && <LevelLine which="tail" y={picks.tail.y} shown={shown} unit={unit} />}
        {stringer && (
          <g data-pick-stringer pointerEvents="none">
            <line
              x1={stringer.from.x}
              y1={stringer.from.y}
              x2={stringer.to.x}
              y2={stringer.to.y}
              stroke="var(--color-surf-ground)"
              strokeWidth={3.2 * unit}
              opacity={0.7}
            />
            <line
              data-pick-stringer-ink
              x1={stringer.from.x}
              y1={stringer.from.y}
              x2={stringer.to.x}
              y2={stringer.to.y}
              stroke="var(--color-surf-accent-ink)"
              strokeWidth={1.5 * unit}
              strokeDasharray={STRINGER_DASH_DOTS.map((d) => d * unit).join(" ")}
            />
          </g>
        )}
        {picks.nose && <TipMarker point={picks.nose} which="nose" unit={unit} live={slide?.tip === "nose"} />}
        {picks.tail && <TipMarker point={picks.tail} which="tail" unit={unit} live={slide?.tip === "tail"} />}
      </svg>
      {loupe}
    </>
  );
}

/** The stringer's dash in dots, the drafting grammar's long-short-short (`16 4 4 4`). */
const STRINGER_DASH_DOTS = [16, 4, 4, 4];

/**
 * A level line through a placed tip, right across the part of the picture on screen (D-06): 1.1 dots of ink on a
 * 3.4-dot halo of the ground colour, so it reads on a white studio background and on a dark resin tint alike. The same
 * for every tail: on a swallow the shaper slides 2 until this line touches both tail points.
 */
function LevelLine({ which, y, shown, unit }: { which: Tip; y: number; shown: Rect; unit: number }) {
  return (
    <g data-pick-level={which} pointerEvents="none">
      <line
        data-pick-level-halo
        x1={shown.x}
        x2={shown.x + shown.width}
        y1={y}
        y2={y}
        stroke="var(--color-surf-ground)"
        strokeWidth={3.4 * unit}
        opacity={0.85}
      />
      <line
        data-pick-level-ink
        x1={shown.x}
        x2={shown.x + shown.width}
        y1={y}
        y2={y}
        stroke="var(--color-surf-ink)"
        strokeWidth={1.1 * unit}
      />
    </g>
  );
}

/**
 * A numbered crosshair on a tip, in sketch 028's look: a ring on a light halo, four ticks that stop short of the centre
 * so the tip itself stays in sight, a centre dot, and a pill reading `1 NOSE` or `2 TAIL` up and to the right. Drawn in
 * dots and scaled by `unit` (picture pixels per dot) about the tip, through the `transform` attribute, so it keeps its
 * size on screen at every zoom.
 */
function TipMarker({ point, which, unit, live }: { point: PhotoPoint; which: Tip; unit: number; live: boolean }) {
  const r = PICK_MARKER_RADIUS_DOTS;
  const number = which === "nose" ? 1 : 2;
  const label = which === "nose" ? PHOTO_GUIDE_COPY.noseChip : PHOTO_GUIDE_COPY.tailChip;
  const pillWidth = label.length * 7.6 + 30;
  return (
    <g
      data-pick-marker={which}
      data-x={String(point.x)}
      data-y={String(point.y)}
      transform={`translate(${point.x} ${point.y}) scale(${unit})`}
      pointerEvents="none"
      aria-hidden
    >
      <circle r={r + 2} fill="none" stroke="var(--color-surf-ground)" strokeWidth={3} opacity={0.9} />
      <circle data-pick-marker-ring r={r} fill="none" stroke="var(--color-surf-accent-ink)" strokeWidth={2.2} />
      <path
        d={`M ${-r - 6} 0 H -4 M 4 0 H ${r + 6} M 0 ${-r - 6} V -4 M 0 4 V ${r + 6}`}
        stroke="var(--color-surf-accent-ink)"
        strokeWidth={1.4}
      />
      <circle r={1.6} fill="var(--color-surf-accent-ink)" />
      <g transform="translate(16 -30)">
        <rect
          width={pillWidth}
          height={22}
          rx={11}
          fill="var(--color-surf-accent-ink)"
          stroke={live ? "var(--color-surf-ground)" : undefined}
          strokeWidth={live ? 2 : undefined}
        />
        <circle cx={11} cy={11} r={8} fill="var(--color-surf-ground)" />
        <text x={11} y={15} textAnchor="middle" fontSize={11} fontWeight={700} fill="var(--color-surf-accent-ink)">
          {number}
        </text>
        <text x={24} y={15} fontSize={11.5} fontWeight={700} letterSpacing={0.8} fill="var(--color-surf-ground)">
          {label}
        </text>
      </g>
    </g>
  );
}
