/**
 * Every fixed word of the photo guide (Phase 23, D-02, D-04, D-08), in one place so no component writes a string of its
 * own. Buttons are in Title Case. `unreadable` is the planner's wording, waiting on the founder.
 */
export const PHOTO_GUIDE_COPY = {
  button: "Photo Guide",
  heading: "Photo Guide",
  upload: "Upload Photo…",
  replace: "Replace Photo…",
  pickAgain: "Pick the Tips Again",
  pickTitle: "PICK THE TIPS",
  cancel: "Cancel",
  done: "Done",
  tapNose: "Tap the nose tip",
  tapTail: "Tap the end of the tail, on the stringer",
  privacy: "The photo stays on this device only and is never saved with the board.",
  unreadable: "That file couldn't be opened as a picture. Try a JPEG or a PNG.",
} as const;
