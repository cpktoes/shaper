"use client";

import { lazy, Suspense, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useDesign } from "@/components/design/design-store";
import { ReplaceBoardDialog } from "@/components/setup/replace-board-dialog";
import type { ShopCard as ShopCardRecord, ShopViewer } from "@/lib/shop/shop-board";
import { cn } from "@/lib/utils";
import { ShopCard } from "./shop-card";
import type { ShopCopyRequest } from "./shop-preview-dialog";

// The preview and its drawings load only when a card is first pressed, so the home page's first load carries none of them.
const ShopPreviewDialog = lazy(() => import("./shop-preview-dialog"));

/**
 * The two ways the Shop's cards stand (UI-SPEC § A, § C). Both read the window's width alone — the layout switch — never
 * the pointer: a phone held sideways is a desktop-shell width and gets the grid.
 *
 * - `shelf` (the home page): at or above 820 dots a grid of cards at least 142 dots wide (ten a row at 1600); below it one
 *   row of fixed 142-dot cards, swiped sideways edge to edge, each snapping to the screen's 16-dot gutter.
 * - `page` (`/shop`): a grid at every width — below 820 cards at least 160 dots wide, or half the row on the narrowest
 *   phone, so a phone gets two a row (173 dots each at 390; sketch 024, the founder's ruling of 2026-12-11), and 142
 *   at or above it.
 * - `hidden` (the founder's Hidden boards at the foot of `/shop`, quick 261213-363): the `page` grid exactly, under its own
 *   hook, and each card's preview offers Unhide in place of Hide from the Shop.
 */
const LAYOUT = {
  shelf: {
    list: cn(
      "mt-6 max-shell:mt-4",
      "shell:grid shell:grid-cols-[repeat(auto-fill,minmax(142px,1fr))] shell:gap-3",
      "max-shell:relative max-shell:-mx-4 max-shell:flex max-shell:gap-3 max-shell:overflow-x-auto max-shell:overflow-y-hidden max-shell:overscroll-x-contain max-shell:scroll-px-4 max-shell:px-4 max-shell:select-none max-shell:[scroll-snap-type:x_mandatory] max-shell:[scrollbar-width:none] max-shell:[&::-webkit-scrollbar]:hidden",
    ),
    card: "max-shell:w-[142px] max-shell:shrink-0 max-shell:[scroll-snap-align:start]",
    hook: { "data-shop-row": "" },
  },
  page: {
    list: "mt-6 grid grid-cols-[repeat(auto-fill,minmax(min(160px,calc(50%_-_6px)),1fr))] gap-3 max-shell:mt-4 shell:grid-cols-[repeat(auto-fill,minmax(142px,1fr))]",
    card: undefined,
    hook: { "data-shop-grid": "" },
  },
  hidden: {
    list: "mt-6 grid grid-cols-[repeat(auto-fill,minmax(min(160px,calc(50%_-_6px)),1fr))] gap-3 max-shell:mt-4 shell:grid-cols-[repeat(auto-fill,minmax(142px,1fr))]",
    card: undefined,
    hook: { "data-shop-hidden-grid": "" },
  },
} as const;

interface ShopBoardsProps {
  cards: readonly ShopCardRecord[];
  viewer: ShopViewer;
  layout: "shelf" | "page" | "hidden";
}

/**
 * The Shop's cards, and what pressing one does (Phase 21, D-10, D-13): it opens the board's preview, and the preview's
 * `Open as a Copy` puts the board on the TEMPLATE page as a new, unsaved board that remembers which Shop board it came from.
 * When a board is already in progress, the shared replace-board question asks first, in its own words — the same rule
 * `Open a board file…` follows on the home page.
 */
export function ShopBoards({ cards, viewer, layout }: ShopBoardsProps) {
  const { applyBoardFile, hasBoardInProgress } = useDesign();
  const router = useRouter();
  const [open, setOpen] = useState<ShopCardRecord | null>(null);
  // Set by the first card pressed: from then on the preview is on the page (closed until a card is open).
  const [previewWanted, setPreviewWanted] = useState(false);
  const [pending, setPending] = useState<ShopCopyRequest | null>(null);
  const cardRef = useRef<HTMLButtonElement | null>(null);
  const shape = LAYOUT[layout];
  // The open board as the page last read it: after a rating (or a sign-in) the page is read again, and the preview follows
  // the fresh card — its figures and the reader's own stars — while it stays open.
  const openCard = open === null ? null : (cards.find((card) => card.id === open.id) ?? open);
  // The boards reported while this page is open: each one's Report Board stays pressed until the page is left (UI-SPEC § G).
  const [reportedIds, setReportedIds] = useState<ReadonlySet<string>>(() => new Set());
  // Cards gone from this list at once, before the page is read again without them: a board the founder hid from the Shop's
  // grid, or one he unhid from the Hidden boards list (quick 261213-363).
  const [goneIds, setGoneIds] = useState<ReadonlySet<string>>(() => new Set());
  // Once the page has been read again without a gone card, it is forgotten here (React's "adjust state while rendering"),
  // so a board that comes back — unhidden, or hidden again — stands on this list again without a reload.
  if (goneIds.size > 0 && [...goneIds].some((id) => !cards.some((card) => card.id === id))) {
    setGoneIds(new Set([...goneIds].filter((id) => cards.some((card) => card.id === id))));
  }
  const shown = goneIds.size === 0 ? cards : cards.filter((card) => !goneIds.has(card.id));

  const goToEditor = () => router.push("/design/outline");

  const openCopy = (request: ShopCopyRequest) => {
    applyBoardFile(request.fields, request.startedFrom);
    setPending(null);
    setOpen(null);
    goToEditor();
  };

  const handleOpenCopy = (request: ShopCopyRequest) => {
    if (!hasBoardInProgress) {
      openCopy(request);
      return;
    }
    setPending(request);
  };

  return (
    <>
      <div
        {...shape.hook}
        className={shape.list}
        style={layout === "shelf" ? { touchAction: "pan-x pan-y" } : undefined}
      >
        {shown.map((card) => (
          <ShopCard
            key={card.id}
            card={card}
            className={shape.card}
            onOpen={(picked, button) => {
              cardRef.current = button;
              setPreviewWanted(true);
              setOpen(picked);
            }}
          />
        ))}
      </div>
      {previewWanted && (
        <Suspense fallback={null}>
          <ShopPreviewDialog
            card={openCard}
            viewer={viewer}
            finalFocus={cardRef}
            onOpenChange={(next) => {
              if (!next) {
                setOpen(null);
                setPending(null);
              }
            }}
            onOpenCopy={handleOpenCopy}
            reportedIds={reportedIds}
            onReported={(id) => setReportedIds((ids) => new Set(ids).add(id))}
            onHidden={(id) => {
              setGoneIds((ids) => new Set(ids).add(id));
              setPending(null);
              setOpen(null);
            }}
            fromHidden={layout === "hidden"}
            onUnhidden={(id) => {
              // The board leaves the Hidden boards list at once; the page is read again, so it stands back in the Shop's
              // grid without a reload.
              setGoneIds((ids) => new Set(ids).add(id));
              setPending(null);
              setOpen(null);
              router.refresh();
            }}
          >
            <ReplaceBoardDialog
              mode="open-copy"
              open={pending !== null}
              onOpenChange={(next) => {
                if (!next) setPending(null);
              }}
              onConfirm={() => {
                if (pending) openCopy(pending);
              }}
            />
          </ShopPreviewDialog>
        </Suspense>
      )}
    </>
  );
}
