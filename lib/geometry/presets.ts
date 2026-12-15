/**
 * Board-type presets — the roster shown on the setup screen (D-01/D-02).
 *
 * Pure TypeScript, no UI/browser/database imports — same tier as `board.ts`.
 * Each preset is a complete spec — `outline`, `foil`, `rails`, `fins` and (since Phase 11) a foam
 * blank — not a patch, so `applyPreset` (components/design/design-store.tsx) can overwrite the
 * store's board wholesale without merging against whatever was there before. The board a preset
 * opens as is built by ONE pure mapping, `presetDesignFields` in `lib/blanks/preset-blanks.ts`,
 * which both `applyPreset` and the preset card's numbers (`presetSummary`) read.
 *
 * D-03 tuning status (2026-08-21): `midlength` and `longboard` outlines carry
 * the shaper's own values, captured from the live outline editor via the
 * development-only "Copy preset values" affordance
 * (components/outline/outline-editor.tsx) and pasted in wholesale.
 * `shortboard` and `fish` outlines were reviewed in the same live editor and
 * approved as accurate without change, so they keep their original
 * Claude-drafted curve (RESEARCH.md assumption A1) — still bounds-correct
 * against `OutlineControls`' slider ranges, and now shaper-approved rather
 * than merely bounds-correct.
 *
 * D-12 tuning status (2026-08-29): every preset's `rocker` and `foil` are
 * Claude-drafted starting values carrying each board type's recognised
 * side-profile character — the Fish flatter and proportionally thicker, the
 * Longboard with the most nose lift, the Shortboard with the most rocker
 * overall — awaiting the founder's review in the live ROCKER editor, exactly
 * the state the outline presets were in before Phase 1's capture session
 * tuned two of them. Any future change to `rocker`/`foil` should come back
 * through the same capture loop (the development-only "Copy preset values"
 * affordance on components/rocker/rocker-editor.tsx) rather than being
 * hand-edited.
 *
 * Re-expressed on the new curve (quick task 260829-rda, 2026-08-29): `rocker.ts`'s five-station
 * model was replaced with a three-knot, two-Bezier curve, so every preset's `rocker` block below
 * was rebuilt on the new eight-field `RockerSpec`. Each preset's own nose-tip and tail-tip lift
 * are held EXACTLY as they were (the numbers that distinguish the four boards and a shaper reads
 * directly); the six shape controls were solved — not hand-guessed — so each preset's derived 12"
 * figures land within a hundredth of an inch of its old stored 12" numbers (recorded in a comment
 * beside each block). Still awaiting the founder's review in the live ROCKER editor, same as
 * before this task.
 *
 * Shortboard rocker/foil captured (2026-09-14): the `shortboard` block's `rocker` and `foil` now
 * carry the founder's own values, captured in the live ROCKER editor via the development-only
 * "Copy preset values" affordance and pasted in wholesale — the first of the four to come back
 * through the capture loop the two paragraphs above describe. `fish`, `midlength` and
 * `longboard` still carry Claude-drafted rocker/foil awaiting the same review. Two consequences:
 * the Shortboard's nose lift (5.5") now ties the Longboard's drafted 5.5", so the "Longboard with
 * the most nose lift" note above no longer holds (presets.test.ts's test of it was retired for
 * the same reason), and the Shortboard's derived 12" figures were re-recorded beside its block.
 *
 * `rails` and `fins` are seeded-but-untuned for all four presets as of this
 * task: every preset's `rails` is `DEFAULT_RAIL_BAND_SPEC` and every preset's
 * `fins` is `DEFAULT_FIN_PLACEMENT_SPEC`, verbatim and un-differentiated by
 * board type. This keeps every preset structurally complete and working
 * immediately, but the shaper has not yet supplied per-board-type rail or
 * fin numbers — do not hand-guess them. That tuning happens through the same
 * capture loop as the outline, via the development-only capture affordances
 * on the Rails screen (components/rails/rail-band-editor.tsx) and Fins
 * screen (components/fins/fin-placement-editor.tsx), in a follow-up session.
 *
 * Shortboard rails/fins captured (2026-09-14): the `shortboard` block's `rails` and `fins` now
 * carry the founder's own values from exactly those two capture affordances, so the "all four
 * presets" in the paragraph above now means the other three — `fish`, `midlength` and
 * `longboard` still carry the two defaults verbatim.
 *
 * Fish captured (2026-09-14): the `fish` block is now shaper-captured in full — outline, rocker,
 * foil, rails and fins, all five from their screens' capture affordances — so the D-03 note above
 * (fish outline "approved without change") and the two "other three" lists in the paragraphs
 * above now leave only `midlength` and `longboard` on drafted rocker/foil and default rails/fins.
 *
 * Mid-length captured (2026-09-14): the `midlength` block is now shaper-captured in full as well —
 * its D-03 outline re-tuned in the live editor (86" now, was 84") and its rocker, foil, rails and
 * fins from their screens' capture affordances — leaving only `longboard` on drafted rocker/foil
 * and default rails/fins (its D-03 outline stands).
 *
 * Longboard captured (2026-09-14): the `longboard` block is now shaper-captured in full too — its
 * D-03 outline re-tuned in the live editor and its rocker, foil, rails and fins from their screens'
 * capture affordances. With this, every block of every preset is the founder's own: the
 * "Claude-drafted" and "seeded-but-untuned" states the D-12 and rails/fins paragraphs above
 * describe are history, kept for the record, and `DEFAULT_RAIL_BAND_SPEC` /
 * `DEFAULT_FIN_PLACEMENT_SPEC` are no longer imported here — they remain the design store's own
 * starting values for a board that begins without a preset, but no preset carries them.
 *
 * Blank picks (Phase 11, D-03, 2026-09-26): the four `rocker` blocks retired. A preset no longer
 * carries a hand-drawn rocker: it names a real foam blank and where the board sits on it, and its
 * rocker is that blank's own. Its foil keeps only the centre and the two tips (`PresetFoil`) — the
 * typed nose 12" and tail 12" thicknesses went too, because with a blank the foil between centre
 * and tips is the blank's own shape scaled to the centre (D-10), not five typed numbers. Until
 * Phase 13 item 5, every preset's blank was a PROVISIONAL pick: `scripts/generate-preset-blanks.ts`
 * chose it by the app's own rule (the fitting blank whose length is closest to the preset's own
 * length, ties to less spare centre foam, at its fitting placement closest to centre, with the
 * default fit settings and the preset's own centre and tips) and stored that blank's catalogue rows
 * in `lib/blanks/preset-blanks.generated.json`, so the setup screen can open a preset in its blank
 * without the catalogue database.
 *
 * Blank picks captured (Phase 13 item 5, 2026-09-28): the founder chose a US Blanks blank for each
 * preset, all centred (placement 0) — Shortboard `6'3"RP` (changed from `6'3"EA` the same day, at the
 * founder's request), Fish `5'10"RP`, Mid-length `7'4"SP` and
 * Longboard `9'3"Y`, the last the same blank as its provisional pick, now the founder's own. (Since
 * then: the Longboard moved to the `9'4"B` on 2026-10-03; and with Phase 22, when the presets' blanks
 * moved to the makers' Shape3D files, the founder moved the Shortboard to the `6'4"MB` and kept the
 * Longboard 1/4" toward the nose — D-21, D-22, 2026-12-15.) Every
 * preset below carries its captured `blank:` line, the generated module marks none provisional, and
 * the rule above remains only the fallback for a preset with no captured line. The founder replaces
 * a pick the same way outlines and rockers were captured: set the board up on the ROCKER screen in
 * the blank they want, press the development-only "Copy preset values" button, paste its
 * `blank: { … }` line into that preset below (a captured pick always wins over the rule), and
 * re-run the generator:
 *
 *   npx --no-install tsx --tsconfig ./tsconfig.json scripts/generate-preset-blanks.ts
 *
 * This file never imports the generated JSON — the generator imports this file.
 *
 * Any future change to any preset field should go through the matching
 * capture loop rather than being hand-edited. Every length/width/offset is
 * authored via `inchesToMm()` and every angle via `degrees()` — never a bare
 * number, never the raw millimetre brand constructor — because this file is
 * the one place preset data crosses the units boundary
 * (lib/geometry/units.ts).
 */

