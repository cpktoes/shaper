"use client";

/**
 * The loupe of the Pick the Tips view (Phase 23, 23-03; D-07 and the orchestrator's ruling on it, 2026-12-18): a round
 * window over the stage while a marker is placed or slid, straight above the finger or cursor (below it near the top
 * edge), showing the picture about the marker's own point. It never shows a tip at less than ×6 of the photo as fitted
 * to the screen, which is what lets a thumb that covers the tip still put it to the pixel.
 *
 * It carries the marker's level line edge to edge and the stringer's dashed line through its centre (straight down
 * until both tips are in), and a small crosshair at the centre. Its label reads the total.
 *
 * A drawing and nothing else: no control, no pointer events. Every number it draws by (its place, its radius, the
 * picture's matrix, the label) is worked out in `pick-tips-layout.ts` by the stage and handed in; the picture is
 * scaled through the SVG `transform` attribute, never a CSS transform on an SVG child (the Safari rule).
 */
import { useId } from "react";
import type { LoadedPhoto } from "./photo-guide-store";

export interface PickTipsLoupeProps {
  photo: LoadedPhoto;
  /** The loupe's centre on the stage, in dots, and its radius. */
  cx: number;
  cy: number;
  radius: number;
  /** The picture's matrix inside the loupe, from picture pixels to dots. */
  matrix: { scale: number; e: number; f: number };
  /** The stringer's direction (a unit vector), straight down until both tips are in. */
  stringer: { x: number; y: number };
  label: string;
}

export function PickTipsLoupe({ photo, cx, cy, radius: r, matrix, stringer, label }: PickTipsLoupeProps) {
  const clipId = `pick-loupe-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const sx = stringer.x * r;
  const sy = stringer.y * r;
  return (
    <svg
      className="pointer-events-none absolute inset-0 block h-full w-full overflow-hidden"
      pointerEvents="none"
      aria-hidden
    >
      <g data-pick-loupe data-cx={String(cx)} data-cy={String(cy)} data-r={String(r)}>
        <defs>
          <clipPath id={clipId}>
            <circle cx={cx} cy={cy} r={r} />
          </clipPath>
        </defs>
        <circle cx={cx} cy={cy} r={r + 3} fill="var(--color-surf-ground)" opacity={0.95} />
        <g clipPath={`url(#${clipId})`}>
          <rect x={cx - r} y={cy - r} width={2 * r} height={2 * r} fill="var(--color-surf-canvas)" />
          <image
            data-pick-loupe-image
            href={photo.url}
            x={0}
            y={0}
            width={photo.width}
            height={photo.height}
            preserveAspectRatio="none"
            transform={`matrix(${matrix.scale} 0 0 ${matrix.scale} ${matrix.e} ${matrix.f})`}
          />
          <line x1={cx - r} x2={cx + r} y1={cy} y2={cy} stroke="var(--color-surf-ground)" strokeWidth={3.4} opacity={0.85} />
          <line data-pick-loupe-level x1={cx - r} x2={cx + r} y1={cy} y2={cy} stroke="var(--color-surf-ink)" strokeWidth={1.1} />
          <line
            x1={cx - sx}
            y1={cy - sy}
            x2={cx + sx}
            y2={cy + sy}
            stroke="var(--color-surf-ground)"
            strokeWidth={3.2}
            opacity={0.75}
          />
          <line
            data-pick-loupe-stringer
            x1={cx - sx}
            y1={cy - sy}
            x2={cx + sx}
            y2={cy + sy}
            stroke="var(--color-surf-accent-ink)"
            strokeWidth={1.5}
            strokeDasharray="16 4 4 4"
          />
          <circle cx={cx} cy={cy} r={3.2} fill="none" stroke="var(--color-surf-accent-ink)" strokeWidth={1.5} />
        </g>
        <circle data-pick-loupe-ring cx={cx} cy={cy} r={r} fill="none" stroke="var(--color-surf-ink)" strokeWidth={2} />
        <rect x={cx - 18} y={cy + r - 9} width={36} height={18} rx={9} fill="var(--color-surf-ink)" />
        <text
          data-pick-loupe-label
          x={cx}
          y={cy + r + 4}
          textAnchor="middle"
          fontSize={11}
          fontWeight={700}
          fill="var(--color-surf-ground)"
        >
          {label}
        </text>
      </g>
    </svg>
  );
}
