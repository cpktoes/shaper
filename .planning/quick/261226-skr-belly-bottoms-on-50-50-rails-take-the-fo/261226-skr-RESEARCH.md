# Quick 261226-skr: belly bottoms on Symmetrical (50/50) rails - measurements

**Measured:** 2026-12-26. Nothing in the app was changed.
**Confidence:** HIGH on shape, litres and fit (all run on the app's own code, with the rules switched in a scratch copy). MEDIUM on RAILS and print: that half was reasoned from the code, not prototyped.

Every figure is `[VERIFIED]` by the script named beside it. Scripts, outputs and pictures are in `/private/tmp/claude-501/s/241440192481/scratchpad/skr/` (scripts in `app/`, outputs in `out/`, pictures in `pics/`). With its switch on "today", the scratch copy matched the repo to the last digit on 88 boards (`identity.ts`).

## The answer

**Recommended, Rule 1:** under a Symmetrical rail, foam comes off once: at each spot the belly or the rail's lower roll wins, whichever goes deeper. The faint edge where they meet is sanded round.

**The catch he must see:** a cut that sits wholly inside the rail's roll then does nothing. On the Longboard that silences the Tri-Plane completely and the nose Rail Roll almost completely.

| | Today | **Rule 1: once, edge sanded** | Rule 2: once, edge left | Rule 3: belly takes over from the roll |
|---|---|---|---|---|
| Longboard, 3/8" belly | 71.98 L | **73.28 L** (+1.30) | 73.29 L (+1.31) | 72.87 L (+0.89) |
| Longboard, 1/4" belly | 72.53 L | **73.44 L** (+0.91) | 73.45 L (+0.92) | 73.15 L (+0.62) |
| Longboard, 1/8" belly | 73.08 L | **73.56 L** (+0.48) | 73.56 L (+0.48) | 73.40 L (+0.32) |
| The log (S4), centre section's best miss | 3.98 mm | **1.48 mm** | 1.48 mm | 1.72 mm |
| Saved boards that move (development) | - | **0 of 11** | 0 of 11 | 0 of 11 |
| Lip | none | none | none | none |
| Crease | none | none | 1.8 to 4.0 degrees | none |
| Main problem | takes foam twice | some cuts go quiet | the crease, and the same quiet cuts | still takes some twice; a cut can ADD foam |

## 1. The double count, confirmed

App's own Longboard (9'0" x 22 1/2" x 3"), centre section, 3/8" Continuous Belly. Height of the underside above the flat bottom (`centre.ts`):

| In from the rail | Belly alone | Symmetrical alone | Both, today |
|---|---|---|---|
| 1" | 9.30 mm (3/8") | 16.77 mm (11/16") | 21.30 mm (13/16") |
| 2 1/8" (54 mm) | 6.66 mm (1/4") | 10.97 mm (7/16") | **15.71 mm (5/8")** |
| 4" | 4.42 mm (3/16") | 4.58 mm (3/16") | 8.47 mm (5/16") |
| 5 1/2" | 2.87 mm (1/8") | 1.41 mm (1/16") | 4.17 mm (3/16") |
| Board litres | 75.95 | 73.63 | 71.98 |

A flat bottom with ordinary rails is 78.10 L.

- **Litres and 3D agree exactly:** the 3D board's ring at the centre is the litres' section, 0.000000 mm apart (`checks.ts`, part 4).
- **RAILS counts it twice too,** but not at identical heights: 15.57 mm at 2 1/8", 11.40 against 12.14 mm at 3", 26.71 against 25.12 mm at 1/2". RAILS bands the rail at the thinned 2 5/8"; the litres band it at the planed 3" and then lift it. That difference exists today and is documented in `railsOnTheBottom`.

## 2. The rules, precisely

Frame for all of them: **heights above the planed flat bottom**, the litres' and 3D board's frame. `h` = the finished Symmetrical rail's underside on a flat bottom; `l` = the lifts alone (belly, vee, Spiral Vee's vee, Rail Roll); `c` = held concave foam; `a` = height of the rail's outermost point.

| Rule | Underside |
|---|---|
| Today | `h + (c + l) x (1 - h/a)` |
| Rule 2 | `once = max(h, l)`, then `+ c x (1 - h/a)` |
| **Rule 1** | as Rule 2, with `once = max(h, l) + max(0, k - abs(h - l))^2 / (4k)`, `k = 0.5 x l x (1 - h/a)` |
| Rule 3 | today's sum, but Bottom Tuck 1 and 3 slide from the mirrored marks toward the ordinary ones by `min(1, lift at the rail / Rail Tuck 1)` |

