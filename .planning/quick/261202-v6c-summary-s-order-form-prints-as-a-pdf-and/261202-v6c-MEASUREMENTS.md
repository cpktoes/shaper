# Today's printed sheets, measured at the computer's print size

Written by `e2e/tools/measure.sheets.ts` (quick 261202-v6c, plan 01) from `measurements/*.json`. Plans 02-06 build each page of the PDF from this file. Every figure was read off SUMMARY in print media in headless Chromium at the computer's print width (the sheet pinned to the printable box by `order-form.css` and `use-print-fit.ts`), boxes in millimetres from the sheet's own top-left corner, type in points (CSS px × 0.75), colours as the browser reports them. Dots become millimetres through `inchesToMm`.

## The sheet

Every sheet measured **194.06 × 262.08 mm** — the printable page less the 8 mm margin, with half a percent spare in height (the CSS: width `min(8.5in, 8.27in) − 16mm` = 8.27in less 16 mm; height `(min(11in, 11.69in) − 16mm) × 0.995`). Note that 8.27in is 210.058 mm, 0.058 mm wider than A4: the PDF's sheet is exactly A4 less both margins (194 mm), which is the same sheet to within a fortieth of a millimetre.

The sheet's own border, padding and the gap between its bands, as the browser reports them:

- First element of page 1 (the header band): 1.85, 1.85, 190.35 × 31 mm. The CSS asks for a 1.5-dot sheet border, but the browser lays a border out at a whole dot: 1 dot (0.26 mm). Padding is 6 dots (1.59 mm), so content starts 1.85 mm in; bands are 4 dots (1.06 mm) apart (`gap-1`). Every border and rule on the sheet that the CSS gives as 1.5 dots is likewise 1 dot (0.26 mm) here.

## How to read the tables, and what the browser does that the CSS does not say

