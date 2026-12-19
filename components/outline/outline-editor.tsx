"use client";

import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { GhostIcon, LocateFixedIcon, PanelLeftCloseIcon, PanelLeftOpenIcon, PrinterIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDesign } from "@/components/design/design-store";
import type { ViewerOrientation } from "@/components/viewer/callout-primitives";
import { RotateBoardIcon, ViewerToolbar, ViewerToolbarButton } from "@/components/viewer/toolbar-button";
import { ViewerZoomControl, ViewerZoomProvider } from "@/components/viewer/zoom-viewport";
import { ExportPreviewDialog } from "@/components/template/export-preview-dialog";
import { DesignScreenShell } from "@/components/design/design-screen-shell";
import * as ViewerMedia from "@/components/design/use-viewer-media";
import { buildOutlinePresetSource } from "@/lib/geometry/preset-source";
import { OutlineControls } from "./outline-controls";
import { BoardNameTab } from "@/components/design/board-name-tab";
import { TabbedPanel } from "@/components/viewer/tabbed-panel";
import { OutlineViewer } from "./outline-viewer";
import { FinPlacementIcon } from "./fin-placement-icon";
import { WingControls } from "./wing-controls";
import { WingsPanel } from "./wings-panel";
import { WingDialInDialog } from "./wing-dial-in-dialog";
import { PhotoChip } from "./photo-chip";
import { PhotoGuideButton } from "./photo-guide-button";
import { PhotoGuideHost, usePhotoGuideHost } from "./photo-guide-host";
import { TemplateGuide } from "@/components/guide/template-guide";
import { useUnits } from "@/components/units-provider";
import { nextWing } from "@/lib/geometry/wings";

/** TEMPLATE's tabs (quick 261014-wii, D3): the whole board, the tail close up with its wings, and (Phase 18,
 * D-01) the GUIDE, last. */
type TemplateTab = "viewer" | "wings" | "guide";

/**
 * Whether fin placement (the FINS marks drawn on TEMPLATE's board) is showing, remembered for the
 * visit. Off when TEMPLATE first opens (the founder, 2026-10-18: "Default = off"); kept while the
 * shaper moves between the six screens — which is what keeps D4's "Dial in your wing placement →
 * Open FINS → back" round trip showing the fins the first wing switched on, since leaving TEMPLATE
 * unmounts this screen and loses its state; forgotten on a reload. Screen state, never saved. The
 * server never writes it (only click handlers do, below), so the server's HTML always says off and
 * hydration matches.
 */
let finPlacementShownThisVisit = false;

function subscribeNever() {
  return () => {};
}

/**
 * False in the server's HTML and on the very first client render, true from the next render on —
 * "the page has woken up". A `useSyncExternalStore` with a subscription that never fires: React
 * hydrates with the server snapshot, then re-renders at once with the client one. Used to bring
 * the drag points on one render after hydration (see the D-02 block in `OutlineEditor`).
 */
function useAfterHydration(): boolean {
  return useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );
}

/**
 * Reads the design state from the shared `DesignProvider` (components/design/design-store.tsx)
 * instead of owning it locally — this screen is one of four views onto a single board design.
 * `showConstruction` stays local: it's a view preference, not design data. Everything from the
 * store is millimetres; inches exist only inside the controls/viewer where a label or slider
 * value is rendered.
 *
 * Development-only: below `OutlineControls` this file also renders a "Copy preset values" button,
 * gated on `process.env.NODE_ENV === "development"` so the bundler dead-code-eliminates it from
 * production. It reads the live `outline` back out as pasteable `lib/geometry/presets.ts` source —
 * this is how a `BoardPreset` gets shaper-tuned in the real editor (CONTEXT.md D-03) rather than
 * hand-guessed. The text itself comes from `buildOutlinePresetSource` in
 * `lib/geometry/preset-source.ts`, shared with the ROCKER, RAILS and FINS screens since 2026-09-14 —
 * that file's header says why the four builders moved out of their editors together.
 */

