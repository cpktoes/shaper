"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { PanelLeftCloseIcon, PanelLeftOpenIcon } from "lucide-react";
import { useBrand } from "@/components/brand-provider";
import { useEntitlements } from "@/components/entitlements-provider";
import { lockRefusal } from "@/components/locks/lock-copy";
import { BoardNameTab } from "@/components/design/board-name-tab";
import { bandBoardName } from "@/components/design/board-name-copy";
import { DesignScreenShell } from "@/components/design/design-screen-shell";
import { useDesign } from "@/components/design/design-store";
import { useReducedMotion } from "@/components/design/use-viewer-media";
import {
  AT_ONE_CROP,
  cropPinch,
  cropRect,
  cropSlide,
  cropStep,
  cropZoomAt,
  isAtOneCrop,
  type CropView,
} from "@/components/viewer/crop-zoom";
import { TabbedPanel } from "@/components/viewer/tabbed-panel";
import { ViewerToolbar, ViewerToolbarButton } from "@/components/viewer/toolbar-button";
import {
  DEFAULT_MAX_ZOOM,
  DOUBLE_TAP_MS,
  DOUBLE_TAP_SLOP_PX,
  normaliseWheelDelta,
  PINCH_WHEEL_RATE,
  stepZoom,
  wheelStep,
  type WheelAccumulator,
} from "@/components/viewer/zoom-math";
import { ViewerZoomRow } from "@/components/viewer/zoom-viewport";
import { buildBoardSurface, wireLines, wireSegments } from "@/lib/geometry/board-surface";
import { renderMesh, stringerLines } from "@/lib/geometry/board-surface-render";
import { designCrossSectionInput } from "@/lib/geometry/design";
import { buildBlankGhost, type BlankGhost } from "@/lib/geometry/blank-ghost";
import { buildBlankTopView } from "@/lib/geometry/blank-top-view";
import { placedFins, type PlacedFin } from "@/lib/geometry/fin-outline";
import { TOP_VIEW_SAMPLES } from "@/components/rocker/rocker-top-view";
import type { Vec3 } from "@/lib/geometry/board-surface";
import { lockOf } from "@/lib/entitlements/lock";
import { easeOut } from "@/lib/models/rack-gesture";
import {
  anglesBetween,
  AT_REST,
  bayLens,
  clampViewer,
  firstViewOutline,
  headingOf,
  isBottomUp,
  liftOfRaise,
  lookOfSwing,
  rackAngles,
  rackDrag,
  rackKey,
  rackNudge,
  rackSeat,
  rackTurn,
  REST_VIEWER,
  settleOnRacks,
  shownAngles,
  standAt,
  totalRoll,
  viewerLook,
  walkBetween,
  walkDrag,
  walkGlideAt,
  walkKey,
  WALK_VIEWS,
  bayRoomOn,
  type BayLens,
  type BayLook,
  type RackAngles,
  type Viewer,
} from "@/lib/geometry/shaping-bay";
import { cameraAxes, dragTurn, framePointsOf, glideAt, keyTurn, quatMultiply, REST_TURN, slerpShortest, VIEW_TURN_MS, type Quat, type ViewName } from "@/lib/geometry/view-3d";
import { cn } from "@/lib/utils";
import type { BayBrandLogo, BoardSceneHandle, BoardSceneInput, BoardSceneState, SceneColours } from "./board-scene";
import {
  ThreeDControls,
  ThreeDRailBlend,
  type CadAvailability,
  type CadDxfLineState,
  type CadLineState,
  type ExportState,
} from "./three-d-controls";
import {
  ThreeDModeSwitch,
  ThreeDOnTheRacks,
  makeRackStore,
  type DragMode,
  type RaisedEnd,
} from "./three-d-rack-controls";
import { THREE_D_COPY } from "./three-d-copy";
import { ThreeDShowButtons } from "./three-d-show-buttons";
import { saveBrdExport } from "./export-cnc";
import { fetchProFile, startProFile } from "@/components/pro-files/pro-file-delivery";
import { proFileLine } from "@/components/pro-files/pro-file-copy";
import { useRefreshSignIn } from "@/components/pro-files/use-refresh-sign-in";
import { useUnits } from "@/components/units-provider";
import type { UnitsSystem } from "@/lib/geometry/units";
import type { DesignSnapshotFields } from "@/lib/models/design-snapshot";
import { proFileName } from "@/lib/pro-files/protocol";
import { BrdPreviewDialog } from "./brd-preview-dialog";
import { brdPreview, brdPreviewProfile, type BrdFileWithPreview, type BrdSideProfileInput } from "@/lib/export/brd-preview";
import { brdFileBottom, brdLeavesChannelsOut, brdTailWrittenSquare } from "@/lib/export/brd-notes";
import { readBrdText } from "@/lib/export/brd-read-client";
import { unscrambleBrd } from "@/lib/export/brd-scramble";
import { resolveBottom } from "@/lib/geometry/bottom";

/**
 * The 3D screen (Phase 16, R1–R3, UI-SPEC §1–§3, §8, §9, §13): the board the shaper designed, drawn as a lit solid
 * in the shaping room.
 *
 * The board is the litres' own (D-05): its surface is built from exactly the input VOLUME adds up
 * (`designCrossSectionInput`), so the 3D board and the litres beside it can never disagree about the shape, and it
 * is rebuilt whenever the design changes — including the tail's Hard Edge settings on RAILS.
 *
 * The drawing code (three.js) is fetched only here, by a dynamic `import()` of the scene module inside an effect (research
 * Pattern 5); `import type` above is erased from the bundle. What the canvas shows, in one place:
 * - `loading` — the ground colour on the server's paint; once the page is live, the loading picture (the first view's
 *   own outline, drawn where the board will land, and after a second a line under it) until the scene has drawn its
 *   first frame (16-11, §9);
 * - `ready` — the board;
 * - `lost` — the drawing context went away for a moment; the board and view are kept and come back with it;
 * - `no-webgl` — this browser offers no 3D drawing, or a lost context never came back;
 * - `cant-build` — the surface builder refused this board (logged with `console.error`);
 * - `didnt-load` — the drawing code never arrived (logged with `console.error`).
 * Each of the last three shows the contract's two-line message instead of a board.
 *
 * Nothing here is stored or saved, and nothing announces the screen (D-17, D-18).
 */

type CanvasState = "loading" | BoardSceneState | "cant-build" | "didnt-load";

