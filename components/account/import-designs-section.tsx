"use client";

/**
 * Import my designs on the Your data page (quick 261103-k8o, plan 02, R1b, R3): the steps behind the
 * section `import-designs-view.tsx` draws.
 *
 * 1. Choose a file… opens the file picker. The file is read here in the browser, by the same rule the
 *    server reads it again by (`readDesignsFileText`), and nothing is sent yet.
 * 2. The shaper's own board ids are asked for (`listMyBoardIds`, read only), and the preview says what
 *    will happen, worked out by `planImport` — the very decision the server makes when it writes. The
 *    copies box starts off for every file.
 * 3. Import sends the boards a few at a time (`importBatches`, PC16), each call adding only what isn't
 *    on the account; Cancel sends nothing. The page ends with one plain line of what happened.
 *
 * Phase 28 (D-09, D-10, D-21, D-22): while a saved-board limit is in force the same first question also brings back how
 * much room the plan has and which of the file's names the Shop can't show, and a file of two or more new boards becomes
 * a tick list. `importFit` picks the first ticks and allows every later one, only the ticked boards are sent, each under
 * the name on its row, and the server still decides every one of them. A new name for a board, and a display name for the
 * account, are both given here in the section; the server is then asked again, because only it knows which names the Shop
 * can show. At the end the page names every board that could not come in. When no room is answered (the new plans off or
 * at interim, or a plan that couldn't be read) nothing here differs from before: every board in the file is sent, as it
 * always was.
 */

import { useClerk } from "@clerk/nextjs";
import { useCallback, useEffect, useRef, useState } from "react";
import { importMyDesigns, listMyBoardIds } from "@/app/actions/account";
import {
  NO_IMPORT_TOTALS,
  addImportTotals,
  IMPORT_NAME_MAX_CHARS,
  boardCopyName,
  importBatches,
  importFit,
  planImport,
  readDesignsFileText,
  tickableKeys,
  type ImportBoard,
  type ImportCandidate,
  type ImportLeftOut,
  type ImportRoom,
  type ImportTotals,
} from "@/lib/account/import-designs";
import { BOARD_FILE_MAX_BYTES } from "@/lib/models/board-file";
import {
  ImportDesignsView,
  leftOutAfterImport,
  nameToSend,
  ticksAfterRefit,
  ticksFilledToRoom,
  type DisplayNameRefused,
  type ImportPreview,
  type ImportStatus,
  type ImportStep,
} from "@/components/account/import-designs-view";
import { YOUR_DATA_COPY } from "@/components/account/your-data-copy";
import { useCommunity } from "@/components/community-provider";

const COPY = YOUR_DATA_COPY.import;

/** A file read and checked against the account, waiting for Import or Cancel. */
interface LoadedFile {
  /** Which choice of a file this is, so an answer that comes back late never lands on another one. */
  token: number;
  fileName: string;
  boards: ImportBoard[];
  unreadable: string[];
  accountIds: ReadonlySet<string>;
  includeCopies: boolean;
  /** The room the server answered, or null when no saved-board limit is in force; everything below is only read then. */
  room: ImportRoom | null;
  /** The names given to boards on their rows, by the board's place in the file. */
  renamed: ReadonlyMap<number, string>;
  /** The server's word on each name it has been handed: true when the Shop can't show it. */
  judged: ReadonlyMap<string, boolean>;
  ticked: ReadonlySet<string>;
  /** How many questions to the server are still unanswered; Import waits for them. */
  asking: number;
}

/** One board the file would bring in: a new one, or a copy of one already on the account. */
interface FileRow extends ImportCandidate {
  copy: boolean;
  board: ImportBoard;
}

/** The file's new boards in its order, then its copies when they are wanted, each under the name its row would take. */
function rowsOf(file: LoadedFile): FileRow[] {
  const named = file.boards.map((board) => ({ ...board, name: file.renamed.get(board.position) ?? board.name }));
  const plan = planImport(named, file.accountIds, file.includeCopies);
  const row = (copy: boolean) => (board: ImportBoard): FileRow => {
    const name = copy ? boardCopyName(board.name) : board.name;
    // Until a copy's own name has been judged, the original's answer stands in for it.
    const unshowable = file.judged.get(name) ?? file.judged.get(board.name) ?? false;
    return { key: `${copy ? "copy" : "new"}-${board.position}`, name, unshowable, copy, board };
  };
  return [...plan.add.map(row(false)), ...plan.copies.map(row(true))];
}

