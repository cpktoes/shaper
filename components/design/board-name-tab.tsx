"use client";

/**
 * The board's name at the right end of the tab band above the drawing (quick 261008-raw — the
 * founder, 2026-10-08: "we need to know what board we're on"). TEMPLATE, ROCKER, RAILS, VOLUME and
 * FINS each pass this to their tab strip; SUMMARY does not, because its own Board Name box among the print
 * controls already edits the name and the order form's pages show it.
 *
 * What a shaper sees: the name in small semibold muted type, right-aligned on the same line as the
 * VIEWER / DATA tabs, on a computer, an upright phone and a phone held sideways. A name that does not
 * fit ends in "…" (the full name is the tooltip on a computer); it never wraps and never pushes a tab
 * off screen. A locked board shows the Board Rack's small muted padlock after its name. Pressing the
 * name opens a small popup with the name and a Save button: on a saved board that renames it, exactly
 * as the Board Rack's Rename does (locked boards too — the lock protects the design, never the name).
 * A board that has never been saved reads "Untitled"; pressing that does what the top bar's Save does:
 * signed out, the sign-in step comes first and the name popup follows once they are in; signed in, the
 * popup ("Name this board", pre-filled with any name already typed into SUMMARY's Board Name box)
 * names the board AND saves it for the first time — through the same `saveForFirstTime` the top bar's
 * Save uses, so there is one first save, not two. When the rack is full (Phase 28, D-14) that press opens the limit
 * window instead, before any name is asked, exactly as Save does.
 *
 * Why it looks the way it does (planner's choices P-1 to P-8, recorded in the quick task's plan):
 * - P-1 muted 12px semibold sentence case, full ink and an underline on a computer's hover, no pencil
 *   icon (it would cost 16 dots of a phone's tightest strip).
 * - P-2 the button's box is a tab's box without its bottom border — the tabs' own vertical padding and
 *   text line — so it can never be taller than the active tab and the band's height cannot change.
 * - P-4 on a touch screen the tap area is the tabs' exact 44-dot box where the strip has clearance for
 *   it (ROCKER, RAILS, FINS), and a smaller one reaching 2 dots past the band where it has none
 *   (TEMPLATE and VOLUME: the menu button sits right above and the drawing's own buttons right below).
 * - P-8 `data-lock-exempt`: renaming never changes the design, so the board lock's browser sweeps
 *   treat this as view-side.
 *
 * A board in the Community Board Shop shows the Shop's small muted globe after its name and padlock (a crossed-out eye
 * for a board the founder hid, and since Phase 27, D-28, a crossed-out globe in the main ink for a private one, with no
 * word: the band is tight; quick 261213-fah, sketch 025's P3, "the lock is at both also"), 12 dots like the
 * padlock, with the page's note on hover. It gives way before the name does: it draws only when the strip's slot has 66
 * dots of room (the name's 50 and the mark's 16), so where the slot fits the name alone the name keeps its whole box and
 * the top bar's mark beside Save carries the reminder — a question about the room left on this one strip, never the
 * window's width, the pointer or the height. The button's own screen-reader name is unchanged: the top bar's mark,
 * there on every design screen at every width, carries the words for a screen reader.
 *
 * On a computer the padlock's note (and the Shop mark's) is drawn by the app the moment the pointer rests on it (quick
 * 261213-nt3, `NotedMark`), and a mark's empty title keeps this button's own name note from showing over it.
 */

import { useEffect, useRef, useState } from "react";
import { useUser } from "@clerk/nextjs";
import { LockIcon } from "lucide-react";
import { renameModel } from "@/app/design/actions";
import { SignInDialog } from "@/components/auth/sign-in-dialog";
import { BOARD_LOCK_COPY } from "@/components/design/board-lock-copy";
import { bandBoardName, boardNameButtonLabel } from "@/components/design/board-name-copy";
import { useDesign } from "@/components/design/design-store";
import { useRackFullCheck } from "@/components/design/use-rack-full-check";
import { NotedMark } from "@/components/noted-mark";
import { BoardNamePrompt } from "@/components/setup/board-name-prompt";
import { RenameDialog } from "@/components/setup/rename-dialog";
import { ShopMark, usePageShopMark } from "@/components/shop/shop-mark";
import { BlockedNameError } from "@/lib/shop/shop-refusal";
import { cn } from "@/lib/utils";

/** The tabs' own touch box (same string as `tabbed-panel.tsx`): 44 dots tall, centred on the band. */
const TAB_TOUCH_BOX =
  "coarse:relative coarse:after:absolute coarse:after:inset-x-0 coarse:after:top-1/2 coarse:after:h-11 coarse:after:-translate-y-1/2 coarse:after:z-10 coarse:after:content-['']";

