"use client";

/**
 * D-05/D-08's Save control — one control in the top nav, visible on every design screen. It
 * carries four visual states driven entirely by the store's `saveStatus`/`isDirty` rather than
 * by local state, so it can never disagree with what the autosave effect (design-store.tsx) is
 * actually doing:
 *
 * - Before the first save (`modelId` still null): the filled primary "Save" button. This is the
 *   shaper's one deliberate action (D-08) — nothing autosaves until it lands a row to write over.
 * - In flight: "Saving…", muted, no spinner.
 * - Settled: "Saved" with a small accent check glyph — the one accent moment in this control.
 * - Failed: "Not saved" in warning-ink, itself clickable to retry immediately via `requestSave`.
 *
 * - Locked (quick 261008-lsy): while the open board is locked this whole control is "Unlock" — an
 *   outline button with a padlock — in the place of Save. Pressing it unlocks the board for good
 *   (stored with the board), and the control goes back to the faces above. It reads "Unlocking…"
 *   while it works and, if it fails, "Not unlocked" in warning-ink, clickable to try again.
 *
 * All four are short, fixed strings in a fixed-width slot so the nav layout never shifts as they
 * swap (UI-SPEC save-control).
 *
 * Signed out, pressing Save opens `SignInDialog` and, once the shaper signs in, continues
 * straight into the name prompt and the save they were reaching for — it never drops them back
 * on the screen to press Save again (UI-SPEC "Flow note").
 *
 * With a full rack (Phase 28, D-14) a first save never gets as far as the name prompt: `useRackFullCheck` runs first, and
 * when it finds the rack full the limit window is already open and this press is over. The save resumed after sign-in
 * goes through the same function, so it is checked the same way.
 *
 * Everything this button waits for belongs to the board it was about (Phase 28): it stays on the page while the shaper
 * opens another board, so "Saving…", "Not saved", the name box and a save waiting for a display name each go with the
 * store's `boardOnScreen` number and read as off for any other board. The board now on screen always has a clean Save.
 *
 * While a first save is on its way, or waits for a display name, the choose-a-plan window waits too (Phase 32): somebody
 * who signs up by pressing Save has their board saved before they are asked for a plan.
 */

import { useEffect, useRef, useState } from "react";
import { useUser } from "@clerk/nextjs";
import { CheckIcon, LockIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SignInDialog } from "@/components/auth/sign-in-dialog";
import { BoardNamePrompt } from "@/components/setup/board-name-prompt";
import { useCommunity } from "@/components/community-provider";
import { useDesign } from "@/components/design/design-store";
import { useRackFullCheck } from "@/components/design/use-rack-full-check";
import { BOARD_LOCK_COPY } from "@/components/design/board-lock-copy";
import { setModelLocked } from "@/app/design/actions";
import { holdPlanChoice } from "@/lib/launch/plan-choice-visit";
import { SHOP_COPY } from "@/lib/shop/shop-copy";
import { BlockedNameError, BoardLimitError, NoDisplayNameError } from "@/lib/shop/shop-refusal";

