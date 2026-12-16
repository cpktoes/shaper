# Phase 20: Pro Files — One Long Sheet and 3D CAD Files - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-08
**Phase:** 20-pro-files-one-long-sheet-and-3d-cad-files
**Areas discussed:** The STEP file, The 3D .dxf, The long sheet, Buttons and the free view
**How it began:** the founder typed `/gsd-phase 20`, which with no flag would have added a Phase 21 titled "20"; asked what he
meant, he chose "Discuss it", and this discussion ran instead. Nothing was added to the roadmap.

---

## The STEP file

| Option | Description | Selected |
|--------|-------------|----------|
| A smooth solid | One closed solid with smooth surfaces fitted through the cross-sections; new surface maths, tested | ✓ |
| A faceted surface | The screen's triangles as STEP faces; quick, but a mesh-like shell CAD handles badly | |
| Smooth surfaces, not closed | Open deck and bottom surfaces, no solid; the CAD user closes it | |

| Option | Description | Selected |
|--------|-------------|----------|
| Fusion 360 | Free for personal use, what shapers name, opens STEP as an editable solid | ✓ |
| FreeCAD | Free, strict reader; less likely to be what a shaper uses | |
| Both Fusion 360 and FreeCAD | Twice the checking at each look | |
| Whichever you have handy | The founder names the program | |

| Option | Description | Selected |
|--------|-------------|----------|
| Bare board only | The shaped foam as one solid (Phase 16 D-16) | ✓ |
| Board plus fin boxes marked | Fin positions as small bodies or sketches | |
| Board plus the stringer plane | A flat stringer surface down the middle | |

| Option | Description | Selected |
|--------|-------------|----------|
| Everything true | The swallow's notch, wings, every BOTTOM cut including channels | ✓ |
| Swallow yes, channels no | Channels left out and said under the button, as the .brd | |
| Same as the .brd | Square tail, no channels, both said under the button | |

**User's choice:** the recommended option each time. Moved on after four questions.

---

## The 3D .dxf

| Option | Description | Selected |
|--------|-------------|----------|
| Wireframe plus mesh | Phase 16's curves on their layers AND the surface as 3D faces on a MESH layer | ✓ |
| Wireframe only | Phase 16's curves brought back as they are | |
| Mesh only | The surface as 3D faces and no curves | |

| Option | Description | Selected |
|--------|-------------|----------|
| Everything true | Slices and mesh carry the notch, wings and every cut, channels too — the STEP's rule | ✓ |
| Same as the .brd | Square tail and no channels; safer for Shape3D's Scan import | |

| Option | Description | Selected |
|--------|-------------|----------|
| Fusion 360 upload | Opened through Fusion's Upload so 3D curves and faces survive; one program for both files | ✓ |
| FreeCAD | Reads a 3D DXF straight in with its layers; a second program | |
| Shape3D Lite, as Phase 16 | The program the wireframe was built for, not the CAD program asked for | |

**User's choice:** the recommended option each time. Moved on after three questions.

---

## The long sheet

| Option | Description | Selected |
|--------|-------------|----------|
| Half outline, as today | Stringer to rail with marks, tail closure, name block and scale square, one page the board's length; a 24" roll holds every board | ✓ |
| Full outline, both rails | The whole plan on one sheet; needs a 36" roll over about 22" wide | |
| Half outline plus rocker and rail | The side profile and three rail sections at true size beside it | |

| Option | Description | Selected |
|--------|-------------|----------|
| 24" roll, page 23" wide | The common engineering roll, the smallest that holds every half outline, cheapest | ✓ |
| 36" roll, page 35" wide | Room to spare, more paper for nothing a half outline needs | |
| Shaper picks 24" or 36" | A chooser before printing; two layouts to draw and check | |

| Option | Description | Selected |
|--------|-------------|----------|
| Download the PDF | Saved as a file named for the board, as Export .brd saves; the one printout that downloads, said under the button | ✓ |
| Print path, as every printout | The print window or tab; a page no home printer can print | |
| Preview, then download | A dialog showing the long page small with a Save button | |

| Option | Description | Selected |
|--------|-------------|----------|
| Scale square plus a print line | The square and one line for the shop: 100%, 24" roll, no fit-to-page, check the square | ✓ |
| Scale square only | The square and its caption, nothing else | |
| You decide | Claude words and places it in the plan | |

**User's choice:** the recommended option each time. Moved on after four questions.

---

## Buttons and the free view

| Option | Description | Selected |
|--------|-------------|----------|
| A fourth card in Print Template | Beside Overview Sheet, Full Sized Template and Paper Saver on TEMPLATE; downloads instead of printing | ✓ |
| On SUMMARY beside Print Order Form | A second button on SUMMARY | |
| On the 3D page with the files | All three premium outputs under one Pro Files heading | |

| Option | Description | Selected |
|--------|-------------|----------|
| Beside Export .brd File on the 3D page | Two more buttons under the existing one, each a download named for the board | ✓ |
| One Export menu on the 3D page | Export .brd File becomes a menu of three formats | |
| On SUMMARY with the order form | All file outputs on SUMMARY | |

| Option | Description | Selected |
|--------|-------------|----------|
| Download at once | Each button saves inside the tap; the 3D page is the picture; the done line names the file | ✓ |
| Preview from the file's bytes | A STEP and mesh-DXF reader drawing the board back, as the .brd preview does | |
| One shared preview | The .brd preview dialog with a Save per format | |

| Option | Description | Selected |
|--------|-------------|----------|
| Locked and labelled | Greyed with a short premium line, nothing pressable, as Your Brand (D-04); the server decides | ✓ |
| Hidden | A free shaper's picker and 3D page exactly today's | |
| Shown, pressing explains | Live-looking buttons that open a premium line when pressed | |

**User's choice:** the recommended option each time. Four questions, then the Done gate.

---

## Done gate

| Option | Description | Selected |
|--------|-------------|----------|
| I'm ready for context | Write 20-CONTEXT.md; the small open points left to the planner | ✓ |
| Explore more gray areas | The branch, one go-live or two, .step vs .stp, the words under the buttons | |

## Claude's Discretion

The STEP flavour (AP214/AP242), how the surfaces are fitted and closed, how channels' walls are carried, `.step` vs `.stp`;
the mesh layer's name and fineness; the long sheet's margins, orientation, name-block and shop-line placement and words; the
buttons' labels, done lines and premium lines; how the premium answer reaches the TEMPLATE and 3D pages; the Fusion 360
volume tolerance; which branch the phase builds on (a new branch from main unless the founder says otherwise).

## Deferred Ideas

Previews of the STEP and .dxf from their own bytes; a 36" roll or a roll chooser; the full outline or rocker and rail on the
long sheet; fin boxes or a stringer plane in the CAD files; billing links on the locked controls (M5). Reviewed and not folded:
the belly-bottoms / Symmetrical-rails .brd import to-do (unrelated, matched on a date keyword).
