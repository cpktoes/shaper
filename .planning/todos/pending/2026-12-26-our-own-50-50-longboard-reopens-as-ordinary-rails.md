---
created: 2026-12-26
title: Our own 50/50 Longboard .brd reopens with ordinary rails and a cut it never had
area: brd-import
files:
  - lib/export/brd-fit-preview.ts
---

## Problem

Found while building quick 261226-skr. Opening a .brd the app itself exported does not reliably bring back Symmetrical rails:

- The stock Longboard with no bottom cut already opens as ordinary rails with an invented belly (before and after 261226-skr).
- Of eight Longboards tried, six came back Symmetrical before 261226-skr and four do after it.
- With a 3/8" belly it came back Symmetrical with a 1/4" belly (5.04 mm at its worst spot, 2.2 s); it now comes back with ordinary rails
  and a Tri-Plane (5.15 mm, 4.0 s). The worst spot is always about 5 mm, an inch from the nose tip.
- The log sample (S4) fits better than before (1.64 to 1.41 mm) but still opens with Symmetrical off.

Under Symmetrical rails a belly now shows only inboard of the roll, so two readings of the same section tie and the import has no reason
to prefer 50/50.

## Solution

On a near tie prefer the simpler reading: Symmetrical rails and no cut, or one cut, over ordinary rails plus an invented cut. Look at the
nose tip's 5 mm miss separately. Prove it on the app's own exported boards (round trip) and on the founder's sample files, which must not
fit worse.
