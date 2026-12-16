# Phase 20: Pro Files — One Long Sheet and 3D CAD Files - Context

**Gathered:** 2026-12-08
**Status:** Ready for planning (the project's habit for a screen phase: `/gsd-ui-phase 20` first, then `/gsd-plan-phase 20`;
no code before the founder approves a plan). The planner runs on Fable (the founder's model policy for a many-ruling phase).
**Branch:** to be decided at planning — `premium-branding` carries Phase 19 and is fully live as main `96b4eb91`, so a new
branch from main is the clean start unless the founder says otherwise.

<domain>
## Phase Boundary

Three premium file outputs beside the ones every shaper has today, all behind the premium mark Phase 19 built:

1. **One long sheet** — the full-size template (the half outline a shaper cuts, stringer to rail, as the tiled Full Sized
   Template and the Paper Saver draw it) on one page the board's own length, made for a 24" roll, downloaded as a PDF to hand
   to a print shop or a roll plotter.
2. **A STEP file** (`.step` / `.stp`) — the board as one smooth closed solid, the bare shaped foam, true to the board down to
   a swallow's notch and the channels, that Fusion 360 opens as a solid body.
3. **A 3D `.dxf`** — one file holding Phase 16's wireframe curves on their layers and the board's surface as 3D faces on a
   mesh layer, true to the board the same way, that Fusion 360's Upload opens in 3D.

A free shaper sees the three controls locked and labelled and nothing else changes for them. Nothing about the `.brd` file,
the order form or the tiled templates changes for anyone.

Not in this phase: billing (M5); any change to the `.brd`; the Paper Saver or the tiled template; previews of the new files;
a chooser of roll widths; fins, fin boxes or a stringer plane in the CAD files.

</domain>

<spec_lock>
## Requirements (locked via SPEC.md)

**4 requirements are locked.** See `20-SPEC.md` for the founder's words (2026-12-07, `.shp` corrected to STEP the same day),
the requirements, what already exists and the ambiguity report — every row of which (A–D) is answered by a decision below.

Downstream agents MUST read `20-SPEC.md` before planning or implementing. Requirements are not duplicated here.

**In scope (from SPEC.md):** the full-size template as one long single sheet for a roll printer or print shop; a 3D `.dxf`;
a STEP file; all three premium only, on the same mark Phase 19 sets.
**Out of scope (from SPEC.md):** anything a free shaper sees changing; billing; Rule 2 is untouched (every number in every file
is the board's own millimetres, and the sheet's labels follow the chosen system like every printout).

</spec_lock>

<decisions>
## Implementation Decisions

### The STEP file (ambiguity row A)
- **D-01:** The STEP file is **one smooth closed solid**: surfaces fitted through the board's cross-sections (the same rings
  `board-surface.ts` builds for the 3D page and the litres), closed into a single solid body a CAD program can measure,
  section, shell and machine. Not the screen's triangles written as faces (a faceted STEP is no better than an STL to a CAD
  user — the SPEC's own warning), and not an open surface body. The surface maths is new, lives in `lib/geometry/` or
  `lib/export/` pure and tested like everything else, and reads the board back from the file in its tests the way `readDxf`
  and `readStl` do. — **Reversibility:** costly — the lofting maths and the STEP writer are the phase's largest new code;
  swapping to a faceted file later is cheap, but the solid is what was promised.
