---
created: 2026-12-10
title: A channelled board's STEP file reads the wrong volume in Fusion 360
area: export
severity: major
files:
  - lib/export/step.ts
  - lib/export/step.test.ts
source: the founder's Fusion 360 check at Phase 20's go-live, 2026-12-10 — "Go live now, fix after"
resolves_phase:
---

Fusion 360 reads every STEP file without channels to within 0.5% of VOLUME. It reads every channelled one wrong, even
though OpenCascade reads each as one valid closed solid that agrees with the app:

| File | Fusion | OpenCascade |
|---|---|---|
| Shortboard-4-channels (20-01 sample) | 27.93 L | 29.22 L (VOLUME 29.217) |
| founder's Fish with channels, try 1 | 19.46 L | 29.23 L |
| founder's Fish with channels, try 2 | 34.98 L | 33.27 L |

The channel walls are the faces with the looser tolerances (4.5e-4 to 5.3e-4 mm, against 1e-7 everywhere else). Fusion
probably reads some wall faces or edges as facing the wrong way, or heals the gaps differently. The files are in the
founder's Downloads and must never be committed.

To fix: rework how `step.ts` writes the channel walls (exact shared edges, or the walls as their own faces with
parameter-space curves) until Fusion's volume agrees. Each try needs the founder's Fusion, so send him sample files.
Add a test on wall-edge tolerance.

## Resolved 2026-12-10 — quick 261210-iuj

Cause: zero-width strips kept as one face with no PCURVEs, so Fusion trimmed them wrong. Fixed by variant C (PCURVEs on every edge, plus the surface cut wherever a strip appears or vanishes). The founder read 29.23 / 34.02 / 29.61 L in Fusion, all right, and approved.
