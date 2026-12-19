"use client";

import { LocateFixedIcon, Maximize2Icon, Minimize2Icon, PanelLeftCloseIcon, PanelLeftOpenIcon } from "lucide-react";
import { useDesign } from "@/components/design/design-store";
import type { ViewerOrientation } from "@/components/viewer/callout-primitives";
import { ViewerToolbar, ViewerToolbarButton } from "@/components/viewer/toolbar-button";
import { ViewerZoomControl, ViewerZoomProvider } from "@/components/viewer/zoom-viewport";
import type { OutlineSpec } from "@/lib/geometry/board";
import { FinPlacementIcon } from "./fin-placement-icon";
import { OutlineViewer } from "./outline-viewer";
import { PhotoChip } from "./photo-chip";
import type { PhotoGuideState } from "./photo-guide-store";
import { WingCloseUp } from "./wing-close-up";

/**
 * The WINGS tab's content on the TEMPLATE page (quick 261014-wii, 2026-10-14, D3, P9): its own
 * toolbar and the tail close up. Lives in its own file so `outline-editor.tsx` keeps exactly the
 * toolbar-button count `components/viewer/toolbar-button.test.ts` pins.
 *
 * One pop-up, not two (quick 261015-hz7, D6): the founder, 2026-10-15 — "There's currently two
 * popups. I only want the second one." The floating "No wings yet" card that sat over the empty tab
 * is gone, so the empty ADD WINGS tab draws the bare tail with no wing; the sidebar's "+ Add a wing"
 * (on a phone, in the stacked controls under the drawing) is the way in, and the "Dial in your wing
 * placement" pop-up still opens every time a board goes from no wings to one.
 *
 * The toolbar has the two buttons sketch 014's WINGS toolbar has, drawn exactly like the
 * VIEWER's: Show/Hide drag points (the wings' grab points follow it, D5) and wide view — and,
 * since 2026-10-17, the whole-board toggle described at the end of this comment, and, since
 * 2026-10-18 (quick 261018-e6w), Show/Hide fin placement (the same state as the VIEWER's).
 * The close-up is never turned (P4). The handlers are the editor's, so the two tabs share one
 * construction setting and one wide view.
 *
 * Zoom, like the VIEWER (quick 261015-my3, 2026-10-15, D7) — the founder: "wings tab also needs zoom
 * capabilities like the viewer." The panel holds its own `ViewerZoomProvider` (a provider renders no
 * element, so the layout is untouched), and the zoom row sits under the toolbar's icons exactly as on
 * the VIEWER. The panel unmounts when the tab changes, so each tab starts at 1x; nothing is saved.
 *
 * The whole board, without leaving the tab (fast task, 2026-10-17) — the founder: "the wings tab
 * needs a toggle button to see the full board or zoomed in tail section. It kinda sucks to keep going
 * back and forth. On the full board view ... all the dim cards should display." A third toolbar
 * button swaps the close-up for the VIEWER's own drawing of the whole board — every dimension card
 * (LENGTH, the widths, WP OFFSET, TAIL BLOCK, the wings' own chips) drawn as the VIEWER draws them —
 * while the sidebar keeps the wing controls, so a wing can be tuned with the whole board in view.
 * The choice is the editor's, so it holds across trips to the VIEWER tab and back; never saved. Each
 * view starts at 1x (the zoom provider is keyed on it).
 *
 * The traced photo (Phase 23, D-15, D-03): `outline-editor.tsx` hands TEMPLATE's photo here as the `photo` prop, and it
 * goes on to whichever drawing is shown — the close-up or the whole board — drawn under the board on the same two tips
 * as the VIEWER's. The chip sits in the panel's bottom-right corner as on the VIEWER, with its eye and its ×; WINGS has
 * no Camera, so its words are a plain label here (flagged for the founder). Nothing is added to the toolbar (D-21).
 */
export interface WingsPanelProps {
  outline: OutlineSpec;
  showConstruction: boolean;
  onToggleConstruction: () => void;
  showFins: boolean;
  onToggleShowFins: () => void;
  wideView: boolean;
  onToggleWideView: () => void;
  /** Which way the VIEWER tab draws the board, so the close-up's lines match its weight (D1) — and
   * which way the whole-board view draws it. */
  viewerOrientation: ViewerOrientation;
  /** True while the tab shows the whole board instead of the tail close-up. */
  wholeBoard: boolean;
  onToggleWholeBoard: () => void;
  /** TEMPLATE's traced photo (Phase 23, D-15, D-18), or null; handed on to the drawing and the chip, never kept. */
  photo?: PhotoGuideState | null;
}