- **D-02:** **Fusion 360 is the acceptance test** for the STEP file, the way AkuShaper was for the `.brd`: the file opens in
  Fusion 360 on the founder's Mac as one solid body with no repair, its length, width and thickness read as the board's, and
  its volume agrees with VOLUME's litres to the tolerance the planner names. The plan's verification names this check and the
  founder does it before go-live.
  *(Planning note, 2026-12-09: the tolerance is 0.5%, D-21; the research's sample files let him do a first check before the code exists, D-22.)*
- **D-03:** The STEP carries **the bare shaped foam only**: no fins, no fin boxes, no stringer plane (Phase 16's D-16 carried
  to every CAD file). A CAD user adds their own boxes.
- **D-04:** The STEP is **true to the board in every detail**: a swallow's notch, the wings, and every BOTTOM cut — concaves,
  vees, bellies and channels with their straight walls — as the 3D page draws them. The `.brd`'s square-tail and no-channels
  rule does not apply; nothing is said under this button about leaving anything out.

### The 3D .dxf (ambiguity row B)
- **D-05:** The `.dxf` is **one file holding both the wireframe and a mesh**: Phase 16's curves on their layers (`OUTLINE`,
  `PROFILE-DECK`, `PROFILE-BOTTOM`, `SLICES` — `writeDxf` and `cncFiles`' layer names as they stand) plus the board's surface
  as 3D faces on one more layer (a `MESH` layer; the planner names it beside the others in `CNC_LAYERS`). A CAD user lofts
  from the curves or uses the surface as it is, and switches either layer off. The R12 writer gains a face entity; the
  wireframe entries are unchanged so Phase 16's tests still pass byte for byte on their part.
- **D-06:** The `.dxf` follows **D-04's rule, everything true**: the slices and the mesh carry the notch, the wings and every
  cut including channels, so the two CAD files always describe the same board.
- **D-07:** **Fusion 360's Upload is the acceptance test** for the `.dxf` (Fusion opens a DXF from its sketch menu as flat
  sketches only; through Upload it keeps 3D curves and faces). The file opens with its layers, the curves lie on the mesh, and
  the mesh's extent reads as the board's. The founder does this check before go-live, in the same program as the STEP.

### The long sheet (ambiguity row C)
- **D-08:** The long sheet draws **the half outline exactly as today's templates do**: stringer to rail, the station marks and
  their labels, the wing marks, the tail closure, the name and dims block and the two-inch scale square, all from
  `lib/geometry/template.ts`'s existing placements — on one page, not tiled. No rocker, no rail sections, no second half.
- **D-09:** The page is made for **a 24" roll and is 23" wide** (`inchesToMm(23)` — the one inch of margin keeps a plotter off
  the roll's edge, where it misprints), and **as long as the board plus its margins**, nose to tail along the roll. One layout;
  no chooser of roll widths. Every half outline this app draws fits (a 25"-wide board's 12.5" half plus the block and margins). —
  **Reversibility:** reversible — two constants in `order-form-layout.ts`'s manner, but the shop line (D-11) quotes the roll, so
  both change together.
- **D-10:** The long sheet **downloads as a PDF named for the board** (through `boardFileStem`, as every file does), the one
  printout that downloads rather than printing: no home printer takes the page, and the file exists to be handed to a shop or
  a plotter. A line under its card says so. The download starts inside the tap, Safari's rule, with the fonts and the drawing
  prepared the way the order form's Print Order Form prepares its PDF (`print-order-form.ts`), and on iPhone, iPad and Android
  it saves the file the same way `saveBrdExport` does.
- **D-11:** The sheet carries **the scale square and one print line for the shop**: print at 100% on a 24" roll, no fit-to-page,
  check the two-inch square with a ruler. The tape-together how-to box of the tiled template does not apply and is not drawn.
  The square's caption follows the chosen system as it does today (`2"`, `50.8 mm` in Metric — CLAUDE.md Rule 2's calibration
  exception); the planner writes the line's words and shows them in the picture.

### Buttons and the free view (ambiguity row D)
- **D-12:** The long sheet is **a fourth card in TEMPLATE's Print Template picker** (`export-preview-dialog.tsx`), beside
  Overview Sheet, Full Sized Template and Paper Saver — the one place a shaper already chooses which template to print. The
  picker is a stacked column and scrolls, so a fourth card fits on a phone. Full Sized Template stays the default selection.
  With this card picked the dialog's one accent button downloads instead of printing, and its label says so (the planner
  words it; "one capability, one name" still holds for the button).
- **D-13:** **Export STEP File and Export 3D .dxf File sit under Export .brd File on the 3D page**, each its own button, each a
  download named for the board. The 3D page is where the board is a solid and where the surface they are built from is drawn.
  Export .brd File and its preview are untouched.
