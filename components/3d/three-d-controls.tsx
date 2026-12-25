"use client";

import { useState, type ComponentProps, type ReactNode, type RefObject } from "react";
import { useDesign } from "@/components/design/design-store";
import { BlendSliderRow } from "@/components/design/blend-slider-row";
import { LOCK_SUBJECT_FEATURE, lockedName, lockedNote, type LockSubject } from "@/components/locks/lock-copy";
import { LockedNote, PadlockInline } from "@/components/locks/padlock";
import { PlanLockDialog } from "@/components/locks/plan-lock-dialog";
import { PRO_FILE_COPY } from "@/components/pro-files/pro-file-copy";
import { Button, buttonVariants } from "@/components/ui/button";
import { useUnits } from "@/components/units-provider";
import type { Lock } from "@/lib/entitlements/lock";
import {
  formatHardEdgeBlendsFrom,
  formatHardEdgeEndsAt,
  hardEdgeBlendsFromSlider,
  hardEdgeEndsAtSlider,
} from "@/lib/geometry/blank-reasons";
import { hardEdgeBlendsFrom, hardEdgeEndsAt, noseBlendsFrom, noseEndsAt } from "@/lib/geometry/rail-bands";
import type { ViewName } from "@/lib/geometry/view-3d";
import { cn } from "@/lib/utils";
import { THREE_D_COPY } from "./three-d-copy";

/**
 * The 3D screen's side panel (Phase 16, UI-SPEC §1): the title block, then the panel's sections each `gap-5`
 * apart — the same outer column every design screen's sidebar uses (`fin-controls.tsx`, `rocker-editor.tsx`).
 * The shell adds Back and Next and the site footer after it.
 *
 * The panel reads the title, then VIEW with the four sliders under it, then Rail Blend Controls, folded, then EXPORT (the
 * founder's order, 2026-11-05, on every device). The `children` slot holds the sliders and the fold (`three-d-rack-controls.tsx`,
 * `ThreeDRailBlend`). Each block is a `flex flex-col gap-2` opening with its ruled heading. What the picture includes (Fins,
 * Blank, Contour Stripes, Wire View and the Room) lives in the canvas's corner, as icons beside Wide view (D-35,
 * `three-d-show-buttons.tsx`).
 */
export function ThreeDControls({
  children,
  onView,
  onReset,
  modeSwitch,
  sideWaits,
  drawingUnavailable,
  exportState,
  exportSwallowNote,
  exportChannelsNote,
  exportButtonRef,
  onExport,
  fileBeingMade = false,
  cadAvailability,
  stepLine,
  onExportStep,
  dxfLine,
  onExportDxf,
  brdLock = "open",
  stepLock = "open",
  dxfLock = "open",
}: {
  children?: ReactNode;
  /** One of the five buttons: what each does depends on the mode (the founder, 2026-11-05). */
  onView: (name: ViewName) => void;
  /** Back to the first view at 1x. */
  onReset: () => void;
  /** What a drag does (D-43), first in VIEW. */
  modeSwitch: ReactNode;
  /** On Turn the Board there is one view, so Side is dimmed with its reason. */
  sideWaits: boolean;
  /** True while a canvas message shows instead of the board (UI-SPEC §8): the view buttons have nothing to turn. */
  drawingUnavailable: boolean;
  /** What the export's status line says (UI-SPEC §7): nothing yet, the done line, the failed line, or why it waits. */
  exportState: ExportState;
  /** True on a swallow-tail board: the file writes the tail square, and a line under the export button says so. */
  exportSwallowNote: boolean;
  /** True on a board with channels: the file leaves them out, and a line under the export button says so. */
  exportChannelsNote: boolean;
  /** The Export button, so focus goes back to it when the preview dialog it opens is closed (quick 261112-dbi). */
  exportButtonRef?: RefObject<HTMLButtonElement | null>;
  /** Asks the server for the board file and opens its preview; nothing is downloaded until the preview's Save. */
  onExport: () => void;
  /**
   * True while any one of the three files is being made. The server makes one at a time per shaper, so the other buttons
   * wait until it is done (code review WR-01); a button already holding its file for the second tap still saves it.
   */
  fileBeingMade?: boolean;
  /** Whether the premium CAD buttons are locked, waiting for a board that can be drawn, or live (Phase 20, D-15; Phase 26). */
  cadAvailability: CadAvailability;
  /** Where the STEP button stands: idle, Preparing…, holding the file for Save STEP File, done, or a line under it. */
  stepLine: CadLineState;
  /** Asks the server for the STEP file inside the tap, or (two taps) saves the one it holds. */
  onExportStep: () => void;
  /** Where the 3D .dxf button stands, as the STEP button's. */
  dxfLine: CadDxfLineState;
  /** Asks the server for the 3D .dxf inside the tap, or (two taps) saves the one it holds. */
  onExportDxf: () => void;
  /** Is each file locked for this shaper (Phase 27, D-06)? One answer per file, so a tier may have one and not another. */
  brdLock?: Lock;
  stepLock?: Lock;
  dxfLock?: Lock;
}) {
  return (
    <div className="flex flex-col gap-5" data-three-d-controls>
      <div>
        <div className="text-lg leading-tight font-display text-surf-ink uppercase tracking-architectural font-extrabold">
          {THREE_D_COPY.title}
        </div>
        <div className="mt-0.5 text-sm text-surf-ink-muted font-normal">{THREE_D_COPY.subtitle}</div>
      </div>
      <ViewSection
        onView={onView}
        onReset={onReset}
        modeSwitch={modeSwitch}
        sideWaits={sideWaits}
        disabled={drawingUnavailable}
      />
      {children}
      <div className="flex flex-col gap-2">
        <ExportSection
          lock={brdLock}
          state={exportState}
          swallowNote={exportSwallowNote}
          channelsNote={exportChannelsNote}
          buttonRef={exportButtonRef}
          onExport={onExport}
          waits={fileBeingMade}
        />
        <CadExportSection
          stepLock={stepLock}
          dxfLock={dxfLock}
          availability={cadAvailability}
          fileBeingMade={fileBeingMade}
          stepLine={stepLine}
          onExportStep={onExportStep}
          dxfLine={dxfLine}
          onExportDxf={onExportDxf}
        />
      </div>
    </div>
  );
}

