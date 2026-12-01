# Shaper Assistant — 4" x 6" counter card

Print files for the double-sided card handed out at blank shops, and for a larger counter display
of the same two sides for the acrylic holder. Nothing in this folder is part of the app, and the app
never reads it. Every word on the card is written out in `COPY.md` for editing.

## The files to send to a printer — `print/`

| File | Size | Use it for |
|---|---|---|
| `print/shaper-card-front.pdf`, `print/shaper-card-back.pdf` | 4.25" x 6.25" | Any printer that takes the usual 1/8" bleed |
| `print/vistaprint/…-vistaprint.pdf` | 4.12" x 6.12" | Vistaprint's 4x6 postcard |
| `print/gotprint/…-gotprint-cmyk.pdf` | 4.10" x 6.10" | **GotPrint** — in print colours (CMYK, Coated GRACoL 2006), as GotPrint asks |
| `print/gotprint/…-gotprint.pdf` | 4.10" x 6.10" | GotPrint's size in screen colours (RGB), if they ever ask for RGB |
| `print/display-5x7/shaper-display-5x7-front.pdf`, `…-back.pdf` | 5.25" x 7.25" | The **5" x 7" counter display**, for any printer that takes the usual 1/8" bleed |

The three 4x6 pairs carry exactly the same artwork; the smaller two are the big one with the extra edge
trimmed off. Each file also marks its cut line (its "trim box"), which a print shop's software reads.
Upload the front and back as two separate files. The display has no printer-specific copies or CMYK pair
yet; they are made the same way once its printer is chosen.

### The counter display

The display is the 4x6 design enlarged by 7/6 so it fills the 7" height: every word, picture and QR code
is 17% bigger (the smallest type prints at 10.5 pt, the front QR code at about 1.3"). A 5x7 sheet is a
little wider for its height than a 4x6, so the design sits centred with a touch more white at the sides;
the front's sandy lines and the back's green bar are drawn long enough to run edge to edge on it. The
size is one setting, `DISPLAY` in `card-config.mjs` (or run with `DISPLAY_SIZE="8.5x11"`), and
`build-final.mjs` makes the 4x6 card and the display together, from the same two designs, every time.

`print/preview/` has pictures to look at, drawn from the PDFs above by the Mac's own PDF engine (so
they show what a print shop's software sees), at 400 dots per inch:

- `front.png`, `back.png` — the card as it looks once cut to 4" x 6"
- `front-grayscale.png`, `back-grayscale.png` — the same in black and white
- `front-cut-and-safe-lines.png`, `back-cut-and-safe-lines.png` — the whole sheet with the cut line
  (pink) and the safe line 1/4" inside it (blue) drawn on. These lines are not in the PDFs.
- `front-full-sheet.png`, `back-full-sheet.png` — the whole sheet, bleed included

`print/display-5x7/preview/` has the same pictures for the display.

### What was checked on every build

- No word is smaller than 9 pt, and every word is at least 1/4" inside the cut.
- Every picture is resampled to 700 dots per inch at the size it prints (the printers ask for 300–350).
- Both QR codes are read back out of every PDF (both sizes) and the previews by the Mac's own barcode reader,
  and each must say exactly `https://www.shaperassistant.com`.
- Text is set in Inter, the app's typeface, embedded in the PDF as exact letter shapes.

### Colour

All PDFs except the GotPrint `-cmyk` pair are in screen colours (RGB); Vistaprint converts RGB to print
colours itself. The GotPrint `-cmyk` pair was converted with the Coated GRACoL 2006 profile GotPrint
names (Adobe's copy, already on this Mac). In those two files:

- Both QR codes print on the black plate only — no cyan, magenta or yellow under them — so the squares
  stay sharp even if the press's plates sit a hair apart. The build checks this by splitting each card
  into its four ink plates.
- Every other colour is a four-ink mix, which is normal; the mint and the sandy lines print a shade more
  muted than on screen, as `preview/front-gotprint-cmyk.png` and `back-gotprint-cmyk.png` show. Those two
  previews also tint the paper faintly warm — that is the Mac imitating coated card stock; the white
  areas carry no ink at all (checked plate by plate on 2026-11-27).
- The front is under 3 MB, the back under 1 MB (GotPrint takes up to 75 MB).

## What is where

- `card/front.html`, `card/back.html` — the approved designs, drawn as the 4x6 card.
- `COPY.md` — every word on both sides, ready to edit, with how much room each part has.
- `captures/` — screenshots of the live site taken by `scripts/capture.mjs`: the app's own drawings,
  never redrawn. The card's board (Shortboard, diamond tail, one 3/8" wing, quad, Deep Single Concave
  into a Spiral Vee) is built through the app's own controls.
- `sketches/` — the rounds of layouts that led here (`*-overview.png` show each round side by side),
  the shared stylesheet `sketches/src/card.css`, and the cropped pictures in `sketches/img/`.
- `qr/` — the QR codes, made on this computer with the `qrcode` library: plain static codes, no online
  service, nothing that expires. `qr.svg` is the front's (29 x 29 squares, error correction M, 1.1"
  printed); `qr-small.svg` is the back's (25 x 25, error correction L, 1/2" printed).