import type { OutlineSpec } from "./board";
import type { FinPlacementSpec } from "./fins";
import type { FoilSpec } from "./foil";
import type { RailBandSpec } from "./rail-bands";
import { degrees, inchesToMm, type Mm } from "./units";

/**
 * The three foil thicknesses a preset still owns (D-03, D-10): the centre the blank is scaled to
 * and the two tip settings. The 12" thicknesses are derived from the blank.
 */
export type PresetFoil = Pick<FoilSpec, "noseTip" | "center" | "tailTip">;

/**
 * A captured blank pick — exactly the `blank: { … }` line the ROCKER screen's development-only
 * "Copy preset values" button prints (`buildRockerPresetSource`). When present it wins over the
 * provisional pick the generator would otherwise make.
 */
export interface PresetBlankCapture {
  vendor: string;
  name: string;
  /** Board centre relative to the blank centre, positive toward the nose. */
  placement: Mm;
}

export interface BoardPreset {
  id: "shortboard" | "fish" | "midlength" | "longboard";
  name: string;
  descriptor: string;
  outline: OutlineSpec;
  foil: PresetFoil;
  /** A captured blank pick; absent while the preset uses its provisional pick (see the header). */
  blank?: PresetBlankCapture;
  rails: RailBandSpec;
  fins: FinPlacementSpec;
}

