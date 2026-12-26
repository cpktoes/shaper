/**
 * Every fixed word of the photo guide (Phase 23, D-02, D-03, D-04, D-05, D-08, D-17), in one place so no component — this
 * plan's or a later one's — writes a string of its own. Buttons are in Title Case. The length note is built, with the
 * board's live length, by `photoLengthNote` in `lib/geometry/photo-guide-text.ts`. `notAPicture` and `unreadable` are the planner's wording,
 * waiting on the founder.
 */
export const PHOTO_GUIDE_COPY = {
  button: "Trace a Photo",
  heading: "Trace a Photo",
  upload: "Upload Photo…",
  replace: "Replace Photo…",
  pickAgain: "Pick the Tips Again",
  pickTitle: "PICK THE TIPS",
  cancel: "Cancel",
  done: "Done",
  tapNose: "Tap the nose tip",
  tapTail: "Tap the end of the tail, on the stringer",
  privacy: "The photo stays on this device only and is never saved with the board.",
  notAPicture: "That file couldn't be opened as a picture. Try a JPEG or a PNG.",
  // The planner's wording for a picture file the browser could not open (very large or damaged), waiting on the founder.
  unreadable: "That picture couldn't be opened here. It may be very large or damaged — try a smaller copy of it.",
  showPhoto: "Show Photo",
  crop: "Crop to This Board",
  seeThrough: "See-through",
  faint: "Faint",
  solid: "Solid",
  // Crop Width (quick 261220-k0m): the row's name and the words under its two ends.
  cropWidth: "Crop Width",
  narrow: "Narrow",
  wide: "Wide",
  remove: "Remove Photo",
  shooting: "Best from straight above and well back — a close or angled shot bends the outline.",
  chipLabel: "Photo",
  hidePhoto: "Hide the photo",
  showPhotoLabel: "Show the photo",
  removeLabel: "Remove the photo",
  noseChip: "NOSE",
  tailChip: "TAIL",
  noseTip: "Nose tip",
  tailTip: "Tail tip",
  slideNose: "Slide 1 onto the nose tip",
  slideTail: "Slide 2 onto the end of the tail, on the stringer",
  fineTune: "Drag either point to fine-tune, then press Done.",
  // The founder approved this wording on 2026-12-20 (quick 261220-k0m: "yes, mention arrows").
  hintFine:
    "Scroll or use + to zoom in on a tip; drag the photo to move it. The arrow keys nudge the last tip you touched — hold Shift for bigger steps.",
  hintCoarse: "Pinch to zoom in on a tip; two fingers move the photo.",
  zoomIn: "Zoom in",
  zoomOut: "Zoom out",
} as const;