export function SaveButton() {
  const { isSignedIn } = useUser();
  const { boardName, modelId, boardOnScreen, saveStatus, saveForFirstTime, requestSave, locked, setOpenBoardLocked } = useDesign();
  const { displayName, askedByServer } = useCommunity();
  const checkFull = useRackFullCheck();
  const [signInOpen, setSignInOpen] = useState(false);
  // The board the name box was opened for, or null when it is shut: an answer about an older board's save can't shut the
  // box, or clear the name being typed in it, once another board has the screen.
  const [namePromptBoard, setNamePromptBoard] = useState<number | null>(null);
  const namePromptOpen = namePromptBoard === boardOnScreen;
  const setNamePromptOpen = (next: boolean) => {
    setNamePromptBoard((prev) => (next ? boardOnScreen : prev === boardOnScreen ? null : prev));
  };
  // The name a skip-the-dialog save sent when the Shop refused it (Phase 21, D-17): the name prompt
  // opens on that name with the refusal line, so the shaper picks another one there.
  const [refusedName, setRefusedName] = useState<string | null>(null);
  // The board whose first save is on its way, or null. Only the button's own first-save request is
  // "saving" here — once modelId exists, the store's saveStatus is the single source of truth.
  const [firstSaveInFlight, setFirstSaveInFlight] = useState<number | null>(null);
  const savingThisBoard = firstSaveInFlight === boardOnScreen;
  // Set when the skip-the-dialog first save (below) rejects — the dialog-driven path has its own
  // error state inside BoardNamePrompt and never touches this; this is only for the direct call
  // site, which has nothing else to show a failure through. It carries the board it is about.
  const [firstSaveError, setFirstSaveError] = useState<{ board: number; line: string } | null>(null);
  const failedThisBoard = firstSaveError?.board === boardOnScreen;
  // Set when a signed-out shaper presses Save — consumed the moment isSignedIn flips to true so
  // the interrupted save resumes automatically instead of requiring a second click.
  const resumeSaveAfterSignIn = useRef(false);
  // The name of a first save the server refused for want of a display name (quick 261215-s5k): the Pick a display name
  // box is open, and the moment a name is saved this save runs again by itself, as the sign-in resume above does.
  // The name goes with the board it was typed for: once another board has the screen it is forgotten, or the new board
  // would be saved under the old one's name. (The store only ever refuses a save while its board is on screen.)
  const resumeSaveAfterName = useRef<string | null>(null);
  const resumeSaveBoard = useRef(boardOnScreen);
  // The board whose first save waits for that name, or null: with a save on its way, it keeps the choose-a-plan window back.
  const [waitsForName, setWaitsForName] = useState<number | null>(null);
  const firstSaveUnfinished = savingThisBoard || waitsForName === boardOnScreen;
  useEffect(() => (firstSaveUnfinished ? holdPlanChoice() : undefined), [firstSaveUnfinished]);
  // The board on screen as it is after a wait, not as it was at the press.
  const boardNow = useRef(boardOnScreen);
  useEffect(() => {
    boardNow.current = boardOnScreen;
  });
  // The Unlock button's own request, recorded with the board it belongs to so opening another board
  // never shows a stale "Unlocking…" or "Not unlocked".
  const [unlockState, setUnlockState] = useState<{ modelId: string; kind: "busy" | "failed" } | null>(null);

  const runUnlock = async (id: string) => {
    setUnlockState({ modelId: id, kind: "busy" });
    try {
      const result = await setModelLocked(id, false);
      if (result.saved) {
        setOpenBoardLocked(id, false);
        setUnlockState(null);
        return;
      }
    } catch (error) {
      console.error("Shaper: unlock failed", error);
    }
    setUnlockState({ modelId: id, kind: "failed" });
  };

  // The shaper's own first, deliberate save (D-08) — there is no modelId yet for the store's
  // autosave effect to target, so the store's `saveForFirstTime` writes the board and marks it saved
  // (modelId/boardName/dirty/saveStatus together, so the nav shows "Saved" on the very next render).
  // The same call serves the tab band's "Untitled" name (quick 261008-raw), so the two can never
  // drift. This button keeps its own "Saving…" face around it.
  const runFirstSave = async (name: string) => {
    const board = boardOnScreen;
    setFirstSaveInFlight(board);
    try {
      await saveForFirstTime(name);
    } catch (error) {
      if (error instanceof NoDisplayNameError) resumeSaveAfterName.current = name;
      if (error instanceof NoDisplayNameError) setWaitsForName(board);
      throw error;
    } finally {
      setFirstSaveInFlight((prev) => (prev === board ? null : prev));
    }
  };

  // Async only for the wait on a rack that looks full: every other press runs straight through, with nothing awaited.
  const startSave = async () => {
    if (!isSignedIn) {
      resumeSaveAfterSignIn.current = true;
      setSignInOpen(true);
      return;
    }
    if (modelId !== null) {
      // Already has a home — this is a retry of a failed autosave/save, not the first save.
      requestSave();
      return;
    }
    const trimmed = boardName.trim();
    // A full rack is said before any name is asked (D-14): the window is open, so there is nothing more to do here.
    const full = checkFull(trimmed);
    if (full !== false && (await full)) return;
    // Another board took the screen while the count was out: the press, and the name it read, were about the last one.
    if (boardNow.current !== boardOnScreen) return;
    if (!trimmed) {
      setRefusedName(null);
      setNamePromptOpen(true);
      return;
    }
    // No dialog on this path to catch a rejection for us (BoardNamePrompt.handleSubmit does that
    // for the other path) — runFirstSave still throws so the dialog keeps working, so the catch
    // has to live here instead of inside runFirstSave itself.
    setFirstSaveError(null);
    runFirstSave(trimmed).catch((error: unknown) => settleFirstSaveFailure(error, trimmed));
  };

  // What a refused or failed first save from this button shows (one place for the first press and the resume after a
  // display name is picked): a name the Shop can't show opens the name prompt with the refusal line; no display name
  // stays quiet, because the Pick a display name box is already open (quick 261215-s5k); a rack with no room stays quiet
  // too, because the limit window is already open and says why (Phase 28), and nothing is kept to try again later;
  // anything else is "Not saved".
  const settleFirstSaveFailure = (error: unknown, name: string) => {
    if (error instanceof BlockedNameError) {
      setRefusedName(name);
      setNamePromptOpen(true);
      return;
    }
    if (error instanceof NoDisplayNameError) return;
    if (error instanceof BoardLimitError) return;
    console.error("Shaper: first save failed", error);
    setFirstSaveError({ board: boardOnScreen, line: "Couldn't save — check your connection and try again." });
  };

  useEffect(() => {
    if (isSignedIn && resumeSaveAfterSignIn.current) {
      resumeSaveAfterSignIn.current = false;
      void startSave();
    }
    // startSave reads current boardName/modelId/designSnapshotFields via closure; re-running
    // this effect on every render (not just on isSignedIn) would fire on unrelated state
    // changes, so the dependency list is deliberately narrow.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSignedIn]);

  // Another board has the screen: a save still waiting for a display name was the last board's, and is forgotten. Declared
  // before the resume below, because effects run in order.
  useEffect(() => {
    if (resumeSaveBoard.current === boardOnScreen) return;
    resumeSaveBoard.current = boardOnScreen;
    resumeSaveAfterName.current = null;
  }, [boardOnScreen]);

  // The display name arrives (the Pick a display name box saved one, which also ends the server's ask): finish the first
  // save that was waiting for it. Watching the ask as well as the name covers a stale tab that already held a name.
  useEffect(() => {
    const waiting = resumeSaveAfterName.current;
    if (displayName !== null && !askedByServer && waiting !== null) {
      resumeSaveAfterName.current = null;
      setWaitsForName(null);
      setFirstSaveError(null);
      runFirstSave(waiting).catch((error: unknown) => settleFirstSaveFailure(error, waiting));
    }
    // runFirstSave and settleFirstSaveFailure read current store values via closure; the dependency list is
    // deliberately narrow, as the sign-in resume's above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [displayName, askedByServer]);

  // Before the first save, nothing in the store's saveStatus/isDirty machinery has ever run for
  // this board — the plain filled button (or, if the skip-the-dialog save just failed, the same
  // clickable "Not saved" the store's own error state uses) are the only states a never-saved
  // board can be in.
  if (modelId === null) {
    return (
      <>
        {failedThisBoard ? (
          <button
            type="button"
            onClick={() => void startSave()}
            className="min-w-20 text-left text-sm text-surf-warning-ink underline-offset-4 hover:underline"
            aria-live="polite"
          >
            Not saved
          </button>
        ) : (
          <Button onClick={() => void startSave()} disabled={savingThisBoard} aria-label="Save Board">
            {savingThisBoard ? "Saving…" : "Save"}
          </Button>
        )}
        <SignInDialog open={signInOpen} onOpenChange={setSignInOpen} />
        <BoardNamePrompt
          key={boardOnScreen}
          open={namePromptOpen}
          onOpenChange={(next) => {
            setNamePromptOpen(next);
            if (!next) setRefusedName(null);
          }}
          onSave={runFirstSave}
          initialName={refusedName ?? ""}
          initialError={refusedName === null ? null : SHOP_COPY.blockedName}
        />
      </>
    );
  }

  // A locked board has no Save: the top bar offers Unlock instead (quick 261008-lsy).
  if (locked) {
    const mine = unlockState?.modelId === modelId ? unlockState : null;
    if (mine?.kind === "failed") {
      return (
        <button
          type="button"
          onClick={() => void runUnlock(modelId)}
          className="min-w-20 text-left text-sm text-surf-warning-ink underline-offset-4 hover:underline"
          aria-live="polite"
        >
          {BOARD_LOCK_COPY.notUnlocked}
        </button>
      );
    }
    const busy = mine?.kind === "busy";
    return (
      <Button
        variant="outline"
        size="sm"
        className="min-w-20 coarse:h-11"
        onClick={() => void runUnlock(modelId)}
        disabled={busy}
        aria-label={BOARD_LOCK_COPY.unlockLabel}
        title={BOARD_LOCK_COPY.unlockTitle}
      >
        <LockIcon aria-hidden className="size-3.5" />
        {busy ? BOARD_LOCK_COPY.unlocking : BOARD_LOCK_COPY.unlock}
      </Button>
    );
  }

  if (saveStatus === "saving") {
    return (
      <span className="min-w-20 text-sm text-surf-ink-muted" aria-live="polite">
        Saving…
      </span>
    );
  }

  if (saveStatus === "error") {
    return (
      <button
        type="button"
        onClick={requestSave}
        className="min-w-20 text-left text-sm text-surf-warning-ink underline-offset-4 hover:underline"
        aria-live="polite"
      >
        Not saved
      </button>
    );
  }

  // saveStatus is "saved" (or, briefly before the very next edit, "idle") — either way the board
  // has a home and nothing failed, so this reads as the settled, reassuring state.
  return (
    <span className="flex min-w-20 items-center gap-1 text-sm text-surf-ink" aria-live="polite">
      <CheckIcon aria-hidden className="size-3.5 text-surf-accent-ink" />
      Saved
    </span>
  );
}
