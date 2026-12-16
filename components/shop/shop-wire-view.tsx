"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { useReducedMotion } from "@/components/design/use-viewer-media";
import {
  dragWireTurn,
  GLIDE_SAMPLE_MS,
  projectWire,
  WIRE_OPENING,
  wireGlideTurn,
  wireReleaseVelocity,
  wireTurnText,
  type WireModel,
} from "@/lib/geometry/wire-view";
import type { DesignSnapshotFields } from "@/lib/models/design-snapshot";
import { SHOP_WIRE_EDGE } from "@/lib/shop/wire-look";

/** The 3D model's state while it is built in the background. */
export type ShopWireState = { status: "waiting" } | { status: "ready"; model: WireModel } | { status: "failed" };

/** Waits one painted frame, so the page shows the preview before it works on the page's own thread. */
const afterPaint = () => new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));

/**
 * The board's 3D wire model, built in a background worker (`shop-wire.worker.ts`) once the full board is in hand, so the
 * preview stays live while the surface is worked out. Where no worker can be made, or one fails, the same work runs on the
 * page after a painted frame. A board whose surface cannot be built answers `failed`, and the preview leaves the 3D out.
 */
export function useShopWireModel(fields: DesignSnapshotFields | null): ShopWireState {
  const [state, setState] = useState<{ fields: DesignSnapshotFields | null; wire: ShopWireState }>({ fields: null, wire: { status: "waiting" } });

  useEffect(() => {
    if (fields === null) return;
    let live = true;
    let worker: Worker | null = null;
    const finish = (model: WireModel | null) => {
      if (!live) return;
      setState({ fields, wire: model ? { status: "ready", model } : { status: "failed" } });
    };
    const onPage = async () => {
      await afterPaint();
      if (!live) return;
      try {
        const { shopWireModel } = await import("@/lib/shop/shop-wire");
        finish(shopWireModel(fields));
      } catch {
        finish(null);
      }
    };
    const release = () => {
      worker?.terminate();
      worker = null;
    };
    try {
      worker = new Worker(new URL("./shop-wire.worker.ts", import.meta.url), { type: "module" });
      worker.onmessage = (event: MessageEvent<{ id: number; model: WireModel | null }>) => {
        release();
        finish(event.data.model);
      };
      worker.onerror = (event) => {
        event.preventDefault();
        release();
        void onPage();
      };
      worker.onmessageerror = () => {
        release();
        void onPage();
      };
      worker.postMessage({ id: 1, fields });
    } catch {
      release();
      void onPage();
    }
    return () => {
      live = false;
      release();
    };
  }, [fields]);

  return state.fields === fields && fields !== null ? state.wire : { status: "waiting" };
}

interface ShopWireViewProps {
  model: WireModel | null;
  /** The drawing's height in dots: the room the flat drawings leave. */
  height: number;
  /** Whether the mesh lines show: the far and near lines. The solid skin and the fins draw either way. */
  mesh: boolean;
}

/** A turn of the board, as the geometry holds it: four numbers. */
type Turn = ReturnType<typeof dragWireTurn>;

/** Captures a pointer to the drawing, so a drag keeps working outside it. A pointer the browser no longer counts as active
 * can't be captured; the drag still works inside the drawing (the 3D page's own rule). */
function capture(svg: SVGSVGElement, pointerId: number) {
  try {
    svg.setPointerCapture(pointerId);
  } catch {
    // See above.
  }
}

/**
 * The 3D drawing (sketch 024, round sixteen — the founder: "3D with bottom and rocker"): the board's surface as lines, the
 * rings and the long lines the 3D page's wire view draws, with its fins, as one SVG the shaper turns by dragging. A drag
 * turns the board like a ball under the hand, exactly as the 3D page's board turns (quick 261213-3ah): the spot grabbed
 * follows the finger, and a drag the length of the drawing's shorter side is half a turn. Let go of a moving drag and it
 * glides to rest, never under reduced motion; a press stops a glide where it is, and the board never turns by itself. Opens
 * turned a little and seen from above, as it always has. The lines on the side of the board turned away from the eye are drawn first, then the
 * board's whole skin filled over them so the board reads solid from any turn (quick 261212-w0v), then the lines on the side
 * that faces the eye — all the way down the rail at level (the founder, 2026-12-13). No line is traced round the board (or a
 * faint hairline, per SHOP_WIRE_EDGE): the founder's ruling of 2026-12-15. The preview's MESH switch leaves the far and
 * near lines out to show the solid board alone (quick 261215-s5l). No WebGL; the picture is worked out again once per
 * painted frame of a drag, whether the mesh shows or not.
 */