export function WingsPanel({
  outline,
  showConstruction,
  onToggleConstruction,
  showFins,
  onToggleShowFins,
  wideView,
  onToggleWideView,
  viewerOrientation,
  wholeBoard,
  onToggleWholeBoard,
  photo = null,
}: WingsPanelProps) {
  const { outlineGeometry, baseOutlineGeometry, finPlacement, updateOutline, locked: boardLocked, wingFinEdges } =
    useDesign();

  return (
    <div className="relative flex min-h-0 flex-1">
      <ViewerZoomProvider key={wholeBoard ? "whole-board" : "tail"}>
      <ViewerToolbar>
        <ViewerToolbarButton
          onClick={onToggleConstruction}
          pressed={showConstruction}
          // The "(the wing's too)" note the WINGS sidebar's tick box carried (the founder's own
          // words, quick 261017-vdh) lives on the button now that the tick box is gone (R3): here
          // the drag points include the wings' grab points. The tooltip follows the label.
          label={showConstruction ? "Hide drag points (the wing's too)" : "Show drag points (the wing's too)"}
        >
          <LocateFixedIcon className="size-6" />
        </ViewerToolbarButton>
        <ViewerToolbarButton
          onClick={onToggleWideView}
          pressed={wideView}
          label={wideView ? "Show the sidebar" : "Hide the sidebar for a wider view"}
          title={wideView ? "Show the sidebar" : "Wide view"}
          // As the VIEWER's own: a phone has no sidebar to hide (09-REVIEW.md CR-01).
          className="max-shell:hidden"
        >
          {wideView ? <PanelLeftOpenIcon className="size-6" /> : <PanelLeftCloseIcon className="size-6" />}
        </ViewerToolbarButton>
        <ViewerToolbarButton
          onClick={onToggleWholeBoard}
          pressed={wholeBoard}
          label={wholeBoard ? "Show the tail close-up" : "Show the whole board"}
          title={wholeBoard ? "Tail close-up" : "Whole board"}
        >
          {wholeBoard ? <Minimize2Icon className="size-6" /> : <Maximize2Icon className="size-6" />}
        </ViewerToolbarButton>
        <ViewerToolbarButton
          onClick={onToggleShowFins}
          pressed={showFins}
          label={showFins ? "Hide fin placement" : "Show fin placement"}
          // Quick 261018-e6w (R2): the same state as the VIEWER's fin-placement button, appended last
          // so nothing that exists moves. It only changes what is drawn, so a locked board keeps it.
        >
          <FinPlacementIcon className="size-6" />
        </ViewerToolbarButton>
      </ViewerToolbar>
      {/* The zoom level and its buttons, in their own row under the icons (D7). */}
      <ViewerZoomControl />

      <div className="relative h-full min-h-0 w-full min-w-0">
        {wholeBoard ? (
          <OutlineViewer
            geometry={outlineGeometry}
            outline={outline}
            showConstruction={showConstruction}
            // As the VIEWER: a locked board has no grab points (quick 261008-lsy).
            onOutlineDrag={boardLocked ? undefined : updateOutline}
            finMarks={finPlacement.marks}
            hideFinMarks={!showFins}
            pinCalloutText
            orientation={viewerOrientation}
            photo={photo}
          />
        ) : (
        <WingCloseUp
          geometry={outlineGeometry}
          baseGeometry={baseOutlineGeometry}
          outline={outline}
          finMarks={finPlacement.marks}
          showFins={showFins}
          showConstruction={showConstruction}
          // Plan 02 (D5): the grab points write the whole wings list back. A locked board has none —
          // no handler, no grab areas, no press handling (the VIEWER's own rule); the store's lock
          // guard backs it.
          onWingsChange={boardLocked ? undefined : (wings) => updateOutline({ wings })}
          edges={wingFinEdges}
          viewerOrientation={viewerOrientation}
          photo={photo}
        />
        )}
      </div>
      </ViewerZoomProvider>
      {/* Phase 23 (D-03): the chip, as on the VIEWER, outside the zoom provider so it never zooms or pans. WINGS has no
          Camera, so its words open nothing, and it is drawn in its trimmed form (`Photo 35%`, the eye, the ×) at every
          width. At a computer's width it takes the bottom-left corner as on the VIEWER (the Undo pair owns the
          bottom-right). Below it, in the tail close-up, it takes the bottom-left too, under the wing cards' gutter: the
          tail sits right of the panel's middle and reaches the bottom-right corner (measured 2026-12-18: there the chip
          lay on the default board's tail on an iPhone). The whole-board view keeps the VIEWER's bottom-right below the
          line, since its TAIL BLOCK card holds the bottom-left. */}
      <PhotoChip photo={photo} compact className={wholeBoard ? undefined : "right-auto left-0"} />
    </div>
  );
}
