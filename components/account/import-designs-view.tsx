"use client";

/**
 * Import my designs' section on the Your data page, drawn (quick 261103-k8o, plan 02, R1b, R3, PC22).
 * The steps live in `import-designs-section.tsx`; this file is the markup alone, with no action and
 * nothing of Clerk's, so a unit test and a stand-in page can draw it in every step.
 *
 * Everything happens in place on the page, never in a pop-up: Clerk's account panel keeps focus inside
 * itself. The file input is hidden inside this section, inside the page's root, for the same reason.
 * Plain elements in the live theme colours, like the page's other two sections. The page once pinned
 * the Daylight colours because Clerk's panel was white in every theme (D-05, quick 261006-g4u); that
 * was retired on 2026-12-15 (quick 261215-qip, the founder's ruling) once Clerk's panel had begun to
 * follow the page's colour scheme. Clerk now takes the app's own theme colours from app/globals.css.
 *
 * Phase 28 (D-09, D-10, D-22): with a saved-board limit in force, a file of two or more new boards is shown as a tick
 * list before anything is added (`ImportTickList`). The first boards that fit start ticked, no more can be ticked than
 * fit, and a row that can't be ticked says why. What fits, and why not, is `importFit`'s answer alone
 * (`lib/account/import-designs.ts`); this file only draws it, and the server decides every board again. A limit is
 * words and boxes here, never a padlock: a shaper's own data is never locked.
 */

import Link from "next/link";
import { memo, type Ref } from "react";
import {
  canTickMore,
  importFit,
  tickableKeys,
  type ImportCandidate,
  type ImportLeftOut,
  type ImportRoom,
  type ImportTotals,
} from "@/lib/account/import-designs";
import { nextTierOf } from "@/lib/entitlements/board-limits";
import { BOARD_FILE_ACCEPT } from "@/lib/models/board-file";
import { YOUR_DATA_CLASSES as CLASSES } from "@/components/account/your-data-classes";
import { YOUR_DATA_COPY } from "@/components/account/your-data-copy";
import { PRICING_ROUTE } from "@/lib/pricing/pricing-route";

const COPY = YOUR_DATA_COPY.import;

/**
 * What a limited import can choose from (Phase 28): the file's new boards and then, when the copies box is ticked, its
 * `copies` copies, each under the name its row would take; the room the server answered; the ticks as they stand; and
 * whether the server is being asked again, when Import waits for the answer.
 */
export interface ImportTicks {
  candidates: readonly ImportCandidate[];
  copies: number;
  room: ImportRoom;
  ticked: ReadonlySet<string>;
  checking: boolean;
}

/** What the preview says: the file's name, the names to add, how many are already there, the boards
 * that couldn't be read, and whether the copies box is ticked. `ticks` is there only while a saved-board limit is in
 * force; without it the preview is exactly what it was before Phase 28. */
export interface ImportPreview {
  fileName: string;
  addNames: string[];
  alreadyThere: number;
  unreadable: string[];
  includeCopies: boolean;
  ticks?: ImportTicks | null;
}

export type ImportStep =
  | { kind: "idle" }
  | { kind: "reading" }
  | { kind: "preview"; preview: ImportPreview }
  | { kind: "importing"; preview: ImportPreview; done: number; total: number };

export type ImportStatus = { text: string; tone: "plain" | "warning" } | null;

export interface ImportDesignsViewProps {
  step: ImportStep;
  status: ImportStatus;
  inputRef?: Ref<HTMLInputElement>;
  onChoose: () => void;
  onFileChosen: (file: File | null) => void;
  onToggleCopies: (checked: boolean) => void;
  onImport: () => void;
  onCancel: () => void;
  /** Ticks or unticks one row. Handed straight to every row, so it must keep its identity from draw to draw. */
  onTick?: (key: string, ticked: boolean) => void;
  onTickAll?: () => void;
  onUntickAll?: () => void;
  /** See Plans was pressed: the caller closes whatever stands over the page. */
  onSeePlans?: () => void;
}

const NOTHING = () => {};

/** One row of the tick list as it stands: ticked or not, whether it could be, and what it has to say. */
export interface ImportTickRowState {
  key: string;
  name: string;
  ticked: boolean;
  /** Whether it may be ticked now. A row that is ticked can always be unticked. */
  tickable: boolean;
  /** Why it can't be ticked, or null when it is ticked or could be. */
  reason: ImportLeftOut["reason"] | null;
  /** It fits, but as a private board, on a plan whose boards usually start in the Shop. */
  comesPrivate: boolean;
}

