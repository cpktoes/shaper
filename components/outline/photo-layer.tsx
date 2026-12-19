"use client";

/**
 * The traced photo drawn under TEMPLATE's outline (Phase 23, D-10, D-11, D-13). It sits inside the viewer's own content
 * group, before the board, so the viewer's zoom, Wide View and Rotate carry it with the outline and nothing else has to.
 *
 * The fit is `tipsMatrix` from `lib/geometry/photo-guide.ts`, worked out again from the drawing's tips on every draw, and
 * set as the SVG `transform` attribute at full precision (an attribute, not a CSS transform: Safari miscomputes those
 * under a rotated parent). The picture is shown exactly as it is: no filter, no blend mode, no colour treatment in any
 * theme. It never takes a pointer, so the template's own drag points are never covered.
 */
import { matrixAttribute, tipsMatrix, type BoardTips } from "@/lib/geometry/photo-guide";
import type { PhotoGuideState } from "./photo-guide-store";

export function PhotoLayer({ photo, tips }: { photo: PhotoGuideState; tips: BoardTips }) {
  if (!photo.shown) return null;
  const matrix = tipsMatrix(photo.picks, tips);
  if (!matrix) return null;
  const { nose, tail } = photo.picks;
  return (
    <g
      data-photo-layer
      data-photo-nose={`${String(nose.x)},${String(nose.y)}`}
      data-photo-tail={`${String(tail.x)},${String(tail.y)}`}
      pointerEvents="none"
      aria-hidden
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
  );
}