/**
 * The export's state, as its status line reads it (UI-SPEC §7). Since Phase 26 (D-03) the server makes the file: from the
 * tap until it arrives the line reads `working` ("Making the file…") and the button waits; then the preview opens. A
 * `note` is a line that says why nothing came (no connection, too many files this hour, or the failed words).
 */
export type ExportState =
  | { kind: "idle" }
  | { kind: "working" }
  | { kind: "done"; fileName: string; sliceCount: number }
  | { kind: "failed" }
  | { kind: "note"; text: string }
  | { kind: "cant-build" };

/**
 * Where the premium CAD buttons stand (Phase 20; Phase 26): `locked` for a free, signed-out or lapsed shaper (D-15);
 * `cant-build` when the board can't be drawn (the line under Export .brd File says why); `ready` otherwise. Nothing is
 * made until a button is pressed (D-01), so there is no state for a file being made ahead of the tap: each button carries
 * its own wait in its line state.
 */
export type CadAvailability = "locked" | "cant-build" | "ready";

/**
 * The STEP button's own state (Phase 26, D-01): `idle`; `preparing` from the tap until the server's answer (the button
 * reads Preparing… and waits); `ready`, the two-tap way's file held in the page for Save STEP File; `done`, the file saved
 * and the writer's count; or `note`, a line that says why nothing saved (failed, no connection, or the hour's cap).
 */
export type CadLineState =
  | { kind: "idle" }
  | { kind: "preparing" }
  | { kind: "ready" }
  | { kind: "done"; fileName: string; sections: number }
  | { kind: "note"; text: string };

/** The 3D .dxf button's own state, as the STEP button's, with the writer's two counts on its done line. */
export type CadDxfLineState =
  | { kind: "idle" }
  | { kind: "preparing" }
  | { kind: "ready" }
  | { kind: "done"; fileName: string; slices: number; faces: number }
  | { kind: "note"; text: string };

/** A ruled section heading, the sidebars' own (`fin-controls.tsx`'s `SectionHeading`). */
export function ThreeDSectionHeading({ children }: { children: ReactNode }) {
  return (
    <div className="mt-1.5 border-b border-surf-line-faint pb-2 text-xs font-display text-surf-ink uppercase tracking-architectural font-extrabold">
      {children}
    </div>
  );
}