/** The theme's colours as `#rrggbb` (any CSS colour a token holds, `color-mix` included), read once. */
function readSceneColours(): SceneColours {
  const style = getComputedStyle(document.documentElement);
  const probe = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const resolve = (name: string, fallback: string) => {
    const value = style.getPropertyValue(name).trim() || fallback;
    if (!probe) return value;
    probe.clearRect(0, 0, 1, 1);
    probe.fillStyle = fallback;
    probe.fillStyle = value;
    probe.fillRect(0, 0, 1, 1);
    const [r, g, b] = probe.getImageData(0, 0, 1, 1).data;
    return `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
  };
  return {
    canvas: resolve("--surf-3d-ground", "#9d9b95"),
    foam: resolve("--surf-foam", "#ffffff"),
    onFoam: resolve("--surf-on-foam", "#1f2a3b"),
    inkMuted: resolve("--surf-ink-muted", "#566171"),
    blankLine: resolve("--outline-blank-line", "#566171"),
    roomWall: resolve("--surf-3d-room-wall", "#123630"),
    roomCeiling: resolve("--surf-3d-room-ceiling", "#081715"),
  };
}

/**
 * The keyboard's ring, round the viewer's card: the drawing now runs to the card's faint line, where the ring the drawing
 * wears everywhere else would be clipped away. It stays outside the picture, as it always has, and the same 3 dots of the
 * same ink, so nothing is drawn over the board.
 */
const CARD_FOCUS_RING = "has-[[data-board-3d]:focus-visible]:shadow-[0_0_0_3px_var(--surf-accent-ink)]";

/** How long the loading picture shows alone before its line appears under it (UI-SPEC §9). */
const LOADING_LINE_AFTER_MS = 1000;

/** The page is live — its script has run — on the client and never on the server's paint (UI-SPEC §9 steps 1–2). */
const subscribeNever = () => () => {};
const isLive = () => true;
const isServerPaint = () => false;

/** The theme's colours as one string, to tell a real theme change from any other change to the page's classes. */
function coloursKey(colours: SceneColours): string {
  // The room's two colours count: Daylight and Chalk share all the others, so without them that change would look like none.
  return [colours.canvas, colours.foam, colours.onFoam, colours.inkMuted, colours.blankLine, colours.roomWall, colours.roomCeiling].join(" ");
}

/** The loading picture's drawing: the first view's outline and stringer in the canvas's own dots, and where it ends. */
interface LoadingArt {
  board: string;
  stringer: string;
  bottom: number;
  width: number;
  height: number;
}

/** How far under the board the loading line sits, and the room it needs from the canvas's bottom edge. */
const LOADING_LINE_GAP = 12;
const LOADING_LINE_ROOM = 24;

/**
 * The loading picture (UI-SPEC §9, §10): the first view's own outline and stringer, drawn in the canvas's dots where the
 * lit board will land. After a second still loading, one line under it says so. Drawn on the canvas's ground; never a
 * fade.
 */
function LoadingPicture({ art, slow }: { art: LoadingArt | null; slow: boolean }) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-md" data-loading-picture>
      {art && (
        <svg aria-hidden className="absolute inset-0 size-full" viewBox={`0 0 ${art.width} ${art.height}`}>
          <path
            d={art.board}
            fill="var(--outline-board-fill)"
            stroke="var(--outline-ink)"
            strokeWidth={1.4}
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={art.stringer}
            fill="none"
            stroke="var(--outline-blank-line)"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      )}
      {slow && (
        // In the ink, not the muted ink: the line sits on the 3D ground (darker than the canvas in the light themes),
        // where muted ink would fall to 2.26:1; ink reads 5.20 / 5.20 / 15.29 / 7.84 there.
        <p
          className="absolute inset-x-0 px-4 text-center text-xs font-normal text-surf-ink"
          style={{
            top: art ? Math.min(art.bottom + LOADING_LINE_GAP, art.height - LOADING_LINE_ROOM) : "50%",
          }}
          data-loading-line
        >
          {THREE_D_COPY.gettingReady}
        </p>
      )}
    </div>
  );
}

/** A development server's picture scripts and specs may start with the room off; a production build never reads it. */
function readBareRoom(): boolean {
  if (process.env.NODE_ENV === "production") return false;
  return (globalThis as { __shaper3dBareRoom?: unknown }).__shaper3dBareRoom === true;
}

/** What a move takes the screen to: the board's lie, which face is up, where the viewer stands, and the crop. */
interface Move {
  angles?: RackAngles;
  flipped?: boolean;
  heading?: 0 | 180;
  viewer?: Viewer;
  crop?: CropView;
}

/** How far back a release looks for the drag's speed: a board held still this long before letting go doesn't glide. */
const GLIDE_SAMPLE_MS = 80;
/** A tap is shorter than this, and travels less than `TAP_MAX_TRAVEL_PX` — the 2D viewers' own double-tap rule. */
const TAP_MAX_MS = 250;
const TAP_MAX_TRAVEL_PX = 10;
/** A trackpad pinch's running level is re-read from the shown level after this much quiet (as the 2D viewers do). */
const PINCH_WHEEL_RESYNC_MS = 300;
/** Shift with an arrow key slides the board this share of the canvas (UI-SPEC §5). */
const KEY_SLIDE_SHARE = 1 / 20;

/** Safari's own pinch events (a Mac trackpad, and an iPhone's page pinch). Not in the DOM types. */
interface SafariGestureEvent extends UIEvent {
  scale: number;
  clientX: number;
  clientY: number;
}

/** A pointer's place on the canvas, in its own CSS dots from the top-left corner. */
function canvasPoint(host: HTMLElement, clientX: number, clientY: number) {
  const box = host.getBoundingClientRect();
  return { x: clientX - box.left, y: clientY - box.top };
}

/** Captures a pointer to the canvas, so a drag keeps working outside it. A pointer the browser no longer counts as
 * active can't be captured; the drag still works inside the canvas. */
function capture(host: HTMLElement, pointerId: number) {
  try {
    host.setPointerCapture(pointerId);
  } catch {
    // See above.
  }
}

/** The turn as the host's `data-turn` reports it to the tests: four numbers to 1e-4. */
function turnText(turn: Quat): string {
  return turn.map((v) => (Math.round(v * 1e4) / 1e4 + 0).toFixed(4)).join(" ");
}

/** Where the viewer stands as the host's `data-viewer` reports it to the tests: azimuth, elevation and sight, to 0.01°. */
function viewerText(viewer: Viewer): string {
  return [viewer.azimuthDeg, viewer.elevationDeg, viewer.sightDeg].map((v) => (Math.round(v * 100) / 100 + 0).toFixed(2)).join(" ");
}

/** The crop as the host's `data-crop` reports it to the tests: the level, then the slide's two fractions to 1e-4. */
function cropText(view: CropView): string {
  const f = (v: number) => (Math.round(v * 1e4) / 1e4 + 0).toFixed(4);
  return `${view.zoom} ${f(view.cx)} ${f(view.cy)}`;
}

/** A message centred on the canvas: what happened, then what to do (UI-SPEC §8). */
function CanvasMessage({ line1, line2 }: { line1: string; line2: string }) {
  return (
    // On the canvas's ground (`--surf-canvas`, not the darker ground behind the board: the muted second line needs
    // the canvas's 4.58:1 — on the 3D ground it would fall to 2.76:1), covering the host (and any canvas a lost context left behind), so the host keeps
    // its spoken name while the message shows.
    <div
      className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-md bg-surf-canvas"
      data-canvas-message
    >
      <div className="flex max-w-[280px] flex-col gap-1 px-4 text-center">
        <p className="text-sm font-normal text-surf-ink">{line1}</p>
        <p className="text-xs font-normal text-surf-ink-muted">{line2}</p>
      </div>
    </div>
  );
}

/**
 * Where one CAD button stands (Phase 26, D-01), before the screen turns it into its line: the done line keeps the
 * writer's counts as the server sent them.
 */
type CadButtonState =
  | { kind: "idle" }
  | { kind: "preparing" }
  | { kind: "ready" }
  | { kind: "done"; fileName: string; counts: readonly number[] }
  | { kind: "note"; text: string };

const CAD_IDLE: CadButtonState = { kind: "idle" };

/**
 * Export STEP File or Export 3D .dxf File, made by the server when its button is pressed and never before (Phase 26,
 * D-01). The press asks `startProFile` inside the tap with this button's kind, the system on screen and the board as it
 * stands (the store's `designSnapshotFields`), and nothing else: never the logo, never a tier. Then:
 *
 * - one tap (the way that ships): the browser saves the server's answer itself, and the done line reads with the
 *   server's own counts and the file's name;
 * - two taps (the fallback): the file is held in the page, the button reads its Save label, and the next press saves it
 *   from memory inside that tap, nothing awaited first;
 * - anything else: the button is back as it was, with a line saying why (no connection, the hour's cap in minutes, the
 *   premium line, or the failed words), and the next press tries again.
 *
 * A change of the board (its name included) or of the system, losing the tier, or leaving the screen stops a wait and
 * drops a held file, and the button is back to idle: a file is always the board as it stood at the tap. `allowed` is the
 * tier's answer, re-checked at each press and at the Save; the server decides again whatever the page says.
 *
 * `refusedByPlan` is the line for the one refusal that is about the plan (Phase 27): which plan has the file once charging
 * is on, today's premium line until then. It shows only when a plan ended while the page was open.
 */
function useServerCadFile(
  kind: "step" | "dxf",
  allowed: boolean,
  snapshot: DesignSnapshotFields,
  system: UnitsSystem,
  refusedByPlan: string,
) {
  const [state, setState] = useState<CadButtonState>(CAD_IDLE);
  /** The tap's wait or fetch, kept so a board change or leaving the screen can stop it. */
  const job = useRef<{ cancel: () => void } | null>(null);
  /** The two-tap way's file, held for the second press. */
  const held = useRef<{ fileName: string; counts: readonly number[]; save: () => void } | null>(null);
  /** Asks Clerk for a fresh sign-in when the server answers "sign in" to this signed-in screen (code review WR-02). */
  const refreshSignIn = useRefreshSignIn();

  // A new board, a new system or the tier turning off: back to idle in this very render, so no line or Save label from
  // the board before is ever shown. The effect below stops the wait and drops the held file.
  const [seen, setSeen] = useState({ snapshot, system, allowed });
  if (seen.snapshot !== snapshot || seen.system !== system || seen.allowed !== allowed) {
    setSeen({ snapshot, system, allowed });
    setState(CAD_IDLE);
  }
  useEffect(() => {
    const tap = job;
    const file = held;
    return () => {
      tap.current?.cancel();
      tap.current = null;
      file.current = null;
    };
  }, [snapshot, system, allowed]);

  /** `blocked` is another file being made on this page: the server makes one at a time, so a new file waits (a held file's Save does not). */
  const press = (blocked = false) => {
    if (!allowed) return;
    const holding = held.current;
    if (holding) {
      // The second tap: the held file saved inside this tap, with nothing awaited first.
      held.current = null;
      job.current = null;
      try {
        holding.save();
        setState({ kind: "done", fileName: holding.fileName, counts: holding.counts });
      } catch (error) {
        console.error(`The ${kind === "step" ? "STEP file" : "3D .dxf"} could not be saved:`, error);
        setState({ kind: "note", text: THREE_D_COPY.exportFailed });
      }
      return;
    }
    if (job.current || blocked) return;
    const fileName = proFileName(kind, snapshot.boardName);
    const tap = startProFile({ kind, system, snapshot });
    job.current = tap;
    setState({ kind: "preparing" });
    void tap.done.then((outcome) => {
      // Dropped meanwhile (a board change, the tier turned off, the screen left): nothing more to do.
      if (job.current !== tap) return;
      if (outcome.kind === "saved") {
        // The browser is saving through the tap's hidden frame, so the job is let go rather than stopped.
        job.current = null;
        setState({ kind: "done", fileName, counts: outcome.counts });
      } else if (outcome.kind === "ready") {
        held.current = { fileName: outcome.fileName, counts: outcome.counts, save: outcome.save };
        setState({ kind: "ready" });
      } else {
        job.current = null;
        // These buttons are only live for a signed-in shaper whose tier has the files, so a "sign in" answer is a sign-in that
        // has just gone stale (Clerk answers a POST with an expired cookie "signed out"): the failed words, not the lock.
        const text = proFileLine(outcome, { failed: THREE_D_COPY.exportFailed, locked: refusedByPlan, signedIn: true });
        // And the stale sign-in is renewed straight away, so the retry those words invite works at once.
        refreshSignIn(outcome);
        setState(text === null ? CAD_IDLE : { kind: "note", text });
      }
    });
  };

  return { state, press };
}

/** A count the server sent, or 0 when it sent none (it always sends them for these two files). */
const countAt = (counts: readonly number[], index: number) => counts[index] ?? 0;

export function ThreeDScreen() {
  const {
    outlineGeometry,
    sideProfile,
    effectiveRails,
    outline,
    boardName,
    modelId,
    finPlacement,
    effectiveFins,
    bottom,
    bottomBoard,
    resolvedBottom,
    designSnapshotFields,
  } = useDesign();
  const { system } = useUnits();

  // The board's surface, from the litres' own input. A board the builder refuses (a value that isn't a number,
  // a length outside the app's range) gets the can't-build message rather than a half-built shape.
  const built = useMemo(() => {
    try {
      const surface = buildBoardSurface({
        // The store's one bottom (Phase 17, D-21): the drawn board carries the cut the litres count, channels
        // included; a flat bottom adds nothing to the input. The Export .brd File carries the same bottom with the
        // channels left out (quick 261112-c2d), built in the tap below.
        sections: designCrossSectionInput(outlineGeometry, sideProfile, effectiveRails, outline.length, { bottom, board: bottomBoard }),
        geometry: outlineGeometry,
        rockerAt: sideProfile.rockerAt,
      });
      const { centre, points } = framePointsOf(surface.positions);
      const board: Omit<BoardSceneInput, "colours"> = {
        mesh: renderMesh(surface),
        stringer: stringerLines(surface),
        framePoints: points,
        centre,
        wire: wireSegments(wireLines(surface)),
      };
      return { ok: true as const, surface, board, triangles: surface.triangleCount };
    } catch (error) {
      return { ok: false as const, error };
    }
  }, [outlineGeometry, sideProfile, effectiveRails, outline.length, bottom, bottomBoard]);

  useEffect(() => {
    if (!built.ok) console.error("The 3D board could not be built:", built.error);
  }, [built]);

  // How this board sits on its racks: the Raise controls measure from it and Nose and Tail frame by it.
  const seat = useMemo(() => (built.ok ? rackSeat(built.board.framePoints) : null), [built]);

  // The fins (16-10, D-06, D-21, D-25): FINS' own placement, each fin stood on the board's bottom with its generic
  // outline. Shown unless the shaper switches Fins off — a view switch, never stored, never part of the board (D-17).
  const fins = useMemo(
    () =>
      placedFins(
        finPlacement.marks,
        effectiveFins.finSetup,
        effectiveFins.twinTemplate,
        outline.length,
        sideProfile.rockerAt,
      ),
    [finPlacement.marks, effectiveFins.finSetup, effectiveFins.twinTemplate, outline.length, sideProfile.rockerAt],
  );
  const droppedFins = finPlacement.marks.length - fins.length;
  useEffect(() => {
    if (droppedFins > 0) console.error(`The 3D board left out ${droppedFins} fin(s) whose figures are not numbers.`);
  }, [droppedFins]);
  const [showFins, setShowFins] = useState(true);
  const finsRef = useRef<{ fins: readonly PlacedFin[]; visible: boolean }>({ fins, visible: showFins });

  // The blank's ghost (16-11, D-08): the blank ROCKER draws — its top view built exactly as ROCKER builds it, and its
  // side view's bottom and deck — as a see-through shell round the board. Off until the shaper presses Blank; a hand-set
  // board has none. A view switch only: never stored, never part of the board or the files (D-16, D-17).
  const ghost = useMemo(
    () =>
      buildBlankGhost(
        sideProfile.blank,
        buildBlankTopView({
          blank: sideProfile.blank,
          geometry: outlineGeometry,
          length: sideProfile.length,
          samples: TOP_VIEW_SAMPLES,
        }),
      ),
    [sideProfile.blank, outlineGeometry, sideProfile.length],
  );
  const [showBlank, setShowBlank] = useState(false);
  const ghostRef = useRef<{ ghost: BlankGhost | null; visible: boolean }>({ ghost, visible: showBlank });

  // Contour Stripes (16-11, D-12) and the wire view (D-42): each replaces the foam's shading, so the board has one look
  // at a time. Off until pressed; a view switch only, like the other two.
  const [look, setLook] = useState<"shaded" | "stripes" | "wire">("shaded");
  const stripes = look === "stripes";
  const wire = look === "wire";
  const stripesRef = useRef(stripes);
  const wireRef = useRef(wire);

  const pageLive = useSyncExternalStore(subscribeNever, isLive, isServerPaint);
  const [loadingSlow, setLoadingSlow] = useState(false);

  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<BoardSceneHandle | null>(null);
  const coloursRef = useRef<SceneColours | null>(null);
  const boardRef = useRef<Omit<BoardSceneInput, "colours"> | null>(null);
  // The board's turn (16-07, UI-SPEC §5): plain numbers (lib/geometry/view-3d.ts) kept in a ref, never in React
  // state (the rack's Pattern 7). Each change hands it to the scene, which turns the board's group alone and draws
  // one frame — the strips never move (D-10). Nothing is remembered between visits (D-17).
  const turnRef = useRef<Quat>(REST_TURN);
  /** Which face Deck or Bottom last put up: the Rotate on Side reading is taken from it (D-43). */
  const flippedRef = useRef(false);
  /** Which end Nose or Tail last turned toward you on Turn the Board; Look Down the Rail reads from it. */
  const headingRef = useRef<0 | 180>(0);
  /** Where the viewer stands: moved on Walk Around alone, and back to the one view on Turn the Board; never stored. */
  const viewerRef = useRef<Viewer>(REST_VIEWER);
  /** What a drag does, as the handlers read it: never Walk Around with the room off. */
  const walkingRef = useRef(false);
  /** Whether the room is drawn: off, the board spins freely with no racks and no limit. */
  const roomRef = useRef(true);
  /** Which room the scene paints, for a scene that mounts after the Room icon has been pressed. */
  const lookRef = useRef<BayLook>("theme");
  // A premium shaper's own logo on the walls (Phase 19, D-14, D-26): the wall logo whenever one is stored, else the
  // paper logo — its picture, its shape and which of the two it is — or null for the founder's two. The scene hangs it
  // from the moment it mounts, so a shaper's bay never shows the founder's logos first (Pitfall 9).
  const { bayLogo } = useBrand();
  // Until charging starts the two CAD files are one pair on this page: both open only when the tier has both (Phase 25),
  // and one locked line is drawn for the pair.
  const entitlements = useEntitlements();
  const proFiles = entitlements.has("step-export") && entitlements.has("dxf-export");
  // Once charging is on each of the three files has its own lock (Phase 27, D-06), so a plan may have one and not another.
  // A shaper whose record could not be read is answered open for all three (D-16): the press asks the server, which reads
  // the record again.
  const brdLock = lockOf(entitlements, "brd-export");
  const stepLock = lockOf(entitlements, "step-export");
  const dxfLock = lockOf(entitlements, "dxf-export");
  /** May each CAD button ask the server: its own lock once charging is on, today's pair until then. */
  const stepAllowed = entitlements.live ? stepLock === "open" : proFiles;
  const dxfAllowed = entitlements.live ? dxfLock === "open" : proFiles;
  // Export STEP File and Export 3D .dxf File (Phase 20, D-05, D-13, D-15; Phase 26, D-01): each file is made by the server
  // when its own button is pressed, from the board on screen, and never before: nothing is built or asked for when the
  // page opens or the board changes. Whether each may be asked for is the server's answer (D-23); the server decides
  // again at the tap.
  const step = useServerCadFile(
    "step",
    stepAllowed,
    designSnapshotFields,
    system,
    entitlements.live ? lockRefusal("step-export") : THREE_D_COPY.exportCadLocked,
  );
  const dxf = useServerCadFile(
    "dxf",
    dxfAllowed,
    designSnapshotFields,
    system,
    entitlements.live ? lockRefusal("dxf-export") : THREE_D_COPY.exportCadLocked,
  );
  const brandSrc = bayLogo?.logo.src ?? null;
  const brandAspect = bayLogo ? bayLogo.logo.width / bayLogo.logo.height : null;
  const brandKind = bayLogo?.kind ?? null;
  const brandLogo = useMemo<BayBrandLogo | null>(
    () =>
      brandSrc !== null && brandAspect !== null && brandKind !== null
        ? { src: brandSrc, aspect: brandAspect, kind: brandKind }
        : null,
    [brandSrc, brandAspect, brandKind],
  );
  /** The logo the scene mounts with, and the one it last hung. */
  const brandRef = useRef(brandLogo);
  /** The glide or move under way, if any: its animation frame. */
  const motionRef = useRef(0);
  /** How the move under way lands: a slider, a drag or a key finishes it at once rather than stranding it halfway. */
  const landingRef = useRef<(() => void) | null>(null);
  // What the panel reads (the rack's Pattern 7): only the panel's own controls re-render during a drag.
  const [rackStore] = useState(makeRackStore);
  // The zoom and the slide (16-09, UI-SPEC §4–§5): a crop of the fixed camera's picture (crop-zoom.ts), kept in a
  // ref like the turn and handed straight to the scene, which draws one frame per change. React state holds only
  // what the zoom row shows — the level, and whether there is anything for Back to 1x to undo.
  const cropRef = useRef<CropView>(AT_ONE_CROP);
  const [zoomRow, setZoomRow] = useState<{ zoom: number; atOne: boolean }>({ zoom: 1, atOne: true });
  // What the scene last reported. Each mount's cleanup puts it back to `loading`, and a mount that has gone can
  // no longer report, so a scene that comes back (after the board could not be built and then could again) never
  // shows an old mount's state.
  const [sceneState, setSceneState] = useState<CanvasState>("loading");
  const buildable = built.ok;

  // Export .brd File (16-12, D-14, D-16; quick 261110-tvk; quick 261112-dbi; Phase 26, D-03): the tap asks the server for
  // the board's .brd, made from the board on screen, and opens a preview drawn from the server's own bytes; nothing is
  // downloaded until the preview's Save, which downloads those same bytes inside its own tap with nothing awaited first
  // (Safari's rule). The file is the board's whatever the Fins, Blank, Contour Stripes or Wire View switches say, and needs
  // no 3D drawing. While the server works the button waits and its line reads "Making the file…". The done line stays until
  // the next export or until the shaper leaves the screen (this state goes with the screen); a board that can't be built
  // has nothing to export.
  const [exportResult, setExportResult] = useState<ExportState>({ kind: "idle" });
  const exportState: ExportState = built.ok ? exportResult : { kind: "cant-build" };
  // The server makes one file at a time per shaper, so while any of the three is being made the other buttons wait
  // (code review WR-01): a second press would be refused "busy" for a file that was never wrong.
  const fileBeingMade = step.state.kind === "preparing" || dxf.state.kind === "preparing" || exportResult.kind === "working";
  const exportButtonRef = useRef<HTMLButtonElement | null>(null);
  const [prepared, setPrepared] = useState<{ file: BrdFileWithPreview; swallowNote: boolean; channelsNote: boolean; quadNote: boolean } | null>(null);
  /** The tap's fetch, kept so a board change or leaving the screen can stop it. */
  const brdFetch = useRef<AbortController | null>(null);

  // A new board (its name included) or a new system: a wait is stopped, and the preview of the board before is put away
  // unsaved, so a file is always the board as it stood at the tap. The done line stays, as it always has.
  const [brdSeen, setBrdSeen] = useState({ snapshot: designSnapshotFields, system });
  if (brdSeen.snapshot !== designSnapshotFields || brdSeen.system !== system) {
    setBrdSeen({ snapshot: designSnapshotFields, system });
    if (exportResult.kind === "working") setExportResult({ kind: "idle" });
    if (prepared !== null) setPrepared(null);
  }
  useEffect(() => {
    const tap = brdFetch;
    return () => {
      tap.current?.abort();
      tap.current = null;
    };
  }, [designSnapshotFields, system]);

  const onExport = () => {
    // A padlocked button opens its lock window and never comes here; this keeps it so (Phase 27).
    if (brdLock === "padlock") return;
    if (!built.ok || brdFetch.current || fileBeingMade) return;
    // What the page itself says beside the file, worked out from the board on screen as it stands at the tap: the
    // swallow note from the drawn surface, the channels note from the board's bottom, the quad note from the fin setup.
    const notes = {
      swallowNote: brdTailWrittenSquare(built.surface),
      channelsNote: brdLeavesChannelsOut(bottom),
      quadNote: effectiveFins.finSetup === "quad",
    };
    // The preview's rail line and maximum thickness are worked out from the bottom the file is written from: the board
    // before its channels are cut (quick 261112-c2d, quick 261112-lmr). They never reach the file's bytes.
    const fileBottom = brdFileBottom(bottom, bottomBoard);
    const sides: BrdSideProfileInput = {
      resolved: fileBottom === bottom ? resolvedBottom : resolveBottom(fileBottom, bottomBoard),
      board: bottomBoard,
      profile: sideProfile,
    };
    const controller = new AbortController();
    brdFetch.current = controller;
    setExportResult({ kind: "working" });
    void fetchProFile({ kind: "brd", system, snapshot: designSnapshotFields }, controller.signal).then((result) => {
      // Dropped meanwhile (a board change, the screen left): nothing more to do.
      if (brdFetch.current !== controller) return;
      brdFetch.current = null;
      if (result.kind !== "file") {
        // A .brd is locked for nobody until charging starts (D-07), so until then no refusal is a lock, and the words are
        // the ones the page has always had (code review WR-04). Once charging is on the button is padlocked for a visitor
        // and a free account, so a refusal by plan means a plan that ended while the page was open: the line says which
        // plan has the file (Phase 27). For a shaper the server handed the page as signed in, a "sign in" answer is then a
        // sign-in that has just gone stale, as on the CAD buttons: the failed words, never that their plan lacks the file.
        const words = entitlements.live
          ? { failed: THREE_D_COPY.exportFailed, locked: lockRefusal("brd-export"), signedIn: entitlements.signedIn }
          : { failed: THREE_D_COPY.exportFailed, locked: THREE_D_COPY.exportBrdLocked };
        const text = proFileLine(result, words);
        setExportResult(text === null ? { kind: "idle" } : { kind: "note", text });
        return;
      }
      try {
        // Drawn from the server's own bytes, exactly as the preview has always been drawn from a file's: unlocked, read,
        // then laid out. The count of cross-sections is the file's own.
        const preview = brdPreview(readBrdText(unscrambleBrd(result.bytes)));
        const file: BrdFileWithPreview = {
          name: result.fileName,
          data: result.bytes,
          sectionCount: preview.slices.length,
          preview,
          profile: brdPreviewProfile(preview, sides),
        };
        setExportResult({ kind: "idle" });
        setPrepared({ file, ...notes });
      } catch (error) {
        console.error("The board file could not be read:", error);
        setExportResult({ kind: "failed" });
      }
    });
  };
  /** The preview's Save: the very bytes it was drawn from, downloaded inside this tap, then the dialog closes. */
  const onSaveBrd = () => {
    if (!prepared) return;
    try {
      const { fileName, sliceCount } = saveBrdExport(prepared.file);
      setExportResult({ kind: "done", fileName, sliceCount });
    } catch (error) {
      console.error("The board file could not be saved:", error);
      setExportResult({ kind: "failed" });
    }
    setPrepared(null);
  };

  // The greyed pair is today's lock, for the time before charging starts. Once it is on each button has its own padlock,
  // and a shaper whose record could not be read gets three live buttons, never the greyed pair (D-16).
  const cadAvailability: CadAvailability = !entitlements.live && !proFiles ? "locked" : !built.ok ? "cant-build" : "ready";
  const stepLine: CadLineState =
    step.state.kind === "done"
      ? { kind: "done", fileName: step.state.fileName, sections: countAt(step.state.counts, 0) }
      : step.state;
  const dxfLine: CadDxfLineState =
    dxf.state.kind === "done"
      ? { kind: "done", fileName: dxf.state.fileName, slices: countAt(dxf.state.counts, 0), faces: countAt(dxf.state.counts, 1) }
      : dxf.state;
  const onExportStep = () => {
    if (!built.ok) return;
    step.press(fileBeingMade);
  };
  const onExportDxf = () => {
    if (!built.ok) return;
    dxf.press(fileBeingMade);
  };

  /** Shows a crop in the scene for the canvas's size now. */
  const showCrop = useCallback((view: CropView) => {
    const host = hostRef.current;
    if (!host) return;
    host.dataset.crop = cropText(view);
    sceneRef.current?.setCrop(isAtOneCrop(view) ? null : cropRect(view, host.clientWidth, host.clientHeight));
  }, []);

  /** Hands the crop to the scene for the canvas's size now — a resized canvas keeps the same zoom and slide. */
  const pushCrop = useCallback(() => showCrop(cropRef.current), [showCrop]);

  const applyCrop = useCallback(
    (view: CropView) => {
      const last = cropRef.current;
      if (view.zoom === last.zoom && view.cx === last.cx && view.cy === last.cy) return;
      cropRef.current = view;
      pushCrop();
      const atOne = isAtOneCrop(view);
      setZoomRow((row) => (row.zoom === view.zoom && row.atOne === atOne ? row : { zoom: view.zoom, atOne }));
    },
    [pushCrop],
  );

  // Hand the fins and the Fins switch to the scene that is drawing; a press made while it loads applies when it arrives.
  // Nothing else changes: the turn, the frame and the crop stay as they are.
  useEffect(() => {
    finsRef.current = { fins, visible: showFins };
    sceneRef.current?.setFins(fins, showFins);
  }, [fins, showFins]);

  // The same for the blank's ghost and the Blank switch.
  useEffect(() => {
    ghostRef.current = { ghost, visible: showBlank };
    sceneRef.current?.setGhost(ghost, showBlank);
  }, [ghost, showBlank]);

  // And for Contour Stripes.
  useEffect(() => {
    stripesRef.current = stripes;
    sceneRef.current?.setStripes(stripes);
  }, [stripes]);

  // And for the wire view.
  useEffect(() => {
    wireRef.current = wire;
    sceneRef.current?.setWire(wire);
  }, [wire]);

  // The Room icon (the founder, 2026-11-05: "we also need a toggle to turn the room off (plain background)"; three steps
  // since 2026-11-06, quick 261106-ni6; a fourth since 2026-12-08, fast 227): the theme room when the screen opens, then the
  // bright blue room, then no room with the back wall's logo, then no room and no logo, and never saved. A view switch
  // only, like the other three, and Walk Around has no meaning with no room.
  const bareRoom = useSyncExternalStore(subscribeNever, readBareRoom, isServerPaint);
  const [lookPick, setLookPick] = useState<BayLook | null>(null);
  const bayLook: BayLook = lookPick ?? (bareRoom ? "bare" : "theme");
  const roomOn = bayRoomOn(bayLook);
  const [mode, setMode] = useState<DragMode>("turn");
  const dragMode: DragMode = roomOn ? mode : "turn";

  // The colours follow the theme while the screen is open (UI-SPEC § Color, §16): a new theme class on the page, or the
  // computer's own light or dark setting changing under System, re-reads the theme's colours and repaints the scene in
  // place — the turn, the zoom and the slide untouched. One observer and one listener, gone with the screen (T-16-24).
  useEffect(() => {
    const recolour = () => {
      // Before the scene's code arrives there is nothing to repaint: the scene reads the colours itself as it starts.
      if (!coloursRef.current) return;
      const colours = readSceneColours();
      if (coloursKey(colours) === coloursKey(coloursRef.current)) return;
      coloursRef.current = colours;
      sceneRef.current?.setColours(colours);
    };
    const observer = new MutationObserver(recolour);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    const scheme = window.matchMedia("(prefers-color-scheme: dark)");
    scheme.addEventListener("change", recolour);
    return () => {
      observer.disconnect();
      scheme.removeEventListener("change", recolour);
    };
  }, []);

  // Hand every new board to the scene that is drawing (the turn and the room are kept).
  useEffect(() => {
    boardRef.current = built.ok ? built.board : null;
    if (built.ok && sceneRef.current && coloursRef.current) {
      sceneRef.current.setBoard({ ...built.board, colours: coloursRef.current });
    }
  }, [built]);

  // Fetch the drawing code and start the scene; one scene per mount, each with its own canvas (research
  // Pitfall 4: React's development double-mount must never re-use a canvas whose context was given up).
  useEffect(() => {
    const host = hostRef.current;
    if (!buildable || !host) return;
    let live = true;
    let handle: BoardSceneHandle | null = null;
    let observer: ResizeObserver | null = null;
    const report = (state: CanvasState) => {
      if (live) setSceneState(state);
    };
    import("./board-scene")
      .then(({ mountBoardScene }) => {
        const board = boardRef.current;
        if (!live || !board) return;
        // The theme's colours are read here, once the code has arrived, and never in the effect itself: on the
        // first load this effect runs before the theme provider's own (a parent's effects run after its
        // children's), while the page's theme class is briefly missing, so Slate and Phosphor read Daylight's
        // ground and foam. By the time the import has resolved, every effect of that first pass has run.
        const colours = readSceneColours();
        coloursRef.current = colours;
        handle = mountBoardScene(host, { ...board, colours }, { onState: report }, { brandLogo: brandRef.current });
        sceneRef.current = handle;
        handle.setFins(finsRef.current.fins, finsRef.current.visible);
        handle.setGhost(ghostRef.current.ghost, ghostRef.current.visible);
        handle.setStripes(stripesRef.current);
        handle.setWire(wireRef.current);
        handle.setRoom(lookRef.current);
        handle.setFree(roomRef.current ? 0 : 1);
        // A turn made or a view picked while the drawing was still loading is applied as the board appears (UI-SPEC §9).
        handle.setTurn(turnRef.current);
        handle.setViewer(viewerRef.current);
        // Every new size re-works the lens (the scene's resize) and keeps the zoom and the slide.
        const fit = () => {
          handle?.resize(host.clientWidth, host.clientHeight);
          pushCrop();
        };
        fit();
        observer = new ResizeObserver(fit);
        observer.observe(host);
      })
      .catch((error: unknown) => {
        console.error("The 3D view's drawing code did not load:", error);
        report("didnt-load");
      });
    return () => {
      live = false;
      observer?.disconnect();
      handle?.dispose();
      if (sceneRef.current === handle) sceneRef.current = null;
      setSceneState("loading");
    };
  }, [buildable, pushCrop]);

  // A logo changed after the bay opened (a shaper uploading or removing theirs): the scene re-hangs the walls in place.
  // The first render's logo is the one the scene mounts with, so it is never hung twice.
  useEffect(() => {
    if (brandRef.current === brandLogo) return;
    brandRef.current = brandLogo;
    sceneRef.current?.setBrandLogo(brandLogo);
  }, [brandLogo]);

  // ------------------------------------------------------------------------------------------------------------
  // Turning the board by hand (16-07, UI-SPEC §5): a drag turns it like a ball under the hand, and letting go of a
  // moving drag lets it glide to rest — never under reduced motion, and the board never turns by itself (D-13).
  // ------------------------------------------------------------------------------------------------------------
  const reducedMotion = useReducedMotion();
  const reducedRef = useRef(reducedMotion);
  useEffect(() => {
    reducedRef.current = reducedMotion;
  }, [reducedMotion]);
  const dragRef = useRef<{ id: number; x: number; y: number; samples: { t: number; x: number; y: number }[] } | null>(
    null,
  );

  /** The panel's readings for the turn and the viewer as they stand. */
  const readPanel = useCallback(() => {
    const shown = shownAngles(turnRef.current, flippedRef.current);
    const sight = walkingRef.current ? viewerRef.current.sightDeg : lookOfSwing(shown.swing, headingRef.current);
    rackStore.set({ ...shown, sight });
  }, [rackStore]);

  const applyTurn = useCallback(
    (turn: Quat, read = true) => {
      turnRef.current = turn;
      const host = hostRef.current;
      if (host) host.dataset.turn = turnText(turn);
      sceneRef.current?.setTurn(turn);
      if (read) readPanel();
    },
    [readPanel],
  );

  const applyViewer = useCallback(
    (viewer: Viewer, read = true) => {
      viewerRef.current = viewer;
      const host = hostRef.current;
      if (host) host.dataset.viewer = viewerText(viewer);
      sceneRef.current?.setViewer(viewer);
      if (read) readPanel();
    },
    [readPanel],
  );

  /** This board's lens for this window, worked out once for each (the sum is too long for every move of a drag). */
  const lensRef = useRef<{ points: readonly Vec3[]; aspect: number; lens: BayLens } | null>(null);
  const lensNow = (): BayLens | null => {
    const board = boardRef.current;
    const host = hostRef.current;
    if (!board || !seat || !host) return null;
    const aspect = host.clientWidth / Math.max(1, host.clientHeight);
    const last = lensRef.current;
    if (last && last.points === board.framePoints && last.aspect === aspect) return last.lens;
    const lens = bayLens(board.framePoints, seat, aspect);
    lensRef.current = { points: board.framePoints, aspect, lens };
    return lens;
  };

  /** A viewer by hand stays in the room: `clampViewer` for this board and this window's lens. */
  const heldViewer = (viewer: Viewer) => {
    const lens = lensNow();
    return lens && seat ? clampViewer(viewer, seat, lens) : viewer;
  };

  const stopMotion = useCallback(() => {
    if (motionRef.current) cancelAnimationFrame(motionRef.current);
    motionRef.current = 0;
    landingRef.current = null;
  }, []);

  /** Stops a glide where it is, and lands a move where it was going. */
  const finishMotion = useCallback(() => {
    const landing = landingRef.current;
    stopMotion();
    landing?.();
  }, [stopMotion]);

  // The host reports the turn and the crop from its first paint, and a motion under way stops when the screen goes.
  useEffect(() => {
    const host = hostRef.current;
    if (host) {
      host.dataset.turn = turnText(turnRef.current);
      host.dataset.viewer = viewerText(viewerRef.current);
      host.dataset.crop = cropText(cropRef.current);
    }
    return stopMotion;
  }, [stopMotion]);

  const shortSide = () => {
    const host = hostRef.current;
    return host ? Math.min(host.clientWidth, host.clientHeight) : 0;
  };

  /** What the hidden live region last said, and how many times — a new node each time, so a repeat is heard. */
  const [spoken, setSpoken] = useState<{ text: string; count: number }>({ text: "", count: 0 });
  const say = (text: string) => setSpoken((last) => ({ text, count: last.count + 1 }));
  /** Back to 1x (the button, a double-click or double-tap, the 0 key): the zoom and the slide undone, the turn kept,
   * and a screen reader hears it. At 1x already, nothing happens and nothing is said. */
  const backToOne = () => {
    finishMotion();
    if (isAtOneCrop(cropRef.current)) return;
    applyCrop(AT_ONE_CROP);
    say(THREE_D_COPY.oneXSpoken);
  };

  // Two fingers, a slide and a double-tap (16-09, UI-SPEC §5): touch points down on the canvas by pointer id, the
  // pinch under way (worked out from its start), the mouse's slide, and the taps a double-tap is read from.
  const touchesRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{ start: CropView; mid: { x: number; y: number }; dist: number } | null>(null);
  const slideRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const tapRef = useRef<{ t: number; x: number; y: number; far: boolean } | null>(null);
  const lastTapRef = useRef<{ t: number; x: number; y: number } | null>(null);

  /** The two fingers' midpoint and spread, from the first two touch points down. */
  const fingers = () => {
    const [a, b] = [...touchesRef.current.values()];
    return { mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, dist: Math.hypot(b.x - a.x, b.y - a.y) };
  };
  const startPinch = () => {
    pinchRef.current = { start: cropRef.current, ...fingers() };
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const host = event.currentTarget;
    if (event.pointerType === "touch") {
      const p = canvasPoint(host, event.clientX, event.clientY);
      touchesRef.current.set(event.pointerId, p);
      capture(host, event.pointerId);
      if (touchesRef.current.size === 2) {
        // A second finger: a glide stops where it is and a button's move lands, and the two fingers zoom about their
        // midpoint and slide (UI-SPEC §5). The board's turn is untouched; a twist does nothing.
        dragRef.current = null;
        finishMotion();
        tapRef.current = null;
        lastTapRef.current = null;
        startPinch();
        return;
      }
      if (touchesRef.current.size > 2) return;
      tapRef.current = { t: event.timeStamp, x: p.x, y: p.y, far: false };
    } else if (event.button === 1 || event.button === 2 || (event.button === 0 && event.shiftKey)) {
      // Right-drag, middle-drag, or Shift with the left button (a one-button trackpad): slide the board.
      if (slideRef.current || dragRef.current) return;
      // A middle press would otherwise start the browser's own autoscroll.
      if (event.button === 1) event.preventDefault();
      finishMotion();
      capture(host, event.pointerId);
      slideRef.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
      if (event.pointerType === "mouse") host.style.cursor = "move";
      return;
    }
    // One primary pointer turns the board: the mouse's left button, one finger or a pen.
    if (!event.isPrimary || dragRef.current) return;
    if (event.pointerType === "mouse" && (event.button !== 0 || event.shiftKey)) return;
    finishMotion();
    capture(host, event.pointerId);
    const point = { t: performance.now(), x: event.clientX, y: event.clientY };
    dragRef.current = { id: event.pointerId, x: event.clientX, y: event.clientY, samples: [point] };
    if (event.pointerType === "mouse") host.style.cursor = "grabbing";
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const host = event.currentTarget;
    if (event.pointerType === "touch" && touchesRef.current.has(event.pointerId)) {
      const p = canvasPoint(host, event.clientX, event.clientY);
      touchesRef.current.set(event.pointerId, p);
      const tap = tapRef.current;
      if (tap && Math.hypot(p.x - tap.x, p.y - tap.y) > TAP_MAX_TRAVEL_PX) tap.far = true;
      const pinch = pinchRef.current;
      if (pinch && touchesRef.current.size >= 2) {
        const { mid, dist } = fingers();
        applyCrop(cropPinch(pinch.start, host.clientWidth, host.clientHeight, pinch.mid, pinch.dist, mid, dist));
        return;
      }
    }
    const slide = slideRef.current;
    if (slide && slide.id === event.pointerId) {
      const dx = event.clientX - slide.x;
      const dy = event.clientY - slide.y;
      slideRef.current = { id: slide.id, x: event.clientX, y: event.clientY };
      applyCrop(cropSlide(cropRef.current, host.clientWidth, host.clientHeight, dx, dy));
      return;
    }
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (dx === 0 && dy === 0) return;
    drag.x = event.clientX;
    drag.y = event.clientY;
    const t = performance.now();
    drag.samples.push({ t, x: event.clientX, y: event.clientY });
    while (drag.samples.length > 2 && drag.samples[0].t < t - GLIDE_SAMPLE_MS) drag.samples.shift();
    if (walkingRef.current) applyViewer(heldViewer(walkDrag(viewerRef.current, dx, dy, shortSide())));
    else if (roomRef.current) applyTurn(rackTurn(rackDrag(rackAngles(turnRef.current), dx, dy, shortSide(), viewerRef.current)));
    else applyTurn(dragTurn(turnRef.current, dx, dy, shortSide(), viewerLook(viewerRef.current)));
  };

  const endDrag = (event: PointerEvent<HTMLDivElement>, glide: boolean) => {
    const host = event.currentTarget;
    if (event.pointerType === "touch" && touchesRef.current.delete(event.pointerId)) {
      if (pinchRef.current) {
        // A third finger lifted: carry on from the two still down. Down to one: the pinch ends, and that finger
        // doesn't turn the board until a new touch starts.
        if (touchesRef.current.size >= 2) startPinch();
        else pinchRef.current = null;
        return;
      }
      // A double-tap goes back to 1x: two short taps close together in time and place (the 2D viewers' rule).
      const tap = tapRef.current;
      tapRef.current = null;
      if (glide && tap && !tap.far && event.timeStamp - tap.t < TAP_MAX_MS) {
        const last = lastTapRef.current;
        if (last && tap.t - last.t <= DOUBLE_TAP_MS && Math.hypot(tap.x - last.x, tap.y - last.y) <= DOUBLE_TAP_SLOP_PX) {
          lastTapRef.current = null;
          backToOne();
        } else {
          lastTapRef.current = { t: event.timeStamp, x: tap.x, y: tap.y };
        }
      }
    }
    const slide = slideRef.current;
    if (slide && slide.id === event.pointerId) {
      slideRef.current = null;
      host.style.cursor = "";
      if (host.hasPointerCapture(event.pointerId)) host.releasePointerCapture(event.pointerId);
      return;
    }
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    dragRef.current = null;
    host.style.cursor = "";
    if (host.hasPointerCapture(event.pointerId)) host.releasePointerCapture(event.pointerId);
    // The glide (D-13): the drag's speed over its last moment keeps the board turning, slowing to rest over
    // GLIDE_MS. Under reduced motion the board stops dead where it was let go.
    if (!glide || reducedRef.current) return;
    const now = performance.now();
    const recent = drag.samples.filter((s) => s.t >= now - GLIDE_SAMPLE_MS);
    const short = shortSide();
    if (recent.length < 2 || !(short > 0)) return;
    const first = recent[0];
    const last = recent[recent.length - 1];
    const k = Math.PI / short / Math.max(1, now - first.t);
    const vx = (last.x - first.x) * k;
    const vy = (last.y - first.y) * k;
    if (vx === 0 && vy === 0) return;
    if (walkingRef.current) {
      // A walk glides on as a turn does (D-13), in the same degrees a drag walks.
      const velocity = { azimuthDeg: (vx * 180) / Math.PI, elevationDeg: (vy * 180) / Math.PI };
      const start = viewerRef.current;
      const began = performance.now();
      const tick = () => {
        const { azimuthDeg, elevationDeg, done } = walkGlideAt(velocity, performance.now() - began);
        applyViewer(
          heldViewer({
            ...start,
            azimuthDeg: start.azimuthDeg + azimuthDeg,
            elevationDeg: start.elevationDeg + elevationDeg,
          }),
        );
        motionRef.current = done ? 0 : requestAnimationFrame(tick);
      };
      motionRef.current = requestAnimationFrame(tick);
      return;
    }
    if (roomRef.current) {
      // On the racks the glide carries on as the drag did, in the same degrees, so the racks stay put here too.
      const velocity = { azimuthDeg: (vx * 180) / Math.PI, elevationDeg: (vy * 180) / Math.PI };
      const start = rackAngles(turnRef.current);
      const viewer = viewerRef.current;
      const began = performance.now();
      const tick = () => {
        const { azimuthDeg, elevationDeg, done } = walkGlideAt(velocity, performance.now() - began);
        applyTurn(rackTurn(rackNudge(start, azimuthDeg, elevationDeg, viewer)));
        motionRef.current = done ? 0 : requestAnimationFrame(tick);
      };
      motionRef.current = requestAnimationFrame(tick);
      return;
    }
    // About the very axis `dragTurn` turns about: the picture's up for a sideways drag, its right for an up-down one.
    const { right, up } = cameraAxes(viewerLook(viewerRef.current));
    const velocity: Vec3 = [up[0] * vx + right[0] * vy, up[1] * vx + right[1] * vy, up[2] * vx + right[2] * vy];
    const start = turnRef.current;
    const began = performance.now();
    const tick = () => {
      const { turnSince, done } = glideAt(velocity, performance.now() - began);
      applyTurn(quatMultiply(turnSince, start));
      motionRef.current = done ? 0 : requestAnimationFrame(tick);
    };
    motionRef.current = requestAnimationFrame(tick);
  };

  // ------------------------------------------------------------------------------------------------------------
  // The preset views, Reset View and the keys (16-07, UI-SPEC §3, §5, §13).
  // ------------------------------------------------------------------------------------------------------------
  const descriptionId = useId();

  /**
   * Takes the screen to a move's lie, face, viewer and crop, together: over VIEW_TURN_MS with the rack's settle curve, or
   * at once under reduced motion. A glide under way stops first and a move under way lands first, so the new move starts
   * from where the last one was going. Picked while the drawing is still loading, the move is kept and shows when the
   * board appears. The panel's readings hold still until it lands, so Flip the Board leaves them reading what they read.
   */
  const moveTo = (move: Move, instant = false) => {
    finishMotion();
    dragRef.current = null;
    const land = () => {
      landingRef.current = null;
      if (move.flipped !== undefined) flippedRef.current = move.flipped;
      if (move.heading !== undefined) headingRef.current = move.heading;
      if (move.angles) applyTurn(rackTurn(move.angles), false);
      if (move.viewer) applyViewer(move.viewer, false);
      if (move.crop) {
        showCrop(move.crop);
        applyCrop(move.crop);
      }
      readPanel();
    };
    if (!sceneRef.current || sceneState !== "ready" || instant || reducedRef.current) {
      land();
      return;
    }
    landingRef.current = land;
    const fromAngles = rackAngles(turnRef.current);
    const fromViewer = viewerRef.current;
    const fromCrop = cropRef.current;
    const began = performance.now();
    const tick = () => {
      const t = (performance.now() - began) / VIEW_TURN_MS;
      if (t >= 1) {
        motionRef.current = 0;
        land();
        return;
      }
      const k = easeOut(t);
      if (move.angles) applyTurn(rackTurn(anglesBetween(fromAngles, move.angles, k)), false);
      if (move.viewer) applyViewer(walkBetween(fromViewer, move.viewer, k), false);
      if (move.crop) {
        const to = move.crop;
        showCrop({
          zoom: fromCrop.zoom + (to.zoom - fromCrop.zoom) * k,
          cx: fromCrop.cx + (to.cx - fromCrop.cx) * k,
          cy: fromCrop.cy + (to.cy - fromCrop.cy) * k,
        });
      }
      motionRef.current = requestAnimationFrame(tick);
    };
    motionRef.current = requestAnimationFrame(tick);
  };

  /**
   * The five buttons (the founder, 2026-11-05). On Turn the Board there is one view and only the board moves: Deck and
   * Bottom put that face up on the racks, Nose and Tail turn it end for end so that end is nearer you, and Side has nothing
   * to do. On Walk Around you move inside the room: Deck and Bottom stand you directly above the board, nose toward the
   * back wall; Nose, Tail and Side stand you there. The racks never move, and nothing zooms by itself. A press during a
   * move lands that move first, so each button reads the board's landed lie, face and heading.
   */
  const onView = (name: ViewName) => {
    finishMotion();
    const walking = walkingRef.current;
    if (name === "deck" || name === "bottom") {
      const heading = walking ? 0 : headingRef.current;
      moveTo({
        angles: { swing: heading, lift: 0, roll: name === "deck" ? 0 : 180 },
        flipped: name === "bottom",
        heading,
        viewer: walking ? WALK_VIEWS[name] : undefined,
        crop: AT_ONE_CROP,
      });
      say(THREE_D_COPY.viewSpoken[name]);
    } else if (walking) {
      moveTo({ viewer: standAt(name, rackAngles(turnRef.current).swing), crop: AT_ONE_CROP });
      say(THREE_D_COPY.viewSpoken[name]);
    } else if (name === "side") {
      say(THREE_D_COPY.sideNeedsWalk);
    } else {
      const heading = name === "nose" ? 180 : 0;
      moveTo({ angles: { ...rackAngles(turnRef.current), swing: heading }, heading, crop: AT_ONE_CROP });
      say(THREE_D_COPY.endTowardYou[name]);
    }
  };
  const onReset = (instant = false) => {
    moveTo({ angles: AT_REST, flipped: false, heading: 0, viewer: REST_VIEWER, crop: AT_ONE_CROP }, instant);
    say(THREE_D_COPY.resetSpoken);
  };

  // Each control writes its own plane. The other two come from the turn's exact angles, never from the rounded thumbs,
  // so a whole-degree reading can never creep them (the plan's trap 1). A slider touched while a view's move is still
  // under way lands that move first: Rotate on Side then reads from the face the move was putting up, and Look Down the
  // Rail from the end it was turning toward you, the same promise the comment above onView makes for the buttons. (Before
  // quick 261109-efm, Bottom, then Deck, then a touch of Rotate on Side landed the board bottom up again.)
  const setPlane = (change: Partial<RackAngles>) => {
    finishMotion();
    applyTurn(rackTurn({ ...rackAngles(turnRef.current), ...change }));
  };
  const onRaise = (end: RaisedEnd, heightMm: number) => {
    if (!seat) return;
    setPlane({ lift: liftOfRaise(heightMm, seat) * (end === "nose" ? 1 : -1) });
  };
  const onRoll = (shown: number) => {
    finishMotion();
    setPlane({ roll: totalRoll(shown, flippedRef.current) });
  };
  // Look Down the Rail moves you on Walk Around. On Turn the Board you stay put, so it turns the board instead, the same few
  // degrees, which gives the same line of sight down the rail with the room still. Either way a move under way lands first,
  // so the few degrees are measured from the end the board was turning toward you.
  const onSight = (sightDeg: number) => {
    finishMotion();
    if (!walkingRef.current) {
      setPlane({ swing: headingRef.current + sightDeg });
      return;
    }
    applyViewer({ ...viewerRef.current, sightDeg });
  };

  /** The keys the canvas takes while it has focus (UI-SPEC §5), each at once: the arrows turn 15°, Shift with an
   * arrow slides a twentieth of the canvas, plus (or =) and minus zoom one step, 0 goes back to 1x and Home resets.
   * Nothing else is taken — no key with Ctrl, Alt or the command key, so the browser's own zoom keys still work —
   * and Tab always leaves. */
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget || message) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const host = event.currentTarget;
    if (event.key === "+" || event.key === "=" || event.key === "-" || event.key === "\u2212") {
      event.preventDefault();
      onZoomStep(event.key === "+" || event.key === "=" ? 1 : -1);
      return;
    }
    if (event.key === "0") {
      event.preventDefault();
      backToOne();
      return;
    }
    const arrow = ({ ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" } as const)[
      event.key as "ArrowLeft"
    ];
    if (arrow && event.shiftKey) {
      event.preventDefault();
      finishMotion();
      const w = host.clientWidth * KEY_SLIDE_SHARE;
      const h = host.clientHeight * KEY_SLIDE_SHARE;
      const [dx, dy] = { left: [-w, 0], right: [w, 0], up: [0, -h], down: [0, h] }[arrow];
      applyCrop(cropSlide(cropRef.current, host.clientWidth, host.clientHeight, dx, dy));
      return;
    }
    if (event.shiftKey) return;
    if (arrow) {
      event.preventDefault();
      finishMotion();
      if (walkingRef.current) applyViewer(heldViewer(walkKey(viewerRef.current, arrow)));
      else if (roomRef.current) applyTurn(rackTurn(rackKey(rackAngles(turnRef.current), arrow, viewerRef.current)));
      else applyTurn(keyTurn(turnRef.current, arrow, viewerLook(viewerRef.current)));
    } else if (event.key === "Home") {
      event.preventDefault();
      onReset(true);
    }
  };

  // The two modes (the founder, 2026-11-05). Turn the Board has the one view, so coming back to it brings you home.
  // Walk Around starts from where you stand, and takes over Look Down the Rail, so a board turned a few degrees for it
  // straightens first. With nothing to undo, the switch moves nothing.
  const onMode = (next: DragMode) => {
    finishMotion();
    dragRef.current = null;
    setMode(next);
    walkingRef.current = next === "walk";
    const now = rackAngles(turnRef.current);
    if (next === "turn") moveTo({ viewer: REST_VIEWER });
    else if (lookOfSwing(now.swing, headingRef.current) !== 0) moveTo({ angles: { ...now, swing: headingRef.current } });
    else readPanel();
  };
  useEffect(() => {
    walkingRef.current = dragMode === "walk";
  }, [dragMode]);

  // With the room off nothing holds the board, and it turns about its home in any direction (D-44). Turning the room back
  // on settles it onto its racks by the nearest pose, with a glide. Going from one room to the other only repaints: the
  // early return comes before finishMotion, so a move under way carries on and lands (quick 261106-ni6).
  useEffect(() => {
    const was = roomRef.current;
    roomRef.current = roomOn;
    lookRef.current = bayLook;
    const scene = sceneRef.current;
    scene?.setRoom(bayLook);
    if (was === roomOn) return;
    finishMotion();
    if (!roomOn) {
      scene?.setFree(1);
      return;
    }
    const from = turnRef.current;
    const to = settleOnRacks(from);
    flippedRef.current = isBottomUp(rackAngles(to).roll);
    headingRef.current = headingOf(rackAngles(to).swing);
    // The settle lands like any move: a key, a drag or a slider during it finishes it, on the racks.
    const land = () => {
      landingRef.current = null;
      sceneRef.current?.setFree(0);
      applyTurn(to);
    };
    if (!scene || reducedRef.current) {
      land();
      return;
    }
    landingRef.current = land;
    const began = performance.now();
    const tick = () => {
      const t = (performance.now() - began) / VIEW_TURN_MS;
      if (t >= 1) {
        motionRef.current = 0;
        land();
        return;
      }
      const k = easeOut(t);
      scene.setFree(1 - k);
      applyTurn(slerpShortest(from, to, k), false);
      motionRef.current = requestAnimationFrame(tick);
    };
    motionRef.current = requestAnimationFrame(tick);
  }, [roomOn, bayLook, applyTurn, finishMotion]);

  // ------------------------------------------------------------------------------------------------------------
  // Zooming (16-09, UI-SPEC §4–§5): the zoom row, the wheel, a trackpad pinch and the keys, in the 2D viewers' half
  // steps, 1x to 10x; and Wide view, which hides the sidebar exactly as TEMPLATE's and ROCKER's does (§2, §4).
  // ------------------------------------------------------------------------------------------------------------
  const [wideView, setWideView] = useState(false);
  const onZoomStep = (steps: number) => {
    finishMotion();
    const host = hostRef.current;
    if (host) applyCrop(cropStep(cropRef.current, host.clientWidth, host.clientHeight, steps));
  };

  // The wheel: a native listener, not React's `onWheel`, which React attaches as passive and so can never stop the
  // page or the panel scrolling under the drawing. One notch is one half step toward the pointer (the 2D viewers'
  // wheel rule, zoom-math.ts).
  const zoomableRef = useRef(false);
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let wheelAcc: WheelAccumulator = { sum: 0, lastMs: Number.NEGATIVE_INFINITY };
    let pinchWheel = { zoom: 1, lastMs: Number.NEGATIVE_INFINITY };
    const onWheel = (event: WheelEvent) => {
      if (!zoomableRef.current) return;
      event.preventDefault();
      const { x, y } = canvasPoint(host, event.clientX, event.clientY);
      const delta = normaliseWheelDelta(event.deltaY, event.deltaMode, window.innerHeight);
      const current = cropRef.current;
      let zoom: number;
      if (event.ctrlKey) {
        // A trackpad pinch in Chrome and Firefox: in proportion to the pinch, snapped to the half steps.
        if (event.timeStamp - pinchWheel.lastMs > PINCH_WHEEL_RESYNC_MS) pinchWheel = { zoom: current.zoom, lastMs: 0 };
        const running = Math.min(Math.max(pinchWheel.zoom * Math.exp(-delta * PINCH_WHEEL_RATE), 1), DEFAULT_MAX_ZOOM);
        pinchWheel = { zoom: running, lastMs: event.timeStamp };
        zoom = running;
      } else {
        const step = wheelStep(wheelAcc, delta, event.timeStamp);
        wheelAcc = step.acc;
        if (step.steps === 0) return;
        zoom = stepZoom(current.zoom, step.steps, DEFAULT_MAX_ZOOM);
      }
      applyCrop(cropZoomAt(current, host.clientWidth, host.clientHeight, zoom, x, y));
    };

    // Safari's own pinch events: always cancelled, so an iPhone never pinch-zooms the page over the drawing; and on a
    // Mac trackpad, where a pinch arrives as these rather than ctrl + wheel, they zoom toward the pinch. On a touch
    // screen the fingers' own pointer events do the zooming, so these are ignored while a finger is down.
    let gesture: { start: CropView } | null = null;
    const onGestureStart = (event: Event) => {
      event.preventDefault();
      gesture = touchesRef.current.size > 0 || !zoomableRef.current ? null : { start: cropRef.current };
    };
    const onGestureChange = (event: Event) => {
      event.preventDefault();
      if (!gesture || touchesRef.current.size > 0) return;
      const e = event as SafariGestureEvent;
      const { x, y } = canvasPoint(host, e.clientX, e.clientY);
      const zoom = gesture.start.zoom * e.scale;
      applyCrop(cropZoomAt(cropRef.current, host.clientWidth, host.clientHeight, zoom, x, y));
    };
    const onGestureEnd = (event: Event) => {
      event.preventDefault();
      gesture = null;
    };

    // The canvas carries `touch-action: none`; these are the backstop, so no browser scrolls or zooms the page from
    // a finger on the drawing.
    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length >= 2 && event.cancelable) event.preventDefault();
    };
    const onTouchMove = (event: TouchEvent) => {
      if (event.cancelable) event.preventDefault();
    };

    const active = { passive: false } as const;
    host.addEventListener("wheel", onWheel, active);
    host.addEventListener("gesturestart", onGestureStart, active);
    host.addEventListener("gesturechange", onGestureChange, active);
    host.addEventListener("gestureend", onGestureEnd, active);
    host.addEventListener("touchstart", onTouchStart, active);
    host.addEventListener("touchmove", onTouchMove, active);
    return () => {
      host.removeEventListener("wheel", onWheel);
      host.removeEventListener("gesturestart", onGestureStart);
      host.removeEventListener("gesturechange", onGestureChange);
      host.removeEventListener("gestureend", onGestureEnd);
      host.removeEventListener("touchstart", onTouchStart);
      host.removeEventListener("touchmove", onTouchMove);
    };
  }, [applyCrop]);

  const state: CanvasState = built.ok ? sceneState : "cant-build";
  const message =
    state === "cant-build"
      ? THREE_D_COPY.boardCantBeDrawn
      : state === "no-webgl"
        ? THREE_D_COPY.browserCantDraw
        : state === "didnt-load"
          ? THREE_D_COPY.didntLoad
          : null;
  const name = bandBoardName(modelId, boardName);
  // The zoom row comes with the board and goes while a canvas message shows (UI-SPEC §4, §8).
  const zoomable = state === "ready" || state === "lost";
  useEffect(() => {
    zoomableRef.current = zoomable;
  }, [zoomable]);
  // The loading picture shows once the page is live and until the lit board is ready; after a second, its line too.
  const loading = state === "loading" && pageLive;
  // Its drawing is the first view's own, so it needs the canvas's size, and goes when the board has landed. A board with
  // no surface has no picture: the line alone.
  const [canvasSize, setCanvasSize] = useState<{ width: number; height: number } | null>(null);
  useEffect(() => {
    const host = hostRef.current;
    if (!host || !loading) return;
    const observer = new ResizeObserver(() => setCanvasSize({ width: host.clientWidth, height: host.clientHeight }));
    observer.observe(host);
    return () => observer.disconnect();
  }, [loading]);
  const loadingArt = useMemo<LoadingArt | null>(() => {
    if (!loading || !built.ok || !seat || !canvasSize || !(canvasSize.width > 0) || !(canvasSize.height > 0)) return null;
    const { width, height } = canvasSize;
    const { framePoints, stringer, centre } = built.board;
    const deck = stringer.deck.map((p): Vec3 => [p[0] - centre[0], p[1] - centre[1], p[2] - centre[2]]);
    const lens = bayLens(framePoints, seat, width / height);
    return { ...firstViewOutline(framePoints, deck, lens, seat, width, height), width, height };
  }, [loading, built, seat, canvasSize]);
  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => setLoadingSlow(true), LOADING_LINE_AFTER_MS);
    return () => {
      clearTimeout(timer);
      setLoadingSlow(false);
    };
  }, [loading]);

  return (
    <>
    <DesignScreenShell
      wideView={wideView}
      controls={
        <ThreeDControls
          onView={onView}
          onReset={() => onReset()}
          modeSwitch={<ThreeDModeSwitch mode={dragMode} onMode={onMode} disabled={message !== null || !roomOn} />}
          sideWaits={dragMode === "turn"}
          drawingUnavailable={message !== null}
          exportState={exportState}
          exportSwallowNote={built.ok && brdTailWrittenSquare(built.surface)}
          exportChannelsNote={built.ok && brdLeavesChannelsOut(bottom)}
          exportButtonRef={exportButtonRef}
          onExport={onExport}
          fileBeingMade={fileBeingMade}
          cadAvailability={cadAvailability}
          stepLine={stepLine}
          onExportStep={onExportStep}
          dxfLine={dxfLine}
          onExportDxf={onExportDxf}
          brdLock={brdLock}
          stepLock={stepLock}
          dxfLock={dxfLock}
        >
          <ThreeDOnTheRacks
            store={rackStore}
            seat={seat}
            onRaise={onRaise}
            onRoll={onRoll}
            onSight={onSight}
            disabled={message !== null}
          />
          <ThreeDRailBlend />
        </ThreeDControls>
      }
      canvas={
        <TabbedPanel
          bare={wideView}
          tabs={[{ id: "board", label: THREE_D_COPY.tab }]}
          active="board"
          compactOnPhone="drawing"
          panelClassName={CARD_FOCUS_RING}
          trailing={(strip) => <BoardNameTab touchClearance={strip.touchClearance} />}
        >
          {/* The canvas box: it fills the card on a computer and a sideways phone, and on an upright phone it is
              exactly tall enough that the drawing column comes out at its 66dvh cap — 31 dots of rims and the tab
              strip (UI-SPEC §2). Never printed (§12). */}
          <div className="relative flex min-h-0 flex-1 max-shell:h-[calc(66dvh-31px)] max-shell:flex-none print:hidden">
            {/* The room fills the viewer to the faint line (the founder, 2026-11-06): this box bleeds out over the card's own
                pad, and only the drawing goes in it. The corner's two rows stay outside it, in the canvas box, so they
                sit exactly where they always have. Its bleed is the pad `TabbedPanel` draws: 12 dots on the ordinary card,
                none under either phone rule, and 4 in Wide view at every size, because the phone rules stand down there.
                The clip is here and not on the card, which would cut the corner buttons' 44-dot touch boxes on a phone;
                its curve is the card's own, less the 1-dot line. The drawing, the loading picture and a message share it,
                so the outline still lands on the lit board. */}
            <div
              data-three-d-drawing
              className={cn(
                "absolute overflow-hidden rounded-[calc(var(--radius-lg)-1px)]",
                wideView ? "-inset-1" : "-inset-3 max-shell:inset-0 [@media(max-height:500px)]:inset-0",
              )}
            >
              {/* The scene makes its own <canvas> inside this host; React puts nothing else in it. */}
              <div
                ref={hostRef}
                data-board-3d
                data-board-state={state}
                data-triangles={built.ok ? built.triangles : 0}
                tabIndex={0}
                role="application"
                aria-roledescription={THREE_D_COPY.canvasRole}
                aria-label={THREE_D_COPY.canvasName(name)}
                aria-describedby={descriptionId}
                data-mode={dragMode}
                data-bay={roomOn ? "on" : "off"}
                data-bay-look={bayLook}
                aria-busy={state === "loading" ? true : undefined}
                onKeyDown={onKeyDown}
                onPointerDown={message ? undefined : onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={(event) => endDrag(event, true)}
                onPointerCancel={(event) => endDrag(event, false)}
                onLostPointerCapture={(event) => endDrag(event, false)}
                onDoubleClick={message ? undefined : backToOne}
                // Right-drag slides the board, so the right-click menu (`contextmenu`) is kept off the drawing — only here.
                onContextMenu={(event) => event.preventDefault()}
                className="focus-ring-accent absolute inset-0 cursor-grab touch-none overflow-hidden rounded-md bg-[var(--surf-3d-ground)] coarse:cursor-auto"
              />
              {/* Replaced by the lit board in the same render the scene reports it drawn: no fade (§9 step 4). */}
              {loading && <LoadingPicture art={loadingArt} slow={loadingSlow} />}
              {message && <CanvasMessage line1={message.line1} line2={message.line2} />}
            </div>
            {/* The corner toolbar (UI-SPEC §4, D-35), there from the first paint: on a computer and a sideways phone,
                Wide view — exactly TEMPLATE's button — then the switches for what the picture includes; on an upright
                phone, which has no sidebar to hide, those switches alone, packed into the corner. No Rotate button
                (D-04). */}
            <ViewerToolbar>
              <ViewerToolbarButton
                onClick={() => setWideView(!wideView)}
                pressed={wideView}
                label={wideView ? "Show the sidebar" : "Hide the sidebar for a wider view"}
                title={wideView ? "Show the sidebar" : "Wide view"}
                className="max-shell:hidden"
              >
                {wideView ? <PanelLeftOpenIcon className="size-6" /> : <PanelLeftCloseIcon className="size-6" />}
              </ViewerToolbarButton>
              <ThreeDShowButtons
                showFins={showFins}
                onShowFins={setShowFins}
                showBlank={showBlank}
                onShowBlank={setShowBlank}
                hasBlank={ghost !== null}
                stripes={stripes}
                onStripes={(on) => setLook(on ? "stripes" : "shaded")}
                wire={wire}
                onWire={(on) => setLook(on ? "wire" : "shaded")}
                roomLook={bayLook}
                onRoomLook={setLookPick}
                disabled={message !== null}
              />
            </ViewerToolbar>
            {/* The zoom row every drawing has (UI-SPEC §4): under the corner toolbar at every width, since the corner
                always holds the switches (D-35). */}
            {zoomable && (
              <ViewerZoomRow
                zoom={zoomRow.zoom}
                maxZoom={DEFAULT_MAX_ZOOM}
                atOne={zoomRow.atOne}
                onStep={onZoomStep}
                onReset={backToOne}
                placement="under-toolbar"
              />
            )}
            {/* For a screen reader (UI-SPEC §13): how to move the board, and — always in the page, empty until a
                view is picked — which view it is now. Turning by hand is never announced. */}
            <p id={descriptionId} className="sr-only">
              {dragMode === "walk" ? THREE_D_COPY.canvasDescriptionWalk : THREE_D_COPY.canvasDescription}
            </p>
            <div role="status" aria-live="polite" className="sr-only" data-three-d-spoken>
              {spoken.text && <span key={spoken.count}>{spoken.text}</span>}
            </div>
          </div>
        </TabbedPanel>
      }
    />
    <BrdPreviewDialog
      prepared={prepared?.file ?? null}
      swallowNote={prepared?.swallowNote ?? false}
      channelsNote={prepared?.channelsNote ?? false}
      quadNote={prepared?.quadNote ?? false}
      onSave={onSaveBrd}
      onOpenChange={(open) => {
        if (!open) setPrepared(null);
      }}
      finalFocus={exportButtonRef}
    />
    </>
  );
}