Details to build Rule 1 exactly:
- `l = 0`: return today's formula itself, so nothing can move by even a last digit.
- `l >= a`, `h >= a` or `h <= 0`: plain `max(h, l)`. `h <= 0` also avoids needless work; the rounding is already 0 there.
- Concaves keep today's behaviour; only lifts follow the rule.
- **Blends:** `share` = how Symmetrical the station is (`sharedWeight` on `symmetrical && !hardEdge`). Result = `today + (rule - today) x share`. At 0 return today's value; at 1 the rule's.
- **Channels** stay last and untouched: the higher of the rail and the channel's floor, as now. `wallsUnderTheCurve` must use the same lifted height.
- The 0.5 is a chosen amount of sanding. At 1.0 the log fits worse (1.70 mm); at 0 it is Rule 2.

### What a shaper with a planer does

| Rule | Shaping argument |
|---|---|
| 1 | He planes the belly, then turns the lower rail in bands from the edge until each pass runs out into the belly. A planer cannot remove foam that is already gone. Then he sands the edge between them. |
| 2 | The same, put down before sanding. |
| 3 | He treats the belly as already being the lower half of the rail, and turns only a short tuck. Plausible on a deep belly, but the app then still adds the two. |

### Judged

| Test | Rule 1 | Rule 2 | Rule 3 |
|---|---|---|---|
| Underside only rises toward the rail (6 lift cuts, all stations) | yes, 0.0000 mm fall-back | yes | yes |
| Kink | none by construction | crease 4.10" from the rail at 3/8" belly, 3.5 degrees | none seen |
| Stringer untouched | 0.000000 mm | same | same |
| Nose Symmetrical, centre not (and the reverse): jumps along the board, 1 mm steps | same as today (0.91 mm2) | same | same |
| Deeper belly never adds litres (0 to 1/2" in 1/64" steps) | holds | holds | holds |
| **Any cut never adds litres** | holds | holds | **fails**: Tri-Plane 73.76 L against 73.63 flat; belly with a 6" Off Stringer panel 74.01 |
| No belly, or no Symmetrical rail: identical to today | 60 of 60 boards, to the last digit | 60 of 60 | 60 of 60 |

(`checks.ts`, `litres.ts`, `identity.ts`. Of the 88 boards, 28 carry both a lift and a Symmetrical rail; only those move.)

### Vees and the other cuts

A vee has **the same double count**: it is the same kind of lift, in the same sum. I recommend the same rule for every lift. What that does on the Longboard, all rails Symmetrical (`swallow.ts`), litres as the depth goes 0, 1/8", 1/4", 3/8", 1/2":

