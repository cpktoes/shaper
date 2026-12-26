"use client";

/**
 * The Camera button at the left end of TEMPLATE's VIEWER toolbar and its Trace a Photo menu (Phase 23, D-01, D-02, D-14,
 * D-17, D-21). In its own file so TEMPLATE's editor holds the same toolbar buttons it always did: it is appended last in
 * the toolbar's row, and the row draws right to left, so it is the leftmost button and nothing that was there moves.
 *
 * The menu is a Popover, not a Menu (a Menu's typeahead would take the See-through slider's keys), opened under the
 * button and kept inside the window on a phone, scrolling inside itself when the screen is too short for it. Its rows
 * are D-02's, in D-02's order (23-04): with a picture in, Replace Photo…, Pick the Tips Again, Show Photo, Crop to This
 * Board, See-through, Crop Width (quick 261220-k0m, drawn only while Crop to This Board is on), Remove Photo, then the
 * length note and the privacy line; with none, Upload Photo…, the shooting line (D-17) and the two notes. A small dot on the Camera says a picture is in, shown or hidden (D-01).
 *
 * Tracing from a photo comes with the low tier once charging is on (Phase 27, TIER-04). Until then it is open to
 * everyone, signed in or not, exactly as it always was (D-14), and so is a shaper whose record could not be read. For a
 * shaper whose tier lacks it the Camera keeps its place, size and colour and gains a small padlock at its corner; a press,
 * or a press on the chip's words, opens the lock window and never the menu or a file window. A photo already on the drawing
 * is left alone: nothing here takes it away, and the chip's eye and its remove keep working. The lock is only drawn here:
 * the photo never leaves the browser, so there is nothing for a server to refuse.
 *
 * It only changes what is seen — every control calls a photo-store setter and nothing else, never the board — so every
 * control is `data-lock-exempt`.
 */
import { CameraIcon, CropIcon, CrosshairIcon, EyeIcon, EyeOffIcon, Trash2Icon, UploadIcon } from "lucide-react";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { EditHoldContext, type EditHold } from "@/components/design/edit-hold";
import { sliderValue } from "@/components/design/slider-row";
import { lockedName, lockedNote } from "@/components/locks/lock-copy";
import { LockedNote, PadlockBadge } from "@/components/locks/padlock";
import { PlanLockDialog } from "@/components/locks/plan-lock-dialog";
import { useLock } from "@/components/locks/use-lock";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { ViewerToolbarButton } from "@/components/viewer/toolbar-button";
import { cn } from "@/lib/utils";
import {
  PHOTO_OPACITY_PERCENT,
  photoOpacityFromPercent,
  photoOpacityPercent,
  photoSeeThroughLabel,
  type PhotoLengthNote,
} from "@/lib/geometry/photo-guide-text";
import { PHOTO_GUIDE_COPY } from "./photo-guide-copy";
import type { PhotoGuideHostState } from "./photo-guide-host";
import {
  setPhotoCrop,
  setPhotoCropWidthShare,
  setPhotoOpacity,
  setPhotoShown,
  type PhotoGuideState,
} from "./photo-guide-store";

const ROW_CLASS =
  "flex min-h-9 w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-sm text-surf-ink outline-none hover:bg-surf-accent hover:text-surf-on-accent focus-visible:ring-2 focus-visible:ring-surf-accent-ink coarse:min-h-11 [&_svg]:size-4 [&_svg]:flex-none [&_svg]:text-surf-ink-muted hover:[&_svg]:text-surf-on-accent";

function MenuRow({ icon, children, onClick, row }: { icon: ReactNode; children: ReactNode; onClick: () => void; row: string }) {
  return (
    <button type="button" data-lock-exempt data-photo-row={row} className={ROW_CLASS} onClick={onClick}>
      {icon}
      {children}
    </button>
  );
}

/** A row that IS a switch (Show Photo, Crop to This Board): its icon and words are the switch's own name and press. */
function SwitchRow({
  icon,
  children,
  checked,
  onCheckedChange,
  row,
}: {
  icon: ReactNode;
  children: ReactNode;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  row: string;
}) {
  return (
    <Switch
      data-lock-exempt
      data-photo-row={row}
      checked={checked}
      onCheckedChange={(next) => onCheckedChange(next)}
      className={ROW_CLASS}
    >
      {icon}
      <span>{children}</span>
    </Switch>
  );
}

/**
 * The hold the See-through slider reports into: none. The picture is not part of the board (D-18), so moving it must make
 * no Undo step and must never pin TEMPLATE's ghost to the shape at the press (T-23-10). The shared Slider opens a hold on
 * every press through `EditHoldContext`, and the menu's portal still sits inside the design store's provider, so this
 * row hands the slider a hold of its own whose calls do nothing.
 */
const NO_EDIT_HOLD: EditHold = { beginHold: () => {}, endHold: () => {} };