export function ShopWireView({ model, height, mesh }: ShopWireViewProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  /** The turn under the hand: ahead of the picture by at most one frame. */
  const turnRef = useRef<Turn>(WIRE_OPENING);
  const dragRef = useRef<{ id: number; x: number; y: number; short: number; samples: { t: number; x: number; y: number }[] } | null>(
    null,
  );
  const frameRef = useRef<number | null>(null);
  /** The glide's next frame, while the board glides on after a let-go drag. */
  const glideRef = useRef<number | null>(null);
  const reducedMotion = useReducedMotion();
  /** The turn last drawn. */
  const [shown, setShown] = useState<Turn>(WIRE_OPENING);
  const picture = useMemo(() => (model ? projectWire(model, shown) : null), [model, shown]);

  // The drawing reports its turn from its first paint, as the 3D page's host does; a frame still asked for goes with it.
  useEffect(() => {
    const svg = svgRef.current;
    if (svg) svg.dataset.shopWireView = wireTurnText(turnRef.current);
    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
      if (glideRef.current !== null) cancelAnimationFrame(glideRef.current);
      frameRef.current = null;
      glideRef.current = null;
    };
  }, []);

  /** Stops a glide where it is. */
  const stopGlide = () => {
    if (glideRef.current !== null) cancelAnimationFrame(glideRef.current);
    glideRef.current = null;
  };

  /** Holds a new turn, reports it at once, and draws it on the next painted frame — one picture per frame, however many
   * moves arrive. */
  const applyTurn = (turn: Turn) => {
    turnRef.current = turn;
    const svg = svgRef.current;
    if (svg) svg.dataset.shopWireView = wireTurnText(turn);
    if (frameRef.current !== null) return;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null;
      setShown(turnRef.current);
    });
  };

  /** The drawing's shorter side in dots: half a turn's drag. */
  const shortSide = (svg: SVGSVGElement) => {
    if (svg.clientWidth > 0 && svg.clientHeight > 0) return Math.min(svg.clientWidth, svg.clientHeight);
    const box = svg.getBoundingClientRect();
    return Math.min(box.width, box.height);
  };

  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    // One primary pointer turns the board: the mouse's left button, one finger or a pen.
    if (!event.isPrimary) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    stopGlide();
    const svg = event.currentTarget;
    capture(svg, event.pointerId);
    const press = { t: performance.now(), x: event.clientX, y: event.clientY };
    dragRef.current = { id: event.pointerId, x: event.clientX, y: event.clientY, short: shortSide(svg), samples: [press] };
    event.preventDefault();
  };
  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (dx === 0 && dy === 0) return;
    drag.x = event.clientX;
    drag.y = event.clientY;
    // The drag's last moments, for the glide: at least two kept, none older than the release looks.
    const t = performance.now();
    drag.samples.push({ t, x: event.clientX, y: event.clientY });
    while (drag.samples.length > 2 && drag.samples[0].t < t - GLIDE_SAMPLE_MS) drag.samples.shift();
    applyTurn(dragWireTurn(turnRef.current, dx, dy, drag.short));
  };
  const endDrag = (event: PointerEvent<SVGSVGElement>, glide: boolean) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    dragRef.current = null;
    const svg = event.currentTarget;
    if (svg.hasPointerCapture(event.pointerId)) svg.releasePointerCapture(event.pointerId);
    // The glide, as the 3D page's: the drag's speed over its last moment keeps the board turning, slowing to rest. Under
    // reduced motion, or a drag held still before letting go, the board stops dead where it was let go.
    if (!glide || reducedMotion) return;
    const velocity = wireReleaseVelocity(drag.samples, performance.now(), drag.short);
    if (velocity === null) return;
    const start = turnRef.current;
    const began = performance.now();
    const tick = () => {
      const { turn, done } = wireGlideTurn(start, velocity, performance.now() - began);
      applyTurn(turn);
      glideRef.current = done ? null : requestAnimationFrame(tick);
    };
    glideRef.current = requestAnimationFrame(tick);
  };

  return (
    <svg
      ref={svgRef}
      data-shop-drawing="wire"
      aria-hidden="true"
      viewBox={picture?.viewBox}
      preserveAspectRatio="xMidYMid meet"
      className="block w-full cursor-grab touch-none select-none active:cursor-grabbing"
      style={{ height }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(event) => endDrag(event, true)}
      onPointerCancel={(event) => endDrag(event, false)}
    >
      {picture && (
        <>
          {mesh && <path data-shop-wire-mesh="far" d={picture.far} fill="none" stroke="color-mix(in srgb, var(--color-surf-ink-muted) 42%, transparent)" strokeWidth={0.8} vectorEffect="non-scaling-stroke" />}
          {picture.finsBehind && <WireFins fins={picture.fins} />}
          <path data-shop-wire-solid d={picture.solid} fill="var(--outline-board-fill)" fillRule="nonzero" stroke="none" />
          {mesh && <path data-shop-wire-mesh="near" d={picture.near} fill="none" stroke="color-mix(in srgb, var(--color-surf-ink-muted) 42%, transparent)" strokeWidth={0.8} vectorEffect="non-scaling-stroke" />}
          {!picture.finsBehind && <WireFins fins={picture.fins} />}
          {/* The solid's edge, not the mesh: it draws whatever the MESH switch says. */}
          {SHOP_WIRE_EDGE === "hairline" && (
            <path
              data-shop-wire-outline="hairline"
              d={picture.outline}
              fill="none"
              stroke="var(--color-surf-ink-muted)"
              strokeWidth={0.5}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          )}
        </>
      )}
    </svg>
  );
}

/** The fins as filled outlines, in the ink at 82%. */
function WireFins({ fins }: { fins: string[] }) {
  return (
    <g
      data-shop-wire-fins
      fill="color-mix(in srgb, var(--outline-ink) 82%, transparent)"
      stroke="var(--outline-ink)"
      strokeWidth={0.8}
      strokeLinejoin="round"
      vectorEffect="non-scaling-stroke"
    >
      {fins.map((d, i) => (
        <path key={i} d={d} vectorEffect="non-scaling-stroke" />
      ))}
    </g>
  );
}