/**
 * The tail rail's rows (D-30, the founder 2026-11-04: "I'd like that control on both the rails and the 3-D pages and they feed
 * each other. Changing one changes the other."; D-32: "Only the tail rail gets the users blend. The nose is a
 * default that always gets applied."): RAILS' own two tail rows — Tail Rail Blends From, then Tail Rail Ends At —
 * drawn exactly as RAILS draws them, reading and writing the very same two values on the board through the very
 * same readers, slider ranges and setters. There is one value, not two kept in step: move either here and RAILS'
 * row reads it, VOLUME's litres follow and the 3D board redraws; move it on RAILS and this row follows.
 *
 * Since D-32 the two rows bound the tail's whole rail character — Hard Edge, Family, Symmetrical, Single Tuck and
 * Sharp Bottom Tuck — so they are live Hard Edge ticked or not. One of the two is greyed, with a line saying which
 * slider to move, only while it has nowhere to go (`BlendSliderRow`, fast 221). They change the board,
 * so a locked board greys them as it greys RAILS' rows (`SliderRow` reads the lock itself) — unlike VIEW, which
 * only changes what is seen. Under D-32 the nose had no row here or anywhere; since the founder's reversal of
 * 2026-11-27 (quick 261127-kkw) it has its own two, `ThreeDNoseRail`, drawn above these.
 */
export function ThreeDTailRail() {
  const { effectiveRails, outline, setTailHardEdgeBlendsFrom, setTailHardEdgeEndsAt } = useDesign();
  const { system } = useUnits();
  const length = outline.length;
  const blendsFrom = hardEdgeBlendsFrom(effectiveRails, length);
  const endsAt = hardEdgeEndsAt(effectiveRails, length);
  const fromSlider = hardEdgeBlendsFromSlider(blendsFrom, endsAt, length, system);
  const endsSlider = hardEdgeEndsAtSlider(endsAt, blendsFrom, length, system);
  const fromText = formatHardEdgeBlendsFrom(blendsFrom, system);
  const endsText = formatHardEdgeEndsAt(endsAt, system);
  return (
    <div className="flex flex-col gap-2" data-three-d-tail-rail>
      <BlendSliderRow
        which="blendsFrom"
        tip="tail"
        label={`${THREE_D_COPY.tailRailBlendsFrom} — ${fromText}`}
        view={fromSlider}
        onChange={setTailHardEdgeBlendsFrom}
        sliderLabel={THREE_D_COPY.tailRailBlendsFromSlider}
        sliderValueText={THREE_D_COPY.tailRailFromTheTail(fromText)}
      />
      <BlendSliderRow
        which="endsAt"
        tip="tail"
        label={`${THREE_D_COPY.tailRailEndsAt} — ${endsText}`}
        view={endsSlider}
        onChange={setTailHardEdgeEndsAt}
        sliderLabel={THREE_D_COPY.tailRailEndsAtSlider}
        sliderValueText={THREE_D_COPY.tailRailFromTheTail(endsText)}
      />
    </div>
  );
}

/**
 * The nose rail's rows (quick 261127-kkw, the founder 2026-11-27: "I think we need to add a center to nose rail blend
 * control like we did for the tail"), `ThreeDTailRail`'s twin for the other tip: RAILS' own two nose rows — Nose Rail
 * Blends From, then Nose Rail Ends At, each measured from the nose — reading and writing the very same two values on
 * the board through the very same readers, slider ranges and setters. One value, not two kept in step: move either
 * here and RAILS' row reads it, VOLUME's litres follow and the 3D board redraws; move it on RAILS and this row
 * follows. Live as the tail's are, and greyed with the same line while one has nowhere to go; a locked board greys them (`SliderRow` reads the lock itself). On a board
 * that has never moved them they show 12" and the top of Ends At's slider, and the board is cut as it always was.
 * The group carries its own data attribute, so anything scoped to the tail's group still finds exactly two sliders.
 */
