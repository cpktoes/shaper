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
 *
 * A board left out for its name can be given another on its row, a shaper with no display name gives one right here
 * (`ImportNameField`), and after Import the page names every board that did not come in and could not have
 * (`ImportLeftOutList`).
 */

import Link from "next/link";
import { memo, useId, useState, type FormEvent, type Ref } from "react";
import {
  IMPORT_NAME_MAX_CHARS,
  boardCopyName,
  canTickMore,
  importFit,
  tickableKeys,
  type ImportCandidate,
  type ImportLeftOut,
  type ImportRoom,
} from "@/lib/account/import-designs";
import { nextTierOf } from "@/lib/entitlements/board-limits";
import { BOARD_FILE_ACCEPT } from "@/lib/models/board-file";
import { YOUR_DATA_CLASSES as CLASSES } from "@/components/account/your-data-classes";
import { YOUR_DATA_COPY } from "@/components/account/your-data-copy";
import type { DisplayNameSave } from "@/components/community-provider";
import { PRICING_ROUTE } from "@/lib/pricing/pricing-route";
import { DISPLAY_NAME_MAX } from "@/lib/shop/display-name-limit";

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
  /** A row's name box was left with this typed in it. Keeps its identity from draw to draw, like `onTick`. */
  onRename?: (key: string, typed: string) => void;
  /** Saves a display name: null once it is saved, or why it was not. */
  onSaveDisplayName?: (name: string) => Promise<DisplayNameRefused | null>;
  /** The boards the last import left out, listed under the line that ends it. */
  leftOut?: readonly ImportLeftOut[];
  /** See Plans was pressed: the caller closes whatever stands over the page. */
  onSeePlans?: () => void;
}

/** Why a display name was not saved. */
export type DisplayNameRefused = Extract<DisplayNameSave, { ok: false }>["reason"];

const NOTHING = () => {};
const NO_NAME_SAVED = () => Promise.resolve<DisplayNameRefused | null>("failed");
const NONE_LEFT_OUT: readonly ImportLeftOut[] = [];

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
 *
 * Unless no list is drawn any more (`importShowsList`): then there is nothing to choose from, the page says the one board
 * that fits will be added, and it is ticked whatever became of its tick before, so what Import sends is what the page says.
 */
export function ticksAfterRefit(before: ImportChoice, ticked: ReadonlySet<string>, after: ImportChoice): Set<string> {
  if (!importShowsList(after.candidates, after.room)) return ticksFilledToRoom(after.candidates, after.room, new Set());
  const stood = new Map(tickRows(before.candidates, before.room, ticked).map((row) => [row.key, row.reason]));
  const offered = after.candidates.filter(({ key }) => {
    const reason = stood.get(key);
    return ticked.has(key) || reason === undefined || reason === "name" || reason === "private-room";
  });
  return ticksFilledToRoom(offered, after.room, ticked);
}

/**
 * Every board that did not come in and could not have, each once, with the one reason to tell the shaper (D-09). Reading
 * the server's list alone is not enough: only the ticked boards are sent, so it never hears of the ones that could not
 * be ticked. `candidates`, `room` and `ticked` are as they stood when Import was pressed.
 *
 * First the page's own, in the file's order: every row left unticked that could not have been ticked, with the fit
 * rule's reason for it. A row that could have been ticked and was not is the shaper's own choice and is not here. Then
 * the boards the server left out. Each of its entries is matched to one board by name, a ticked one first because those
 * are what was sent: a board the page already named is not named twice and takes the server's reason, and an entry that
 * matches none stands as the server gave it. So two boards with one name are two lines, and one board is never two.
 */