/** The See-through row (D-02): its label in the house form, the slider over 10% to 90%, and Faint and Solid under it. */
function SeeThroughRow({ photo }: { photo: PhotoGuideState }) {
  const percent = photoOpacityPercent(photo.opacity);
  return (
    <EditHoldContext.Provider value={NO_EDIT_HOLD}>
      <div data-lock-exempt data-photo-row="see-through" className="px-2.5 pt-2 pb-1.5 coarse:pb-2">
        <div data-photo-see-through-label className="mb-2.5 text-sm text-surf-ink">
          {photoSeeThroughLabel(photo.opacity)}
        </div>
        <Slider
          data-lock-exempt
          value={percent}
          min={PHOTO_OPACITY_PERCENT.min}
          max={PHOTO_OPACITY_PERCENT.max}
          step={PHOTO_OPACITY_PERCENT.step}
          onValueChange={(v) => setPhotoOpacity(photoOpacityFromPercent(sliderValue(v)))}
          className="slider-accent"
          thumbAriaLabel={PHOTO_GUIDE_COPY.seeThrough}
          thumbAriaValueText={`${String(percent)}%`}
        />
        <div className="mt-1.5 flex justify-between text-xs text-surf-ink-muted">
          <span>{PHOTO_GUIDE_COPY.faint}</span>
          <span>{PHOTO_GUIDE_COPY.solid}</span>
        </div>
      </div>
    </EditHoldContext.Provider>
  );
}

/**
 * The Crop Width row (quick 261220-k0m, the founder 2026-12-20: "build the crop width slider"): See-through's own build —
 * the no-op hold (no Undo step, no ghost), lock-exempt, the raw accent Slider — with its label in the house form
 * (`Crop Width — 44 13/16"`), Narrow and Wide under the track's ends. The slider's view (`photoCropWidthSlider`, built by
 * the host) formats every number; a drag becomes a share of the picked length, and only a usable share is stored.
 */
function CropWidthRow({ slider }: { slider: NonNullable<PhotoGuideHostState["cropWidth"]> }) {
  return (
    <EditHoldContext.Provider value={NO_EDIT_HOLD}>
      <div data-lock-exempt data-photo-row="crop-width" className="px-2.5 pt-2 pb-1.5 coarse:pb-2">
        <div data-photo-crop-width-label className="mb-2.5 text-sm text-surf-ink">
          {PHOTO_GUIDE_COPY.cropWidth} — {slider.valueText}
        </div>
        <Slider
          data-lock-exempt
          value={slider.value}
          min={slider.min}
          max={slider.max}
          step={slider.step}
          onValueChange={(v) => {
            const share = slider.toShare(sliderValue(v));
            if (share !== null) setPhotoCropWidthShare(share);
          }}
          className="slider-accent"
          thumbAriaLabel={PHOTO_GUIDE_COPY.cropWidth}
          thumbAriaValueText={slider.valueText}
        />
        <div className="mt-1.5 flex justify-between text-xs text-surf-ink-muted">
          <span>{PHOTO_GUIDE_COPY.narrow}</span>
          <span>{PHOTO_GUIDE_COPY.wide}</span>
        </div>
      </div>
    </EditHoldContext.Provider>
  );
}

/**
 * The two notes D-02 and D-08 put under the menu's rows and at the foot of the Pick the Tips view: the length note, with
 * the board's live length in bold (built by `photoLengthNote`, never formatted here), then the privacy line.
 */
export function PhotoNotes({ lengthNote, className }: { lengthNote: PhotoLengthNote; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-1 text-xs leading-[1.45] text-surf-ink-muted", className)}>
      <p data-photo-length-note>
        {lengthNote.before}
        <b className="font-semibold text-surf-ink">{lengthNote.length}</b>
        {lengthNote.after}
      </p>
      <p data-photo-privacy-note>{PHOTO_GUIDE_COPY.privacy}</p>
    </div>
  );
}

/**
 * The Camera's 44-dot touch box on a coarse pointer (D-21): 5 dots out on either side and 10 below, never above. On an
 * upright iPhone the Camera sits right under the GUIDE tab, and a box that reached 5 dots up took a finger aimed just
 * under GUIDE (measured 2026-12-18, `e2e/phone-chrome.spec.ts`); grown downward, the tab strip keeps its own dots and the
 * drawing keeps the rest. On a phone nothing is drawn under the toolbar's row (no zoom row on a touch screen).
 */
const CAMERA_TOUCH_BOX =
  "coarse:relative coarse:after:absolute coarse:after:-inset-x-[5px] coarse:after:top-0 coarse:after:-bottom-[10px] coarse:after:content-['']";

/**
 * The dot that says a picture is in (D-01): at the Camera's top corner, in the accent ink with a ring of the ground colour
 * so it reads over the button's edge (sketch 028's `.dot`). Drawn whenever the store holds a picture, shown or hidden, so
 * a hidden picture is never forgotten. Decoration only: the button's name stays Trace a Photo.
 */
function PhotoDot() {
  return (
    <span
      data-photo-dot
      aria-hidden
      className="pointer-events-none absolute -top-1 -right-1 size-2.5 rounded-full border-2 border-surf-ground bg-surf-accent-ink"
    />
  );
}

