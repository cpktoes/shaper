"use client";

/**
 * YOUR BRAND for a premium shaper (Phase 19, D-10, D-11, D-16, D-23; UI-SPEC § 2, § 4, § 5, § 8): the logo the account
 * already has, the five lines, the two layout tiles and the order-form box exactly as it prints, with a note whenever the
 * box drew the lines smaller, left a character off, or has no logo yet.
 *
 * Loaded on demand by `your-brand.tsx` (`next/dynamic`), because it draws the order form's own logo box through the sheet's
 * own renderer and fonts, which every other page must not carry.
 *
 * Like the rest of the dialog there is no Save (D-16). A line keeps a draft while it is typed in, and the tiles and the
 * preview redraw from it at every keystroke; it saves when the field is left, on Enter (focus kept, the MeasureField rule)
 * or when the dialog closes with a field still being typed in — and only when its trimmed value differs from the saved one
 * ("only a real change counts"). A layout tile stores at once when it differs from the one shown pressed. Every change goes
 * through the brand provider's setters, which apply it at once and save it behind (19-04).
 *
 * The logo shows on white paper and on the bay's wall colour. If a stored picture ever fails to show, the section behaves
 * as "no logo" until a new one is stored (UI E03's backstop).
 *
 * The logo's own controls (plan 19-07; D-06, D-07, D-16, D-19; UI-SPEC § 2, § 3, § 15, Amended 4 and 8): Upload Logo… —
 * Replace Logo… once a logo is stored — opens the picker inside the tap; the picked picture is resized to a PNG in the
 * browser (`logo-picture.ts`) while the old logo stays on screen, then stored at once through the provider, which saves it
 * behind. Remove Logo… asks first, in place, never in a second dialog. One polite status line under the buttons says what
 * is happening or what went wrong, in the contract's words, and is empty otherwise.
 *
 * Plan 19-09 (D-26, D-27, D-28; UI-SPEC items 22–33): the logo block is two rows, each a `BrandLogoRow`. The Paper row is
 * 19-07's — the logo the order form prints. The Wall row is the optional second logo for the 3D bay's walls, with its own
 * Upload Wall Logo… / Replace Wall Logo…, Remove Wall Logo… and its own question and status line; its swatch shows the
 * wall logo on the wall colour, else the paper logo there as 19-06 drew it, else `No logo`, and its hint line says what
 * reads best on the walls. One question at a time: opening one row's closes the other's. Under the five lines, one muted
 * note says they are optional and what fewer lines do (D-27).
 *
 * Code review WR-02 (UI-SPEC item 34): one more polite status line sits under the five fields, above that note, and says
 * `Your lines couldn't be saved…` in warning ink once a save of the lines or the layout is declined or runs out of retries.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckIcon } from "lucide-react";
import { BLOCK_LABEL_CLASS } from "@/components/app-settings-styles";
import { useBrand } from "@/components/brand-provider";
import { SheetPageSvg } from "@/components/print-sheets/sheet-page-svg";
import { Input } from "@/components/ui/input";
import {
  BRAND_LINE_KEYS,
  BRAND_LINE_MAX,
  EMPTY_STORED_BRAND,
  preselectedLayout,
  type BrandLayout,
  type BrandLineKey,
  type BrandLines,
  type BrandLogoKind,
} from "@/lib/brand-preference";
import { BrandLogoRow, EMPTY_SWATCH_CLASS, SWATCH_CLASS, type BrandLogoRowWords, type LogoStatus } from "./brand-logo-row";
import { BRAND_PREVIEW_PAGE_INDEX, BRAND_TILE_PAGE_INDEX, brandDraftInput, brandPreviewNotes, brandPreviewPage } from "./brand-preview";
import { YOUR_BRAND_COPY } from "./your-brand-copy";

const COPY = YOUR_BRAND_COPY;

/** How each field behaves on a phone's keyboard (UI-SPEC § 4's table). Nothing checks a phone's digits or an email's `@`. */
const FIELD_INPUT: Record<
  BrandLineKey,
  { inputMode: "text" | "tel" | "email"; autoComplete: string; autoCapitalize: "words" | "off" }
> = {
  name: { inputMode: "text", autoComplete: "organization", autoCapitalize: "words" },
  phone: { inputMode: "tel", autoComplete: "tel", autoCapitalize: "off" },
  address1: { inputMode: "text", autoComplete: "address-line1", autoCapitalize: "words" },
  address2: { inputMode: "text", autoComplete: "address-line2", autoCapitalize: "words" },
  contact: { inputMode: "email", autoComplete: "email", autoCapitalize: "off" },
};

const LAYOUTS: readonly BrandLayout[] = ["top", "left"];

