import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  PHOTO_OPACITY_DEFAULT,
  commitTemplatePhoto,
  dropTemplatePhoto,
  getPhotoGuide,
  setPhotoCrop,
  setPhotoCropWidthShare,
  setPhotoOpacity,
  setPhotoPicks,
  setPhotoShown,
  subscribePhotoGuide,
} from "./photo-guide-store";
import type { PhotoPicks } from "@/lib/geometry/photo-guide";

/**
 * The traced photo's store (Phase 23, D-16, T-23-05): one photo or none, every object URL it lets go of revoked, and
 * nothing in it ever touching storage.
 */

const PICKS: PhotoPicks = { nose: { x: 100, y: 20 }, tail: { x: 100, y: 900 } };
const OTHER_PICKS: PhotoPicks = { nose: { x: 110, y: 30 }, tail: { x: 90, y: 880 } };
const PHOTO = { url: "blob:photo-1", width: 400, height: 1000 };
const PHOTO_2 = { url: "blob:photo-2", width: 800, height: 600 };

let revoke: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  revoke = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  dropTemplatePhoto();
  revoke.mockClear();
});

afterEach(() => {
  revoke.mockRestore();
});

describe("photo-guide-store", () => {
  it("a committed photo is shown, at 35%, cropped, with its picks", () => {
    commitTemplatePhoto(PHOTO, PICKS);
    expect(getPhotoGuide()).toEqual({ ...PHOTO, picks: PICKS, shown: true, opacity: PHOTO_OPACITY_DEFAULT, crop: true, cropWidthShare: null });
    expect(PHOTO_OPACITY_DEFAULT).toBe(0.35);
  });

  it("commit then drop revokes the URL once and empties the store", () => {
    commitTemplatePhoto(PHOTO, PICKS);
    dropTemplatePhoto();
    expect(revoke).toHaveBeenCalledTimes(1);
    expect(revoke).toHaveBeenCalledWith(PHOTO.url);
    expect(getPhotoGuide()).toBeNull();
    dropTemplatePhoto();
    expect(revoke).toHaveBeenCalledTimes(1);
  });

  it("a commit over a different picture revokes the old one", () => {
    commitTemplatePhoto(PHOTO, PICKS);
    commitTemplatePhoto(PHOTO_2, OTHER_PICKS);
    expect(revoke).toHaveBeenCalledTimes(1);
    expect(revoke).toHaveBeenCalledWith(PHOTO.url);
    expect(getPhotoGuide()?.url).toBe(PHOTO_2.url);
  });

  it("a commit of the same picture with new picks revokes nothing", () => {
    commitTemplatePhoto(PHOTO, PICKS);
    commitTemplatePhoto(PHOTO, OTHER_PICKS);
    expect(revoke).not.toHaveBeenCalled();
    expect(getPhotoGuide()?.picks).toEqual(OTHER_PICKS);
  });

  it("the setters change one field each, and do nothing on an empty store", () => {
    const heard = vi.fn();
    const stop = subscribePhotoGuide(heard);
    setPhotoPicks(OTHER_PICKS);
    setPhotoShown(false);
    setPhotoOpacity(0.8);
    setPhotoCrop(false);
    expect(getPhotoGuide()).toBeNull();
    expect(heard).not.toHaveBeenCalled();

    commitTemplatePhoto(PHOTO, PICKS);
    setPhotoShown(false);
    expect(getPhotoGuide()).toMatchObject({ shown: false, opacity: 0.35, crop: true, picks: PICKS });
    setPhotoOpacity(0.8);
    expect(getPhotoGuide()).toMatchObject({ shown: false, opacity: 0.8, crop: true, picks: PICKS });
    setPhotoCrop(false);
    expect(getPhotoGuide()).toMatchObject({ shown: false, opacity: 0.8, crop: false, picks: PICKS });
    setPhotoPicks(OTHER_PICKS);
    expect(getPhotoGuide()).toMatchObject({ shown: false, opacity: 0.8, crop: false, picks: OTHER_PICKS, url: PHOTO.url });
    expect(revoke).not.toHaveBeenCalled();
    stop();
  });

  it("Crop Width's share starts automatic, changes only itself, and goes with a new picture", () => {
    const heard = vi.fn();
    const stop = subscribePhotoGuide(heard);
    setPhotoCropWidthShare(0.2);
    expect(getPhotoGuide()).toBeNull();
    expect(heard).not.toHaveBeenCalled();

    commitTemplatePhoto(PHOTO, PICKS);
    expect(getPhotoGuide()?.cropWidthShare).toBeNull();
    const before = getPhotoGuide();
    setPhotoCropWidthShare(0.2);
    expect(getPhotoGuide()).toEqual({ ...before, cropWidthShare: 0.2 });
    // A share that is not a real positive number is ignored.
    for (const bad of [0, -0.1, Number.NaN, Number.POSITIVE_INFINITY]) {
      setPhotoCropWidthShare(bad);
      expect(getPhotoGuide()?.cropWidthShare).toBe(0.2);
    }
    // Pick the Tips Again keeps it.
    setPhotoPicks(OTHER_PICKS);
    expect(getPhotoGuide()).toMatchObject({ picks: OTHER_PICKS, cropWidthShare: 0.2 });
    // Crop off and on keeps it.
    setPhotoCrop(false);
    setPhotoCrop(true);
    expect(getPhotoGuide()?.cropWidthShare).toBe(0.2);
    // A new picture starts it at automatic.
    commitTemplatePhoto(PHOTO_2, PICKS);
    expect(getPhotoGuide()?.cropWidthShare).toBeNull();
    stop();
  });

  it("subscribers hear each change once", () => {
    const heard = vi.fn();
    const stop = subscribePhotoGuide(heard);
    commitTemplatePhoto(PHOTO, PICKS);
    expect(heard).toHaveBeenCalledTimes(1);
    setPhotoShown(false);
    expect(heard).toHaveBeenCalledTimes(2);
    setPhotoShown(false); // no change, nothing heard
    expect(heard).toHaveBeenCalledTimes(2);
    dropTemplatePhoto();
    expect(heard).toHaveBeenCalledTimes(3);
    stop();
    commitTemplatePhoto(PHOTO, PICKS);
    expect(heard).toHaveBeenCalledTimes(3);
  });
});