/** The smaller box where the strip has no clearance: 2 dots past the band's top and bottom edges. */
const SHORT_TOUCH_BOX =
  "coarse:relative coarse:after:absolute coarse:after:inset-x-0 coarse:after:-inset-y-0.5 coarse:after:z-10 coarse:after:content-['']";

export function BoardNameTab({ touchClearance }: { touchClearance: boolean }) {
  const { boardName, modelId, locked, noteBoardRenamed, saveForFirstTime } = useDesign();
  const shopMark = usePageShopMark();
  const { isSignedIn } = useUser();
  const checkFull = useRackFullCheck();
  const [renameOpen, setRenameOpen] = useState(false);
  const [signInOpen, setSignInOpen] = useState(false);
  const [namePromptOpen, setNamePromptOpen] = useState(false);
  // Set when a signed-out shaper presses "Untitled" — consumed the moment they are signed in, so the
  // name popup follows the sign-in without a second press (SaveButton's own resume pattern).
  const resumeAfterSignIn = useRef(false);

  const saved = modelId !== null;
  const shown = bandBoardName(modelId, boardName);

  // The Board Rack's own rename branch (components/setup/board-rack.tsx, handleRenameConfirm): the
  // board is open in the editor right now, so the store still holds its old name and the next
  // autosave would write that stale name straight back over the rename just confirmed. A locked
  // board refuses design changes in the store, so its name is kept in step without one.
  const handleRename = async (name: string) => {
    if (modelId === null) return;
    // A public board's new name is checked on the server (Phase 21, D-17); a refusal is shown in the
    // rename box's own error place, and nothing changes.
    const result = await renameModel(modelId, name);
    if (!result.ok) throw new BlockedNameError();
    // Named by its own id (Phase 28): if another board was opened while the answer was on its way, that board keeps its name.
    noteBoardRenamed(modelId, name, locked);
  };

  // Async only for the wait on a rack that looks full, as the top bar's Save is.
  const startNaming = async () => {
    if (!isSignedIn) {
      resumeAfterSignIn.current = true;
      setSignInOpen(true);
      return;
    }
    // Checked with the board's present name, never one typed into the box: the box does not open on a full rack (D-14).
    const full = checkFull(boardName.trim());
    if (full !== false && (await full)) return;
    setNamePromptOpen(true);
  };

  useEffect(() => {
    if (isSignedIn && resumeAfterSignIn.current) {
      resumeAfterSignIn.current = false;
      void startNaming();
    }
    // startNaming reads current values via closure; this should fire when sign-in lands, not on every render
    // (the same deliberate narrow dependency list as save-button.tsx's resume effect).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSignedIn]);

  return (
    <>
      <button
        type="button"
        data-lock-exempt
        data-board-name-band
        aria-label={boardNameButtonLabel(shown, { saved, locked })}
        title={shown}
        onClick={() => (saved ? setRenameOpen(true) : void startNaming())}
        className={cn(
          "flex min-w-0 cursor-pointer items-center gap-1 rounded-t-lg border border-b-0 border-transparent px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-surf-ink-muted",
          "hover:text-surf-ink hover:underline focus-ring-accent",
          // P-2: a computer's name text ends 12 dots in; under both phone rules (width, then height) the
          // same slim 22-dot band the tabs draw and a 6-dot side pad.
          "max-shell:px-1.5 max-shell:py-0.5 [@media(max-height:500px)]:px-1.5 [@media(max-height:500px)]:py-0.5",
          touchClearance ? TAB_TOUCH_BOX : SHORT_TOUCH_BOX,
        )}
      >
        <span className="min-w-0 truncate">{shown}</span>
        {locked && (
          <NotedMark
            note={BOARD_LOCK_COPY.padlock}
            align="end"
            data-board-name-padlock
            className="shrink-0 text-surf-ink-muted"
          >
            <LockIcon aria-hidden className="size-3" />
          </NotedMark>
        )}
        {/* The Shop's mark (quick 261213-fah): 12 dots like the padlock, hidden where the strip's slot has under 66 dots. */}
        <ShopMark face={shopMark} iconClassName="size-3" className="@max-[66px]:hidden" />
      </button>
      <RenameDialog open={renameOpen} onOpenChange={setRenameOpen} currentName={boardName} onRename={handleRename} />
      {!saved && (
        <>
          <SignInDialog open={signInOpen} onOpenChange={setSignInOpen} />
          {/* A first save refused for want of a display name or of room on the rack (Phase 28) is answered by the
              prompt itself: it closes quietly and leaves the box or window the store opened as the only one. */}
          <BoardNamePrompt
            open={namePromptOpen}
            onOpenChange={setNamePromptOpen}
            onSave={saveForFirstTime}
            initialName={boardName}
          />
        </>
      )}
    </>
  );
}