- **D-14:** The CAD files **download at once inside the tap**, with no preview: the 3D page itself is the picture of what the
  file holds, and the done line under each button names the file saved (as the `.brd`'s done line does), quoting nothing it
  did not count. The STEP and mesh-DXF readers exist for the tests, not for a screen.
  *(Planning note, 2026-12-09: amended by D-19 — the bytes are built ahead in a Worker and the tap saves them; "at once inside the tap" is still true of the download.)*
- **D-15:** A free shaper sees **the fourth card and the two CAD buttons locked and labelled**: greyed, nothing pressable, with
  one short line saying each is a premium feature — Phase 19's D-04 treatment of Your Brand carried to the files. Premium is
  decided on the server by the one reader `isPremiumClaims` (`lib/premium.ts`, Phase 19 D-01/D-20) where the TEMPLATE and 3D
  pages are rendered, and the browser is only told the answer (D-05 there): a free account's page never receives a way to make
  the file, not just a disabled button.

### Project habits carried into this phase (not asked; standing rules)
- **D-16:** No code before the founder approves the plan; pictures of every screen and sheet before each merge; his go before
  any push; one go-live unless the planner proposes two at approval (the sheet is small and the CAD files are large — a
  planner may propose the sheet first). The full browser suite once before the push; scoped gates per wave.
- **D-17:** Every number in every file is the board's own millimetres from the surface — no conversion in `lib/export/`
  (Rule 2); `lib/units-isolation.test.ts` walks the print surfaces and must stay green with the new sheet added to its walk.
- **D-18:** `/privacy` needs no new sentence: the files are made in the browser from the board on screen and nothing new is
  stored. The planner confirms this and says so.

### Rulings from planning research (2026-12-09)
The research (`20-RESEARCH.md`) proved a hand-written STEP AP214 solid in OpenCascade on eleven sample boards and brought four questions; the founder took every recommendation.
- **D-19:** **The CAD files are built ahead, in a module Worker, and the tap saves cached bytes.** As soon as a premium shaper's 3D page has its surface, the STEP and the 3D .dxf are built in a Worker (the .brd import's own idiom, `components/setup/brd-look.worker.ts`), keyed on the surface; the two buttons read `Preparing…` and are disabled until the bytes are in hand, then a tap calls `download` on them synchronously inside the gesture — Safari's rule kept, with no build in the tap (a 12'0" board's STEP takes about 0.5 s and its .dxf about 0.9 s in Node, an estimated 1.5–3 s on an iPhone). The long sheet stays synchronous inside its tap (under 6 ms). This amends D-14's "download at once inside the tap" — the download is, the build is not — and settles UI-SPEC § 12's reserved working state. — **Reversibility:** reversible — the writers are pure either way; only where they are called moves.
- **D-20:** **The files' sizes are accepted as measured — a STEP of 9–21 MB and a 3D .dxf of 11–24 MB** — because they pass through every ring and every screen triangle, so every wing step and channel end stays true (D-04, D-06); no coarser fit, no option. — **Reversibility:** reversible.
- **D-21:** **The Fusion 360 volume check allows 0.5% of VOLUME's litres** (D-02's "tolerance the planner names"; the research measured −0.28% to +0.31% across the samples, the worst at 12'0"). — **Reversibility:** reversible.
- **D-22:** **The founder tries the research's sample files in Fusion 360 at his convenience, before go-live; planning does not wait.** If Fusion refuses a STEP that OpenCascade accepted while the OpenCascade-rewritten control opens, the writer gains parameter-space curves (the research's bounded fix) as a gap plan before the STEP plan executes; the plan's go-live checkpoint repeats the Fusion checks on the built files (D-02, D-07). — **Reversibility:** reversible.
- **D-23:** **The premium flag the TEMPLATE picker and the 3D controls read is `proFiles` on `useBrand()`**, true for the `premium` and `unreadable` hand-offs (UI-SPEC § 6's flag under a name of its own — `premium` already exists in `components/brand-provider.tsx` meaning the premium hand-off alone, a research correction). — **Reversibility:** reversible.
- **D-24:** **Phase 20 is built on `premium-branding`**, the milestone's branch, kept equal to main after each push (the founder, 2026-12-09). [informational]

### Rulings at the founder's looks (execution, 2026-12-09)
- **D-25:** **The long sheet's measurement square sits INSIDE the board's outline**, not in the page's top-right corner outside the curve (the founder at the 20-03 look: "Let's move the measurement square to inside the template"). The square keeps its caption (D-11) and the two shop lines stay with it; it is placed off the curve by the same placement helpers that keep the name block off it, under the name block on the stringer side, on every board from 4'0" to 12'0". Amends D-08/D-11's "nose-end corner" placement; the two-inch size and the Metric `50.8 mm` caption are unchanged. — **Reversibility:** reversible — one placement call in the builder.
- **D-22 answered (2026-12-09):** the founder opened four STEP files from 20-01's writer (Shortboard, Fish, Shortboard with four channels, 12'0" Longboard) in Fusion 360: "All 4 open and look great in Fusion 360." No gap plan; 20-05 repeats the check on the live files.
- **D-07 answered (2026-12-09):** Fusion 360's Upload of the 3D .dxf brings in the four curve layers (OUTLINE, PROFILE-DECK,
  PROFILE-BOTTOM, SLICES) as sketches and no mesh. The founder: "The outline line, along the string (rocker curve), and the
  slices came through. I did not see a surface mesh layer." A free web DXF viewer draws the whole surface ("Another free
  viewer shows the mesh."). A test copy with the same faces written as R12 polyface meshes did no better: "polyface worked
  in my other viewer too, but not Fusion." So the writer keeps `3DFACE` records, and the 3D .dxf's surface is for the other
  CAD and CAM programs that read it. The STEP file is the 3D file for Fusion. Nothing on the 3D page names Fusion for the .dxf.