/**
 * Every row of the tick list as the ticks stand, worked out in one walk however long the file is. The ticked boards
 * take their places first; each board that no longer fits is then asked of the fit rule after them, so its reason is the
 * rule's own.
 */
export function tickRows(
  candidates: readonly ImportCandidate[],
  room: ImportRoom,
  ticked: ReadonlySet<string>,
): ImportTickRowState[] {
  const able = tickableKeys(candidates, ticked, room);
  const chosen = candidates.filter((candidate) => ticked.has(candidate.key));
  // None of these takes a place (that is what kept out means), so each is judged against the ticked ones alone.
  const keptOut = candidates.filter((candidate) => !ticked.has(candidate.key) && !able.has(candidate.key));
  const free = candidates.filter((candidate) => able.has(candidate.key));
  const fit = new Map(importFit([...chosen, ...keptOut, ...free], room).rows.map((row) => [row.key, row]));
  return candidates.map(({ key, name }) => {
    const isTicked = ticked.has(key);
    const tickable = able.has(key);
    const row = fit.get(key);
    return {
      key,
      name,
      ticked: isTicked,
      tickable,
      reason: isTicked || tickable ? null : (row?.reason ?? null),
      comesPrivate: (isTicked || tickable) && !room.startsPrivate && row?.isPublic === false,
    };
  });
}

/**
 * Is the file shown as a tick list (D-22)? Two or more boards always are, whether or not they all fit. One board is
 * shown as a list only when it does not fit; one that fits comes in as it always has.
 */
export function importShowsList(candidates: readonly ImportCandidate[], room: ImportRoom): boolean {
  if (candidates.length >= 2) return true;
  return candidates.length === 1 && !importFit(candidates, room).allFit;
}

/**
 * Tick all that fit: the ticks there are, and then, in the file's order, as many more boards as the room allows. A board
 * the fit rule leaves out is never ticked, and neither is a tick kept that no longer fits.
 */
export function ticksFilledToRoom(
  candidates: readonly ImportCandidate[],
  room: ImportRoom,
  ticked: ReadonlySet<string>,
): Set<string> {
  const ordered = [
    ...candidates.filter((candidate) => ticked.has(candidate.key)),
    ...candidates.filter((candidate) => !ticked.has(candidate.key)),
  ];
  return new Set(importFit(ordered, room).rows.filter((row) => row.fits).map((row) => row.key));
}

/** The list the shaper is choosing from at one moment: its boards and the room for them. */
export interface ImportChoice {
  candidates: readonly ImportCandidate[];
  room: ImportRoom;
}

/**
 * The ticks after the list or the room has changed: copies joined or left it, a name was changed, or a display name was
 * given. The shaper's own ticks stay wherever they still fit. The only boards ticked for them are ones they never had
 * the chance to tick: a board that has just joined the list, or one a name had kept out. A board they unticked, or one
 * there was simply no room for, is left as it is.
 */
export function ticksAfterRefit(before: ImportChoice, ticked: ReadonlySet<string>, after: ImportChoice): Set<string> {
  const stood = new Map(tickRows(before.candidates, before.room, ticked).map((row) => [row.key, row.reason]));
  const offered = after.candidates.filter(({ key }) => {
    const reason = stood.get(key);
    return ticked.has(key) || reason === undefined || reason === "name" || reason === "private-room";
  });
  return ticksFilledToRoom(offered, after.room, ticked);
}

/**
 * An import's totals as the done line reads them (Phase 28, plan 28-05). With a saved-board limit in force an import
 * can leave boards out, and until plan 28-09 draws its own list of them with their reasons, their names stand where
 * boards that could not be added are already listed: after the ones that couldn't be read. With nothing left out the
 * totals are handed back as they came, so the line is exactly what it always was.
 */
export function doneLineTotals(totals: ImportTotals): ImportTotals {
  const leftOut = totals.leftOut ?? [];
  if (leftOut.length === 0) return totals;
  return { ...totals, failed: [...totals.failed, ...leftOut.map((board) => board.name)] };
}

/** True when Import would write nothing: no new board, and no copies asked for. */
export function importWritesNothing(preview: ImportPreview): boolean {
  return preview.addNames.length === 0 && !(preview.includeCopies && preview.alreadyThere > 0);
}

interface ImportTickRowProps {
  rowKey: string;
  name: string;
  ticked: boolean;
  disabled: boolean;
  /** What the row says beside its name, or null for nothing. */
  word: string | null;
  comesPrivate: boolean;
  onTick: (key: string, ticked: boolean) => void;
}

