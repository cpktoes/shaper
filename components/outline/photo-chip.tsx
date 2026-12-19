"use client";

/**
 * The chip on the drawing while a photo is in (Phase 23, D-03, D-21): a small pill pinned to the drawing panel's
 * bottom-right corner reading `Photo · 35%`, with an eye that hides or shows the photo and a × that removes it, so neither
 * needs the menu. Pressing its words opens the Camera's menu when it is given `onOpenMenu`; without it (WINGS, which has
 * no Camera) the words are a plain label. It draws nothing while no photo is in.
 *
 * Below the 820-dot layout line (the width rule) it is trimmed as in sketch 028's phone picture — `Photo 35%`, the eye and
 * the ×, with no camera glyph and no dots — and drawn 28 dots tall and about 145 wide, so on an upright phone it sits in
 * the corner beside the tail without touching it (measured on the 6'0" default board, 2026-12-18: a 36-dot-tall,
 * 171-wide chip ran over the tail's right corner on both phones, and a 32-dot, 163-wide one still did on an iPhone).
 *
 * On a coarse pointer each of its three buttons has a 44-dot touch box while the pill itself stays small (see the boxes
 * below); the eye's and the ×'s meet and never overlap.
 *
 * It only changes what is seen — the photo store, never the board — so every control is `data-lock-exempt`, and it works
 * signed in or not (D-14).
 */
import { CameraIcon, EyeIcon, EyeOffIcon, XIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { photoChipText } from "@/lib/geometry/photo-guide-text";
import { PHOTO_GUIDE_COPY } from "./photo-guide-copy";
import { dropTemplatePhoto, setPhotoShown, type PhotoGuideState } from "./photo-guide-store";

/**
 * On a coarse pointer, a press box 44 dots tall. At a computer's width (a phone held sideways, a touch laptop) the button
 * is 32 dots (a 34-dot pill less its border) and its box grows 12 dots UP only: there the drawing column scrolls on a
 * short screen and clips anything below the panel's edge (measured 2026-12-18 at 844 × 390 and 863 × 360). On an upright
 * phone the button is 26 dots (a 28-dot pill) and its box grows 9 above and 9 below.
 */
const TOUCH_BOX_TALL =
  "relative coarse:after:absolute coarse:after:content-[''] shell:coarse:after:-top-3 shell:coarse:after:bottom-0 max-shell:coarse:after:-inset-y-[9px]";

/** The words' press box: as wide as the words, never wider. */
const LABEL_TOUCH_BOX = cn(TOUCH_BOX_TALL, "coarse:after:inset-x-0");

/**
 * The eye's press box, 44 wide on a coarse pointer: a 44-wide button at a computer's width; on a phone a 34-wide one whose
 * box reaches 10 dots back over the end of the words (the eye, drawn after them, takes a press there).
 */
const EYE_TOUCH_BOX = cn(TOUCH_BOX_TALL, "shell:coarse:after:inset-x-0 max-shell:coarse:after:-left-2.5 max-shell:coarse:after:right-0");

/**
 * The ×'s press box, 44 wide on a coarse pointer: a 44-wide button at a computer's width; on a phone a 34-wide one 5 dots
 * clear of the eye, whose box grows 5 dots to each side, so it meets the eye's box and never overlaps it.
 */
const REMOVE_TOUCH_BOX = cn(TOUCH_BOX_TALL, "shell:coarse:after:inset-x-0 max-shell:ml-[5px] max-shell:coarse:after:-inset-x-[5px]");

const CHIP_BUTTON =
  "flex h-full cursor-pointer items-center rounded-full outline-none transition-colors hover:bg-surf-accent hover:text-surf-on-accent focus-visible:ring-2 focus-visible:ring-surf-accent-ink";

const ICON_BUTTON = cn(CHIP_BUTTON, "w-[34px] flex-none justify-center text-surf-ink-muted shell:coarse:w-11 [&_svg]:size-4");

export function PhotoChip({ photo, onOpenMenu }: { photo: PhotoGuideState | null; onOpenMenu?: () => void }) {
  if (!photo) return null;
  const { label, percent } = photoChipText(photo.opacity);
  const words = (
    <>
      <CameraIcon aria-hidden className="size-4 flex-none max-shell:hidden" />
      <span data-photo-chip-words className={cn("whitespace-nowrap", !photo.shown && "text-surf-ink-muted")}>
        {label}
        <span className="text-surf-ink-muted max-shell:hidden"> ·</span> {percent}
      </span>
    </>
  );
  const labelClass = "flex h-full items-center gap-1.5 pr-1 pl-2.5 max-shell:pr-0 max-shell:pl-2";
  return (
    <div
      data-photo-chip
      className="absolute right-0 bottom-0 z-10 flex h-[34px] items-center rounded-full border border-surf-line bg-surf-ground text-[13px] text-surf-ink max-shell:h-7 max-shell:text-xs print:hidden"
    >
      {onOpenMenu ? (
        <button
          type="button"
          data-lock-exempt
          data-photo-chip-label
          title={PHOTO_GUIDE_COPY.button}
          onClick={onOpenMenu}
          className={cn(CHIP_BUTTON, LABEL_TOUCH_BOX, labelClass)}
        >
          {words}
        </button>
      ) : (
        <span data-photo-chip-label className={labelClass}>
          {words}
        </span>
      )}
      <span aria-hidden className="text-surf-ink-muted max-shell:hidden">
        ·
      </span>
      <button
        type="button"
        data-lock-exempt
        data-photo-chip-eye
        aria-label={photo.shown ? PHOTO_GUIDE_COPY.hidePhoto : PHOTO_GUIDE_COPY.showPhotoLabel}
        title={photo.shown ? PHOTO_GUIDE_COPY.hidePhoto : PHOTO_GUIDE_COPY.showPhotoLabel}
        onClick={() => setPhotoShown(!photo.shown)}
        className={cn(ICON_BUTTON, EYE_TOUCH_BOX)}
      >
        {photo.shown ? <EyeIcon aria-hidden /> : <EyeOffIcon aria-hidden />}
      </button>
      <span aria-hidden className="text-surf-ink-muted max-shell:hidden">
        ·
      </span>
      <button
        type="button"
        data-lock-exempt
        data-photo-chip-remove
        aria-label={PHOTO_GUIDE_COPY.removeLabel}
        title={PHOTO_GUIDE_COPY.removeLabel}
        onClick={() => dropTemplatePhoto()}
        className={cn(ICON_BUTTON, REMOVE_TOUCH_BOX)}
      >
        <XIcon aria-hidden />
      </button>
    </div>
  );
}