export function ThreeDNoseRail() {
  const { effectiveRails, outline, setNoseRailBlendsFrom, setNoseRailEndsAt } = useDesign();
  const { system } = useUnits();
  const length = outline.length;
  const blendsFrom = noseBlendsFrom(effectiveRails, length);
  const endsAt = noseEndsAt(effectiveRails, length);
  const fromSlider = hardEdgeBlendsFromSlider(blendsFrom, endsAt, length, system);
  const endsSlider = hardEdgeEndsAtSlider(endsAt, blendsFrom, length, system);
  const fromText = formatHardEdgeBlendsFrom(blendsFrom, system);
  const endsText = formatHardEdgeEndsAt(endsAt, system);
  return (
    <div className="flex flex-col gap-2" data-three-d-nose-rail>
      <BlendSliderRow
        which="blendsFrom"
        tip="nose"
        label={`${THREE_D_COPY.noseRailBlendsFrom} — ${fromText}`}
        view={fromSlider}
        onChange={setNoseRailBlendsFrom}
        sliderLabel={THREE_D_COPY.noseRailBlendsFromSlider}
        sliderValueText={THREE_D_COPY.noseRailFromTheNose(fromText)}
      />
      <BlendSliderRow
        which="endsAt"
        tip="nose"
        label={`${THREE_D_COPY.noseRailEndsAt} — ${endsText}`}
        view={endsSlider}
        onChange={setNoseRailEndsAt}
        sliderLabel={THREE_D_COPY.noseRailEndsAtSlider}
        sliderValueText={THREE_D_COPY.noseRailFromTheNose(endsText)}
      />
    </div>
  );
}

/**
 * Rail Blend Controls (the founder: "The tail rail section should be under a Rail Blend Controls collapsted by default
 * section."): RAILS' Advanced fold's idiom, a ruled heading with its ▾/▸ arrow. Folded until pressed, and open only while
 * the screen is: nothing here is saved. The fold itself only changes what shows, so a locked board keeps it; the rows
 * inside change the board, so a locked board greys those. The nose's two rows come first, then the tail's two, the
 * order RAILS' cards run (quick 261127-kkw).
 */
export function ThreeDRailBlend() {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col gap-2" data-three-d-rail-blend>
      <button
        type="button"
        data-lock-exempt
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="focus-ring-accent mt-1.5 flex w-full items-center justify-between border-b border-surf-line-faint pb-2 text-xs font-display text-surf-ink uppercase tracking-architectural font-extrabold coarse:min-h-11"
      >
        <span>{THREE_D_COPY.railBlendHeading}</span>
        <span aria-hidden>{open ? "▾" : "▸"}</span>
      </button>
      {open && (
        <>
          <div className="text-xs text-surf-ink-muted font-normal">{THREE_D_COPY.railBlendNote}</div>
          <ThreeDNoseRail />
          <ThreeDTailRail />
        </>
      )}
    </div>
  );
}

/** Where each view button sits in the six-column grid (UI-SPEC §1): three to a row, then two, then Reset alone. */
const VIEW_SPAN: Record<ViewName, string> = {
  deck: "col-span-2",
  bottom: "col-span-2",
  side: "col-span-2",
  nose: "col-span-3",
  tail: "col-span-3",
};

/**
 * VIEW: what a drag does, the five buttons and Reset View. On Turn the Board there is one view and only the board moves:
 * Deck and Bottom set that face up, Nose and Tail turn the board so that end is nearer you, and Side has nothing to do, so
 * it is dimmed with its reason in its tooltip, as Blank is on a hand-set board (`aria-disabled`, or the tooltip would never
 * show). On Walk Around they move you. The buttons are one-shot actions, never pressed toggles. They only change what is
 * seen, so a locked board keeps them (`data-lock-exempt`, UI-SPEC §9); they are dimmed only while the canvas shows a message.
 */
function ViewSection({
  onView,
  onReset,
  modeSwitch,
  sideWaits,
  disabled,
}: {
  onView: (name: ViewName) => void;
  onReset: () => void;
  modeSwitch: ReactNode;
  sideWaits: boolean;
  disabled: boolean;
}) {
  const button = cn(buttonVariants({ variant: "outline" }), "w-full");
  const view = (name: ViewName) => ({
    type: "button" as const,
    disabled,
    onClick: () => onView(name),
    className: cn(button, VIEW_SPAN[name]),
    children: THREE_D_COPY.views[name],
  });
  return (
    <div className="flex flex-col gap-2">
      <ThreeDSectionHeading>{THREE_D_COPY.viewHeading}</ThreeDSectionHeading>
      {modeSwitch}
      <div role="group" aria-label={THREE_D_COPY.viewsGroup} className="grid grid-cols-6 gap-2">
        <button data-lock-exempt {...view("deck")} />
        <button data-lock-exempt {...view("bottom")} />
        <button
          data-lock-exempt
          {...view("side")}
          title={sideWaits ? THREE_D_COPY.sideNeedsWalk : undefined}
          aria-disabled={sideWaits ? true : undefined}
          className={cn(view("side").className, sideWaits && "cursor-default opacity-50")}
        />
        <button data-lock-exempt {...view("nose")} />
        <button data-lock-exempt {...view("tail")} />
        <button type="button" data-lock-exempt disabled={disabled} onClick={onReset} className={cn(button, "col-span-6")}>
          {THREE_D_COPY.resetView}
        </button>
      </div>
    </div>
  );
}