- **D-26 (2026-12-10, at the go-live code review's WR-01):** D-15's "a free account's page never receives a way to make the
  file" is reworded for this release as **"a free page never shows, loads or runs the builders"**. The lock is on the
  buttons; billing is not live, so nothing paid can be taken. The founder: "Ship as is, fix before M5". Before paid
  tiers, the files are made on the server (to-do 2026-12-10-build-pro-files-on-the-server-before-paid-tiers).
- **D-27 (2026-12-10, at WR-02):** square wings give the STEP two knots 0.000025 mm apart, under its declared 0.001 mm
  tolerance. The founder adds **a Fish with square wings** to his Fusion 360 check before "go": "Add it to my check".
  If Fusion opens it as one body, nothing changes. If it complains, the knot fix goes in before the push.
- **D-28 (2026-12-10, at the founder's Fusion check):** Fusion 360 misreads the volume of channelled boards' STEP files
  (4–33%), while OpenCascade and the app agree. Boards without channels read right. The founder: **"Go live now, fix
  after"**. Phase 20 ships as is, and the channel-wall fix follows as its own plan (to-do
  2026-12-10-channelled-step-reads-wrong-volume-in-fusion), checked in his Fusion.

### Claude's Discretion
- The STEP flavour's technicalities: AP214 or AP242, how the surfaces are fitted (B-spline surfaces through the rings, how many
  along the board, how the nose and tail close), how channels' straight walls are carried, and the file's unit and product
  words. Whether the writer emits `.step` or `.stp` (both named in the SPEC; one is written, the other is a rename).
- The mesh layer's name and how fine the DXF mesh is; whether it is the screen's triangles or a coarser set.
- The long sheet's margins, which end of the roll the nose is at, where the name block and the shop line sit, and the shop
  line's words.
- The three buttons' labels and done lines; the premium lines' words; the download file names' suffixes.
- Whether the premium answer reaches the TEMPLATE and 3D pages through the brand hand-off already built
  (`lib/brand-server.ts`) or a smaller hand-off of its own.
- The tolerance the Fusion 360 volume check allows against VOLUME's litres.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### The brief and the premium mark
- `.planning/phases/20-pro-files-one-long-sheet-and-3d-cad-files/20-SPEC.md` — Locked requirements, the founder's words, what
  already exists, the ambiguity report — MUST read before planning.
- `.planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/19-CONTEXT.md` — D-01, D-04, D-05, D-20: the one
  premium reader, the locked-section treatment, the server-decides rule this phase inherits.
- `lib/premium.ts` — `isPremiumClaims`, the one reader; `lib/brand-server.ts` — how Phase 19 hands the server's answer to a
  page; `lib/brand/brand-write.ts` — the server-side premium check on a write.
- `.planning/ROADMAP.md` §Milestone v1.6 and §Phase 20 — the milestone's purpose (paid features before billing).

