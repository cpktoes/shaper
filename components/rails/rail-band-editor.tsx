"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { Maximize2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FinishedRailIcon, GhostBandsIcon, ViewerToolbar, ViewerToolbarButton } from "@/components/viewer/toolbar-button";
import { useDesign } from "@/components/design/design-store";
import { DesignScreenShell } from "@/components/design/design-screen-shell";
import { buildRailsPresetSource } from "@/lib/geometry/preset-source";
import { type RailSectionKey } from "@/lib/geometry/rail-bands";
import { mm, type Mm } from "@/lib/geometry/units";
import { RailControls } from "./rail-controls";
import { BoardNameTab } from "@/components/design/board-name-tab";
import { TabbedPanel } from "@/components/viewer/tabbed-panel";
import { RailDataTable } from "./rail-data-table";
import { RailInstructions } from "./rail-instructions";
import { RailsGuide } from "@/components/guide/rails-guide";
import { RailKeySwatch, RailPlotZoom, RailSectionPlot, buildRailLegend, computeRailPlotBounds } from "./rail-section-plot";
import { ViewFullSizedDialog, firstOpenSection } from "./view-full-sized-dialog";

type RailPage = "viewer" | "data" | "instructions" | "guide";

const SECTION_KEYS: RailSectionKey[] = ["nose", "center", "tail"];
const SECTION_TITLE: Record<RailSectionKey, string> = { nose: "Nose", center: "Center", tail: "Tail" };

// Sanity ceiling only. This was 420 — inherited from the per-plot `max-w-[420px]` class — which
// made it the *binding* constraint on every normal viewport: at 1200x800 the plots rendered 420
// wide inside an 800-wide column with height nowhere near binding, wasting 380px and keeping the
// axis labels small. The solver below already takes the min of container width and the
// height-derived width, so those are the real limits; this now only stops a plot ballooning on an
// ultrawide display.
const MAX_PLOT_W = 900;

/**
 * Reads the design state from the shared `DesignProvider` (components/design/design-store.tsx)
 * instead of owning it locally — this screen is one of four views onto a single board design.
 * UI-only state (which sections/Advanced disclosures are open, which page is active) stays local
 * — it never touches the design itself. Everything in `spec` is millimetres; inches exist only
 * inside the controls/plot/table where a label or slider value is rendered.
 *
 * Development-only: below `RailControls` this file also renders a "Copy preset values" button,
 * gated on `process.env.NODE_ENV === "development"` so the bundler dead-code-eliminates it from
 * production. It reads the live `rails` spec back out as pasteable `lib/geometry/presets.ts`
 * source — the Rails half of the same shaper-tuning capture loop as
 * components/outline/outline-editor.tsx (CONTEXT.md D-03). The text itself comes from
 * `buildRailsPresetSource` in `lib/geometry/preset-source.ts`, shared with the other three screens
 * since 2026-09-14 — that file's header says why the four builders moved out of their editors.
 */