/** Export .brd File's look, locked or not: full width, the screen's one accent fill. */
const EXPORT_BRD_CLASS = "w-full border-surf-on-accent bg-surf-accent text-surf-on-accent hover:bg-surf-accent/85";

/**
 * An export button the shaper's plan does not include, once charging is on (Phase 27, D-06, D-07): the same button in the
 * same place and colour with a small padlock before its words. It is never greyed and never waits, and a press opens the
 * lock window, which says what the file is for and which plan has it; the server is never asked. The window is this
 * button's own, so it goes with it when the plan gains the file. `data-lock-exempt`: it works on a locked board.
 */
function PadlockedExportButton({
  subject,
  text,
  ...look
}: {
  subject: Extract<LockSubject, "brd-export" | "step-export" | "dxf-export">;
  /** The button's own words, as an open one reads. */
  text: string;
} & Omit<ComponentProps<typeof Button>, "children" | "title" | "aria-label" | "onClick" | "disabled">) {
  const [windowOpen, setWindowOpen] = useState(false);
  const feature = LOCK_SUBJECT_FEATURE[subject];
  return (
    <>
      <LockedNote note={lockedNote(text, feature)}>
        <Button {...look} type="button" data-lock-exempt aria-label={lockedName(text, feature)} title="" onClick={() => setWindowOpen(true)}>
          <PadlockInline />
          {text}
        </Button>
      </LockedNote>
      <PlanLockDialog subject={subject} open={windowOpen} onOpenChange={setWindowOpen} />
    </>
  );
}

/**
 * EXPORT (UI-SPEC §1, §7; D-14, D-15 as amended by D-23): the screen's one accent-filled button, the note naming the
 * one program known to read the files, and a status line that is always in the page (empty until the first export)
 * so a screen reader hears the result.
 *
 * The button is dimmed when the board can't be built — there is no surface to write — and while the server makes the
 * file (Phase 26, D-03), its line reading "Making the file…". It stays live with no 3D
 * drawing (the files don't need it) and on a locked board (`data-lock-exempt`: exporting changes nothing, UI-SPEC §9).
 * The done line names the file in ink and counts the slices from the writer, never a typed number.
 *
 * Locked (Phase 27, D-06): once charging is on, for a shaper whose plan lacks it, the button has a padlock and a press
 * opens the lock window. The notes under it stay, and so does the status line, which reads the server's refusal if a plan
 * ended while the page was open.
 */
function ExportSection({
  lock,
  state,
  swallowNote,
  channelsNote,
  buttonRef,
  onExport,
  waits,
}: {
  lock: Lock;
  state: ExportState;
  swallowNote: boolean;
  channelsNote: boolean;
  buttonRef?: RefObject<HTMLButtonElement | null>;
  onExport: () => void;
  /** Another file is being made: the server makes one at a time, so this button waits. */
  waits: boolean;
}) {
  return (
    <div className="flex flex-col gap-2" data-three-d-export>
      <ThreeDSectionHeading>{THREE_D_COPY.exportHeading}</ThreeDSectionHeading>
      <div>
        {lock === "padlock" ? (
          <PadlockedExportButton ref={buttonRef} subject="brd-export" text={THREE_D_COPY.exportButton} className={EXPORT_BRD_CLASS} />
        ) : (
          <Button
            ref={buttonRef}
            type="button"
            data-lock-exempt
            disabled={state.kind === "cant-build" || state.kind === "working" || waits}
            onClick={onExport}
            className={EXPORT_BRD_CLASS}
          >
            {THREE_D_COPY.exportButton}
          </Button>
        )}
        <div className="mt-2 text-xs text-surf-ink-muted font-normal">{THREE_D_COPY.exportNote}</div>
        {swallowNote ? (
          <div className="mt-2 text-xs text-surf-ink-muted font-normal" data-three-d-export-swallow>
            {THREE_D_COPY.exportSwallowNote}
          </div>
        ) : null}
        {channelsNote ? (
          <div className="mt-2 text-xs text-surf-ink-muted font-normal" data-three-d-export-channels>
            {THREE_D_COPY.exportChannelsNote}
          </div>
        ) : null}
        <div
          role="status"
          aria-live="polite"
          data-three-d-export-status={state.kind}
          className={cn(
            "mt-2 text-xs font-normal",
            state.kind === "failed" || state.kind === "note" ? "text-surf-warning-ink" : "text-surf-ink-muted",
          )}
        >
          <ExportStatus state={state} />
        </div>
      </div>
    </div>
  );
}

