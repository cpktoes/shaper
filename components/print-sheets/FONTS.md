# The printed sheets' font — Inter

The order form's pages print in Inter, the same face the whole site is set in (`app/fonts.ts`). The PDF carries its own
copy of the letters, so a page looks the same on every computer, phone and printer.

## Where the files came from

The official Inter 4.1 release, from <https://github.com/rsms/inter/releases/download/v4.1/Inter-4.1.zip>. It was
downloaded once, its SHA-256 checked, unpacked into an empty folder outside the repository, each file's SHA-256 checked
again, and only the nine files below were copied into `public/fonts/sheet/` (quick 261202-v6c, 2026-12-02).

| | |
|---|---|
| The zip | `9883fdd4a49d4fb66bd8177ba6625ef9a64aa45899767dde3d36aa425756b11e` |

| File here (`public/fonts/sheet/`) | In the zip | Weight | SHA-256 |
|---|---|---|---|
| `Inter-Regular.ttf` | `extras/ttf/Inter-Regular.ttf` | 400 | `40d692fce188e4471e2b3cba937be967878f631ad3ebbbdcd587687c7ebe0c82` |
| `Inter-Medium.ttf` | `extras/ttf/Inter-Medium.ttf` | 500 | `97ad806f526e41546d46365bb3a393145f75b7b1568913db74549ad8b8dba872` |
| `Inter-Bold.ttf` | `extras/ttf/Inter-Bold.ttf` | 700 | `288316099b1e0a47a4716d159098005eef7c0066921f34e3200393dbdb01947f` |
| `Inter-ExtraBold.ttf` | `extras/ttf/Inter-ExtraBold.ttf` | 800 | `e6756ad5690b77606aa62249a7b420d9902d45cae4b0048a24911fd4324b0a22` |
| `Inter-Regular.woff2` | `web/Inter-Regular.woff2` | 400 | `e06f6b1bc553aaea4e4668023ed0ab0a147129c3107f511bc7d03d361b0ae085` |
| `Inter-Medium.woff2` | `web/Inter-Medium.woff2` | 500 | `0ff3e94614e1493eb556314fd247ae6c4a85a7783b4cc86be539940cf83f2a48` |
| `Inter-Bold.woff2` | `web/Inter-Bold.woff2` | 700 | `fa888127b6da015b65569f0351f3b5c391ad928904951f1c20e9f8462a8d95ea` |
| `Inter-ExtraBold.woff2` | `web/Inter-ExtraBold.woff2` | 800 | `6f75025856f8db1b2186e9cb89be9de9894932c8b7b20f4df5e65916ff714e34` |
| `LICENSE.txt` | `LICENSE.txt` | — | `262481e844521b326f5ecd053e59b98c8b2da78c8ee1bdbb6e8174305e54935a` |

Check them any time with `shasum -a 256 public/fonts/sheet/*`.

## What each file is for

- The four **TTF** files go inside the PDF (jsPDF embeds them). They are fetched only when a PDF is built
  (`sheet-fonts.ts`), never on page load.
- The four **WOFF2** files draw the same pages on screen (`sheet-fonts.css`).
- Four weights, because those are the four the sheets use: Regular 400, Medium 500, Bold 700 and ExtraBold 800.
- These files carry every character the sheets print, including `⅛` (U+215B), `≈` (U+2248) and `→` (U+2192) — the
  fin notes and rail labels use them, and the smaller `@fontsource/inter` files do not have them.

## Licence

SIL Open Font License 1.1. The licence text is served beside the fonts (`/fonts/sheet/LICENSE.txt`).

## The table of letter widths

`sheet-font-metrics.json` holds the width of every character the sheets can print, for each of the four weights. The
description of a page is measured from it (how wide is this word, where does this line wrap, does this name need an
ellipsis), so the unit tests, the screen and the PDF all agree. It is generated from the TTF files, and regenerating it
with unchanged fonts gives the same bytes:

```
node scripts/build-sheet-font-metrics.mjs
```