export function PhotoGuideButton({ host }: { host: PhotoGuideHostState }) {
  const photo = host.photo;
  const hasPhoto = photo !== null;
  const photoLock = useLock("photo-trace");

  // One flag, `host.menuOpen`, opens the menu or the lock window, whichever this shaper gets. If the tier changes while
  // it is open (a visitor signs in from the lock window, or a plan ends with the menu open) it is closed, so the other
  // one never opens on its own: a shaper always presses the Camera for it.
  const padlocked = photoLock === "padlock";
  const wasPadlocked = useRef(padlocked);
  useLayoutEffect(() => {
    if (wasPadlocked.current === padlocked) return;
    wasPadlocked.current = padlocked;
    host.setMenuOpen(false);
  }, [padlocked, host]);

  if (photoLock === "padlock") {
    // Locked (D-06): the same button in the same place. The badge is drawn outside the layout and takes no press, so
    // nothing on the toolbar moves. The photo is read for the dot alone.
    return (
      <>
        <LockedNote note={lockedNote(PHOTO_GUIDE_COPY.button, "photo-trace")}>
          <ViewerToolbarButton
            label={lockedName(PHOTO_GUIDE_COPY.button, "photo-trace")}
            title=""
            data-photo-guide-button
            data-lock-exempt
            onClick={() => host.setMenuOpen(true)}
            className={cn("relative", CAMERA_TOUCH_BOX)}
          >
            <CameraIcon className="size-6" />
            {hasPhoto && <PhotoDot />}
            <PadlockBadge />
          </ViewerToolbarButton>
        </LockedNote>
        <PlanLockDialog subject="photo-trace" open={host.menuOpen} onOpenChange={host.setMenuOpen} />
      </>
    );
  }

  return (
    <Popover open={host.menuOpen} onOpenChange={(open) => host.setMenuOpen(open)}>
      <PopoverTrigger
        render={
          <ViewerToolbarButton
            label={PHOTO_GUIDE_COPY.button}
            data-photo-guide-button
            data-lock-exempt
            className={cn("relative data-popup-open:bg-surf-accent data-popup-open:text-surf-on-accent", CAMERA_TOUCH_BOX)}
          >
            <CameraIcon className="size-6" />
            {hasPhoto && <PhotoDot />}
          </ViewerToolbarButton>
        }
      />
      {/* Inside the window on any screen (the popup's own collision padding and its available height); on a short screen
          (the height rule, written inline) it also never takes more than the window less 8 dots each side, and scrolls. */}
      <PopoverContent
        data-photo-menu
        side="bottom"
        align="start"
        className="w-[300px] overscroll-contain p-1.5 [@media(max-height:500px)]:max-h-[min(var(--available-height),calc(100dvh-16px))]"
      >
        <div className="flex flex-col gap-0.5">
          <div className="mb-1 flex items-center gap-2 border-b border-surf-line-faint px-2.5 py-2">
            <CameraIcon className="size-4 text-surf-ink-muted" aria-hidden />
            <PopoverTitle>{PHOTO_GUIDE_COPY.heading}</PopoverTitle>
          </div>
          <MenuRow row="upload" icon={<UploadIcon aria-hidden />} onClick={host.chooseFile}>
            {hasPhoto ? PHOTO_GUIDE_COPY.replace : PHOTO_GUIDE_COPY.upload}
          </MenuRow>
          {!hasPhoto && (
            // D-17: the one line about the shot, straight under Upload Photo…, only before a picture is in.
            <p data-photo-shooting-line className="px-2.5 pt-0.5 pb-1.5 text-xs leading-[1.45] text-surf-ink-muted">
              {PHOTO_GUIDE_COPY.shooting}
            </p>
          )}
          {hasPhoto && (
            <>
              <MenuRow row="again" icon={<CrosshairIcon aria-hidden />} onClick={host.pickAgain}>
                {PHOTO_GUIDE_COPY.pickAgain}
              </MenuRow>
              <SwitchRow
                row="show"
                icon={photo.shown ? <EyeIcon aria-hidden /> : <EyeOffIcon aria-hidden />}
                checked={photo.shown}
                onCheckedChange={setPhotoShown}
              >
                {PHOTO_GUIDE_COPY.showPhoto}
              </SwitchRow>
              <SwitchRow row="crop" icon={<CropIcon aria-hidden />} checked={photo.crop} onCheckedChange={setPhotoCrop}>
                {PHOTO_GUIDE_COPY.crop}
              </SwitchRow>
              <SeeThroughRow photo={photo} />
              {photo.crop && host.cropWidth && <CropWidthRow slider={host.cropWidth} />}
              <MenuRow row="remove" icon={<Trash2Icon aria-hidden />} onClick={host.removePhoto}>
                {PHOTO_GUIDE_COPY.remove}
              </MenuRow>
            </>
          )}
          {host.problem !== null && (
            <p role="alert" data-photo-problem className="px-2.5 py-1.5 text-xs leading-[1.45] text-surf-warning-ink">
              {host.problem}
            </p>
          )}
          <PhotoNotes lengthNote={host.lengthNote} className="px-2.5 pt-1.5 pb-1" />
        </div>
      </PopoverContent>
    </Popover>
  );
}
