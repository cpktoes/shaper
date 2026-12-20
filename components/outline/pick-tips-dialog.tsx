"use client";

/**
 * The Pick the Tips view (Phase 23; D-04 to D-09, D-21): a full-screen view on a phone and a large one on a computer.
 * - The bar: Cancel / PICK THE TIPS / Done. Done stays off until the two tips are far enough apart to fit by.
 * - The chips `1 NOSE` and `2 TAIL` (also the tips' keyboard handles: focus, Enter or Space to place, arrows to nudge),
 *   and anywhere in the view the arrow keys move whichever tip was last placed or taken on the photo, with no Tab press
 *   first (quick 261220-j91),
 *   then one instruction line that follows the pick (the same words for every tail),
 *   with the zoom hint under it, chosen by the pointer alone.
 * - The stage (`pick-tips-stage.tsx`): the picture, zoomed and panned in its own zoom, the markers, the level lines, the
 *   stringer and the loupe; and at its bottom-right corner −, the level and +, on a computer and on a phone alike.
 * - The foot: the length note and the privacy line.
 * Pick the Tips Again opens with the last two marks exactly where they were left.
 *
 * On a short screen (under 500 dots tall, the height rule written inline) the bar, the chips' row and the foot are
 * tightened so the stage keeps at least half the window. A phone's notch is cleared by the full-screen frame's own
 * `env(safe-area-inset-*)` padding (`FULL_SCREEN_CLASS`), which holds the bar's ends and the foot inside it.
 *
 * Nothing here reads or writes the store: the view answers its picks with `onDone`, and `onCancel` for Cancel or Escape.
 * It only changes what is seen, so every control is `data-lock-exempt`, and every control of the view lives in this file.
 */
import { type KeyboardEvent, type MutableRefObject, useLayoutEffect, useRef, useState } from "react";
import { ZoomInIcon, ZoomOutIcon } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { FULL_SCREEN_CLASS, LARGE_DIALOG_CLASS } from "@/components/rocker/blank-picker-dialog";
import { useViewerZoomSteps, ViewerZoomProvider } from "@/components/viewer/zoom-viewport";
import { useCoarsePointer } from "@/components/design/use-viewer-media";
import { formatZoomLevel, snapZoom } from "@/components/viewer/zoom-math";
import { cn } from "@/lib/utils";
import { picksAreUsable, type PhotoPicks } from "@/lib/geometry/photo-guide";
import type { PhotoLengthNote } from "@/lib/geometry/photo-guide-text";
import type { LoadedPhoto } from "./photo-guide-store";
import { PHOTO_GUIDE_COPY } from "./photo-guide-copy";
import { PhotoNotes } from "./photo-guide-button";
import { arrowKeysTip, type Tip } from "./pick-tips-layout";
import { type PickPhase, type PickStageKeys, PickTipsStage, type StagePicks } from "./pick-tips-stage";

export interface PickTipsDialogProps {
  open: boolean;
  photo: LoadedPhoto | null;
  initialPicks: PhotoPicks | null;
  /** The length note, handed down so the view reads no store (D-08: it and the privacy line sit at the view's foot). */
  lengthNote: PhotoLengthNote;
  onCancel: () => void;
  onDone: (picks: PhotoPicks) => void;
}

/** The view's arrow-key handler, heard on its own popup and filled in by the body while it is on screen. */
type ArrowKeysHandler = (event: KeyboardEvent<HTMLDivElement>) => void;

const BAR_BUTTON_CLASS =
  "inline-flex h-9 cursor-pointer items-center justify-center rounded-md border px-4 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-surf-accent-ink coarse:h-11 coarse:min-w-11 disabled:cursor-default disabled:opacity-40";