export function leftOutAfterImport(
  candidates: readonly ImportCandidate[],
  room: ImportRoom,
  ticked: ReadonlySet<string>,
  fromServer: readonly ImportLeftOut[],
): ImportLeftOut[] {
  const byPage = new Map<string, ImportLeftOut>();
  for (const { key, name, reason } of tickRows(candidates, room, ticked)) {
    if (reason !== null) byPage.set(key, { name, reason });
  }
  const sentFirst = [
    ...candidates.filter((candidate) => ticked.has(candidate.key)),
    ...candidates.filter((candidate) => !ticked.has(candidate.key)),
  ];
  const matched = new Set<string>();
  const after: ImportLeftOut[] = [];
  for (const entry of fromServer) {
    const board = sentFirst.find((candidate) => candidate.name === entry.name && !matched.has(candidate.key));
    if (board !== undefined) matched.add(board.key);
    if (board !== undefined && byPage.has(board.key)) byPage.set(board.key, entry);
    else after.push(entry);
  }
  return [...byPage.values(), ...after];
}

/** What a copy's name begins with, exactly as the server writes it. */
const COPY_PREFIX = boardCopyName("");

/**
 * The board's name to send for what was typed on its row, or null when there is no name in it. A copy always goes in as
 * "Copy of …", which is put there when the board is saved, so those words are taken off a copy's typed name first.
 */
export function nameToSend(typed: string, copy: boolean): string | null {
  const name = typed.trim();
  const own = copy && `${name} `.startsWith(COPY_PREFIX) ? name.slice(COPY_PREFIX.length).trim() : name;
  return own === "" ? null : own;
}

/**
 * Is a display name asked for in the section (D-21)? Only when the server's room says the account has none, on a plan
 * whose boards start in the Shop, and the file has a board to bring in.
 */
function asksDisplayName({ candidates, room }: ImportTicks): boolean {
  return candidates.length > 0 && !room.named && !room.startsPrivate;
}

/**
 * Will what comes in be in the Shop? Said before Import is pressed (a private board's copy, or a board that was private
 * when its file was made, would otherwise go public unannounced), for one board as for many (D-25). Not said when none
 * of them could go in, or when all that could would come in private.
 */
function saysInShop({ candidates, room }: ImportTicks): boolean {
  return importFit(candidates, room).rows.some((row) => row.fits && row.isPublic);
}

/** True when Import would write nothing: no new board, and no copies asked for. */
export function importWritesNothing(preview: ImportPreview): boolean {
  return preview.addNames.length === 0 && !(preview.includeCopies && preview.alreadyThere > 0);
}

/** A typed field on this page: 16-dot text, so an iPhone does not zoom the page when it takes focus. */
const FIELD_CLASS =
  "min-h-9 w-full max-w-xs rounded-md border border-surf-line bg-surf-panel px-3 text-base text-surf-ink outline-none " +
  "focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-surf-accent-ink disabled:opacity-60 coarse:min-h-11";

/**
 * The name box on a row the Shop's rule left out (D-21). What is typed is the row's own until the box is left, or Enter
 * is pressed; only then is the server asked whether the Shop can show it. A name it can't show stays in the box to fix.
 */
function ImportRowName({
  rowKey,
  name,
  disabled,
  onRename,
}: {
  rowKey: string;
  name: string;
  disabled: boolean;
  onRename: (key: string, typed: string) => void;
}) {
  const [typed, setTyped] = useState(name);
  const hintId = useId();
  return (
    <div className="flex flex-col gap-1 pb-2 pl-6">
      <p id={hintId} className="text-xs text-surf-ink-muted">
        {COPY.choose.renameHint}
      </p>
      <input
        type="text"
        data-import-row-name
        aria-label={COPY.choose.renameLabel(name)}
        aria-describedby={hintId}
        maxLength={IMPORT_NAME_MAX_CHARS}
        autoComplete="off"
        spellCheck={false}
        value={typed}
        disabled={disabled}
        onChange={(event) => setTyped(event.target.value)}
        onBlur={() => {
          if (typed.trim() === "") setTyped(name);
          else if (typed.trim() !== name) onRename(rowKey, typed);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
        className={FIELD_CLASS}
      />
    </div>
  );
}

interface ImportTickRowProps {
  rowKey: string;
  name: string;
  ticked: boolean;
  disabled: boolean;
  /** What the row says beside its name, or null for nothing. */
  word: string | null;
  comesPrivate: boolean;
  /** Left out for its name, so it is offered another. */
  nameBox: boolean;
  importing: boolean;
  onTick: (key: string, ticked: boolean) => void;
  onRename: (key: string, typed: string) => void;
}

/**
 * One board of the tick list. Memoised and handed plain values only, so a tick redraws its own row and not the other
 * 499. The word stands inside the label, so a screen reader hears why a box can't be ticked as part of the box's own
 * name.
 */
const ImportTickRow = memo(function ImportTickRow({
  rowKey,
  name,
  ticked,
  disabled,
  word,
  comesPrivate,
  nameBox,
  importing,
  onTick,
  onRename,
}: ImportTickRowProps) {
  return (
    <li
      data-import-tick-row={rowKey}
      className="border-b border-surf-line-faint px-2 last:border-b-0"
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
          <span
            data-import-comes-private={comesPrivate || undefined}
            // At the row's end; on a row with a name box, on a line of its own under the name and over the box.
            className={`text-xs text-surf-ink-muted ${nameBox ? "basis-full pl-6" : "ml-auto"}`}
          >
            {word}
          </span>
        )}
      </label>
      {nameBox ? <ImportRowName rowKey={rowKey} name={name} disabled={importing} onRename={onRename} /> : null}
    </li>
  );
});