- `card-config.mjs` — the one place the QR codes' web address and the display's size are set.
- `fonts/` — Inter, copied from the app's own build.

Three of the pictures are touched up for the card, and only these three:

- The big blank-with-contours drawing is two of the app's drawings stacked: ROCKER's view of the blank
  with the outline in it, and BOTTOM's view of the contours, lined up by the board's nose and tail tips.
  Its darkest ink lines are thickened by 3 pixels so the board reads a little heavier than the bubbles.
  The contour shading BOTTOM brings across is deepened a little for print (`CONTOUR_STRENGTH` 1.4 in
  `scripts/sketches.mjs`, the founder's pick of 2026-11-28 over 1.8): the lightest shading moves least and
  the deepest most, so the concave and vee keep the app's own shapes and depths (still 28.7 L). 1 would be
  the app's shading exactly.
- The FIN PLACEMENT bubble is the app's FINS drawing as it draws on a 390-wide phone (where the numbers
  sit closer to the tail), with its dark lines thickened slightly.

The front's band is white with two thin lines in the app's sand line colour. The big blank drawing and the
rocker drawing are see-through around the board, so the lines pass behind them and the board keeps its own
colours. The CMYK converter (Ghostscript) silently drops see-through pictures, so `build-final.mjs` merges
the three layers marked `data-flatten` in `card/front.html` — the two lines, the blank and the rocker —
into one solid picture, exactly as they stack, before it makes any PDF. The card looks the same; the PDFs
simply hold one plain picture there.

## Rebuilding (needs Node, already on this Mac)

Run these from the project folder (`shaper/`):

```bash
npm --prefix marketing install
node marketing/scripts/capture.mjs
node marketing/scripts/qr.mjs
node marketing/scripts/sketches.mjs
node marketing/scripts/build-final.mjs
node marketing/scripts/build-cmyk.mjs
```

`capture.mjs` re-photographs the live site; run it again after the app changes so the card shows the
current screens. `sketches.mjs` re-crops the pictures and redraws the sketches (`IMAGES_ONLY=1` in front
of it re-crops the pictures and leaves the past sketch rounds as they were drawn). `build-final.mjs` makes
everything in `print/` (the 4x6 card and the display) and stops with an error if any of the checks above
fails. `build-cmyk.mjs` makes
the GotPrint CMYK pair from it; it needs Ghostscript, which is installed for this user at
`~/.local/ghostscript` (version 10.08.0, built 2026-11-27 from Artifex's official source release, its
checksum verified).

## Per-shop QR codes later

Change the address in `card-config.mjs` (or run `QR_URL="…" node marketing/scripts/qr.mjs`) and
rebuild. One catch: the site's visitor counter (Vercel Web Analytics) ignores everything after a `?`
in an address. A tag like `?shop=foam-ez` would still open the site fine, but the counter would not
show visits per shop. Short addresses such as `shaperassistant.com/foam-ez` that forward to the home
page would be counted separately. That would be a small change to the app. A longer address also makes
the codes denser; the back's small code would need re-checking.

## Printer specs (checked 2026-11-27)

| | Trim | File size with bleed | Safe area | Resolution | Colour |
|---|---|---|---|---|---|
| Vistaprint | 4" x 6" | 4.12" x 6.12" | 0.06" inside the trim | 300 dpi or more | RGB is accepted and converted to CMYK |
| GotPrint | 4" x 6" | 4.1" x 6.1" | not given as a number | 350 dpi | asks for CMYK (GRACoL 2006 Coated) |

The card keeps every word 1/4" inside the cut, safer than either printer asks for.