/** Asks the server for the account's boards, and with a limit in force for the room and its word on these names. A name
 * past the server's own length is cut, or it would judge none of them. */
function askAbout(names: readonly string[]) {
  return listMyBoardIds(names.map((name) => name.slice(0, IMPORT_NAME_MAX_CHARS)));
}

type SignedInAnswer = Extract<Awaited<ReturnType<typeof listMyBoardIds>>, { signedIn: true }>;

/** What the server has said about names so far, with this answer's word on `names` added. */
function judgedWith(
  judged: ReadonlyMap<string, boolean>,
  names: readonly string[],
  answer: SignedInAnswer,
): ReadonlyMap<string, boolean> {
  const next = new Map(judged);
  (answer.unshowable ?? []).forEach((unshowable, i) => {
    if (i < names.length) next.set(names[i], unshowable);
  });
  return next;
}

/** The file after a change to it, with the ticks fitted to what it now holds (`ticksAfterRefit`). */
function refitted(before: LoadedFile, after: LoadedFile): LoadedFile {
  if (after.room === null) return after;
  const ticked =
    before.room === null
      ? ticksFilledToRoom(rowsOf(after), after.room, new Set())
      : ticksAfterRefit(
          { candidates: rowsOf(before), room: before.room },
          before.ticked,
          { candidates: rowsOf(after), room: after.room },
        );
  return { ...after, ticked };
}

type Phase = "idle" | "reading" | "preview" | "importing";

const PROBLEM_LINES = {
  "too-big": COPY.tooBig,
  "not-ours": COPY.notOurs,
  "no-boards": COPY.noBoards,
  "too-many-boards": COPY.tooMany,
} as const;

/** Lets "Reading your file…" paint before the reading starts. */
function nextPaint(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
}