| Cut | Today | Rule 1 |
|---|---|---|
| Continuous Belly | 73.63 73.08 72.53 71.98 71.43 | 73.63 73.56 73.44 73.28 73.04 |
| Panel Vee, tail | 73.63 73.39 73.15 72.92 72.68 | 73.63 73.55 73.43 73.27 73.07 |
| **Tri-Plane** | 73.63 73.45 73.27 73.09 72.91 | **73.63 at every depth** |
| **Rail Roll** (1/4" Teardrop) | 73.12 73.06 73.01 72.95 72.89 | 73.12 73.12 73.12 73.11 73.10 |

Why: this rail's roll reaches 5 3/8" in. The Tri-Plane's planes start 4" from the rail and are shallower than the roll everywhere. A belly's Off Stringer panel does the same: at 3/8" deep, a panel of 4" or more leaves 73.63 L, the flat-bottom figure (`litres.ts`).

Other cuts at BOTTOM's starting numbers, Longboard (today, Rule 1): Rolled Belly Entry 72.27, 73.05; Entry + Continuous Belly 70.62, 72.45; Rolled Vee 73.25, 73.50; Spiral Vee 73.36, 73.45; Reverse Vee Nose 72.38, 73.21; belly + 4 channels 71.78, 73.08.

## 3. Litres

### Saved boards (development, `dbcount.ts`, one SELECT)

| Saved | Open | With a belly | With a vee | With a Symmetrical rail | Belly or vee AND Symmetrical | Litres move, any rule |
|---|---|---|---|---|---|---|
| 11 | 11 | 3 | 0 | 1 | **0** | **0** |

So there is no per-board table. **Development says nothing about production,** which may hold boards saved since the copy. He needs the report in section 6 there.

### Longboards, Continuous Belly, Symmetrical rails (`litres.ts`)

| Board | Belly | Flat bottom | Today | Rule 1 | Rule 2 | Rule 3 |
|---|---|---|---|---|---|---|
| Longboard preset, 9'0" | 1/8" | 73.63 | 73.08 | 73.56 | 73.56 | 73.40 |
| | 1/4" | | 72.53 | 73.44 | 73.45 | 73.15 |
| | 3/8" | | 71.98 | 73.28 | 73.29 | 72.87 |
| 8'0" x 22" | 1/8" | 57.59 | 57.11 | 57.52 | 57.52 | 57.39 |
| | 1/4" | | 56.64 | 57.41 | 57.41 | 57.16 |
| | 3/8" | | 56.16 | 57.25 | 57.27 | 56.90 |
| 9'0" x 22 1/2", no blank | 1/8" | 67.66 | 67.10 | 67.57 | 67.58 | 67.42 |
| | 1/4" | | 66.55 | 67.44 | 67.45 | 67.14 |
| | 3/8" | | 65.99 | 67.25 | 67.27 | 66.84 |
| 9'6" x 23" | 1/8" | 73.72 | 73.11 | 73.62 | 73.62 | 73.45 |
| | 1/4" | | 72.50 | 73.47 | 73.47 | 73.14 |
| | 3/8" | | 71.90 | 73.25 | 73.27 | 72.80 |
| 10'0" x 23" | 1/8" | 78.18 | 77.53 | 78.07 | 78.07 | 77.89 |
| | 1/4" | | 76.89 | 77.91 | 77.92 | 77.56 |
| | 3/8" | | 76.24 | 77.68 | 77.70 | 77.21 |

3/8" is the depth Continuous Belly opens at, and the Longboard preset ships with Symmetrical rails. **Picking that belly on the stock Longboard hits the double count immediately.**

## 4. The fit on real files (`fit.ts`, section H's grid, best centre miss in mm)

| File | Cut, ordinary rail | Flat, Symmetrical | Cut + Sym, today | Rule 1 | Rule 2 | Rule 3 |
|---|---|---|---|---|---|---|
| S4, the log | 1.48 | 1.48 | **3.98** | **1.48** | 1.48 | 1.72 |
| S9 | 2.48 | 2.56 | 2.58 | 2.56 | 2.56 | 2.58 |
| S2 (a concave) | 1.68 | 4.39 | 2.15 | not run | 2.15 | 2.15 |
| S10 (flat centre) | 0.72 | 2.72 | 2.72 | not run | 2.72 | 2.72 |
| S13 (flat centre) | 8.51 | 0.83 | 0.83 | not run | 0.83 | 0.83 |

The last three have no lift at the centre, so Rule 1 cannot differ from today there. A new sample has appeared in the folder since section H (14 now), so old S10 and S13 are the scripts' 11 and 14.

**What this does not fix** (`import.ts`): the import still opens S4 and S9 with Symmetrical **off** under every rule, with the same closeness (1.64 and 2.20 mm). The rule removes the penalty, leaving a tie, and the import has no reason to prefer 50/50 on a tie. S13 still opens Symmetrical. Making the log open as 50/50 is separate work on the import.

## 5. Pictures (each one looked at)

In `/private/tmp/claude-501/s/241440192481/scratchpad/skr/pics/`: `comparison-sheet.png` (all four together), `today.png`, `rule-1.png`, `rule-2.png`, `rule-3.png`. Longboard centre, 3/8" belly, true proportion, the outer 6" enlarged.

## 6. For the planner

### What changes

| Where | Change |
|---|---|
| `lib/geometry/bottom.ts` | A lifts-only sampler beside `bottomSectionsSampler`, from the private `foamOffParts` |
| `lib/geometry/design.ts` `designCrossSectionInput` | Hand it in when the bottom cuts anything |
| `lib/geometry/volume.ts` | A new input on `CrossSectionVolumeInput`; the rule beside `liftedBy`; `bottomedHalfSection`, `bottomedHalfWithWalls` and `wallsUnderTheCurve` take it; `boardSectionsWith` works out `share` and passes it at all three `bottomed(...)` calls |
| `lib/geometry/design.ts` `railsOnTheBottom`, `railBandsOnTheBottom` | Symmetrical sections must stop double counting too (below) |
| `lib/geometry/rail-bottom.ts` | `railPointOnBottom` and `finishedRailOnBottom` need the rule for those sections. Curves are moved by their guide points today, which will not follow a max, so cut them into short lines there |
| `lib/export/brd-fit-preview.ts` ~1185 | Calls `railsOnTheBottom` itself; keep in step |

3D, STEP, .dxf, .brd and the import's measuring all read `boardSections`, so they follow with no edit. Keep the old rule by name for the pins and the report.

### RAILS is the hard part

In the litres, Rule 1 keeps the flat board's 50/50 rail and lets the belly show only inboard of it. RAILS thins the rail first, so its marks would disagree with the board. Longboard centre, 3/8" belly (`checks.ts`, part 5):

| Mark | RAILS today | The rail Rule 1 builds |
|---|---|---|
| Board Thickness | 2 5/8" (2.629) | 3" |
| Rail Mark 1 | 1 3/4" (1.775) | 2" (2.025) |
| Rail Tuck 1 | 7/8" (0.854) | 1" (0.975) |
| Deck Mark 1, Bottom Tuck 1 | 2 5/8" (2.629) | 3" |
| Deck Mark 3, Bottom Tuck 3 | 4 3/4" (4.733) | 5 3/8" (5.400) |

I recommend the right-hand column, which means marking the rail off the flat bottom **before** the belly is planed. That is the reverse of "contour before rail shaping", so it is his call. The printed rail instructions follow the same numbers.

### Tests and pins that move under Rule 1

46 geometry, export and print test files were run in the scratch copy. That covers the litres and 3D half only:

| Test | What moves |
|---|---|
| `phase17-channel-litres.test.ts` | 6 Longboard boards with a Rolled Vee and 4, 6 or 8 channels, in both the pin and the "today" record: up to 0.24 L on soft tails, 0.014 L on hard ones. The "49 boards held" count follows |
| `design.test.ts` | "longboard: Tri-Plane Hull Center alone: the litres fall": now 0 |
| `bottom-rail-roll.test.ts` | "the litres fall with a roll, and fall again with a bigger one": no longer on the Longboard |

All three pass under today's rule. No golden fixture from the prototype moved. **Not yet known:** RAILS and print tests (`rail-bottom`, `order-form-rail-instructions`, `drawings/rail-section`), which will move once RAILS does.

Browser: the six desktop baseline pictures are not of bottom cuts, so I expect none to move. Specs to run: `bottom-viewer`, `summary-bottom-page`, `locks-paper` and `pro-file-kinds`, which all put cuts on a Longboard.

### Must be proven byte-identical

- Every board with no lift, and every board with no Symmetrical rail: litres, 3D ring, .brd, STEP, .dxf.
- A Hard Edge tail on its own (Symmetrical does not apply there). Its blend into a Symmetrical centre does move slightly.
- Concaves and channels under Symmetrical rails.

### Import cost

`import.ts`, one run each: S4 5.5 s to 6.7 s, S9 6.8 s to 8.3 s, S13 7.0 s to 8.3 s under Rule 1. Other rules ran 7.1 to 7.5 s on the same files, so part of that is noise. Check the iPhone time limits.

### The before/after report

Yes, a flag on `scripts/check-saved-boards.ts` is the right shape, copied from `--tail-blend-report`: one SELECT, short ids, the cut, which rails are Symmetrical, litres before and after. The script already reads `CHECK_ENV_FILE`:

`CHECK_ENV_FILE=<file> npx --no-install tsx scripts/check-saved-boards.ts --belly-rail-report`

It needs both rules callable by name, so it can only follow the maths. Run it on production **before** the deploy. No migration is involved.

## 7. Not settled

| Open | Why |
|---|---|
| How many production boards move | Never touched; needs his run |
| RAILS and printed marks under the rule | Not prototyped |
| Zebra stripes on the 3D board | Not looked at; the "no kink" claim is from the formula and the section |
| The app's own belly + 50/50 board, exported and re-imported | Not run under the new rule |
| Whether the log should open as 50/50 | Separate import work |

## 8. Questions only the founder can answer

1. **Rule 1, 2 or 3?** Recommended: 1.
2. **Is it right that a belly no longer thins a 50/50 rail near the edge?** He ruled in 2026 that a contour should "extend to the rail and make it effectively thinner". Under Rule 1 the 50/50 roll has already gone deeper there, so the belly shows only from about 4" in.
3. **Do vees, the Tri-Plane and Rail Roll follow the same rule?** Recommended: yes, knowing the Tri-Plane then does nothing on the stock Longboard. The alternative is bellies only.
4. **Should RAILS' marks on a 50/50 rail be measured from the flat bottom, before the belly is cut?** Recommended: yes.
