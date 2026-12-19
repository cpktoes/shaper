"use client";

/**
 * The traced photo drawn under TEMPLATE's outline (Phase 23, D-10, D-11, D-12, D-13). It sits inside the viewer's own
 * content group, before the board, so the viewer's zoom, Wide View and Rotate carry it with the outline and nothing else
 * has to.
 *
 * The fit is `tipsMatrix` from `lib/geometry/photo-guide.ts`, worked out again from the drawing's tips on every draw, and
 * set as the SVG `transform` attribute at full precision (an attribute, not a CSS transform: Safari miscomputes those
 * under a rotated parent). It never takes a pointer, so the template's own drag points are never covered.
 *
 * Crop to This Board (D-12, on to begin with): a mask on the OUTER group — the one in the drawing's own units, outside
 * the fitted group — that fades the picture away outside `cropBand`, a band 0.4 of the board's length wide centred on
 * the stringer and as tall as the fitted picture, so a maker's shot with two or three views side by side shows only the
 * picked board. The fade is a linear gradient across the band's own box (objectBoundingBox on the band's rectangle, so
 * the component works out no number: the box is `cropBand`'s and the stops are `CROP_FADE_STOPS`), dark at the band's
 * edges and light over its middle. Mask and gradient are SVG attributes in the drawing's own units, never CSS on an SVG
 * child, and their ids come from `useId()` with its punctuation stripped, so two layers on one page never share one.
 * With the crop off there is no mask at all.
 *
 * D-13 (the founder, 2026-12-18): the picture is drawn EXACTLY AS IT IS in every theme, Slate included — no flip, no
 * key-out, no `filter`, no `mix-blend-mode`, no invert and no class that changes with the theme, on the image or on any
 * group around it. Only the See-through opacity changes how it looks. Do not add a dark-mode treatment here.
 */
import { useId } from "react";
import { CROP_FADE_STOPS, cropBand, matrixAttribute, photoBounds, tipsMatrix, type BoardTips } from "@/lib/geometry/photo-guide";
import type { PhotoGuideState } from "./photo-guide-store";

/** The mask's luminance at each of `CROP_FADE_STOPS`, left to right across the band: hidden, whole, whole, hidden. */
const CROP_FADE_COLOURS = ["#000", "#fff", "#fff", "#000"] as const;

export function PhotoLayer({ photo, tips }: { photo: PhotoGuideState; tips: BoardTips }) {
  const id = useId().replace(/[^a-zA-Z0-9-]/g, "");
  const maskId = `photo-crop-mask-${id}`;
  const fadeId = `photo-crop-fade-${id}`;
  if (!photo.shown) return null;
  const matrix = tipsMatrix(photo.picks, tips);
  if (!matrix) return null;
  const band = photo.crop ? cropBand(tips, photoBounds(matrix, { width: photo.width, height: photo.height })) : null;
  const { nose, tail } = photo.picks;
  return (
    <>
      {band && (
        <defs>
          <linearGradient id={fadeId} gradientUnits="objectBoundingBox" x1={0} y1={0} x2={1} y2={0}>
            {CROP_FADE_STOPS.map((offset, index) => (
              <stop key={offset} offset={offset} stopColor={CROP_FADE_COLOURS[index]} />
            ))}
          </linearGradient>
          <mask
            id={maskId}
            data-photo-crop-mask
            maskUnits="userSpaceOnUse"
            maskContentUnits="userSpaceOnUse"
            x={band.x}
            y={band.y}
            width={band.width}
            height={band.height}
          >
            <rect x={band.x} y={band.y} width={band.width} height={band.height} fill={`url(#${fadeId})`} />
          </mask>
        </defs>
      )}
      <g
        data-photo-layer
        data-photo-crop={band ? "on" : "off"}
        data-photo-nose={`${String(nose.x)},${String(nose.y)}`}
        data-photo-tail={`${String(tail.x)},${String(tail.y)}`}
        pointerEvents="none"
        aria-hidden
        mask={band ? `url(#${maskId})` : undefined}
      >
        <g transform={matrixAttribute(matrix)}>
          <image
            data-photo-image
            href={photo.url}
            x={0}
            y={0}
            width={photo.width}
            height={photo.height}
            preserveAspectRatio="none"
            opacity={photo.opacity}
          />
        </g>
      </g>
    </>
  );
}
