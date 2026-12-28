"use client";

/**
 * The shared board-design store. Every design screen (outline/template, rails, fins, volume)
 * reads and writes one board-design object through this context instead of owning its own local
 * state, so a value changed on one screen (an outline edit, a rail thickness) is immediately
 * visible on every other screen that derives from it.
 *
 * The store is also now the thing that knows which saved row the board belongs to (`modelId`)
 * and whether that row is behind what's on screen (`dirty`/`saveStatus`): once a board has a
 * `modelId`, it is durable in Postgres for its signed-in shaper and autosaves after every edit
 * (D-08). Every started board — saved or not — is also kept in this browser and comes back on the
 * next load (see "The open board in the browser" below).
 *
 * Built on React context + `useState`/`useMemo` only — no reducer library, and every design-field
 * mutator sets state directly rather than through a synchronization effect that mirrors one piece
 * of state into another. Three effects in `DesignProvider` do write state, and none is that
 * antipattern, because each answers something outside React rather than copying one piece of state
 * into another: the autosave timer decides *when* to persist an already-computed design, it never
 * computes one; the one-time read-back of the browser's copy of the open board answers the
 * browser's own storage; and the owner rule's drop answers Clerk, the sign-in service, about which
 * account is signed in. The prototype's `seed`/`seedVersion`/`applySeed`/`onSync`
 * message-passing machinery existed only because its screens were separate documents, and has no
 * analogue here.
 *
 * The open board in the browser (quick 261019-ep5). A reload, a phone refreshing a tab it had put
 * in the background, a bookmark and every new deploy of the site all load the page afresh, and the
 * board on screen used to be lost to each of them — the stock board, no blank, stock foil. So the
 * board is now kept in this browser too, by `lib/models/open-board.ts` under the key
 * `shaper-open-board`. What is kept: a save's own snapshot (`designSnapshotFields`), which saved
 * board in the rack it is (`modelId`), whose account that saved board belongs to, its lock, and
 * whether it has unsaved changes. What is not: the undo history and the Save button's status. The
 * copy is written 250 ms after the last change, and again at once as the page goes away or is
 * hidden; never for an untouched board (D-19, its tips follow the gear menu). It is read back once,
 * just after the page wakes, and replaced at once when a preset or a rack board is opened. The
 * owner rule: the same shaper keeps saving to the board's saved copy after a reload; a different
 * account signed in on the same browser gets the board as an unsaved board. Nothing is sent
 * anywhere — the copy never leaves the browser.
 *
 * The side profile (Phase 11, Pattern 5). The store builds ONE description of the board seen from
 * the side — `sideProfile`, from `buildBoardProfile` in `lib/geometry/board-profile.ts` — and every
 * consumer reads it: RAILS through `effectiveRails` (its three thickness stations), VOLUME through
 * the cross-section integration (its dense thickness curve), and the ROCKER drawing, DATASHEET and
 * Summary order form directly. A board with no blank builds it from the five hand-set rocker
 * stations and the stored foil (D-14), so nothing RAILS shows moves for such a board; a board in a
 * blank builds it from the board's own copy of that blank's catalogue rows (D-01), prepared once
 * per copy. The copy lives on the board itself (`blank`), never looked up again, so a later
 * catalogue correction can never move a saved board.
 *
 * The board's cut travels on its blank too (Phase 12, D-01, D-04, D-13): how much comes off the
 * deck (`deckSkin`), where the tips are thinned (`tipStyle`, Pin deck or Bottom) and which surface
 * a 12" fine-tune moves (`fineTuneSurface`). The first pick bakes in the shaper's live Deck Skin and
 * Tip Style from Fit & Tip Defaults; switching to another blank keeps the board's own; Remove This
 * Blank takes them away with the blank, and one undo brings them all back together.
 *
 * Where each tip's thinning starts rides on the blank too (Phase 14, D-02, D-11, D-24): a start set
 * by hand is stored as `noseThinningStart` / `tailThinningStart`, and a tip on Automatic stores no
 * key at all, so a board sent back to Automatic equals one that never had a start. Switching blanks
 * keeps a hand-set start; a first pick starts both tips on Automatic; ↺ Reset Fine-Tune never
 * touches them. The twelve blank moves are `pickBlank`, `setPlacement`, `setDeckSkin`, `setTipStyle`,
 * `setFineTuneSurface`, `setFineTune`, `resetFineTune`, `setThinningStart`,
 * `setThinningStartAutomatic`, `setBlankRocker`, `applyCustomRocker` and `removeBlank`.
 *
 * The blank's rocker as ordered from the maker rides on the blank too (quick 261016-mkb, 2026-10-16,
 * D-01): `rocker`, absent on the natural rocker. `setBlankRocker` sets or clears it; picking a saved
 * blank of the shaper's own brings its rocker; a plain pick of another blank starts from natural
 * (D-10). The blank is prepared through `prepareBoardBlank`, so the bent rocker reaches every screen.
 *
 * A maker's plug rocker (Phase 22, D-09, D-20) is a whole blank of its own, picked like any other
 * through `pickBlank` — so a plug pick clears a custom bend as every plain pick does, and the offer of
 * a maker's curve (D-08) is `pickBlank` of the catalogue's default entry with the board's own bend
 * passed along. A plug is a finished choice and a bend always starts from Natural (D-10):
 * `applyCustomRocker` swaps the board's copy to the Natural entry and sets the bend in one undo step.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { useAuth } from "@clerk/nextjs";
import { saveModel } from "@/app/design/actions";
import { useCommunity } from "@/components/community-provider";
import { useBoardLimit } from "@/components/limits/board-limit-provider";
import { BlockedNameError, BoardLimitError, NoDisplayNameError } from "@/lib/shop/shop-refusal";
import {
  AUTOSAVE_DEBOUNCE_MS,
  decideAutosave,
  nextStatusAfter,
  type SaveStatus,
} from "@/lib/models/autosave";
import { DEFAULT_BOARD_SPEC, type OutlineSpec, type Point2D } from "@/lib/geometry/board";
import { buildOutline, type OutlineGeometry } from "@/lib/geometry/outline";
import { holdOutlineToLength } from "@/lib/geometry/board-size";
import type { FiveStationRocker } from "@/lib/geometry/rocker";
import { presetDesignFields } from "@/lib/blanks/preset-blanks";
import { useFitDefaults } from "@/components/fit-defaults-provider";
import type { FoilSpec } from "@/lib/geometry/foil";
import {
  DEFAULT_BLANK_CUT,
  type BlankRecord,
  type BoardBlank,
  type FineTuneSurface,
  type TipStyle,
} from "@/lib/geometry/blank";
import { thinningStartsOf, type PreparedBlank } from "@/lib/geometry/blank-fit";
import { entryRecord } from "@/lib/geometry/blank-rockers";
import {
  isNaturalSpec,
  normalizeSpec,
  prepareBoardBlank,
  sameRockerSpec,
  type BlankRockerSpec,
} from "@/lib/geometry/custom-rocker";
import type { TipEnd } from "@/lib/geometry/tip-taper";
import { buildBoardProfile, handSetFromProfile, type BoardSideProfile } from "@/lib/geometry/board-profile";
import type { BoardPreset } from "@/lib/geometry/presets";
import {
  bottomRailLift,
  designBottomBoard,
  designCrossSectionInput,
  deriveEffectiveRails,
  deriveEffectiveVolume,
  deriveQuotedVolumeLitres,
  deriveEffectiveFins,
  deriveRailValues,
  deriveTemplateValues,
  railAnchorStations,
  railBandsOnTheBottom,
  railDomeNudgeTops,
  railsOnTheBottom,
  railStringerDistances,
} from "@/lib/geometry/design";
import {
  DEFAULT_BOTTOM,
  bottomHasCut,
  cutKind,
  isDefaultBottom,
  keepChannelStationsInOrder,
  keepStationsInOrder,
  pickCut,
  resolveBottom,
  switchChannelCount,
  switchChannelRun,
  switchTroughRun,
  tidyRailRoll,
  type BoardBottom,
  type BottomBoard,
  type BottomChannelsSpec,
  type BottomCutName,
  type BottomCutSpec,
  type BottomSectionKey,
  type BottomWingRule,
  type DoubleTroughRun,
  type ResolvedBottom,
} from "@/lib/geometry/bottom";
import { builtSectionAt } from "@/lib/geometry/bottom-draw";
import { resolveWingStations, wingFinEdges as wingFinEdgesOf } from "@/lib/geometry/wing-lock";
import { outlineForFins, outlineWithoutWings, type WingFinEdges } from "@/lib/geometry/wings";
import {
  DEFAULT_RAIL_BAND_SPEC,
  computeRailBands,
  defaultRailAdvanced,
  railNudgesOf,
  type RailBandsOutput,
  type RailBandSpec,
  type RailNudgeKey,
  type RailSectionKey,
  type RailSectionSpec,
} from "@/lib/geometry/rail-bands";
import {
  DEFAULT_FIN_PLACEMENT_SPEC,
  computeFinPlacement,
  importedFinTailFromOutline,
  type FinPlacementResult,
  type FinPlacementSpec,
  type FinSystem,
  type ImportedFinTail,
} from "@/lib/geometry/fins";
import {
  DEFAULT_VOLUME_SPEC,
  boardSections,
  computeCrossSectionVolume,
  computeVolume,
  type BoardSection,
  type CrossSectionVolumeResult,
  type VolumeRailValues,
  type VolumeResult,
  type VolumeSpec,
  type VolumeTemplateValues,
} from "@/lib/geometry/volume";
import { type Litres, type Mm, mm } from "@/lib/geometry/units";
import { dropTemplatePhoto } from "@/components/outline/photo-guide-store";
import type { DesignSnapshotFields } from "@/lib/models/design-snapshot";
import type { RackShopState } from "@/lib/models/rack-models";
import {
  OPEN_BOARD_WRITE_DEBOUNCE_MS,
  clearOpenBoardCopy,
  flushOpenBoardCopy,
  openBoardCopyJson,
  parseOpenBoardCopy,
  readOpenBoardCopy,
  reconcileOpenBoardOwner,
} from "@/lib/models/open-board";
import {
  beginHold,
  canRedo,
  canUndo,
  emptyHistory,
  endHold,
  holdHasRecorded,
  isTextEntryTarget,
  recordEdit,
  redo,
  undo,
  undoShortcut,
  type DesignHistory,
} from "@/lib/design-history";
import { pickOutlineGhost } from "@/lib/outline-ghost";
import { EditHoldContext, type EditHold } from "@/components/design/edit-hold";

/** What one undo/redo step holds — `DesignSnapshotFields` (D-11's eleven-field saved-board shape)
 * minus `boardName`. The exclusion is deliberate and structural, not a special case bolted onto
 * one mutator: `boardName` is a text box, and a text box's own undo belongs to the browser
 * (`isTextEntryTarget` below is what actually enforces that at the keyboard), so it is simply
 * never a field this history's own `useMemo` looks at — a typed board name can never produce a
 * new snapshot identity, and so can never record a step, by construction rather than by a
 * separate guard that could drift out of sync with it. */
/** Whether two undo snapshots describe the same board — the deliberately blunt JSON comparison the
 * recording effect has always used (see its own comment), shared with `endHold` so a hold that comes
 * back to where it began is judged by exactly the same rule as an edit that changed nothing. */
function sameHistorySnapshot(a: DesignHistorySnapshot, b: DesignHistorySnapshot): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

type DesignHistorySnapshot = Omit<DesignSnapshotFields, "boardName"> & {
  /** The bottom (Phase 17, 17-08) rides in every undo step, so Undo and Redo take a cut pick or a cut slider back.
   * Always present here, even when it is the opening bottom — unlike a save (`DesignSnapshotFields`, 17-12), which
   * leaves the opening bottom out so an untouched board saves key for key as it always did. */
  bottom: BoardBottom;
};

interface DesignState {
  outline: OutlineSpec;
  /** The hand-set fallback rocker (D-14): four typed lifts, the centre always 0. What the board's
   * rocker IS while no blank is picked; kept, unread, while one is. */
  rocker: FiveStationRocker;
  foil: FoilSpec;
  rails: RailBandSpec;
  fins: FinPlacementSpec;
  /** The bottom contours (Phase 17, D-01, D-05): the three sections' cuts and the channels, as stored. Every board
   * that carries no bottom of its own opens flat (`DEFAULT_BOTTOM`, D-04) — every preset, and every saved board and
   * board file from before the bottom was saved with the board (17-12, D-24) — and a flat bottom moves nothing on
   * any screen. Every reader takes it from this one value, through the
   * memos below (`bottomBoard`, `resolvedBottom`, the litres' input, `bottomSections`, `railsOnBottom`). */
  bottom: BoardBottom;
  volume: VolumeSpec;
  finsImportTemplate: boolean;
  /** Whether the RAILS screen's three thickness sliders read from the foil (ROCKER screen) or
   * from their own stored `rails.*.boardThickness` (D-09/D-10). Default true — a board designed
   * in the app is the common case. Toggling this off/on never touches `rails.*.boardThickness`
   * itself: the sliders write there only while unlinked, so a shaper's hand-typed value survives
   * untouched across any number of link flips and returns intact when the link goes off again —
   * see `toggleRailsImportFoilThickness` below for the reasoning behind that choice. */
  railsImportFoilThickness: boolean;
  /** The first free-text field in the design — the Summary screen's Board Name box. An unsaved
   * board's name now comes back after a reload with the rest of the board (kept in the browser,
   * quick 261019-ep5), and once `modelId` is set this value also round-trips through
   * `designSnapshotFields` on every save and comes back from `applyModel` on every reopen. */
  boardName: string;
  /** Which fin box system the board is glassed for (FCS II, Futures, …). An ordering/glassing
   * choice, not a placement input — no calculated number depends on it — so it sits here as a
   * plain stored value rather than inside `fins`. Read only by the summary's order form. */
  finSystem: FinSystem;
  /** The board's foam blank (D-01): the blank's own catalogue rows, copied BY VALUE when it was
   * picked (so a later catalogue correction can never move this board), where the board sits on it
   * (`placement`, board centre relative to blank centre, positive toward the nose) and the two
   * signed 12" fine-tunes (D-11). `null` means the hand-set fallback — five typed rocker stations
   * and the stored foil (D-02). Changed only by the shaper's own pick, slide, fine-tune, reset or
   * removal (R6): no other edit ever clears it. */
  blank: BoardBlank | null;
  /** The row in Postgres a Save writes over (D-09) — null means this board has never been
   * saved. Set by `markSaved` after the shaper's own first, manual `saveModel` succeeds, by
   * `applyModel` when a rack card is opened, and cleared back to null by `setModelId(null)` when
   * the board currently open in the editor is deleted from the rack (`board-rack.tsx`) — so the
   * next Save creates a fresh row instead of writing over one that no longer exists. This is
   * session bookkeeping, not board design, so it is deliberately absent from `designSnapshotFields` — a
   * save never stores a reference to its own row. It is kept in the browser's copy of the open board
   * (quick 261019-ep5), so a reload keeps the board pointed at its row; it is dropped when a
   * different account signs in. */
  modelId: string | null;
  /** Set true the first time any design-mutating action runs — `applyPreset`, `updateOutline`,
   * `updateRocker`, `updateFoil`, the twelve blank moves (`pickBlank`, `setPlacement`, `setDeckSkin`,
   * `setTipStyle`, `setFineTuneSurface`, `setFineTune`, `resetFineTune`, `setThinningStart`,
   * `setThinningStartAutomatic`, `setBlankRocker`, `applyCustomRocker`, `removeBlank`), `updateRailSection`, `toggleTailHardEdge`, `updateFins`,
   * `updateVolume`, `setFinsImportTemplate`, `toggleRailsImportFoilThickness`, `setBoardName`,
   * `setFinSystem`, the two VOLUME import toggles or `markSaved` — never derived by
   * comparing state against its default — a user who drags a slider back to its default value
   * has still started a board. Backs `hasBoardInProgress` on the setup screen's replace-board
   * confirmation (D-07). Also the D-19 switch: while false, the board's foil tips are the gear
   * menu's live tip defaults (see `startedFrom`); the edit that sets it true bakes them in. */
  boardStarted: boolean;
  /** True when the store's snapshot fields disagree with the row `modelId` points at — set by
   * exactly the same mutators that set `boardStarted` true, because a fresh edit is exactly the
   * moment both become true. The two flags answer different questions (has a board been
   * started, versus does the saved row now lag the screen), but pairing them on every mutator is
   * what stops a new one from silently opting out of autosave. `applyModel` is the one
   * exception: opening a saved board sets this false, because the store now matches the row
   * exactly (D-09). Cleared only once the server confirms a write, never when the request is
   * merely sent — see the autosave effect in `DesignProvider` (D-08). */
  dirty: boolean;
  /** The nav Save control's current state (D-08, `lib/models/autosave.ts`'s `SaveStatus`) — read
   * by `save-button.tsx` and written only by the autosave effect and `requestSave`. Lives here
   * rather than as local state in the button because the nav is mounted once in the root layout
   * and this has to survive navigation between design screens. */
  saveStatus: SaveStatus;
  /** Whether the open saved board is locked (quick 261008-lsy). Read from the board's row when it is
   * opened (`applyModel`), changed by the Board Rack's lock row and by the top bar's Unlock button.
   * Session bookkeeping like `modelId`: it is in neither `designSnapshotFields` nor the undo
   * history, so a save never stores it and Undo never rolls it back. It is kept in the browser's copy
   * of the open board (quick 261019-ep5), so a locked board comes back locked after a reload; it is
   * dropped with the row when a different account signs in. */
  locked: boolean;
  /** Where the open saved board stands with the Community Board Shop (quick 261213-fah, sketch 025): `public`, `hidden`
   * (the founder hid it) or `private`. Read from the board's row when it is opened (`applyModel`), given by the server at
   * a board's first save (`markSaved`) and again with each later save, changed by the Board Rack's Make public, premium
   * tick and Unhide on the open board (`setOpenBoardShop`), and put right when the open board is opened again from the
   * rack. Session bookkeeping like
   * `modelId`: in neither `designSnapshotFields` nor the undo history. Display only — it draws the Shop's mark beside
   * Save and in the tab band, and is never sent anywhere. Null means not known or no saved board: a new board, one that
   * lost its saved row, one that came back from this browser with no word of it. No mark, rather than a guess that it is
   * private (Phase 27, D-28): "private" is written only where the server said so. */
  shop: RackShopState | null;
  /** Phase 21 (D-12, D-13): the Community Board Shop board this board was opened from with `Open as a Copy`, by id and
   * name, or null. Set only by `applyBoardFile`'s second argument; `applyPreset` and `applyModel` reset it (their
   * wholesale replace spreads `DEFAULT_DESIGN_STATE`). Session bookkeeping like `modelId`: in neither
   * `designSnapshotFields` nor the undo history, kept in the browser's copy so a signed-out copy keeps its memory across
   * a reload. 21-04 hands it to the first save, which writes the copy's `Started from` line. */
  startedFromBoard: { id: string; name: string } | null;
}

