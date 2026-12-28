"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { BoardRack, type BoardRackEntry } from "@/components/setup/board-rack";
import { OpenBoardFile } from "@/components/setup/open-board-file";
import { PresetCard } from "@/components/setup/preset-card";
import { ReplaceBoardDialog } from "@/components/setup/replace-board-dialog";
import { SiteFooter } from "@/components/site-footer";
import { useDesign } from "@/components/design/design-store";
import { BOARD_PRESETS, type BoardPreset } from "@/lib/geometry/presets";
import type { DesignSnapshotFields } from "@/lib/models/design-snapshot";
import type { RackModel } from "@/lib/models/rack-models";

interface SetupScreenProps {
  /** Saved boards for the signed-in shaper (MODL-03), already validated by `app/page.tsx` — a
   * signed-out visitor or one with no saved boards gets an empty array, which `BoardRack`
   * renders as nothing at all (D-06). */
  models: RackModel[];
  /** The shaper's stored rack order (Phase 15, D-03): their saved board ids in the order they
   * arranged them. Null or absent means they never have, and the rack keeps today's automatic
   * order. Read in `app/page.tsx` from 15-08; `BoardRack` applies it through `applyStoredOrder`. */
  rackOrder?: readonly string[] | null;
  /** Saved boards that count but could not be put on the rack, or null when the board list could not be read (Phase 28):
   * the rack's heading then counts nothing against the plan. */
  savedElsewhere?: number | null;
  /** Phase 21 (D-16): the Community Board Shop's home section — `app/page.tsx` passes its server-rendered
   * shelf inside a `Suspense`; the practice rack (`app/test-rack`) passes nothing. */
  shop?: ReactNode;
  /** The founder's mark, decided on the server (`app/page.tsx`, or the practice rack's stand-in) and only ever a boolean
   * here (quick 261213-363): a board he hid offers Unhide in its ⋯ menu. */
  canUnhide?: boolean;
}

/** Each kind of thing D-07/D-10's shared confirm can be about to replace the board with — a preset, a
 * saved board, or a board from a file (quick 261103-k8o). */
type PendingReplacement =
  | { kind: "preset"; preset: BoardPreset }
  | { kind: "model"; model: RackModel }
  | { kind: "file"; fields: DesignSnapshotFields };

/**
 * The setup screen — `/`'s entire content (D-05/D-06). Reads `applyPreset`/`applyModel` and
 * `hasBoardInProgress` from the shared `DesignProvider` (mounted in app/layout.tsx) exactly like
 * a `/design/*` screen reads its own slice, following the `outline-editor.tsx` client-screen
 * pattern. Layout follows the approved UI-SPEC: shadcn neutral-theme canvas + cards, with the
 * surf accent cyan as the one borrowed accent color, so the setup screen reads as part of the
 * same product as the dark-nav design screens rather than a second visual language.
 *
 * Dialog-open state and the pending replacement are plain `useState`, following the
 * `outline-editor.tsx` convention of view-only state staying local and never lifted into the
 * shared store (D-07/D-10's confirm gate is a view concern, not design data).
 *
 * Quick 261103-k8o (2026-11-03): Open a board file… sits under the preset cards. A readable board
 * from a file opens straight away as a new, unsaved board (`applyBoardFile`) when nothing is in
 * progress, and otherwise waits behind the same confirm, in its own words ("Open this board file?").
 */