export function OutlineEditor() {
  const { outline, updateOutline, outlineGeometry, outlineGhostGeometry, finPlacement, locked, wingFinEdges } =
    useDesign();
  const [justCopiedPreset, setJustCopiedPreset] = useState(false);
  /** View state, like the construction override below — not design data, and deliberately not a
   * stored preference (D-03), so a reload always comes back vertical. Still what the rotate
   * button writes to and what a fine pointer displays unchanged (D-10); on a coarse pointer
   * `boardOrientation` below ignores it entirely in favour of the device's own orientation. */
  const [orientation, setOrientation] = useState<ViewerOrientation>("vertical");
  /** The drag points' default, as an explicit override rather than the overlay's own on/off flag:
   * `null` means "no explicit choice yet, use the default (on, once the page has woken up)";
   * `true`/`false` means the shaper (or wide view, below) has said so directly. Reading
   * `showConstruction` as `constructionOverride ?? afterHydration` — a plain computed value, never
   * its own piece of state a render-time or effect setState call would have to keep in sync — is
   * what lets the overlay start on without ever calling setState outside an event handler (this
   * codebase's lint config rejects both; a render-time setState caused a real bug in plan 02-05). */
  const [constructionOverride, setConstructionOverride] = useState<boolean | null>(null);
  /** Wide view hides the `aside` below so `main` gets the full window width. Also local view
   * state, not design data, deliberately not persisted — a reload always comes back with the
   * sidebar showing. `preWideViewConstruction` remembers whatever the construction overlay was
   * showing before wide view forced it on, so leaving wide view restores it rather than leaving
   * the shaper on a setting they never chose. */
  const [wideView, setWideView] = useState(false);
  const [preWideViewConstruction, setPreWideViewConstruction] = useState(false);
  /** Whether the last-edit ghost is showing (P-4, quick 260930-lia): view state, like `orientation`
   * and `constructionOverride` above, not design data — deliberately not a stored preference. The
   * ghost itself is session-only (the undo history behind it is never saved), so a remembered
   * "off" would outlive the very thing it hides; the neighbouring construction-lines toggle
   * already behaves the same way. On by default, so a reload or a return to TEMPLATE always
   * brings it back showing. */
  const [showGhost, setShowGhost] = useState(true);
  /** The tab the shaper last picked (quick 261014-wii, D3) — view state, never saved, so coming back
   * to TEMPLATE always opens on VIEWER. */
  const [requestedTab, setRequestedTab] = useState<TemplateTab>("viewer");
  const { system } = useUnits();
  const wings = outline.wings ?? [];
  const wingCount = wings.length;
  /** Show fin placement (quick 261014-wii, D4, P6; a toolbar button since quick 261018-e6w): screen
   * state like Show construction, never saved. Starts off, and is carried across screens for the
   * visit by `finPlacementShownThisVisit` above. */
  const [showFins, setShowFinsState] = useState(finPlacementShownThisVisit);
  function setShowFins(next: boolean) {
    finPlacementShownThisVisit = next;
    setShowFinsState(next);
  }
  /** The WINGS tab's whole-board view instead of the tail close-up (fast task, 2026-10-17) — view
   * state, never saved, kept here so it holds across trips to the VIEWER tab and back. */
  const [wingsWholeBoard, setWingsWholeBoard] = useState(false);
  /** The "Dial in your wing placement" pop-up (D4), opened by the first wing. */
  const [dialInOpen, setDialInOpen] = useState(false);
  /** The photo guide (Phase 23): a photo of a real board traced under the outline. View state, never saved — the photo
   * lives in its own store outside the design state, and reaches the drawing only as the VIEWER's `photo` prop below. */
  const photoGuide = usePhotoGuideHost();
  const templateTabs = [
    { id: "viewer" as const, label: "VIEWER" },
    { id: "wings" as const, label: wingCount === 0 ? "ADD WINGS" : `WINGS · ${wingCount}` },
    { id: "guide" as const, label: "GUIDE" },
  ];
  const activeTab: TemplateTab = requestedTab;

  /** "+ Add a wing" and "+ Add wing 2", the sidebar's button (D3; the empty tab's card went in quick 261015-hz7, D6). */
  function handleAddWing() {
    // The first wing locks to the front fin's trailing edge when the fin setup has one (D8).
    updateOutline({ wings: [...wings, nextWing(wings, wingFinEdges, outlineGeometry, system)] });
    // D4, P6, D7: the first wing switches Show fin placement on and asks the shaper to dial it in against
    // FINS — every time the board goes from no wings to one, as sketched. This is a response to
    // adding a wing, not a default: the founder confirmed it stays (2026-10-18, R2).
    if (wingCount === 0) {
      setShowFins(true);
      setDialInOpen(true);
    }
  }

  // D-09/D-10: on a coarse (touch) pointer only, the board follows the phone's own orientation —
  // nose-up in portrait, flat in landscape — computed fresh every render, never stored. On a fine
  // pointer `coarsePointer` is false for the life of the component, so `boardOrientation` is
  // always just `orientation` and the rotate button behaves exactly as it does today (D-10).
  const coarsePointer = ViewerMedia.useCoarsePointer();
  const portraitViewport = ViewerMedia.usePortraitViewport();
  const boardOrientation: ViewerOrientation = coarsePointer
    ? portraitViewport
      ? "vertical"
      : "horizontal"
    : orientation;

  // D-02: the drag points — the five drag targets, their guide chords and knot dots — start ON on
  // every device (the founder, 2026-10-18: "Default = on (shaded)"; until then they were on only
  // for a touch pointer and a computer kept them behind the toggle). Once the shaper presses the
  // drawing's button they stay whatever it last said: screen state, never saved, and — unlike fin
  // placement — not carried across screens, so coming back to TEMPLATE shows them again. They come
  // on one render after hydration, never in the server's HTML, because a WebKit browser (every
  // iPhone and Mac Safari) computes a drag point's position a hair differently from the server in
  // the last digit and React would report a hydration mismatch (measured 2026-10-18). The board
  // itself is never late.
  const afterHydration = useAfterHydration();
  const showConstruction = constructionOverride ?? afterHydration;

  function handleToggleConstruction() {
    setConstructionOverride(!showConstruction);
  }

  function handleToggleWideView() {
    if (wideView) {
      setConstructionOverride(preWideViewConstruction);
      setWideView(false);
    } else {
      setPreWideViewConstruction(showConstruction);
      setConstructionOverride(true);
      setWideView(true);
    }
  }

  function handleCopyPreset() {
    const text = buildOutlinePresetSource(outline);
    console.log(text);
    setJustCopiedPreset(true);
    navigator.clipboard.writeText(text).catch(() => {
      // Clipboard write rejected (unavailable or permission denied) — the console.log above already
      // carries the same text, so this is a silent no-op rather than a thrown error.
    });
    window.setTimeout(() => setJustCopiedPreset(false), 1500);
  }

  // The viewer panel's content: the four toolbar buttons plus the drawing itself. Pulled out of
  // the JSX tree into a variable, rather than written twice, because wide view (below) swaps out
  // the chrome AROUND this content — not the content itself — and two copies of ~40 lines of
  // absolutely-positioned buttons is exactly the kind of duplication that drifts.
  // On a short screen (a phone held sideways) the toolbar's box is measured and handed to the drawing, so a station
  // read-out that would lie under it slides clear (quick 261114-loa, the founder: "move the readings clear"). On any
  // other screen nothing is handed over and the drawing is exactly what it always was.
  const shortScreen = ViewerMedia.useShortScreen();
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [toolbarBox, setToolbarBox] = useState<{ width: number; height: number } | null>(null);
  useLayoutEffect(() => {
    const el = toolbarRef.current;
    if (!shortScreen || !el) {
      setToolbarBox(null);
      return;
    }
    const measure = () => {
      const width = el.offsetWidth;
      const height = el.offsetHeight;
      setToolbarBox((prev) => (prev && prev.width === width && prev.height === height ? prev : { width, height }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [shortScreen]);

  const viewerContent = (
    // `relative` makes this div — the viewer panel's own content area — the positioning
    // context for the rotate button below, per D-06: the button sits INSIDE the panel's
    // content, absolutely positioned over the drawing, not in a header row beside the
    // panel title (the mockup had it there and the founder explicitly corrected this) and
    // not inline with the VIEWER tab. `TabbedPanel` itself is untouched.
    <div className="relative flex min-h-0 flex-1 items-stretch justify-center gap-6">
      {/* Quick 261007-fnz, plan 02 (2026-10-07): the drawing zooms exactly as ROCKER's does — the
          wheel, a trackpad or two-finger pinch, a drag to pan once zoomed in, double-click or
          double-tap back to 1x, and the zoom row under the icons. The level lives in this provider
          only, never saved (D2), keyed on the board's orientation so turning the board starts again
          at 1x (P9). A provider renders no element, so the panel's layout is untouched. */}
      <ViewerZoomProvider key={boardOrientation}>
      <ViewerToolbar boxRef={toolbarRef}>
        <ViewerToolbarButton
          onClick={() => setOrientation((o) => (o === "vertical" ? "horizontal" : "vertical"))}
          label={
            orientation === "vertical"
              ? "Rotate the board to horizontal"
              : "Rotate the board to vertical"
          }
          title="Rotate the board"
          // D-05/D-11: the rotate button's one job on a phone is done by turning the phone, so it
          // is absent below the shell breakpoint — the first of the phase's three removed
          // controls (wide view, on the toolbar button below, is the third, added after the
          // post-execution code review — see 09-REVIEW.md CR-01). Now gated on width AND pointer
          // (quick task 260909-h3g): on any coarse pointer, `boardOrientation` above follows the
          // device's own orientation query and never reads this button's state, so the button
          // had nothing to do. That surfaced on a phone held sideways — 844px on an iPhone 14,
          // 863px on a Pixel 7, both wider than the 820px shell breakpoint, so the width rule
          // alone let the dead button back on screen. A touchscreen laptop hits the same case and
          // is covered by the same rule. A mouse-driven desktop is unaffected at every width.
          className="max-shell:hidden coarse:hidden"
        >
          <RotateBoardIcon className="size-6" />
        </ViewerToolbarButton>
        <ExportPreviewDialog
          trigger={
            // This button has no ON state to hold a fill after the pointer leaves — the dialog
            // it opens covers the drawing, so any fill painted on the button underneath would be
            // invisible while the dialog is open and only flash as it closes, which is why it
            // carries no `pressed` prop at all. It is the row's corner item whenever Rotate is
            // hidden (quick task 260909-hd9): `ViewerToolbar`'s `flex-row-reverse` packs it
            // there automatically, no position of its own required.
            <ViewerToolbarButton label="Print Template">
              <PrinterIcon className="size-6" />
            </ViewerToolbarButton>
          }
        />
        <ViewerToolbarButton
          onClick={handleToggleConstruction}
          pressed={showConstruction}
          label={showConstruction ? "Hide drag points" : "Show drag points"}
          // Icon is LocateFixedIcon, not a ruler: it echoes the draggable control point drawn on
          // the construction overlay itself (components/outline/outline-viewer.tsx's drag
          // targets — a ring with a filled centre dot, plus tick marks reads closest to
          // LocateFixed of the candidates lucide-react offers), so the button previews the very
          // glyph the shaper is about to see on the board.
        >
          <LocateFixedIcon className="size-6" />
        </ViewerToolbarButton>
        <ViewerToolbarButton
          onClick={handleToggleWideView}
          pressed={wideView}
          label={wideView ? "Show the sidebar" : "Hide the sidebar for a wider view"}
          title={wideView ? "Show the sidebar" : "Wide view"}
          // 09-REVIEW.md CR-01: on a phone the drawing already has the whole width and the
          // controls are the entire column stacked beneath it, so there is nothing to widen —
          // pressing this button would only hide every control, with no way back (the small icon
          // that caused it would be gone too). Absent below the shell breakpoint, gated on width
          // alone — unlike Rotate above, which is now gated on the pointer too — because a
          // touchscreen laptop at desktop width genuinely does have a sidebar to hide, so this
          // button still does its real job there. `DesignScreenShell` also refuses to fully drop
          // the controls on a phone even if `wideView` is somehow still true, belt-and-suspenders
          // for a desktop shaper who narrows the window after pressing this.
          className="max-shell:hidden"
        >
          {wideView ? <PanelLeftOpenIcon className="size-6" /> : <PanelLeftCloseIcon className="size-6" />}
        </ViewerToolbarButton>
        <ViewerToolbarButton
          onClick={() => setShowFins(!showFins)}
          pressed={showFins}
          label={showFins ? "Hide fin placement" : "Show fin placement"}
          // Quick 261018-e6w (R2): fin placement became a toolbar button, off until pressed (or until
          // the board's first wing switches it on). APPENDED after the buttons above, so nothing that
          // exists moves; the ghost below stays last (P-3); and on an upright phone it lands 80 px in
          // from the corner on both tabs, so switching tabs never moves it under the thumb. It draws
          // at every width and pointer, and it only changes what is drawn, never the board, so a
          // locked board keeps it usable (R4).
        >
          <FinPlacementIcon className="size-6" />
        </ViewerToolbarButton>
        {outlineGhostGeometry !== null && (
          // Appended LAST (P-3): `ViewerToolbar`'s `flex-row-reverse` growth rule means the last
          // child in the JSX lands at the row's FAR LEFT, so every button above keeps the exact
          // slot it has always had — nothing moves when this one shows up. It exists only once
          // there is a ghost to hide (`outlineGhostGeometry !== null`), the same "nothing new
          // appears until there is something to act on" rule the phone undo bar already follows
          // in this app — so a freshly opened board's toolbar holds the buttons above and
          // nothing more (the fin-placement button joined them in quick 261018-e6w). It draws at 34px like its neighbours (P-7) and at every width and pointer
          // type, unlike Rotate/Wide View above: the ghost is as useful on a phone as on a mouse.
          <ViewerToolbarButton
            onClick={() => setShowGhost((v) => !v)}
            pressed={showGhost}
            label={showGhost ? "Hide the ghost of the last edit" : "Show the ghost of the last edit"}
          >
            <GhostIcon className="size-6" />
          </ViewerToolbarButton>
        )}
        {/* Phase 23 (D-01): the Camera, appended after everything above, so it is always the row's leftmost button and
            every button that was there keeps its place; it steps one place left when the ghost button appears. Drawn
            at every width and pointer: tracing a photo is as useful on a phone as on a computer. */}
        <PhotoGuideButton host={photoGuide} />
      </ViewerToolbar>
      {/* The zoom level and its buttons, in their own row under the icons (P2). */}
      <ViewerZoomControl />
      <div className="flex min-h-0 max-h-full min-w-[340px] flex-1 flex-col items-center">
        <div className="relative flex min-h-0 w-full flex-1 justify-center">
          {/* A plain filled box — the drawing sizes itself inside it via preserveAspectRatio.
              No aspect-ratio wrapper: the viewBox widens for wide boards, so any ratio pinned
              here would fight it, and a card that demands a height from its own contents is
              what broke the print sheet (see OutlineViewer's svg). Tried deriving the ratio
              from `outlineViewMetrics` to kill the side letterboxing; as a flex item it
              resolved its width from the wrong basis and collapsed the drawing to 0.41 scale.
              The centred letterbox is the better trade. */}
          <div className="relative h-full min-h-0 w-full min-w-0">
            <OutlineViewer
              geometry={outlineGeometry}
              outline={outline}
              showConstruction={showConstruction}
              ghostGeometry={showGhost ? outlineGhostGeometry : null}
              // A locked board has no grab points: the viewer draws no hit targets and attaches no
              // handlers when this is omitted (quick 261008-lsy). The store's guard backs it.
              onOutlineDrag={locked ? undefined : updateOutline}
              finMarks={finPlacement.marks}
              topRightClearPx={toolbarBox}
              // D4: Show fin placement puts the fin marks on the VIEWER too — marks only, no dims.
              hideFinMarks={!showFins}
              pinCalloutText
              orientation={boardOrientation}
              // Phase 23 (D-18): the one place the traced photo is handed to a drawing.
              photo={photoGuide.photo}
            />
          </div>
        </div>
      </div>
      </ViewerZoomProvider>
      {/* Phase 23 (D-03): while a photo is in, the chip in the panel's bottom-right corner hides it, shows it, removes it
          and opens the Camera's menu from its words. It floats over the drawing and takes no room from it; the toolbar and
          the zoom row stay where they are. Outside the zoom provider, so it never zooms or pans with the board. */}
      <PhotoChip photo={photoGuide.photo} onOpenMenu={() => photoGuide.setMenuOpen(true)} />
    </div>
  );

  return (
    <>
    <DesignScreenShell
      controls={
        // D3: while the WINGS tab is open the sidebar holds ONLY the wing controls.
        activeTab === "wings" ? (
          <WingControls
            outline={outline}
            onChange={updateOutline}
            onAddWing={handleAddWing}
            geometry={outlineGeometry}
            finEdges={wingFinEdges}
            finMarks={finPlacement.marks}
          />
        ) : (
          <OutlineControls outline={outline} geometry={outlineGeometry} onChange={updateOutline} />
        )
      }
      canvas={
        // Normal view keeps TabbedPanel's folder-tab strip and its own padded card (the same
        // panel and edge Rails and Fins use, which is what makes the four screens read as one
        // application rather than four layouts) — untouched from before wide view existed.
        // Wide view drops that chrome instead of reusing it: with the sidebar already gone and
        // only the one VIEWER tab to label, the tab row and the extra nested card are pure
        // overhead, not signal. The board's drawing is height-bound, not width-bound —
        // components/viewer/callout-primitives.tsx's own comment: "these drawings are
        // height-bound, so horizontal slack never shrinks the board" — so hiding the sidebar
        // alone never made the board bigger; what does is vertical room, and `bare` trims three
        // padded layers down to one and removes the tab row entirely, both only while wide view
        // is on.
        //
        // `bare={wideView}` rather than branching between `<TabbedPanel>` and a plain `<div>`
        // here (WR-02): those are different element types at the same tree position, so
        // React's reconciler used to tear down and rebuild `viewerContent` — the drawing, its
        // drag state, the toolbar buttons, `ExportPreviewDialog` — on every Wide View toggle,
        // discarding any in-flight interaction. `<TabbedPanel>` is now the one component that
        // always sits here; only its internal chrome varies.
        <TabbedPanel
          bare={wideView}
          // Quick 261014-wii (D3): a second tab, ADD WINGS until the board has a wing, then
          // WINGS · 1 or · 2 — the tail close up, with the sidebar swapped to the wing controls.
          tabs={templateTabs}
          active={activeTab}
          onSelect={setRequestedTab}
          // Phase 18 (D-15): the GUIDE's cards are words, so its strip sits as a text tab does; on a short
          // screen the folder grows with its cards and the drawing column scrolls them.
          compactOnPhone={activeTab === "guide" ? "text" : "drawing"}
          growOnShortScreen={activeTab === "guide"}
          // Quick 261008-raw: the board's name at the band's right end. Wide View is `bare`, which
          // draws no band, so the name goes with it.
          trailing={(strip) => <BoardNameTab touchClearance={strip.touchClearance} />}
        >
          {activeTab === "wings" ? (
            <WingsPanel
              outline={outline}
              showConstruction={showConstruction}
              onToggleConstruction={handleToggleConstruction}
              showFins={showFins}
              onToggleShowFins={() => setShowFins(!showFins)}
              wideView={wideView}
              onToggleWideView={handleToggleWideView}
              // Quick 261015-my3 (D1): the way the VIEWER draws the board, so the close-up's lines
              // match the VIEWER's own on-screen weight, upright or turned.
              viewerOrientation={boardOrientation}
              wholeBoard={wingsWholeBoard}
              onToggleWholeBoard={() => setWingsWholeBoard((v) => !v)}
              // Phase 23 (D-15): the traced photo, drawn under the WINGS close-up and whole-board view too.
              photo={photoGuide.photo}
            />
          ) : activeTab === "guide" ? (
            <TemplateGuide />
          ) : (
            viewerContent
          )}
        </TabbedPanel>
      }
      wideView={wideView}
      sidebarFooter={
        // A flex column, not one scrolling box: the controls scroll in the region above (handled
        // by DesignScreenShell) and this dev preset button sits in a footer that does not. As a
        // plain last child of a scrolling aside it was only ever pinned by luck — outline and
        // rails happened to fit, so it looked right there, while the longer fins controls pushed
        // it past the bottom edge where it could only be met mid-scroll. Hidden entirely, not
        // resized, while wide view is on (DesignScreenShell hides the whole sidebar then) — a
        // quick task already had to fix this footer once because it was only pinned by luck.
        // P10: on the VIEWER tab only — the WINGS sidebar has no template values to copy.
        process.env.NODE_ENV === "development" && activeTab === "viewer" ? (
          <div className="flex-none border-t border-surf-line-faint p-4">
            <Button
              variant="ghost"
              size="sm"
              className="w-full border border-outline-sidebar-divider bg-outline-sidebar-input-bg text-outline-sidebar-text hover:border-surf-accent hover:bg-surf-accent hover:text-surf-on-accent"
              onClick={handleCopyPreset}
            >
              {justCopiedPreset ? "Copied!" : "Copy preset values"}
            </Button>
          </div>
        ) : undefined
      }
      phonePinned="66dvh"
    />
    <WingDialInDialog open={dialInOpen} onOpenChange={setDialInOpen} />
    {/* The photo guide's file input and its Pick the Tips view, outside the zoom provider keyed on the board's
        orientation, so turning a phone mid-pick loses nothing. */}
    <PhotoGuideHost host={photoGuide} />
    </>
  );
}