const DEFAULT_DESIGN_STATE: DesignState = {
  outline: DEFAULT_BOARD_SPEC.outline,
  rocker: DEFAULT_BOARD_SPEC.rocker,
  foil: DEFAULT_BOARD_SPEC.foil,
  rails: DEFAULT_RAIL_BAND_SPEC,
  fins: DEFAULT_FIN_PLACEMENT_SPEC,
  bottom: DEFAULT_BOTTOM,
  volume: DEFAULT_VOLUME_SPEC,
  finsImportTemplate: true,
  railsImportFoilThickness: true,
  boardName: "",
  finSystem: "fcs2",
  blank: null,
  modelId: null,
  boardStarted: false,
  dirty: false,
  saveStatus: "idle",
  locked: false,
  shop: null,
  startedFromBoard: null,
};

/** The gear menu's two tip defaults (Fit & Tip Defaults, 11-08), as a new board's foil tips. */
interface LiveTips {
  noseTip: Mm;
  tailTip: Mm;
}

/** The gear menu's Deck Skin and Tip Style (Fit & Tip Defaults, Phase 12), as a first pick's cut. */
interface LiveCut {
  deckSkin: Mm;
  tipStyle: TipStyle;
}

/**
 * D-19: a brand-new board nobody has edited shows the LIVE tip defaults from the gear menu — change
 * Nose Tip Thickness there and an untouched board's nose tip follows at once. The first edit of
 * any kind is what makes the board the shaper's own: every design mutator's updater starts from
 * `startedFrom(prev, liveTips)`, which, on a board not yet started, bakes the current live tips
 * into its stored foil — so from that edit on the board keeps its own tips and never depends on a
 * live setting again (D-09). A board already started (edited, saved, opened from the rack or
 * started from a preset, whose tips are its own) comes back untouched. Pure: no hooks, no refs.
 */
function startedFrom(prev: DesignState, liveTips: LiveTips): DesignState {
  if (prev.boardStarted) return prev;
  return { ...prev, foil: { ...prev.foil, noseTip: liveTips.noseTip, tailTip: liveTips.tailTip } };
}

interface FinTailOutline {
  points: Point2D[];
  connector: Point2D | null;
}

interface DesignContextValue {
  // Raw stored specs — the single place each screen's sidebar writes to.
  /**
   * The stored outline with every wing locked to the front fin placed at its fin edge plus offset
   * (quick 261014-wii, P2) — `resolveWingStations` of the stored outline, the fins and Import
   * Template — then every wing kept under the centre or the widepoint and wing 2 behind wing 1
   * (quick 261015-hz7, D2, D3). The SAME object as the stored outline whenever nothing moves, so a
   * board without wings is exactly what it always was. It is what the screens draw and what a save
   * stores, so every reader of a saved board reads the station the screen showed.
   */
  outline: OutlineSpec;
  /** The hand-set fallback rocker (D-14) — see `DesignState.rocker`. Draw from `sideProfile`, not
   * from this: with a blank picked, the drawn rocker is the blank's. */
  rocker: FiveStationRocker;
  foil: FoilSpec;
  rails: RailBandSpec;
  fins: FinPlacementSpec;
  volume: VolumeSpec;
  finsImportTemplate: boolean;
  /** See `DesignState.railsImportFoilThickness`'s doc comment. */
  railsImportFoilThickness: boolean;
  boardName: string;
  finSystem: FinSystem;
  /** The board's blank, by value, or null for the hand-set fallback — see `DesignState.blank`. */
  blank: BoardBlank | null;
  modelId: string | null;
  /** True once a board has been applied or edited this session — gates the setup screen's
   * replace-board confirm dialog (D-07). See `DesignState.boardStarted`'s doc comment for why
   * this is a flag set on write, not a derived default-comparison. */
  hasBoardInProgress: boolean;
  /** The subset of state a snapshot holds (D-11) — outline, rocker, foil, rails, fins, volume,
   * finsImportTemplate, railsImportFoilThickness, boardName, finSystem, blank — assembled once here so a
   * caller building a save never has to remember the field list by hand or risk silently dropping
   * one. */
  designSnapshotFields: DesignSnapshotFields;
  /** True when the store's snapshot fields disagree with what `modelId` points at in Postgres —
   * `save-button.tsx` reads this alongside `saveStatus` to decide what the nav shows. See
   * `DesignState.dirty`'s doc comment for exactly which mutators set it. */
  isDirty: boolean;
  /** The nav Save control's current state (D-08). See `DesignState.saveStatus`'s doc comment. */
  saveStatus: SaveStatus;
  /** Fires the same save the autosave effect would, immediately and with no debounce — what
   * `save-button.tsx` calls both for a signed-in shaper's manual Save on an already-saved board
   * and for the one-click retry after a failed save. A no-op while `modelId` is null (nothing to
   * save to yet) or while a save is already in flight (never two concurrent writes to one row). */
  requestSave: () => void;

  /** Whether there is a step to take back this session — `phone-undo-bar.tsx` and the keyboard
   * shortcut both gate on this so nothing new appears until there is something to undo. */
  canUndo: boolean;
  /** The mirror of `canUndo`, for redo. */
  canRedo: boolean;
  /** Steps the board back one entry (a no-op with nothing to undo). See its own doc comment in
   * `DesignProvider` for why it is safe: it never reaches `modelId`, `saveStatus` or `boardName`,
   * and it marks the board dirty so the change it just made gets autosaved like any other. */
  undoEdit: () => void;
  /** The mirror of `undoEdit`, for redo. */
  redoEdit: () => void;

  updateOutline: (patch: Partial<OutlineSpec>) => void;
  /** Sets one or more of the four hand-set rocker stations (D-14). Never touches the blank. */
  updateRocker: (patch: Partial<FiveStationRocker>) => void;
  updateFoil: (patch: Partial<FoilSpec>) => void;
  /** Puts the board in `record` at `placement` (D-01): the record is kept as the board's own copy.
   * Switching from one blank to another keeps the existing 12" fine-tunes (D-11) and the board's
   * own cut — its Deck Skin, Tip Style and fine-tune surface (Phase 12, D-01, D-04, D-13); a first
   * pick starts the fine-tunes at 0 and bakes in the live Deck Skin and Tip Style from Fit & Tip
   * Defaults (picking a blank counts as an edit, D-01), with fine-tunes on the Deck. A switch keeps
   * a Thinning Start set by hand; a first pick starts both tips on Automatic (Phase 14). One undo step.
   * `rocker` is the blank's rocker as ordered, given only when the shaper picks a saved blank of their
   * own (quick 261016-mkb); a plain pick carries none, so switching blanks starts from natural (D-10). */
  pickBlank: (record: BlankRecord, placement: Mm, rocker?: BlankRockerSpec) => void;
  /** Slides the board along its blank. Stored as given and clamped on read by the side profile,
   * never written back; a drag of the slider coalesces into one undo step like every slider. A no-op
   * with no blank picked. */
  setPlacement: (placement: Mm) => void;
  /** Sets how much foam comes off the blank's deck (Phase 12, D-01) — the board's own Deck Skin,
   * stored on its blank. The board's deck lowers or rises by the change at every station, the foam
   * off the bottom shrinks or grows by the same amount, and the list re-judges (the skin is part of
   * the centre floor, D-10); the pick is never cleared. A drag coalesces into one undo step like
   * every slider. A no-op with no blank picked. */
  setDeckSkin: (deckSkin: Mm) => void;
  /** Sets where the tips' extra comes off (Phase 12, D-04) — the board's own Tip Style, stored on
   * its blank: Pin deck takes it off the bottom (the tip rocker grows, or falls when a tip needs
   * more foam than the cut leaves, D-16), Bottom takes it off the deck. Each tip re-derives from its
   * tip to its Thinning Starts point (Phase 14, D-07); nothing inside that point moves. A discrete
   * choice: one undo step, re-checks the flag, never clears the pick. A no-op with no blank picked,
   * or when the board already has that style. */
  setTipStyle: (tipStyle: TipStyle) => void;
  /** Sets which surface a 12" fine-tune moves (Phase 12, D-13) — stored on the board's blank, Deck
   * for a new board. On the Deck a tweak adds or takes foam on the deck and the rocker stays the
   * blank's; on the Bottom it moves the bottom and the rocker re-levels on its own low point, so
   * its numbers can shift. The tweak amounts themselves never change. A discrete choice: one undo
   * step, re-checks the flag, never clears the pick. A no-op with no blank picked, or when the
   * board already uses that surface. */
  setFineTuneSurface: (surface: FineTuneSurface) => void;
  /** Sets one or both signed 12" fine-tunes (D-11), added to the thickness cut from the blank at
   * that station (the blank's thickness less the Deck Skin and the centre gap). Coalesces per field
   * like a slider. A no-op with no blank picked. */
  setFineTune: (patch: Partial<{ nose12Offset: Mm; tail12Offset: Mm }>) => void;
  /** Clears both 12" fine-tunes back to 0 (D-11). One undo step. A no-op with no blank picked.
   * Leaves both Thinning Starts alone (Phase 14, D-06). */
  resetFineTune: () => void;
  /** Sets where one tip's thinning starts, by hand, as a distance in from that tip (Phase 14, D-11) —
   * stored on the board's blank. A drag coalesces into one undo step per tip, so dragging the nose
   * then the tail is two steps. The side profile pulls a stored start inside its reach on read. A
   * no-op with no blank picked. */
  setThinningStart: (end: TipEnd, start: Mm) => void;
  /** Puts one tip back on Automatic (Phase 14, D-11, UI-SPEC §2): removes that tip's stored start,
   * so the board equals one that never had a start. One undo step per tap; a no-op with no blank
   * picked or when that tip is already on Automatic (no empty undo step). */
  setThinningStartAutomatic: (end: TipEnd) => void;
  /** Sets the board's blank's rocker as ordered from the maker (quick 261016-mkb, D-01), or puts it
   * back on the natural rocker with `undefined` (or a spec that changes nothing). Stored normalised,
   * at the blank's own length. One undo step; a no-op with no blank picked, while the board is
   * locked, or when the spec is the one the blank already carries (no empty undo step). The
   * Customize Rocker popup (plan 02) is its only caller. The same as `applyCustomRocker` with no
   * Natural copy. */
  setBlankRocker: (spec: BlankRockerSpec | undefined) => void;
  /** Customize Rocker's Apply (Phase 22, D-10; quick 261218-gxm): sets the bend exactly as
   * `setBlankRocker` does and, given `naturalCopy` — the blank's natural rocker, which is the maker's
   * own standard where the maker has named one — first puts the board's blank copy on it. So a board on
   * a plug (`R-Fish`) is bent from the Natural and drops the plug's name, and a board on Arctic's 5'8" SB
   * old Natural is bent from HG9 and lands on a copy carrying HG9's name. Both in one setState: one undo
   * step puts the old rocker back. The bend is stored normalised at that copy's own length. A no-op with
   * no blank picked, while the board is locked, or when there is nothing to swap and the spec is the one
   * the blank already carries. */
  applyCustomRocker: (spec: BlankRockerSpec | undefined, naturalCopy?: BlankRecord) => void;
  /** "Remove This Blank" (D-02, UI-SPEC §7): goes back to the hand-set rocker, seeding its four
   * stations and the foil's two 12" thicknesses from the CURRENT side profile so the drawing does
   * not jump. One undo step brings the blank back. */
  removeBlank: () => void;
  /** Applies a board-type preset (components/setup/setup-screen.tsx) by replacing outline, foil,
   * rails, fins and the blank wholesale from `presetDesignFields` — a preset is a complete spec, not
   * a patch, and it opens sitting in its blank (D-03). Every other field (volume,
   * finsImportTemplate, boardName) resets to `DEFAULT_DESIGN_STATE`, so this always produces a
   * genuinely fresh board rather than carrying over the board the user just discarded. It also lets go of any photo traced on
   * TEMPLATE (Phase 23, D-16). */
  applyPreset: (preset: BoardPreset) => void;
  /** Opens a saved board (D-06/D-07's rack card click). Mirrors `applyPreset`'s wholesale-replace
   * shape exactly: spreads `DEFAULT_DESIGN_STATE`, then sets every field the snapshot carries
   * plus `modelId` and `boardStarted: true`. Wholesale replace, never a patch merge — D-11 says
   * reopening restores the design exactly, and a merge would let the board being replaced leak
   * into the board being opened. `locked` and `shop` come from the board's row: its lock, and where
   * it stands with the Community Board Shop (quick 261213-fah). A photo traced on TEMPLATE goes too, even when the board
   * opened is the one already open (Phase 23, D-16). */
  applyModel: (id: string, snapshot: DesignSnapshotFields, locked: boolean, shop: RackShopState) => void;
  /** Opens a board from a file (quick 261103-k8o, Open a board file… on the home page) as a NEW,
   * unsaved board under the file's name: never saved, never locked, ready for Save like any new
   * board. Wholesale replace, like `applyPreset`, with its resets. Phase 21: `Open as a Copy` in the
   * Community Board Shop opens its board the same way, passing the original as `startedFrom` so the copy
   * remembers where it came from (`startedFromBoard`). A photo traced on TEMPLATE goes with the board it was traced on. */
  applyBoardFile: (snapshot: DesignSnapshotFields, startedFrom?: { id: string; name: string } | null) => void;
  /** See `DesignState.startedFromBoard`'s doc comment. */
  startedFromBoard: { id: string; name: string } | null;
  updateRailSection: (key: RailSectionKey, patch: Partial<RailSectionSpec>) => void;
  /** BOTTOM's Cut menu (Phase 17, D-08, D-42): sets the section to the name's starting numbers on this board — a tail
   * pick re-seating a center single still on its starting numbers — in one undo step. Nothing on a locked board. */
  pickBottomCut: (section: BottomSectionKey, name: BottomCutName) => void;
  /** One of BOTTOM's cut sliders (D-07): the patch in the stored form; with `changed`, Start ≥ Deepest ≥ End kept in
   * the same step, the dragged station winning. One undo step per drag. Nothing on a locked board. */
  updateBottomCut: (section: BottomSectionKey, patch: Partial<BottomCutSpec>, changed?: "start" | "deepest" | "end") => void;
  /** The `Closes to a point toward the center` tick box on a Nose single concave (D-06, D-32): a tick, not a drag, so
   * one undo step each. Nothing on a locked board. */
  setBottomClosesToPoint: (section: BottomSectionKey, on: boolean) => void;
  /** A double concave's `Trough` menu (quick 261115-mc1, D-01): Parallel, Centered or By hand, every other number kept
   * (`switchTroughRun`). A menu pick, so one undo step each. Nothing on a locked board. */
  setBottomTroughRun: (section: BottomSectionKey, run: DoubleTroughRun) => void;
  /** WINGS on BOTTOM (D-19): where Off Rail is measured from on a winged board — the narrowest outline, or the curve
   * drawn before the wing. One setting for the whole bottom; one undo step each. Nothing on a locked board. */
  setBottomWingRule: (rule: BottomWingRule) => void;
  /** The CHANNELS block's count (D-10, D-11): 4, 6 or 8 bring that count's starting width unless the width was set by
   * hand, every other number kept (`switchChannelCount`); `None` (0) hides the set and keeps its numbers. One undo step
   * each. Nothing on a locked board. */
  setChannelCount: (count: BottomChannelsSpec["count"]) => void;
  /** The channels' Run: Parallel, With the rail or Toe-in (D-10). A different Run puts the Angle back to that run's
   * own (D-44, `switchChannelRun`). One undo step each. Nothing on a locked board. */
  setChannelRun: (run: BottomChannelsSpec["run"]) => void;
  /** The Angle row's Reset (D-44): the angle set by hand forgotten, so the run is laid at its own again — the rail's
   * own angle, or the fins' toe-in. One undo step. Nothing on a locked board. */
  resetChannelAngle: () => void;
  /** Which channels are longest — the inner pair, the outer pair or all the same (D-10). One undo step each. Nothing on
   * a locked board. */
  setChannelLongest: (longest: BottomChannelsSpec["longest"]) => void;
  /** One of the channels' sliders: the patch in the stored form (a station through `storeChannelStation`); with
   * `changed`, Start ≥ Deepest ≥ End kept in the same step, the dragged station winning. One undo step per drag.
   * Nothing on a locked board. */
  updateChannels: (patch: Partial<BottomChannelsSpec>, changed?: "start" | "deepest" | "end") => void;
  toggleTailHardEdge: () => void;
  /** Sets where the tail's hard edge starts blending into the tucked rail, in millimetres from the tail
   * (Phase 16, D-30) — the Hard Edge Blends From slider on RAILS (and, in a later plan, the 3D page). One drag
   * is one undo step. Never written when a board opens: a board without it reads 12" (`hardEdgeBlendsFrom`; D-30's
   * 18" until quick 261113-psx). */
  setTailHardEdgeBlendsFrom: (value: Mm) => void;
  /** Sets where the rail has fully blended into the centre's tucked rail, in millimetres from the tail
   * (Phase 16, D-20/D-30) — the Hard Edge Ends At slider. One drag is one undo step. Never written when a board
   * opens: a board without it reads the top of Ends At's slider, the
   * board's centre (`hardEdgeEndsAt`; D-30's L/6 + 18" until quick 261113-psx). */
  setTailHardEdgeEndsAt: (value: Mm) => void;
  /** Sets where the nose's rail starts blending into the centre's, in millimetres from the NOSE tip (quick
   * 261127-kkw, the founder 2026-11-27) — the Nose Rail Blends From slider on RAILS and on the 3D page, one value
   * on both. One drag is one undo step. Nothing on a locked board. Never written when a board opens: a board
   * without it reads the nose's rail full from the nose 12" station, as every board did before
   * (`noseBlendsFrom` shows 12"). */
  setNoseRailBlendsFrom: (value: Mm) => void;
  /** Sets where the nose's rail has fully become the centre's, in millimetres from the NOSE tip (quick
   * 261127-kkw) — the Nose Rail Ends At slider. One drag is one undo step. Nothing on a locked board. Never
   * written when a board opens: a board without it ends the blend at the board's true centre, as every board did
   * before, and the slider shows its top (`noseEndsAt`). */
  setNoseRailEndsAt: (value: Mm) => void;
  /** Sets one rail mark's nudge off its formula, in millimetres (quick 261102-gec plan 02, PC19). Each mark
   * is its own undo step, so dragging Deck Mark 1 and then Bottom Tuck 3 undoes one at a time. */
  updateRailNudge: (key: RailSectionKey, nudgeKey: RailNudgeKey, value: Mm) => void;
  /** Reset Advanced Settings for one rail (PC20): every nudge 0, the scale back to `DEFAULT_TIP_RAIL_SCALE` on the nose and tail
   * (1 on the centre), Single Tuck off and, on the tail, Hard Edge back on and Tail Rail Blends From and Ends At
   * back to the 12" station and the board's centre (`tailHardEdgeBlendsFrom` and `tailHardEdgeEndsAt` still deleted, Phase 16
   * D-20/D-30; the defaults moved with quick 261113-psx, the founder 2026-11-13). On the nose, Nose Rail Blends From
   * and Ends At go back the same way (`noseRailBlendsFrom` and `noseRailEndsAt` deleted, quick 261127-kkw). Each
   * card's Reset puts back its own pair and leaves the other card's alone — one undo step. */
  resetRailAdvanced: (key: RailSectionKey) => void;
  updateFins: (patch: Partial<FinPlacementSpec>) => void;
  updateVolume: (patch: Partial<VolumeSpec>) => void;
  setFinsImportTemplate: (next: boolean) => void;
  /** Flips `railsImportFoilThickness` (D-09/D-10) — a plain flip, mirroring
   * `setFinsImportTemplate` exactly. Copies nothing: `rails.*.boardThickness` is written only by
   * the RAILS sliders themselves (`updateRailSection`), never by this toggle, so a shaper's
   * hand-typed thickness survives untouched across any number of link flips — switching the link
   * back on hands authority to the foil, switching it off again returns exactly the manual value
   * that was there before, never overwritten. This is the resolution CONTEXT.md's Destructive-
   * confirmation row left to discretion: no confirmation dialog needed because nothing is ever
   * discarded either way. */
  toggleRailsImportFoilThickness: () => void;
  setBoardName: (next: string) => void;
  setFinSystem: (next: FinSystem) => void;
  setModelId: (next: string | null) => void;
  /** Which board has the screen: a number that rises by one each time another board takes it (a preset, a saved board, a
   * board file, or the board this browser kept, brought back as the page loads), and never for anything done to the same
   * board. A never-saved board has no id, so this is how the page tells one from the next. */
  boardOnScreen: number;
  /** Whether the open saved board is locked (quick 261008-lsy): while true the store refuses every
   * design change, nothing autosaves, and the top bar's Save is an Unlock button. */
  locked: boolean;
  /** Turns the open board's lock on or off in the store — bookkeeping only, after the server has
   * stored the new lock (the rack's lock row, the top bar's Unlock). Changes nothing in the design. */
  setOpenBoardLocked: (modelId: string, next: boolean) => void;
  /** Where the open saved board stands with the Community Board Shop (quick 261213-fah): draws the Shop's mark beside
   * Save and in the tab band. Null when it is not known. */
  shop: RackShopState | null;
  /** Changes the open board's Shop state in the store — bookkeeping only, after the server has stored the change (the
   * rack's Make public, premium tick and Unhide, or opening the open board again). Changes nothing in the design. */
  setOpenBoardShop: (modelId: string, next: RackShopState) => void;
  /** The Board Rack deleted this saved board: if it is the one open now, the open board becomes a never-saved one, its
   * design exactly as it was, so the next Save makes a new saved board. If another board is open, nothing changes. */
  unlinkDeletedBoard: (modelId: string) => void;
  /** The Board Rack renamed this saved board: if it is the one open now, the store's name follows, so the next autosave
   * can't write the old one back. `locked` is whether the open board is locked. If another board is open, nothing changes. */
  noteBoardRenamed: (modelId: string, name: string, locked: boolean) => void;
  /** The board open in the editor was renamed from the Board Rack: updates only the store's name
   * (no edit, no autosave, no undo step), so a locked board's name stays in step with the rack. */
  noteRenamed: (name: string) => void;
  /** Sends an edit still waiting for its autosave right now, if there is one — the rack calls it
   * just before locking the open board so the lock never strands the last edit. Signed out, or with
   * nothing waiting, it does nothing. */
  flushAutosave: () => void;
  /** Marks the store as freshly saved — called once, right after the shaper's own first manual
   * save succeeds (`save-button.tsx`'s name-prompt path, before `modelId` exists to autosave
   * against). Sets `modelId`, `boardName`, `dirty` and `saveStatus: "saved"` in one update, so the
   * nav shows "Saved" immediately rather than passing back through the plain "Save" button or an
   * untouched "idle" status. Every later save goes through `requestSave` or the autosave effect
   * instead, which manage `saveStatus` themselves. `shop` is where the new board stands with the
   * Community Board Shop, as the server answered the first save (quick 261213-fah), or null when
   * the answer had no word of it. `editedSince`: the board changed after it was sent, so it stays
   * unsaved (`dirty`) for autosave to send. */
  markSaved: (id: string, name: string, shop: RackShopState | null, editedSince: boolean) => void;
  /** The shaper's own first save of a never-saved board under `name` (quick 261008-raw): writes the
   * board to their account (`saveModel` with no id, the snapshot carrying `name` itself) and then
   * `markSaved`. The one first-save implementation shared by the top bar's Save and the tab band's
   * "Untitled". Does nothing when the board already has a home, and a second call for the same board
   * while the first is still on its way returns that same save instead of writing a second board.
   * Rejects when the save fails — the caller's dialog shows its own error. When another board has
   * taken the screen before the answer, it changes nothing and resolves. */
  saveForFirstTime: (name: string) => Promise<void>;
  /** The board on screen as `saveForFirstTime` would send it right now, its present name included (Phase 28, D-14): what
   * the full-rack window keeps as a file when it opens before a name is asked. It reads and changes nothing. */
  snapshotFields: () => DesignSnapshotFields;
  /** `boardOnScreen` as it is at the moment of asking (Phase 28): what a press that waits compares before and after the
   * wait, so nothing about the last board opens over another one. Never a draw behind. It reads and changes nothing. */
  boardOnScreenNow: () => number;
  /** VOLUME's one box, "Import Designed Board" (quick 261017-vdh, BRIEF 3b). Ticking it writes both
   * stored import flags on (the real outline AND the real rail and thickness data); unticking writes
   * both off and copies the currently effective length, width and centre thickness into the stored
   * manual fields, so the quick estimate starts from this board's own numbers. One undo step either
   * way. A board saved with the retired in-between flags reads through `deriveEffectiveVolume`, which
   * folds the rail flag into the template flag — nothing is migrated. */
  toggleImportDesignedBoard: () => void;