/**
 * In a long file a row off the screen is not laid out until it is scrolled to, and until then it counts as one plain row
 * tall. Only in a long one: a list this long fills its box whatever its rows turn out to measure, so nothing around it
 * can move. In a short list a row with a name box would grow as it came onto the screen and push Import down under the
 * finger pressing it.
 */
const LONG_LIST = 40;
const LONG_LIST_ROWS =
  "[&>li]:[contain-intrinsic-size:auto_2.25rem] [&>li]:[content-visibility:auto] coarse:[&>li]:[contain-intrinsic-size:auto_2.75rem]";

interface ImportTickListProps {
  ticks: ImportTicks;
  importing: boolean;
  onTick: (key: string, ticked: boolean) => void;
  onTickAll: () => void;
  onUntickAll: () => void;
  onRename: (key: string, typed: string) => void;
  onSeePlans: () => void;
}

/**
 * The boards a file would bring in, to choose from (D-09, D-22). What the file has, the room there is, how many are
 * chosen and the two buttons stand above the list, outside the part that scrolls, and Import stands under it, so all of
 * them stay in reach however long the file is. The list takes about half the screen's height at most, a little less on
 * a short one, and scrolls inside its own box.
 */
export function ImportTickList({
  ticks,
  importing,
  onTick,
  onTickAll,
  onUntickAll,
  onRename,
  onSeePlans,
}: ImportTickListProps) {
  const { candidates, copies, room, ticked } = ticks;
  const words = COPY.choose;
  const rows = tickRows(candidates, room, ticked);
  const needsDisplayName = !room.named && !room.startsPrivate;
  const chosen = rows.filter((row) => row.ticked).length;
  const makeRoom = words.makeRoom({ boards: candidates.length, saved: room.saved, savedLimit: room.savedLimit });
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
        {makeRoom === null ? null : ` ${makeRoom}`}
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
        className={`max-h-[50dvh] overflow-y-auto rounded-md border border-surf-line [@media(max-height:500px)]:max-h-[40dvh] ${
          rows.length > LONG_LIST ? LONG_LIST_ROWS : ""
        }`}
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
            nameBox={row.reason === "name"}
            importing={importing}
            onTick={onTick}
            onRename={onRename}
          />
        ))}
      </ul>
    </div>
  );
}

/**
 * The display name, asked for in the section itself and never in the app's own pop-up (D-21): this page lives inside
 * Clerk's account panel, which keeps the keyboard to itself, so a pop-up under it would take no typing. A refused name
 * says why in the app's own words and stays in the box to fix.
 */
