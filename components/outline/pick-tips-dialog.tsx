"use client";

/**
 * The Pick the Tips view (Phase 23, D-04, D-08, D-09): a full-screen view on a phone and a large one on a computer, with
 * the bar Cancel / PICK THE TIPS / Done, one instruction line, and the chosen picture fitted whole in a stage. The first
 * press on the picture places the nose tip (1) and the second the tail's end (2), each where it was pressed, read in the
 * picture's own pixels through the stage's own screen matrix. Done stays off until the two tips are far enough apart to
 * fit by. Pick the Tips Again opens with the last two tips where they were left.
 *
 * Nothing here reads or writes the store: the view answers its picks with `onDone`, and `onCancel` for Cancel or Escape.
 * It only changes what is seen, so every control is `data-lock-exempt`.
 */
import { type PointerEvent as ReactPointerEvent, useRef, useState } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { FULL_SCREEN_CLASS, LARGE_DIALOG_CLASS } from "@/components/rocker/blank-picker-dialog";
import { useSvgClientSize } from "@/components/viewer/callout-primitives";
import { cn } from "@/lib/utils";
import { clampToPhoto, picksAreUsable, type PhotoPicks, type PhotoPoint } from "@/lib/geometry/photo-guide";
import type { PhotoLengthNote } from "@/lib/geometry/photo-guide-text";
import type { LoadedPhoto } from "./photo-guide-store";
import { PHOTO_GUIDE_COPY } from "./photo-guide-copy";
import { PhotoNotes } from "./photo-guide-button";

export interface PickTipsDialogProps {
  open: boolean;
  photo: LoadedPhoto | null;
  initialPicks: PhotoPicks | null;
  /** The length note, handed down so the view reads no store (D-08: it and the privacy line sit at the view's foot). */
  lengthNote: PhotoLengthNote;
  onCancel: () => void;
  onDone: (picks: PhotoPicks) => void;
}

const BAR_BUTTON_CLASS =
  "inline-flex h-9 cursor-pointer items-center justify-center rounded-md border px-4 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-surf-accent-ink coarse:h-11 coarse:min-w-11 disabled:cursor-default disabled:opacity-40";