- Boxes are the element's border box from the sheet's top-left corner; type is the computed size in points (dots × 0.75); a `track` figure is letter-spacing as a share of the type size.
- **Borders lay out at a whole dot.** The CSS gives the sheet, the strip's rule and page 1's rails 1.5 dots; the browser draws 1 dot (0.26 mm). The PDF uses 0.265 mm for every one of them.
- **A text baseline is not where the font metrics alone put it.** The browser rounds a font's ascent and descent to whole dots and floors the half-leading, so a baseline sits at `floor((line − (ascent + descent)) / 2) + ascent` dots below the line's top. Page 2's strip and page mark baselines in `order-form-layout.ts` (4.498 mm and 3.704 mm) and a caption's (4.235 mm with a note beside it, 3.97 mm alone) are worked that way and checked against the measured logo and link boxes.
- **The column's space-sharing is plain flexbox.** Page 2's Rail Bands row and the Fin Placement box share what the Shaper Use Only box leaves in 1.6 : 1, but neither shrinks under its own content (`min-height: min-content`): on the Shortboard the Fin Placement box is held at its content height (79.88 mm, a hair over its 79.55 mm share) and the rail row takes the rest (126.97 mm).
- **Letter-spaced text is measured with the spacing after its last letter too** (the `Shaping Data` spine label's 34.52 mm includes one trailing space of 0.15 em).

## Page 1 — the order form

Measured on **shortboard-flat** (imperial); 13 measurements of this page in all (shortboard-flat imperial, shortboard-flat metric, shortboard-blank imperial, shortboard-blank metric, shortboard-custom-rocker imperial, quad imperial, quad metric, bottom-one-cut imperial, bottom-one-cut metric, bottom-tables-own-sheet imperial, bottom-notes-own-sheet imperial, bottom-split-12ft imperial, bottom-split-12ft metric).

### Boxes and fills

| Part | Box x, y, w × h (mm) | Border (mm) / radius / fill | Set by |
|---|---|---|---|
| div | 1.85, 1.85, 65.95 × 31 | border 0.26/0.26/0.26/0.26 rgb(31, 42, 59), radius 0.79 | — |
| div.order-form-spine | 68.86, 1.85, 6.35 × 31 | border 0.26/0.26/0.26/0.26 rgb(31, 42, 59), radius 0.79, fill color(srgb 0.911373 0.951373 0.944314) | .order-form-spine (24 dots wide, print shade fill) |
| span.order-form-value | 90.64, 5.47, 101.57 × 5.5 | border 0/0/0.26/0 rgb(31, 42, 59) | .order-form-value → --order-form-value (order-form.css) |
| span.order-form-value | 88.05, 14.6, 104.15 × 5.5 | border 0/0/0.26/0 rgb(31, 42, 59) | .order-form-value → --order-form-value (order-form.css) |
| span.order-form-value | 93.81, 23.73, 38.84 × 5.5 | border 0/0/0.26/0 rgb(31, 42, 59) | .order-form-value → --order-form-value (order-form.css) |
| span.order-form-value | 154.35, 23.73, 37.85 × 5.5 | border 0/0/0.26/0 rgb(31, 42, 59) | .order-form-value → --order-form-value (order-form.css) |
| div.order-form-spine | 1.85, 33.91, 6.35 × 190.49 | border 0.26/0.26/0.26/0.26 rgb(31, 42, 59), radius 0.79, fill color(srgb 0.911373 0.951373 0.944314) | .order-form-spine (24 dots wide, print shade fill) |
| div.order-form-band-dims | 9.26, 33.91, 182.94 × 14.09 | border 0.26/0.26/0.26/0.26 rgb(31, 42, 59), radius 0.79 | .order-form-band-dims |
| div | 9.52, 34.18, 26.09 × 13.56 | border 0/0.26/0/0 rgb(31, 42, 59) | — |
| div | 35.62, 34.18, 26.1 × 13.56 | border 0/0.26/0/0 rgb(31, 42, 59) | — |
| div | 61.72, 34.18, 26.09 × 13.56 | border 0/0.26/0/0 rgb(31, 42, 59) | — |
| div | 87.81, 34.18, 26.1 × 13.56 | border 0/0.26/0/0 rgb(31, 42, 59) | — |
| div | 113.91, 34.18, 26.09 × 13.56 | border 0/0.26/0/0 rgb(31, 42, 59) | — |
| div | 140.01, 34.18, 26.1 × 13.56 | border 0/0.26/0/0 rgb(31, 42, 59) | — |
| div.order-form-left-col | 9.26, 49.06, 58.54 × 175.34 | border 0.26/0.26/0.26/0.26 rgb(31, 42, 59), radius 0.79 | .order-form-left-col (32% of the column) |
| div | 9.52, 49.33, 58.01 × 5.82 | border 0/0/0.26/0 rgb(31, 42, 59) | — |
| div.order-form-rocker | 68.86, 49.06, 123.35 × 31.56 | border 0.26/0.26/0.26/0.26 rgb(31, 42, 59), radius 0.79 | .order-form-rocker |
| div | 69.12, 49.33, 122.82 × 5.82 | border 0/0/0.26/0 rgb(31, 42, 59) | — |
| div | 68.86, 81.68, 123.35 × 142.72 | border 0.26/0.26/0.26/0.26 rgb(31, 42, 59), radius 0.79 | — |
| div | 69.12, 81.95, 122.82 × 5.82 | border 0/0/0.26/0 rgb(31, 42, 59) | — |
| div.order-form-spine | 1.85, 225.46, 6.35 × 28.42 | border 0.26/0.26/0.26/0.26 rgb(31, 42, 59), radius 0.79, fill color(srgb 0.911373 0.951373 0.944314) | .order-form-spine (24 dots wide, print shade fill) |
| div.order-form-left-col | 9.26, 225.46, 58.54 × 28.42 | border 0.26/0.26/0.26/0.26 rgb(31, 42, 59), radius 0.79 | .order-form-left-col (32% of the column) |
| div | 9.52, 225.73, 58.01 × 5.03 | border 0/0/0.26/0 rgb(31, 42, 59) | — |
| span.order-form-value | 25.14, 235.62, 40.27 × 5.5 | border 0/0/0.26/0 rgb(31, 42, 59) | .order-form-value → --order-form-value (order-form.css) |
| span.order-form-value | 31.26, 243.24, 34.16 × 5.5 | border 0/0/0.26/0 rgb(31, 42, 59) | .order-form-value → --order-form-value (order-form.css) |
| div | 68.86, 225.46, 40.41 × 28.42 | border 0.26/0.26/0.26/0.26 rgb(31, 42, 59), radius 0.79 | — |
| div | 69.12, 225.73, 39.88 × 5.03 | border 0/0/0.26/0 rgb(31, 42, 59) | — |
| select.order-form-value | 71.24, 233.19, 35.64 × 7.41 | border 0.26/0.26/0.26/0.26 rgb(31, 42, 59), radius 0.53, fill rgb(255, 255, 255) | .order-form-value → --order-form-value (order-form.css) |
| div | 110.32, 225.46, 40.41 × 28.42 | border 0.26/0.26/0.26/0.26 rgb(31, 42, 59), radius 0.79 | — |
| div | 110.59, 225.73, 39.88 × 5.03 | border 0/0/0.26/0 rgb(31, 42, 59) | — |
| span | 112.7, 236.71, 3.6 × 3.6 | border 0.26/0.26/0.26/0.26 rgb(31, 42, 59) | — |
| span | 112.7, 244.06, 3.6 × 3.6 | border 0.26/0.26/0.26/0.26 rgb(31, 42, 59) | — |
| div | 151.79, 225.46, 40.41 × 28.42 | border 0.26/0.26/0.26/0.26 rgb(31, 42, 59), radius 0.79 | — |
| div | 152.06, 225.73, 39.88 × 5.03 | border 0/0/0.26/0 rgb(31, 42, 59) | — |
| span | 154.17, 236.71, 3.6 × 3.6 | border 0.26/0.26/0.26/0.26 rgb(31, 42, 59) | — |
| span | 154.17, 244.06, 3.6 × 3.6 | border 0.26/0.26/0.26/0.26 rgb(31, 42, 59) | — |

### Text

| Part | Box x, y, w × h (mm) | Type | Set by |
|---|---|---|---|
| "Rider Info" | 69.65, 6.13, 4.76 × 22.45 | 9 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-caption → --order-form-caption (order-form.css) |
| "Name:" | 76.27, 5.74, 13.31 × 4.76 | 9 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-caption → --order-form-caption (order-form.css) |
| "Ph #:" | 76.27, 14.87, 10.73 × 4.76 | 9 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-caption → --order-form-caption (order-form.css) |
| "Height:" | 76.27, 23.99, 16.49 × 4.76 | 9 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-caption → --order-form-caption (order-form.css) |
| "Weight:" | 135.82, 23.99, 17.47 × 4.76 | 9 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-caption → --order-form-caption (order-form.css) |
| "Surfboard Shape and Design" | 2.65, 97.04, 4.76 × 64.24 | 9 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-caption → --order-form-caption (order-form.css) |
| "Length" | 11.64, 36.41, 21.6 × 3.18 | 9 pt, w800, track 0.15 em, uppercase, rgb(86, 97, 113) | .order-form-caption → --order-form-caption (order-form.css) |
| "6'2"" | 11.64, 40.37, 21.6 × 5.13 | 12.65 pt, w800, rgb(31, 42, 59) | .order-form-dim → --order-form-dim (order-form.css) |
| "Nose" | 37.74, 36.41, 21.6 × 3.18 | 9 pt, w800, track 0.15 em, uppercase, rgb(86, 97, 113) | .order-form-caption → --order-form-caption (order-form.css) |
| "11 1/4"" | 37.74, 40.37, 21.6 × 5.13 | 12.65 pt, w800, rgb(31, 42, 59) | .order-form-dim → --order-form-dim (order-form.css) |
| "Widepoint" | 63.83, 36.41, 21.6 × 3.18 | 9 pt, w800, track 0.15 em, uppercase, rgb(86, 97, 113) | .order-form-caption → --order-form-caption (order-form.css) |
| "18 3/4"" | 63.83, 40.37, 21.6 × 5.13 | 12.65 pt, w800, rgb(31, 42, 59) | .order-form-dim → --order-form-dim (order-form.css) |
| "Offset" | 89.93, 36.41, 21.6 × 3.18 | 9 pt, w800, track 0.15 em, uppercase, rgb(86, 97, 113) | .order-form-caption → --order-form-caption (order-form.css) |
| "-1"" | 89.93, 40.37, 21.6 × 5.13 | 12.65 pt, w800, rgb(31, 42, 59) | .order-form-dim → --order-form-dim (order-form.css) |
| "Tail" | 116.03, 36.41, 21.6 × 3.18 | 9 pt, w800, track 0.15 em, uppercase, rgb(86, 97, 113) | .order-form-caption → --order-form-caption (order-form.css) |
| "14 3/16"" | 116.03, 40.37, 21.6 × 5.13 | 12.65 pt, w800, rgb(31, 42, 59) | .order-form-dim → --order-form-dim (order-form.css) |
| "Thickness" | 142.12, 36.41, 21.6 × 3.18 | 9 pt, w800, track 0.15 em, uppercase, rgb(86, 97, 113) | .order-form-caption → --order-form-caption (order-form.css) |
| "2 1/4"" | 142.12, 40.37, 21.6 × 5.13 | 12.65 pt, w800, rgb(31, 42, 59) | .order-form-dim → --order-form-dim (order-form.css) |
| "Volume" | 168.22, 36.41, 21.6 × 3.18 | 9 pt, w800, track 0.15 em, uppercase, rgb(86, 97, 113) | .order-form-caption → --order-form-caption (order-form.css) |
| "28.8 L" | 168.22, 40.37, 21.6 × 5.13 | 12.65 pt, w800, rgb(31, 42, 59) | .order-form-dim → --order-form-dim (order-form.css) |
| "Rail Sections" | 11.11, 50.65, 30.57 × 3.18 | 9 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-caption → --order-form-caption (order-form.css) |
| "overleaf" | 53.08, 50.12, 12.87 × 3.97 | 9 pt, w700, rgb(86, 97, 113) | .order-form-micro → --order-form-micro (order-form.css) |
| "Nose" | 10.58, 56.21, 55.89 × 4.76 | 9 pt, w800, track 0.15 em, uppercase, rgb(86, 97, 113) | .order-form-micro → --order-form-micro (order-form.css) |
| "0" | 64.23, 90.98, 1.84 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "1" | 55.71, 90.98, 1.19 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "2" | 46.57, 90.98, 1.77 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "3" | 37.71, 90.98, 1.8 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "4" | 28.82, 90.98, 1.88 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "5" | 20.05, 90.98, 1.73 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "0" | 10.96, 88.93, 1.84 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "1" | 11.61, 80.09, 1.19 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "Center" | 10.58, 112.18, 55.89 × 4.76 | 9 pt, w800, track 0.15 em, uppercase, rgb(86, 97, 113) | .order-form-micro → --order-form-micro (order-form.css) |
| "0" | 64.39, 149.66, 1.84 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "1" | 56.95, 149.66, 1.19 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "2" | 48.88, 149.66, 1.78 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "3" | 41.1, 149.66, 1.8 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "4" | 33.29, 149.66, 1.88 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "5" | 25.59, 149.66, 1.73 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "6" | 17.78, 149.66, 1.81 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "0" | 10.69, 147.86, 1.84 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "1" | 11.34, 140.09, 1.19 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "2" | 10.75, 132.32, 1.78 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "Tail" | 10.58, 168.16, 55.89 × 4.76 | 9 pt, w800, track 0.15 em, uppercase, rgb(86, 97, 113) | .order-form-micro → --order-form-micro (order-form.css) |
| "0" | 64.39, 202.96, 1.84 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "1" | 56.95, 202.96, 1.19 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "2" | 48.88, 202.96, 1.78 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "3" | 41.1, 202.96, 1.8 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "4" | 33.29, 202.96, 1.88 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "5" | 25.59, 202.96, 1.73 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "6" | 17.78, 202.96, 1.81 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "0" | 10.69, 201.15, 1.84 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "1" | 11.34, 193.38, 1.19 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "Rocker" | 70.71, 50.65, 16.16 × 3.18 | 9 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-caption → --order-form-caption (order-form.css) |
| "Thickness above, rocker below" | 142.22, 50.12, 48.13 × 3.97 | 9 pt, w700, rgb(86, 97, 113) | .order-form-micro → --order-form-micro (order-form.css) |
| "7/16"" | 71.88, 59.88, 8.3 × 3.97 | 9.04 pt, w700, rgb(31, 42, 59) | — |
| "1 5/16"" | 88.42, 59.88, 10.56 × 3.97 | 9.04 pt, w700, rgb(31, 42, 59) | — |
| "2 1/4"" | 125.88, 59.88, 9.29 × 3.97 | 9.04 pt, w700, rgb(31, 42, 59) | — |
| "1 9/16"" | 162.03, 59.88, 10.65 × 3.97 | 9.04 pt, w700, rgb(31, 42, 59) | — |
| "15/16"" | 179.86, 59.88, 9.8 × 3.97 | 9.04 pt, w700, rgb(31, 42, 59) | — |
| "4 1/2"" | 71.38, 71.58, 9.29 × 3.97 | 9.04 pt, w700, rgb(31, 42, 59) | — |
| "1 1/4"" | 89.37, 71.58, 8.66 × 3.97 | 9.04 pt, w700, rgb(31, 42, 59) | — |
| "3/8"" | 163.79, 71.58, 7.13 × 3.97 | 9.04 pt, w700, rgb(31, 42, 59) | — |
| "2"" | 183.15, 71.58, 3.77 × 3.97 | 9.04 pt, w700, rgb(31, 42, 59) | — |
| "Color Design & Logos" | 70.71, 83.27, 48.01 × 3.18 | 9 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-caption → --order-form-caption (order-form.css) |
| "dimensions above" | 162.16, 82.74, 28.19 × 3.97 | 9 pt, w700, rgb(86, 97, 113) | .order-form-micro → --order-form-micro (order-form.css) |
| "Deck" | 70.71, 217.26, 58.23 × 5.29 | 9 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-caption → --order-form-caption (order-form.css) |
| "Bottom" | 132.12, 217.26, 58.23 × 5.29 | 9 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-caption → --order-form-caption (order-form.css) |
| "Glassing" | 2.65, 229.53, 4.76 × 20.29 | 9 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-caption → --order-form-caption (order-form.css) |
| "Laminating" | 11.11, 226.52, 25.37 × 3.18 | 9 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-caption → --order-form-caption (order-form.css) |
| "Deck:" | 11.64, 235.89, 12.44 × 4.76 | 9 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-caption → --order-form-caption (order-form.css) |
| "Bottom:" | 11.64, 243.51, 18.56 × 4.76 | 9 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-caption → --order-form-caption (order-form.css) |
| "Fin System" | 70.71, 226.52, 24.29 × 3.18 | 9 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-caption → --order-form-caption (order-form.css) |
| "Thruster · from the fins screen" | 71.24, 241.66, 35.64 × 9.52 | 9 pt, w400, rgb(86, 97, 113) | .order-form-micro → --order-form-micro (order-form.css) |
| "Leash" | 112.18, 226.52, 12.96 × 3.18 | 9 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-caption → --order-form-caption (order-form.css) |
| "Leash Cup" | 117.89, 235.89, 19.78 × 5.24 | 9.9 pt, w700, uppercase, rgb(31, 42, 59) | .order-form-value → --order-form-value (order-form.css) |
| "Drill Hole" | 117.89, 243.24, 19.97 × 5.24 | 9.9 pt, w700, uppercase, rgb(31, 42, 59) | .order-form-value → --order-form-value (order-form.css) |
| "Finish" | 153.64, 226.52, 13.44 × 3.18 | 9 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-caption → --order-form-caption (order-form.css) |
| "Sanded" | 159.36, 235.89, 14.67 × 5.24 | 9.9 pt, w700, uppercase, rgb(31, 42, 59) | .order-form-value → --order-form-value (order-form.css) |
| "Gloss & Polish" | 159.36, 243.24, 28.57 × 5.24 | 9.9 pt, w700, uppercase, rgb(31, 42, 59) | .order-form-value → --order-form-value (order-form.css) |
| "Custom Surfboard Order" | 1.85, 255.47, 56.62 × 4.76 | 9 pt, w800, track 0.15 em, uppercase, rgb(86, 97, 113) | — |
| "Page 1 of 2" | 132.71, 255.47, 59.49 × 4.76 | 9 pt, w400, rgb(86, 97, 113) | — |
| "·" | 132.71, 255.73, 42.9 × 3.97 | 9 pt, w400, rgb(86, 97, 113) | .order-form-mark-site |
| "www.ShaperAssistant.com" | 132.71, 255.73, 40.19 × 3.97 | 9 pt, w400, rgb(86, 97, 113) | — |

### Drawings (each `<svg>`: its view box, its drawn box and scale)

| Drawing | Drawn box x, y, w × h (mm) | View box | Scale (dots per view-box unit) |
|---|---|---|---|
| svg | 5.29, 13.93, 59.07 × 6.84 | 0 0 1629.9300537109375 188.77000427246094 | 0.137 |
| svg data-rail-section-plot | 10.58, 60.97, 55.89 × 50.16 | 0 0 353.82513427734375 124.16000366210938 | 0.597 |
| svg data-rail-section-plot | 10.58, 116.95, 55.89 × 50.16 | 0 0 402.79998779296875 176.8000030517578 | 0.5245 |
| svg data-rail-section-plot | 10.58, 172.93, 55.89 × 50.16 | 0 0 402.79998779296875 138.16000366210938 | 0.5245 |
| svg | 70.71, 56.21, 119.64 × 23.09 | 0 0 900 113.2699966430664 | 0.5024 |
| svg | 70.71, 89.35, 58.23 × 127.91 | 36.83000183105469 0 266.3299865722656 620 | 0.8264 |
| svg | 132.12, 89.35, 58.23 × 127.91 | 36.83000183105469 0 266.3299865722656 620 | 0.8264 |

### What differs between boards and systems

- **shortboard-flat (metric)** against shortboard-flat (imperial): its layout has 168 measured parts for shortboard-flat (imperial) and 162 for shortboard-flat (metric): the content differs, not just the figures.
- **shortboard-blank (imperial)** against shortboard-flat (imperial): 17 parts differ.
  - "0": 64.23, 90.98, 1.84 × 3.7 → 64.23, 92.2, 1.84 × 3.7
  - "1": 55.71, 90.98, 1.19 × 3.7 → 55.71, 92.2, 1.19 × 3.7
  - "2": 46.57, 90.98, 1.77 × 3.7 → 46.57, 92.2, 1.77 × 3.7
  - "3": 37.71, 90.98, 1.8 × 3.7 → 37.71, 92.2, 1.8 × 3.7
  - "4": 28.82, 90.98, 1.88 × 3.7 → 28.82, 92.2, 1.88 × 3.7
  - "5": 20.05, 90.98, 1.73 × 3.7 → 20.05, 92.2, 1.73 × 3.7
  - "0": 10.96, 88.93, 1.84 × 3.7 → 10.96, 90.14, 1.84 × 3.7
  - "1": 11.61, 80.09, 1.19 × 3.7 → 11.61, 81.3, 1.19 × 3.7
  - "7/16"": 71.88, 59.88, 8.3 × 3.97 → 71.88, 60.09, 8.3 × 3.97
  - "1 5/16"": 88.42, 59.88, 10.56 × 3.97 → 88.38, 60.09, 10.65 × 3.97
  - "2 1/4"": 125.88, 59.88, 9.29 × 3.97 → 125.88, 60.09, 9.29 × 3.97
  - "1 9/16"": 162.03, 59.88, 10.65 × 3.97 → 162.03, 60.09, 10.65 × 3.97
  - "15/16"": 179.86, 59.88, 9.8 × 3.97 → 179.86, 60.09, 9.8 × 3.97
  - "4 1/2"": 71.38, 71.58, 9.29 × 3.97 → 71.31, 71.37, 9.44 × 3.97
  - … and 3 more (see `measurements/shortboard-blank-imperial.json`).
- **shortboard-blank (metric)** against shortboard-flat (imperial): its layout has 168 measured parts for shortboard-flat (imperial) and 163 for shortboard-blank (metric): the content differs, not just the figures.
- **shortboard-custom-rocker (imperial)** against shortboard-flat (imperial): 17 parts differ.
  - "0": 64.23, 90.98, 1.84 × 3.7 → 64.23, 92.2, 1.84 × 3.7
  - "1": 55.71, 90.98, 1.19 × 3.7 → 55.71, 92.2, 1.19 × 3.7
  - "2": 46.57, 90.98, 1.77 × 3.7 → 46.57, 92.2, 1.77 × 3.7
  - "3": 37.71, 90.98, 1.8 × 3.7 → 37.71, 92.2, 1.8 × 3.7
  - "4": 28.82, 90.98, 1.88 × 3.7 → 28.82, 92.2, 1.88 × 3.7
  - "5": 20.05, 90.98, 1.73 × 3.7 → 20.05, 92.2, 1.73 × 3.7
  - "0": 10.96, 88.93, 1.84 × 3.7 → 10.96, 90.14, 1.84 × 3.7
  - "1": 11.61, 80.09, 1.19 × 3.7 → 11.61, 81.3, 1.19 × 3.7
  - "7/16"": 71.88, 59.88, 8.3 × 3.97 → 71.88, 60.25, 8.3 × 3.97
  - "1 5/16"": 88.42, 59.88, 10.56 × 3.97 → 88.38, 60.25, 10.65 × 3.97
  - "2 1/4"": 125.88, 59.88, 9.29 × 3.97 → 125.88, 60.25, 9.29 × 3.97
  - "1 9/16"": 162.03, 59.88, 10.65 × 3.97 → 162.03, 60.25, 10.65 × 3.97
  - "15/16"": 179.86, 59.88, 9.8 × 3.97 → 179.86, 60.25, 9.8 × 3.97
  - "4 1/2"": 71.38, 71.58, 9.29 × 3.97 → 74.07, 71.21, 3.92 × 3.97
  - … and 3 more (see `measurements/shortboard-custom-rocker-imperial.json`).
- **quad (imperial)** against shortboard-flat (imperial): its layout has 168 measured parts for shortboard-flat (imperial) and 171 for quad (imperial): the content differs, not just the figures.
- **quad (metric)** against shortboard-flat (imperial): its layout has 168 measured parts for shortboard-flat (imperial) and 159 for quad (metric): the content differs, not just the figures.
- **bottom-one-cut (imperial)** against shortboard-flat (imperial): 17 parts differ.
  - "0": 64.23, 90.98, 1.84 × 3.7 → 64.23, 92.2, 1.84 × 3.7
  - "1": 55.71, 90.98, 1.19 × 3.7 → 55.71, 92.2, 1.19 × 3.7
  - "2": 46.57, 90.98, 1.77 × 3.7 → 46.57, 92.2, 1.77 × 3.7
  - "3": 37.71, 90.98, 1.8 × 3.7 → 37.71, 92.2, 1.8 × 3.7
  - "4": 28.82, 90.98, 1.88 × 3.7 → 28.82, 92.2, 1.88 × 3.7
  - "5": 20.05, 90.98, 1.73 × 3.7 → 20.05, 92.2, 1.73 × 3.7
  - "0": 10.96, 88.93, 1.84 × 3.7 → 10.96, 90.14, 1.84 × 3.7
  - "1": 11.61, 80.09, 1.19 × 3.7 → 11.61, 81.3, 1.19 × 3.7
  - "7/16"": 71.88, 59.88, 8.3 × 3.97 → 71.88, 60.09, 8.3 × 3.97
  - "1 5/16"": 88.42, 59.88, 10.56 × 3.97 → 88.38, 60.09, 10.65 × 3.97
  - "2 1/4"": 125.88, 59.88, 9.29 × 3.97 → 125.88, 60.09, 9.29 × 3.97
  - "1 9/16"": 162.03, 59.88, 10.65 × 3.97 → 162.03, 60.09, 10.65 × 3.97
  - "15/16"": 179.86, 59.88, 9.8 × 3.97 → 179.86, 60.09, 9.8 × 3.97
  - "4 1/2"": 71.38, 71.58, 9.29 × 3.97 → 71.31, 71.37, 9.44 × 3.97
  - … and 3 more (see `measurements/bottom-one-cut-imperial.json`).
- **bottom-one-cut (metric)** against shortboard-flat (imperial): its layout has 168 measured parts for shortboard-flat (imperial) and 163 for bottom-one-cut (metric): the content differs, not just the figures.
- **bottom-tables-own-sheet (imperial)** against shortboard-flat (imperial): its layout has 168 measured parts for shortboard-flat (imperial) and 172 for bottom-tables-own-sheet (imperial): the content differs, not just the figures.
- **bottom-notes-own-sheet (imperial)** against shortboard-flat (imperial): its layout has 168 measured parts for shortboard-flat (imperial) and 170 for bottom-notes-own-sheet (imperial): the content differs, not just the figures.
- **bottom-split-12ft (imperial)** against shortboard-flat (imperial): its layout has 168 measured parts for shortboard-flat (imperial) and 170 for bottom-split-12ft (imperial): the content differs, not just the figures.
- **bottom-split-12ft (metric)** against shortboard-flat (imperial): its layout has 168 measured parts for shortboard-flat (imperial) and 157 for bottom-split-12ft (metric): the content differs, not just the figures.

## Page 2 — the shaper's reference

Measured on **shortboard-flat** (imperial); 13 measurements of this page in all (shortboard-flat imperial, shortboard-flat metric, shortboard-blank imperial, shortboard-blank metric, shortboard-custom-rocker imperial, quad imperial, quad metric, bottom-one-cut imperial, bottom-one-cut metric, bottom-tables-own-sheet imperial, bottom-notes-own-sheet imperial, bottom-split-12ft imperial, bottom-split-12ft metric).

### Boxes and fills

| Part | Box x, y, w × h (mm) | Border (mm) / radius / fill | Set by |
|---|---|---|---|
| div.order-form-band-refhead | 1.85, 1.85, 190.35 × 7.58 | border 0/0/0.26/0 rgb(31, 42, 59) | .order-form-band-refhead |
| div.order-form-spine | 1.85, 10.49, 6.35 × 243.07 | border 0.26/0.26/0.26/0.26 rgb(31, 42, 59), radius 0.79, fill color(srgb 0.911373 0.951373 0.944314) | .order-form-spine (24 dots wide, print shade fill) |
| div.order-form-planing-col | 9.26, 10.49, 51.22 × 126.97 | border 0.26/0.26/0.26/0.26 rgb(31, 42, 59), radius 0.79 | .order-form-planing-col (28% of the column, min-content floor) |
| div | 9.52, 10.75, 50.69 × 6.09 | border 0/0/0.26/0 rgb(31, 42, 59) | — |
| tr | 10.58, 18.96, 48.58 × 6.85 | border 0/0/0.53/0 rgb(137, 124, 88) | — |
| tr | 10.58, 25.82, 48.58 × 6.76 | border 0/0/0.26/0 rgb(137, 124, 88) | data-planing-row |
| tr | 10.58, 32.57, 48.58 × 5.56 | border 0/0/0.26/0 rgb(137, 124, 88) | data-planing-row |
| div | 61.54, 10.49, 130.66 × 126.97 | border 0.26/0.26/0.26/0.26 rgb(31, 42, 59), radius 0.79 | — |
| div | 61.81, 10.75, 130.13 × 6.09 | border 0/0/0.26/0 rgb(31, 42, 59) | — |
| div | 63.92, 18.96, 125.9 × 7.12 | border 0/0/0.53/0 rgb(137, 124, 88) | — |
| div | 63.92, 33.2, 125.9 × 5.56 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| div | 63.92, 38.77, 125.9 × 5.56 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| div | 63.92, 44.33, 125.9 × 5.56 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| div | 63.92, 49.89, 125.9 × 5.56 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| div | 63.92, 55.46, 125.9 × 5.56 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| div | 63.92, 61.02, 125.9 × 5.56 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| div | 63.92, 74.24, 125.9 × 5.56 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| div | 63.92, 79.8, 125.9 × 5.56 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| div | 63.92, 85.37, 125.9 × 5.56 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| div | 63.92, 90.93, 125.9 × 5.56 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| div | 63.92, 104.14, 125.9 × 5.56 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| div | 63.92, 109.71, 125.9 × 5.56 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| div | 63.92, 115.27, 125.9 × 5.56 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| div.order-form-content-floor | 9.26, 138.52, 182.94 × 79.88 | border 0.26/0.26/0.26/0.26 rgb(31, 42, 59), radius 0.79 | .order-form-content-floor |
| div | 9.52, 138.78, 182.41 × 6.09 | border 0/0/0.26/0 rgb(31, 42, 59) | — |
| div.order-form-group "Center Fin" | 11.64, 146.99, 85.92 × 5.8 | border 0/0/0.26/0 rgb(31, 42, 59) | .order-form-group → --order-form-group (order-form.css) |
| div.order-form-row | 11.64, 158.41, 85.92 × 4.51 | border 0/0/0.26/0 rgb(137, 124, 88) | .order-form-row → --order-form-row (order-form.css) |
| div.order-form-row | 11.64, 169.06, 85.92 × 4.51 | border 0/0/0.26/0 rgb(137, 124, 88) | .order-form-row → --order-form-row (order-form.css) |
| div.order-form-group "Front Fins" | 103.91, 146.99, 85.92 × 5.8 | border 0/0/0.26/0 rgb(31, 42, 59) | .order-form-group → --order-form-group (order-form.css) |
| div.order-form-row | 103.91, 158.41, 85.92 × 4.51 | border 0/0/0.26/0 rgb(137, 124, 88) | .order-form-row → --order-form-row (order-form.css) |
| div.order-form-row | 103.91, 162.91, 85.92 × 4.51 | border 0/0/0.26/0 rgb(137, 124, 88) | .order-form-row → --order-form-row (order-form.css) |
| div.order-form-row | 103.91, 173.57, 85.92 × 4.51 | border 0/0/0.26/0 rgb(137, 124, 88) | .order-form-row → --order-form-row (order-form.css) |
| div.order-form-row | 103.91, 178.07, 85.92 × 4.51 | border 0/0/0.26/0 rgb(137, 124, 88) | .order-form-row → --order-form-row (order-form.css) |
| div.order-form-micro | 11.64, 199.43, 178.18 × 16.59 | border 0.26/0/0/0 rgb(137, 124, 88) | .order-form-micro → --order-form-micro (order-form.css); data-fin-notes |
| div | 9.26, 219.46, 182.94 × 34.09 | border 0.26/0.26/0.26/0.26 rgb(31, 42, 59), radius 0.79, fill rgb(255, 255, 255) | — |
| div | 9.52, 219.72, 182.41 × 5.54 | border 0/0/0.26/0 rgb(31, 42, 59) | — |
| input.order-form-value | 45.35, 227.38, 144.47 × 6.52 | border 0/0/0.26/0 rgb(31, 42, 59) | .order-form-value → --order-form-value (order-form.css) |
| span.order-form-value | 30.24, 236.02, 159.59 × 6.52 | border 0/0/0.26/0 rgb(31, 42, 59) | .order-form-value → --order-form-value (order-form.css) |
| span.order-form-value | 34.72, 244.65, 62.83 × 6.52 | border 0/0/0.26/0 rgb(31, 42, 59) | .order-form-value → --order-form-value (order-form.css) |
| span.order-form-value | 124.26, 244.65, 65.56 × 6.52 | border 0/0/0.26/0 rgb(31, 42, 59) | .order-form-value → --order-form-value (order-form.css) |

### Text

| Part | Box x, y, w × h (mm) | Type | Set by |
|---|---|---|---|
| "Unnamed board" | 51.24, 1.85, 32.44 × 6.25 | 11.83 pt, w700, rgb(31, 42, 59) | .order-form-value → --order-form-value (order-form.css) |
| "6'2" · 18 3/4" · 2 1/4" · 28.8 L" | 133.38, 1.85, 58.82 × 6.25 | 11.83 pt, w700, rgb(86, 97, 113) | .order-form-value → --order-form-value (order-form.css) |
| "Shaping Data" | 2.26, 114.76, 5.53 × 34.52 | 10.45 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-caption → --order-form-caption (order-form.css) |
| "Planing" | 11.11, 11.81, 20.67 × 3.69 | 10.45 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-caption → --order-form-caption (order-form.css) |
| "Deck" | 33.57, 18.96, 10.84 × 6.85 | 10.45 pt, w800, rgb(31, 42, 59) | data-planing-header |
| "Bottom" | 44.41, 18.96, 14.75 × 6.85 | 10.45 pt, w800, rgb(31, 42, 59) | data-planing-header |
| "Foam Off" | 10.58, 25.82, 22.99 × 6.76 | 9.63 pt, w400, rgb(86, 97, 113) | data-planing-label |
| "—" | 33.57, 25.82, 10.84 × 6.76 | 9.63 pt, w700, rgb(31, 42, 59) | data-planing-cell |
| "—" | 44.41, 25.82, 14.75 × 6.76 | 9.63 pt, w700, rgb(31, 42, 59) | data-planing-cell |
| "Passes" | 10.58, 32.57, 22.99 × 5.56 | 9.63 pt, w400, rgb(86, 97, 113) | data-planing-label |
| "—" | 33.57, 32.57, 10.84 × 5.56 | 9.63 pt, w700, rgb(31, 42, 59) | data-planing-cell |
| "—" | 44.41, 32.57, 14.75 × 5.56 | 9.63 pt, w700, rgb(31, 42, 59) | data-planing-cell |
| "Pick a blank on ROCKER for the planing number…" | 10.58, 39.33, 48.58 × 8.48 | 9.63 pt, w400, rgb(86, 97, 113) | .order-form-micro → --order-form-micro (order-form.css); data-planing-footnote |
| "Rail Bands" | 63.39, 11.81, 27.96 × 3.69 | 10.45 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-caption → --order-form-caption (order-form.css) |
| "plots overleaf" | 167.53, 11.55, 22.82 × 4.24 | 9.63 pt, w700, rgb(86, 97, 113) | .order-form-micro → --order-form-micro (order-form.css) |
| "Nose" | 110.08, 18.96, 25.17 × 5.53 | 10.45 pt, w800, rgb(31, 42, 59) | — |
| "Center" | 137.37, 18.96, 25.17 × 5.53 | 10.45 pt, w800, rgb(31, 42, 59) | — |
| "Tail" | 164.65, 18.96, 25.17 × 5.53 | 10.45 pt, w800, rgb(31, 42, 59) | — |
| "Rail Side" | 63.92, 27.14, 125.9 × 5.53 | 10.45 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | — |
| "Board Thickness" | 63.92, 33.73, 44.04 × 4.24 | 9.63 pt, w400, rgb(86, 97, 113) | — |
| "1 5/16"" | 110.08, 33.73, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "2 1/4"" | 137.37, 33.73, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "1 9/16"" | 164.65, 33.73, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "Tapered Rail Thickness" | 63.92, 39.29, 44.04 × 4.24 | 9.63 pt, w400, rgb(86, 97, 113) | — |
| "—" | 110.08, 39.29, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "—" | 137.37, 39.29, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "—" | 164.65, 39.29, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "Apex Thickness" | 63.92, 44.86, 44.04 × 4.24 | 9.63 pt, w400, rgb(86, 97, 113) | — |
| "7/16"" | 110.08, 44.86, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "11/16"" | 137.37, 44.86, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "1/2"" | 164.65, 44.86, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "Apex Center" | 63.92, 50.42, 44.04 × 4.24 | 9.63 pt, w400, rgb(86, 97, 113) | — |
| "1/2"" | 110.08, 50.42, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "7/8"" | 137.37, 50.42, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "5/8"" | 164.65, 50.42, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "Rail Mark 1" | 63.92, 55.99, 44.04 × 4.24 | 9.63 pt, w400, rgb(86, 97, 113) | — |
| "3/4"" | 110.08, 55.99, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "1 1/4"" | 137.37, 55.99, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "7/8"" | 164.65, 55.99, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "Rail Tuck 1" | 63.92, 61.55, 44.04 × 4.24 | 9.63 pt, w400, rgb(86, 97, 113) | — |
| "5/16"" | 110.08, 61.55, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "9/16"" | 137.37, 61.55, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "—" | 164.65, 61.55, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "Deck Side" | 63.92, 68.18, 125.9 × 5.53 | 10.45 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | — |
| "Domed Deck Band" | 63.92, 74.77, 44.04 × 4.24 | 9.63 pt, w400, rgb(86, 97, 113) | — |
| "—" | 110.08, 74.77, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "—" | 137.37, 74.77, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "—" | 164.65, 74.77, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "Deck Mark 1" | 63.92, 80.33, 44.04 × 4.24 | 9.63 pt, w400, rgb(86, 97, 113) | — |
| "1 5/16"" | 110.08, 80.33, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "2 1/4"" | 137.37, 80.33, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "1 9/16"" | 164.65, 80.33, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "Deck Mark 2" | 63.92, 85.89, 44.04 × 4.24 | 9.63 pt, w400, rgb(86, 97, 113) | — |
| "5/8"" | 110.08, 85.89, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "1 1/8"" | 137.37, 85.89, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "3/4"" | 164.65, 85.89, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "Deck Mark 3" | 63.92, 91.46, 44.04 × 4.24 | 9.63 pt, w400, rgb(86, 97, 113) | — |
| "2 3/8"" | 110.08, 91.46, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "4 1/16"" | 137.37, 91.46, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "2 13/16"" | 164.65, 91.46, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "Bottom" | 63.92, 98.08, 125.9 × 5.53 | 10.45 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | — |
| "Bottom Tuck 1" | 63.92, 104.67, 44.04 × 4.24 | 9.63 pt, w400, rgb(86, 97, 113) | — |
| "3/16"" | 110.08, 104.67, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "5/16"" | 137.37, 104.67, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "—" | 164.65, 104.67, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "Bottom Tuck 2" | 63.92, 110.24, 44.04 × 4.24 | 9.63 pt, w400, rgb(86, 97, 113) | — |
| "1/16"" | 110.08, 110.24, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "3/16"" | 137.37, 110.24, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "—" | 164.65, 110.24, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "Bottom Tuck 3" | 63.92, 115.8, 44.04 × 4.24 | 9.63 pt, w400, rgb(86, 97, 113) | — |
| "5/16"" | 110.08, 115.8, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "9/16"" | 137.37, 115.8, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "Hard Edge" | 164.65, 115.8, 25.17 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "Fin Placement" | 11.11, 139.84, 37.22 × 3.69 | 10.45 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-caption → --order-form-caption (order-form.css) |
| "Thruster" | 175.96, 139.58, 14.39 × 4.24 | 9.63 pt, w700, rgb(86, 97, 113) | .order-form-micro → --order-form-micro (order-form.css) |
| "Center Fin" | 11.64, 146.99, 85.92 × 5.8 | 10.45 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-group → --order-form-group (order-form.css) |
| "Trailing Edge" | 11.64, 153.32, 85.92 × 5.09 | 9.63 pt, w700, uppercase, rgb(86, 97, 113) | .order-form-micro → --order-form-micro (order-form.css) |
| "Off-Tail" | 11.64, 158.41, 11.69 × 4.24 | 9.63 pt, w400, rgb(86, 97, 113) | — |
| "3 3/8"" | 86.97, 158.41, 10.59 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "Leading Edge" | 11.64, 163.97, 85.92 × 5.09 | 9.63 pt, w700, uppercase, rgb(86, 97, 113) | .order-form-micro → --order-form-micro (order-form.css) |
| "Fin Base Length" | 11.64, 169.06, 25.74 × 4.24 | 9.63 pt, w400, rgb(86, 97, 113) | — |
| "4 1/2"" | 87.66, 169.06, 9.89 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "Front Fins" | 103.91, 146.99, 85.92 × 5.8 | 10.45 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-group → --order-form-group (order-form.css) |
| "Trailing Edge" | 103.91, 153.32, 85.92 × 5.09 | 9.63 pt, w700, uppercase, rgb(86, 97, 113) | .order-form-micro → --order-form-micro (order-form.css) |
| "Off-Tail" | 103.91, 158.41, 11.69 × 4.24 | 9.63 pt, w400, rgb(86, 97, 113) | — |
| "11"" | 185.02, 158.41, 4.8 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "Off-Rail" | 103.91, 162.91, 12.16 × 4.24 | 9.63 pt, w400, rgb(86, 97, 113) | — |
| "1 3/16"" | 178.5, 162.91, 11.32 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "Leading Edge" | 103.91, 168.48, 85.92 × 5.09 | 9.63 pt, w700, uppercase, rgb(86, 97, 113) | .order-form-micro → --order-form-micro (order-form.css) |
| "Toe-In" | 103.91, 173.57, 10.42 × 4.24 | 9.63 pt, w400, rgb(86, 97, 113) | — |
| "1/4"" | 182.87, 173.57, 6.95 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "Fin Base Length" | 103.91, 178.07, 25.74 × 4.24 | 9.63 pt, w400, rgb(86, 97, 113) | — |
| "4 1/2"" | 179.93, 178.07, 9.89 × 4.24 | 9.63 pt, w700, rgb(31, 42, 59) | — |
| "Thruster — Basic (Shaper Supply): center and …" | 11.64, 200.75, 178.18 × 10.18 | 9.63 pt, w400, rgb(86, 97, 113) | — |
| "All measurements round to the nearest 1/16" —…" | 11.64, 210.93, 178.18 × 5.09 | 9.63 pt, w400, rgb(86, 97, 113) | — |
| "Shaper Use Only" | 11.11, 220.52, 42.52 × 3.69 | 10.45 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-caption → --order-form-caption (order-form.css) |
| "Board Name:" | 11.64, 227.91, 32.65 × 5.53 | 10.45 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-caption → --order-form-caption (order-form.css) |
| "Blank:" | 11.64, 236.55, 17.54 × 5.53 | 10.45 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-caption → --order-form-caption (order-form.css) |
| "Board #:" | 11.64, 245.18, 22.02 × 5.53 | 10.45 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-caption → --order-form-caption (order-form.css) |
| "Price:" | 103.91, 245.18, 15.51 × 5.53 | 10.45 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-caption → --order-form-caption (order-form.css) |
| "$" | 120.47, 244.65, 2.73 × 6.25 | 11.83 pt, w700, rgb(31, 42, 59) | .order-form-value → --order-form-value (order-form.css) |
| "Shaper Reference" | 1.85, 255.14, 42.71 × 5.09 | 9.63 pt, w800, track 0.15 em, uppercase, rgb(86, 97, 113) | — |
| "Page 2 of 2" | 127.91, 255.14, 64.29 × 5.09 | 9.63 pt, w400, rgb(86, 97, 113) | — |
| "·" | 127.91, 255.67, 45.86 × 3.97 | 9.63 pt, w400, rgb(86, 97, 113) | .order-form-mark-site |
| "www.ShaperAssistant.com" | 127.91, 255.67, 42.97 × 3.97 | 9.63 pt, w400, rgb(86, 97, 113) | — |

### Drawings (each `<svg>`: its view box, its drawn box and scale)

| Drawing | Drawn box x, y, w × h (mm) | View box | Scale (dots per view-box unit) |
|---|---|---|---|
| svg | 1.85, 2.06, 47.27 × 4.29 | 0 0 1629.9300537109375 147.9499969482422 | 0.1096 |

### What differs between boards and systems

- **shortboard-flat (metric)** against shortboard-flat (imperial): 6 parts differ.
  - "6'2" · 18 3/4" · 2 1/4" · 28.8": 133.38, 1.85, 58.82 × 6.25 → 136.12, 1.85, 56.08 × 6.25
  - "3 3/8"": 86.97, 158.41, 10.59 × 4.24 → 86.14, 158.41, 11.41 × 4.24
  - "4 1/2"": 87.66, 169.06, 9.89 × 4.24 → 85.33, 169.06, 12.22 × 4.24
  - "11"": 185.02, 158.41, 4.8 × 4.24 → 176.54, 158.41, 13.28 × 4.24
  - "1/4"": 182.87, 173.57, 6.95 × 4.24 → 180.62, 173.57, 9.21 × 4.24
  - "4 1/2"": 179.93, 178.07, 9.89 × 4.24 → 177.6, 178.07, 12.22 × 4.24
- **shortboard-blank (imperial)** against shortboard-flat (imperial): its layout has 176 measured parts for shortboard-flat (imperial) and 177 for shortboard-blank (imperial): the content differs, not just the figures.
- **shortboard-blank (metric)** against shortboard-flat (imperial): its layout has 176 measured parts for shortboard-flat (imperial) and 177 for shortboard-blank (metric): the content differs, not just the figures.
- **shortboard-custom-rocker (imperial)** against shortboard-flat (imperial): its layout has 176 measured parts for shortboard-flat (imperial) and 177 for shortboard-custom-rocker (imperial): the content differs, not just the figures.
- **quad (imperial)** against shortboard-flat (imperial): its layout has 176 measured parts for shortboard-flat (imperial) and 186 for quad (imperial): the content differs, not just the figures.
- **quad (metric)** against shortboard-flat (imperial): its layout has 176 measured parts for shortboard-flat (imperial) and 186 for quad (metric): the content differs, not just the figures.
- **bottom-one-cut (imperial)** against shortboard-flat (imperial): its layout has 176 measured parts for shortboard-flat (imperial) and 177 for bottom-one-cut (imperial): the content differs, not just the figures.
- **bottom-one-cut (metric)** against shortboard-flat (imperial): its layout has 176 measured parts for shortboard-flat (imperial) and 177 for bottom-one-cut (metric): the content differs, not just the figures.
- **bottom-tables-own-sheet (imperial)** against shortboard-flat (imperial): its layout has 176 measured parts for shortboard-flat (imperial) and 159 for bottom-tables-own-sheet (imperial): the content differs, not just the figures.
- **bottom-notes-own-sheet (imperial)** against shortboard-flat (imperial): its layout has 176 measured parts for shortboard-flat (imperial) and 158 for bottom-notes-own-sheet (imperial): the content differs, not just the figures.
- **bottom-split-12ft (imperial)** against shortboard-flat (imperial): its layout has 176 measured parts for shortboard-flat (imperial) and 158 for bottom-split-12ft (imperial): the content differs, not just the figures.
- **bottom-split-12ft (metric)** against shortboard-flat (imperial): its layout has 176 measured parts for shortboard-flat (imperial) and 158 for bottom-split-12ft (metric): the content differs, not just the figures.

## Bottom Contours — the page

Measured on **bottom-one-cut** (imperial); 6 measurements of this page in all (bottom-one-cut imperial, bottom-one-cut metric, bottom-tables-own-sheet imperial, bottom-notes-own-sheet imperial, bottom-split-12ft imperial, bottom-split-12ft metric).

### Boxes and fills

| Part | Box x, y, w × h (mm) | Border (mm) / radius / fill | Set by |
|---|---|---|---|
| div.order-form-band-refhead | 1.85, 1.85, 190.35 × 6.6 | border 0/0/0.26/0 rgb(31, 42, 59) | .order-form-band-refhead |
| div | 1.85, 9.51, 190.35 × 61.91 | border 0.26/0.26/0.26/0.26 rgb(31, 42, 59), radius 0.79 | — |
| div | 2.12, 9.78, 189.82 × 5.82 | border 0/0/0.26/0 rgb(31, 42, 59) | — |
| div | 1.85, 72.48, 190.35 × 50.67 | border 0.26/0.26/0.26/0.26 rgb(31, 42, 59), radius 0.79 | — |
| div | 2.12, 72.75, 189.82 × 5.03 | border 0/0/0.26/0 rgb(31, 42, 59) | — |
| div | 1.85, 124.21, 130.14 × 86.28 | border 0.26/0.26/0.26/0.26 rgb(31, 42, 59), radius 0.79 | — |
| div | 2.12, 124.47, 129.61 × 5.82 | border 0/0/0.26/0 rgb(31, 42, 59) | — |
| tr | 3.7, 131.35, 126.43 × 8.73 | border 0/0/0.53/0 rgb(137, 124, 88) | — |
| tr | 3.7, 140.08, 126.43 × 5.05 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 145.13, 126.43 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 150.05, 126.43 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 154.96, 126.43 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 159.88, 126.43 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 164.79, 126.43 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 169.71, 126.43 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 174.63, 126.43 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 179.54, 126.43 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 184.46, 126.43 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 189.37, 126.43 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 194.29, 126.43 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 199.2, 126.43 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 204.12, 126.43 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| div | 133.05, 124.21, 59.16 × 86.28 | border 0.26/0.26/0.26/0.26 rgb(31, 42, 59), radius 0.79 | — |
| div | 133.31, 124.47, 58.63 × 5.82 | border 0/0/0.26/0 rgb(31, 42, 59) | — |
| tr | 134.9, 131.35, 55.45 × 8.73 | border 0/0/0.53/0 rgb(137, 124, 88) | — |
| tr | 134.9, 140.08, 55.45 × 5.05 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 134.9, 145.13, 55.45 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 134.9, 150.05, 55.45 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 134.9, 154.96, 55.45 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 134.9, 159.88, 55.45 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 134.9, 164.79, 55.45 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 134.9, 169.71, 55.45 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 134.9, 174.63, 55.45 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 134.9, 179.54, 55.45 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 134.9, 184.46, 55.45 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 134.9, 189.37, 55.45 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 134.9, 194.29, 55.45 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 134.9, 199.2, 55.45 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 134.9, 204.12, 55.45 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| div | 1.85, 211.55, 190.35 × 19.58 | border 0.26/0.26/0.26/0.26 rgb(31, 42, 59), radius 0.79 | — |
| div | 2.12, 211.81, 189.82 × 5.03 | border 0/0/0.26/0 rgb(31, 42, 59) | — |

### Text

| Part | Box x, y, w × h (mm) | Type | Set by |
|---|---|---|---|
| "Unnamed board" | 51.24, 1.89, 27.17 × 5.24 | 9.9 pt, w700, rgb(31, 42, 59) | .order-form-value → --order-form-value (order-form.css) |
| "6'2" · 18 3/4" · 2 1/4" · 28.9 L" | 142.88, 1.89, 49.32 × 5.24 | 9.9 pt, w700, rgb(86, 97, 113) | .order-form-value → --order-form-value (order-form.css) |
| "Bottom Contours" | 3.7, 11.1, 40.19 × 3.18 | 9 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-caption → --order-form-caption (order-form.css) |
| "Nose left · 6'2"" | 167.05, 10.57, 23.3 × 3.97 | 9 pt, w700, rgb(86, 97, 113) | .order-form-micro → --order-form-micro (order-form.css) |
| "WIDE POINT · 36"" | 92.89, 17.97, 29.93 × 3.44 | 8.02 pt, w700, track 0.12 em, rgb(86, 97, 113) | — |
| "FRONT FINS · 11"" | 144.98, 17.97, 28.57 × 3.44 | 8.02 pt, w700, track 0.12 em, rgb(86, 97, 113) | — |
| "CENTER" | 3.71, 63.5, 13.46 × 3.44 | 8.02 pt, w700, track 0.12 em, rgb(86, 97, 113) | — |
| "START" | 53.78, 66.08, 17.64 × 3.97 | 8.02 pt, w700, track 0.12 em, rgb(86, 97, 113) | — |
| "58"" | 65.81, 66.08, 5.62 × 3.97 | 9.22 pt, w500, rgb(86, 97, 113) | — |
| "DEEPEST" | 119.96, 66.08, 27.2 × 3.97 | 8.02 pt, w700, track 0.12 em, rgb(86, 97, 113) | — |
| "23 1/2"" | 136.08, 66.08, 11.08 × 3.97 | 9.22 pt, w500, rgb(86, 97, 113) | — |
| "END" | 167.82, 66.08, 11.68 × 3.97 | 8.02 pt, w700, track 0.12 em, rgb(86, 97, 113) | — |
| "4"" | 175.76, 66.08, 3.74 × 3.97 | 9.22 pt, w500, rgb(86, 97, 113) | — |
| "Center: Deep Single Concave" | 3.7, 73.54, 64.84 × 3.18 | 9 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-caption → --order-form-caption (order-form.css) |
| "HEIGHT ×4" | 3.71, 78.22, 18.58 × 3.7 | 8.14 pt, w700, track 0.12 em, rgb(86, 97, 113) | data-bottom-sheet-height |
| "PLANED BOTTOM" | 5.96, 105.21, 29.44 × 3.7 | 8.14 pt, w700, track 0.12 em, rgb(86, 97, 113) | — |
| "1/4" at the stringer" | 81.96, 105.52, 30.13 × 3.97 | 9.36 pt, w500, rgb(31, 42, 59) | data-bottom-sheet-gauge-value |
| "Start 58" · Deepest 23 1/2" · End 4" from the…" | 3.7, 113.89, 186.65 × 3.97 | 9 pt, w700, rgb(31, 42, 59) | .order-form-micro → --order-form-micro (order-form.css); data-bottom-sheet-stations |
| "At the deepest: 1/4" at the stringer" | 3.7, 117.86, 186.65 × 3.97 | 9 pt, w400, rgb(86, 97, 113) | .order-form-micro → --order-form-micro (order-form.css); data-bottom-sheet-readings |
| "Depths under a straightedge" | 3.7, 125.8, 66.52 × 3.18 | 9 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-caption → --order-form-caption (order-form.css) |
| "From the tail" | 3.7, 131.35, 27.33 × 8.73 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Width" | 31.03, 131.35, 24.98 × 8.73 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Deepest cut" | 56.01, 131.35, 28.6 × 8.73 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Rail lift" | 84.62, 131.35, 17.15 × 8.73 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Stringer left" | 101.77, 131.35, 28.37 × 8.73 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Tail" | 3.7, 140.08, 27.33 × 5.05 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "4"" | 31.03, 140.08, 24.98 × 5.05 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 56.01, 140.08, 28.6 × 5.05 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 84.62, 140.08, 17.15 × 5.05 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "15/16"" | 101.77, 140.08, 28.37 × 5.05 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "6"" | 3.7, 145.13, 27.33 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "10 13/16"" | 31.03, 145.13, 24.98 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 56.01, 145.13, 28.6 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 84.62, 145.13, 17.15 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1 1/4"" | 101.77, 145.13, 28.37 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "12"" | 3.7, 150.05, 27.33 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "14 3/16"" | 31.03, 150.05, 24.98 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "3/32"" | 56.01, 150.05, 28.6 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 84.62, 150.05, 17.15 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "1 7/16"" | 101.77, 150.05, 28.37 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "18"" | 3.7, 154.96, 27.33 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "16 3/8"" | 31.03, 154.96, 24.98 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "13/64"" | 56.01, 154.96, 28.6 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 84.62, 154.96, 17.15 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1 9/16"" | 101.77, 154.96, 28.37 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "24"" | 3.7, 159.88, 27.33 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "17 3/4"" | 31.03, 159.88, 24.98 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1/4"" | 56.01, 159.88, 28.6 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 84.62, 159.88, 17.15 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1 3/4"" | 101.77, 159.88, 28.37 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "30"" | 3.7, 164.79, 27.33 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "18 1/2"" | 31.03, 164.79, 24.98 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "15/64"" | 56.01, 164.79, 28.6 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 84.62, 164.79, 17.15 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1 15/16"" | 101.77, 164.79, 28.37 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "36"" | 3.7, 169.71, 27.33 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "18 3/4"" | 31.03, 169.71, 24.98 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "11/64"" | 56.01, 169.71, 28.6 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 84.62, 169.71, 17.15 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "2 1/16"" | 101.77, 169.71, 28.37 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "42"" | 3.7, 174.63, 27.33 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "18 3/8"" | 31.03, 174.63, 24.98 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "7/64"" | 56.01, 174.63, 28.6 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 84.62, 174.63, 17.15 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "2 1/8"" | 101.77, 174.63, 28.37 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "48"" | 3.7, 179.54, 27.33 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "17 1/4"" | 31.03, 179.54, 24.98 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "3/64"" | 56.01, 179.54, 28.6 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 84.62, 179.54, 17.15 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "2 1/8"" | 101.77, 179.54, 28.37 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "54"" | 3.7, 184.46, 27.33 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "15 5/16"" | 31.03, 184.46, 24.98 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 56.01, 184.46, 28.6 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 84.62, 184.46, 17.15 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "2 1/16"" | 101.77, 184.46, 28.37 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "60"" | 3.7, 189.37, 27.33 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "12 7/16"" | 31.03, 189.37, 24.98 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 56.01, 189.37, 28.6 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 84.62, 189.37, 17.15 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1 11/16"" | 101.77, 189.37, 28.37 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "66"" | 3.7, 194.29, 27.33 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "8 1/2"" | 31.03, 194.29, 24.98 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 56.01, 194.29, 28.6 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 84.62, 194.29, 17.15 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1 5/16"" | 101.77, 194.29, 28.37 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "72"" | 3.7, 199.2, 27.33 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "2 7/8"" | 31.03, 199.2, 24.98 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 56.01, 199.2, 28.6 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 84.62, 199.2, 17.15 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "11/16"" | 101.77, 199.2, 28.37 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "Nose tip" | 3.7, 204.12, 27.33 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 31.03, 204.12, 24.98 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 56.01, 204.12, 28.6 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 84.62, 204.12, 17.15 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 101.77, 204.12, 28.37 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "Layout marks" | 134.9, 125.8, 31.49 × 3.18 | 9 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-caption → --order-form-caption (order-form.css) |
| "off the stringer" | 168.51, 125.27, 21.84 × 3.97 | 9 pt, w700, rgb(86, 97, 113) | .order-form-micro → --order-form-micro (order-form.css) |
| "From the tail" | 134.9, 131.35, 26.84 × 8.73 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Center edge" | 161.74, 131.35, 28.61 × 8.73 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Tail" | 134.9, 140.08, 26.84 × 5.05 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 161.74, 140.08, 28.61 × 5.05 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "6"" | 134.9, 145.13, 26.84 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "3 7/16"" | 161.74, 145.13, 28.61 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "12"" | 134.9, 150.05, 26.84 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "5 1/8"" | 161.74, 150.05, 28.61 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "18"" | 134.9, 154.96, 26.84 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "6 3/16"" | 161.74, 154.96, 28.61 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "24"" | 134.9, 159.88, 26.84 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "6 7/8"" | 161.74, 159.88, 28.61 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "30"" | 134.9, 164.79, 26.84 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "7 1/4"" | 161.74, 164.79, 28.61 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "36"" | 134.9, 169.71, 26.84 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "7 3/8"" | 161.74, 169.71, 28.61 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "42"" | 134.9, 174.63, 26.84 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "7 3/16"" | 161.74, 174.63, 28.61 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "48"" | 134.9, 179.54, 26.84 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "6 5/8"" | 161.74, 179.54, 28.61 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "54"" | 134.9, 184.46, 26.84 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "5 5/8"" | 161.74, 184.46, 28.61 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "60"" | 134.9, 189.37, 26.84 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 161.74, 189.37, 28.61 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "66"" | 134.9, 194.29, 26.84 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 161.74, 194.29, 28.61 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "72"" | 134.9, 199.2, 26.84 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 161.74, 199.2, 28.61 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "Nose tip" | 134.9, 204.12, 26.84 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 161.74, 204.12, 28.61 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "How to shape" | 3.7, 212.61, 30.61 × 3.18 | 9 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-caption → --order-form-caption (order-form.css) |
| "Pencil the edge at Off Rail from Start to End…" | 3.7, 217.9, 186.65 × 11.91 | 9 pt, w400, rgb(86, 97, 113) | .order-form-micro → --order-form-micro (order-form.css) |
| "Center: Deep Single Concave." | 3.7, 217.9, 46.36 × 3.97 | 9 pt, w700, rgb(31, 42, 59) | — |
| "Bottom Contours" | 1.85, 255.47, 40.19 × 4.76 | 9 pt, w800, track 0.15 em, uppercase, rgb(86, 97, 113) | — |
| "Page 3 of 4" | 131.93, 255.47, 60.28 × 4.76 | 9 pt, w400, rgb(86, 97, 113) | — |
| "·" | 131.93, 255.73, 42.9 × 3.97 | 9 pt, w400, rgb(86, 97, 113) | .order-form-mark-site |
| "www.ShaperAssistant.com" | 131.93, 255.73, 40.19 × 3.97 | 9 pt, w400, rgb(86, 97, 113) | — |

### Drawings (each `<svg>`: its view box, its drawn box and scale)

| Drawing | Drawn box x, y, w × h (mm) | View box | Scale (dots per view-box unit) |
|---|---|---|---|
| svg | 1.85, 1.31, 47.27 × 4.29 | 0 0 1629.9300537109375 147.9499969482422 | 0.1096 |
| svg data-bottom-sheet-top-view | 3.7, 16.66, 186.65 × 53.45 | 0 10 660 189 | 1.0688 |
| svg data-bottom-sheet-section | 3.7, 78.83, 186.65 × 34.53 | 0 0 650 120.25 | 1.0853 |

### What differs between boards and systems

- **bottom-one-cut (metric)** against bottom-one-cut (imperial): 101 parts differ.
  - "6'2" · 18 3/4" · 2 1/4" · 28.9": 142.88, 1.89, 49.32 × 5.24 → 145.18, 1.89, 47.02 × 5.24
  - "Nose left · 6'2"": 167.05, 10.57, 23.3 × 3.97 → 159.88, 10.57, 30.47 × 3.97
  - "WIDE POINT · 36"": 92.89, 17.97, 29.93 × 3.44 → 89.41, 17.97, 36.88 × 3.44
  - "FRONT FINS · 11"": 144.98, 17.97, 28.57 × 3.44 → 140.94, 17.97, 36.65 × 3.44
  - "START": 53.78, 66.08, 17.64 × 3.97 → 49.84, 66.08, 25.53 × 3.97
  - "58"": 65.81, 66.08, 5.62 × 3.97 → 61.86, 66.08, 13.51 × 3.97
  - "DEEPEST": 119.96, 66.08, 27.2 × 3.97 → 119.33, 66.08, 28.47 × 3.97
  - "23 1/2"": 136.08, 66.08, 11.08 × 3.97 → 135.45, 66.08, 12.34 × 3.97
  - "END": 167.82, 66.08, 11.68 × 3.97 → 163.7, 66.08, 19.93 × 3.97
  - "4"": 175.76, 66.08, 3.74 × 3.97 → 171.64, 66.08, 11.98 × 3.97
  - "1/4" at the stringer": 81.96, 105.52, 30.13 × 3.97 → 81.08, 105.52, 31.89 × 3.97
  - "Width": 31.03, 131.35, 24.98 × 8.73 → 31.19, 131.35, 19.08 × 8.73
  - "Deepest cut": 56.01, 131.35, 28.6 × 8.73 → 50.27, 131.35, 29.4 × 8.73
  - "Rail lift": 84.62, 131.35, 17.15 × 8.73 → 79.67, 131.35, 21.24 × 8.73
  - … and 87 more (see `measurements/bottom-one-cut-metric.json`).
- **bottom-tables-own-sheet (imperial)** against bottom-one-cut (imperial): its layout has 200 measured parts for bottom-one-cut (imperial) and 100 for bottom-tables-own-sheet (imperial): the content differs, not just the figures.
- **bottom-notes-own-sheet (imperial)** against bottom-one-cut (imperial): its layout has 200 measured parts for bottom-one-cut (imperial) and 100 for bottom-notes-own-sheet (imperial): the content differs, not just the figures.
- **bottom-split-12ft (imperial)** against bottom-one-cut (imperial): its layout has 200 measured parts for bottom-one-cut (imperial) and 98 for bottom-split-12ft (imperial): the content differs, not just the figures.
- **bottom-split-12ft (metric)** against bottom-one-cut (imperial): its layout has 200 measured parts for bottom-one-cut (imperial) and 96 for bottom-split-12ft (metric): the content differs, not just the figures.

## Bottom Contours — the tables' own sheet

Measured on **bottom-tables-own-sheet** (imperial); 2 measurements of this page in all (bottom-tables-own-sheet imperial, bottom-notes-own-sheet imperial).

### Boxes and fills

| Part | Box x, y, w × h (mm) | Border (mm) / radius / fill | Set by |
|---|---|---|---|
| div.order-form-band-refhead | 1.85, 1.85, 190.35 × 6.6 | border 0/0/0.26/0 rgb(31, 42, 59) | .order-form-band-refhead |
| div | 1.85, 9.51, 190.35 × 96.04 | border 0.26/0.26/0.26/0.26 rgb(31, 42, 59), radius 0.79 | — |
| div | 2.12, 9.78, 189.82 × 5.03 | border 0/0/0.26/0 rgb(31, 42, 59) | — |
| tr | 3.7, 15.86, 186.65 × 4.76 | border 0/0/0.53/0 rgb(137, 124, 88) | — |
| tr | 3.7, 20.63, 186.65 × 4.52 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 25.14, 186.65 × 4.39 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 29.53, 186.65 × 4.39 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 33.92, 186.65 × 4.39 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 38.3, 186.65 × 4.39 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 42.69, 186.65 × 4.39 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 47.08, 186.65 × 4.39 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 51.46, 186.65 × 4.39 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 55.85, 186.65 × 4.39 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 60.23, 186.65 × 4.39 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 64.62, 186.65 × 4.39 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 69.01, 186.65 × 4.39 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 73.39, 186.65 × 4.39 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 77.78, 186.65 × 4.39 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 82.17, 186.65 × 4.39 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 86.55, 186.65 × 4.39 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 90.94, 186.65 × 4.39 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 95.32, 186.65 × 4.39 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 99.71, 186.65 × 4.39 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| div | 1.85, 106.61, 190.35 × 100.8 | border 0.26/0.26/0.26/0.26 rgb(31, 42, 59), radius 0.79 | — |
| div | 2.12, 106.88, 189.82 × 5.82 | border 0/0/0.26/0 rgb(31, 42, 59) | — |
| tr | 3.7, 113.75, 186.65 × 8.73 | border 0/0/0.53/0 rgb(137, 124, 88) | — |
| tr | 3.7, 122.49, 186.65 × 4.52 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 127, 186.65 × 4.39 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 131.39, 186.65 × 4.39 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 135.78, 186.65 × 4.39 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 140.16, 186.65 × 4.39 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 144.55, 186.65 × 4.39 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 148.94, 186.65 × 4.39 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 153.32, 186.65 × 4.39 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 157.71, 186.65 × 4.39 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 162.09, 186.65 × 4.39 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 166.48, 186.65 × 4.39 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 170.87, 186.65 × 4.39 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 175.25, 186.65 × 4.39 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 179.64, 186.65 × 4.39 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 184.03, 186.65 × 4.39 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 188.41, 186.65 × 4.39 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 192.8, 186.65 × 4.39 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 197.18, 186.65 × 4.39 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 201.57, 186.65 × 4.39 | border 0/0/0.26/0 rgb(137, 124, 88) | — |

### Text

| Part | Box x, y, w × h (mm) | Type | Set by |
|---|---|---|---|
| "Unnamed board" | 51.24, 1.89, 27.17 × 5.24 | 9.9 pt, w700, rgb(31, 42, 59) | .order-form-value → --order-form-value (order-form.css) |
| "9'0" · 22 1/2" · 3" · 71.0 L" | 149.85, 1.89, 42.35 × 5.24 | 9.9 pt, w700, rgb(86, 97, 113) | .order-form-value → --order-form-value (order-form.css) |
| "Depths under a straightedge" | 3.7, 10.57, 66.52 × 3.18 | 9 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-caption → --order-form-caption (order-form.css) |
| "From the tail" | 3.7, 15.86, 40.19 × 4.76 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Width" | 43.9, 15.86, 37.43 × 4.76 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Deepest cut" | 81.33, 15.86, 42.07 × 4.76 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Rail lift" | 123.4, 15.86, 25.22 × 4.76 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Stringer left" | 148.62, 15.86, 41.73 × 4.76 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Tail" | 3.7, 20.63, 40.19 × 4.52 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "8 1/2"" | 43.9, 20.63, 37.43 × 4.52 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "33/64"" | 81.33, 20.63, 42.07 × 4.52 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "3/16"" | 123.4, 20.63, 25.22 × 4.52 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "7/8"" | 148.62, 20.63, 41.73 × 4.52 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "6"" | 3.7, 25.14, 40.19 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "12 13/16"" | 43.9, 25.14, 37.43 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "33/64"" | 81.33, 25.14, 42.07 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "3/16"" | 123.4, 25.14, 25.22 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "1 1/2"" | 148.62, 25.14, 41.73 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "12"" | 3.7, 29.53, 40.19 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "15 1/2"" | 43.9, 29.53, 37.43 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "19/64"" | 81.33, 29.53, 42.07 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "5/64"" | 123.4, 29.53, 25.22 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1 7/8"" | 148.62, 29.53, 41.73 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "18"" | 3.7, 33.92, 40.19 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "17 7/16"" | 43.9, 33.92, 37.43 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1/8"" | 81.33, 33.92, 42.07 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 123.4, 33.92, 25.22 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "2 1/8"" | 148.62, 33.92, 41.73 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "24"" | 3.7, 38.3, 40.19 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "19"" | 43.9, 38.3, 37.43 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "7/64"" | 81.33, 38.3, 42.07 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 123.4, 38.3, 25.22 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "2 3/8"" | 148.62, 38.3, 41.73 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "30"" | 3.7, 42.69, 40.19 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "20 1/4"" | 43.9, 42.69, 37.43 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "5/64"" | 81.33, 42.69, 42.07 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 123.4, 42.69, 25.22 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "2 9/16"" | 148.62, 42.69, 41.73 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "36"" | 3.7, 47.08, 40.19 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "21 1/8"" | 43.9, 47.08, 37.43 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1/16"" | 81.33, 47.08, 42.07 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 123.4, 47.08, 25.22 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "2 3/4"" | 148.62, 47.08, 41.73 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "42"" | 3.7, 51.46, 40.19 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "21 13/16"" | 43.9, 51.46, 37.43 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1/32"" | 81.33, 51.46, 42.07 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 123.4, 51.46, 25.22 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "2 7/8"" | 148.62, 51.46, 41.73 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "48"" | 3.7, 55.85, 40.19 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "22 1/4"" | 43.9, 55.85, 37.43 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1/64"" | 81.33, 55.85, 42.07 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 123.4, 55.85, 25.22 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "2 15/16"" | 148.62, 55.85, 41.73 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "54"" | 3.7, 60.23, 40.19 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "22 7/16"" | 43.9, 60.23, 37.43 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 81.33, 60.23, 42.07 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 123.4, 60.23, 25.22 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "3"" | 148.62, 60.23, 41.73 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "60"" | 3.7, 64.62, 40.19 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "22 1/2"" | 43.9, 64.62, 37.43 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 81.33, 64.62, 42.07 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 123.4, 64.62, 25.22 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "2 15/16"" | 148.62, 64.62, 41.73 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "66"" | 3.7, 69.01, 40.19 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "22 7/16"" | 43.9, 69.01, 37.43 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 81.33, 69.01, 42.07 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 123.4, 69.01, 25.22 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "2 7/8"" | 148.62, 69.01, 41.73 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "72"" | 3.7, 73.39, 40.19 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "22 1/4"" | 43.9, 73.39, 37.43 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 81.33, 73.39, 42.07 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 123.4, 73.39, 25.22 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "2 3/4"" | 148.62, 73.39, 41.73 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "78"" | 3.7, 77.78, 40.19 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "21 7/8"" | 43.9, 77.78, 37.43 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "7/64"" | 81.33, 77.78, 42.07 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 123.4, 77.78, 25.22 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "2 7/16"" | 148.62, 77.78, 41.73 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "84"" | 3.7, 82.17, 40.19 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "21 1/4"" | 43.9, 82.17, 37.43 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "7/32"" | 81.33, 82.17, 42.07 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 123.4, 82.17, 25.22 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "2 3/16"" | 148.62, 82.17, 41.73 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "90"" | 3.7, 86.55, 40.19 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "20 1/4"" | 43.9, 86.55, 37.43 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "15/64"" | 81.33, 86.55, 42.07 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 123.4, 86.55, 25.22 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1 7/8"" | 148.62, 86.55, 41.73 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "96"" | 3.7, 90.94, 40.19 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "18 1/2"" | 43.9, 90.94, 37.43 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "9/64"" | 81.33, 90.94, 42.07 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 123.4, 90.94, 25.22 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1 11/16"" | 148.62, 90.94, 41.73 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "102"" | 3.7, 95.32, 40.19 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "15 3/16"" | 43.9, 95.32, 37.43 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1/64"" | 81.33, 95.32, 42.07 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 123.4, 95.32, 25.22 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1 3/8"" | 148.62, 95.32, 41.73 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "Nose tip" | 3.7, 99.71, 40.19 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 43.9, 99.71, 37.43 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 81.33, 99.71, 42.07 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 123.4, 99.71, 25.22 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 148.62, 99.71, 41.73 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "Layout marks" | 3.7, 108.2, 31.49 × 3.18 | 9 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-caption → --order-form-caption (order-form.css) |
| "off the stringer" | 167.19, 107.67, 23.16 × 3.97 | 9 pt, w700, rgb(86, 97, 113) | .order-form-micro → --order-form-micro (order-form.css) |
| "From the tail" | 3.7, 113.75, 18.77 × 8.73 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Nose edge" | 22.47, 113.75, 17.92 × 8.73 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Center flat" | 40.39, 113.75, 17.2 × 8.73 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Center trough" | 57.59, 113.75, 21.37 × 8.73 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Center edge" | 78.96, 113.75, 19.56 × 8.73 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Tail flat" | 98.52, 113.75, 12.43 × 8.73 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Tail trough" | 110.94, 113.75, 17.22 × 8.73 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Tail edge" | 128.16, 113.75, 15.53 × 8.73 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Wall 1" | 143.69, 113.75, 11.96 × 8.73 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Wall 2" | 155.66, 113.75, 11.96 × 8.73 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Wall 3" | 167.62, 113.75, 11.96 × 8.73 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Wall 4" | 179.59, 113.75, 10.77 × 8.73 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Tail" | 3.7, 122.49, 18.77 × 4.52 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 22.47, 122.49, 17.92 × 4.52 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 40.39, 122.49, 17.2 × 4.52 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 57.59, 122.49, 21.37 × 4.52 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 78.96, 122.49, 19.56 × 4.52 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "3/4"" | 98.52, 122.49, 12.43 × 4.52 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "2 3/4"" | 110.94, 122.49, 17.22 × 4.52 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "3 1/4"" | 128.16, 122.49, 15.53 × 4.52 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1 1/4"" | 143.69, 122.49, 11.96 × 4.52 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "2 1/2"" | 155.66, 122.49, 11.96 × 4.52 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "3 3/4"" | 167.62, 122.49, 11.96 × 4.52 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.59, 122.49, 10.77 × 4.52 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "6"" | 3.7, 127, 18.77 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 22.47, 127, 17.92 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 40.39, 127, 17.2 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 57.59, 127, 21.37 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 78.96, 127, 19.56 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "3/4"" | 98.52, 127, 12.43 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "3"" | 110.94, 127, 17.22 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "5 7/16"" | 128.16, 127, 15.53 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "1 1/4"" | 143.69, 127, 11.96 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "2 1/2"" | 155.66, 127, 11.96 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "3 3/4"" | 167.62, 127, 11.96 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "5"" | 179.59, 127, 10.77 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "12"" | 3.7, 131.39, 18.77 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 22.47, 131.39, 17.92 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1"" | 40.39, 131.39, 17.2 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "4"" | 57.59, 131.39, 21.37 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "5 3/4"" | 78.96, 131.39, 19.56 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "3/4"" | 98.52, 131.39, 12.43 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "3"" | 110.94, 131.39, 17.22 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "6 3/4"" | 128.16, 131.39, 15.53 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.69, 131.39, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "2 1/2"" | 155.66, 131.39, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "3 3/4"" | 167.62, 131.39, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "5"" | 179.59, 131.39, 10.77 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "18"" | 3.7, 135.78, 18.77 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 22.47, 135.78, 17.92 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1"" | 40.39, 135.78, 17.2 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "4"" | 57.59, 135.78, 21.37 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "6 3/4"" | 78.96, 135.78, 19.56 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 98.52, 135.78, 12.43 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 110.94, 135.78, 17.22 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 128.16, 135.78, 15.53 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.69, 135.78, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 155.66, 135.78, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 167.62, 135.78, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.59, 135.78, 10.77 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "24"" | 3.7, 140.16, 18.77 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 22.47, 140.16, 17.92 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1"" | 40.39, 140.16, 17.2 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "4"" | 57.59, 140.16, 21.37 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "7 1/2"" | 78.96, 140.16, 19.56 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 98.52, 140.16, 12.43 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 110.94, 140.16, 17.22 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 128.16, 140.16, 15.53 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.69, 140.16, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 155.66, 140.16, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 167.62, 140.16, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.59, 140.16, 10.77 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "30"" | 3.7, 144.55, 18.77 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 22.47, 144.55, 17.92 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1"" | 40.39, 144.55, 17.2 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "4"" | 57.59, 144.55, 21.37 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "8 1/8"" | 78.96, 144.55, 19.56 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 98.52, 144.55, 12.43 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 110.94, 144.55, 17.22 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 128.16, 144.55, 15.53 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.69, 144.55, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 155.66, 144.55, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 167.62, 144.55, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.59, 144.55, 10.77 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "36"" | 3.7, 148.94, 18.77 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 22.47, 148.94, 17.92 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1"" | 40.39, 148.94, 17.2 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "4"" | 57.59, 148.94, 21.37 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "8 9/16"" | 78.96, 148.94, 19.56 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 98.52, 148.94, 12.43 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 110.94, 148.94, 17.22 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 128.16, 148.94, 15.53 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.69, 148.94, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 155.66, 148.94, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 167.62, 148.94, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.59, 148.94, 10.77 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "42"" | 3.7, 153.32, 18.77 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 22.47, 153.32, 17.92 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1"" | 40.39, 153.32, 17.2 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "4"" | 57.59, 153.32, 21.37 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "8 7/8"" | 78.96, 153.32, 19.56 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 98.52, 153.32, 12.43 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 110.94, 153.32, 17.22 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 128.16, 153.32, 15.53 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.69, 153.32, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 155.66, 153.32, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 167.62, 153.32, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.59, 153.32, 10.77 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "48"" | 3.7, 157.71, 18.77 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 22.47, 157.71, 17.92 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1"" | 40.39, 157.71, 17.2 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "4"" | 57.59, 157.71, 21.37 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "9 1/8"" | 78.96, 157.71, 19.56 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 98.52, 157.71, 12.43 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 110.94, 157.71, 17.22 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 128.16, 157.71, 15.53 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.69, 157.71, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 155.66, 157.71, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 167.62, 157.71, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.59, 157.71, 10.77 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "54"" | 3.7, 162.09, 18.77 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 22.47, 162.09, 17.92 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1"" | 40.39, 162.09, 17.2 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "4"" | 57.59, 162.09, 21.37 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "9 1/4"" | 78.96, 162.09, 19.56 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 98.52, 162.09, 12.43 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 110.94, 162.09, 17.22 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 128.16, 162.09, 15.53 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.69, 162.09, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 155.66, 162.09, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 167.62, 162.09, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.59, 162.09, 10.77 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "60"" | 3.7, 166.48, 18.77 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 22.47, 166.48, 17.92 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 40.39, 166.48, 17.2 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 57.59, 166.48, 21.37 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 78.96, 166.48, 19.56 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 98.52, 166.48, 12.43 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 110.94, 166.48, 17.22 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 128.16, 166.48, 15.53 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 143.69, 166.48, 11.96 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 155.66, 166.48, 11.96 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 167.62, 166.48, 11.96 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 179.59, 166.48, 10.77 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "66"" | 3.7, 170.87, 18.77 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 22.47, 170.87, 17.92 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 40.39, 170.87, 17.2 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 57.59, 170.87, 21.37 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 78.96, 170.87, 19.56 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 98.52, 170.87, 12.43 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 110.94, 170.87, 17.22 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 128.16, 170.87, 15.53 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.69, 170.87, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 155.66, 170.87, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 167.62, 170.87, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.59, 170.87, 10.77 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "72"" | 3.7, 175.25, 18.77 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "2 15/16"" | 22.47, 175.25, 17.92 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 40.39, 175.25, 17.2 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 57.59, 175.25, 21.37 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 78.96, 175.25, 19.56 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 98.52, 175.25, 12.43 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 110.94, 175.25, 17.22 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 128.16, 175.25, 15.53 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.69, 175.25, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 155.66, 175.25, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 167.62, 175.25, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.59, 175.25, 10.77 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "78"" | 3.7, 179.64, 18.77 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "5 13/16"" | 22.47, 179.64, 17.92 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 40.39, 179.64, 17.2 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 57.59, 179.64, 21.37 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 78.96, 179.64, 19.56 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 98.52, 179.64, 12.43 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 110.94, 179.64, 17.22 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 128.16, 179.64, 15.53 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.69, 179.64, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 155.66, 179.64, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 167.62, 179.64, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.59, 179.64, 10.77 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "84"" | 3.7, 184.03, 18.77 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "7 3/8"" | 22.47, 184.03, 17.92 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 40.39, 184.03, 17.2 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 57.59, 184.03, 21.37 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 78.96, 184.03, 19.56 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 98.52, 184.03, 12.43 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 110.94, 184.03, 17.22 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 128.16, 184.03, 15.53 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.69, 184.03, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 155.66, 184.03, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 167.62, 184.03, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.59, 184.03, 10.77 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "90"" | 3.7, 188.41, 18.77 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "7 7/8"" | 22.47, 188.41, 17.92 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 40.39, 188.41, 17.2 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 57.59, 188.41, 21.37 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 78.96, 188.41, 19.56 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 98.52, 188.41, 12.43 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 110.94, 188.41, 17.22 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 128.16, 188.41, 15.53 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.69, 188.41, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 155.66, 188.41, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 167.62, 188.41, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.59, 188.41, 10.77 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "96"" | 3.7, 192.8, 18.77 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "7"" | 22.47, 192.8, 17.92 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 40.39, 192.8, 17.2 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 57.59, 192.8, 21.37 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 78.96, 192.8, 19.56 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 98.52, 192.8, 12.43 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 110.94, 192.8, 17.22 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 128.16, 192.8, 15.53 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.69, 192.8, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 155.66, 192.8, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 167.62, 192.8, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.59, 192.8, 10.77 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "102"" | 3.7, 197.18, 18.77 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "5 5/16"" | 22.47, 197.18, 17.92 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 40.39, 197.18, 17.2 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 57.59, 197.18, 21.37 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 78.96, 197.18, 19.56 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 98.52, 197.18, 12.43 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 110.94, 197.18, 17.22 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 128.16, 197.18, 15.53 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.69, 197.18, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 155.66, 197.18, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 167.62, 197.18, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.59, 197.18, 10.77 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "Nose tip" | 3.7, 201.57, 18.77 × 4.39 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 22.47, 201.57, 17.92 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 40.39, 201.57, 17.2 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 57.59, 201.57, 21.37 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 78.96, 201.57, 19.56 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 98.52, 201.57, 12.43 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 110.94, 201.57, 17.22 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 128.16, 201.57, 15.53 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.69, 201.57, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 155.66, 201.57, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 167.62, 201.57, 11.96 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.59, 201.57, 10.77 × 4.39 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "Deepest cut is the largest gap under a straig…" | 2.38, 209, 189.29 × 7.94 | 9 pt, w400, rgb(86, 97, 113) | — |
| "Layout marks are measured out from the string…" | 2.38, 217.73, 189.29 × 15.88 | 9 pt, w400, rgb(86, 97, 113) | — |
| "Wide point 57 1/2" and fin 5 1/2" from the ta…" | 2.38, 234.4, 189.29 × 3.97 | 9 pt, w400, rgb(86, 97, 113) | — |
| "Bottom Contours · Tables" | 1.85, 255.47, 59.23 × 4.76 | 9 pt, w800, track 0.15 em, uppercase, rgb(86, 97, 113) | — |
| "Page 4 of 4" | 131.84, 255.47, 60.37 × 4.76 | 9 pt, w400, rgb(86, 97, 113) | — |
| "·" | 131.84, 255.73, 42.9 × 3.97 | 9 pt, w400, rgb(86, 97, 113) | .order-form-mark-site |
| "www.ShaperAssistant.com" | 131.84, 255.73, 40.19 × 3.97 | 9 pt, w400, rgb(86, 97, 113) | — |

### Drawings (each `<svg>`: its view box, its drawn box and scale)

| Drawing | Drawn box x, y, w × h (mm) | View box | Scale (dots per view-box unit) |
|---|---|---|---|
| svg | 1.85, 1.31, 47.27 × 4.29 | 0 0 1629.9300537109375 147.9499969482422 | 0.1096 |

### What differs between boards and systems

- **bottom-notes-own-sheet (imperial)** against bottom-tables-own-sheet (imperial): its layout has 411 measured parts for bottom-tables-own-sheet (imperial) and 445 for bottom-notes-own-sheet (imperial): the content differs, not just the figures.

## Bottom Contours — the notes sheet

Measured on **bottom-notes-own-sheet** (imperial); 1 measurement of this page in all (bottom-notes-own-sheet imperial).

### Boxes and fills

| Part | Box x, y, w × h (mm) | Border (mm) / radius / fill | Set by |
|---|---|---|---|
| div.order-form-band-refhead | 1.85, 1.85, 190.35 × 6.6 | border 0/0/0.26/0 rgb(31, 42, 59) | .order-form-band-refhead |

### Text

| Part | Box x, y, w × h (mm) | Type | Set by |
|---|---|---|---|
| "Unnamed board" | 51.24, 1.89, 27.17 × 5.24 | 9.9 pt, w700, rgb(31, 42, 59) | .order-form-value → --order-form-value (order-form.css) |
| "9'10" · 23" · 3" · 75.3 L" | 153.71, 1.89, 38.5 × 5.24 | 9.9 pt, w700, rgb(86, 97, 113) | .order-form-value → --order-form-value (order-form.css) |
| "Deepest cut is the largest gap under a straig…" | 2.38, 10.04, 189.29 × 7.94 | 9 pt, w400, rgb(86, 97, 113) | — |
| "Layout marks are measured out from the string…" | 2.38, 18.77, 189.29 × 15.88 | 9 pt, w400, rgb(86, 97, 113) | — |
| "Wide point 62 1/2" and fin 5 1/2" from the ta…" | 2.38, 35.44, 189.29 × 3.97 | 9 pt, w400, rgb(86, 97, 113) | — |
| "Bottom Contours · Reading the Tables" | 1.85, 255.47, 87.3 × 4.76 | 9 pt, w800, track 0.15 em, uppercase, rgb(86, 97, 113) | — |
| "Page 5 of 5" | 132.17, 255.47, 60.03 × 4.76 | 9 pt, w400, rgb(86, 97, 113) | — |
| "·" | 132.17, 255.73, 42.9 × 3.97 | 9 pt, w400, rgb(86, 97, 113) | .order-form-mark-site |
| "www.ShaperAssistant.com" | 132.17, 255.73, 40.19 × 3.97 | 9 pt, w400, rgb(86, 97, 113) | — |

### Drawings (each `<svg>`: its view box, its drawn box and scale)

| Drawing | Drawn box x, y, w × h (mm) | View box | Scale (dots per view-box unit) |
|---|---|---|---|
| svg | 1.85, 1.31, 47.27 × 4.29 | 0 0 1629.9300537109375 147.9499969482422 | 0.1096 |

## Bottom Contours — the depths sheet (tables split)

Measured on **bottom-split-12ft** (imperial); 2 measurements of this page in all (bottom-split-12ft imperial, bottom-split-12ft metric).

### Boxes and fills

| Part | Box x, y, w × h (mm) | Border (mm) / radius / fill | Set by |
|---|---|---|---|
| div.order-form-band-refhead | 1.85, 1.85, 190.35 × 6.6 | border 0/0/0.26/0 rgb(31, 42, 59) | .order-form-band-refhead |
| div | 1.85, 9.51, 190.35 × 135.59 | border 0.26/0.26/0.26/0.26 rgb(31, 42, 59), radius 0.79 | — |
| div | 2.12, 9.78, 189.82 × 5.03 | border 0/0/0.26/0 rgb(31, 42, 59) | — |
| tr | 3.7, 15.86, 186.65 × 4.76 | border 0/0/0.53/0 rgb(137, 124, 88) | — |
| tr | 3.7, 20.63, 186.65 × 5.05 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 25.67, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 30.59, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 35.5, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 40.42, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 45.33, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 50.25, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 55.17, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 60.08, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 65, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 69.91, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 74.83, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 79.74, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 84.66, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 89.57, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 94.49, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 99.4, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 104.32, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 109.24, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 114.15, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 119.07, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 123.98, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 128.9, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 133.81, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |
| tr | 3.7, 138.73, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | data-bottom-sheet-row-at |

### Text

| Part | Box x, y, w × h (mm) | Type | Set by |
|---|---|---|---|
| "Unnamed board" | 51.24, 1.89, 27.17 × 5.24 | 9.9 pt, w700, rgb(31, 42, 59) | .order-form-value → --order-form-value (order-form.css) |
| "12'0" · 31" · 3" · 130.0 L" | 152.47, 1.89, 39.74 × 5.24 | 9.9 pt, w700, rgb(86, 97, 113) | .order-form-value → --order-form-value (order-form.css) |
| "Depths under a straightedge" | 3.7, 10.57, 66.52 × 3.18 | 9 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-caption → --order-form-caption (order-form.css) |
| "From the tail" | 3.7, 15.86, 40.34 × 4.76 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Width" | 44.04, 15.86, 36.88 × 4.76 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Deepest cut" | 80.93, 15.86, 42.23 × 4.76 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Rail lift" | 123.15, 15.86, 25.32 × 4.76 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Stringer left" | 148.47, 15.86, 41.88 × 4.76 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Tail" | 3.7, 20.63, 40.34 × 5.05 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "8 1/2"" | 44.04, 20.63, 36.88 × 5.05 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "33/64"" | 80.93, 20.63, 42.23 × 5.05 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "3/16"" | 123.15, 20.63, 25.32 × 5.05 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "7/8"" | 148.47, 20.63, 41.88 × 5.05 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "6"" | 3.7, 25.67, 40.34 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "13 3/4"" | 44.04, 25.67, 36.88 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "1/2"" | 80.93, 25.67, 42.23 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "3/16"" | 123.15, 25.67, 25.32 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "1 1/4"" | 148.47, 25.67, 41.88 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "12"" | 3.7, 30.59, 40.34 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "17 1/2"" | 44.04, 30.59, 36.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "19/64"" | 80.93, 30.59, 42.23 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "5/64"" | 123.15, 30.59, 25.32 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1 9/16"" | 148.47, 30.59, 41.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "18"" | 3.7, 35.5, 40.34 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "20 7/16"" | 44.04, 35.5, 36.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1/8"" | 80.93, 35.5, 42.23 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 123.15, 35.5, 25.32 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1 13/16"" | 148.47, 35.5, 41.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "24"" | 3.7, 40.42, 40.34 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "22 13/16"" | 44.04, 40.42, 36.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "7/64"" | 80.93, 40.42, 42.23 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 123.15, 40.42, 25.32 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "2 1/16"" | 148.47, 40.42, 41.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "30"" | 3.7, 45.33, 40.34 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "24 13/16"" | 44.04, 45.33, 36.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "3/32"" | 80.93, 45.33, 42.23 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 123.15, 45.33, 25.32 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "2 5/16"" | 148.47, 45.33, 41.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "36"" | 3.7, 50.25, 40.34 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "26 1/2"" | 44.04, 50.25, 36.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "5/64"" | 80.93, 50.25, 42.23 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 123.15, 50.25, 25.32 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "2 1/2"" | 148.47, 50.25, 41.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "42"" | 3.7, 55.17, 40.34 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "27 13/16"" | 44.04, 55.17, 36.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1/16"" | 80.93, 55.17, 42.23 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 123.15, 55.17, 25.32 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "2 5/8"" | 148.47, 55.17, 41.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "48"" | 3.7, 60.08, 40.34 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "28 15/16"" | 44.04, 60.08, 36.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "3/64"" | 80.93, 60.08, 42.23 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 123.15, 60.08, 25.32 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "2 3/4"" | 148.47, 60.08, 41.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "54"" | 3.7, 65, 40.34 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "29 3/4"" | 44.04, 65, 36.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1/32"" | 80.93, 65, 42.23 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 123.15, 65, 25.32 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "2 7/8"" | 148.47, 65, 41.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "60"" | 3.7, 69.91, 40.34 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "30 3/8"" | 44.04, 69.91, 36.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1/64"" | 80.93, 69.91, 42.23 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 123.15, 69.91, 25.32 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "2 15/16"" | 148.47, 69.91, 41.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "66"" | 3.7, 74.83, 40.34 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "30 3/4"" | 44.04, 74.83, 36.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 80.93, 74.83, 42.23 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 123.15, 74.83, 25.32 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "3"" | 148.47, 74.83, 41.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "72"" | 3.7, 79.74, 40.34 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "30 15/16"" | 44.04, 79.74, 36.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 80.93, 79.74, 42.23 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 123.15, 79.74, 25.32 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "3"" | 148.47, 79.74, 41.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "78"" | 3.7, 84.66, 40.34 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "31"" | 44.04, 84.66, 36.88 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 80.93, 84.66, 42.23 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 123.15, 84.66, 25.32 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "3"" | 148.47, 84.66, 41.88 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "84"" | 3.7, 89.57, 40.34 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "30 15/16"" | 44.04, 89.57, 36.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 80.93, 89.57, 42.23 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 123.15, 89.57, 25.32 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "2 15/16"" | 148.47, 89.57, 41.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "90"" | 3.7, 94.49, 40.34 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "30 13/16"" | 44.04, 94.49, 36.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 80.93, 94.49, 42.23 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 123.15, 94.49, 25.32 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "2 13/16"" | 148.47, 94.49, 41.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "96"" | 3.7, 99.4, 40.34 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "30 9/16"" | 44.04, 99.4, 36.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 80.93, 99.4, 42.23 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 123.15, 99.4, 25.32 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "2 11/16"" | 148.47, 99.4, 41.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "102"" | 3.7, 104.32, 40.34 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "30 1/4"" | 44.04, 104.32, 36.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 80.93, 104.32, 42.23 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 123.15, 104.32, 25.32 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "2 1/2"" | 148.47, 104.32, 41.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "108"" | 3.7, 109.24, 40.34 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "29 11/16"" | 44.04, 109.24, 36.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 80.93, 109.24, 42.23 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 123.15, 109.24, 25.32 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "2 5/16"" | 148.47, 109.24, 41.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "114"" | 3.7, 114.15, 40.34 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "28 15/16"" | 44.04, 114.15, 36.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "7/64"" | 80.93, 114.15, 42.23 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 123.15, 114.15, 25.32 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "2"" | 148.47, 114.15, 41.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "120"" | 3.7, 119.07, 40.34 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "27 13/16"" | 44.04, 119.07, 36.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "7/32"" | 80.93, 119.07, 42.23 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 123.15, 119.07, 25.32 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1 5/8"" | 148.47, 119.07, 41.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "126"" | 3.7, 123.98, 40.34 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "26 1/8"" | 44.04, 123.98, 36.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "15/64"" | 80.93, 123.98, 42.23 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 123.15, 123.98, 25.32 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1 5/16"" | 148.47, 123.98, 41.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "132"" | 3.7, 128.9, 40.34 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "23 1/2"" | 44.04, 128.9, 36.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "9/64"" | 80.93, 128.9, 42.23 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 123.15, 128.9, 25.32 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1 3/16"" | 148.47, 128.9, 41.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "138"" | 3.7, 133.81, 40.34 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "18 7/8"" | 44.04, 133.81, 36.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1/64"" | 80.93, 133.81, 42.23 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 123.15, 133.81, 25.32 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1 1/16"" | 148.47, 133.81, 41.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "Nose tip" | 3.7, 138.73, 40.34 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 44.04, 138.73, 36.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 80.93, 138.73, 42.23 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 123.15, 138.73, 25.32 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 148.47, 138.73, 41.88 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "Deepest cut is the largest gap under a straig…" | 2.38, 146.69, 189.29 × 7.94 | 9 pt, w400, rgb(86, 97, 113) | — |
| "Wide point 75 1/2" and fin 5 1/2" from the ta…" | 2.38, 155.42, 189.29 × 3.97 | 9 pt, w400, rgb(86, 97, 113) | — |
| "Bottom Contours · Depths" | 1.85, 255.47, 59.91 × 4.76 | 9 pt, w800, track 0.15 em, uppercase, rgb(86, 97, 113) | — |
| "Page 4 of 5" | 132.01, 255.47, 60.2 × 4.76 | 9 pt, w400, rgb(86, 97, 113) | — |
| "·" | 132.01, 255.73, 42.9 × 3.97 | 9 pt, w400, rgb(86, 97, 113) | .order-form-mark-site |
| "www.ShaperAssistant.com" | 132.01, 255.73, 40.19 × 3.97 | 9 pt, w400, rgb(86, 97, 113) | — |

### Drawings (each `<svg>`: its view box, its drawn box and scale)

| Drawing | Drawn box x, y, w × h (mm) | View box | Scale (dots per view-box unit) |
|---|---|---|---|
| svg | 1.85, 1.31, 47.27 × 4.29 | 0 0 1629.9300537109375 147.9499969482422 | 0.1096 |

### What differs between boards and systems

- **bottom-split-12ft (metric)** against bottom-split-12ft (imperial): 105 parts differ.
  - "12'0" · 31" · 3" · 130.0 L": 152.47, 1.89, 39.74 × 5.24 → 143.26, 1.89, 48.94 × 5.24
  - "Width": 44.04, 15.86, 36.88 × 4.76 → 44.25, 15.86, 28.11 × 4.76
  - "Deepest cut": 80.93, 15.86, 42.23 × 4.76 → 72.36, 15.86, 43.42 × 4.76
  - "Rail lift": 123.15, 15.86, 25.32 × 4.76 → 115.78, 15.86, 31.4 × 4.76
  - "Stringer left": 148.47, 15.86, 41.88 × 4.76 → 147.17, 15.86, 43.18 × 4.76
  - "8 1/2"": 44.04, 20.63, 36.88 × 5.05 → 44.25, 20.63, 28.11 × 5.05
  - "33/64"": 80.93, 20.63, 42.23 × 5.05 → 72.36, 20.63, 43.42 × 5.05
  - "3/16"": 123.15, 20.63, 25.32 × 5.05 → 115.78, 20.63, 31.4 × 5.05
  - "7/8"": 148.47, 20.63, 41.88 × 5.05 → 147.17, 20.63, 43.18 × 5.05
  - "13 3/4"": 44.04, 25.67, 36.88 × 4.92 → 44.25, 25.67, 28.11 × 4.92
  - "1/2"": 80.93, 25.67, 42.23 × 4.92 → 72.36, 25.67, 43.42 × 4.92
  - "3/16"": 123.15, 25.67, 25.32 × 4.92 → 115.78, 25.67, 31.4 × 4.92
  - "1 1/4"": 148.47, 25.67, 41.88 × 4.92 → 147.17, 25.67, 43.18 × 4.92
  - "17 1/2"": 44.04, 30.59, 36.88 × 4.92 → 44.25, 30.59, 28.11 × 4.92
  - … and 91 more (see `measurements/bottom-split-12ft-metric.json`).

## Bottom Contours — the layout marks sheet (tables split)

Measured on **bottom-split-12ft** (imperial); 2 measurements of this page in all (bottom-split-12ft imperial, bottom-split-12ft metric).

### Boxes and fills

| Part | Box x, y, w × h (mm) | Border (mm) / radius / fill | Set by |
|---|---|---|---|
| div.order-form-band-refhead | 1.85, 1.85, 190.35 × 6.6 | border 0/0/0.26/0 rgb(31, 42, 59) | .order-form-band-refhead |
| div | 1.85, 9.51, 190.35 × 140.35 | border 0.26/0.26/0.26/0.26 rgb(31, 42, 59), radius 0.79 | — |
| div | 2.12, 9.78, 189.82 × 5.82 | border 0/0/0.26/0 rgb(31, 42, 59) | — |
| tr | 3.7, 16.66, 186.65 × 8.73 | border 0/0/0.53/0 rgb(137, 124, 88) | — |
| tr | 3.7, 25.39, 186.65 × 5.05 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 30.44, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 35.35, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 40.27, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 45.18, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 50.1, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 55.01, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 59.93, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 64.84, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 69.76, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 74.67, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 79.59, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 84.51, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 89.42, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 94.34, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 99.25, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 104.17, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 109.08, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 114, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 118.91, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 123.83, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 128.74, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 133.66, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 138.58, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | — |
| tr | 3.7, 143.49, 186.65 × 4.92 | border 0/0/0.26/0 rgb(137, 124, 88) | — |

### Text

| Part | Box x, y, w × h (mm) | Type | Set by |
|---|---|---|---|
| "Unnamed board" | 51.24, 1.89, 27.17 × 5.24 | 9.9 pt, w700, rgb(31, 42, 59) | .order-form-value → --order-form-value (order-form.css) |
| "12'0" · 31" · 3" · 130.0 L" | 152.47, 1.89, 39.74 × 5.24 | 9.9 pt, w700, rgb(86, 97, 113) | .order-form-value → --order-form-value (order-form.css) |
| "Layout marks" | 3.7, 11.1, 31.49 × 3.18 | 9 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | .order-form-caption → --order-form-caption (order-form.css) |
| "off the stringer" | 167.19, 10.57, 23.16 × 3.97 | 9 pt, w700, rgb(86, 97, 113) | .order-form-micro → --order-form-micro (order-form.css) |
| "From the tail" | 3.7, 16.66, 18.67 × 8.73 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Nose edge" | 22.38, 16.66, 18.34 × 8.73 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Center flat" | 40.72, 16.66, 17.08 × 8.73 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Center trough" | 57.8, 16.66, 21.14 × 8.73 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Center edge" | 78.94, 16.66, 20.36 × 8.73 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Tail flat" | 99.29, 16.66, 12.34 × 8.73 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Tail trough" | 111.64, 16.66, 17.09 × 8.73 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Tail edge" | 128.73, 16.66, 15.02 × 8.73 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Wall 1" | 143.76, 16.66, 11.96 × 8.73 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Wall 2" | 155.72, 16.66, 11.96 × 8.73 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Wall 3" | 167.68, 16.66, 11.96 × 8.73 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Wall 4" | 179.65, 16.66, 10.7 × 8.73 | 9 pt, w800, rgb(31, 42, 59) | — |
| "Tail" | 3.7, 25.39, 18.67 × 5.05 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 22.38, 25.39, 18.34 × 5.05 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 40.72, 25.39, 17.08 × 5.05 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 57.8, 25.39, 21.14 × 5.05 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 78.94, 25.39, 20.36 × 5.05 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "3/4"" | 99.29, 25.39, 12.34 × 5.05 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "2 3/4"" | 111.64, 25.39, 17.09 × 5.05 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "3 1/4"" | 128.73, 25.39, 15.02 × 5.05 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1 1/4"" | 143.76, 25.39, 11.96 × 5.05 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "2 1/2"" | 155.72, 25.39, 11.96 × 5.05 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "3 3/4"" | 167.68, 25.39, 11.96 × 5.05 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.65, 25.39, 10.7 × 5.05 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "6"" | 3.7, 30.44, 18.67 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 22.38, 30.44, 18.34 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 40.72, 30.44, 17.08 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 57.8, 30.44, 21.14 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 78.94, 30.44, 20.36 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "3/4"" | 99.29, 30.44, 12.34 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "3"" | 111.64, 30.44, 17.09 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "5 7/8"" | 128.73, 30.44, 15.02 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "1 1/4"" | 143.76, 30.44, 11.96 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "2 1/2"" | 155.72, 30.44, 11.96 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "3 3/4"" | 167.68, 30.44, 11.96 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "5"" | 179.65, 30.44, 10.7 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "12"" | 3.7, 35.35, 18.67 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 22.38, 35.35, 18.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1"" | 40.72, 35.35, 17.08 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "4"" | 57.8, 35.35, 21.14 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "6 3/4"" | 78.94, 35.35, 20.36 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "3/4"" | 99.29, 35.35, 12.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "3"" | 111.64, 35.35, 17.09 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "7 3/4"" | 128.73, 35.35, 15.02 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.76, 35.35, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "2 1/2"" | 155.72, 35.35, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "3 3/4"" | 167.68, 35.35, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "5"" | 179.65, 35.35, 10.7 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "18"" | 3.7, 40.27, 18.67 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 22.38, 40.27, 18.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1"" | 40.72, 40.27, 17.08 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "4"" | 57.8, 40.27, 21.14 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "8 3/16"" | 78.94, 40.27, 20.36 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 99.29, 40.27, 12.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 111.64, 40.27, 17.09 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 128.73, 40.27, 15.02 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.76, 40.27, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 155.72, 40.27, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 167.68, 40.27, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.65, 40.27, 10.7 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "24"" | 3.7, 45.18, 18.67 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 22.38, 45.18, 18.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1"" | 40.72, 45.18, 17.08 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "4"" | 57.8, 45.18, 21.14 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "9 7/16"" | 78.94, 45.18, 20.36 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 99.29, 45.18, 12.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 111.64, 45.18, 17.09 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 128.73, 45.18, 15.02 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.76, 45.18, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 155.72, 45.18, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 167.68, 45.18, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.65, 45.18, 10.7 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "30"" | 3.7, 50.1, 18.67 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 22.38, 50.1, 18.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1"" | 40.72, 50.1, 17.08 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "4"" | 57.8, 50.1, 21.14 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "10 7/16"" | 78.94, 50.1, 20.36 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 99.29, 50.1, 12.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 111.64, 50.1, 17.09 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 128.73, 50.1, 15.02 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.76, 50.1, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 155.72, 50.1, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 167.68, 50.1, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.65, 50.1, 10.7 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "36"" | 3.7, 55.01, 18.67 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 22.38, 55.01, 18.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1"" | 40.72, 55.01, 17.08 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "4"" | 57.8, 55.01, 21.14 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "11 1/4"" | 78.94, 55.01, 20.36 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 99.29, 55.01, 12.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 111.64, 55.01, 17.09 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 128.73, 55.01, 15.02 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.76, 55.01, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 155.72, 55.01, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 167.68, 55.01, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.65, 55.01, 10.7 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "42"" | 3.7, 59.93, 18.67 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 22.38, 59.93, 18.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1"" | 40.72, 59.93, 17.08 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "4"" | 57.8, 59.93, 21.14 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "11 15/16"" | 78.94, 59.93, 20.36 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 99.29, 59.93, 12.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 111.64, 59.93, 17.09 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 128.73, 59.93, 15.02 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.76, 59.93, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 155.72, 59.93, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 167.68, 59.93, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.65, 59.93, 10.7 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "48"" | 3.7, 64.84, 18.67 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 22.38, 64.84, 18.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1"" | 40.72, 64.84, 17.08 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "4"" | 57.8, 64.84, 21.14 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "12 7/16"" | 78.94, 64.84, 20.36 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 99.29, 64.84, 12.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 111.64, 64.84, 17.09 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 128.73, 64.84, 15.02 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.76, 64.84, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 155.72, 64.84, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 167.68, 64.84, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.65, 64.84, 10.7 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "54"" | 3.7, 69.76, 18.67 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 22.38, 69.76, 18.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1"" | 40.72, 69.76, 17.08 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "4"" | 57.8, 69.76, 21.14 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "12 7/8"" | 78.94, 69.76, 20.36 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 99.29, 69.76, 12.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 111.64, 69.76, 17.09 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 128.73, 69.76, 15.02 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.76, 69.76, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 155.72, 69.76, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 167.68, 69.76, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.65, 69.76, 10.7 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "60"" | 3.7, 74.67, 18.67 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 22.38, 74.67, 18.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1"" | 40.72, 74.67, 17.08 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "4"" | 57.8, 74.67, 21.14 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "13 3/16"" | 78.94, 74.67, 20.36 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 99.29, 74.67, 12.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 111.64, 74.67, 17.09 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 128.73, 74.67, 15.02 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.76, 74.67, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 155.72, 74.67, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 167.68, 74.67, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.65, 74.67, 10.7 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "66"" | 3.7, 79.59, 18.67 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 22.38, 79.59, 18.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1"" | 40.72, 79.59, 17.08 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "4"" | 57.8, 79.59, 21.14 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "13 3/8"" | 78.94, 79.59, 20.36 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 99.29, 79.59, 12.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 111.64, 79.59, 17.09 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 128.73, 79.59, 15.02 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.76, 79.59, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 155.72, 79.59, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 167.68, 79.59, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.65, 79.59, 10.7 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "72"" | 3.7, 84.51, 18.67 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 22.38, 84.51, 18.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "1"" | 40.72, 84.51, 17.08 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "4"" | 57.8, 84.51, 21.14 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "13 1/2"" | 78.94, 84.51, 20.36 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 99.29, 84.51, 12.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 111.64, 84.51, 17.09 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 128.73, 84.51, 15.02 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.76, 84.51, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 155.72, 84.51, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 167.68, 84.51, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.65, 84.51, 10.7 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "78"" | 3.7, 89.42, 18.67 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 22.38, 89.42, 18.34 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 40.72, 89.42, 17.08 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 57.8, 89.42, 21.14 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 78.94, 89.42, 20.36 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 99.29, 89.42, 12.34 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 111.64, 89.42, 17.09 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 128.73, 89.42, 15.02 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 143.76, 89.42, 11.96 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 155.72, 89.42, 11.96 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 167.68, 89.42, 11.96 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 179.65, 89.42, 10.7 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "84"" | 3.7, 94.34, 18.67 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 22.38, 94.34, 18.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 40.72, 94.34, 17.08 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 57.8, 94.34, 21.14 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 78.94, 94.34, 20.36 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 99.29, 94.34, 12.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 111.64, 94.34, 17.09 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 128.73, 94.34, 15.02 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.76, 94.34, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 155.72, 94.34, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 167.68, 94.34, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.65, 94.34, 10.7 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "90"" | 3.7, 99.25, 18.67 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 22.38, 99.25, 18.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 40.72, 99.25, 17.08 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 57.8, 99.25, 21.14 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 78.94, 99.25, 20.36 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 99.29, 99.25, 12.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 111.64, 99.25, 17.09 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 128.73, 99.25, 15.02 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.76, 99.25, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 155.72, 99.25, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 167.68, 99.25, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.65, 99.25, 10.7 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "96"" | 3.7, 104.17, 18.67 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 22.38, 104.17, 18.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 40.72, 104.17, 17.08 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 57.8, 104.17, 21.14 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 78.94, 104.17, 20.36 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 99.29, 104.17, 12.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 111.64, 104.17, 17.09 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 128.73, 104.17, 15.02 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.76, 104.17, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 155.72, 104.17, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 167.68, 104.17, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.65, 104.17, 10.7 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "102"" | 3.7, 109.08, 18.67 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 22.38, 109.08, 18.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 40.72, 109.08, 17.08 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 57.8, 109.08, 21.14 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 78.94, 109.08, 20.36 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 99.29, 109.08, 12.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 111.64, 109.08, 17.09 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 128.73, 109.08, 15.02 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.76, 109.08, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 155.72, 109.08, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 167.68, 109.08, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.65, 109.08, 10.7 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "108"" | 3.7, 114, 18.67 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "4 3/16"" | 22.38, 114, 18.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 40.72, 114, 17.08 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 57.8, 114, 21.14 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 78.94, 114, 20.36 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 99.29, 114, 12.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 111.64, 114, 17.09 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 128.73, 114, 15.02 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.76, 114, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 155.72, 114, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 167.68, 114, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.65, 114, 10.7 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "114"" | 3.7, 118.91, 18.67 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "8 1/8"" | 22.38, 118.91, 18.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 40.72, 118.91, 17.08 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 57.8, 118.91, 21.14 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 78.94, 118.91, 20.36 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 99.29, 118.91, 12.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 111.64, 118.91, 17.09 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 128.73, 118.91, 15.02 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.76, 118.91, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 155.72, 118.91, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 167.68, 118.91, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.65, 118.91, 10.7 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "120"" | 3.7, 123.83, 18.67 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "10 1/4"" | 22.38, 123.83, 18.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 40.72, 123.83, 17.08 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 57.8, 123.83, 21.14 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 78.94, 123.83, 20.36 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 99.29, 123.83, 12.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 111.64, 123.83, 17.09 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 128.73, 123.83, 15.02 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.76, 123.83, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 155.72, 123.83, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 167.68, 123.83, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.65, 123.83, 10.7 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "126"" | 3.7, 128.74, 18.67 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "10 13/16"" | 22.38, 128.74, 18.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 40.72, 128.74, 17.08 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 57.8, 128.74, 21.14 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 78.94, 128.74, 20.36 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 99.29, 128.74, 12.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 111.64, 128.74, 17.09 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 128.73, 128.74, 15.02 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.76, 128.74, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 155.72, 128.74, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 167.68, 128.74, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.65, 128.74, 10.7 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "132"" | 3.7, 133.66, 18.67 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "9 1/2"" | 22.38, 133.66, 18.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 40.72, 133.66, 17.08 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 57.8, 133.66, 21.14 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 78.94, 133.66, 20.36 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 99.29, 133.66, 12.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 111.64, 133.66, 17.09 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 128.73, 133.66, 15.02 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.76, 133.66, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 155.72, 133.66, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 167.68, 133.66, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.65, 133.66, 10.7 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "138"" | 3.7, 138.58, 18.67 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "7 3/16"" | 22.38, 138.58, 18.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 40.72, 138.58, 17.08 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 57.8, 138.58, 21.14 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 78.94, 138.58, 20.36 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 99.29, 138.58, 12.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 111.64, 138.58, 17.09 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 128.73, 138.58, 15.02 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.76, 138.58, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 155.72, 138.58, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 167.68, 138.58, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.65, 138.58, 10.7 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "Nose tip" | 3.7, 143.49, 18.67 × 4.92 | 9.35 pt, w700, rgb(31, 42, 59) | — |
| "—" | 22.38, 143.49, 18.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 40.72, 143.49, 17.08 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 57.8, 143.49, 21.14 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 78.94, 143.49, 20.36 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 99.29, 143.49, 12.34 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 111.64, 143.49, 17.09 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 128.73, 143.49, 15.02 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 143.76, 143.49, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 155.72, 143.49, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 167.68, 143.49, 11.96 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "—" | 179.65, 143.49, 10.7 × 4.92 | 9.35 pt, w400, rgb(86, 97, 113) | — |
| "Layout marks are measured out from the string…" | 2.38, 151.45, 189.29 × 15.88 | 9 pt, w400, rgb(86, 97, 113) | — |
| "Wide point 75 1/2" and fin 5 1/2" from the ta…" | 2.38, 168.12, 189.29 × 3.97 | 9 pt, w400, rgb(86, 97, 113) | — |
| "Bottom Contours · Layout Marks" | 1.85, 255.47, 75.63 × 4.76 | 9 pt, w800, track 0.15 em, uppercase, rgb(86, 97, 113) | — |
| "Page 5 of 5" | 132.17, 255.47, 60.03 × 4.76 | 9 pt, w400, rgb(86, 97, 113) | — |
| "·" | 132.17, 255.73, 42.9 × 3.97 | 9 pt, w400, rgb(86, 97, 113) | .order-form-mark-site |
| "www.ShaperAssistant.com" | 132.17, 255.73, 40.19 × 3.97 | 9 pt, w400, rgb(86, 97, 113) | — |

### Drawings (each `<svg>`: its view box, its drawn box and scale)

| Drawing | Drawn box x, y, w × h (mm) | View box | Scale (dots per view-box unit) |
|---|---|---|---|
| svg | 1.85, 1.31, 47.27 × 4.29 | 0 0 1629.9300537109375 147.9499969482422 | 0.1096 |

### What differs between boards and systems

- **bottom-split-12ft (metric)** against bottom-split-12ft (imperial): 288 parts differ.
  - "12'0" · 31" · 3" · 130.0 L": 152.47, 1.89, 39.74 × 5.24 → 143.26, 1.89, 48.94 × 5.24
  - "off the stringer": 167.19, 10.57, 23.16 × 3.97 → 158.19, 10.57, 32.16 × 3.97
  - "From the tail": 3.7, 16.66, 18.67 × 8.73 → 3.7, 16.66, 25.29 × 8.73
  - "Nose edge": 22.38, 16.66, 18.34 × 8.73 → 28.99, 16.66, 16.68 × 8.73
  - "Center flat": 40.72, 16.66, 17.08 × 8.73 → 45.67, 16.66, 17.19 × 8.73
  - "Center trough": 57.8, 16.66, 21.14 × 8.73 → 62.86, 16.66, 21.36 × 8.73
  - "Center edge": 78.94, 16.66, 20.36 × 8.73 → 84.22, 16.66, 19.26 × 8.73
  - "Tail flat": 99.29, 16.66, 12.34 × 8.73 → 103.48, 16.66, 12.07 × 8.73
  - "Tail trough": 111.64, 16.66, 17.09 × 8.73 → 115.55, 16.66, 17.21 × 8.73
  - "Tail edge": 128.73, 16.66, 15.02 × 8.73 → 132.76, 16.66, 14.59 × 8.73
  - "Wall 1": 143.76, 16.66, 11.96 × 8.73 → 147.36, 16.66, 10.74 × 8.73
  - "Wall 2": 155.72, 16.66, 11.96 × 8.73 → 158.1, 16.66, 10.74 × 8.73
  - "Wall 3": 167.68, 16.66, 11.96 × 8.73 → 168.84, 16.66, 10.74 × 8.73
  - "Tail": 3.7, 25.39, 18.67 × 5.05 → 3.7, 25.39, 25.29 × 5.05
  - … and 274 more (see `measurements/bottom-split-12ft-metric.json`).

## The Rail Band Instructions page

Measured on **bottom-one-cut** (imperial); 2 measurements of this page in all (bottom-one-cut imperial, bottom-one-cut metric).

### Boxes and fills

| Part | Box x, y, w × h (mm) | Border (mm) / radius / fill | Set by |
|---|---|---|---|
| div | 1.85, 120.73, 190.35 × 132.82 | border 0.26/0.26/0.26/0.26 rgb(137, 124, 88), radius 2.65, fill rgb(255, 255, 255) | data-rail-figure |
| span | 107.91, 125.5, 2.38 × 2.38 | no border, radius 8877935, fill rgb(237, 125, 49) | — |
| span | 107.91, 129.93, 2.38 × 2.38 | no border, radius 8877935, fill rgb(237, 125, 49) | — |
| span | 107.91, 134.36, 2.38 × 2.38 | no border, radius 8877935, fill rgb(68, 114, 196) | — |
| span | 107.91, 138.79, 2.38 × 2.38 | no border, radius 8877935, fill rgb(68, 114, 196) | — |
| span | 107.91, 143.22, 2.38 × 2.38 | no border, radius 8877935, fill rgb(112, 173, 71) | — |
| span | 107.91, 147.65, 2.38 × 2.38 | no border, radius 8877935, fill rgb(192, 0, 0) | — |
| span | 107.91, 152.09, 2.38 × 2.38 | no border, radius 8877935, fill rgb(192, 0, 0) | — |
| span | 107.91, 156.52, 2.38 × 2.38 | no border, radius 8877935, fill rgb(112, 48, 160) | — |
| span | 107.91, 160.95, 2.38 × 2.38 | no border, radius 8877935, fill rgb(112, 48, 160) | — |

### Text

| Part | Box x, y, w × h (mm) | Type | Set by |
|---|---|---|---|
| "Rail Band Instructions" | 1.85, 1.85, 190.35 × 7.41 | 13.5 pt, w800, track 0.15 em, uppercase, rgb(31, 42, 59) | — |
| "Example rail with mark definitions" | 1.85, 10.32, 58.73 × 5.29 | 10.5 pt, w400, rgb(86, 97, 113) | — |
| "3 1/2"" | 182.05, 10.32, 10.16 × 5.29 | 10.5 pt, w400, rgb(86, 97, 113) | — |
| "0" | 163.58, 90.21, 1.84 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "1" | 149.04, 90.21, 1.19 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "2" | 133.88, 90.21, 1.77 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "3" | 119.01, 90.21, 1.8 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "4" | 104.1, 90.21, 1.88 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "5" | 89.32, 90.21, 1.73 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "6" | 74.41, 90.21, 1.81 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "7" | 59.63, 90.21, 1.65 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "8" | 44.69, 90.21, 1.8 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "9" | 29.83, 90.21, 1.81 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "10" | 14.36, 90.21, 3.02 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "0" | 3.73, 86.76, 1.84 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "1" | 4.38, 71.9, 1.19 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "2" | 3.79, 57.03, 1.77 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "3" | 3.77, 42.17, 1.8 × 3.7 | 8.25 pt, w400, rgb(86, 97, 113) | — |
| "Apex" | 165.56, 65.95, 7.6 × 3.7 | 8.25 pt, w700, track 0.02 em, rgb(168, 66, 95) | — |
| "Domed Taper" | 165.56, 34.74, 19.6 × 3.7 | 8.25 pt, w700, track 0.02 em, rgb(107, 142, 78) | — |
| "Rail Mark 1" | 165.56, 56.85, 15.75 × 3.7 | 8.25 pt, w700, track 0.02 em, rgb(72, 96, 92) | — |
| "Deck 3" | 59.65, 32.61, 10.15 × 3.7 | 8.25 pt, w700, track 0.02 em, rgb(72, 96, 92) | — |
| "Deck 2" | 127.32, 45.79, 10.1 × 3.7 | 8.25 pt, w700, track 0.02 em, rgb(72, 96, 92) | — |
| "Deck 1" | 101.89, 32.61, 9.52 × 3.7 | 8.25 pt, w700, track 0.02 em, rgb(72, 96, 92) | — |
| "Tuck 1" | 165.56, 75.05, 9.23 × 3.7 | 8.25 pt, w700, track 0.02 em, rgb(125, 91, 166) | — |
| "Bottom Tuck 1" | 147.47, 94.19, 20.54 × 3.7 | 8.25 pt, w700, track 0.02 em, rgb(31, 42, 59) | — |
| "Bottom Tuck 2" | 138.94, 79.31, 21.12 × 3.7 | 8.25 pt, w700, track 0.02 em, rgb(58, 110, 165) | — |
| "Bottom Tuck 3" | 142.21, 98.7, 21.16 × 3.7 | 8.25 pt, w700, track 0.02 em, rgb(58, 110, 165) | — |
| "12"" | 52.8, 146.06, 3.77 × 4.75 | 8.97 pt, w400, rgb(31, 42, 59) | — |
| "@Center" | 52.8, 184.77, 3.77 × 4.75 | 8.97 pt, w400, rgb(31, 42, 59) | — |
| "12"" | 52.8, 223.77, 3.77 × 4.75 | 8.97 pt, w400, rgb(31, 42, 59) | — |
| "Taper Tuck toa Sharp Edge at16-22" off Tail" | 74.99, 202.13, 23.74 × 13.3 | 8.97 pt, w400, rgb(31, 42, 59) | — |
| "Deck Mark 1" | 111.88, 124.7, 18.36 × 4.43 | 8.97 pt, w400, rgb(31, 42, 59) | — |
| "Deck Band 1" | 111.88, 129.13, 18.4 × 4.43 | 8.97 pt, w400, rgb(31, 42, 59) | — |
| "Deck Mark 3" | 111.88, 133.56, 19.02 × 4.43 | 8.97 pt, w400, rgb(31, 42, 59) | — |
| "Deck Band 2" | 111.88, 138, 19.04 × 4.43 | 8.97 pt, w400, rgb(31, 42, 59) | — |
| "Deck Mark 3 Center (full board)" | 111.88, 142.43, 47.36 × 4.43 | 8.97 pt, w400, rgb(31, 42, 59) | — |
| "Rail Mark 1" | 111.88, 146.86, 16.01 × 4.43 | 8.97 pt, w400, rgb(31, 42, 59) | — |
| "Rail Band 1" | 111.88, 151.29, 16.05 × 4.43 | 8.97 pt, w400, rgb(31, 42, 59) | — |
| "Rail Tuck 1" | 111.88, 155.72, 15.62 × 4.43 | 8.97 pt, w400, rgb(31, 42, 59) | — |
| "Tuck blend to hard tail" | 111.88, 160.16, 33.13 × 4.43 | 8.97 pt, w400, rgb(31, 42, 59) | — |
| "Rail Band Reference" | 1.85, 255.14, 48.72 × 5.09 | 9.63 pt, w800, track 0.15 em, uppercase, rgb(86, 97, 113) | — |
| "Page 4 of 4" | 127.67, 255.14, 64.54 × 5.09 | 9.63 pt, w400, rgb(86, 97, 113) | — |
| "·" | 127.67, 255.67, 45.86 × 3.97 | 9.63 pt, w400, rgb(86, 97, 113) | .order-form-mark-site |
| "www.ShaperAssistant.com" | 127.67, 255.67, 42.97 × 3.97 | 9.63 pt, w400, rgb(86, 97, 113) | — |

### Drawings (each `<svg>`: its view box, its drawn box and scale)

| Drawing | Drawn box x, y, w × h (mm) | View box | Scale (dots per view-box unit) |
|---|---|---|---|
| svg data-rail-section-plot | 1.85, 18.79, 190.35 × 98.77 | 0 0 717.2000122070312 280.79998779296875 | 1.0031 |
| svg | 5.82, 124.7, 44.2 × 124.88 | 0 0 3.7135000228881836 10.499600410461426 | 44.9879 |
| svg | 59.34, 124.7, 12.88 × 124.88 | 3.9800000190734863 0.320000022649765 1.090000033378601 9.869999885559082 | 44.6674 |

### What differs between boards and systems

- **bottom-one-cut (metric)** against bottom-one-cut (imperial): its layout has 85 measured parts for bottom-one-cut (imperial) and 89 for bottom-one-cut (metric): the content differs, not just the figures.

