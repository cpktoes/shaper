"use client";

/**
 * What the photo guide's button, menu and Pick the Tips view share (Phase 23, D-04, D-09): the menu's open state, the
 * one-line problem, the always-mounted file input and the pick in progress. `usePhotoGuideHost()` is called once, by
 * TEMPLATE's editor; `PhotoGuideHost` renders the file input and the pick view beside the page's other pop-ups, outside
 * the zoom provider that is keyed on the board's orientation, so turning a phone in the middle of a pick loses nothing.
 *
 * - Choosing a file clicks the hidden input inside the shaper's own tap (Safari opens no file window otherwise).
 * - A picture that loads opens the pick view on it, fresh. Done puts it in the store, letting go of the one it replaces;
 *   Cancel lets it go and leaves the store exactly as it was (a first upload leaves nothing; a cancelled Replace keeps
 *   the old picture and its picks).
 * - Pick the Tips Again opens the view on the store's own picture with its picks; Done moves the picks, Cancel changes
 *   nothing.
 * - A file that can't be opened leaves one plain line in the menu, which opens so the line is read.
 * - Crop Width's slider view (quick 261220-k0m) is built here, with a photo in, from the store's share and the board's
 *   live length and width in the shaper's own system, so the menu formats nothing itself.
 */
import { type ChangeEvent, useEffect, useRef, useState } from "react";
import type { PhotoPicks } from "@/lib/geometry/photo-guide";
import { photoCropWidthSlider, photoLengthNote, type PhotoLengthNote } from "@/lib/geometry/photo-guide-text";
import { useDesign } from "@/components/design/design-store";
import { useUnits } from "@/components/units-provider";
import {
  type LoadedPhoto,
  type PhotoGuideState,
  commitTemplatePhoto,
  dropTemplatePhoto,
  setPhotoPicks,
  usePhotoGuide,
} from "./photo-guide-store";
import { discardLoadedPhoto, loadPhoto, PhotoLoadError } from "./photo-load";
import { PHOTO_GUIDE_COPY } from "./photo-guide-copy";
import { PickTipsDialog } from "./pick-tips-dialog";

/** The pick in progress: the picture the view shows, the tips it opens with, and whether the picture is a new upload. */
export interface PendingPick {
  photo: LoadedPhoto;
  initialPicks: PhotoPicks | null;
  fresh: boolean;
}

export interface PhotoGuideHostState {
  /** The photo under the drawing now, or null. */
  photo: PhotoGuideState | null;
  menuOpen: boolean;
  setMenuOpen: (open: boolean) => void;
  /** The length note (D-02): the board's live length in the shaper's own system, in three parts. */
  lengthNote: PhotoLengthNote;
  /** Crop Width's slider (quick 261220-k0m): its dot, track, label and the share a drag makes; null with no photo. */
  cropWidth: ReturnType<typeof photoCropWidthSlider> | null;
  /** The one plain line the menu shows when a file couldn't be opened, or null. */
  problem: string | null;
  /** Opens the file window; called inside the shaper's tap. */
  chooseFile: () => void;
  /** Opens the pick view on the photo already in, with its tips where they were left. */
  pickAgain: () => void;
  /** Lets the photo go. */
  removePhoto: () => void;
  /** The pick the view is showing, or null when it is shut. */
  pending: PendingPick | null;
  finishPick: (picks: PhotoPicks) => void;
  cancelPick: () => void;
  /** The hidden file input's callback ref (the element is held as state, so nothing reads a ref during a draw). */
  bindInput: (input: HTMLInputElement | null) => void;
  onInputChange: (event: ChangeEvent<HTMLInputElement>) => void;
}

export function usePhotoGuideHost(): PhotoGuideHostState {
  const photo = usePhotoGuide();
  const { outline } = useDesign();
  const { system } = useUnits();
  const lengthNote = photoLengthNote(outline.length, system);
  const cropWidth = photo ? photoCropWidthSlider(photo.cropWidthShare, outline.length, outline.widePointWidth, system) : null;
  const [menuOpen, setMenuOpenState] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingPick | null>(null);
  const [input, bindInput] = useState<HTMLInputElement | null>(null);
  // A fresh picture not yet in the store, kept here too so it is let go of if the page closes mid-pick.
  const freshRef = useRef<LoadedPhoto | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (freshRef.current) discardLoadedPhoto(freshRef.current);
      freshRef.current = null;
    };
  }, []);

  function setMenuOpen(open: boolean) {
    setMenuOpenState(open);
    // The line answers the last file chosen; once the menu closes it has been read.
    if (!open) setProblem(null);
  }

  function chooseFile() {
    setProblem(null);
    input?.click();
    setMenuOpenState(false);
  }

  function onInputChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0] ?? null;
    // Cleared at once, so choosing the same file again still reads as a change.
    input.value = "";
    if (!file) return;
    loadPhoto(file).then(
      (loaded) => {
        if (!mountedRef.current) {
          discardLoadedPhoto(loaded);
          return;
        }
        if (freshRef.current) discardLoadedPhoto(freshRef.current);
        freshRef.current = loaded;
        setProblem(null);
        setPending({ photo: loaded, initialPicks: null, fresh: true });
      },
      (error: unknown) => {
        if (!mountedRef.current) return;
        // A file that is not a picture at all is told to try a JPEG or a PNG; a picture the browser could not open is not.
        setProblem(error instanceof PhotoLoadError && error.reason === "not-a-picture" ? PHOTO_GUIDE_COPY.notAPicture : PHOTO_GUIDE_COPY.unreadable);
        setMenuOpenState(true);
      },
    );
  }

  function pickAgain() {
    setMenuOpenState(false);
    if (!photo) return;
    setPending({ photo: { url: photo.url, width: photo.width, height: photo.height }, initialPicks: photo.picks, fresh: false });
  }

  function finishPick(picks: PhotoPicks) {
    if (!pending) return;
    if (pending.fresh) {
      commitTemplatePhoto(pending.photo, picks);
      freshRef.current = null;
    } else {
      setPhotoPicks(picks);
    }
    setPending(null);
  }

  function cancelPick() {
    if (!pending) return;
    if (pending.fresh) {
      discardLoadedPhoto(pending.photo);
      freshRef.current = null;
    }
    setPending(null);
  }

  function removePhoto() {
    dropTemplatePhoto();
    setMenuOpenState(false);
  }

  return {
    photo,
    lengthNote,
    cropWidth,
    menuOpen,
    setMenuOpen,
    problem,
    chooseFile,
    pickAgain,
    removePhoto,
    pending,
    finishPick,
    cancelPick,
    bindInput,
    onInputChange,
  };
}

/** The always-mounted file input and the Pick the Tips view. */
export function PhotoGuideHost({ host }: { host: PhotoGuideHostState }) {
  return (
    <>
      {/* `image/*` exactly: an iPhone then hands over a JPEG, and never listing HEIC keeps Safari from turning a JPEG into
          one. No `capture`, so the camera is offered, never forced. Outside the menu, which unmounts on close before iOS
          may deliver the change. */}
      <input
        ref={(element) => host.bindInput(element)}
        type="file"
        accept="image/*"
        hidden
        data-photo-input
        data-lock-exempt
        onChange={host.onInputChange}
      />
      <PickTipsDialog
        open={host.pending !== null}
        photo={host.pending?.photo ?? null}
        initialPicks={host.pending?.initialPicks ?? null}
        lengthNote={host.lengthNote}
        onCancel={host.cancelPick}
        onDone={host.finishPick}
      />
    </>
  );
}