/**
 * One board of the tick list. Memoised and handed plain values only, so a tick redraws its own row and not the other
 * 499; a row off the screen is not laid out at all until it is scrolled to. The word stands inside the label, so a
 * screen reader hears why a box can't be ticked as part of the box's own name.
 */
const ImportTickRow = memo(function ImportTickRow({
  rowKey,
  name,
  ticked,
  disabled,
  word,
  comesPrivate,
  onTick,
}: ImportTickRowProps) {
  return (
    <li
      data-import-tick-row={rowKey}
      className="border-b border-surf-line-faint px-2 [contain-intrinsic-size:auto_2.25rem] [content-visibility:auto] last:border-b-0 coarse:[contain-intrinsic-size:auto_2.75rem]"
    >
      <label
        className={`flex min-h-9 flex-wrap items-center gap-x-2 py-1 text-sm coarse:min-h-11 ${
          disabled && !ticked ? "text-surf-ink-muted" : "cursor-pointer text-surf-ink"
        }`}
      >
        <input
          type="checkbox"
          checked={ticked}
          disabled={disabled}
          onChange={(event) => onTick(rowKey, event.target.checked)}
          className="size-4 shrink-0 accent-surf-accent"
        />
        {/* A long name wraps where it can, and mid-word only when it has to. */}
        <span className="min-w-0 flex-1 basis-32 break-words">{name}</span>
        {word === null ? null : (
          <span data-import-comes-private={comesPrivate || undefined} className="ml-auto text-xs text-surf-ink-muted">
            {word}
          </span>
        )}
      </label>
    </li>
  );
});

interface ImportTickListProps {
  ticks: ImportTicks;
  importing: boolean;
  onTick: (key: string, ticked: boolean) => void;
  onTickAll: () => void;
  onUntickAll: () => void;
  onSeePlans: () => void;
}

/**
 * The boards a file would bring in, to choose from (D-09, D-22). What the file has, the room there is, how many are
 * chosen and the two buttons stand above the list, outside the part that scrolls, and Import stands under it, so all of
 * them stay in reach however long the file is. The list takes about half the screen's height at most, a little less on
 * a short one, and scrolls inside its own box.
 */
export function ImportTickList({ ticks, importing, onTick, onTickAll, onUntickAll, onSeePlans }: ImportTickListProps) {
  const { candidates, copies, room, ticked } = ticks;
  const words = COPY.choose;
  const rows = tickRows(candidates, room, ticked);
  const needsDisplayName = !room.named && !room.startsPrivate;
  const chosen = rows.filter((row) => row.ticked).length;
  const smallButton = `${CLASSES.buttonBase} ${CLASSES.outlinedButton}`;

  return (
    <div data-import-ticks className="flex flex-col gap-2 pt-1">
      <p data-import-tick-count className="text-sm text-surf-ink">
        {words.countLine({
          newBoards: candidates.length - copies,
          copies,
          tier: room.tier,
          roomFor: Math.max(0, room.savedLimit - room.saved),
        })}
        {nextTierOf(room.tier) === null ? null : (
          <>
            {" "}
            {/* A finger's 44 dots without a taller line: the box overflows it, as the strip's See Plans does. */}
            <Link
              href={PRICING_ROUTE}
              data-import-see-plans
              onClick={onSeePlans}
              className="inline-flex items-center rounded-sm font-bold whitespace-nowrap text-surf-accent-ink underline-offset-4 outline-none hover:underline focus-visible:underline coarse:-my-3 coarse:min-h-11"
            >
              {words.seePlans}
            </Link>
          </>
        )}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <p data-import-tick-chosen aria-live="polite" className="mr-1 text-sm font-medium text-surf-ink">
          {words.chosenLine(chosen, candidates.length)}
        </p>
        <button
          type="button"
          data-import-tick-all
          onClick={onTickAll}
          disabled={importing || !canTickMore(candidates, ticked, room)}
          className={smallButton}
        >
          {words.tickAll}
        </button>
        <button
          type="button"
          data-import-untick-all
          onClick={onUntickAll}
          disabled={importing || chosen === 0}
          className={smallButton}
        >
          {words.untickAll}
        </button>
      </div>
      <ul
        aria-label={words.listLabel}
        className="max-h-[50dvh] overflow-y-auto rounded-md border border-surf-line [@media(max-height:500px)]:max-h-[40dvh]"
      >
        {rows.map((row) => (
          <ImportTickRow
            key={row.key}
            rowKey={row.key}
            name={row.name}
            ticked={row.ticked}
            disabled={importing || !(row.ticked || row.tickable)}
            word={
              row.reason !== null
                ? words.rowReason(row.reason, needsDisplayName)
                : row.comesPrivate
                  ? words.comesPrivate
                  : null
            }
            comesPrivate={row.comesPrivate}
            onTick={onTick}
          />
        ))}
      </ul>
    </div>
  );
}

