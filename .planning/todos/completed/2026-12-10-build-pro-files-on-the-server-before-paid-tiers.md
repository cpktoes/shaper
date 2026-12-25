---
created: 2026-12-10
title: Build the pro files (long sheet, STEP, 3D .dxf) on the server before paid tiers launch
area: premium
severity: major
files:
  - components/3d/use-cad-files.ts
  - components/3d/cad-files.worker.ts
  - components/template/export-preview-dialog.tsx
  - components/template/build-long-sheet-pdf.ts
  - lib/export/step.ts
  - lib/export/dxf.ts
source: the founder, 2026-12-10, on the Phase 20 go-live code review's WR-01 — "Ship as is, fix before M5"
resolves_phase: 26
---

Phase 20's premium lock is a lock on the buttons. The worker, the dynamic chunks and the long sheet's builder can be
reached from a free page by someone using developer tools, and `proFiles` is a client-side value (20-REVIEW.md WR-01).
That is acceptable while nothing is paid for. Before M5's paid tiers launch, make these files on the server, behind
`isPremiumClaims`, so only a paying account can get them. Keep Safari's rule that the save happens inside the tap: the
file has to be ready before the tap, or the tap starts a download link the server answers.