### The board's surface and the existing writers
- `lib/geometry/board-surface.ts` — `buildBoardSurface`, `SurfaceRing`, `boardSlices`, `boardFileOutlineLoop`,
  `boardProfileLines`, `enclosedVolumeMm3`, `meshCheck`: the rings every 3D file is fitted through and the mesh the DXF faces
  come from; its axes (x along the board, tail at 0; y across; z up) are the files' axes.
- `lib/export/dxf.ts` — the R12 wireframe writer and `readDxf`; `lib/export/cnc-files.ts` — `CNC_LAYERS`, the curves per layer,
  `boardFileStem` naming; `lib/export/stl.ts`, `xyz.ts`, `zip.ts` — the siblings, tested, no longer offered.
- `lib/export/brd.ts` and `lib/export/brd-preview.ts` — the one export offered today and its square-tail / no-channels rule
  that this phase's files do NOT follow (D-04, D-06).
- `components/3d/export-cnc.ts` — `download` (the Safari inside-the-tap idiom), `makeBrdExport`, `saveBrdExport`;
  `components/3d/three-d-controls.tsx` — where Export .brd File is drawn and the done line under it;
  `components/3d/three-d-screen.tsx` — how the surface reaches the export.
- `.planning/milestones/v1.5-phases/16-3d-board-and-cnc-export/16-CONTEXT.md` and `16-RESEARCH.md` beside it — D-14, D-16,
  D-24, D-26 on the CNC files, Shape3D's import facts, the axes.

### The template and the sheet grammar
- `lib/geometry/template.ts` — `PAPER_MM`, `TEMPLATE_MARGIN_MM`, `computeTemplateLayout`, `computeTemplateMarks`,
  `markPlacements`, `markLineSegments`, `computeTailClosure`, `nameBlockPlacement`, `scaleSquarePlacement`,
  `howToBoxPlacement`: the half-outline template's every placement, which the long sheet reuses on one page.