  // Derived values.
  /** The board's outline, wings and all (quick 261014-wii, D1). */
  outlineGeometry: OutlineGeometry;
  /** The curve the shaper drew with no wings applied — the WINGS close-up's dashed line. The same
   * object as `outlineGeometry` on a board without wings. */
  baseOutlineGeometry: OutlineGeometry;
  /** The trailing edges the wings lock to, as FINS places them (quick 261015-hz7, D1): the front
   * fins' (wing 1's lock) and a quad's rear fins' (wing 2's), each `null` when the fin setup has
   * none — a single has no front fin, and only a quad has rear fins. */
  wingFinEdges: WingFinEdges;
  /** TEMPLATE's last-edit ghost (quick 260930-lia): the outline as it was one edit ago, by the O-1
   * rule in `lib/outline-ghost.ts` — walk this session's undo history from its most recent entry
   * for the first one whose outline actually differs from what is on screen. Session-only (the
   * undo history is never saved) and never `null` on a board that has at least one real outline
   * edit behind it; `null` on a board nobody has edited yet, or once Undo has walked all the way
   * back to the start. */
  outlineGhostGeometry: OutlineGeometry | null;
  /** The board's blank fitted once (`prepareBoardBlank`) — every curve prepared a single time per
   * blank copy and rocker (R14), so sliding or fine-tuning never refits the catalogue's stations.
   * Bent to the rocker the board ordered, if any (quick 261016-mkb). Null with no blank. */
  preparedBlank: PreparedBlank | null;
  /** THE side profile (Pattern 5): the board's rocker, thickness and deck, its five station
   * numbers, and — with a blank — the blank's own silhouette, foam to come off and numbers under
   * each station. RAILS, VOLUME, the ROCKER drawing, the DATASHEET and the Summary all read this
   * one object; never re-spline its five stations for drawing or integration. */
  sideProfile: BoardSideProfile;
  /** `rails` with the three thickness stations replaced by the foil's matching stations when
   * `railsImportFoilThickness` is on (D-09) — see `deriveEffectiveRails`'s doc comment in
   * `lib/geometry/design.ts`. `railBands` below is computed from this, never from raw `rails`
   * directly, so the RAILS screen's numbers and its own thickness sliders always agree. */
  effectiveRails: RailBandSpec;
  railBands: RailBandsOutput;
  /** The stored bottom (Phase 17) — see `DesignState.bottom`. */
  bottom: BoardBottom;
  /** The board facts the bottom is read against (`designBottomBoard`, D-19, D-38): the drawn outline, its side
   * profile and the front fins exactly as FINS places them (`finPlacement`, D-03). */
  bottomBoard: BottomBoard;
  /** The bottom read against the board (`resolveBottom`): every station from the tail, a tail cut's Deepest At
   * following the front fins (D-36). */
  resolvedBottom: ResolvedBottom;
  /** The litres' own sections (`boardSections` over the very input `crossSectionVolume` integrates, the bottom
   * included), so BOTTOM's thin-rail sentence (17-09) and its ghost ring (17-10) read the sections the litres, the 3D
   * board and the CNC files read — no component builds sections of its own (the checker's W1, 2026-11-08). */
  bottomSections: BoardSection[];
  /** The litres' own section at any one station (`builtSectionAt` over the same input), for a drawn section's knife
   * edge (D-40; the code review's WR-03): the section on the screen and the printed sheet's end their foam where the
   * litres, the 3D board and the CNC files end it. Null on a bottom that cuts nothing. */
  bottomSectionAt: (station: Mm) => BoardSection | null;
  /** `effectiveRails` with each anchor's thickness lowered by the rail lift there (`railsOnTheBottom`, D-22, D-35):
   * the rail RAILS bands once a vee or a belly has lifted it. A Symmetrical rail is never lowered: it is marked from the
   * full board (quick 261226-skr, D-03). The SAME object as `effectiveRails` while no rail is lowered. RAILS-only: the litres and the headline thickness never read it. */
  railsOnBottom: RailBandSpec;
  /** `computeRailBands(railsOnBottom)` — what RAILS' plots, DATA and readout, the RAILS tile and the order form's Rail
   * Band Reference show. The SAME object as `railBands` while the bottom is flat and cuts no channel within every
   * section's reach; every concave, and a flat tail's channels, are drawn on RAILS, on View Full-Size and on the
   * order form's Rail Band Reference, as a vee board's bottom already is (the founder, 2026-11-11: "Show channels too",
   * "Always draw it"). A concave never thins the rail. VOLUME's estimator rows keep `railBands`. */
  railBandsOnBottom: RailBandsOutput;
  /**
   * The top of each RAILS section's Domed Deck Band slider, in inches of nudge (quick 261116-tqs, D-04): the nudge that puts the
   * dome at the stringer there (`railDomeNudgeTops`, from the foam's half-width at the rail anchor and the section's thickness as
   * RAILS shows it, `railsOnBottom`). The slider's low end stays -2". A stored nudge above it keeps drawing as stored.
   */
  railDomeNudgeTop: Record<RailSectionKey, number>;
  templateValues: VolumeTemplateValues;
  railValues: VolumeRailValues;
  /** `fins` unless `finsImportTemplate`, in which case boardLength/tailWidth12/tailShape come
   * from the outline — the board with every wing's corner radius at 0 (quick 261015-u8y, D2: the
   * founder, "the fin placement should be linked to the unrounded outline"). */
  effectiveFins: FinPlacementSpec;
  /** The designed outline's tail as the fin maths read it (quick 260928-p45) — the real rail FINS
   * measures each rail-referenced fin in from, with every wing's corner radius at 0 (261015-u8y,
   * D2): a fin's in-from-the-rail is measured to the sharp step, not to the drawn rounded rail.
   * `null` when `finsImportTemplate` is unticked, which keeps the standalone calculator on the
   * generic tail curve. */
  finImportedTail: ImportedFinTail | null;
  finPlacement: FinPlacementResult;
  /** The designed outline's tail, in `tailOutlineHalfPoints`' own shape, for the fin viewer to
   * draw behind the fin marks — cut from the real, rounded board (261015-u8y, D4: "keep the
   * rounded corners on the FINS drawing."). On a board without rounded wings it is the same tail
   * as `finImportedTail`; with them the two differ only around a rounded corner. `null` when not
   * importing. */
  finTailOutline: FinTailOutline | null;
  /** `volume` with length/width/centerThickness overridden per the import toggles — the derived-
   * value equivalent of the prototype's `syncFromTemplate`. */
  effectiveVolume: VolumeSpec;
  volumeResult: VolumeResult;
  /** The accurate cross-section litres figure (CONTEXT.md D-13) — real cross-sections taken along
   * the designed board's own length using `sideProfile`'s thickness and `effectiveRails`, integrated with
   * Simpson's rule. Computed unconditionally (not just when importing), so `quotedVolumeLitres`
   * can switch to it instantly the moment the import toggles come back on. */
  crossSectionVolume: CrossSectionVolumeResult;
  /** The one litres figure every screen quotes (D-13/`deriveQuotedVolumeLitres` in
   * `lib/geometry/design.ts`): `crossSectionVolume`'s figure while importing the drawn template,
   * `volumeResult`'s estimator figure while the Volume screen is a standalone quick estimator. */
  quotedVolumeLitres: Litres;
  /** The litres before the bottom (Phase 17, D-34, DATA's first line): `quotedVolumeLitres`' own rule with no bottom.
   * The same figure as `quotedVolumeLitres` while the bottom cuts nothing. */
  quotedVolumeLitresBeforeBottom: Litres;
}

const DesignContext = createContext<DesignContextValue | null>(null);

/** How long the autosave effect waits before its next attempt is scheduled, given how many times
 * in a row the save just before it failed. Zero failures is exactly `AUTOSAVE_DEBOUNCE_MS`
 * (D-08's normal debounce, unchanged); each further consecutive failure doubles the wait, capped
 * at `AUTOSAVE_MAX_RETRY_DELAY_MS` — a persistently failing save (backend outage, an
 * expired/invalid session) settles into a slow, bounded background retry instead of hammering the
 * server every debounce tick forever. A local helper rather than an addition to
 * `lib/models/autosave.ts`: it only changes the timer's delay, not `decideAutosave`'s save/wait/
 * idle decision, so the pure module and its tests are untouched by this. */
const AUTOSAVE_MAX_RETRY_DELAY_MS = 30_000;
function autosaveDelayFor(consecutiveFailures: number): number {
  if (consecutiveFailures <= 0) return AUTOSAVE_DEBOUNCE_MS;
  return Math.min(AUTOSAVE_DEBOUNCE_MS * 2 ** consecutiveFailures, AUTOSAVE_MAX_RETRY_DELAY_MS);
}