export function SetupScreen({ models, rackOrder = null, savedElsewhere = null, shop = null, canUnhide = false }: SetupScreenProps) {
  const { applyPreset, applyModel, applyBoardFile, hasBoardInProgress, modelId, setOpenBoardShop } = useDesign();
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pending, setPending] = useState<PendingReplacement | null>(null);

  const goToEditor = () => router.push("/design/outline");

  // Compose one list — the in-progress entry (from the design store) plus one entry per saved
  // row (from props). `BoardRack` puts them in order through `applyStoredOrder`, the one ordering
  // rule (Phase 15: the unsaved board first, then the shaper's own order or the automatic one), so
  // nothing is sorted here.
  const rackEntries: BoardRackEntry[] = useMemo(() => {
    const entries: BoardRackEntry[] = models.map((model) => ({ kind: "saved" as const, model }));
    // Only a board with no saved home yet gets the "in progress — not saved" card. Once the
    // shaper saves it, modelId points at a row and the board is autosaving — its rack presence
    // is its own saved card (revalidated on every save), and a second card claiming "not saved"
    // would be both a duplicate and a lie.
    if (hasBoardInProgress && modelId === null) {
      entries.push({ kind: "in-progress" as const });
    }
    return entries;
  }, [models, hasBoardInProgress, modelId]);

  const handleSelectPreset = (preset: BoardPreset) => {
    if (!hasBoardInProgress) {
      applyPreset(preset);
      goToEditor();
      return;
    }
    setPending({ kind: "preset", preset });
    setConfirmOpen(true);
  };

  const handleSelectModel = (model: RackModel) => {
    // The board that is already open in the design store: just continue it. Re-applying the
    // stored row here would silently roll the shaper back to the last-saved snapshot, losing
    // any edit newer than the last autosave flush — and confirming "replace your in-progress
    // board?" against itself is a nonsense question.
    if (model.id === modelId) {
      // The rack's row is the server's latest word on where the board stands with the Shop, so a mark gone stale
      // elsewhere (another tab, another device, the founder's Hide on /shop) is put right here (quick 261213-fah). The
      // lock is left as it is.
      setOpenBoardShop(model.id, model.shop);
      goToEditor();
      return;
    }
    if (!hasBoardInProgress) {
      applyModel(model.id, model.snapshot, model.locked, model.shop);
      goToEditor();
      return;
    }
    setPending({ kind: "model", model });
    setConfirmOpen(true);
  };

  // A board from a file (quick 261103-k8o): already read and found openable by OpenBoardFile, so
  // only the in-progress question is left.
  const handleOpenFile = (fields: DesignSnapshotFields) => {
    if (!hasBoardInProgress) {
      applyBoardFile(fields);
      goToEditor();
      return;
    }
    setPending({ kind: "file", fields });
    setConfirmOpen(true);
  };

  const handleConfirm = () => {
    if (pending?.kind === "preset") {
      applyPreset(pending.preset);
    } else if (pending?.kind === "model") {
      applyModel(pending.model.id, pending.model.snapshot, pending.model.locked, pending.model.shop);
    } else if (pending?.kind === "file") {
      applyBoardFile(pending.fields);
    }
    setConfirmOpen(false);
    setPending(null);
    goToEditor();
  };

  const handleCancel = (open: boolean) => {
    setConfirmOpen(open);
    if (!open) {
      setPending(null);
    }
  };

  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-surf-ground">
      {/* This container carries a bare DOM hook for the browser test to measure, changing no
          pixel — the same convention as the design screens' own scroller and phone-menu hooks.
          Its inset is a single unprefixed 32px value with one width-keyed 16px override for the
          phone, replacing the old two-breakpoint split: that split's own boundary sat BELOW the
          app's 820px shell breakpoint, so it would have fought the phone-width override inside
          the 768-819px band with the winner decided by Tailwind's sort order rather than intent.
          Removing the collision instead of betting on it — at 820px and above the result (32px)
          is identical to what the old split already produced there, which is why this rewrite
          touches nothing on a desktop. The top/bottom gaps get the same treatment: the existing
          64px desktop value stays, with a phone-width override (24px above the first card, 32px
          below the last one — the scale's section-padding and stacked-block steps).
          Phase 15 (D-06): on a short screen — a phone held sideways, by height alone — the page's
          gutters tighten to the phone chrome's own values at any width (16 across, 8 above, 32
          below), written inline as CLAUDE.md's short-screen rule is; never a third switch.
          Quick 261208-ktp (the founder, 2026-12-08): on a wide window the Board Rack alone takes
          the screen's width, up to 1,600 dots centred, so a big monitor stands every board in one
          row at the taller height. The heading, the preset cards and Open a board file keep the
          old 960-dot column in the inner `data-setup-column` below (the old 1,024-dot column less
          its gutters, under each gutter rule), so they sit exactly where they did; on a window no
          wider than 1,024 dots nothing moves at all. The hook stays on this outer box, with every
          gutter unchanged, because the phone tests read its gutters and its scroller. */}
      <div
        data-setup-content
        className="mx-auto max-w-[100rem] px-8 pt-16 pb-16 max-shell:px-4 max-shell:pt-6 max-shell:pb-8 [@media(max-height:500px)]:px-4 [@media(max-height:500px)]:pt-2 [@media(max-height:500px)]:pb-8"
      >
        <BoardRack
          entries={rackEntries}
          rackOrder={rackOrder}
          savedElsewhere={savedElsewhere}
          onSelectModel={handleSelectModel}
          onContinue={goToEditor}
          canUnhide={canUnhide}
        />
        <div data-setup-column className="mx-auto max-w-[60rem] max-shell:max-w-[62rem] [@media(max-height:500px)]:max-w-[62rem]">
          {/* The phone-width headline size below is already an app size (the rack heading and
              every card name use it) — no new size introduced. At the desktop size, with the app's
              wide all-caps tracking, "Shape a New Board" doesn't fit one line on a 360px phone. */}
          <h1 className="text-3xl max-shell:text-xl leading-[1.2] font-display text-surf-ink uppercase tracking-architectural font-extrabold">
            Shape a New Board
          </h1>
          {/* A phone-width override brings the gap above and between cards down to 16px (the
              scale's card-gap step); the column rule itself is left completely alone — it already
              gives one card per row at every real phone width, and forcing a single column up to
              the shell breakpoint would waste a rotated phone's screen. */}
          <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 max-shell:mt-4 max-shell:gap-4">
            {BOARD_PRESETS.map((preset) => (
              <PresetCard key={preset.id} preset={preset} onSelect={handleSelectPreset} />
            ))}
          </div>
          <OpenBoardFile onOpen={handleOpenFile} />
        </div>
        {/* Phase 21 (D-16, UI-SPEC § A): the Community Board Shop's shelf — a server-rendered section
            handed in by app/page.tsx, standing after the preset grid in the 100rem box's full width (ten
            cards a row at 1600 dots, one swiped row on an upright phone). Absent while it loads. */}
        {shop}
      </div>
      {/* The site footer (quick 261006-fom, D-02/D-03): the last thing in the home page's scroller,
          in the column's own width and side padding (including the short-screen gutter), so its
          faint rule lines up with the cards above it. */}
      <div className="mx-auto max-w-5xl px-8 pb-8 max-shell:px-4 max-shell:pb-6 [@media(max-height:500px)]:px-4">
        <SiteFooter className="mt-0" />
      </div>
      <ReplaceBoardDialog
        open={confirmOpen}
        onOpenChange={handleCancel}
        onConfirm={handleConfirm}
        mode={pending?.kind === "model" ? "open-saved" : pending?.kind === "file" ? "open-file" : "preset"}
      />
    </div>
  );
}