export function ImportDesignsSection() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [loaded, setLoaded] = useState<LoadedFile | null>(null);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [status, setStatus] = useState<ImportStatus>(null);
  const [leftOut, setLeftOut] = useState<readonly ImportLeftOut[]>([]);
  const lastToken = useRef(0);
  const { closeUserProfile } = useClerk();
  const { save } = useCommunity();

  const stopWith = (text: string, tone: "plain" | "warning") => {
    // Whatever the server is still being asked about this file, its answer can't touch the line that ends it.
    lastToken.current += 1;
    setPhase("idle");
    setLoaded(null);
    setStatus({ text, tone });
  };

  const handleFile = async (file: File | null) => {
    // Emptied at once, so choosing the same file again still counts as a choice.
    if (inputRef.current) inputRef.current.value = "";
    if (file === null) return;
    setStatus(null);
    setLeftOut([]);
    if (file.size > BOARD_FILE_MAX_BYTES) {
      stopWith(COPY.tooBig, "warning");
      return;
    }
    setPhase("reading");
    await nextPaint();

    let text: string;
    try {
      text = await file.text();
    } catch {
      stopWith(COPY.readFailed, "warning");
      return;
    }
    const read = readDesignsFileText(text, {});
    if (!read.ok) {
      stopWith(PROBLEM_LINES[read.problem], "warning");
      return;
    }

    let answer: Awaited<ReturnType<typeof listMyBoardIds>>;
    try {
      answer = await askAbout(read.boards.map((board) => board.name));
    } catch {
      stopWith(COPY.checkFailed, "warning");
      return;
    }
    if (!answer.signedIn) {
      stopWith(COPY.signedOut, "plain");
      return;
    }

    lastToken.current += 1;
    const fresh: LoadedFile = {
      token: lastToken.current,
      fileName: file.name,
      boards: read.boards,
      unreadable: read.unreadable,
      accountIds: new Set(answer.ids),
      includeCopies: false,
      room: answer.room ?? null,
      renamed: new Map(),
      judged: judgedWith(new Map(), read.boards.map((board) => board.name), answer),
      ticked: new Set(),
      asking: 0,
    };
    if (fresh.room !== null) {
      // The first ones that fit start ticked (D-09); when they all fit, that is every one of them (D-22).
      const fit = importFit(rowsOf(fresh), fresh.room);
      fresh.ticked = new Set(fit.rows.filter((row) => row.fits).map((row) => row.key));
    }
    setLoaded(fresh);
    setPhase("preview");
  };

  /**
   * Asks the server again while the preview stands, about the names the rows now carry, and fits the ticks to its
   * answer. Import waits until it is back. An answer for a file that has gone changes nothing.
   *
   * `rename` is a board's new name, typed on its row: it is taken only when the server says the Shop can show it, and
   * until then, and after a no, the row stays as it was.
   */
  const askAgain = async (current: LoadedFile, rename?: { position: number; name: string }) => {
    const withRename = (to: LoadedFile): LoadedFile =>
      rename === undefined ? to : { ...to, renamed: new Map(to.renamed).set(rename.position, rename.name) };
    const file = withRename(current);
    const update = (change: (current: LoadedFile) => LoadedFile) =>
      setLoaded((current) => (current !== null && current.token === file.token ? change(current) : current));
    const rows = rowsOf(file);
    const names = rows.map((row) => row.name);
    const newName = rows.find((row) => row.board.position === rename?.position)?.name;
    update((current) => ({ ...current, asking: current.asking + 1 }));
    let answer: Awaited<ReturnType<typeof listMyBoardIds>> | null;
    try {
      // Asked once more if the first try is lost on the way (a phone's connection drops): it only reads, so asking
      // twice changes nothing, and the shaper would otherwise have to type the name again to try again.
      answer = await askAbout(names).catch(() => askAbout(names));
    } catch {
      answer = null;
    }
    if (lastToken.current !== file.token) return;
    if (answer === null) {
      update((current) => ({ ...current, asking: current.asking - 1 }));
      setStatus({ text: COPY.checkFailed, tone: "warning" });
      return;
    }
    if (!answer.signedIn) {
      stopWith(COPY.signedOut, "plain");
      return;
    }
    const heard = answer;
    setStatus(null);
    update((current) => {
      const next: LoadedFile = {
        ...current,
        accountIds: new Set(heard.ids),
        room: heard.room ?? null,
        judged: judgedWith(current.judged, names, heard),
        asking: current.asking - 1,
      };
      const canShow = newName !== undefined && next.judged.get(newName) === false;
      return refitted(current, canShow ? withRename(next) : next);
    });
  };

  const handleRename = (key: string, typed: string) => {
    if (loaded === null) return;
    const row = rowsOf(loaded).find((candidate) => candidate.key === key);
    const name = row === undefined ? null : nameToSend(typed, row.copy);
    if (row === undefined || name === null || name === row.board.name) return;
    void askAgain(loaded, { position: row.board.position, name });
  };
  // The rows are memoised, so they are handed one function that never changes and always calls the newest of these.
  const newestRename = useRef(handleRename);
  useEffect(() => {
    newestRename.current = handleRename;
  });
  const onRename = useCallback((key: string, typed: string) => newestRename.current(key, typed), []);

  /** Saves the display name the app's one way, then asks for the room again: with a name, boards can go in the Shop. */
  const handleSaveDisplayName = async (name: string): Promise<DisplayNameRefused | null> => {
    const answer = await save(name);
    if (!answer.ok) return answer.reason;
    if (loaded !== null) await askAgain(loaded);
    return null;
  };

  const handleToggleCopies = (includeCopies: boolean) => {
    if (loaded === null) return;
    const next = refitted(loaded, { ...loaded, includeCopies });
    setLoaded(next);
    // A copy goes in under a name of its own ("Copy of …"), which the server has not been asked about yet.
    if (next.room !== null && rowsOf(next).some((row) => !next.judged.has(row.name))) void askAgain(next);
  };

  const handleTick = useCallback((key: string, ticked: boolean) => {
    setLoaded((current) => {
      if (current === null || current.room === null) return current;
      // Held to the room here too, whatever was pressed: a board the fit rule leaves out is never ticked.
      if (ticked && !tickableKeys(rowsOf(current), current.ticked, current.room).has(key)) return current;
      const next = new Set(current.ticked);
      if (ticked) next.add(key);
      else next.delete(key);
      return { ...current, ticked: next };
    });
  }, []);

  const handleTickAll = () =>
    setLoaded((current) =>
      current === null || current.room === null
        ? current
        : { ...current, ticked: ticksFilledToRoom(rowsOf(current), current.room, current.ticked) },
    );

  const handleUntickAll = () => setLoaded((current) => (current === null ? current : { ...current, ticked: new Set() }));

  const handleImport = async () => {
    if (loaded === null) return;
    const { includeCopies, room, ticked } = loaded;
    const rows = rowsOf(loaded);
    let sending: readonly ImportBoard[] = loaded.boards;
    let leftAlone = 0;
    if (room !== null) {
      // Only the ticked boards are sent. The ones already on the account that are not going in as copies stay behind,
      // and are still counted in the line that ends the import, as they always were.
      const sentRows = rows
        .filter((row) => ticked.has(row.key))
        .sort((a, b) => a.board.position - b.board.position);
      sending = sentRows.map((row) => row.board);
      const newBoards = rows.filter((row) => !row.copy).length;
      const sentCopies = sentRows.filter((row) => row.copy).length;
      leftAlone = loaded.boards.length - newBoards - sentCopies;
    }
    setPhase("importing");
    setProgress({ done: 0, total: sending.length });
    let totals: ImportTotals = { ...NO_IMPORT_TOTALS, alreadyThere: leftAlone, failed: [...loaded.unreadable] };
    let sent = 0;
    for (const batch of importBatches(sending)) {
      let answer: Awaited<ReturnType<typeof importMyDesigns>>;
      try {
        answer = await importMyDesigns(batch, includeCopies);
      } catch {
        answer = { imported: false, reason: "invalid" };
      }
      if (!answer.imported) {
        if (answer.reason === "signed-out") {
          stopWith(COPY.signedOut, "plain");
          return;
        }
        const addedSoFar = totals.added + totals.copies;
        if (answer.reason === "no-display-name" && addedSoFar === 0) {
          // Nothing was written, and a display name is all that is missing: back to the preview, which asks for one.
          const unnamed: LoadedFile = { ...loaded, room: room === null ? null : { ...room, named: false } };
          setLoaded(refitted(loaded, unnamed));
          setPhase("preview");
          await askAgain(unnamed);
          return;
        }
        stopWith(addedSoFar > 0 ? COPY.partial(addedSoFar) : COPY.failed, "warning");
        return;
      }
      totals = addImportTotals(totals, answer);
      sent += batch.length;
      setProgress({ done: sent, total: sending.length });
    }
    stopWith(COPY.done(totals), totals.failed.length > 0 ? "warning" : "plain");
    const refused = totals.leftOut ?? [];
    setLeftOut(room === null ? refused : leftOutAfterImport(rows, room, ticked, refused));
  };

  const handleCancel = () => {
    lastToken.current += 1;
    setPhase("idle");
    setLoaded(null);
    setStatus(null);
  };

  let step: ImportStep = { kind: phase === "reading" ? "reading" : "idle" };
  if (loaded !== null && (phase === "preview" || phase === "importing")) {
    const plan = planImport(loaded.boards, loaded.accountIds, loaded.includeCopies);
    const preview: ImportPreview = {
      fileName: loaded.fileName,
      addNames: plan.add.map((board) => board.name),
      alreadyThere: plan.alreadyThere.length,
      unreadable: loaded.unreadable,
      includeCopies: loaded.includeCopies,
      ticks:
        loaded.room === null
          ? null
          : {
              candidates: rowsOf(loaded),
              copies: plan.copies.length,
              room: loaded.room,
              ticked: loaded.ticked,
              checking: loaded.asking > 0,
            },
    };
    step =
      phase === "importing"
        ? { kind: "importing", preview, done: progress.done, total: progress.total }
        : { kind: "preview", preview };
  }

  return (
    <ImportDesignsView
      step={step}
      status={status}
      inputRef={inputRef}
      onChoose={() => inputRef.current?.click()}
      onFileChosen={(file) => void handleFile(file)}
      onToggleCopies={handleToggleCopies}
      onImport={() => void handleImport()}
      onCancel={handleCancel}
      onTick={handleTick}
      onTickAll={handleTickAll}
      onUntickAll={handleUntickAll}
      onRename={onRename}
      onSaveDisplayName={handleSaveDisplayName}
      leftOut={leftOut}
      // Clerk's account panel is its own layer: closed, or it would stay open over the pricing page.
      onSeePlans={() => closeUserProfile()}
    />
  );
}
