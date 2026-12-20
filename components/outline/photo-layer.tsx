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
 * the fitted group — that cuts the picture away outside `cropBand`, a band centred on the stringer, as tall as the fitted
 * picture and wide enough never to touch the board's own rails (0.4 of the board's length, or 1.25 × its widest width if
 * that is more), so a maker's shot with two or three views side by side shows only the picked board. Once the shaper moves
 * Crop Width (quick 261220-k0m) the band is that share of the drawing's own tip distance instead — still centred on the
 * stringer, the soft edge still wholly outside it — so the VIEWER and the WINGS close-up cut the same part of the picture.
 * The cut is hard
 * (the founder, 2026-12-19): inside the band the picture is drawn exactly as See-through says, with no fade at all, and
 * beyond it a small soft edge (`cropBand`'s `soft`, a few per cent of the board's length) fades it to nothing. The mask is
 * a linear gradient across the band's outer extent whose stops (`cropBand`'s `stops`) are hidden, whole at the band's
 * edge, whole at its other edge, hidden, so the softness lies wholly outside the band and never reaches the board. The mask
 * is an SVG attribute in the drawing's own units, never CSS on an SVG child, and its ids come from `useId()` with its
 * punctuation stripped, so two layers on one page never share one. With the crop off there is no mask at all.
 *
 * D-13 (the founder, 2026-12-18): the picture is drawn EXACTLY AS IT IS in every theme, Slate included — no flip, no
 * key-out, no `filter`, no `mix-blend-mode`, no invert and no class that changes with the theme, on the image or on any
 * group around it. Only the See-through opacity changes how it looks. Do not add a dark-mode treatment here.
 */
import { useId } from "react";
import { cropBand, matrixAttribute, photoBounds, tipsMatrix, type BoardTips } from "@/lib/geometry/photo-guide";
import type { PhotoGuideState } from "./photo-guide-store";

/** The mask's luminance at each of `cropBand`'s stops: hidden, whole, whole, hidden. */
const CROP_MASK_COLOURS = ["#000", "#fff", "#fff", "#000"] as const;

export function PhotoLayer({
  photo,
  tips,
  widestHalfWidth,
}: {
  photo: PhotoGuideState;
  tips: BoardTips;
  /** The board's half-width at its widest, in the drawing's units: the crop never cuts inside the rails. */
  widestHalfWidth: number;
}) {
  const id = useId().replace(/[^a-zA-Z0-9-]/g, "");
  const maskId = `photo-crop-mask-${id}`;
  const fadeId = `photo-crop-fade-${id}`;
  if (!photo.shown) return null;
  const matrix = tipsMatrix(photo.picks, tips);
  if (!matrix) return null;
  const band = photo.crop
    ? cropBand(tips, photoBounds(matrix, { width: photo.width, height: photo.height }), widestHalfWidth, photo.cropWidthShare)
    : null;
  const { nose, tail } = photo.picks;
  return (
    <>
      {band && (
        <defs>
          <linearGradient id={fadeId} gradientUnits="objectBoundingBox" x1={0} y1={0} x2={1} y2={0}>
            {band.stops.map((offset, index) => (
              <stop key={index} offset={offset} stopColor={CROP_MASK_COLOURS[index]} />
            ))}
          </linearGradient>
          <mask
            id={maskId}
            data-photo-crop-mask
            maskUnits="userSpaceOnUse"
            maskContentUnits="userSpaceOnUse"
            x={band.outer.x}
            y={band.y}
            width={band.outer.width}
            height={band.height}
          >
            <rect x={band.outer.x} y={band.y} width={band.outer.width} height={band.height} fill={`url(#${fadeId})`} />
          </mask>
        </defs>
      )}
      <g
        data-photo-layer
        data-photo-crop={band ? "on" : "off"}
        data-photo-crop-share={band ? String(band.share) : undefined}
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