const BLOCK_CLASS = "flex flex-col gap-2";
const LOGO_IMG_CLASS = "size-full object-contain p-1";

/** The Paper row's status lines (UI-SPEC § "The logo's status line"). */
const STATUS_TEXT: Record<LogoStatus, string> = {
  reading: COPY.status.reading,
  "not-a-picture": COPY.status.notAPicture,
  "too-big": COPY.status.tooBig,
  "cannot-open": COPY.status.couldNotOpen,
  "too-much-detail": COPY.status.tooMuchDetail,
  small: COPY.status.small,
  "save-failed": COPY.status.saveFailed,
};

/** The Wall row's status lines: its own reading, small and save-failed lines, and the paper row's four refusals word for word. */
const WALL_STATUS_TEXT: Record<LogoStatus, string> = {
  ...STATUS_TEXT,
  reading: COPY.wallStatus.reading,
  small: COPY.wallStatus.small,
  "save-failed": COPY.wallStatus.saveFailed,
};

export function YourBrandSection({
  onConfirmingChange,
}: {
  /**
   * Told when Remove Logo…'s confirmation opens (with the function that closes it) and when it closes (null), so the
   * dialog can turn an Esc into "close the confirmation" rather than "close the settings" (UI-SPEC Amended 8).
   */
  onConfirmingChange?: (close: (() => void) | null) => void;
} = {}) {
  const {
    stored: storedOrNull,
    setBrandLine,
    setBrandLayout,
    setBrandLogo,
    logoSaveFailed,
    clearLogoSaveFailed,
    setBrandWallLogo,
    wallLogoSaveFailed,
    clearWallLogoSaveFailed,
    linesSaveFailed,
  } = useBrand();
  // The section is mounted only for a premium handoff, where the provider always holds a brand.
  const stored = storedOrNull ?? EMPTY_STORED_BRAND;

  /* -- the drafts: what is being typed, before it saves ---------------------------------------------------- */
  const [drafts, setDrafts] = useState<Partial<BrandLines>>({});
  const draftsRef = useRef<Partial<BrandLines>>({});
  const storedRef = useRef(stored);
  const setBrandLineRef = useRef(setBrandLine);
  useEffect(() => {
    storedRef.current = stored;
    setBrandLineRef.current = setBrandLine;
  });

  const typeDraft = useCallback((key: BrandLineKey, value: string) => {
    draftsRef.current = { ...draftsRef.current, [key]: value };
    setDrafts(draftsRef.current);
  }, []);

  // Saves a field's draft if its trimmed value is a real change, then drops the draft so the field shows the saved line.
  const commit = useCallback((key: BrandLineKey) => {
    const draft = draftsRef.current[key];
    if (draft === undefined) return;
    const rest = { ...draftsRef.current };
    delete rest[key];
    draftsRef.current = rest;
    setDrafts(rest);
    const next = draft.trim();
    if (next !== storedRef.current.lines[key].trim()) setBrandLineRef.current(key, next);
  }, []);

  // The dialog unmounts its popup on Done, ✕, Esc or a tap outside: a field still being typed in saves then.
  useEffect(() => {
    return () => {
      for (const key of BRAND_LINE_KEYS) {
        const draft = draftsRef.current[key];
        if (draft === undefined) continue;
        const next = draft.trim();
        if (next !== storedRef.current.lines[key].trim()) setBrandLineRef.current(key, next);
      }
      draftsRef.current = {};
    };
  }, []);

  /* -- the two logos, and the backstop for a picture that fails to show (one each) ------------------------- */
  const [brokenSrc, setBrokenSrc] = useState<string | null>(null);
  const logo = stored.logo;
  const logoBroken = logo !== null && brokenSrc === logo.src;
  const shownLogo = logoBroken ? null : logo;
  const markBroken = useCallback(() => {
    if (logo !== null) setBrokenSrc(logo.src);
  }, [logo]);

  const [brokenWallSrc, setBrokenWallSrc] = useState<string | null>(null);
  const wallLogo = stored.wallLogo;
  const shownWallLogo = wallLogo !== null && brokenWallSrc === wallLogo.src ? null : wallLogo;
  const markWallBroken = useCallback(() => {
    if (wallLogo !== null) setBrokenWallSrc(wallLogo.src);
  }, [wallLogo]);

  /* -- Remove…'s question: one row's at a time ---------------------------------------------------------------- */
  const [asking, setAsking] = useState<BrandLogoKind | null>(null);
  const askPaper = useCallback(() => setAsking("paper"), []);
  const askWall = useCallback(() => setAsking("wall"), []);
  const doneAsking = useCallback(() => setAsking(null), []);

  // The dialog hears of the open question (and how to close it), so an Esc closes the question rather than the settings.
  // Switching rows runs the closing row's cleanup before the opening row's effect, so the open one stays registered.
  const onConfirmingChangeRef = useRef(onConfirmingChange);
  useEffect(() => {
    onConfirmingChangeRef.current = onConfirmingChange;
  });
  const forwardQuestion = useCallback((keep: (() => void) | null) => onConfirmingChangeRef.current?.(keep), []);

  const paperWords: BrandLogoRowWords = {
    upload: COPY.logo.upload,
    replace: COPY.logo.replace,
    remove: COPY.logo.remove,
    question: COPY.remove.question,
    // With a wall logo up, the walls keep it: the line says so (UI-SPEC item 26).
    line: shownWallLogo !== null ? COPY.remove.lineWallStays : COPY.remove.line,
    keep: COPY.remove.keep,
    confirm: COPY.remove.confirm,
    status: STATUS_TEXT,
  };
  const wallWords: BrandLogoRowWords = {
    upload: COPY.wallLogo.upload,
    replace: COPY.wallLogo.replace,
    remove: COPY.wallLogo.remove,
    question: COPY.wallRemove.question,
    // Says what the walls go back to: the paper logo, or Shaper Assistant's own (UI-SPEC item 25).
    line: shownLogo !== null ? COPY.wallRemove.lineToPaper : COPY.wallRemove.lineToOwn,
    keep: COPY.wallRemove.keep,
    confirm: COPY.wallRemove.confirm,
    status: WALL_STATUS_TEXT,
  };

  /* -- the tiles and the preview, redrawn from the drafts --------------------------------------------------- */
  const pressed: BrandLayout = stored.layout ?? preselectedLayout(shownLogo);
  const tiles = useMemo(
    () =>
      Object.fromEntries(
        LAYOUTS.map((layout) => [layout, brandPreviewPage(brandDraftInput(stored, drafts, { layout, logoBroken }), "").page]),
      ) as Record<BrandLayout, ReturnType<typeof brandPreviewPage>["page"]>,
    [stored, drafts, logoBroken],
  );
  const preview = useMemo(
    () => brandPreviewPage(brandDraftInput(stored, drafts, { logoBroken }), COPY.preview.spokenName),
    [stored, drafts, logoBroken],
  );
  const notes = brandPreviewNotes(preview.fit, shownLogo !== null, shownWallLogo !== null);

  const typedName = (drafts.name ?? stored.lines.name).trim();

  return (
    <>
      <div className={BLOCK_CLASS}>
        <div className={BLOCK_LABEL_CLASS}>{COPY.logo.label}</div>
        <BrandLogoRow
          kind="paper"
          logo={shownLogo}
          swatch={
            shownLogo === null ? (
              <div data-brand-logo-box="empty" className={EMPTY_SWATCH_CLASS}>
                {COPY.logo.empty}
              </div>
            ) : (
              <div data-brand-logo-box="stored" className={`${SWATCH_CLASS} bg-white`}>
                {/* eslint-disable-next-line @next/next/no-img-element -- a data URL from the account, never optimised */}
                <img
                  src={shownLogo.src}
                  alt={typedName.length > 0 ? typedName : COPY.logo.alt}
                  onError={markBroken}
                  className={LOGO_IMG_CLASS}
                />
              </div>
            )
          }
          caption={COPY.logo.paper}
          words={paperWords}
          setLogo={setBrandLogo}
          saveFailed={logoSaveFailed}
          clearSaveFailed={clearLogoSaveFailed}
          asking={asking === "paper"}
          onAsk={askPaper}
          onDone={doneAsking}
          onQuestionChange={forwardQuestion}
        />
        <BrandLogoRow
          kind="wall"
          logo={shownWallLogo}
          swatch={
            shownWallLogo !== null ? (
              <div data-brand-wall-logo-box="stored" className={`${SWATCH_CLASS} bg-(--surf-3d-room-wall)`}>
                {/* eslint-disable-next-line @next/next/no-img-element -- a data URL from the account, never optimised */}
                <img src={shownWallLogo.src} alt={COPY.wallLogo.alt} onError={markWallBroken} className={LOGO_IMG_CLASS} />
              </div>
            ) : shownLogo !== null ? (
              // No wall logo: the walls hang the paper logo, so the swatch shows it there, as 19-06 drew it.
              <div data-brand-wall-logo-box="paper" className={`${SWATCH_CLASS} bg-(--surf-3d-room-wall)`}>
                {/* eslint-disable-next-line @next/next/no-img-element -- the paper logo, a second look */}
                <img src={shownLogo.src} alt="" aria-hidden onError={markBroken} className={LOGO_IMG_CLASS} />
              </div>
            ) : (
              <div data-brand-wall-logo-box="empty" className={EMPTY_SWATCH_CLASS}>
                {COPY.logo.empty}
              </div>
            )
          }
          caption={COPY.logo.wall}
          words={wallWords}
          setLogo={setBrandWallLogo}
          saveFailed={wallLogoSaveFailed}
          clearSaveFailed={clearWallLogoSaveFailed}
          asking={asking === "wall"}
          onAsk={askWall}
          onDone={doneAsking}
          onQuestionChange={forwardQuestion}
          note={
            // D-28: what reads best on the dark walls, in every wall-logo state.
            <p className="basis-full text-xs text-surf-ink-muted" data-brand-wall-note>
              {COPY.wallLogo.hint}
            </p>
          }
        />
      </div>

      <div className="flex flex-col gap-3">
        {BRAND_LINE_KEYS.map((key) => {
          const field = COPY.fields[key];
          const behaviour = FIELD_INPUT[key];
          return (
            <label key={key} className="flex flex-col gap-1">
              <span className={BLOCK_LABEL_CLASS}>{field.label}</span>
              <Input
                type="text"
                data-brand-field={key}
                maxLength={BRAND_LINE_MAX[key]}
                inputMode={behaviour.inputMode}
                autoComplete={behaviour.autoComplete}
                autoCapitalize={behaviour.autoCapitalize}
                spellCheck={false}
                placeholder={field.placeholder}
                value={drafts[key] ?? stored.lines[key]}
                onChange={(event) => typeDraft(key, event.target.value)}
                onBlur={() => commit(key)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    commit(key);
                  }
                }}
                className="bg-surf-ground text-surf-ink"
              />
            </label>
          );
        })}
        {/* Code review WR-02: always in the page so a screen reader hears it; empty (and gives back its gap) until a save of
            the lines or the layout is declined or runs out of retries; the next change clears it. Warning ink, as the logo's. */}
        <p
          role="status"
          aria-live="polite"
          data-brand-lines-status={linesSaveFailed ? "save-failed" : ""}
          className="text-xs text-surf-warning-ink empty:-mt-3"
        >
          {linesSaveFailed ? COPY.linesStatus.saveFailed : null}
        </p>
        {/* D-27: the five lines are optional, and what fewer lines do; under Email or Website, above Layout. */}
        <p className="text-xs text-surf-ink-muted" data-brand-lines-note>
          {COPY.fieldsNote}
        </p>
      </div>

      <div className={BLOCK_CLASS}>
        <div className={BLOCK_LABEL_CLASS}>{COPY.layout.label}</div>
        <div role="group" aria-label={COPY.layout.label} className="grid grid-cols-2 gap-1.5">
          {LAYOUTS.map((layout) => {
            const isPressed = layout === pressed;
            return (
              <button
                key={layout}
                type="button"
                aria-pressed={isPressed}
                aria-label={COPY.layout[layout].spoken}
                data-brand-layout={layout}
                // Only a real change counts: tapping the layout already shown pressed stores nothing.
                onClick={() => {
                  if (layout !== pressed) setBrandLayout(layout);
                }}
                className="focus-ring-accent flex cursor-pointer flex-col items-stretch gap-1 rounded-md p-0 text-center coarse:min-h-11"
              >
                <span
                  aria-hidden
                  className={`relative block w-full overflow-hidden rounded-[4px] border border-surf-line-faint ${
                    isPressed ? "ring-2 ring-surf-accent-ink" : ""
                  }`}
                >
                  <SheetPageSvg page={tiles[layout]} pageIndex={BRAND_TILE_PAGE_INDEX[layout]} />
                  {isPressed && (
                    <span className="absolute top-0.5 right-0.5 flex size-3.5 items-center justify-center rounded-full bg-surf-accent text-surf-on-accent">
                      <CheckIcon className="size-2.5" strokeWidth={3} />
                    </span>
                  )}
                </span>
                <span className="block w-full text-[11px] leading-tight text-surf-ink">{COPY.layout[layout].name}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className={BLOCK_CLASS}>
        <div className={BLOCK_LABEL_CLASS}>{COPY.preview.label}</div>
        <div data-brand-preview className="overflow-hidden rounded-md border border-surf-line-faint">
          <SheetPageSvg page={preview.page} pageIndex={BRAND_PREVIEW_PAGE_INDEX} />
        </div>
        {notes.map((note) => (
          <p key={note.kind} className="text-xs text-surf-ink-muted" data-brand-note={note.kind}>
            {note.text}
          </p>
        ))}
      </div>
    </>
  );
}