export function ImportDesignsView({
  step,
  status,
  inputRef,
  onChoose,
  onFileChosen,
  onToggleCopies,
  onImport,
  onCancel,
  onTick = NOTHING,
  onTickAll = NOTHING,
  onUntickAll = NOTHING,
  onSeePlans = NOTHING,
}: ImportDesignsViewProps) {
  const preview = step.kind === "preview" || step.kind === "importing" ? step.preview : null;
  const importing = step.kind === "importing";
  const writesNothing = preview !== null && importWritesNothing(preview);
  // Every board is already there and the box is off: one line says so and points at the box.
  const nothingToAdd = writesNothing && preview !== null && preview.alreadyThere > 0;
  // Only while a saved-board limit is in force, and only when the file is one to choose from (D-22).
  const ticks = preview?.ticks ?? null;
  const list = ticks !== null && importShowsList(ticks.candidates, ticks.room) ? ticks : null;
  const canImport = list === null ? !writesNothing : list.ticked.size > 0;

  return (
    <section className={CLASSES.section} aria-labelledby="your-data-import-title">
      <h2 id="your-data-import-title" className={CLASSES.title}>
        {COPY.title}
      </h2>
      <p className={CLASSES.body}>{COPY.body}</p>
      <input
        ref={inputRef}
        type="file"
        accept={BOARD_FILE_ACCEPT}
        hidden
        tabIndex={-1}
        onChange={(event) => onFileChosen(event.target.files?.[0] ?? null)}
      />

      {preview === null ? (
        <button
          type="button"
          onClick={onChoose}
          disabled={step.kind === "reading"}
          // Filled like Export my designs (Phase 27 D-25, the founder, 2026-12-26). It is gone while Import shows.
          className={`${CLASSES.buttonBase} ${CLASSES.accentButton}`}
        >
          {step.kind === "reading" ? COPY.busy : COPY.button}
        </button>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="flex flex-col gap-1 text-sm text-surf-ink">
            {/* A long file name wraps where it can (a hyphen), and mid-word only when it has to. */}
            <p className="font-medium break-words">{COPY.fromFile(preview.fileName)}</p>
            {/* With nothing to add, the line under the box says so in full instead. */}
            {nothingToAdd || list !== null ? null : <p>{COPY.willAdd(preview.addNames.length, preview.addNames)}</p>}
            {preview.alreadyThere > 0 ? (
              <p>
                {COPY.alreadyThere(preview.alreadyThere)}
                {list === null ? null : ` ${COPY.choose.takesNoRoom(preview.alreadyThere)}`}
              </p>
            ) : null}
            {preview.unreadable.length > 0 ? (
              <p className="text-surf-warning-ink">
                {COPY.unreadable(preview.unreadable.length, preview.unreadable)}
              </p>
            ) : null}
          </div>
          {preview.alreadyThere > 0 ? (
            <label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm text-surf-ink coarse:min-h-11">
              <input
                type="checkbox"
                checked={preview.includeCopies}
                disabled={importing}
                onChange={(event) => onToggleCopies(event.target.checked)}
                className="size-4 shrink-0 accent-surf-accent"
              />
              <span>{COPY.copiesBox(preview.alreadyThere)}</span>
            </label>
          ) : null}
          {nothingToAdd ? <p className={CLASSES.body}>{COPY.nothingToAdd}</p> : null}
          {list === null ? null : (
            <ImportTickList
              ticks={list}
              importing={importing}
              onTick={onTick}
              onTickAll={onTickAll}
              onUntickAll={onUntickAll}
              onSeePlans={onSeePlans}
            />
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={onImport}
              disabled={importing || !canImport || ticks?.checking === true}
              className={`${CLASSES.buttonBase} ${CLASSES.accentButton}`}
            >
              {step.kind === "importing" ? COPY.importing(step.done, step.total) : COPY.importButton}
            </button>
            <button
              type="button"
              onClick={onCancel}
              disabled={importing}
              className={`${CLASSES.buttonBase} ${CLASSES.outlinedButton}`}
            >
              {COPY.cancel}
            </button>
          </div>
        </div>
      )}

      <p
        className={`text-sm ${
          status?.tone === "warning" ? "text-surf-warning-ink" : "text-surf-ink-muted"
        }`}
        role="status"
        aria-live="polite"
      >
        {status?.text ?? ""}
      </p>
    </section>
  );
}