export function DesignProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<DesignState>(DEFAULT_DESIGN_STATE);
  // Clerk's own loading state reads as `isSignedIn === undefined`; treated as "not signed in"
  // here, same as `decideAutosave` treats any non-true value — there is nothing to autosave to
  // until Clerk has actually confirmed a session.
  // `userId` is undefined while Clerk loads, null signed out and the account's id signed in — read
  // only by the open board's owner rule below (quick 261019-ep5).
  const { isSignedIn, userId } = useAuth();
  // The community provider sits above this one (app/layout.tsx). The server refusing a first save for want of a display
  // name opens its Pick a display name box (quick 261215-s5k).
  const { askForDisplayName } = useCommunity();
  // Phase 28: where a first save refused for room asks for its window. The store hands over what the server answered
  // and changes nothing of its own.
  const { showLimit } = useBoardLimit();
  // Whether a saveModel call for this board is currently in flight — local to the provider
  // rather than a DesignState field, because no screen ever reads it directly; only the autosave
  // effect and performSave below need it, to satisfy decideAutosave's "never two concurrent
  // writes to one row" rule (D-08) and to re-check after a save settles whether another edit
  // arrived while it was in flight.
  const [saveInFlight, setSaveInFlight] = useState(false);
  const [, startSaveTransition] = useTransition();
  // Consecutive save failures for the board currently open — reset the moment a save actually
  // lands, and fed into the autosave timer's delay (see autosaveDelayFor below) so a persistent
  // failure (a backend outage, an expired session that keeps rejecting) backs off instead of
  // retrying every AUTOSAVE_DEBOUNCE_MS forever. The nav's "Not saved" state is still a one-click
  // instant retry (`requestSave`, which never goes through this timer) the whole time.
  const consecutiveFailuresRef = useRef(0);

  // This session's undo/redo stacks (see lib/design-history.ts's own doc comment for the rules
  // themselves — this provider only supplies the WHEN). Session-only and per-board: never written
  // to Postgres, never kept in the browser's copy of the open board either (quick 261019-ep5), and
  // cleared by applyPreset/applyModel below whenever the board itself changes.
  const [history, setHistory] = useState<DesignHistory<DesignHistorySnapshot>>(emptyHistory);

  // D-19: the gear menu's tip defaults, live. While the board is unstarted its foil's two tips ARE
  // these (the derived `foil` below); the first edit bakes them in through `startedFrom`. The ref
  // is what every mutator's updater reads, kept current after each commit so a handler always bakes
  // the tips the screen is showing.
  const { defaults: fitDefaults } = useFitDefaults();
  const liveNoseTip = fitDefaults.noseTipThickness;
  const liveTailTip = fitDefaults.tailTipThickness;
  const liveTipsRef = useRef<LiveTips>({ noseTip: liveNoseTip, tailTip: liveTailTip });
  useEffect(() => {
    liveTipsRef.current = { noseTip: liveNoseTip, tailTip: liveTailTip };
  }, [liveNoseTip, liveTailTip]);

  // The open board's lock, read through a ref because the keyboard listener and a drag's pointer
  // handlers can run a closure bound before the lock changed. It is set synchronously wherever the
  // lock changes and backed by an effect that copies state.locked into it after each commit.
  const lockedRef = useRef(false);
  useEffect(() => {
    lockedRef.current = state.locked;
  }, [state.locked]);

  // The open board kept in this browser (quick 261019-ep5, lib/models/open-board.ts). These three
  // sit up here because applyPreset and applyModel below use them.
  // The account the open saved board belongs to, or null when there is none (or it is not known yet).
  const openBoardOwnerRef = useRef<string | null>(null);
  // The newest copy of the board not yet written to the browser (it waits a moment after each change).
  const openBoardPendingRef = useRef<string | null>(null);
  // True once the one-time read-back after the page wakes has run, or a board was opened on purpose first.
  const openBoardRestoredRef = useRef(false);

  // Which board has the screen: it counts up each time a different board replaces the one on it (a preset, a saved
  // board, a board file, the board brought back on load), never for an edit, a rename, Undo, a lock or a Shop change.
  // A board has no id before its first save, so this is how that save knows its answer is still about the board shown.
  // The ref is what a late answer reads; the state is the same number for the page to draw from (Phase 28), raised in the
  // same four places, so the Save button can tell which board it is waiting about.
  const boardOnScreenRef = useRef(0);
  const [boardOnScreen, setBoardOnScreen] = useState(0);

  // The saved board open right now, kept current after every commit. An answer that arrives late (a save, the rack's
  // lock or Shop change, the top bar's Unlock) names its board, and changes nothing unless that board is this one.
  const openModelIdRef = useRef(state.modelId);
  useEffect(() => {
    openModelIdRef.current = state.modelId;
  });

  // Phase 12 (D-01, D-04): the gear menu's Deck Skin and Tip Style, live, kept current the same
  // way. A board's FIRST pick bakes these into its blank; from then on the board keeps its own cut.
  const liveDeckSkin = fitDefaults.deckSkin;
  const liveTipStyle = fitDefaults.tipStyle;
  const liveCutRef = useRef<LiveCut>({ deckSkin: liveDeckSkin, tipStyle: liveTipStyle });
  useEffect(() => {
    liveCutRef.current = { deckSkin: liveDeckSkin, tipStyle: liveTipStyle };
  }, [liveDeckSkin, liveTipStyle]);

  // The board's foil as every consumer sees it: the stored foil once the board is started, and —
  // for a new board nobody has touched — the stored foil with the live tip defaults (D-19). Read
  // this, never `state.foil`, anywhere a foil leaves the store (context value, side profile, undo
  // snapshot, save snapshot).
  const foil: FoilSpec = useMemo(
    () => (state.boardStarted ? state.foil : { ...state.foil, noseTip: liveNoseTip, tailTip: liveTailTip }),
    [state.boardStarted, state.foil, liveNoseTip, liveTailTip],
  );

  // Deliberately NOT listing state.boardName — see DesignHistorySnapshot's own doc comment above
  // for why that omission is structural rather than a special case.
  const historySnapshot: DesignHistorySnapshot = useMemo(
    () => ({
      outline: state.outline,
      rocker: state.rocker,
      foil,
      rails: state.rails,
      fins: state.fins,
      volume: state.volume,
      finsImportTemplate: state.finsImportTemplate,
      railsImportFoilThickness: state.railsImportFoilThickness,
      finSystem: state.finSystem,
      blank: state.blank,
      bottom: state.bottom,
    }),
    [
      state.outline,
      state.rocker,
      foil,
      state.rails,
      state.fins,
      state.volume,
      state.finsImportTemplate,
      state.railsImportFoilThickness,
      state.finSystem,
      state.blank,
      state.bottom,
    ],
  );

  // undefined: no edit is currently pending. null: a pending edit that must never fold with the
  // next one (a discrete toggle flip). A string: the coalescing key a real mutator just noted.
  // Set by each mutator's noteEdit call below, read and cleared by the recording effect that
  // follows historySnapshot's own identity.
  const pendingEditKeyRef = useRef<string | null | undefined>(undefined);

  // This effect's OWN copy of "what the snapshot looked like last time", independent of
  // designSnapshotFieldsRef above (which exists for an unrelated reason — the save path) — so
  // this effect never depends on where that other one happens to sit in the file.
  const historyPrevSnapshotRef = useRef(historySnapshot);

  // THE WHOLE SAFETY ARGUMENT FOR WHERE A HISTORY PUSH HAPPENS. A push cannot live inside a
  // setState updater: updaters must stay pure, and React's StrictMode deliberately runs them
  // TWICE (this repo's own npm run test:e2e:prod exists to catch exactly what StrictMode would
  // otherwise hide). So instead: each mutator below sets a plain ref in its own event handler —
  // outside any updater — naming what it touched, and this one effect, which reruns only when
  // historySnapshot's own identity changes, is the sole place that actually calls setHistory.
  //
  // On mount the two refs are identical (both start as the same historySnapshot), so StrictMode's
  // double invocation of this effect records nothing on either pass — there is no "before" that
  // differs from "after" yet. And applying an undo/redo sets no pending key (see undoEdit/redoEdit
  // below), which is exactly why undoing a step never records itself as a new one: this effect
  // sees a changed snapshot with nothing pending, and skips.
  //
  // The reference check (`before === historySnapshot`) alone is not enough: `historySnapshot`
  // recomputes to a NEW object whenever its own dependencies (state.outline, state.rails, ...)
  // change reference — which every mutator's `{ ...prev.X, ...patch }` spread does unconditionally,
  // even when `patch` carries the exact values already there. A typed measurement field commits on
  // every blur regardless of whether its text actually changed (`MeasureField`'s own `commit` calls
  // `onCommit` whenever the parse succeeds, not only when the parsed value differs) — so a shaper
  // who taps into a box and taps back out without changing a digit would otherwise spend a real
  // undo step reverting NOTHING VISIBLE, silently pushing the edit they actually care about one
  // press further away. The JSON comparison below is the deliberately blunt fix: cheap at this
  // scale (a handful of small objects, computed once per committed edit, never per keystroke), and
  // it is what "ONE accidental movement is ONE step back" actually requires at its zero-movement
  // edge — no visible change, no step, full stop.
  useEffect(() => {
    const before = historyPrevSnapshotRef.current;
    historyPrevSnapshotRef.current = historySnapshot;
    const pendingKey = pendingEditKeyRef.current;
    pendingEditKeyRef.current = undefined;
    if (pendingKey === undefined || before === historySnapshot) return;
    if (sameHistorySnapshot(before, historySnapshot)) return;
    setHistory((prev) => recordEdit(prev, before, pendingKey, Date.now()));
  }, [historySnapshot]);

  // The hold (quick 261114-vwy, the founder's ruling of 2026-11-14 on the to-do of 2026-10-02): a
  // slider's dot pressed or a drag point grabbed opens one, its release closes it, and between the two
  // the history folds every change into one step with no clock (`beginHold`/`endHold` in
  // lib/design-history.ts) while TEMPLATE's ghost stays pinned to the shape at the press (below). The
  // controls report through `EditHoldContext` — the shared Slider and the two viewers that drag — and
  // the window listeners here are the backstop that makes "never a stuck ghost" true: a press that
  // never moved the value (Base UI commits nothing for it), a cancelled touch, a window that loses the
  // pointer, or a screen left mid-drag all end in a pointer coming up or the window blurring, and
  // `endHold` with nothing held is the same history object, so React bails out of the setState.
  //
  // `endHold` compares the board now (the last committed snapshot) with the board at the press: equal,
  // and the hold recorded nothing. Both setters are functional updates, so a change still on its way
  // through the recording effect lands in the right order against them.
  const beginEditHold = useCallback(() => setHistory((prev) => beginHold(prev)), []);
  const endEditHold = useCallback(
    () => setHistory((prev) => endHold(prev, historyPrevSnapshotRef.current, sameHistorySnapshot)),
    [],
  );
  useEffect(() => {
    window.addEventListener("pointerup", endEditHold);
    window.addEventListener("pointercancel", endEditHold);
    window.addEventListener("blur", endEditHold);
    return () => {
      window.removeEventListener("pointerup", endEditHold);
      window.removeEventListener("pointercancel", endEditHold);
      window.removeEventListener("blur", endEditHold);
    };
  }, [endEditHold]);
  const editHold: EditHold = useMemo(
    () => ({ beginHold: beginEditHold, endHold: endEditHold }),
    [beginEditHold, endEditHold],
  );

  /** Called as the FIRST statement of every design mutator, before its own setState — records
   * what this edit should be filed under (or null for a discrete flip that must never coalesce
   * with anything, including another flip of the same toggle). The effect above reads and clears
   * this once the resulting state change actually commits. */
  function noteEdit(key: string | null) {
    pendingEditKeyRef.current = key;
  }

  /** The coalescing key suffix for a patch-shaped mutator: which fields it touched, not what they
   * changed to — so a wide-page drag on the same field keeps its own key stable no matter the
   * intermediate values, and two different fields never share one by accident. */
  function patchKey(patch: object): string {
    return Object.keys(patch).sort().join(",");
  }

  // The lock is the store's own guard (quick 261008-lsy): every edit below starts with
  // `if (lockedRef.current) return;`, before it records an undo step or touches state. The greyed
  // controls are what a shaper sees; this is what makes the lock true — a drag, a keyboard shortcut or
  // a stale closure that slips past a disabled control still cannot change a locked board. The one
  // exception is applyPreset, which starts a NEW board and leaves the locked one untouched in the rack.
  const updateOutline = (patch: Partial<OutlineSpec>) => {
    if (lockedRef.current) return;
    noteEdit(`outline:${patchKey(patch)}`);
    setState((prev) => ({ ...startedFrom(prev, liveTipsRef.current), outline: { ...prev.outline, ...patch }, boardStarted: true, dirty: true }));
  };

  const updateRocker = (patch: Partial<FiveStationRocker>) => {
    if (lockedRef.current) return;
    noteEdit(`rocker:${patchKey(patch)}`);
    setState((prev) => ({ ...startedFrom(prev, liveTipsRef.current), rocker: { ...prev.rocker, ...patch }, boardStarted: true, dirty: true }));
  };

  const updateFoil = (patch: Partial<FoilSpec>) => {
    if (lockedRef.current) return;
    noteEdit(`foil:${patchKey(patch)}`);
    setState((current) => {
      const prev = startedFrom(current, liveTipsRef.current);
      return { ...prev, foil: { ...prev.foil, ...patch }, boardStarted: true, dirty: true };
    });
  };

  // A preset is a complete spec, not a patch (see BoardPreset's own doc comment) — every field
  // not supplied by the preset resets to DEFAULT_DESIGN_STATE's value rather than carrying over
  // from whatever board was there before, so "Discard & Start New" produces a genuinely fresh
  // board (WR-01). Since Phase 11 (D-03) a preset opens sitting in its blank: the fields come from
  // ONE pure mapping, `presetDesignFields` (lib/blanks/preset-blanks.ts) — the blank's own copy of
  // its catalogue rows at the preset's placement with zero fine-tunes, the preset's centre and tips,
  // and the default hand-set rocker (unread while the blank is picked). The preset card's numbers
  // (`presetSummary`) read the same mapping, so the card and the board it opens always agree. The
  // preset's own tips are set here, so a preset board never follows the live tip defaults (D-19).
  const applyPreset = (preset: BoardPreset) => {
    // The history belongs to the board that is open, not to the session. Carrying it across a
    // board swap would let Cmd+Z drag a piece of the board just closed into the board just
    // opened — so both the pending-edit ref and the stacks themselves reset here, right beside
    // the state replacement they belong with.
    pendingEditKeyRef.current = undefined;
    setHistory(emptyHistory());
    // A new board is never locked (and its state comes from DEFAULT_DESIGN_STATE, locked: false).
    lockedRef.current = false;
    // A new board replaces the one kept in the browser at once (quick 261019-ep5), so nothing stale
    // can come back if the page dies before the next write, and the one-time read-back can never
    // overwrite a board opened on purpose.
    openBoardOwnerRef.current = null;
    openBoardPendingRef.current = null;
    openBoardRestoredRef.current = true;
    boardOnScreenRef.current += 1;
    setBoardOnScreen(boardOnScreenRef.current);
    clearOpenBoardCopy();
    // The photo traced on TEMPLATE belongs to the board it was traced on, so it goes with that board (Phase 23, D-16).
    dropTemplatePhoto();
    // Every preset opens flat (D-04): its bottom is DEFAULT_BOTTOM, never anything a preset could carry.
    setState(() => ({ ...DEFAULT_DESIGN_STATE, ...presetDesignFields(preset), bottom: DEFAULT_BOTTOM, boardStarted: true, dirty: true }));
  };

  // The one place `dirty` deliberately does NOT follow `boardStarted`: opening a saved board
  // sets boardStarted true (a board is in progress) but leaves dirty at DEFAULT_DESIGN_STATE's
  // false, because the store now matches the row exactly (D-09) — there is nothing to autosave
  // until the shaper changes something.
  const applyModel = (id: string, snapshot: DesignSnapshotFields, locked: boolean, shop: RackShopState) => {
    // A fresh row has no save-failure history of its own — carrying over a backoff earned by
    // whatever board was open before would slow its first autosave for no reason.
    consecutiveFailuresRef.current = 0;
    // Same reasoning as applyPreset above: the undo history belongs to the board on screen, and
    // opening a different saved board is exactly the moment it must not survive.
    pendingEditKeyRef.current = undefined;
    setHistory(emptyHistory());
    lockedRef.current = locked;
    // Same as applyPreset: the board opened from the rack replaces the kept one at once (quick
    // 261019-ep5). Its owner is the account signed in now (none on the signed-out practice rack) —
    // set here rather than left to the owner effect, because re-opening the board already open
    // changes no state that effect follows.
    openBoardOwnerRef.current = typeof userId === "string" ? userId : null;
    openBoardPendingRef.current = null;
    openBoardRestoredRef.current = true;
    boardOnScreenRef.current += 1;
    setBoardOnScreen(boardOnScreenRef.current);
    clearOpenBoardCopy();
    // Same as applyPreset: a traced photo never follows the shaper to another board, the same board opened again included.
    dropTemplatePhoto();
    setState(() => ({
      ...DEFAULT_DESIGN_STATE,
      outline: snapshot.outline,
      rocker: snapshot.rocker,
      foil: snapshot.foil,
      rails: snapshot.rails,
      fins: snapshot.fins,
      // A saved board opens with its own bottom, or flat when it was saved without one — every board
      // saved before BOTTOM, and any board never touched there (17-12, D-24). Nothing is rewritten.
      bottom: snapshot.bottom ?? DEFAULT_BOTTOM,
      volume: snapshot.volume,
      finsImportTemplate: snapshot.finsImportTemplate,
      railsImportFoilThickness: snapshot.railsImportFoilThickness,
      boardName: snapshot.boardName,
      finSystem: snapshot.finSystem,
      blank: snapshot.blank,
      modelId: id,
      boardStarted: true,
      locked,
      shop,
    }));
  };

  // Quick 261103-k8o (2026-11-03, PC8): a board opened from a file — Open a board file… on the home
  // page — is a NEW board, never a saved one under a made-up id: no saved home (`modelId: null`), never
  // locked, started, and marked unsaved so Save puts it on the account through `saveForFirstTime`, like
  // any new board. The file's board is spread over the defaults, the way the kept board's read-back is,
  // so a field a saved board gains later can't be missed. It makes applyPreset's resets (the undo
  // history and the kept browser copy, replaced at once) and applyModel's failure-count reset; the
  // copy's own write then carries it as an unsaved board (lib/models/open-board.ts). Like applyPreset
  // it starts a new board, so it never checks the lock, and the file's own tips are kept.
  const applyBoardFile = (snapshot: DesignSnapshotFields, startedFrom: { id: string; name: string } | null = null) => {
    consecutiveFailuresRef.current = 0;
    pendingEditKeyRef.current = undefined;
    setHistory(emptyHistory());
    lockedRef.current = false;
    openBoardOwnerRef.current = null;
    openBoardPendingRef.current = null;
    openBoardRestoredRef.current = true;
    boardOnScreenRef.current += 1;
    setBoardOnScreen(boardOnScreenRef.current);
    clearOpenBoardCopy();
    // A traced photo is dropped here too; a board file never carries one.
    dropTemplatePhoto();
    setState(() => ({
      ...DEFAULT_DESIGN_STATE,
      ...snapshot,
      modelId: null,
      locked: false,
      boardStarted: true,
      dirty: true,
      startedFromBoard: startedFrom === null ? null : { id: startedFrom.id, name: startedFrom.name },
    }));
  };

  const updateRailSection = (key: RailSectionKey, patch: Partial<RailSectionSpec>) => {
    if (lockedRef.current) return;
    noteEdit(`rails:${key}:${patchKey(patch)}`);
    setState((prev) => ({
      ...startedFrom(prev, liveTipsRef.current),
      rails: {
        ...prev.rails,
        [key]: { ...prev.rails[key], ...patch },
        // The tail's Symmetrical and Hard Edge can never both be on (fast task 190, R21 — the founder:
        // "tail sym and hard edge cannot both be selected"; a hard edge has no tucks to mirror): turning
        // Symmetrical on turns Hard Edge off, in the same step.
        ...(key === "tail" && patch.symmetrical === true ? { tailHardEdge: false } : {}),
      },
      boardStarted: true,
      dirty: true,
    }));
  };

  // A discrete switch, not a slider — noteEdit(null) so flipping it twice is always two steps,
  // never folded into one the way a drag would be.
  const toggleTailHardEdge = () => {
    if (lockedRef.current) return;
    noteEdit(null);
    setState((prev) => {
      const on = !prev.rails.tailHardEdge;
      return {
        ...startedFrom(prev, liveTipsRef.current),
        rails: {
          ...prev.rails,
          tailHardEdge: on,
          // The other half of R21 (see updateRailSection): Hard Edge coming on turns the tail's
          // Symmetrical off, in the same step.
          ...(on && prev.rails.tail.symmetrical ? { tail: { ...prev.rails.tail, symmetrical: false } } : {}),
        },
        boardStarted: true,
        dirty: true,
      };
    });
  };

  // The tail's two hard-edge settings (Phase 16, D-20 the founder 2026-11-03, D-30 2026-11-04): Hard Edge Blends
  // From, where the edge starts blending, and Hard Edge Ends At, where the rail has fully blended into the
  // centre's tucked rail. Sliders, so each has its own noteEdit key and one drag is one undo step, like a nudge.
  // Only these sliders write them: ticking Hard Edge off, Symmetrical turning Hard Edge off and opening a board
  // all leave them alone, so off-then-on shows the same values; only Reset Advanced Settings deletes them. The
  // RAILS sliders' coupled ranges keep the pair 2" apart; the readers forgive a pair that is not. RAILS and the
  // 3D page read and write these same two values, so moving either moves the other.
  const setTailHardEdgeBlendsFrom = (value: Mm) => {
    if (lockedRef.current) return;
    noteEdit("rails:tail:hardEdgeBlendsFrom");
    setState((prev) => ({
      ...startedFrom(prev, liveTipsRef.current),
      rails: { ...prev.rails, tailHardEdgeBlendsFrom: value },
      boardStarted: true,
      dirty: true,
    }));
  };

  const setTailHardEdgeEndsAt = (value: Mm) => {
    if (lockedRef.current) return;
    noteEdit("rails:tail:hardEdgeEndsAt");
    setState((prev) => ({
      ...startedFrom(prev, liveTipsRef.current),
      rails: { ...prev.rails, tailHardEdgeEndsAt: value },
      boardStarted: true,
      dirty: true,
    }));
  };

  // The nose's two blend settings (quick 261127-kkw, the founder 2026-11-27: "I think we need to add a center to
  // nose rail blend control like we did for the tail"): Nose Rail Blends From and Nose Rail Ends At, in millimetres
  // from the nose tip. The tail's two setters' twins: each has its own noteEdit key, so one drag is one undo step;
  // only these sliders write them, and only the Nose Rail card's Reset Advanced Settings deletes them. RAILS and the
  // 3D page read and write these same two values.
  const setNoseRailBlendsFrom = (value: Mm) => {
    if (lockedRef.current) return;
    noteEdit("rails:nose:railBlendsFrom");
    setState((prev) => ({
      ...startedFrom(prev, liveTipsRef.current),
      rails: { ...prev.rails, noseRailBlendsFrom: value },
      boardStarted: true,
      dirty: true,
    }));
  };

  const setNoseRailEndsAt = (value: Mm) => {
    if (lockedRef.current) return;
    noteEdit("rails:nose:railEndsAt");
    setState((prev) => ({
      ...startedFrom(prev, liveTipsRef.current),
      rails: { ...prev.rails, noseRailEndsAt: value },
      boardStarted: true,
      dirty: true,
    }));
  };

  // One rail mark's nudge (quick 261102-gec plan 02, PC19, 2026-11-02). Its own action rather than
  // updateRailSection({ nudges }) because that would key every nudge slider "nudges" — a Deck Mark 1 drag
  // and a Bottom Tuck 3 drag folded into one undo step. Here each mark keeps its own key, so a drag on one
  // slider is one step and a drag on the next is another.
  // The rail's nudges are rebuilt through `railNudgesOf` first (plan 04, PC29, 2026-11-02): exactly the six
  // keys, a missing one as 0. So a board that was in memory before the Domed Deck Band nudge existed gains
  // the dome key on its first nudge, and never carries a retired Deck Mark 2 or Bottom Tuck 2 amount (R17)
  // into a save.
  const updateRailNudge = (key: RailSectionKey, nudgeKey: RailNudgeKey, value: Mm) => {
    if (lockedRef.current) return;
    noteEdit(`rails:${key}:nudge:${nudgeKey}`);
    setState((prev) => ({
      ...startedFrom(prev, liveTipsRef.current),
      rails: {
        ...prev.rails,
        [key]: { ...prev.rails[key], nudges: { ...railNudgesOf(prev.rails[key].nudges), [nudgeKey]: value } },
      },
      boardStarted: true,
      dirty: true,
    }));
  };

  // Reset Advanced Settings (PC20): every nudge back to 0 — the Domed Deck Band's with the rest (plan 04,
  // R18) — the scale back to its default, Single Tuck off, Sharp Bottom Tuck off (plan 05, R22: through
  // `defaultRailAdvanced`, no logic of its own here) and, on the tail, Hard Edge back on (the founder's
  // rule) and Tail Rail Blends From and Ends At back to 12" and the board's centre by deleting `tailHardEdgeBlendsFrom` and
  // `tailHardEdgeEndsAt` (Phase 16, D-20/D-30: a board without them reads the defaults); on the nose, Nose Rail
  // Blends From and Ends At back the same way, by deleting `noseRailBlendsFrom` and `noseRailEndsAt` (quick
  // 261127-kkw) — all in one setState, so it is ONE undo step. A discrete action like
  // toggleTailHardEdge, hence noteEdit(null).
  const resetRailAdvanced = (key: RailSectionKey) => {
    if (lockedRef.current) return;
    noteEdit(null);
    setState((prev) => {
      // On the tail the rails are rebuilt without the tail's two keys, on the nose without the nose's two
      // (destructured out, never set to undefined); neither card's Reset touches the other card's pair, and the
      // centre's Reset keeps the rails exactly as they were.
      const { tailHardEdgeBlendsFrom: _from, tailHardEdgeEndsAt: _endsAt, ...railsWithoutBlend } = prev.rails;
      void _from;
      void _endsAt;
      const { noseRailBlendsFrom: _noseFrom, noseRailEndsAt: _noseEndsAt, ...railsWithoutNoseBlend } = prev.rails;
      void _noseFrom;
      void _noseEndsAt;
      const baseRails: RailBandSpec =
        key === "tail" ? railsWithoutBlend : key === "nose" ? railsWithoutNoseBlend : prev.rails;
      return {
        ...startedFrom(prev, liveTipsRef.current),
        rails: {
          ...baseRails,
          // On the tail, Hard Edge comes back on, so Symmetrical goes off with it (R21, fast task 190) —
          // the one setting outside Advanced that Reset touches, because the two can never both be on.
          [key]: {
            ...prev.rails[key],
            ...defaultRailAdvanced(key),
            ...(key === "tail" && DEFAULT_RAIL_BAND_SPEC.tailHardEdge ? { symmetrical: false } : {}),
          },
          ...(key === "tail" ? { tailHardEdge: DEFAULT_RAIL_BAND_SPEC.tailHardEdge } : {}),
        },
        boardStarted: true,
        dirty: true,
      };
    });
  };

  const updateFins = (patch: Partial<FinPlacementSpec>) => {
    if (lockedRef.current) return;
    noteEdit(`fins:${patchKey(patch)}`);
    setState((prev) => ({ ...startedFrom(prev, liveTipsRef.current), fins: { ...prev.fins, ...patch }, boardStarted: true, dirty: true }));
  };

  const updateVolume = (patch: Partial<VolumeSpec>) => {
    if (lockedRef.current) return;
    noteEdit(`volume:${patchKey(patch)}`);
    setState((prev) => ({ ...startedFrom(prev, liveTipsRef.current), volume: { ...prev.volume, ...patch }, boardStarted: true, dirty: true }));
  };

  // A discrete switch — see toggleTailHardEdge's comment above for why noteEdit(null).
  const setFinsImportTemplate = (next: boolean) => {
    if (lockedRef.current) return;
    noteEdit(null);
    setState((prev) => ({ ...startedFrom(prev, liveTipsRef.current), finsImportTemplate: next, boardStarted: true, dirty: true }));
  };

  // A plain flip, mirroring setFinsImportTemplate exactly. Copies nothing into or out of
  // `rails.*.boardThickness` — those three values are written only by updateRailSection (the
  // RAILS sliders), so a shaper's hand-typed thickness survives untouched across any number of
  // link flips (D-09/D-10). See DesignContextValue.toggleRailsImportFoilThickness's doc comment.
  // A discrete switch — see toggleTailHardEdge's comment above for why noteEdit(null).
  const toggleRailsImportFoilThickness = () => {
    if (lockedRef.current) return;
    noteEdit(null);
    setState((prev) => ({ ...startedFrom(prev, liveTipsRef.current), railsImportFoilThickness: !prev.railsImportFoilThickness, boardStarted: true, dirty: true }));
  };

  // No noteEdit call: boardName is deliberately absent from historySnapshot (see
  // DesignHistorySnapshot's doc comment), so recording a pending key here would do nothing but
  // confuse the next real edit's coalescing — do not "fix" this by adding one.
  const setBoardName = (next: string) => {
    if (lockedRef.current) return;
    setState((prev) => ({ ...startedFrom(prev, liveTipsRef.current), boardName: next, boardStarted: true, dirty: true }));
  };

  // A discrete switch — see toggleTailHardEdge's comment above for why noteEdit(null).
  const setFinSystem = (next: FinSystem) => {
    if (lockedRef.current) return;
    noteEdit(null);
    setState((prev) => ({ ...startedFrom(prev, liveTipsRef.current), finSystem: next, boardStarted: true, dirty: true }));
  };

  // Not a design-mutating action — pointing the store at a different (or no) saved row doesn't
  // change the board itself, so this deliberately does NOT set boardStarted, and does NOT
  // noteEdit: it never changes historySnapshot's fields either. A board with no saved row has no Shop state either (quick
  // 261213-fah): the rack deleting the open board takes its Shop's mark away with it.
  const setModelId = (next: string | null) =>
    setState((prev) => ({ ...prev, modelId: next, shop: next === null ? null : prev.shop }));

  // The open board's lock turned on or off (quick 261008-lsy). Bookkeeping like setModelId: no
  // noteEdit, no startedFrom, no dirty — locking a board is not a design change. The ref is set
  // first so a keyboard shortcut or a drag handler bound a moment ago already sees the new lock. The caller names the
  // board: its answer may arrive after another one was opened, which it must not touch.
  const setOpenBoardLocked = (modelId: string, next: boolean) => {
    if (openModelIdRef.current !== modelId) return;
    lockedRef.current = next;
    setState((prev) => ({ ...prev, locked: next }));
  };

  // The open board's Shop state changed (quick 261213-fah): the rack's Make public, premium tick or Unhide landed on the
  // board open in the editor, or the open board was opened again from the rack. Bookkeeping after the server stored the
  // change, like setOpenBoardLocked: no noteEdit, no startedFrom, no dirty — it only moves the Shop's mark. It names
  // its board the same way.
  const setOpenBoardShop = (modelId: string, next: RackShopState) => {
    if (openModelIdRef.current !== modelId) return;
    setState((prev) => ({ ...prev, shop: next }));
  };

  // The board open in the editor was renamed from the Board Rack while it is locked (quick
  // 261008-lsy). Bookkeeping only — no dirty, no undo step — so the store never holds a stale name
  // that the first save after Unlock would write back over the rename.
  const noteRenamed = (name: string) => setState((prev) => ({ ...prev, boardName: name }));

  // The Board Rack's Delete and Rename, once the server has answered (Phase 28). Each names its board, like the two
  // setters above, because the shaper may have opened another one since: a late Delete must never unlink the board now
  // open, whose next Save would then make a second copy of it, and a late Rename must never name it.
  const unlinkDeletedBoard = (modelId: string) => {
    if (openModelIdRef.current !== modelId) return;
    setModelId(null);
  };
  // A locked board refuses design changes, so its name is kept in step without one.
  const noteBoardRenamed = (modelId: string, name: string, locked: boolean) => {
    if (openModelIdRef.current !== modelId) return;
    if (locked) noteRenamed(name);
    else setBoardName(name);
  };

  // The shaper's own first, deliberate save (D-08's "only does real work the first time") —
  // there was no modelId for the autosave effect to target until this moment, so it cannot have
  // run performSave/requestSave itself. Setting saveStatus "saved" here, not just modelId, is
  // what lets the nav show "Saved" on the very next render instead of falling back through the
  // plain "Save" button (modelId was null) or an unset "idle" status. No noteEdit call: bookkeeping
  // (modelId, boardName, saveStatus), not a design change. A save does start the board, though
  // (D-19): an untouched board saved with the live tip defaults keeps those tips from here on —
  // `startedFrom` bakes exactly the tips the saved snapshot carried, so the undo snapshot's values
  // do not change and no step is recorded. `shop` is the server's own answer (quick 261213-fah): whether the new board
  // joined the Community Board Shop, decided there from the session's premium mark (D-02, D-03, D-20) — never guessed here.
  // `editedSince` is true when the board changed after it was sent: it stays unsaved, so autosave sends the change.
  const markSaved = (id: string, name: string, shop: RackShopState | null, editedSince: boolean) =>
    setState((prev) => ({
      ...startedFrom(prev, liveTipsRef.current),
      modelId: id,
      boardName: name,
      boardStarted: true,
      dirty: editedSince,
      saveStatus: "saved",
      shop,
    }));

  // Wings (quick 261014-wii, P2): a wing locked to the front fin is placed where the store reads
  // the outline, never written back by an effect. `resolvedOutline` is the SAME object as
  // `state.outline` whenever nothing moves. Quick 261015-hz7 (D2, D3): the same resolution keeps
  // every wing under the top and wing 2 behind wing 1, so a sidebar or grab-point write — which
  // always writes the list as shown — stores a wing 2 where it was pushed.
  //
  // Quick 261113-si7 (the founder's 4'0"–12'0" and 31" rulings, calls 2 and 3): the same place holds a
  // board's Width and Offset to its length. A board 28" wide that is then shortened under 7'0" reads,
  // draws and saves 25"; one shortened under 4'8" has its Offset held to where the wide point can
  // really go. What was stored is kept in `state.outline`, so lengthening the board again brings the
  // wider Width back until the Width slider itself is moved. The SAME object comes back for every
  // board inside the old sizes (`holdOutlineToLength`), so none of them moves.
  const resolvedOutline = useMemo(
    () => resolveWingStations(holdOutlineToLength(state.outline), state.fins, state.finsImportTemplate).outline,
    [state.outline, state.fins, state.finsImportTemplate],
  );
  const outlineGeometry = useMemo(() => buildOutline(resolvedOutline), [resolvedOutline]);
  // The curve with no wings, for the WINGS close-up's dashed line — today's geometry itself when
  // the board has none.
  const baseOutlineGeometry = useMemo(
    () => (resolvedOutline.wings?.length ? buildOutline(outlineWithoutWings(resolvedOutline)) : outlineGeometry),
    [resolvedOutline, outlineGeometry],
  );
  // What the fins read (quick 261015-u8y, 2026-10-15, D2, D3): the same board with every wing's
  // corner radius at 0. The founder: "I think the fin placement should be linked to the unrounded
  // outline, so that the rounding has no affect on fin placement. It's the wing position that
  // does." The very same objects as the drawn board when no wing is rounded, so such a board keeps
  // every memo and every fin number it always had.
  const finOutline = useMemo(() => outlineForFins(resolvedOutline), [resolvedOutline]);
  const finGeometry = useMemo(
    () => (finOutline === resolvedOutline ? outlineGeometry : buildOutline(finOutline)),
    [finOutline, resolvedOutline, outlineGeometry],
  );

  // TEMPLATE's last-edit ghost (quick 260930-lia): the outline as it was one edit ago, picked
  // from this session's own undo history by the O-1 rule in lib/outline-ghost.ts. Read-only over
  // `history` — nothing here ever writes to it, so the ghost can never itself become an undo step
  // or leak into a save. `outlineGhost` depends on `[history.past, state.outline]` rather than the
  // whole `history` object so a redo (which only ever touches `future`) never recomputes it.
  // While a held control has moved the board, the ghost is pinned to the shape at the press (quick
  // 261114-vwy) — `pickOutlineGhost`'s third argument; after the release the O-1 walk carries on.
  const ghostPinned = holdHasRecorded(history);
  const outlineGhost = useMemo(
    () => pickOutlineGhost(history.past, state.outline, ghostPinned),
    [history.past, state.outline, ghostPinned],
  );
  const outlineGhostGeometry = useMemo(
    // A ghost with a locked wing is resolved against the live fins, the same way the board is.
    () =>
      outlineGhost
        ? buildOutline(resolveWingStations(holdOutlineToLength(outlineGhost), state.fins, state.finsImportTemplate).outline)
        : null,
    [outlineGhost, state.fins, state.finsImportTemplate],
  );

  // The blank is fitted ONCE per blank copy and rocker (R14): keyed on the copy's own identity,
  // which only changes when a different blank is picked (or a board is opened), and on the rocker the
  // board ordered (quick 261016-mkb), which only changes when the shaper sets it — sliding the
  // placement or fine-tuning a 12" station reuses the same prepared curves.
  const blankCopy = state.blank?.copy ?? null;
  const blankRocker = state.blank?.rocker;
  const preparedBlank = useMemo(
    () => (blankCopy ? prepareBoardBlank({ copy: blankCopy, rocker: blankRocker }) : null),
    [blankCopy, blankRocker],
  );

  // THE side profile (Pattern 5) — see the file header. Placement is clamped on read inside the
  // profile, never written back into state.
  const sideProfile = useMemo(
    () =>
      buildBoardProfile({
        length: state.outline.length,
        rocker: state.rocker,
        foil,
        blank:
          preparedBlank && state.blank
            ? {
                prepared: preparedBlank,
                placement: state.blank.placement,
                nose12Offset: state.blank.nose12Offset,
                tail12Offset: state.blank.tail12Offset,
                // The board's own cut (Phase 12), carried on its blank.
                deckSkin: state.blank.deckSkin,
                tipStyle: state.blank.tipStyle,
                fineTuneSurface: state.blank.fineTuneSurface,
                // Where each tip's thinning starts (Phase 14, Pitfall 5) — absent on Automatic.
                ...thinningStartsOf(state.blank),
              }
            : null,
      }),
    [state.outline.length, state.rocker, foil, preparedBlank, state.blank],
  );

  // Derived-value equivalent of D-09's link: never an effect that mirrors the foil into
  // state.rails (that would let the two thicknesses drift apart), just a memo the RAILS screen's
  // own render reads. See deriveEffectiveRails's doc comment in lib/geometry/design.ts. Reads the
  // side profile's foil: for a hand-set board that is the stored foil exactly (so RAILS never
  // moves for one), for a board in a blank it is the blank-derived thickness at the three stations.
  const effectiveRails = useMemo(
    () => deriveEffectiveRails(state.rails, sideProfile.effectiveFoil, state.railsImportFoilThickness),
    [state.rails, sideProfile.effectiveFoil, state.railsImportFoilThickness],
  );
  // The three stations RAILS bands, and how far in from the rail the stringer stands at each (quick 261116-tqs, D-12): RAILS'
  // plots stop at the stringer and draw it, so every section's bounds are held to it.
  const railAnchors = useMemo(
    () => railAnchorStations(sideProfile.effectiveFoil, state.outline.length),
    [sideProfile.effectiveFoil, state.outline.length],
  );
  const railStringers = useMemo(() => railStringerDistances(outlineGeometry, railAnchors), [outlineGeometry, railAnchors]);
  const railBands = useMemo(() => computeRailBands(effectiveRails, "sixteenths", railStringers), [effectiveRails, railStringers]);

  const templateValues: VolumeTemplateValues = useMemo(
    () => deriveTemplateValues(resolvedOutline, outlineGeometry),
    // Deliberately narrower than "resolvedOutline" (eslint-disable below): deriveTemplateValues
    // only reads outline.length and outline.widePointWidth, and this dependency array is
    // unchanged from before the lib/geometry/design.ts extraction — widening it to the whole
    // outline object would recompute this memo on every unrelated outline edit (nose angle,
    // tail shape, ...), which the extraction must not change. It reads the HELD outline (quick
    // 261113-si7), so VOLUME's imported width is the width the board is drawn at.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [outlineGeometry, resolvedOutline.length, resolvedOutline.widePointWidth],
  );

  // VOLUME's Cross-Section Thickness rows are built on the actual rail thickness (D-41, the founder: round only
  // for display), the same rail the litres' cross-sections read — not the 1/16"-rounded bands RAILS draws.
  const estimatorRailBands = useMemo(() => computeRailBands(effectiveRails, "exact"), [effectiveRails]);
  const railValues: VolumeRailValues = useMemo(() => deriveRailValues(estimatorRailBands), [estimatorRailBands]);

  // Import Template's mapping, now `deriveEffectiveFins` in lib/geometry/design.ts (quick
  // 261014-wii) so the wing lock places the fins exactly as this screen does. It reads the WINGED
  // outline's 12" width (D8: fins listen to the real rail beside them) — the winged board with its
  // corner radii at 0 (quick 261015-u8y, D2), so the width the fins take never moves with a radius.
  const effectiveFins: FinPlacementSpec = useMemo(
    () => deriveEffectiveFins(state.fins, state.finsImportTemplate, finOutline, finGeometry),
    // Deliberately narrower than "finOutline"/"finGeometry" (eslint-disable below): the mapping
    // reads only the length, the tail kind and the 12" tail width, the same dependency list this
    // memo always had — widening it would recompute the fins on every unrelated outline edit.
    // finOutline's length and tail kind are always the stored outline's: only radii differ.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      state.fins,
      state.finsImportTemplate,
      state.outline.length,
      state.outline.tail.kind,
      finGeometry.tailWidthAt12in,
    ],
  );

  // The real tail the fin maths read (quick 260928-p45) — built only while Import Template is
  // ticked, exactly the same condition `effectiveFins` above already follows. Cut from the WINGED
  // outline (quick 261014-wii, D8) with every corner radius at 0 (quick 261015-u8y, D2), so every
  // fin's in-from-the-rail is measured to the sharp step, not to the drawn rounded rail.
  const finImportedTail: ImportedFinTail | null = useMemo(
    () => (state.finsImportTemplate ? importedFinTailFromOutline(finGeometry) : null),
    [state.finsImportTemplate, finGeometry],
  );
  // The tail FINS DRAWS (quick 261015-u8y, D4 — the founder: "keep the rounded corners on the FINS
  // drawing."): cut from the real, rounded board. On a board without rounded wings it is the same
  // tail object as the one the maths read; with them the two differ only around a rounded corner.
  const finDrawnTail: ImportedFinTail | null = useMemo(() => {
    if (!state.finsImportTemplate) return null;
    return finGeometry === outlineGeometry ? finImportedTail : importedFinTailFromOutline(outlineGeometry);
  }, [state.finsImportTemplate, finGeometry, outlineGeometry, finImportedTail]);

  const finPlacement = useMemo(
    () => computeFinPlacement(effectiveFins, finImportedTail),
    [effectiveFins, finImportedTail],
  );
  // The trailing edges the wing locks follow, for the sidebar and the grab points (quick 261015-hz7, D1).
  const wingFinEdges = useMemo(() => wingFinEdgesOf(finPlacement.marks), [finPlacement.marks]);

  // Built from `finDrawnTail`'s points (the rounded board, D4): on a board without rounded wings it is
  // the maths' own tail, so the drawing and the maths are the same; with them they differ only around
  // a rounded corner. The adapter's own 24in cut (`importedFinTailFromOutline`) is the same one this
  // used to apply here directly.
  const finTailOutline: FinTailOutline | null = useMemo(() => {
    if (finDrawnTail === null) return null;
    const tailKind = state.outline.tail.kind;
    // The prototype's own connector rule (Template.dc.html line 276): diamond closes at the
    // origin, swallow closes at the crotch depth, everything else has no connector.
    const connector: Point2D | null =
      tailKind === "diamond"
        ? { x: mm(0), y: mm(0) }
        : tailKind === "swallow"
          ? { x: mm(0), y: outlineGeometry.centreCloseStation }
          : null;
    return { points: finDrawnTail.points, connector };
  }, [finDrawnTail, outlineGeometry, state.outline.tail.kind]);

  // Derived-value equivalent of the prototype's syncFromTemplate (Volume.dc.html lines 235-242):
  // produces the same observable values without an effect that writes back into state.
  const effectiveVolume: VolumeSpec = useMemo(
    () => deriveEffectiveVolume(state.volume, templateValues, railValues),
    [state.volume, templateValues, railValues],
  );

  const volumeResult = useMemo(
    () => computeVolume(effectiveVolume, templateValues, railValues),
    [effectiveVolume, templateValues, railValues],
  );

  // The accurate path (D-13): real cross-sections along the board's own length, reading the same
  // foam `lib/geometry/design.ts`'s `summarizeDesign` reads (`crossSectionFoam`: the tail as TEMPLATE
  // draws it, quick 261103-gcm), so a rack card's number and this screen's number can never drift apart. The thickness is the side
  // profile's own dense curve (Pattern 5) — with a blank, the foil cut from the blank (its thickness
  // less the Deck Skin and the centre gap) exactly as drawn, never re-splined through five stations.
  // Built through `designCrossSectionInput`, the very helper `summarizeDesign` uses (Phase 16, D-05), so
  // VOLUME, the cards and the coming 3D board all read one input.
  //
  // Phase 17 (D-05, D-20, D-21): the input carries the store's one bottom, read against the board's own facts, so the
  // litres count the cut; a flat bottom adds nothing to the input at all (`designCrossSectionInput`).
  const bottomBoard = useMemo(
    () => designBottomBoard(resolvedOutline, outlineGeometry, sideProfile, finPlacement),
    [resolvedOutline, outlineGeometry, sideProfile, finPlacement],
  );
  const resolvedBottom = useMemo(() => resolveBottom(state.bottom, bottomBoard), [state.bottom, bottomBoard]);
  const crossSectionInput = useMemo(
    () =>
      designCrossSectionInput(outlineGeometry, sideProfile, effectiveRails, state.outline.length, {
        bottom: state.bottom,
        board: bottomBoard,
      }),
    [outlineGeometry, sideProfile, effectiveRails, state.outline.length, state.bottom, bottomBoard],
  );
  const crossSectionVolume = useMemo(() => computeCrossSectionVolume(crossSectionInput), [crossSectionInput]);
  // The litres' own sections, for BOTTOM's readers (the checker's W1): the same input, so the same rings.
  const bottomSections = useMemo(() => boardSections(crossSectionInput), [crossSectionInput]);
  // The same input at any one station a section is drawn at (the code review's WR-03): the drawing's knife edge.
  const bottomSectionAt = useMemo(() => (station: Mm) => builtSectionAt(crossSectionInput, station), [crossSectionInput]);
  // The litres before the bottom (D-34): the same input with no bottom — built only while the bottom cuts something.
  const crossSectionVolumeBeforeBottom = useMemo(
    () =>
      bottomHasCut(state.bottom)
        ? computeCrossSectionVolume(designCrossSectionInput(outlineGeometry, sideProfile, effectiveRails, state.outline.length))
        : crossSectionVolume,
    [state.bottom, outlineGeometry, sideProfile, effectiveRails, state.outline.length, crossSectionVolume],
  );

  // RAILS bands the rail the bottom leaves (D-22, D-35): its three anchors less the rail lift there, in a step only
  // RAILS' own figures take — the litres above read `effectiveRails`. While no rail is lowered both are the very
  // objects `effectiveRails` and `railBands` are, so a flat board's RAILS is untouched.
  //
  // D-41 (the founder, 2026-11-08: "contour before rail shaping"): each lifted section's bands also carry the bottom
  // under the rail (`railBandsOnTheBottom`), so RAILS' plots draw the planed bottom at the vee's or belly's angle. It is
  // read on every board, because every concave is drawn on its section too, hollowing up toward the stringer, and the
  // channels are cut last into a section no vee or belly lifts (the founder, 2026-11-11: "Always draw it", "Show
  // channels too"): both are drawn on RAILS, on View Full-Size and on the order form's Rail Band Reference, and the
  // rail RAILS bands is never thinned by either. A board whose bottom is flat with no channel within a section's reach
  // still gets `railBands` itself back.
  //
  // A Symmetrical section is marked from the full board, before the cut (quick 261226-skr, the founder, 2026-12-26, D-03):
  // `railsOnTheBottom` leaves it whole, and the plot draws the cut rising off the flat bottom into the rail's own roll.
  const railsOnBottom = useMemo(
    () => railsOnTheBottom(effectiveRails, bottomRailLift(resolvedBottom, bottomBoard), railAnchors),
    [effectiveRails, resolvedBottom, bottomBoard, railAnchors],
  );
  const railBandsOnBottom = useMemo(
    () =>
      railBandsOnTheBottom(
        railsOnBottom === effectiveRails ? railBands : computeRailBands(railsOnBottom, "sixteenths", railStringers),
        resolvedBottom,
        bottomBoard,
        railAnchors,
        effectiveRails,
      ),
    [railsOnBottom, effectiveRails, railBands, resolvedBottom, bottomBoard, railAnchors, railStringers],
  );
  // The top of each section's Domed Deck Band slider (D-04): the dome at the stringer, on the rail RAILS shows.
  const railDomeNudgeTop = useMemo(
    () => railDomeNudgeTops(outlineGeometry, railAnchors, railsOnBottom),
    [outlineGeometry, railAnchors, railsOnBottom],
  );

  // BOTTOM's two edits (Phase 17, 17-08). They sit after `bottomBoard` because both read the board the bottom is cut
  // into; like every mutator they check the lock first, note their undo key, and mark the board started and dirty.
  //
  // A pick from a section's Cut menu (D-08, D-42): the section opens on the name's starting numbers on this board, and —
  // when a tail is picked — a center single still on its starting numbers is re-seated for the new tail in the SAME
  // step (`pickCut`), so one Undo takes the whole pick back. A menu pick, not a drag: noteEdit(null).
  const pickBottomCut = (section: BottomSectionKey, name: BottomCutName) => {
    if (lockedRef.current) return;
    noteEdit(null);
    setState((prev) => ({
      ...startedFrom(prev, liveTipsRef.current),
      bottom: pickCut(prev.bottom, section, name, bottomBoard),
      boardStarted: true,
      dirty: true,
    }));
  };

  // A slider on one of a section's cut rows (D-07, R4): the patch in the stored form (a station through
  // `storeCutStation`). When a station moved (`changed`), Start ≥ Deepest ≥ End is kept in the same step, the dragged
  // one winning (`keepStationsInOrder`) — so a drag that pushes the other two is still one undo step, under one key per
  // field dragged. A nose concave's Rail Roll dragged back to 0 stores no key (`tidyRailRoll`, quick 261125-mf8), so the
  // board saves exactly as one never rolled.
  const updateBottomCut = (section: BottomSectionKey, patch: Partial<BottomCutSpec>, changed?: "start" | "deepest" | "end") => {
    if (lockedRef.current) return;
    noteEdit(`bottom:${section}:${patchKey(patch)}`);
    setState((prev) => {
      const patched: BottomCutSpec = tidyRailRoll(section, { ...prev.bottom[section], ...patch });
      // A double's Off Rail, Off Stringer or Trough At moved keeps its flat and trough in order the sketch's way
      // (`normalize` runs on every drag, template.html line 1017): `keepStationsInOrder` read with Deepest At as the
      // station that moved, which pushes no station that is already in order and keeps the two across marks.
      const keepFrom = changed ?? (cutKind(patched.name) === "double" ? "deepest" : undefined);
      const kept = keepFrom ? keepStationsInOrder(section, patched, keepFrom, bottomBoard, prev.bottom.wingRule) : patched;
      return {
        ...startedFrom(prev, liveTipsRef.current),
        bottom: { ...prev.bottom, [section]: kept },
        boardStarted: true,
        dirty: true,
      };
    });
  };

  // The Teardrop's tick box (D-06, D-32): a Nose single concave closing to a point toward the center, or not. A tick is
  // a discrete choice, so its own undo step: noteEdit(null).
  const setBottomClosesToPoint = (section: BottomSectionKey, on: boolean) => {
    if (lockedRef.current) return;
    noteEdit(null);
    setState((prev) => ({
      ...startedFrom(prev, liveTipsRef.current),
      bottom: { ...prev.bottom, [section]: { ...prev.bottom[section], closesToPoint: on } },
      boardStarted: true,
      dirty: true,
    }));
  };

  // A double's Trough menu (quick 261115-mc1): a discrete pick, so its own undo step: noteEdit(null).
  const setBottomTroughRun = (section: BottomSectionKey, run: DoubleTroughRun) => {
    if (lockedRef.current) return;
    noteEdit(null);
    setState((prev) => ({
      ...startedFrom(prev, liveTipsRef.current),
      bottom: { ...prev.bottom, [section]: switchTroughRun(prev.bottom[section], run) },
      boardStarted: true,
      dirty: true,
    }));
  };

  // WINGS (D-19): which outline every cut's Off Rail is measured from on a winged board. A menu pick is a discrete
  // choice, so its own undo step: noteEdit(null).
  const setBottomWingRule = (rule: BottomWingRule) => {
    if (lockedRef.current) return;
    noteEdit(null);
    setState((prev) => ({
      ...startedFrom(prev, liveTipsRef.current),
      bottom: { ...prev.bottom, wingRule: rule },
      boardStarted: true,
      dirty: true,
    }));
  };

  // The CHANNELS block inside TAIL (D-10, D-11). The three menus are discrete choices — noteEdit(null), one undo step
  // each — and like every mutator they check the lock first and mark the board started and dirty.
  type ChannelsEdit = (channels: BottomChannelsSpec) => BottomChannelsSpec;
  const setChannels = (next: ChannelsEdit) => {
    if (lockedRef.current) return;
    setState((prev) => ({
      ...startedFrom(prev, liveTipsRef.current),
      bottom: { ...prev.bottom, channels: next(prev.bottom.channels) },
      boardStarted: true,
      dirty: true,
    }));
  };

  // The count (the orchestrator's ruling at 17-09): a count brings its starting width unless the width was set by hand,
  // every other number kept; None hides the set and keeps its numbers for the next count (`switchChannelCount`).
  const setChannelCount = (count: BottomChannelsSpec["count"]) => {
    if (lockedRef.current) return;
    noteEdit(null);
    setChannels((channels) => switchChannelCount(channels, count, bottomBoard));
  };

  const setChannelRun = (run: BottomChannelsSpec["run"]) => {
    if (lockedRef.current) return;
    noteEdit(null);
    setChannels((channels) => switchChannelRun(channels, run));
  };

  // The Angle row's Reset (D-44): a discrete press, its own undo step. The slider itself goes through `updateChannels`
  // like Channel Width, so one slow drag is one step.
  const resetChannelAngle = () => {
    if (lockedRef.current) return;
    noteEdit(null);
    setChannels((channels) => ({ ...channels, angle: null }));
  };

  const setChannelLongest = (longest: BottomChannelsSpec["longest"]) => {
    if (lockedRef.current) return;
    noteEdit(null);
    setChannels((channels) => ({ ...channels, longest }));
  };

  // A channels slider (D-10): the patch in the stored form, one key per field dragged, and — when a station moved —
  // Start ≥ Deepest ≥ End kept in the same step, the dragged one winning (`keepChannelStationsInOrder`).
  const updateChannels = (patch: Partial<BottomChannelsSpec>, changed?: "start" | "deepest" | "end") => {
    if (lockedRef.current) return;
    noteEdit(`bottom:channels:${patchKey(patch)}`);
    setChannels((channels) => {
      const patched: BottomChannelsSpec = { ...channels, ...patch };
      return changed ? keepChannelStationsInOrder(patched, changed, bottomBoard) : patched;
    });
  };

  // The blank moves (D-01, D-02, D-11). Each notes its edit first and marks the board started and
  // dirty, like every mutator above, so undo, autosave and the replace-board prompt all see them.

  // A discrete choice, not a slider — noteEdit(null), so each pick is its own undo step.
  // The rocker comes only from the argument — a saved blank of the shaper's own brings its rocker as
  // ordered; a plain pick brings none, so switching blanks starts from natural (D-10).
  const pickBlank = (record: BlankRecord, placement: Mm, rocker?: BlankRockerSpec) => {
    if (lockedRef.current) return;
    const ordered = rocker && !isNaturalSpec(rocker) ? normalizeSpec(rocker, record.lengthMm) : undefined;
    noteEdit(null);
    // A board carries only the one rocker it was picked with — never the catalogue's other plugs.
    const copy = entryRecord(record, 0);
    setState((prev) => ({
      ...startedFrom(prev, liveTipsRef.current),
      blank: {
        copy,
        placement,
        // Switching blanks keeps the shaper's fine-tunes (D-11); a first pick starts at 0.
        nose12Offset: prev.blank?.nose12Offset ?? mm(0),
        tail12Offset: prev.blank?.tail12Offset ?? mm(0),
        // Switching blanks keeps the board's own cut; a first pick bakes in the live Deck Skin and
        // Tip Style (D-01, D-04 — picking counts as an edit), fine-tunes on the Deck (D-13).
        deckSkin: prev.blank?.deckSkin ?? liveCutRef.current.deckSkin,
        tipStyle: prev.blank?.tipStyle ?? liveCutRef.current.tipStyle,
        fineTuneSurface: prev.blank?.fineTuneSurface ?? DEFAULT_BLANK_CUT.fineTuneSurface,
        // Switching blanks keeps a Thinning Start set by hand; a first pick has none, so both tips
        // start on Automatic (Phase 14, UI-SPEC §11).
        ...thinningStartsOf(prev.blank),
        ...(ordered && ordered.changes.length > 0 ? { rocker: ordered } : {}),
      },
      boardStarted: true,
      dirty: true,
    }));
  };

  // A slider — one coalescing key, so a whole drag is one undo step.
  const setPlacement = (placement: Mm) => {
    if (lockedRef.current) return;
    if (!state.blank) return;
    noteEdit("blank:placement");
    setState((current) => {
      const prev = startedFrom(current, liveTipsRef.current);
      return prev.blank ? { ...prev, blank: { ...prev.blank, placement }, boardStarted: true, dirty: true } : current;
    });
  };

  // A slider — one coalescing key, so a whole Deck Skin drag is one undo step (Phase 12, D-01).
  const setDeckSkin = (deckSkin: Mm) => {
    if (lockedRef.current) return;
    if (!state.blank) return;
    noteEdit("blank:deckSkin");
    setState((current) => {
      const prev = startedFrom(current, liveTipsRef.current);
      return prev.blank ? { ...prev, blank: { ...prev.blank, deckSkin }, boardStarted: true, dirty: true } : current;
    });
  };

  // A discrete choice (Phase 12, D-04) — noteEdit(null), so each tap is its own undo step. Compared
  // against the board's resolved cut (the side profile's, always complete), so tapping the pill
  // that is already on writes nothing and leaves no empty undo step.
  const setTipStyle = (tipStyle: TipStyle) => {
    if (lockedRef.current) return;
    if (!state.blank || sideProfile.blank?.cut.tipStyle === tipStyle) return;
    noteEdit(null);
    setState((current) => {
      const prev = startedFrom(current, liveTipsRef.current);
      return prev.blank ? { ...prev, blank: { ...prev.blank, tipStyle }, boardStarted: true, dirty: true } : current;
    });
  };

  // A discrete choice (Phase 12, D-13) — the same shape as setTipStyle. It only ever writes the
  // surface; the geometry moves the chosen surface and nothing else.
  const setFineTuneSurface = (surface: FineTuneSurface) => {
    if (lockedRef.current) return;
    if (!state.blank || sideProfile.blank?.cut.fineTuneSurface === surface) return;
    noteEdit(null);
    setState((current) => {
      const prev = startedFrom(current, liveTipsRef.current);
      return prev.blank
        ? { ...prev, blank: { ...prev.blank, fineTuneSurface: surface }, boardStarted: true, dirty: true }
        : current;
    });
  };

  // Sliders — keyed per field, like every patch-shaped mutator.
  const setFineTune = (patch: Partial<{ nose12Offset: Mm; tail12Offset: Mm }>) => {
    if (lockedRef.current) return;
    if (!state.blank) return;
    noteEdit(`blank:offset:${patchKey(patch)}`);
    setState((current) => {
      const prev = startedFrom(current, liveTipsRef.current);
      return prev.blank ? { ...prev, blank: { ...prev.blank, ...patch }, boardStarted: true, dirty: true } : current;
    });
  };

  // A discrete button — noteEdit(null).
  const resetFineTune = () => {
    if (lockedRef.current) return;
    if (!state.blank) return;
    noteEdit(null);
    setState((current) => {
      const prev = startedFrom(current, liveTipsRef.current);
      return prev.blank
        ? { ...prev, blank: { ...prev.blank, nose12Offset: mm(0), tail12Offset: mm(0) }, boardStarted: true, dirty: true }
        : current;
    });
  };

  // A slider (Phase 14, D-11) — one coalescing key PER TIP, so a whole drag of one tip's start is
  // one undo step and dragging the nose then the tail is two.
  const setThinningStart = (end: TipEnd, start: Mm) => {
    if (lockedRef.current) return;
    if (!state.blank) return;
    noteEdit(`blank:thinningStart:${end}`);
    const key = end === "nose" ? "noseThinningStart" : "tailThinningStart";
    setState((current) => {
      const prev = startedFrom(current, liveTipsRef.current);
      return prev.blank ? { ...prev, blank: { ...prev.blank, [key]: start }, boardStarted: true, dirty: true } : current;
    });
  };

  // A discrete button (Phase 14, D-11, UI-SPEC §2) — noteEdit(null), so each tap is its own undo
  // step. The stored key is absent exactly when a tip is on Automatic (the parser drops a stored
  // start that is not a number, 14-09), which is the side profile's own `automatic` flag — so a tap
  // on a tip already on Automatic writes nothing and leaves no empty undo step. Going back REMOVES
  // the key from a fresh copy of the blank rather than storing an empty value, so the board equals
  // one that never had a start.
  const setThinningStartAutomatic = (end: TipEnd) => {
    if (lockedRef.current) return;
    const key = end === "nose" ? "noseThinningStart" : "tailThinningStart";
    if (!state.blank || state.blank[key] === undefined) return;
    noteEdit(null);
    setState((current) => {
      const prev = startedFrom(current, liveTipsRef.current);
      if (!prev.blank) return current;
      const blank: BoardBlank = { ...prev.blank };
      delete blank[key];
      return { ...prev, blank, boardStarted: true, dirty: true };
    });
  };

  // A discrete choice (quick 261016-mkb, D-01) — noteEdit(null), so each use of the Customize Rocker
  // popup is one undo step. Stored normalised at the blank's own length; a natural spec REMOVES the
  // key from a fresh copy of the blank, so the board equals one that never had a custom rocker. The
  // same spec again writes nothing and leaves no empty undo step.
  // Phase 22 (D-10; quick 261218-gxm): a bend always starts from the blank's natural rocker — the
  // maker's own standard where the maker has named one (HG9 on Arctic's 5'8" SB), else the Natural —
  // never a picked plug. Given that entry, the board's blank copy becomes it and the bend is set in the
  // SAME setState, so one Undo puts the old rocker back. The bend is normalised at the length of the
  // copy it lands on.
  const applyCustomRocker = (spec: BlankRockerSpec | undefined, naturalCopy?: BlankRecord) => {
    if (lockedRef.current) return;
    if (!state.blank) return;
    const base = naturalCopy ?? state.blank.copy;
    const swapTo = naturalCopy !== undefined && naturalCopy !== state.blank.copy ? naturalCopy : undefined;
    const next = spec && !isNaturalSpec(spec) ? normalizeSpec(spec, base.lengthMm) : undefined;
    if (!swapTo && sameRockerSpec(next, state.blank.rocker)) return;
    noteEdit(null);
    setState((current) => {
      const prev = startedFrom(current, liveTipsRef.current);
      if (!prev.blank) return current;
      const blank: BoardBlank = { ...prev.blank };
      if (swapTo) blank.copy = swapTo;
      if (next && next.changes.length > 0) blank.rocker = next;
      else delete blank.rocker;
      return { ...prev, blank, boardStarted: true, dirty: true };
    });
  };

  // The Customize Rocker popup's own move on the blank the board already carries — the same rule,
  // written once in applyCustomRocker above.
  const setBlankRocker = (spec: BlankRockerSpec | undefined) => applyCustomRocker(spec);

  // "Remove This Blank" (UI-SPEC §7). Reads the side profile as it is on screen RIGHT NOW (this
  // render's `sideProfile`) and seeds the hand-set rocker's four stations (rebased on the centre
  // rocker, whose hand-set value is 0 by definition) and the foil's two final 12" thicknesses from
  // it through `handSetFromProfile`, so the five station numbers do not move when the blank goes
  // (except a tip that sat below the centre, which a hand-set board cannot hold: it lands on 0);
  // the curve between them is redrawn through them. The centre thickness and tips are already the
  // board's own stored values. All three fields change in one setState, so a single undo brings
  // the blank — and the old hand-set values — back together.
  const removeBlank = () => {
    if (lockedRef.current) return;
    if (!state.blank) return;
    noteEdit(null);
    const profileNow = sideProfile;
    setState((current) => {
      const prev = startedFrom(current, liveTipsRef.current);
      const handSet = handSetFromProfile(profileNow, prev.foil);
      return {
        ...prev,
        rocker: handSet.rocker,
        foil: handSet.foil,
        blank: null,
        boardStarted: true,
        dirty: true,
      };
    });
  };

  const quotedVolumeLitres = useMemo(
    () => deriveQuotedVolumeLitres(volumeResult, crossSectionVolume, volumeResult.importingTemplate),
    [volumeResult, crossSectionVolume],
  );
  const quotedVolumeLitresBeforeBottom = useMemo(
    () => deriveQuotedVolumeLitres(volumeResult, crossSectionVolumeBeforeBottom, volumeResult.importingTemplate),
    [volumeResult, crossSectionVolumeBeforeBottom],
  );

  // The prototype's own handoff semantics (Volume.dc.html lines 412-437), now behind ONE box
  // (quick 261017-vdh) — the one place derived values must be written back into stored state.
  // A discrete switch — see toggleTailHardEdge's comment (above, near the other RAILS/FINS
  // toggles) for why noteEdit(null).
  const toggleImportDesignedBoard = () => {
    if (lockedRef.current) return;
    noteEdit(null);
    setState((current) => {
      const prev = startedFrom(current, liveTipsRef.current);
      const next = !prev.volume.importTemplateDimensions;
      if (next) {
        return {
          ...prev,
          volume: { ...prev.volume, importTemplateDimensions: true, importRailThickness: true },
          boardStarted: true,
          dirty: true,
        };
      }
      return {
        ...prev,
        volume: {
          ...prev.volume,
          importTemplateDimensions: false,
          importRailThickness: false,
          length: effectiveVolume.length,
          width: effectiveVolume.width,
          centerThickness: effectiveVolume.centerThickness,
        },
        boardStarted: true,
        dirty: true,
      };
    });
  };

  const designSnapshotFields: DesignSnapshotFields = useMemo(
    () => ({
      // The resolved outline (quick 261014-wii, P2), so a save stores the station the screen showed.
      outline: resolvedOutline,
      rocker: state.rocker,
      foil,
      rails: state.rails,
      fins: state.fins,
      volume: state.volume,
      finsImportTemplate: state.finsImportTemplate,
      railsImportFoilThickness: state.railsImportFoilThickness,
      boardName: state.boardName,
      finSystem: state.finSystem,
      blank: state.blank,
      // The bottom is saved only once it is not the opening one (17-12, D-24): a board never touched on
      // BOTTOM saves key for key as it did before the page existed, so no saved board is rewritten.
      ...(isDefaultBottom(state.bottom) ? {} : { bottom: state.bottom }),
    }),
    [
      resolvedOutline,
      state.rocker,
      foil,
      state.rails,
      state.fins,
      state.volume,
      state.finsImportTemplate,
      state.railsImportFoilThickness,
      state.boardName,
      state.finSystem,
      state.blank,
      state.bottom,
    ],
  );

  // Always holds the latest designSnapshotFields, kept current after every commit (a ref written
  // from an effect, never during render itself — React's rules of hooks forbid mutating a ref
  // while rendering). performSave's `.then` handler needs to compare "what did we actually send"
  // against "what does the board look like right now", and a value captured in a closure at the
  // moment the save started can't answer that; only a ref that keeps updating while the request
  // is in flight can. No deps array: this must re-sync after every render, and the ref write
  // itself never triggers one, so there is no re-render loop to worry about.
  const designSnapshotFieldsRef = useRef(designSnapshotFields);
  useEffect(() => {
    designSnapshotFieldsRef.current = designSnapshotFields;
  });

  // The first save of a never-saved board (quick 261008-raw) — the two steps SaveButton used to
  // carry itself: saveModel with no id, then markSaved with what came back, so the nav shows "Saved"
  // on the very next render. The snapshot must carry the name being saved, not the store's current
  // (possibly still empty) boardName. `firstSaveRef` holds the save while it is on its way: the top
  // bar's Save and the tab band's "Untitled" can both be reached, and a second press for the same board
  // must join the first rather than insert a second one (T-raw-05). A press on a different board is its
  // own save.
  //
  // The answer lands only on the board it was sent for. If another board has the screen by then, nothing
  // in the store changes and nothing is asked or thrown: the first board is saved and stands on the rack
  // (or, refused or lost, is logged), and the board on screen is never handed its saved row, which its
  // next save would have written over.
  //
  // Phase 21 (D-12, D-13): a board opened from the Shop with Open as a Copy hands the server where it
  // came from, as it stood at the press, so the copy remembers its original and the original's count
  // of copies goes up by one. A signed-out visitor's copy carries the same memory in the browser's copy
  // of the board and counts the same way once they sign in and save. A refusal for a name the Shop
  // can't show (D-17) is thrown as `BlockedNameError`, which the name prompt turns into its one line. A refusal for want of
  // a display name (quick 261215-s5k) first asks the community provider to open the Pick a display name box, then throws
  // `NoDisplayNameError`, which the Save button and the name prompt answer by staying quiet.
  //
  // Phase 28 (D-02): a refusal because the plan has no room for another board asks the limit window to open, with the
  // server's own numbers, the name that was typed and the fields that were sent (so the window can keep the work as a
  // file), then throws `BoardLimitError`, answered the same quiet way. Nothing in the store changes: the board on screen
  // is exactly the never-saved board it was. An answer for a board that has left the screen opens no window.
  const firstSaveRef = useRef<{ board: number; running: Promise<void> } | null>(null);
  const saveForFirstTime = (name: string): Promise<void> => {
    const board = boardOnScreenRef.current;
    if (firstSaveRef.current?.board === board) return firstSaveRef.current.running;
    if (state.modelId !== null) return Promise.resolve();
    const startedFromAtPress = state.startedFromBoard;
    const sent = designSnapshotFieldsRef.current;
    const running = (async () => {
      try {
        const result = await saveModel(null, name, { ...sent, boardName: name }, startedFromAtPress);
        if (boardOnScreenRef.current !== board) return;
        if (!result.ok) {
          switch (result.reason) {
            case "no-display-name":
              askForDisplayName();
              throw new NoDisplayNameError();
            case "blocked-name":
              throw new BlockedNameError();
            case "board-limit":
            case "private-limit":
              showLimit({ kind: "save", reason: result.reason, room: result.room, name, fields: { ...sent, boardName: name } });
              throw new BoardLimitError();
            default: {
              // Every reason the server can answer is handled above: a new one fails to compile here.
              const unhandled: never = result;
              throw new Error(`Unhandled save refusal: ${JSON.stringify(unhandled)}`);
            }
          }
        }
        const shop = result.isPublic === undefined ? null : result.isPublic ? "public" : "private";
        markSaved(result.id, name, shop, designSnapshotFieldsRef.current !== sent);
      } catch (error) {
        if (boardOnScreenRef.current === board) throw error;
        console.error("Shaper: the first save of a board no longer on screen failed", error);
      } finally {
        if (firstSaveRef.current?.board === board) firstSaveRef.current = null;
      }
    })();
    firstSaveRef.current = { board, running };
    return running;
  };

  // The board as that save would send it now, for the full-rack window that opens before a save is sent (Phase 28, D-14).
  const snapshotFields = useCallback((): DesignSnapshotFields => designSnapshotFieldsRef.current, []);
  // Which board has the screen at this moment, for that same check: the counter itself, not the number last drawn.
  const boardOnScreenNow = useCallback((): number => boardOnScreenRef.current, []);

  // The one path that actually calls `saveModel` for a board that already has a home — shared by
  // the autosave timer below and by `requestSave` (the nav's manual Save and its failure retry),
  // so the two paths can never drift into reporting status differently. A no-op while there is
  // no row to write to or a write is already in flight, mirroring `decideAutosave`'s own gates.
  const performSave = () => {
    if (lockedRef.current) return;
    if (state.modelId === null || saveInFlight) return;
    const modelIdAtSaveTime = state.modelId;
    const nameAtSaveTime = state.boardName;
    const snapshotAtSaveTime = designSnapshotFields;
    setSaveInFlight(true);
    setState((prev) => ({ ...prev, saveStatus: "saving" }));
    startSaveTransition(() => {
      saveModel(modelIdAtSaveTime, nameAtSaveTime, snapshotAtSaveTime)
        .then((result) => {
          // The shaper may have opened another board while this save was on its way. Its answer is about the board it
          // was sent for, so it changes nothing about the one on screen: not its saved state, its lock or its Shop mark.
          if (openModelIdRef.current !== modelIdAtSaveTime) return;
          const settled: PromiseSettledResult<Awaited<ReturnType<typeof saveModel>>> = {
            status: "fulfilled",
            value: result,
          };
          // Cleared only if nothing has changed since the snapshot that was actually sent — if
          // an edit landed while this request was in flight, designSnapshotFieldsRef.current has
          // moved on and no longer matches snapshotAtSaveTime, so dirty stays true and the
          // autosave effect (re-evaluated below when saveInFlight flips back to false) schedules
          // a follow-up save for the edit that would otherwise have been silently dropped.
          consecutiveFailuresRef.current = 0;
          // The server refused because the board was locked from another device (quick 261008-lsy):
          // nothing was written. This editor locks too, and the unsaved edit stays on screen — it is
          // saved only if the shaper presses Unlock.
          // An update never answers a refusal (only a first save can be refused for its name), but the
          // answer's type allows one: it is treated as the save not landing.
          if (!result.ok) throw new Error("The save was refused.");
          if (result.locked) {
            lockedRef.current = true;
            setState((prev) => ({ ...prev, locked: true, saveStatus: "idle" }));
            return;
          }
          setState((prev) => ({
            ...prev,
            dirty: designSnapshotFieldsRef.current !== snapshotAtSaveTime,
            saveStatus: nextStatusAfter(settled),
            // Where the board stands with the Shop now, as the server read it with this save (Phase 27, D-28): a change
            // made in another tab or on another device shows here without the board being opened again.
            shop: result.shop ?? prev.shop,
          }));
        })
        .catch((error: unknown) => {
          // Includes the "failed to find Server Action" case a redeployment can cause on a page
          // loaded before it: treated like any other failure, never swallowed to a silent no-op.
          console.error("Shaper: save failed", error);
          if (openModelIdRef.current !== modelIdAtSaveTime) return;
          consecutiveFailuresRef.current += 1;
          const settled: PromiseSettledResult<never> = { status: "rejected", reason: error };
          setState((prev) => ({ ...prev, saveStatus: nextStatusAfter(settled) }));
        })
        .finally(() => setSaveInFlight(false));
    });
  };

  // Sends an edit that is still waiting for its autosave right now (quick 261008-lsy) — used by the
  // Board Rack just before it locks the open board, so the lock never strands a shaper's last edit.
  // It asks the same pure decider the autosave effect does and does nothing unless the answer is
  // "save" (signed out, never saved, nothing changed, already locked, or a save in flight: nothing).
  const flushAutosave = () => {
    const decision = decideAutosave({
      signedIn: isSignedIn === true,
      modelId: state.modelId,
      dirty: state.dirty,
      inFlight: saveInFlight,
      locked: lockedRef.current,
    });
    if (decision === "save") performSave();
  };

  // The board kept in this browser comes back once, just after the page wakes (quick 261019-ep5).
  // It is read here, in an effect, never in useState's starting value or during render: the page
  // the server sends and the browser's first drawing of it must agree, and the server cannot know
  // what this browser kept (a whole board is far too big for the small cookie the preference
  // providers use to tell it). So the stock board shows for a frame and the kept board replaces it.
  // The work runs in a microtask the effect queues, for two reasons: this repo's lint forbids
  // setting state straight from an effect's body, and in development React runs every mount effect
  // twice — the first queued microtask brings the board back and sets the ref, the second sees the
  // ref and does nothing (a timer cancelled by the cleanup would lose the only restore instead). The
  // storage read happens inside the microtask, after any preset that was opened first had already
  // cleared the copy. The board comes back the way a rack card opens one, with its own saved-board
  // link, lock and unsaved-changes mark; the reader already checked it with the save reader, so
  // nothing is read twice. No pending edit is set, so the undo history records nothing for it, and
  // the history itself starts empty, as it does for any board that is opened.
  useEffect(() => {
    queueMicrotask(() => {
      if (openBoardRestoredRef.current) return;
      openBoardRestoredRef.current = true;
      const copy = parseOpenBoardCopy(readOpenBoardCopy());
      if (!copy) return;
      boardOnScreenRef.current += 1;
      setBoardOnScreen(boardOnScreenRef.current);
      pendingEditKeyRef.current = undefined;
      lockedRef.current = copy.locked;
      openBoardOwnerRef.current = copy.ownerId;
      setHistory(emptyHistory());
      setState(() => ({
        ...DEFAULT_DESIGN_STATE,
        ...copy.snapshot,
        modelId: copy.modelId,
        locked: copy.locked,
        dirty: copy.dirty,
        boardStarted: true,
        startedFromBoard: copy.startedFromBoard,
        shop: copy.shop,
      }));
    });
  }, []);

  // Which account the open saved board belongs to (quick 261019-ep5). The pure owner rule in
  // lib/models/open-board.ts decides; this effect only applies it. A board is only ever saved (or
  // opened from the rack) while signed in, so a saved board whose owner is not known yet belongs to
  // whoever is signed in. When a DIFFERENT account is signed in on this browser, the board stays on
  // screen as an unsaved board: its link to the other shaper's saved board, and that board's lock,
  // are dropped. An autosave timer the same commit may have started for the dropped link is cleared
  // by the drop's own re-render (the autosave effect's cleanup), and the server would refuse it
  // anyway. When the rack deletes the open board (`setModelId(null)`), the owner is forgotten too.
  // Declared before the write below, because effects run in order and every write must carry the
  // owner this one just settled.
  useEffect(() => {
    if (state.modelId === null) {
      openBoardOwnerRef.current = null;
      return;
    }
    const next = reconcileOpenBoardOwner(
      { modelId: state.modelId, ownerId: openBoardOwnerRef.current, locked: state.locked },
      userId,
    );
    openBoardOwnerRef.current = next.ownerId;
    if (next.modelId !== null) return;
    lockedRef.current = false;
    // The Shop state belongs to the dropped saved board too (quick 261213-fah): the board on screen is now unsaved.
    setState((prev) => ({ ...prev, modelId: null, locked: false, shop: null }));
  }, [userId, state.modelId, state.locked]);

  // Keeps the copy in this browser current (quick 261019-ep5): a moment after the last change to
  // the board, its saved-board link, its lock or its unsaved-changes mark. A board nobody has
  // started is never written — its foil tips follow the gear menu's live Tip defaults (D-19), and a
  // copy would freeze them. A slider drag changes the board many times a second, so each change
  // replaces the waiting copy and restarts the short wait; only the last one is written.
  useEffect(() => {
    if (!state.boardStarted) return;
    openBoardPendingRef.current = openBoardCopyJson(designSnapshotFields, {
      modelId: state.modelId,
      ownerId: openBoardOwnerRef.current,
      locked: state.locked,
      dirty: state.dirty,
      startedFromBoard: state.startedFromBoard,
      shop: state.shop,
    });
    const timer = setTimeout(() => flushOpenBoardCopy(openBoardPendingRef), OPEN_BOARD_WRITE_DEBOUNCE_MS);
    return () => clearTimeout(timer);
    // `userId` is listed so that every commit in which the owner effect above may have changed the
    // owner also rewrites the copy with it (the owner lives in a ref, which no list can follow).
  }, [state.boardStarted, designSnapshotFields, state.modelId, state.locked, state.dirty, state.startedFromBoard, state.shop, userId]);

  // A phone puts a tab in the background without warning, and a reload or a new address makes the
  // page go away: either way, the copy still waiting for its short wait is written at once, so the
  // last change (a name typed a moment ago) is never lost.
  useEffect(() => {
    const flush = () => flushOpenBoardCopy(openBoardPendingRef);
    const flushWhenHidden = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", flushWhenHidden);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", flushWhenHidden);
    };
  }, []);

  // The autosave effect (D-08): re-evaluates `decideAutosave` on every change to the snapshot
  // fields (via `designSnapshotFields`'s identity, which only changes when its contents do), on
  // sign-in state changing, and once a save settles (`saveInFlight` flipping back to false, in
  // case another edit arrived while it was writing). When the decision is "save", it starts a
  // timer whose delay backs off with `consecutiveFailuresRef` (see `autosaveDelayFor` below) —
  // a shaper hitting a persistent failure (outage, expired session) doesn't get hammered with a
  // retry every `AUTOSAVE_DEBOUNCE_MS` forever, and the nav's "Not saved" click is still an
  // instant manual retry the whole time (`requestSave` never goes through this timer). A cleanup
  // on every re-run clears the previous timer, so a shaper who keeps adjusting keeps pushing the
  // write out rather than queueing several.
  useEffect(() => {
    const decision = decideAutosave({
      signedIn: isSignedIn === true,
      modelId: state.modelId,
      dirty: state.dirty,
      inFlight: saveInFlight,
      locked: state.locked,
    });
    if (decision !== "save") return;

    const timer = setTimeout(performSave, autosaveDelayFor(consecutiveFailuresRef.current));
    return () => clearTimeout(timer);
    // performSave closes over state.modelId/state.boardName/designSnapshotFields/saveInFlight
    // freshly on every render, so it does not need to be listed itself — including it would
    // re-create the effect (and reset the debounce timer) on every render for no behavioural
    // difference.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSignedIn, state.modelId, state.dirty, state.locked, saveInFlight, designSnapshotFields]);

  /** Steps the board back one entry, or does nothing on an empty past. Spreading exactly the ten
   * `DesignHistorySnapshot` fields (the blank among them) into state — never the whole state object — is exactly why
   * `modelId`, `saveStatus` and `boardName` are left untouched by an undo. `dirty: true` is
   * deliberate, not an oversight: taking a change back IS a change, and the existing autosave
   * effect should write the undone board to the shaper's account exactly as it would any other
   * edit. `pendingEditKeyRef` is cleared first so this restoring setState is never mistaken by the
   * recording effect above for a new edit to file away. */
  const undoEdit = () => {
    if (lockedRef.current) return;
    const result = undo(history, historySnapshot);
    if (!result) return;
    pendingEditKeyRef.current = undefined;
    setHistory(result.history);
    setState((prev) => ({ ...prev, ...result.restored, boardStarted: true, dirty: true }));
  };

  /** The mirror of undoEdit — see its doc comment above for why each line is there. */
  const redoEdit = () => {
    if (lockedRef.current) return;
    const result = redo(history, historySnapshot);
    if (!result) return;
    pendingEditKeyRef.current = undefined;
    setHistory(result.history);
    setState((prev) => ({ ...prev, ...result.restored, boardStarted: true, dirty: true }));
  };

  // The keyboard shortcut (Cmd/Ctrl+Z, Shift+Cmd/Ctrl+Z). Reads the plain decision from
  // lib/design-history.ts rather than inlining any key-matching here, and defers entirely to the
  // browser's own text-box undo whenever the event's target is a text-entry field
  // (isTextEntryTarget) — deliberately NOT "whenever any input is focused", since Base UI renders
  // a slider's thumb as a real, focused `<input type="range">`, and blocking the shortcut there
  // would kill it exactly where a shaper most wants it right after a slider move.
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const shortcut = undoShortcut(event);
      if (shortcut === null) return;
      const target = event.target as { tagName?: string | null; type?: string | null; isContentEditable?: boolean } | null;
      if (isTextEntryTarget(target)) return;
      event.preventDefault();
      if (shortcut === "undo") undoEdit();
      else redoEdit();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
    // undoEdit/redoEdit close over history and historySnapshot freshly on every render, so
    // listing them too would rebind this listener every render for no behavioural difference —
    // the same posture the autosave effect above takes with performSave.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [history, historySnapshot]);

  const value: DesignContextValue = {
    outline: resolvedOutline,
    rocker: state.rocker,
    foil,
    rails: state.rails,
    fins: state.fins,
    volume: state.volume,
    finsImportTemplate: state.finsImportTemplate,
    railsImportFoilThickness: state.railsImportFoilThickness,
    boardName: state.boardName,
    finSystem: state.finSystem,
    blank: state.blank,
    modelId: state.modelId,
    boardOnScreen,
    locked: state.locked,
    startedFromBoard: state.startedFromBoard,
    setOpenBoardLocked,
    shop: state.shop,
    setOpenBoardShop,
    unlinkDeletedBoard,
    noteBoardRenamed,
    noteRenamed,
    flushAutosave,
    hasBoardInProgress: state.boardStarted,
    designSnapshotFields,
    isDirty: state.dirty,
    saveStatus: state.saveStatus,
    requestSave: performSave,
    canUndo: !state.locked && canUndo(history),
    canRedo: !state.locked && canRedo(history),
    undoEdit,
    redoEdit,
    updateOutline,
    updateRocker,
    updateFoil,
    pickBlank,
    setPlacement,
    setDeckSkin,
    setTipStyle,
    setFineTuneSurface,
    setFineTune,
    resetFineTune,
    setThinningStart,
    setThinningStartAutomatic,
    setBlankRocker,
    applyCustomRocker,
    removeBlank,
    applyPreset,
    applyModel,
    applyBoardFile,
    updateRailSection,
    pickBottomCut,
    updateBottomCut,
    setBottomClosesToPoint,
    setBottomTroughRun,
    setBottomWingRule,
    setChannelCount,
    setChannelRun,
    resetChannelAngle,
    setChannelLongest,
    updateChannels,
    toggleTailHardEdge,
    setTailHardEdgeBlendsFrom,
    setTailHardEdgeEndsAt,
    setNoseRailBlendsFrom,
    setNoseRailEndsAt,
    updateRailNudge,
    resetRailAdvanced,
    updateFins,
    updateVolume,
    setFinsImportTemplate,
    toggleRailsImportFoilThickness,
    setBoardName,
    setFinSystem,
    setModelId,
    markSaved,
    saveForFirstTime,
    snapshotFields,
    boardOnScreenNow,
    toggleImportDesignedBoard,
    outlineGeometry,
    baseOutlineGeometry,
    wingFinEdges,
    outlineGhostGeometry,
    preparedBlank,
    sideProfile,
    effectiveRails,
    railBands,
    bottom: state.bottom,
    bottomBoard,
    resolvedBottom,
    bottomSections,
    bottomSectionAt,
    railsOnBottom,
    railBandsOnBottom,
    railDomeNudgeTop,
    templateValues,
    railValues,
    effectiveFins,
    finPlacement,
    finImportedTail,
    finTailOutline,
    effectiveVolume,
    volumeResult,
    crossSectionVolume,
    quotedVolumeLitres,
    quotedVolumeLitresBeforeBottom,
  };

  return (
    <EditHoldContext.Provider value={editHold}>
      <DesignContext.Provider value={value}>{children}</DesignContext.Provider>
    </EditHoldContext.Provider>
  );
}

export function useDesign(): DesignContextValue {
  const ctx = useContext(DesignContext);
  if (!ctx) {
    throw new Error("useDesign must be used within a DesignProvider");
  }
  return ctx;
}
