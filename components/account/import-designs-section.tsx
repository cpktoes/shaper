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
 * Phase 28 (plan 28-05): with a saved-board limit in force the server can leave boards out, and names them. Their
 * names are carried through the totals and, until plan 28-09 draws its own list, stand in the done line where boards
 * that could not be added are already listed (`doneLineTotals`). A call the server stops for any reason but a
 * signed-out one ends in the failure line below, the stop for a missing display name included.
 *
 * Phase 28 (plan 28-09, D-09, D-22): while a limit is in force the same first question also brings back how much room
 * the plan has and which of the file's names the Shop can't show, and a file of two or more new boards becomes a tick
 * list. `importFit` picks the first ticks and allows every later one, only the ticked boards are sent, and the server
 * still decides each of them. When no room is answered (the new plans off or at interim, or a plan that couldn't be
 * read) nothing here differs from before: every board in the file is sent, as it always was.
 */

import { useClerk } from "@clerk/nextjs";
import { useCallback, useRef, useState } from "react";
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
  type ImportRoom,
  type ImportTotals,
} from "@/lib/account/import-designs";
import { BOARD_FILE_MAX_BYTES } from "@/lib/models/board-file";
import {
  ImportDesignsView,
  doneLineTotals,
  ticksAfterRefit,
  ticksFilledToRoom,
  type ImportPreview,
  type ImportStatus,
  type ImportStep,
} from "@/components/account/import-designs-view";
import { YOUR_DATA_COPY } from "@/components/account/your-data-copy";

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
  /** The room the server answered, or null when no saved-board limit is in force. The three below it are only read then. */
  room: ImportRoom | null;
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
  const plan = planImport(file.boards, file.accountIds, file.includeCopies);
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
  const lastToken = useRef(0);
  const { closeUserProfile } = useClerk();

  const stopWith = (text: string, tone: "plain" | "warning") => {
    setPhase("idle");
    setLoaded(null);
    setStatus({ text, tone });
  };

  const handleFile = async (file: File | null) => {
    // Emptied at once, so choosing the same file again still counts as a choice.
    if (inputRef.current) inputRef.current.value = "";
    if (file === null) return;
    setStatus(null);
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
   */
  const askAgain = async (file: LoadedFile) => {
    const update = (change: (current: LoadedFile) => LoadedFile) =>
      setLoaded((current) => (current !== null && current.token === file.token ? change(current) : current));
    const names = rowsOf(file).map((row) => row.name);
    update((current) => ({ ...current, asking: current.asking + 1 }));
    let answer: Awaited<ReturnType<typeof listMyBoardIds>> | null;
    try {
      answer = await askAbout(names);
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
    update((current) =>
      refitted(current, {
        ...current,
        accountIds: new Set(heard.ids),
        room: heard.room ?? null,
        judged: judgedWith(current.judged, names, heard),
        asking: current.asking - 1,
      }),
    );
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
    let sending: readonly ImportBoard[] = loaded.boards;
    let leftAlone = 0;
    if (room !== null) {
      // Only the ticked boards are sent. The ones already on the account that are not going in as copies stay behind,
      // and are still counted in the line that ends the import, as they always were.
      const rows = rowsOf(loaded);
      const chosen = new Set(rows.filter((row) => ticked.has(row.key)).map((row) => row.board.position));
      const fresh = new Set(rows.filter((row) => !row.copy).map((row) => row.board.position));
      sending = loaded.boards.filter((board) => chosen.has(board.position));
      leftAlone = loaded.boards.filter((board) => !chosen.has(board.position) && !fresh.has(board.position)).length;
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
        stopWith(addedSoFar > 0 ? COPY.partial(addedSoFar) : COPY.failed, "warning");
        return;
      }
      totals = addImportTotals(totals, answer);
      sent += batch.length;
      setProgress({ done: sent, total: sending.length });
    }
    // A board left out is said in the warning ink, like one that couldn't be read.
    const anyNotAdded = doneLineTotals(totals).failed.length > 0;
    stopWith(COPY.done(doneLineTotals(totals)), anyNotAdded ? "warning" : "plain");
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
      // Clerk's account panel is its own layer: closed, or it would stay open over the pricing page.
      onSeePlans={() => closeUserProfile()}
    />
  );
}