/** The status line's words for each state; the done line is the copy's own, with the file's name alone in ink. */
function ExportStatus({ state }: { state: ExportState }) {
  switch (state.kind) {
    case "idle":
      return null;
    case "working":
      return THREE_D_COPY.exportWorking;
    case "failed":
      return THREE_D_COPY.exportFailed;
    case "note":
      return state.text;
    case "cant-build":
      return THREE_D_COPY.exportNothingYet;
    case "done": {
      // The copy's own done line, split where the file's name goes, so the sentence is never retyped here.
      const marker = "\u0000";
      const [before, after] = THREE_D_COPY.exportDone(marker, state.sliceCount).split(marker);
      return (
        <>
          {before}
          <span className="text-surf-ink">{state.fileName}</span>
          {after}
        </>
      );
    }
  }
}

/**
 * The premium CAD files under Export .brd File (Phase 20, UI-SPEC § 5, § 6, § 9): its own block, a sibling after the
 * `.brd`'s, so the `.brd`'s one status line stays the only one in that block. Two quieter outline buttons, stacked full
 * width — Export STEP File, then Export 3D .dxf File (the `.brd` keeps the one accent fill) — each `data-lock-exempt`
 * because saving a file changes nothing on a locked board, each with its own status line under it. Nothing under either
 * says anything about something left out: both files carry the notch, the wings and every BOTTOM cut, channels included.
 * Since Phase 26 (D-01) the server makes each file when its own button is pressed, and nothing before: the pressed button
 * alone reads `Preparing…`. The server makes one file at a time for a shaper, so while it is being made the other CAD
 * button and Export .brd File wait too, disabled with their words unchanged (`fileBeingMade`, code review WR-01); a
 * button already holding its file for the second tap still saves it. Then the file saves and the done line shows; or (the
 * two-tap way) the button reads Save STEP File or Save 3D .dxf File and the second tap saves it; or a line says why
 * nothing saved, in the failed line's ink, and the next press tries again.
 *
 * Locked until charging starts (D-15): the same two buttons, greyed by their labels alone (so their borders and focus
 * rings stay at full strength), with `aria-disabled` rather than `disabled` so Tab still reaches them and a screen reader
 * hears the one line under the pair, which says why for both; a press does nothing and there are no status lines. On a
 * board that can't be drawn both are `disabled` with no line of their own.
 *
 * Locked once charging is on (Phase 27, D-06): each button by its own lock, so a plan that has one file and not the other
 * opens the one and padlocks the other. A padlocked button is `PadlockedExportButton`, with no status line, and the
 * greyed pair and its one line are never drawn.
 */
