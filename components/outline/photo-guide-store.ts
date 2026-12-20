/**
 * The traced photo's one home (Phase 23, D-16, D-18): a module-level store holding at most one photo and its two picks,
 * outside the design state entirely. It is never written to localStorage, IndexedDB, the open-board copy, a snapshot, a
 * board file, the undo history or any request; it reaches the drawing only as a prop handed down by TEMPLATE's editor.
 *
 * A module store lives as long as the page does, so the photo stays while the shaper moves between design pages and is
 * gone after a reload. It never holds a picture without picks: a picture only arrives here when the shaper presses Done
 * on the Pick the Tips view. Every object URL it lets go of is revoked at once (T-23-05).
 *
 * Beside the picture and its picks it holds how the photo is shown — shown or hidden, its see-through, Crop to This Board
 * and Crop Width's share of the picked length (quick 261220-k0m, null = automatic) — and lets go of all of them with the
 * photo. A new picture starts Crop Width at automatic; new picks on the same picture keep it.
 *
 * Read with `usePhotoGuide()` (`useSyncExternalStore`, null in the server's HTML).
 */
import { useSyncExternalStore } from "react";
import type { PhotoPicks } from "@/lib/geometry/photo-guide";

/** A picture as the loader hands it over: an object URL of the browser's own JPEG redraw and its pixel size. */
export interface LoadedPhoto {
  url: string;
  width: number;
  height: number;
}

/** The photo under TEMPLATE's drawing: the picture, its two picks in its own pixels, and how it is shown. */
export interface PhotoGuideState extends LoadedPhoto {
  picks: PhotoPicks;
  shown: boolean;
  opacity: number;
  crop: boolean;
  /**
   * The crop band's width as a share of the picked tip-to-tip length; null = automatic (today's rule). Kept as a share so
   * it holds still on the picture when the template's length or width changes (quick 261220-k0m).
   */
  cropWidthShare: number | null;
}

/** How see-through a new photo starts: 35% (D-02). */
export const PHOTO_OPACITY_DEFAULT = 0.35;

let state: PhotoGuideState | null = null;
const listeners = new Set<() => void>();

function publish(next: PhotoGuideState | null) {
  state = next;
  for (const listener of listeners) listener();
}

/** Hears every change to the store; answers the function that stops listening. */
export function subscribePhotoGuide(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The photo now, or null. */
export function getPhotoGuide(): PhotoGuideState | null {
  return state;
}

function getServerPhotoGuide(): PhotoGuideState | null {
  return null;
}

/** The photo now, or null, re-read on every change. Null in the server's HTML. */
export function usePhotoGuide(): PhotoGuideState | null {
  return useSyncExternalStore(subscribePhotoGuide, getPhotoGuide, getServerPhotoGuide);
}

/**
 * Puts a picture and its picks under the drawing, shown, at 35% and cropped to the board. The picture it replaces, if
 * it is a different one, is let go of (its object URL revoked).
 */
export function commitTemplatePhoto(photo: LoadedPhoto, picks: PhotoPicks): void {
  if (state && state.url !== photo.url) URL.revokeObjectURL(state.url);
  publish({
    url: photo.url,
    width: photo.width,
    height: photo.height,
    picks,
    shown: true,
    opacity: PHOTO_OPACITY_DEFAULT,
    crop: true,
    cropWidthShare: null,
  });
}

function setField<K extends "picks" | "shown" | "opacity" | "crop" | "cropWidthShare">(key: K, value: PhotoGuideState[K]) {
  if (!state || state[key] === value) return;
  publish({ ...state, [key]: value });
}

/** New picks on the same picture (Pick the Tips Again). Nothing happens when there is no photo. */
export function setPhotoPicks(picks: PhotoPicks): void {
  setField("picks", picks);
}

/** Shows or hides the photo. Nothing happens when there is no photo. */
export function setPhotoShown(shown: boolean): void {
  setField("shown", shown);
}

/** How see-through the photo is, 0 to 1. Nothing happens when there is no photo. */
export function setPhotoOpacity(opacity: number): void {
  setField("opacity", opacity);
}

/** Crops the photo to the picked board, or not. Nothing happens when there is no photo. */
export function setPhotoCrop(crop: boolean): void {
  setField("crop", crop);
}

/**
 * Crop Width, as a share of the picked tip-to-tip length (quick 261220-k0m). A share that is not a real positive number is
 * ignored, so the picture can never vanish or draw at a width that is not a number. Nothing happens when there is no photo.
 */
export function setPhotoCropWidthShare(share: number): void {
  if (!Number.isFinite(share) || share <= 0) return;
  setField("cropWidthShare", share);
}

/** Lets the photo go: its object URL revoked and the store empty. */
export function dropTemplatePhoto(): void {
  if (!state) return;
  URL.revokeObjectURL(state.url);
  publish(null);
}
