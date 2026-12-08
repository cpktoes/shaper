---
created: 2026-12-08
title: Phase 19 code review — six notes left for later (the brand's circular import, invisible characters, a crafted PNG body, Firefox SVG logos, trimming, a double decode)
area: brand
severity: minor
files:
  - components/brand/your-brand.tsx
  - components/app-settings-dialog.tsx
  - components/brand/logo-picture.ts
  - lib/brand-preference.ts
  - components/print-sheets/sheet-images.ts
  - components/brand-provider.tsx
  - components/3d/board-scene.ts
source: the Phase 19 code review (19-REVIEW.md, 2026-12-08, 0 blockers, 2 warnings fixed before go-live); these six Info findings were filed rather than fixed by the orchestrator's call
resolves_phase:
---

# Phase 19 code review — six notes left for later

The deep review of the premium brand (Phase 19) found no blocker. Its two warnings (a save the server quietly refuses
was treated as landed; typed lines that failed to save said nothing) were fixed before go-live. These six notes were
judged not worth a change before the push and are kept here so they are not lost. None affects a free shaper.

## The six notes

- **IN-03 — a circular import.** `components/brand/your-brand.tsx` and `components/app-settings-dialog.tsx` import each
  other (the dialog's `GROUP_LABEL_CLASS`). Harmless today because both are modules with no top-level side effects; move
  the class name to a small shared file to break the loop.
- **IN-04 — the "can't be printed" note can name invisible characters.** When a pasted line carries a tab or another
  character the print font lacks, the note that says which characters won't print can show nothing visible for it.
  Show such characters by name ("a tab") or strip them on paste.
- **IN-05 — the server checks only the first 24 bytes of a stored PNG.** A crafted body (only the shaper's own account can
  store one) passes the signature and header checks and then fails every print of that shaper's own order form with
  `SHEET_PICTURES_FAILED`. Decode the picture once on the server or fall back to the wordmark when the browser cannot
  decode it, so a bad picture costs the shaper the logo, not the printout.
- **IN-06 is fixed; IN-07 — Firefox and SVG logos.** The SVG → PNG path (`logo-picture.ts`, drawing the SVG on a canvas)
  is proven in Chromium and WebKit only. Firefox may encode a blank PNG for an SVG with a `viewBox` and no `width`/`height`.
  Add a Firefox project to the upload spec or set explicit dimensions on the image before drawing.
- **IN-08 — `setBrandLine` does not trim.** The server trims; the provider does not, so a future caller comparing typed and
  stored values sees a mismatch on trailing spaces. Trim in the provider too.
- **IN-09 — a logo's data URL is decoded twice per hanging.** `board-scene.ts` reads the picture's size and then loads the
  texture from the same data URL. Decode once and reuse; a small saving on a phone.

## Done when

Each note is either fixed with a test or closed with a one-line reason, and this file moves to `completed/`.