function CadExportSection({
  stepLock,
  dxfLock,
  availability,
  fileBeingMade,
  stepLine,
  onExportStep,
  dxfLine,
  onExportDxf,
}: {
  stepLock: Lock;
  dxfLock: Lock;
  availability: CadAvailability;
  fileBeingMade: boolean;
  stepLine: CadLineState;
  onExportStep: () => void;
  dxfLine: CadDxfLineState;
  onExportDxf: () => void;
}) {
  const locked = availability === "locked";
  /** A button waits while the board can't be drawn, while its own file is being made, and while another file is (one at a time), unless it holds its own file for the second tap. */
  const disabled = (line: CadLineState | CadDxfLineState) =>
    availability === "cant-build" || line.kind === "preparing" || (fileBeingMade && line.kind !== "ready");
  /** A button's label: dimmed alone when locked (D-15), `Preparing…` while its file is made, its Save label while held. */
  const label = (text: string, save: string, line: CadLineState | CadDxfLineState) =>
    locked ? (
      <span className="opacity-50">{text}</span>
    ) : line.kind === "preparing" ? (
      THREE_D_COPY.exportPreparing
    ) : line.kind === "ready" ? (
      save
    ) : (
      text
    );
  return (
    <div className="flex flex-col gap-2" data-three-d-cad-export>
      {stepLock === "padlock" ? (
        <div>
          <PadlockedExportButton
            subject="step-export"
            text={THREE_D_COPY.exportStepButton}
            variant="outline"
            data-three-d-step
            className="w-full whitespace-nowrap"
          />
        </div>
      ) : (
        <div>
          <Button
            type="button"
            variant="outline"
            data-lock-exempt
            data-three-d-step
            disabled={disabled(stepLine)}
            aria-disabled={locked ? "true" : undefined}
            aria-describedby={locked ? "three-d-cad-locked" : undefined}
            onClick={() => {
              if (!locked) onExportStep();
            }}
            className="w-full whitespace-nowrap aria-disabled:pointer-events-none"
          >
            {label(THREE_D_COPY.exportStepButton, PRO_FILE_COPY.saveStep, stepLine)}
          </Button>
          {locked ? null : (
            <div role="status" aria-live="polite" data-three-d-step-status={stepLine.kind} className={cadLineClass(stepLine.kind)}>
              {stepLine.kind === "note" ? (
                stepLine.text
              ) : stepLine.kind === "done" ? (
                <CadDoneLine fileName={stepLine.fileName} line={(file) => THREE_D_COPY.exportStepDone(file, stepLine.sections)} />
              ) : null}
            </div>
          )}
        </div>
      )}
      {dxfLock === "padlock" ? (
        <div>
          <PadlockedExportButton
            subject="dxf-export"
            text={THREE_D_COPY.exportDxfButton}
            variant="outline"
            data-three-d-dxf
            className="w-full whitespace-nowrap"
          />
        </div>
      ) : (
        <div>
          <Button
            type="button"
            variant="outline"
            data-lock-exempt
            data-three-d-dxf
            disabled={disabled(dxfLine)}
            aria-disabled={locked ? "true" : undefined}
            aria-describedby={locked ? "three-d-cad-locked" : undefined}
            onClick={() => {
              if (!locked) onExportDxf();
            }}
            className="w-full whitespace-nowrap aria-disabled:pointer-events-none"
          >
            {label(THREE_D_COPY.exportDxfButton, PRO_FILE_COPY.saveDxf, dxfLine)}
          </Button>
          {locked ? null : (
            <div role="status" aria-live="polite" data-three-d-dxf-status={dxfLine.kind} className={cadLineClass(dxfLine.kind)}>
              {dxfLine.kind === "note" ? (
                dxfLine.text
              ) : dxfLine.kind === "done" ? (
                <CadDoneLine
                  fileName={dxfLine.fileName}
                  line={(file) => THREE_D_COPY.exportDxfDone(file, dxfLine.slices, dxfLine.faces)}
                />
              ) : null}
            </div>
          )}
        </div>
      )}
      {locked ? (
        <div id="three-d-cad-locked" data-three-d-cad-locked className="text-xs text-surf-ink-muted font-normal">
          {THREE_D_COPY.exportCadLocked}
        </div>
      ) : null}
    </div>
  );
}

/**
 * A CAD button's status line: the `.brd`'s own (`mt-2 text-xs font-normal`) plus `empty:mt-0`, so an idle line costs no
 * air between the buttons; the failed line's warning ink for a line that says why nothing saved.
 */
const cadLineClass = (kind: CadLineState["kind"]) =>
  cn("mt-2 text-xs font-normal empty:mt-0", kind === "note" ? "text-surf-warning-ink" : "text-surf-ink-muted");

/** A CAD button's done line: the copy's own line, split where the file's name goes so it alone is in ink. */
function CadDoneLine({ fileName, line }: { fileName: string; line: (file: string) => string }) {
  const marker = "\u0000";
  const [before, after] = line(marker).split(marker);
  return (
    <>
      {before}
      <span className="text-surf-ink">{fileName}</span>
      {after}
    </>
  );
}