- `components/template/build-template-pdf.ts` and `build-strip-pdf.ts` — the two tiled jsPDF drawings; the long sheet draws
  the same things once. `components/template/export-preview-dialog.tsx` — the Print Template picker (`artifactCards`, the
  Print button, the Paper Saver's preview) the fourth card joins. `components/template/print-pdf.ts` — the three print paths
  by device, which the long sheet does NOT take (D-10).
- `components/print-sheets/sheet-page.ts`, `sheet-pdf.ts` (`renderSheetDoc` takes any page size), `sheet-page-svg.tsx`,
  `order-form-layout.ts` (every paper measure in one file, `inchesToMm`, no raw factor), `print-order-form.ts` (fonts and
  images prepared before the PDF), `rail-full-size-sheet.ts` (a true-size page with a check bar — the nearest cousin of the
  long sheet). CLAUDE.md §Rule 2's order-form paragraph and §Layout's `components/print-sheets/` entry.
- `lib/units-isolation.test.ts` — walks the print surfaces for a stray 25.4; `components/print-sheets/print-paths.test.ts` —
  one `print()` caller.
- `.planning/quick/261202-v6c-summary-s-order-form-prints-as-a-pdf-and/261202-v6c-CONTEXT.md` — the founder's rulings on
  PDF sheets (one size, white paper, the site's font) and his reformat-later list, not to be pre-empted.

### Screens and habits
- CLAUDE.md §Layout — the three screen switches (width → layout, pointer → size, height → short screen), never a fourth; the
  3D page's place after SUMMARY; `NAV_LINKS`.
- `.planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/19-UI-SPEC.md` — the locked Your Brand section's
  look (D-15 copies its treatment).

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- **The surface rings** (`buildBoardSurface` → `SurfaceRing[]`): every cross-section the 3D page draws, at the litres' own
  stations, with the swallow's two loops and every BOTTOM cut already in them. The STEP's lofted surfaces are fitted through
  these; the DXF mesh is their triangles.
- **`writeDxf`** already writes R12 3D polylines on layers; adding a `3DFACE` entity (group codes 10–13, 20–23, 30–33) is one
  more entity kind in the same writer, and `readDxf` can grow to read it for the tests.
- **`cncFiles`** already assembles the wireframe's polylines per layer from the surface; the mesh layer joins that list.
- **`download` in `components/3d/export-cnc.ts`** and `saveBrdExport`: the inside-the-tap download that works on iPhone,
  iPad and Android. Both new CAD buttons and the long sheet's card use it.
- **`lib/geometry/template.ts`'s placements** (marks, labels, tail closure, name block, scale square) are pure functions of
  the outline and a page; given one page as big as the board they place everything for the long sheet with no new maths.
- **The sheet grammar** (`SheetDoc` → `renderSheetDoc`): any page size, the site's fonts, text measured in millimetres; the
  long sheet can be one `SheetPage` drawn by the grammar, or a third jsPDF module beside `build-template-pdf.ts` reusing its
  drawing helpers — the planner chooses; the grammar also gives an SVG for a picture in the dialog.
- **`isPremiumClaims` + `lib/brand-server.ts`**: the server-side premium answer and a hand-off shape already carried to the
  SUMMARY and 3D pages.

### Established Patterns
- **Every export is pure and read back in its tests** (`readDxf`, `readStl`, `readBrd`): the STEP writer gets a reader in
  the test file and a round trip on the fixture boards; the mesh DXF likewise.
- **Files never describe a different board from the screen**: built from the very surface drawn, never recomputed.
- **Files are named through `boardFileStem`** with a fixed suffix, so a board's name can never shape a path.
- **Paper measures live in one file with `inchesToMm`**, never a raw 25.4; `lib/units-isolation.test.ts` enforces it.
- **A done line quotes what it counted**, never a typed number.
- **Premium decided on the server, the browser told**; a locked control for a free shaper.
- **Pictures before merges; the founder's go before pushes; the full gate before a push.**

### Integration Points
- `components/template/export-preview-dialog.tsx` — a fourth `artifactCards` entry, a download path for that card alone, the
  locked state for a free shaper; the TEMPLATE page passes the server's premium answer in.
- `components/3d/three-d-controls.tsx` — two buttons and done lines under Export .brd File; `three-d-screen.tsx` builds the
  files from the surface it already holds; the 3D page passes the premium answer in.
- `lib/export/` — `step.ts` (writer + reader), the mesh entity in `dxf.ts`, the mesh layer in `cnc-files.ts` (or a new
  `cad-files.ts` beside it); `lib/geometry/` — the surface-fitting maths the STEP needs, tested against the golden boards.
- `lib/units-isolation.test.ts` — the new sheet added to its walk; `print-paths.test.ts` — unchanged, the long sheet does not
  call `print()`.
- Playwright: a premium account in the suite (the seam Phase 19 built for Your Brand) proves the card and buttons unlock, and
  a free one proves they are locked; the files' bytes are proved by unit tests, and Fusion 360 by the founder's hand
  (D-02, D-07).

</code_context>

<specifics>
## Specific Ideas

- The founder's words: "One needs to be a file that allows printing on a long single sheet of paper. I've also been asked for
  3D files in .dxf and .shp files for CAD programs." Then: "i meant STEP file."
- Every recommended option was taken as offered in this discussion; the one program for both CAD checks is Fusion 360 on the
  founder's Mac, and the roll is the 24" engineering roll any print shop stocks.
- The two CAD files must agree with each other and with the 3D page: everything true, nothing left out and nothing said under
  the buttons about omissions — the opposite of the `.brd`'s compromise for AkuShaper and Shape3D.

</specifics>

<deferred>
## Deferred Ideas

- **Previews of the STEP and `.dxf` drawn from their own bytes**, as the `.brd` has — not now (D-14); the readers written for
  the tests would be the start of one.
- **A 36" roll or a shaper's choice of roll** — one layout now (D-09); revisit if a shop asks.
- **The full outline (both rails) or rocker and rail on the long sheet** — the half outline only (D-08).
- **Fin boxes or a stringer plane in the CAD files** — the bare foam only (D-03).
- **Billing (M5):** the premium lines on the locked card and buttons can then link to the upgrade.

### Reviewed Todos (not folded)
- *Belly bottoms and Symmetrical (50/50) rails in the .brd import* (`.planning/todos/pending/2026-11-16-belly-bottoms-and-symmetrical-rails-in-the-brd-import.md`)
  — import work, unrelated; matched only on a date keyword (score 0.2).

</deferred>

---

*Phase: 20-pro-files-one-long-sheet-and-3d-cad-files*
*Context gathered: 2026-12-08*