export function RailBandEditor() {
  const {
    rails,
    effectiveRails,
    railsOnBottom,
    railsImportFoilThickness,
    toggleRailsImportFoilThickness,
    updateRailSection,
    toggleTailHardEdge,
    setTailHardEdgeBlendsFrom,
    setTailHardEdgeEndsAt,
    setNoseRailBlendsFrom,
    setNoseRailEndsAt,
    updateRailNudge,
    resetRailAdvanced,
    // RAILS draws and tables the rail the bottom leaves (Phase 17, D-22, D-35, D-41): the very `railBands` while no
    // vee or belly lifts a rail; a Symmetrical rail keeps the full board's bands (quick 261226-skr, D-03). The sliders below still read and write the shaper's own thicknesses (`effectiveRails`).
    railBandsOnBottom: bands,
    railDomeNudgeTop,
    outline,
  } = useDesign();
  const [justCopiedPreset, setJustCopiedPreset] = useState(false);

  function handleCopyPreset() {
    // Captures the shaper's own stored rails, not the foil-derived effectiveRails — a captured
    // preset must record what was actually authored on this section, never a number borrowed from
    // whatever the link happened to be showing at capture time.
    const text = buildRailsPresetSource(rails);
    console.log(text);
    setJustCopiedPreset(true);
    navigator.clipboard.writeText(text).catch(() => {
      // Clipboard write rejected (unavailable or permission denied) — the console.log above already
      // carries the same text, so this is a silent no-op rather than a thrown error.
    });
    window.setTimeout(() => setJustCopiedPreset(false), 1500);
  }
  const [sectionOpen, setSectionOpen] = useState<Record<RailSectionKey, boolean>>({
    nose: true,
    center: true,
    tail: true,
  });
  const [advancedOpen, setAdvancedOpen] = useState<Record<RailSectionKey, boolean>>({
    nose: false,
    center: false,
    tail: false,
  });
  const [activePage, setActivePage] = useState<RailPage>("viewer");
  // Holds the "View Full-Size" dialog's open state locally, the same way outline-editor.tsx's
  // Print Template dialog is opened from this screen's own toolbar rather than the dialog owning
  // its own trigger (RAIL-04, D-12).
  const [viewFullSizedOpen, setViewFullSizedOpen] = useState(false);
  // The Finished Rail switch (quick 261102-gec plan 02, R13, PC21, 2026-11-02): whether VIEWER's
  // cross-sections and the View Full-Size dialog draw the finished rail — the shape the cuts leave,
  // blended halfway into each band. View state only: it lives here, never in the design store, so it is
  // never saved with the board and never an undo step, and it starts on each time the shaper comes to
  // RAILS (the founder's brief: "only changes the view and isn't saved with the board").
  const [showFinishedRail, setShowFinishedRail] = useState(true);
  // The Ghost Bands switch (fast task, 2026-11-02 — the founder, after plan 02's look: "add another icon
  // that ghosts the bands so that the finished rail is clearly seen"): while the finished rail shows, the
  // cut bands, their connectors and their mark dots fade to a ghost so the finished rail reads alone (the
  // Apex Center dot keeps its strength — it is the one mark the finished rail is built to pass through).
  // View state only, exactly like the Finished Rail switch above: never saved, never an undo step, off
  // each time the shaper comes to RAILS. Its button is disabled while the finished rail is hidden, since
  // with nothing to see through the bands to, ghosting them would only fade the drawing.
  const [ghostBands, setGhostBands] = useState(false);
  // D-12: which rail the phone's NOSE/CENTER/TAIL switch shows. Seeded from the same
  // firstOpenSection rule the View Full-Size dialog already uses (Nose, unless a later section is
  // open and Nose is not) rather than re-deriving it — screen state only, never saved, never in
  // the design snapshot. Since quick 261005-big it also picks which rail's controls show under the
  // drawing on VIEWER (an upright phone shows only that rail's group).
  const [phoneSection, setPhoneSection] = useState<RailSectionKey>(() => firstOpenSection(sectionOpen));

  const updateSection = updateRailSection;
  const toggleHardEdge = toggleTailHardEdge;
  const toggleSectionOpen = (key: RailSectionKey) => setSectionOpen((prev) => ({ ...prev, [key]: !prev[key] }));
  const toggleAdvancedOpen = (key: RailSectionKey) => setAdvancedOpen((prev) => ({ ...prev, [key]: !prev[key] }));

  // Which sections appear in both the VIEWER and DATA columns — a collapsed section drops out of
  // both, exactly as the prototype's outputCards does. Order is always Nose, Center, Tail.
  const openSections = SECTION_KEYS.filter((key) => sectionOpen[key]);

  // Uniform scale across the plots requires one shared x-axis minimum (the smallest across all
  // open sections' own bounds) passed to every plot alongside one shared render width.
  const sharedXAxisMin: Mm =
    openSections.length > 0 ? mm(Math.min(...openSections.map((key) => bands[key].bounds.xAxisMin))) : mm(0);

  const legend =
    openSections.length > 0 ? buildRailLegend(bands[openSections[0]], { finishedRail: showFinishedRail }) : [];

  // One scale across the three plots, and one right edge (the rail, x = 0). Every plot is drawn at the
  // same number of pixels per viewBox unit, and a viewBox unit is a fixed fraction of an inch, so the
  // plots share a scale exactly when each box's pixel width is its own viewBox width times one common
  // factor. A section's viewBox width is NOT the same for every plot any more: each plot stops at its own
  // stringer (D-12, `railPlotAxisMin`), so a plot that reaches the stringer sooner is a narrower box.
  // Quick 261116-tqs follow-up: the widest open plot is the one that takes `plotWidth` (the solver
  // below fits it to the column), and every other plot is drawn at `plotWidth x its own width / the
  // widest width` -- the same factor, so an inch is the same length on all three. The rail sits the same
  // distance in from every box's right edge (`0.15 x SCALE` units, whatever the section), so lining the
  // boxes up on their right edges lines up x = 0 (the founder's rule: aligned x-axes); a plot that stops
  // at its stringer is simply shorter on its stringer (left) side. `sumOfVbH` is the other thing that varies
  // per section and drives how much of the container's height the stack needs.
  const plotBoxes = Object.fromEntries(
    openSections.map((key) => [key, computeRailPlotBounds(bands[key], sharedXAxisMin)]),
  ) as Partial<Record<RailSectionKey, { width: number; height: number }>>;
  const vbW = openSections.length > 0 ? Math.max(...openSections.map((key) => plotBoxes[key]!.width)) : MAX_PLOT_W;
  const sumOfVbH = openSections.reduce((sum, key) => sum + plotBoxes[key]!.height, 0);
  const openSectionsKey = openSections.join(",");

  const plotsContainerRef = useRef<HTMLDivElement | null>(null);
  // Quick 261007-fnz, plan 02: where each computer plot's zoom row is handed (`RailPlotZoom`'s
  // `controlHost`). One stable ref callback per section, made once, so React only calls each when
  // its element mounts or unmounts — a fresh callback every render would set this state forever.
  const [zoomHosts, setZoomHosts] = useState<Partial<Record<RailSectionKey, HTMLElement | null>>>({});
  const [zoomHostRefs] = useState(
    () =>
      Object.fromEntries(
        SECTION_KEYS.map((key) => [
          key,
          (el: HTMLElement | null) => setZoomHosts((hosts) => (hosts[key] === el ? hosts : { ...hosts, [key]: el })),
        ]),
      ) as Record<RailSectionKey, (el: HTMLElement | null) => void>,
  );
  const titleRefs = useRef<Partial<Record<RailSectionKey, HTMLDivElement | null>>>({});
  const [plotWidth, setPlotWidth] = useState(MAX_PLOT_W);
  // The pixel width one section's plot draws at, given the width the widest plot takes.
  const plotBoxWidth = (key: RailSectionKey) => (plotWidth * plotBoxes[key]!.width) / vbW;
  const [plotFitMeasured, setPlotFitMeasured] = useState(false);
  // How far the plot row is pushed down to sit below the panel's corner toolbar (fast task,
  // 2026-11-02). The first plot's zoom row sits at the right end of its title line, and that line is
  // the panel's top line — the same one the corner toolbar (Finished Rail, Ghost Bands, View
  // Full-Size) floats over. A plot wide enough to reach the corner runs its zoom row under those
  // buttons: a dome nudged to +2" on a 1280-dot window, and every board on an 820-dot one, where the
  // plots fill the column. 0 (the usual case) leaves the row exactly where it has always been.
  const [plotRowDrop, setPlotRowDrop] = useState(0);

  // Solves for the single width every open plot renders at. Re-measures the actual title heights
  // and inter-section gap (rather than hardcoding them) so a font or spacing change can't silently
  // throw the fit off -- and re-runs whenever the container resizes, a section opens/closes, any
  // thickness change alters a plot's natural viewBox height (sumOfVbH), or the VIEWER/DATA tab
  // switch mounts a fresh container node (the plots container unmounts on the DATA tab, so the
  // previous ResizeObserver's node goes stale and must be re-attached on return to VIEWER).
  //
  // 260914-v2v (the founder's decision, 2026-09-14, chosen from four fitting rules built and
  // measured side by side): when the drawing column is allowed to scroll, the plots are no longer
  // fitted to its height at all -- they are drawn at its WIDTH instead, and the column scrolls to
  // reach whatever doesn't fit. That reads the column's own scroll setting (`overflow-y` on the
  // `<main>` this container sits inside), not a repeated 500-dot height check -- the cutoff for
  // when a drawing column may scroll lives in one place, in `design-screen-shell.tsx`'s
  // `[@media(max-height:500px)]:overflow-y-auto` rule, and this solver reads its consequence one
  // step later so the two can never drift apart. Measured outcome: at 844 dots wide sideways the
  // plots come out 416px each with the column scrolling, while every desktop size is unchanged --
  // 518px at 1280x800, 261px at 1280x560.
  useLayoutEffect(() => {
    const container = plotsContainerRef.current;
    if (!container) return;

    const recompute = () => {
      const containerWidth = container.clientWidth;
      const containerHeight = container.clientHeight;
      // Degenerate measurement (initial paint before layout, or a hidden/zero-size pane): fall
      // back to the width cap rather than emitting a 0-width plot.
      if (containerWidth <= 0 || containerHeight <= 0 || sumOfVbH <= 0) {
        setPlotWidth(containerWidth > 0 ? Math.min(containerWidth, MAX_PLOT_W) : MAX_PLOT_W);
        return;
      }

      const rowGap = parseFloat(getComputedStyle(container).rowGap || "0") || 0;
      const chrome = openSections.reduce((sum, key) => {
        const titleEl = titleRefs.current[key];
        if (!titleEl) return sum;
        const marginBottom = parseFloat(getComputedStyle(titleEl).marginBottom) || 0;
        return sum + titleEl.offsetHeight + marginBottom;
      }, rowGap * Math.max(0, openSections.length - 1));

      const column = container.closest("main");
      const columnScrolls = !!column && /^(auto|scroll)$/.test(getComputedStyle(column).overflowY);
      // One solve, for a given amount of the container's height already spoken for above the plots.
      // Floor to a whole pixel and bias down (never up) -- offsetHeight measurements above already
      // round to the nearest pixel, so rounding the solved width up here could compound into a
      // sub-pixel stack overflow; rounding down cannot.
      const solveWidth = (takenAbove: number) => {
        const availablePlotH = containerHeight - takenAbove - chrome;
        const widthFromHeight = !columnScrolls && availablePlotH > 0 ? (availablePlotH * vbW) / sumOfVbH : 0;
        const solved = widthFromHeight > 0 ? Math.floor(Math.min(containerWidth, MAX_PLOT_W, widthFromHeight)) : Math.floor(Math.min(containerWidth, MAX_PLOT_W));
        return Number.isFinite(solved) && solved > 0 ? solved : Math.floor(Math.min(containerWidth, MAX_PLOT_W));
      };

      // Would the first plot's zoom row run under the panel's corner toolbar? (fast task, 2026-11-02;
      // see `plotRowDrop`.) The row ends at the plot's own right edge, and the plots are centred in
      // this container, so with the width the plots would take on their own, the row's right end is
      // the container's centre plus half that width — measured against the toolbar's left edge, less
      // the toolbar row's own gap, both read from the live elements rather than restated here. If it
      // would, the whole plot row is pushed down by the toolbar's height (and that gap), and the
      // width is solved again with that much less room — never the other way round, so the decision
      // can never chase its own result. The toolbar is this container's sibling; with no toolbar
      // (never the case on RAILS, but the code should not assume it) nothing moves.
      const freeWidth = solveWidth(0);
      const toolbar = container.parentElement?.querySelector<HTMLElement>(":scope > [data-viewer-toolbar]") ?? null;
      let drop = 0;
      if (toolbar) {
        const gap = parseFloat(getComputedStyle(toolbar).columnGap || "0") || 0;
        const containerBox = container.getBoundingClientRect();
        const toolbarBox = toolbar.getBoundingClientRect();
        const zoomRowRight = containerBox.left + (containerWidth + freeWidth) / 2;
        if (zoomRowRight > toolbarBox.left - gap) drop = Math.ceil(toolbarBox.height + gap);
      }
      setPlotRowDrop(drop);
      setPlotWidth(drop > 0 ? solveWidth(drop) : freeWidth);
      setPlotFitMeasured(true);
    };

    recompute();
    const observer = new ResizeObserver(recompute);
    observer.observe(container);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openSectionsKey, vbW, sumOfVbH, activePage]);

  return (
    <DesignScreenShell
      // data-print-hide (D-15): when the View Full-Size dialog prints, only its own content
      // reaches paper (app/design/rails/actual-size.css's @media print rules) -- this shell's
      // root, and so the sidebar, tab strip and VIEWER/DATA/INSTRUCTIONS content below, are all
      // marked so none of them print alongside it. The dialog's own content is unaffected: Base
      // UI's Dialog portals it outside this subtree, so it is never a descendant of this
      // attribute. Losing this on a shell migration regresses quick task 260908-q0n.
      printHide
      // D-01/D-12: VIEWER and DATA pin the drawing to a 50dvh ceiling on a phone (one
      // cross-section is roughly square, so it needs less room than TEMPLATE/ROCKER's full
      // drawings); INSTRUCTIONS is read-only reference content with no control targeting it, so it
      // collapses the pinned split entirely and scrolls as one column instead.
      //
      // 10-11: that last sentence used to be written down and never acted on. On a phone the
      // sidebar sorts AFTER the canvas in scroll order (DesignScreenShell's own `max-shell:order-
      // last`), so a shaper reading INSTRUCTIONS to its end used to land on a full column of
      // sliders that change nothing they can see there — confirmed on a real phone on 2026-09-11
      // ("rails keeps the controls under all 3 tabs"). The wrapper below is always present, on
      // every tab, so the shell always receives the same shape of `controls`; only its class moves
      // with the active tab, hiding it on a phone for INSTRUCTIONS alone. Nothing is taken away —
      // every rail-band control is still exactly where it always was, one tap away on VIEWER or
      // DATA, where it acts on something visible. A desktop mouse is deliberately untouched: there
      // the column sits BESIDE the reading rather than after it, so a mouse never met this problem,
      // and changing what it sees is outside this phase's standing rule — whether the desktop
      // should someday match this is left as an open question for the founder, not decided here.
      //
      // CR-01 (10-REVIEW-3.md): a phone turned SIDEWAYS falls into that same bucket, on purpose,
      // not by oversight. D-10 -- landing one plan earlier in this very round -- redefined the
      // phone/desktop switch to read width alone again, so a phone held sideways (about 844 CSS px
      // on a real iPhone, about 863 on a real Pixel 7, both measured 2026-09-11) now clears 820px
      // and gets the very same desktop shell a mouse gets, where `max-shell:` can never fire and
      // this column sits BESIDE the reading exactly as it does for a mouse. Whether that's right in
      // the hand for a phone -- rather than for a real desktop -- is left for the founder's
      // real-device sweep to judge, the same as the desktop question above; it is not decided here.
      // Phase 18 (D-15): GUIDE pins the drawing area at two thirds of a phone's screen, as every page's GUIDE
      // does, and its cards scroll inside it; leaving GUIDE gives back RAILS' own pin exactly as above.
      phonePinned={activePage === "instructions" ? "none" : activePage === "guide" ? "66dvh" : "50dvh"}
      controls={
        <div className={activePage === "instructions" ? "max-shell:hidden" : undefined}>
          {/* Quick 261005-big (the founder's request, 2026-10-05: "on screens that put the rails on
              individual tabs, only show the controls for that tab at a time under it"). While VIEWER
              is open, the rail on the NOSE/CENTER/TAIL switch above is passed down, and RailControls
              hides the other two rails' groups with the same `max-shell:` width rule that draws the
              switch — so an upright phone (and an iPad held upright) sees only the picked rail's
              controls under the drawing. DATA passes nothing, because its one table carries every
              open rail; INSTRUCTIONS already hides the whole column on an upright phone (10-11,
              above); and the desktop shell — a computer, an iPad or a phone held sideways — never
              reads `max-shell:`, so every rail's group stays beside the stacked plots. It is decided
              in the server's markup, so the first paint is right on every device, and it is screen
              state only: fold state, the design and saved boards are untouched. */}
          <RailControls
            spec={effectiveRails}
            importedSpec={railsOnBottom}
            importedFromBottom={railsOnBottom !== effectiveRails}
            bands={bands}
            railDomeNudgeTop={railDomeNudgeTop}
            onChangeSection={updateSection}
            onToggleHardEdge={toggleHardEdge}
            onChangeHardEdgeBlendsFrom={setTailHardEdgeBlendsFrom}
            onChangeHardEdgeEndsAt={setTailHardEdgeEndsAt}
            onChangeNoseRailBlendsFrom={setNoseRailBlendsFrom}
            onChangeNoseRailEndsAt={setNoseRailEndsAt}
            boardLength={outline.length}
            onChangeNudge={updateRailNudge}
            onResetAdvanced={resetRailAdvanced}
            sectionOpen={sectionOpen}
            onToggleSectionOpen={toggleSectionOpen}
            advancedOpen={advancedOpen}
            onToggleAdvancedOpen={toggleAdvancedOpen}
            railsImportFoilThickness={railsImportFoilThickness}
            onToggleRailsImportFoilThickness={toggleRailsImportFoilThickness}
            phoneSection={activePage === "viewer" ? phoneSection : undefined}
          />
        </div>
      }
      sidebarFooter={
        process.env.NODE_ENV === "development" ? (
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
      canvas={
        <TabbedPanel
          tabs={[
            { id: "viewer" as const, label: "VIEWER" },
            { id: "data" as const, label: "DATA" },
            { id: "instructions" as const, label: "INSTRUCTIONS" },
            { id: "guide" as const, label: "GUIDE" },
          ]}
          active={activePage}
          onSelect={setActivePage}
          // 260914-v2v: RAILS is the only screen whose drawing (three stacked rail cross-sections)
          // can run taller than a sideways phone's own 340-390dvh -- growOnShortScreen lets both
          // card layers grow with that content on a short screen instead of clipping it, so the
          // key row lands under the plots and the drawing column scrolls one whole card rather
          // than the content spilling past two borders.
          growOnShortScreen
          // Item 9e (quick 260930-s23): the same slimmer VIEWER/DATA/INSTRUCTIONS frame every
          // other screen gets, keyed the same way ROCKER and FINS are — VIEWER (the drawing) gets
          // no inner padding, DATA and INSTRUCTIONS (text/tables) keep an 8px reading margin.
          compactOnPhone={activePage === "viewer" ? "drawing" : "text"}
          // Quick 261008-raw: the board's name at the band's right end (this outer panel only, never
          // the View Full-Size dialog's own).
          trailing={(strip) => <BoardNameTab touchClearance={strip.touchClearance} />}
        >
        {activePage === "viewer" && (
          <div className="relative flex min-h-0 flex-1 flex-col [@media(max-height:500px)]:flex-none">
            <ViewerToolbar>
              {/* First in the row (PC21), built exactly like FINS' callouts toggle (fast 181): pressed
                  while the finished rail shows. A view switch, not a control, so a locked board keeps
                  it live — it never touches the board. */}
              <ViewerToolbarButton
                onClick={() => setShowFinishedRail((on) => !on)}
                pressed={showFinishedRail}
                label={showFinishedRail ? "Hide finished rail" : "Show finished rail"}
                title="Finished Rail"
              >
                <FinishedRailIcon className="size-6" />
              </ViewerToolbarButton>
              {/* Beside it, the Ghost Bands toggle (fast task, 2026-11-02): pressed while the bands are
                  ghosted; disabled, not hidden, while the finished rail is off, so the row keeps its shape
                  and the greyed button says why it is waiting. Another view switch — live on a locked board. */}
              <ViewerToolbarButton
                onClick={() => setGhostBands((on) => !on)}
                pressed={ghostBands}
                disabled={!showFinishedRail}
                label={ghostBands ? "Show the bands fully" : "Ghost the bands"}
                title="Ghost Bands"
              >
                <GhostBandsIcon className="size-6" />
              </ViewerToolbarButton>
              <ViewerToolbarButton label="View Full-Size" onClick={() => setViewFullSizedOpen(true)}>
                <Maximize2Icon className="size-6" />
              </ViewerToolbarButton>
            </ViewerToolbar>
            <ViewFullSizedDialog
              open={viewFullSizedOpen}
              onOpenChange={setViewFullSizedOpen}
              bands={bands}
              sharedXAxisMin={sharedXAxisMin}
              sectionOpen={sectionOpen}
              finishedRail={showFinishedRail}
              ghostBands={ghostBands}
            />
            <div
              ref={plotsContainerRef}
              data-rail-plot-row="desktop"
              // `data-rail-plot-fit` is a test-only, pixel-inert Playwright locator, the same
              // idiom as `data-design-controls-scroll` (design-screen-shell.tsx). The server
              // always sends these plots at the solver's `MAX_PLOT_W` ceiling -- only the
              // browser's own measurement above (`recompute`) decides their real size, so a test
              // that measures this column before this attribute appears is measuring a page no
              // shaper ever sees. It is set only on the real-measurement path, never on the
              // degenerate early return (initial paint before layout, or a hidden/zero-size
              // pane -- a portrait phone's desktop plots row is `max-shell:hidden` and never
              // measures anything), so its presence means "the browser measured this container",
              // not merely "this effect ran". Once true it stays true.
              data-rail-plot-fit={plotFitMeasured ? "measured" : undefined}
              // The drop below the corner toolbar, when the first plot's zoom row would otherwise run
              // under it (see `plotRowDrop`); `data-rail-plot-drop` is a hook for the browser tests.
              data-rail-plot-drop={plotRowDrop > 0 ? plotRowDrop : undefined}
              style={plotRowDrop > 0 ? { paddingTop: plotRowDrop } : undefined}
              className="flex min-h-0 w-full flex-1 flex-col items-center gap-2 max-shell:hidden [@media(max-height:500px)]:flex-none"
            >
              {openSections.map((key) => (
                // Quick 261007-fnz, plan 02: each plot zooms on its own (D9) — `RailPlotZoom` is
                // that plot's provider, a box that renders exactly as the plain div it replaces —
                // and hands its zoom row to the right end of its own title line (R1), below.
                <RailPlotZoom
                  key={key}
                  controlHost={zoomHosts[key] ?? null}
                  className="flex flex-none flex-col items-end"
                  style={{ width: plotWidth }}
                >
                  {/* The heading row stays at the shared width, centred over it, with the zoom row at its
                      right end: a plot that stops at its stringer is shorter on its left side only, and
                      the title and the zoom row do not move with it. */}
                  <div
                    ref={(el) => {
                      titleRefs.current[key] = el;
                    }}
                    className="mb-1 w-full flex-none text-center text-base font-extrabold text-surf-ink"
                  >
                    {SECTION_TITLE[key]}
                  </div>
                  <div className="flex-none" style={{ width: plotBoxWidth(key) }}>
                    <RailSectionPlot
                      sectionKey={key}
                      output={bands[key]}
                      xAxisMin={sharedXAxisMin}
                      finishedRail={showFinishedRail}
                      ghostBands={ghostBands}
                    />
                  </div>
                </RailPlotZoom>
              ))}
            </div>
            {/* Each plot's zoom row (quick 261007-fnz, plan 02, R1), at the right end of its title
                line, centred on it (`-top-[5px]` puts a 34-px row's middle on the 24-px line).
                The rows live here, in a see-through copy of the plot row laid over it — same
                column, same widths, same gaps, a blank line where each title is and a box of the
                plot's own shape where each plot is, so every row lands exactly where it would in
                the plot row without a measurement — rather than in the plot row itself, whose
                contents the browser tests count as the drawing. Nothing here takes a click or a
                touch but the rows themselves, and it is not drawn on an upright phone, exactly
                like the plot row. */}
            <div
              data-rail-zoom-rows
              // The same drop as the plot row (`plotRowDrop`), so the copy keeps landing each zoom row
              // on its own title line when the row sits below the corner toolbar.
              style={plotRowDrop > 0 ? { paddingTop: plotRowDrop } : undefined}
              className="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-center gap-2 max-shell:hidden"
            >
              {openSections.map((key) => {
                const box = plotBoxes[key]!;
                return (
                  <div key={key} className="relative flex flex-none flex-col items-end" style={{ width: plotWidth }}>
                    <div aria-hidden className="mb-1 flex-none text-base font-extrabold">
                      {"\u00a0"}
                    </div>
                    <div aria-hidden className="block" style={{ width: plotBoxWidth(key), aspectRatio: `${box.width} / ${box.height}` }} />
                    <div
                      ref={zoomHostRefs[key]}
                      data-rail-zoom-host={key}
                      className="pointer-events-auto absolute right-0 -top-[5px]"
                    />
                  </div>
                );
              })}
            </div>
            {/* Phone only (D-12): one rail cross-section at a time behind a NOSE/CENTER/TAIL
                switch. Rendered in the same server tree as the desktop plot row above, both
                always present in the markup and chosen purely by max-shell:/hidden CSS, so the
                first paint is right on every device with no JavaScript width check and no flash
                between layouts — the same rule the nav bars follow. The extra RailSectionPlot
                instance here is cheap: it derives from `bands`, which is already computed for
                every section whether or not its plot is shown.

                Deliberately NOT a second nested `<TabbedPanel>` instance: this whole block already
                sits inside the VIEWER tab's own content, itself already wrapped in the outer
                VIEWER/DATA/INSTRUCTIONS TabbedPanel's own card. Nesting a second full TabbedPanel
                here (tab strip + its two padded card layers) measured out to just 270px of a
                390px iPhone — 69%, well under PHON-06's 90% floor — because the two components'
                card chrome compounds instead of sharing one border. The tab row below copies
                TabbedPanel's own tab-button classes verbatim (same idiom, same look, same
                behaviour as the View Full-Size dialog's Nose/Center/Tail tabs) without a second
                nested card, so the plot gets the pinned area's actual full width.

                Item 9e (quick 260930-s23, P-9): this whole block's container (`hidden
                ... max-shell:flex`) only ever draws in the UPRIGHT phone layout — a sideways
                phone gets the desktop shell, where this stays `hidden` and the desktop plot row
                above draws instead — so every class the slimming below adds is deliberately
                UNPREFIXED rather than `max-shell:`-gated a second time; the container's own
                `max-shell:flex` is already the only gate this whole block needs. With VIEWER's
                own outer TabbedPanel tab row ALSO tappable above this one (P-3), two stacked rows
                of tappable tabs each need their own 11px of clearance above and below — this row's
                `pt-[11px]` is where the outer row's own touch box stops, and the plot box's
                `pt-[11px]` below is where THIS row's touch box stops — so the two never overlap.

                Quick 261008-raw (P-3): the tabs' side padding is 8 dots here, not 18, to match the outer
                row above it (which tightens to 8 under the same phone rules so the board's name fits
                beside its three tabs) — the two stacked rows keep one look. */}
            <div data-rail-plot-row="phone" className="hidden min-h-0 w-full flex-1 flex-col max-shell:flex">
              <div className="flex flex-none gap-1.5 pt-[11px]" role="tablist">
                {(
                  [
                    { id: "nose" as const, label: "NOSE" },
                    { id: "center" as const, label: "CENTER" },
                    { id: "tail" as const, label: "TAIL" },
                  ] as const
                ).map((tab) => {
                  const on = tab.id === phoneSection;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={on}
                      onClick={() => setPhoneSection(tab.id)}
                      className={
                        "cursor-pointer rounded-t-lg border px-2 py-0.5 text-xs font-display font-bold tracking-architectural uppercase " +
                        "coarse:relative coarse:after:absolute coarse:after:inset-x-0 coarse:after:top-1/2 coarse:after:h-11 coarse:after:-translate-y-1/2 coarse:after:z-10 coarse:after:content-[''] " +
                        (on
                          ? "border-surf-line border-b-0 bg-surf-tab-active text-surf-ink"
                          : "border-transparent bg-transparent text-surf-ink-muted")
                      }
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
              {/* Quick 261007-fnz, plan 02: the one plot zooms on its own, keyed on the section so
                  switching NOSE/CENTER/TAIL starts that plot at 1x; its zoom row on the plot box's
                  corner, drawn on a touch screen only once zoomed in (P3). `RailPlotZoom` makes the
                  box `relative`, which it already was on a touch screen. */}
              <RailPlotZoom
                key={phoneSection}
                className="-mt-px flex min-h-0 flex-1 flex-col items-center justify-center rounded-tr-lg rounded-b-lg border border-surf-line px-0.5 pb-0.5 pt-[11px]"
              >
                <RailSectionPlot
                  sectionKey={phoneSection}
                  output={bands[phoneSection]}
                  xAxisMin={sharedXAxisMin}
                  fit="width"
                  finishedRail={showFinishedRail}
                  ghostBands={ghostBands}
                />
              </RailPlotZoom>
            </div>
            {legend.length > 0 && (
              // Item 9e (P-9): the key's 16px gap above it (mt-4) becomes 4px on an upright phone
              // (max-shell:mt-1) — this row sits under BOTH the desktop plot row above and the
              // phone NOSE/CENTER/TAIL row above, so this one class change reaches whichever is
              // showing.
              <div className="mt-4 flex flex-none flex-wrap items-center justify-center gap-x-6 gap-y-2 max-shell:mt-1 [@media(max-height:500px)]:mt-1">
                {legend.map((entry) => (
                  <span key={entry.label} className="flex items-center gap-1.5 text-[10px] text-surf-ink-muted">
                    <RailKeySwatch entry={entry} />
                    {entry.label}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {activePage === "data" && (
          <RailDataTable
            sections={openSections.map((key) => ({
              key,
              title: SECTION_TITLE[key],
              dataGroups: bands[key].dataGroups,
            }))}
          />
        )}

        {activePage === "instructions" && <RailInstructions />}

        {activePage === "guide" && <RailsGuide />}
        </TabbedPanel>
      }
    />
  );
}