export function ImportNameField({
  disabled = false,
  onSave,
}: {
  disabled?: boolean;
  onSave: (name: string) => Promise<DisplayNameRefused | null>;
}) {
  const [typed, setTyped] = useState("");
  const [refused, setRefused] = useState<DisplayNameRefused | null>(null);
  const [saving, setSaving] = useState(false);
  const words = COPY.displayName;
  const fieldId = useId();
  const empty = typed.trim() === "";

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (empty || saving || disabled) return;
    setSaving(true);
    const answer = await onSave(typed);
    setSaving(false);
    setRefused(answer);
  };

  return (
    <form data-import-display-name onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-1 pt-1">
      <p id={`${fieldId}-lead`} className="text-sm text-surf-ink">
        {words.lead}
      </p>
      <label htmlFor={fieldId} className="pt-1 text-sm font-semibold text-surf-ink">
        {words.label}
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <input
          id={fieldId}
          type="text"
          maxLength={DISPLAY_NAME_MAX}
          autoComplete="nickname"
          autoCapitalize="words"
          spellCheck={false}
          value={typed}
          disabled={disabled}
          aria-describedby={`${fieldId}-lead`}
          aria-invalid={(refused !== null && refused !== "failed") || undefined}
          onChange={(event) => {
            setTyped(event.target.value);
            setRefused(null);
          }}
          className={FIELD_CLASS}
        />
        <button
          type="submit"
          disabled={disabled || empty || saving}
          className={`${CLASSES.buttonBase} ${CLASSES.outlinedButton}`}
        >
          {words.save}
        </button>
      </div>
      {refused === null ? null : (
        <p role="alert" data-reason={refused} className="text-sm text-surf-warning-ink">
          {words.refusal(refused)}
        </p>
      )}
    </form>
  );
}

const REASONS: readonly ImportLeftOut["reason"][] = ["room", "name", "private-room"];

/**
 * The boards an import left out, by name under their reasons (D-09): what `leftOutAfterImport` answers, one line a
 * board. A long list scrolls inside its own box. With none left out nothing is drawn.
 */
export function ImportLeftOutList({ leftOut }: { leftOut: readonly ImportLeftOut[] }) {
  if (leftOut.length === 0) return null;
  const words = COPY.leftOut;
  const groups = REASONS.map((reason) => ({ reason, boards: leftOut.filter((board) => board.reason === reason) }));
  return (
    <div data-import-left-out className="flex flex-col gap-2 text-sm text-surf-ink">
      <p className="font-medium text-surf-warning-ink">{words.title(leftOut.length)}</p>
      <div className="flex max-h-[50dvh] flex-col gap-2 overflow-y-auto">
        {groups.map(({ reason, boards }) =>
          boards.length === 0 ? null : (
            <div key={reason} data-import-left-out-reason={reason}>
              <p>{words.reason(reason, boards.length)}</p>
              <ul className="list-disc pl-5">
                {boards.map((board, i) => (
                  <li key={i} className="break-words">
                    {board.name}
                  </li>
                ))}
              </ul>
            </div>
          ),
        )}
      </div>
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
  onRename = NOTHING,
  onSaveDisplayName = NO_NAME_SAVED,
  leftOut = NONE_LEFT_OUT,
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
          {ticks !== null && asksDisplayName(ticks) ? (
            <ImportNameField disabled={importing} onSave={onSaveDisplayName} />
          ) : null}
          {list === null ? null : (
            <ImportTickList
              ticks={list}
              importing={importing}
              onTick={onTick}
              onTickAll={onTickAll}
              onUntickAll={onUntickAll}
              onRename={onRename}
              onSeePlans={onSeePlans}
            />
          )}
          {ticks !== null && saysInShop(ticks) ? (
            <p data-import-in-shop className="text-sm text-surf-ink">
              {COPY.choose.inShop(ticks.candidates.length)}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={onImport}
              disabled={importing || !canImport || ticks?.checking === true}
              className={`${CLASSES.buttonBase} ${CLASSES.accentButton}`}
            >
              {step.kind === "importing"
                ? COPY.importing(step.done, step.total)
                : ticks?.checking === true
                  ? COPY.choose.checking
                  : COPY.importButton}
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
      <ImportLeftOutList leftOut={leftOut} />
    </section>
  );
}