export function PickTipsDialog({ open, photo, initialPicks, lengthNote, onCancel, onDone }: PickTipsDialogProps) {
  // The arrows are heard on the popup itself: Base UI's popup stops them going any further (they are its composite
  // keys), and a click on the photo leaves the browser's focus on the popup, so every arrow pressed in the view lands here.
  const arrowsRef = useRef<ArrowKeysHandler | null>(null);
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
        onKeyDown={(event) => arrowsRef.current?.(event)}
      >
        {photo && (
          <PickTipsBody
            key={photo.url}
            photo={photo}
            initialPicks={initialPicks}
            lengthNote={lengthNote}
            onCancel={onCancel}
            onDone={onDone}
            arrowsRef={arrowsRef}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function PickTipsBody({
  photo,
  initialPicks,
  lengthNote,
  onCancel,
  onDone,
  arrowsRef,
}: {
  photo: LoadedPhoto;
  initialPicks: PhotoPicks | null;
  lengthNote: PhotoLengthNote;
  onCancel: () => void;
  onDone: (picks: PhotoPicks) => void;
  arrowsRef: MutableRefObject<ArrowKeysHandler | null>;
}) {
  // A second visit starts with both marks exactly where they were left (D-09).
  const [picks, setPicks] = useState<StagePicks>(() =>
    initialPicks ? { nose: initialPicks.nose, tail: initialPicks.tail } : { nose: null, tail: null },
  );
  const [phase, setPhase] = useState<PickPhase>(initialPicks ? "fine-tune" : "place-nose");

  const coarse = useCoarsePointer();
  // The stage's keyboard way in, for the two tip chips (WR-07).
  const keysRef = useRef<PickStageKeys | null>(null);
  // The tip last placed or taken on the photo (or whose chip was focused or pressed): the one the arrow keys move. Held
  // as state because, on a computer, its chip wears the accent ring (quick 261220-k0m, the founder: "yes, accent ring");
  // it starts empty on every opening and every new photo.
  const [lastTouched, setLastTouched] = useState<Tip | null>(null);
  const touchTip = (tip: Tip) => {
    setLastTouched(tip);
  };

  // Every render leaves the newest picks in reach of the popup's arrow keys; the handler goes when the body does.
  useLayoutEffect(() => {
    arrowsRef.current = (event) => {
      // A focused chip has already moved its own tip with this press (WR-07).
      if (event.defaultPrevented) return;
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      // Before any tip is touched, or once the touched one is taken back, the arrows do nothing at all.
      // Re-bound on every render, so this render's own `lastTouched` is always the newest touch.
      const tip = arrowKeysTip(lastTouched, picks);
      if (!tip) return;
      if (keysRef.current?.nudge(tip, event.key, event.shiftKey)) event.preventDefault();
    };
    return () => {
      arrowsRef.current = null;
    };
  });

  const complete: PhotoPicks | null = picks.nose && picks.tail ? { nose: picks.nose, tail: picks.tail } : null;
  const canFinish = complete !== null && picksAreUsable(complete);
  // One wording for every tail shape (D-08); the hint is chosen by the pointer alone (D-05, D-21).
  const instruction = INSTRUCTION[phase];
  const hint = coarse ? PHOTO_GUIDE_COPY.hintCoarse : PHOTO_GUIDE_COPY.hintFine;
  // The tip the arrow keys move, ringed on its chip on a computer only (a phone has no arrow keys to show).
  const arrowTip = coarse ? null : arrowKeysTip(lastTouched, picks);

  return (
    <>
      <div className="grid flex-none grid-cols-[1fr_auto_1fr] items-center gap-3 border-b border-surf-line-faint px-4 py-3 max-shell:px-3 max-shell:py-2 [@media(max-height:500px)]:px-3 [@media(max-height:500px)]:py-1">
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
      {/* The chips, then the instruction with the hint under it: one row on a computer and on a phone held sideways,
          the text wrapping under the chips on an upright phone. */}
      <div className="flex flex-none flex-wrap items-center gap-x-2.5 gap-y-1.5 border-b border-surf-line-faint px-4 py-2.5 max-shell:px-3 max-shell:py-2 [@media(max-height:500px)]:px-3 [@media(max-height:500px)]:py-1">
        <TipChip
          which="nose"
          state={chipState("nose", phase, picks)}
          arrowKeys={arrowTip === "nose"}
          keysRef={keysRef}
          onTouched={touchTip}
        />
        <TipChip
          which="tail"
          state={chipState("tail", phase, picks)}
          arrowKeys={arrowTip === "tail"}
          keysRef={keysRef}
          onTouched={touchTip}
        />
        <div className="min-w-0 flex-[1_1_260px]">
          <p data-pick-instruction className="text-sm text-surf-ink" aria-live="polite">
            {instruction}
          </p>
          <p data-pick-hint className="mt-0.5 text-xs text-surf-ink-muted">
            {hint}
          </p>
        </div>
      </div>
      {/* The view's own zoom, apart from the drawing's: it starts at 1x each time the view opens. */}
      <ViewerZoomProvider>
        <div className="relative min-h-0 flex-1 overflow-hidden bg-surf-canvas">
          <PickTipsStage
            photo={photo}
            picks={picks}
            onPicksChange={setPicks}
            onPhaseChange={setPhase}
            keysRef={keysRef}
            onTipTouched={touchTip}
          />
          <PickZoomRow />
        </div>
      </ViewerZoomProvider>
      <PhotoNotes
        lengthNote={lengthNote}
        className="flex-none border-t border-surf-line-faint px-4 py-2 max-shell:px-3 [@media(max-height:500px)]:gap-0.5 [@media(max-height:500px)]:px-3 [@media(max-height:500px)]:py-1"
      />
    </>
  );
}

/** The instruction line at each moment of the pick (D-08), the same for every tail shape. */
const INSTRUCTION: Record<PickPhase, string> = {
  "place-nose": PHOTO_GUIDE_COPY.tapNose,
  "place-tail": PHOTO_GUIDE_COPY.tapTail,
  "slide-nose": PHOTO_GUIDE_COPY.slideNose,
  "slide-tail": PHOTO_GUIDE_COPY.slideTail,
  "fine-tune": PHOTO_GUIDE_COPY.fineTune,
};

type ChipState = "next" | "placed" | "waiting";

/** A chip tells which tip is being placed or slid now, which is placed, and which waits its turn. */
function chipState(which: "nose" | "tail", phase: PickPhase, picks: StagePicks): ChipState {
  if (phase === `place-${which}` || phase === `slide-${which}`) return "next";
  return picks[which] ? "placed" : "waiting";
}

/**
 * `1 NOSE` or `2 TAIL` in sketch 028's look: a small tracked uppercase pill with its number in a ring. The one being
 * placed or slid is in ink with its number filled in the accent ink; a placed one has its number filled muted; a waiting
 * one is all muted. It tells, and it is also the tip's keyboard handle (WR-07): it takes focus, is named "Nose tip" or
 * "Tail tip", Enter or Space places a tip that has none at the middle of the view, and the arrow keys move it a dot (ten
 * with Shift), placing it first when it has none. Focusing or pressing a chip makes its tip the one the arrows move
 * anywhere in the view (quick 261220-j91). On a computer the chip whose tip the arrows move wears the "next" chip's accent
 * ring (quick 261220-k0m) — one class list, so a chip that is both draws one ring — while its number keeps its own look.
 */
function TipChip({
  which,
  state,
  arrowKeys,
  keysRef,
  onTouched,
}: {
  which: Tip;
  state: ChipState;
  /** Whether this chip's tip is the one the arrow keys move (only ever true on a fine pointer). */
  arrowKeys: boolean;
  keysRef: MutableRefObject<PickStageKeys | null>;
  onTouched: (tip: Tip) => void;
}) {
  return (
    <button
      type="button"
      data-pick-chip={which}
      data-state={state}
      data-arrow-keys={arrowKeys ? "true" : undefined}
      data-lock-exempt
      aria-label={which === "nose" ? PHOTO_GUIDE_COPY.noseTip : PHOTO_GUIDE_COPY.tailTip}
      aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown Shift+ArrowLeft Shift+ArrowRight Shift+ArrowUp Shift+ArrowDown"
      // Focus covers Tab and a click in Chrome; the press covers Safari, whose clicks never focus a button.
      onFocus={() => onTouched(which)}
      onClick={() => {
        onTouched(which);
        keysRef.current?.placeAtCentre(which);
      }}
      onKeyDown={(event) => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        if (keysRef.current?.nudge(which, event.key, event.shiftKey)) event.preventDefault();
      }}
      className={cn(
        "inline-flex flex-none cursor-pointer items-center gap-1.5 rounded-full border py-[3px] pr-2.5 pl-1 text-xs font-bold tracking-[0.08em] uppercase outline-none focus-visible:ring-2 focus-visible:ring-surf-accent-ink",
        state === "next" || arrowKeys ? "border-surf-accent-ink text-surf-ink" : "border-surf-line text-surf-ink-muted",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "inline-flex size-5 items-center justify-center rounded-full border-[1.5px] text-[11px]",
          state === "next" && "border-surf-accent-ink bg-surf-accent-ink text-surf-ground",
          state === "placed" && "border-surf-ink-muted bg-surf-ink-muted text-surf-ground",
          state === "waiting" && "border-surf-ink-muted",
        )}
      >
        {which === "nose" ? 1 : 2}
      </span>
      {which === "nose" ? PHOTO_GUIDE_COPY.noseChip : PHOTO_GUIDE_COPY.tailChip}
    </button>
  );
}

/**
 * A 44-dot touch box round a 34-dot bordered button on a coarse pointer. The viewers' own `COARSE_TOUCH_BOX` reaches 5
 * dots out from the padding box, which inside a 1-dot border makes 42 (measured on a Pixel 7); 6 makes 44.
 */
const PICK_ZOOM_TOUCH_BOX = "coarse:relative coarse:after:absolute coarse:after:-inset-[6px] coarse:after:content-['']";

const ZOOM_BUTTON_CLASS = cn(
  "inline-flex size-[34px] flex-none cursor-pointer items-center justify-center rounded-md border border-surf-line bg-surf-ground p-1 text-surf-ink-muted transition-colors outline-none hover:bg-surf-accent hover:text-surf-on-accent focus-visible:ring-2 focus-visible:ring-surf-accent-ink",
  "disabled:cursor-default disabled:opacity-40 disabled:hover:bg-surf-ground disabled:hover:text-surf-ink-muted",
  PICK_ZOOM_TOUCH_BOX,
);

/**
 * −, the level and + at the stage's bottom-right corner (D-05), drawn on a computer AND on a phone: the viewers' own
 * row hides its − and + on a touch screen because a pinch does the zooming there, but here a thumb may want a plain
 * step in. Each button is 34 dots drawn with a 44-dot touch box on a coarse pointer.
 */
function PickZoomRow() {
  const { zoom, maxZoom, stepBy } = useViewerZoomSteps();
  return (
    <div role="group" aria-label="Zoom" className="absolute right-3 bottom-3 z-10 flex items-center gap-1.5">
      <button
        type="button"
        data-pick-zoom="out"
        data-lock-exempt
        aria-label={PHOTO_GUIDE_COPY.zoomOut}
        title={PHOTO_GUIDE_COPY.zoomOut}
        disabled={zoom <= 1}
        className={ZOOM_BUTTON_CLASS}
        onClick={() => stepBy(-1)}
      >
        <ZoomOutIcon className="size-6" />
      </button>
      <div
        data-pick-zoom="level"
        data-zoom-level={String(zoom)}
        className="flex h-[34px] min-w-12 flex-none items-center justify-center rounded-md border border-surf-line bg-surf-ground px-2 text-sm font-semibold tabular-nums text-surf-ink-muted"
      >
        {formatZoomLevel(zoom)}
      </div>
      <button
        type="button"
        data-pick-zoom="in"
        data-lock-exempt
        aria-label={PHOTO_GUIDE_COPY.zoomIn}
        title={PHOTO_GUIDE_COPY.zoomIn}
        disabled={zoom >= snapZoom(maxZoom, maxZoom)}
        className={ZOOM_BUTTON_CLASS}
        onClick={() => stepBy(1)}
      >
        <ZoomInIcon className="size-6" />
      </button>
    </div>
  );
}