export function PickTipsDialog({ open, photo, initialPicks, lengthNote, onCancel, onDone }: PickTipsDialogProps) {
  return (
    <Dialog
      open={open && photo !== null}
      // Escape (or any other way the view closes) is a Cancel.
      onOpenChange={(next) => {
        if (!next) onCancel();
      }}
      // A stray click beside the large view on a computer never throws the picks away.
      disablePointerDismissal
    >
      <DialogContent
        data-pick-tips
        showCloseButton={false}
        className={cn(LARGE_DIALOG_CLASS, FULL_SCREEN_CLASS)}
      >
        {photo && (
          <PickTipsBody
            key={photo.url}
            photo={photo}
            initialPicks={initialPicks}
            lengthNote={lengthNote}
            onCancel={onCancel}
            onDone={onDone}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

interface PartialPicks {
  nose: PhotoPoint | null;
  tail: PhotoPoint | null;
}

function PickTipsBody({
  photo,
  initialPicks,
  lengthNote,
  onCancel,
  onDone,
}: {
  photo: LoadedPhoto;
  initialPicks: PhotoPicks | null;
  lengthNote: PhotoLengthNote;
  onCancel: () => void;
  onDone: (picks: PhotoPicks) => void;
}) {
  const [picks, setPicks] = useState<PartialPicks>(() =>
    initialPicks ? { nose: initialPicks.nose, tail: initialPicks.tail } : { nose: null, tail: null },
  );
  const svgRef = useRef<SVGSVGElement>(null);
  const box = useSvgClientSize(svgRef);
  // Picture pixels per screen dot, so a marker keeps its size on screen whatever the picture's size.
  const fit = box.width > 0 && box.height > 0 ? Math.min(box.width / photo.width, box.height / photo.height) : 0;
  const unit = fit > 0 ? 1 / fit : 1;

  const complete: PhotoPicks | null = picks.nose && picks.tail ? { nose: picks.nose, tail: picks.tail } : null;
  const canFinish = complete !== null && picksAreUsable(complete);
  const instruction = picks.nose === null ? PHOTO_GUIDE_COPY.tapNose : PHOTO_GUIDE_COPY.tapTail;

  function onStagePress(event: ReactPointerEvent<SVGSVGElement>) {
    if (event.button !== 0) return;
    const next = picks.nose === null ? "nose" : picks.tail === null ? "tail" : null;
    if (next === null) return;
    const svg = svgRef.current;
    const matrix = svg?.getScreenCTM();
    if (!svg || !matrix) return;
    const local = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const point = clampToPhoto({ x: local.x, y: local.y }, photo);
    setPicks((prev) => ({ ...prev, [next]: point }));
  }

  return (
    <>
      <div className="grid flex-none grid-cols-[1fr_auto_1fr] items-center gap-3 border-b border-surf-line-faint px-4 py-3 max-shell:px-3 max-shell:py-2 [@media(max-height:500px)]:px-3 [@media(max-height:500px)]:py-2">
        <div className="justify-self-start">
          <button
            type="button"
            data-lock-exempt
            className={cn(BAR_BUTTON_CLASS, "border-surf-line bg-surf-ground text-surf-ink hover:bg-surf-accent hover:text-surf-on-accent")}
            onClick={onCancel}
          >
            {PHOTO_GUIDE_COPY.cancel}
          </button>
        </div>
        <DialogTitle className="text-sm font-extrabold tracking-[0.15em] text-surf-ink">{PHOTO_GUIDE_COPY.pickTitle}</DialogTitle>
        <div className="justify-self-end">
          <button
            type="button"
            data-lock-exempt
            disabled={!canFinish}
            className={cn(BAR_BUTTON_CLASS, "border-surf-accent bg-surf-accent text-surf-on-accent hover:bg-surf-accent/85")}
            onClick={() => {
              if (complete && canFinish) onDone(complete);
            }}
          >
            {PHOTO_GUIDE_COPY.done}
          </button>
        </div>
      </div>
      <p className="flex-none border-b border-surf-line-faint px-4 py-2 text-sm text-surf-ink max-shell:px-3 [@media(max-height:500px)]:px-3" aria-live="polite">
        {instruction}
      </p>
      <div className="relative min-h-0 flex-1 bg-surf-canvas">
        <svg
          ref={svgRef}
          data-pick-stage
          viewBox={`0 0 ${photo.width} ${photo.height}`}
          preserveAspectRatio="xMidYMid meet"
          className="absolute inset-0 block h-full w-full cursor-crosshair touch-none select-none"
          onPointerDown={onStagePress}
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
          {picks.nose && <TipMarker point={picks.nose} number={1} which="nose" unit={unit} />}
          {picks.tail && <TipMarker point={picks.tail} number={2} which="tail" unit={unit} />}
        </svg>
      </div>
      <PhotoNotes
        lengthNote={lengthNote}
        className="flex-none border-t border-surf-line-faint px-4 py-2 max-shell:px-3 [@media(max-height:500px)]:px-3"
      />
    </>
  );
}

/** A numbered crosshair on a picked tip, drawn at a fixed size on screen. */
function TipMarker({ point, number, which, unit }: { point: PhotoPoint; number: number; which: "nose" | "tail"; unit: number }) {
  const r = 11 * unit;
  const tick = 6 * unit;
  return (
    <g data-pick-marker={which} pointerEvents="none" aria-hidden>
      <circle cx={point.x} cy={point.y} r={r} fill="none" stroke="var(--color-surf-ground)" strokeWidth={3.4 * unit} />
      <circle cx={point.x} cy={point.y} r={r} fill="none" stroke="var(--color-surf-accent-ink)" strokeWidth={1.5 * unit} />
      <path
        d={`M ${point.x - r - tick} ${point.y} H ${point.x - r + tick} M ${point.x + r - tick} ${point.y} H ${point.x + r + tick} M ${point.x} ${point.y - r - tick} V ${point.y - r + tick} M ${point.x} ${point.y + r - tick} V ${point.y + r + tick}`}
        stroke="var(--color-surf-accent-ink)"
        strokeWidth={1.5 * unit}
      />
      <circle cx={point.x + r * 1.6} cy={point.y - r * 1.6} r={8 * unit} fill="var(--color-surf-accent-ink)" />
      <text
        x={point.x + r * 1.6}
        y={point.y - r * 1.6}
        dy="0.35em"
        textAnchor="middle"
        fontSize={11 * unit}
        fontWeight={700}
        fill="var(--color-surf-ground)"
      >
        {number}
      </text>
    </g>
  );
}