export const BOARD_PRESETS: readonly BoardPreset[] = [
  {
    id: "shortboard",
    name: "Shortboard",
    descriptor: "Fast and responsive, for performance surfing",
    outline: {
      length: inchesToMm(74),
      widePointWidth: inchesToMm(18.75),
      widePointOffset: inchesToMm(-1),
      tailRailLength: 50,
      noseRailLength: 50,
      noseAngle: degrees(50),
      noseFullness: 20,
      tailAngle: degrees(55),
      tailFullness: 45,
      tail: { kind: "squash", endWidth: inchesToMm(4) },
    },
    // Shaper-captured 2026-09-14: the founder's own rocker and foil for this board, read back out
    // of the live ROCKER editor by its development-only "Copy preset values" affordance and pasted
    // in wholesale — the same loop that tuned the midlength/longboard outlines. At the time that
    // affordance printed inches rounded to three decimals (2.063, 0.438, 1.563, 0.938), so those
    // four were written here by hand as the exact sixteenths the sliders hold (2.0625, 0.4375,
    // 1.5625, 0.9375); later that day it learned to print the exact sixteenth itself
    // (`lib/geometry/preset-source.ts`), so a recapture pastes in as-is. Since Phase 11 (D-03) the
    // captured rocker block and the nose 12" / tail 12" thicknesses are retired: the rocker and
    // 12" foil come from this preset's blank, the centre and tips below are what it keeps.
    // The founder's own pick (2026-09-28, Phase 13 item 5), captured through buildRockerPresetSource.
    // Changed by the founder at 22-06's look (2026-12-15, D-22: "Move it to the 6'4"MB") from the 6'3"RP,
    // whose maker's file is 75 1/2" long — 1/2" short of the 2" spare length this 6'2" board asks for.
    // The 6'4"MB, from its file, is the app's nearest fitting US Blanks blank, centred.
    blank: { vendor: "US Blanks", name: "6'4\"MB", placement: inchesToMm(0) },
    foil: {
      noseTip: inchesToMm(0.4375),
      center: inchesToMm(2.25),
      tailTip: inchesToMm(0.9375),
    },
    // Shaper-captured 2026-09-14 from the Rails and Fins screens' development-only "Copy preset
    // values" buttons, pasted in wholesale: centre and tail rails on family 4 (nose stays 3), the
    // front fins on the basic model, everything else the prototype's own defaults. Both buttons
    // read back the RAW stored spec, so the rail thicknesses (1.31/2.5/1.56) and the fins' 72"
    // board / 13" tail here are the fallbacks a shaper only sees after switching off the Rails
    // screen's foil-thickness link or the Fins screen's template link (both on by default, and
    // `applyPreset` resets them on) — while linked, thickness comes from this foil and board
    // length / tail width from this outline.
    rails: {
      nose: {
        boardThickness: inchesToMm(1.31),
        deckPercent: 100,
        family: 3,
        ratioTopPercent: 60,
        symmetrical: false,
        cornerCutOffsetOverride: null,
        removeCornerCut: false,
        singleTuck: false,
        sharpBottomTuck: false,
        bottomTuck3Override: null,
        scaleFromCenter: 1,
        nudges: {
          apexThickness: inchesToMm(0),
          deckMark1: inchesToMm(0),
          deckMark3: inchesToMm(0),
          domedDeckBand: inchesToMm(0),
          bottomTuck1: inchesToMm(0),
          bottomTuck3: inchesToMm(0),
        },
      },
      center: {
        boardThickness: inchesToMm(2.5),
        deckPercent: 100,
        family: 4,
        ratioTopPercent: 60,
        symmetrical: false,
        cornerCutOffsetOverride: null,
        removeCornerCut: false,
        singleTuck: false,
        sharpBottomTuck: false,
        bottomTuck3Override: null,
        scaleFromCenter: 1,
        nudges: {
          apexThickness: inchesToMm(0),
          deckMark1: inchesToMm(0),
          deckMark3: inchesToMm(0),
          domedDeckBand: inchesToMm(0),
          bottomTuck1: inchesToMm(0),
          bottomTuck3: inchesToMm(0),
        },
      },
      tail: {
        boardThickness: inchesToMm(1.56),
        deckPercent: 100,
        family: 4,
        ratioTopPercent: 60,
        symmetrical: false,
        cornerCutOffsetOverride: null,
        removeCornerCut: false,
        singleTuck: false,
        sharpBottomTuck: false,
        bottomTuck3Override: null,
        scaleFromCenter: 1,
        nudges: {
          apexThickness: inchesToMm(0),
          deckMark1: inchesToMm(0),
          deckMark3: inchesToMm(0),
          domedDeckBand: inchesToMm(0),
          bottomTuck1: inchesToMm(0),
          bottomTuck3: inchesToMm(0),
        },
      },
      tailHardEdge: true,
    },
    fins: {
      boardLength: inchesToMm(72),
      tailWidth12: inchesToMm(13),
      tailShape: "squash",
      finSetup: "thruster",
      frontModel: "basic",
      quadRearModel: "mckeeSB",
      twinTemplate: "upright",
      quadCenterFinOn: false,
      advanced: {
        baseLenForward: inchesToMm(4.5),
        baseLenForwardOverridden: false,
        baseLenRear: inchesToMm(4.5),
        baseLenRearOverridden: false,
        baseLenCenter: inchesToMm(4.5),
        baseLenCenterOverridden: false,
        centerPositionOffset: inchesToMm(0),
        forwardPositionOffset: inchesToMm(0),
        forwardToeOverride: null,
        rearPositionOffset: inchesToMm(0),
        rearToeOverride: null,
        quadRearOffRailOverride: null,
        quadRearOffTailOverride: null,
        quadRearOffTailOverridden: false,
        forwardOffRailNudge: inchesToMm(0),
        rearOffRailNudge: inchesToMm(0),
      },
    },
  },
  {
    id: "fish",
    name: "Fish",
    descriptor: "Wide and flat, for small-to-mid days",
    // Shaper-captured 2026-09-14: every block below — outline, rocker, foil, rails and fins — is
    // the founder's own, read back out of the five design screens' development-only "Copy preset
    // values" buttons and pasted in wholesale (the outline replaces the Claude-drafted curve D-03
    // had approved unchanged). Copy-button roundings written back as the exact sixteenths the
    // sliders hold: tail lift 1.938 → 1.9375, nose tip 0.688 → 0.6875, nose 12" 1.688 → 1.6875.
    outline: {
      length: inchesToMm(68),
      widePointWidth: inchesToMm(20.25),
      widePointOffset: inchesToMm(2),
      tailRailLength: 40,
      noseRailLength: 59.25,
      noseAngle: degrees(70),
      noseFullness: 48,
      tailAngle: degrees(30),
      tailFullness: 15,
      tail: { kind: "swallow", endWidth: inchesToMm(10), crotchDepth: inchesToMm(2.75) },
    },
    // Rocker and 12" foil retired (Phase 11, D-03) — they come from this preset's blank.
    // The founder's own pick (2026-09-28, Phase 13 item 5), captured through buildRockerPresetSource.
    blank: { vendor: "US Blanks", name: "5'10\"RP", placement: inchesToMm(0) },
    foil: {
      noseTip: inchesToMm(0.6875),
      center: inchesToMm(2.5),
      tailTip: inchesToMm(0.75),
    },
    // Rails: nose ratio 55/45, centre and tail rails on family 2 (the boxy side), nose stays 3; fins:
    // a twin (upright template) with the front base length overridden to 5 1/2". As on the Shortboard,
    // the thicknesses (1.31/2.5/1.56), the fins' 72" board / 13" tail and the "squash" tail shape are
    // the raw fallbacks the Copy buttons read back — the screens' foil and template links (on by
    // default, reset on by `applyPreset`) read this board's own foil and swallow-tail outline instead.
    rails: {
      nose: {
        boardThickness: inchesToMm(1.31),
        deckPercent: 100,
        family: 3,
        ratioTopPercent: 55,
        symmetrical: false,
        cornerCutOffsetOverride: null,
        removeCornerCut: false,
        singleTuck: false,
        sharpBottomTuck: false,
        bottomTuck3Override: null,
        scaleFromCenter: 1,
        nudges: {
          apexThickness: inchesToMm(0),
          deckMark1: inchesToMm(0),
          deckMark3: inchesToMm(0),
          domedDeckBand: inchesToMm(0),
          bottomTuck1: inchesToMm(0),
          bottomTuck3: inchesToMm(0),
        },
      },
      center: {
        boardThickness: inchesToMm(2.5),
        deckPercent: 100,
        family: 2,
        ratioTopPercent: 60,
        symmetrical: false,
        cornerCutOffsetOverride: null,
        removeCornerCut: false,
        singleTuck: false,
        sharpBottomTuck: false,
        bottomTuck3Override: null,
        scaleFromCenter: 1,
        nudges: {
          apexThickness: inchesToMm(0),
          deckMark1: inchesToMm(0),
          deckMark3: inchesToMm(0),
          domedDeckBand: inchesToMm(0),
          bottomTuck1: inchesToMm(0),
          bottomTuck3: inchesToMm(0),
        },
      },
      tail: {
        boardThickness: inchesToMm(1.56),
        deckPercent: 100,
        family: 2,
        ratioTopPercent: 60,
        symmetrical: false,
        cornerCutOffsetOverride: null,
        removeCornerCut: false,
        singleTuck: false,
        sharpBottomTuck: false,
        bottomTuck3Override: null,
        scaleFromCenter: 1,
        nudges: {
          apexThickness: inchesToMm(0),
          deckMark1: inchesToMm(0),
          deckMark3: inchesToMm(0),
          domedDeckBand: inchesToMm(0),
          bottomTuck1: inchesToMm(0),
          bottomTuck3: inchesToMm(0),
        },
      },
      tailHardEdge: true,
    },
    fins: {
      boardLength: inchesToMm(72),
      tailWidth12: inchesToMm(13),
      tailShape: "squash",
      finSetup: "twin",
      frontModel: "mckeeSB",
      quadRearModel: "mckeeSB",
      twinTemplate: "upright",
      quadCenterFinOn: false,
      advanced: {
        baseLenForward: inchesToMm(5.5),
        baseLenForwardOverridden: true,
        baseLenRear: inchesToMm(4.5),
        baseLenRearOverridden: false,
        baseLenCenter: inchesToMm(4.5),
        baseLenCenterOverridden: false,
        centerPositionOffset: inchesToMm(0),
        forwardPositionOffset: inchesToMm(0),
        forwardToeOverride: null,
        rearPositionOffset: inchesToMm(0),
        rearToeOverride: null,
        quadRearOffRailOverride: null,
        quadRearOffTailOverride: null,
        quadRearOffTailOverridden: false,
        forwardOffRailNudge: inchesToMm(0),
        rearOffRailNudge: inchesToMm(0),
      },
    },
  },
  {
    id: "midlength",
    name: "Mid-length",
    descriptor: "Easy paddling with room to maneuver",
    // Shaper-captured 2026-09-14: every block below — outline, rocker, foil, rails and fins — is
    // the founder's own, read back out of the five design screens' development-only "Copy preset
    // values" buttons and pasted in wholesale (the D-03 outline re-tuned in the same live editor:
    // 86" now, was 84"). The one Copy-button rounding is written back as the exact sixteenth the
    // slider holds: tail lift 2.313 → 2.3125. The three `deckPercent` floats are verbatim — the
    // Deck Profile slider steps on a grid derived from each section's thickness, so its values
    // are exact JS numbers that only look like rounding noise.
    outline: {
      length: inchesToMm(86),
      widePointWidth: inchesToMm(21.25),
      widePointOffset: inchesToMm(2.5),
      tailRailLength: 72.75,
      noseRailLength: 60,
      noseAngle: degrees(65),
      noseFullness: 76,
      tailAngle: degrees(90),
      tailFullness: 46.75,
      tail: { kind: "round" },
    },
    // Rocker and 12" foil retired (Phase 11, D-03) — they come from this preset's blank.
    // The founder's own pick (2026-09-28, Phase 13 item 5), captured through buildRockerPresetSource.
    blank: { vendor: "US Blanks", name: "7'4\"SP", placement: inchesToMm(0) },
    foil: {
      noseTip: inchesToMm(0.625),
      center: inchesToMm(2.75),
      tailTip: inchesToMm(0.75),
    },
    // Rails: nose and centre on family 2 (nose ratio 50/50), tail on 3, deck profile eased off 100
    // on all three; fins: a quad on the basic off-rail rear model with the centre fin on and all
    // three base lengths overridden (4 1/2" front, 4" rear, 4 1/2" centre). As on the Shortboard,
    // the thicknesses (1.31/2.5/1.56), the fins' 72" board / 13" tail and the "squash" tail shape
    // are the raw fallbacks the Copy buttons read back — the screens' foil and template links (on
    // by default, reset on by `applyPreset`) read this board's own foil and round-tail outline.
    rails: {
      nose: {
        boardThickness: inchesToMm(1.31),
        deckPercent: 96.22222222222223,
        family: 2,
        ratioTopPercent: 50,
        symmetrical: false,
        cornerCutOffsetOverride: null,
        removeCornerCut: false,
        singleTuck: false,
        sharpBottomTuck: false,
        bottomTuck3Override: null,
        scaleFromCenter: 1,
        nudges: {
          apexThickness: inchesToMm(0),
          deckMark1: inchesToMm(0),
          deckMark3: inchesToMm(0),
          domedDeckBand: inchesToMm(0),
          bottomTuck1: inchesToMm(0),
          bottomTuck3: inchesToMm(0),
        },
      },
      center: {
        boardThickness: inchesToMm(2.5),
        deckPercent: 90.93333333333334,
        family: 2,
        ratioTopPercent: 60,
        symmetrical: false,
        cornerCutOffsetOverride: null,
        removeCornerCut: false,
        singleTuck: false,
        sharpBottomTuck: false,
        bottomTuck3Override: null,
        scaleFromCenter: 1,
        nudges: {
          apexThickness: inchesToMm(0),
          deckMark1: inchesToMm(0),
          deckMark3: inchesToMm(0),
          domedDeckBand: inchesToMm(0),
          bottomTuck1: inchesToMm(0),
          bottomTuck3: inchesToMm(0),
        },
      },
      tail: {
        boardThickness: inchesToMm(1.56),
        deckPercent: 93.2,
        family: 3,
        ratioTopPercent: 60,
        symmetrical: false,
        cornerCutOffsetOverride: null,
        removeCornerCut: false,
        singleTuck: false,
        sharpBottomTuck: false,
        bottomTuck3Override: null,
        scaleFromCenter: 1,
        nudges: {
          apexThickness: inchesToMm(0),
          deckMark1: inchesToMm(0),
          deckMark3: inchesToMm(0),
          domedDeckBand: inchesToMm(0),
          bottomTuck1: inchesToMm(0),
          bottomTuck3: inchesToMm(0),
        },
      },
      tailHardEdge: true,
    },
    fins: {
      boardLength: inchesToMm(72),
      tailWidth12: inchesToMm(13),
      tailShape: "squash",
      finSetup: "quad",
      frontModel: "mckeeSB",
      quadRearModel: "basicOffRail",
      twinTemplate: "upright",
      quadCenterFinOn: true,
      advanced: {
        baseLenForward: inchesToMm(4.5),
        baseLenForwardOverridden: true,
        baseLenRear: inchesToMm(4),
        baseLenRearOverridden: true,
        baseLenCenter: inchesToMm(4.5),
        baseLenCenterOverridden: true,
        centerPositionOffset: inchesToMm(0),
        forwardPositionOffset: inchesToMm(0),
        forwardToeOverride: null,
        rearPositionOffset: inchesToMm(0),
        rearToeOverride: null,
        quadRearOffRailOverride: null,
        quadRearOffTailOverride: null,
        quadRearOffTailOverridden: false,
        forwardOffRailNudge: inchesToMm(0),
        rearOffRailNudge: inchesToMm(0),
      },
    },
  },
  {
    id: "longboard",
    name: "Longboard",
    descriptor: "Smooth glide, nose-to-tail control",
    // Shaper-captured 2026-09-14: every block below — outline, rocker, foil, rails and fins — is
    // the founder's own, read back out of the five design screens' development-only "Copy preset
    // values" buttons and pasted in wholesale (the D-03 outline re-tuned in the same live editor).
    // The one Copy-button rounding is written back as the exact sixteenth the slider holds: nose
    // lift 4.313 → 4.3125.
    outline: {
      length: inchesToMm(108),
      widePointWidth: inchesToMm(22.5),
      widePointOffset: inchesToMm(3.5),
      tailRailLength: 40,
      noseRailLength: 87,
      noseAngle: degrees(90),
      noseFullness: 90,
      tailAngle: degrees(30),
      tailFullness: 46.75,
      tail: { kind: "squash", endWidth: inchesToMm(8.5) },
    },
    // Rocker and 12" foil retired (Phase 11, D-03) — they come from this preset's blank.
    // The founder's own pick, changed 2026-10-03 from the 9'3"Y (the founder's pick of 2026-09-28,
    // Phase 13 item 5) to the 9'4"B, centred. Moved 1/4" toward the nose with Phase 22 (D-21, plan
    // 22-06; the founder kept it at the look, D-22): the 9'4"B read from its maker's file is about 1/4" too
    // narrow at this board's tail centred, and 1/4" toward the nose is where the fit search lands —
    // `scripts/report-preset-litres.ts` prints both.
    blank: { vendor: "US Blanks", name: "9'4\"B", placement: inchesToMm(0.25) },
    foil: {
      noseTip: inchesToMm(0.875),
      center: inchesToMm(3),
      tailTip: inchesToMm(0.875),
    },
    // Rails: symmetrical 50/50 rails on family 3 at the nose and centre, a symmetrical 45/55 tail
    // on family 4, and no hard edge — a log's soft rails; fins: a single fin, its base length left
    // to the calculator. As on the other three, the thicknesses (1.31/2.5/1.56) and the fins' 72"
    // board / 13" tail are the raw fallbacks the Copy buttons read back — the screens' foil and
    // template links (on by default, reset on by `applyPreset`) read this board's own foil and
    // outline instead.
    rails: {
      nose: {
        boardThickness: inchesToMm(1.31),
        deckPercent: 100,
        family: 3,
        ratioTopPercent: 50,
        symmetrical: true,
        cornerCutOffsetOverride: null,
        removeCornerCut: false,
        singleTuck: false,
        sharpBottomTuck: false,
        bottomTuck3Override: null,
        scaleFromCenter: 1,
        nudges: {
          apexThickness: inchesToMm(0),
          deckMark1: inchesToMm(0),
          deckMark3: inchesToMm(0),
          domedDeckBand: inchesToMm(0),
          bottomTuck1: inchesToMm(0),
          bottomTuck3: inchesToMm(0),
        },
      },
      center: {
        boardThickness: inchesToMm(2.5),
        deckPercent: 100,
        family: 3,
        ratioTopPercent: 50,
        symmetrical: true,
        cornerCutOffsetOverride: null,
        removeCornerCut: false,
        singleTuck: false,
        sharpBottomTuck: false,
        bottomTuck3Override: null,
        scaleFromCenter: 1,
        nudges: {
          apexThickness: inchesToMm(0),
          deckMark1: inchesToMm(0),
          deckMark3: inchesToMm(0),
          domedDeckBand: inchesToMm(0),
          bottomTuck1: inchesToMm(0),
          bottomTuck3: inchesToMm(0),
        },
      },
      tail: {
        boardThickness: inchesToMm(1.56),
        deckPercent: 100,
        family: 4,
        ratioTopPercent: 45,
        symmetrical: true,
        cornerCutOffsetOverride: null,
        removeCornerCut: false,
        singleTuck: false,
        sharpBottomTuck: false,
        bottomTuck3Override: null,
        scaleFromCenter: 1,
        nudges: {
          apexThickness: inchesToMm(0),
          deckMark1: inchesToMm(0),
          deckMark3: inchesToMm(0),
          domedDeckBand: inchesToMm(0),
          bottomTuck1: inchesToMm(0),
          bottomTuck3: inchesToMm(0),
        },
      },
      tailHardEdge: false,
    },
    fins: {
      boardLength: inchesToMm(72),
      tailWidth12: inchesToMm(13),
      tailShape: "squash",
      finSetup: "single",
      frontModel: "mckeeSB",
      quadRearModel: "mckeeSB",
      twinTemplate: "upright",
      quadCenterFinOn: false,
      advanced: {
        baseLenForward: inchesToMm(4.5),
        baseLenForwardOverridden: false,
        baseLenRear: inchesToMm(4.5),
        baseLenRearOverridden: false,
        baseLenCenter: inchesToMm(10.5),
        baseLenCenterOverridden: false,
        centerPositionOffset: inchesToMm(0),
        forwardPositionOffset: inchesToMm(0),
        forwardToeOverride: null,
        rearPositionOffset: inchesToMm(0),
        rearToeOverride: null,
        quadRearOffRailOverride: null,
        quadRearOffTailOverride: null,
        quadRearOffTailOverridden: false,
        forwardOffRailNudge: inchesToMm(0),
        rearOffRailNudge: inchesToMm(0),
      },
    },
  },
];
