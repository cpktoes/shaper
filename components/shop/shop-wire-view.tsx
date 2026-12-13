"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { dragWireView, projectWire, WIRE_OPENING, type WireModel } from "@/lib/geometry/wire-view";
import type { DesignSnapshotFields } from "@/lib/models/design-snapshot";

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
}

/**
 * The 3D drawing (sketch 024, round sixteen — the founder: "3D with bottom and rocker"): the board's surface as lines, the
 * rings and the long lines the 3D page's wire view draws, with its fins, as one SVG the shaper turns by dragging — across to
 * spin it, up and down to tip it (from below past level). Opens turned a little and seen from above. The lines on the side
 * of the board turned away from the eye are drawn first, then the board's whole skin filled over them so the board reads
 * solid from any turn (quick 261212-w0v), then the lines on the side that faces the eye — all the way down the rail at
 * level (the founder, 2026-12-13) — and the outline on top. No WebGL; the picture is worked out again on each frame of a
 * drag.
 */
export function ShopWireView({ model, height }: ShopWireViewProps) {
  const [view, setView] = useState<{ yaw: number; pitch: number }>(WIRE_OPENING);
  const drag = useRef<{ x: number; y: number; frame: number | null; dx: number; dy: number } | null>(null);
  const picture = useMemo(() => (model ? projectWire(model, view.yaw, view.pitch) : null), [model, view]);

  useEffect(
    () => () => {
      if (drag.current?.frame != null) cancelAnimationFrame(drag.current.frame);
    },
    [],
  );

  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    drag.current = { x: event.clientX, y: event.clientY, frame: null, dx: 0, dy: 0 };
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
  };
  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d) return;
    d.dx += event.clientX - d.x;
    d.dy += event.clientY - d.y;
    d.x = event.clientX;
    d.y = event.clientY;
    if (d.frame !== null) return;
    // One new picture per painted frame, however many moves arrive.
    d.frame = requestAnimationFrame(() => {
      const now = drag.current;
      if (!now) return;
      const { dx, dy } = now;
      now.dx = 0;
      now.dy = 0;
      now.frame = null;
      setView((v) => dragWireView(v, dx, dy));
    });
  };
  const onPointerEnd = () => {
    drag.current = null;
  };

  return (
    <svg
      data-shop-drawing="wire"
      data-shop-wire-view={`${Math.round(view.yaw * 100) / 100} ${Math.round(view.pitch * 100) / 100}`}
      aria-hidden="true"
      viewBox={picture?.viewBox}
      preserveAspectRatio="xMidYMid meet"
      className="block w-full cursor-grab touch-none select-none active:cursor-grabbing"
      style={{ height }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
    >
      {picture && (
        <>
          <path d={picture.far} fill="none" stroke="color-mix(in srgb, var(--color-surf-ink-muted) 42%, transparent)" strokeWidth={0.8} vectorEffect="non-scaling-stroke" />
          {picture.finsBehind && <WireFins fins={picture.fins} />}
          <path data-shop-wire-solid d={picture.solid} fill="var(--outline-board-fill)" fillRule="nonzero" stroke="none" />
          <path d={picture.near} fill="none" stroke="color-mix(in srgb, var(--color-surf-ink-muted) 42%, transparent)" strokeWidth={0.8} vectorEffect="non-scaling-stroke" />
          {!picture.finsBehind && <WireFins fins={picture.fins} />}
          <path
            data-shop-wire-outline
            d={picture.outline}
            fill="none"
            stroke="var(--outline-ink)"
            strokeWidth={1.2}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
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
