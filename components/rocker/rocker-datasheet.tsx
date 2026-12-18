"use client";

/**
 * The ROCKER screen's DATASHEET (D-07, Phase 11 D-16): five stations across, the board's numbers
 * down — the sheet a shaper holds beside a real foam blank, or takes to the supplier.
 *
 * Everything on it is read off the store's ONE side profile (`BoardSideProfile`, Pattern 5), the
 * same object the drawing, RAILS and VOLUME read, so the sheet can never disagree with them. Two
 * states:
 *
 * - NO BLANK (D-14, the hand-set fallback) — three rows. Width is read-only, derived from the drawn
 *   outline through `sampleOutline` (it belongs to the Template screen, D-07). Thickness is typed at
 *   all five stations. Rocker is typed at Nose Tip, Nose @ 12", Tail @ 12" and Tail Tip — the four
 *   hand-set stations, reversing quick task 260829-rda's read-only 12" cells — with Center a
 *   read-only 0, the flat the rocker is measured up from (Phase 4 D-06/D-07).
 * - A BLANK PICKED (D-16, Phase 12 D-06, Phase 14 D-12) — under the station header, four labelled
 *   blocks holding nine rows (3 + 3 + 2 + 1): BLANK — the blank's own printed Rocker, Thickness and
 *   Width at the catalogue's N0 · N12 · C · T12 · T0 stations, whatever the board's length or
 *   placement (quick 261003-n52, the founder's call 2026-10-03), read-only, from the board's own
 *   copy of the blank (never the blank table), with a dash where the catalogue prints no number
 *   (FOAM OFF below is still read under the board's own five stations); YOUR BOARD — the board's Rocker (read-only, the board's own curve,
 *   including the tip lift under Pin deck), Thickness (typed at Nose Tip, Center and Tail Tip — the
 *   values the sidebar writes — and read-only at the two 12" stations, whose fine-tune lives in the
 *   sidebar) and Width (read-only); FOAM OFF, split by surface — Deck (the skin, plus the tip
 *   thinning under Bottom, less a Deck fine-tune) and Bottom (the centre gap, plus the tip lift under
 *   Pin deck, less a Bottom fine-tune) — with a value below zero (the board pokes out of the blank on
 *   that surface) in warning ink; and THINNING STARTS — one read-only `From tip` row with where each
 *   tip's thinning starts, in from that tip, under the NOSE TIP and TAIL TIP columns (the middle three
 *   empty), read off the profile's resolved starts and never in warning ink. Under the table: the
 *   catalogue footnote, the Foam Off footnote, a dash footnote when any BLANK cell is a dash, and
 *   one line per catalogue flag on the blank, verbatim; and last, in both states, the makers'
 * catalogue note (moved from the sidebar, quick 261018-ejc).
 *
 * Typed cells are the app's one typed measurement control, `MeasureField`, in bare mode (D-12),
 * with its bounds taken from the matching slider's `measureSlider` range through `typedFieldBounds`
 * so a field and its slider can never disagree. Every number is formatted through
 * `measure-display.ts`: cells read bare, and in Metric the row label carries the unit
 * (`columnUnitSuffix`, D-10). The two station headers name their station through
 * `stationLabel(system)` — the honest `30.5 cm` conversion, never a hand-typed `30 cm`.
 *
 * On a phone the table scrolls sideways inside its box (Phase 9 D-04) and its label column is
 * sticky, so a row keeps its name mid-scroll (UI-SPEC §11); on a desktop nothing scrolls. Catalogue
 * text (vendor, name, flags) is rendered as React text only.
 */

import type { ReactNode } from "react";
import { MeasureField } from "@/components/design/measure-field";
import { useUnits } from "@/components/units-provider";
import { BLANK_CATALOG_NOTE } from "@/lib/blanks/vendors";
import type { BlankCatalogResult } from "@/lib/db/blanks";
import { formatThinningStartBare } from "@/lib/geometry/blank-reasons";
import { CATALOG_STATION_LABELS, type BoardSideProfile } from "@/lib/geometry/board-profile";
import { FOIL_THICKNESS_RANGE_IN, type FoilSpec, type FoilStationKey } from "@/lib/geometry/foil";
import {
  columnUnitSuffix,
  formatDimBare,
  formatMarkBare,
  measureSlider,
  stationLabel,
  typedFieldBounds,
} from "@/lib/geometry/measure-display";
import { sampleOutline, type OutlineGeometry } from "@/lib/geometry/outline";
import { ROCKER_LIFT_RANGE_IN, type FiveStationRocker } from "@/lib/geometry/rocker";
import { mm, type Mm, type UnitsSystem } from "@/lib/geometry/units";
import { blankDisplayLines, customPrintedStations, formatRockerNote, isNaturalSpec, rockerSpecOf } from "@/lib/geometry/custom-rocker";
import { BlankCatalogLink } from "./blank-catalog-link";
import { customRockerFootnote, customRockerRowLabel, naturalRockerRowLabel } from "@/lib/geometry/custom-rocker-text";

interface RockerDatasheetProps {
  /** The store's one side profile — every read-only number on the sheet comes from here. */
  profile: BoardSideProfile;
  /** The streamed catalogue — read by the footnote's Catalog Page link alone, and only for a blank copy saved
   * before the address column existed (quick 261114-vwo). */
  catalog: Promise<BlankCatalogResult>;
  /** The hand-set rocker (D-14) — what the fallback's typed Rocker row edits. */
  rocker: FiveStationRocker;
  foil: FoilSpec;
  outlineGeometry: OutlineGeometry;
  onChangeRocker: (patch: Partial<FiveStationRocker>) => void;
  onChangeFoil: (patch: Partial<FoilSpec>) => void;
}

/** Nose-to-tail reading order, matching the sidebar's thickness sliders and the UI spec's fixed
 * column headings. The two station names (`nose12`/`tail12`) are composed through
 * `stationLabel(system)` (D-03) rather than hand-typed, so the sidebar, this datasheet and the
 * viewer can never disagree about where the measuring station is. */
function datasheetStations(system: UnitsSystem): { key: FoilStationKey; name: string }[] {
  return [
    { key: "noseTip", name: "Nose Tip" },
    { key: "nose12", name: `Nose @ ${stationLabel(system)}` },
    { key: "center", name: "Center" },
    { key: "tail12", name: `Tail @ ${stationLabel(system)}` },
    { key: "tailTip", name: "Tail Tip" },
  ];
}

/** The label column: sticky on a sideways-scrolling phone so a row keeps its name (UI-SPEC §11),
 * painted in the panel colour so the scrolled cells pass beneath it. */
const LABEL_CELL = "sticky left-0 z-10 bg-surf-panel min-w-0 flex-[1.1]";
const READ_ONLY_CELL = "min-w-0 flex-1 text-right text-sm text-surf-ink-muted font-normal";

/** One table row: its label cell and one cell per station. `typed` rows keep the full-ink label,
 * read-only rows the muted one (`rocker-datasheet.tsx`'s existing treatment). */
function Row({
  label,
  typed,
  className = "border-b border-surf-line-faint",
  "data-datasheet-thinning": thinning,
  "data-datasheet-blank-row": blankRow,
  "data-datasheet-board-row": boardRow,
  "data-datasheet-foam-off": foamOff,
  children,
}: {
  label: string;
  typed: boolean;
  className?: string;
  /** Marks the THINNING STARTS row, for the browser tests. */
  "data-datasheet-thinning"?: boolean;
  /** Marks a BLANK row, for the browser tests (`customRocker`: a custom blank's rocker as ordered). */
  "data-datasheet-blank-row"?: "rocker" | "customRocker" | "thickness" | "width";
  /** Marks the YOUR BOARD Rocker row, for the browser tests. */
  "data-datasheet-board-row"?: "rocker";
  /** Marks a FOAM OFF row, for the browser tests. */
  "data-datasheet-foam-off"?: "deck" | "bottom";
  children: ReactNode;
}) {
  return (
    <div
      className={`flex items-center gap-2 py-1.5 ${className}`}
      data-datasheet-thinning={thinning || undefined}
      data-datasheet-blank-row={blankRow}
      data-datasheet-board-row={boardRow}
      data-datasheet-foam-off={foamOff}
    >
      <div className={`${LABEL_CELL} text-sm font-normal ${typed ? "text-surf-ink" : "text-surf-ink-muted"}`}>
        {label}
      </div>
      {children}
    </div>
  );
}

/** A group label spanning the table (`BLANK — …`, `YOUR BOARD`), sticky-left with the label column
 * and wrapping for a long blank name. */
function GroupLabel({ children }: { children: ReactNode }) {
  return (
    <div className="sticky left-0 z-10 bg-surf-panel w-fit max-w-full pt-2 pb-1 text-[10px] font-display text-surf-ink uppercase tracking-architectural font-extrabold">
      {children}
    </div>
  );
}

/**
 * The catalogue note's opening sentence, in three parts so the page number can be the link to the
 * maker's page (quick 261114-vwo): `From the {maker} catalog, page N.` for a printed blank, and
 * `From the {maker} catalog.` for one of the new blanks the catalogue has no page for (Phase 22,
 * D-13, `pdfPage` 0). Neither names a file or where the curve came from (D-17).
 */
export function catalogSourceLine(vendor: string, pdfPage: number): { lead: string; page: string | null; end: string } {
  if (pdfPage > 0) return { lead: `From the ${vendor} catalog, `, page: `page ${pdfPage}`, end: "." };
  return { lead: `From the ${vendor} catalog.`, page: null, end: "" };
}

export function RockerDatasheet({
  profile,
  catalog,
  rocker,
  foil,
  outlineGeometry,
  onChangeRocker,
  onChangeFoil,
}: RockerDatasheetProps) {
  const { system } = useUnits();
  const stations = datasheetStations(system);
  // The one definition of where the five stations sit — the profile's own, never re-derived.
  const stationMm = Object.fromEntries(profile.stations.map((p) => [p.key, p.station])) as Record<FoilStationKey, Mm>;
  const blank = profile.blank;
  // The rocker the blank was bent by (quick 261016-mkb) — the very spec the side profile was built
  // from, so the sheet can never name one rocker and tabulate another.
  const spec = blank ? rockerSpecOf(blank.onBlank.prepared) : undefined;
  const custom = !isNaturalSpec(spec);
  const ordered = blank && custom ? customPrintedStations(blank.record, spec) : null;
  const source = blank ? catalogSourceLine(blank.record.vendor, blank.record.pdfPage) : null;

  const markSuffix = columnUnitSuffix("mark", system);
  const dimSuffix = columnUnitSuffix("dim", system);

  /** A bare, read-only marks-family cell. */
  const markCell = (key: FoilStationKey, value: Mm) => (
    <div key={key} className={READ_ONLY_CELL}>
      {formatMarkBare(value, system)}
    </div>
  );

  /** A BLANK cell: the catalogue's own printed number, read-only. A null (the catalogue prints
   * nothing there) reads an em dash in the same muted ink — never a number from the curve. */
  const printedCell = (
    key: FoilStationKey,
    value: Mm | null,
    format: (value: Mm, system: UnitsSystem) => string,
  ) => (
    <div key={key} className={READ_ONLY_CELL}>
      {value === null ? "—" : format(value, system)}
    </div>
  );

  /** A FOAM OFF cell (Deck or Bottom): a bare, read-only mark. A value that prints as zero reads as
   * zero, never as a warning "-0"; one below zero (the board would poke out of the blank on that
   * surface) reads in warning ink with its minus sign. */
  const foamOffCell = (key: FoilStationKey, value: Mm) => {
    const printed = formatMarkBare(value, system);
    const isZero = /^-?0"?$/.test(printed);
    const pokesOut = value < 0 && !isZero;
    return (
      <div
        key={key}
        className={`min-w-0 flex-1 text-right text-sm font-normal ${pokesOut ? "text-surf-warning-ink" : "text-surf-ink-muted"}`}
      >
        {isZero ? formatMarkBare(mm(0), system) : printed}
      </div>
    );
  };

  /** A typed marks-family cell: bare `MeasureField`, bounded by its matching slider's range. */
  const typedMarkCell = (
    key: FoilStationKey,
    value: Mm,
    rangeIn: { min: number; max: number; step: number },
    label: string,
    onCommit: (next: Mm) => void,
  ) => {
    const bounds = typedFieldBounds(measureSlider(value, rangeIn, rangeIn.step, 1, system), "mark", system);
    return (
      <div key={key} className="flex min-w-0 flex-1 justify-end">
        <MeasureField
          value={value}
          onCommit={onCommit}
          label={label}
          family="mark"
          min={bounds.min}
          max={bounds.max}
          system={system}
          bare
        />
      </div>
    );
  };

  /** The board's width at each station — read-only, from the drawn outline (D-07). */
  const widthRow = (
    <Row label={`Width${dimSuffix}`} typed={false}>
      {stations.map((s) => (
        <div key={s.key} className={READ_ONLY_CELL}>
          {formatDimBare(mm(sampleOutline(outlineGeometry, stationMm[s.key]) * 2), system)}
        </div>
      ))}
    </Row>
  );

  const header = (
    <div className="mb-2 flex gap-2 border-b-2 border-surf-line-faint pb-2">
      <div className={LABEL_CELL} />
      {stations.map((s) => (
        <div
          key={s.key}
          className="min-w-0 flex-1 text-right text-[10px] font-display text-surf-ink uppercase tracking-architectural font-extrabold"
        >
          {s.name}
        </div>
      ))}
    </div>
  );

  const flagged = blank ? blank.record.stations.filter((station) => station.flag !== null) : [];
  // Any of the 15 BLANK cells the catalogue leaves empty reads a dash, and the footnote says so.
  const hasDash = blank
    ? Object.values(blank.printed).some((p) => p.rocker === null || p.thickness === null || p.width === null)
    : false;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-3">
      <div className="text-sm text-surf-ink-muted font-normal">
        {blank
          ? "Your blank's own numbers, as its catalog prints them, then your board's at its five stations — take it to the supplier."
          : "Your board's own blank datasheet — hold it beside a real foam blank when you order."}
      </div>
      {/* D-04: the box scrolls sideways on a narrow phone instead of re-stacking a single column
          per row, keeping every column. The trailing fade (24px, toward --surf-panel — the card
          this datasheet always sits inside, per TabbedPanel) is the "there's more, keep going"
          hint. Constant, not scroll-position-driven: on a fixed, five-station table the box
          either scrolls or it doesn't per viewport. The table ends in 24px of empty room the
          same width as the fade, so the fade lands on that room and never dims the TAIL TIP
          column — on a computer, where nothing scrolls, and on a phone scrolled to the end —
          while mid-scroll it still covers whatever runs on past the edge (fast task, 2026-10-03).
          The minimum width grew by the same 24px, so a phone's columns keep their 540px. `shrink-0`:
          the sheet is a scrolling column, and a scroller as a flex child may otherwise be squeezed to
          nothing when the content under it (the catalogue note, quick 261018-ejc) makes the column
          overflow — the column scrolls instead. */}
      <div className="shrink-0 overflow-x-auto [mask-image:linear-gradient(to_right,black_calc(100%-24px),transparent)]">
        <div className="min-w-[564px] pr-[24px]">
          {header}

          {blank ? (
            <>
              <GroupLabel>
                <span data-datasheet-blank-name className="block">
                  {`BLANK — ${blank.record.vendor} ${blank.record.name}`.toUpperCase()}
                  {/* Which stations the rows are, in the catalogue's own spelling — not capitalised. */}
                  <span className="normal-case">{` (catalog's ${stations.map((s) => CATALOG_STATION_LABELS[s.key]).join(" · ")})`}</span>
                </span>
                {/* The blank's rocker on its own line (quick 261016-mkb, D-02): `Natural`, or the note
                    as ordered — the maker's order code, never uppercased, in inches in both systems. */}
                <span data-datasheet-blank-rocker className="block normal-case tracking-normal font-bold">
                  {blankDisplayLines(blank.record, spec)[1]}
                </span>
              </GroupLabel>
              {ordered ? (
                <>
                  {/* A custom blank (D-03): the catalogue's printed rocker, then the rocker as ordered
                      — printed plus the bend, tips exact — the adjustment written once, on the name line. */}
                  <Row label={naturalRockerRowLabel(system)} typed={false} data-datasheet-blank-row="rocker">
                    {stations.map((s) => printedCell(s.key, blank.printed[s.key].rocker, formatMarkBare))}
                  </Row>
                  <Row label={customRockerRowLabel(system)} typed={false} data-datasheet-blank-row="customRocker">
                    {stations.map((s) => printedCell(s.key, ordered[s.key].rocker, formatMarkBare))}
                  </Row>
                </>
              ) : (
                <Row label={`Rocker${markSuffix}`} typed={false} data-datasheet-blank-row="rocker">
                  {stations.map((s) => printedCell(s.key, blank.printed[s.key].rocker, formatMarkBare))}
                </Row>
              )}
              <Row label={`Thickness${markSuffix}`} typed={false} data-datasheet-blank-row="thickness">
                {stations.map((s) => printedCell(s.key, blank.printed[s.key].thickness, formatMarkBare))}
              </Row>
              <Row label={`Width${dimSuffix}`} typed={false} data-datasheet-blank-row="width">
                {stations.map((s) => printedCell(s.key, blank.printed[s.key].width, formatDimBare))}
              </Row>

              <GroupLabel>YOUR BOARD</GroupLabel>
              <Row label={`Rocker${markSuffix}`} typed={false} data-datasheet-board-row="rocker">
                {stations.map((s) => markCell(s.key, profile.stationRocker[s.key]))}
              </Row>
              {/* Thickness: the centre and the two tips are the board's own stored values, typed
                  here exactly as the sidebar sets them; the 12" stations are the thickness cut
                  from the blank (its thickness less the Deck Skin and the centre gap) plus any
                  fine-tune, read-only (the fine-tune lives in the sidebar). */}
              <Row label={`Thickness${markSuffix}`} typed>
                {stations.map((s) =>
                  s.key === "nose12" || s.key === "tail12"
                    ? markCell(s.key, profile.effectiveFoil[s.key])
                    : typedMarkCell(s.key, foil[s.key], FOIL_THICKNESS_RANGE_IN, `Thickness — ${s.name}`, (next) =>
                        onChangeFoil({ [s.key]: next }),
                      ),
                )}
              </Row>
              {widthRow}

              {/* D-06: the foam to come off, split by surface. The blank's own rocker stays in its
                  block above and the board's in YOUR BOARD, so the sheet a shaper takes to the
                  supplier reads the blank, the board and the cut between them side by side. The
                  FOAM OFF label does the separating job the old single row's heavier rule did. */}
              <GroupLabel>FOAM OFF</GroupLabel>
              <Row label={`Deck${markSuffix}`} typed={false} data-datasheet-foam-off="deck">
                {stations.map((s) => foamOffCell(s.key, blank.foamOffDeck[s.key]))}
              </Row>
              <Row label={`Bottom${markSuffix}`} typed={false} data-datasheet-foam-off="bottom">
                {stations.map((s) => foamOffCell(s.key, blank.foamOffBottom[s.key]))}
              </Row>

              {/* Phase 14 D-12: where each tip's thinning starts, in from that tip, under its own
                  tip's column so it sits beside the tip thickness it belongs to. Always the
                  profile's resolved start (Automatic's, or the hand-set one pulled inside the
                  slider's reach), never warning ink: a start is a setting. The table's last row,
                  so it drops the bottom rule. */}
              <GroupLabel>THINNING STARTS</GroupLabel>
              <Row label={`From tip${dimSuffix}`} typed={false} className="" data-datasheet-thinning>
                {stations.map((s) => (
                  <div key={s.key} className={READ_ONLY_CELL}>
                    {s.key === "noseTip"
                      ? formatThinningStartBare(blank.tips.nose.fromTip, system)
                      : s.key === "tailTip"
                        ? formatThinningStartBare(blank.tips.tail.fromTip, system)
                        : ""}
                  </div>
                ))}
              </Row>
            </>
          ) : (
            <>
              {widthRow}

              {/* Thickness — typed at all five stations (D-06/D-12). */}
              <Row label={`Thickness${markSuffix}`} typed>
                {stations.map((s) =>
                  typedMarkCell(s.key, foil[s.key], FOIL_THICKNESS_RANGE_IN, `Thickness — ${s.name}`, (next) =>
                    onChangeFoil({ [s.key]: next }),
                  ),
                )}
              </Row>

              {/* Rocker — typed at the four hand-set stations (D-14); the centre is the flat the
                  rocker is measured up from, always a read-only 0. */}
              <Row label={`Rocker${markSuffix}`} typed className="">
                {stations.map((s) =>
                  s.key === "center"
                    ? markCell(s.key, mm(0))
                    : typedMarkCell(s.key, rocker[s.key], ROCKER_LIFT_RANGE_IN, `Rocker — ${s.name}`, (next) =>
                        onChangeRocker({ [s.key]: next }),
                      ),
                )}
              </Row>
            </>
          )}
        </div>
      </div>

      {blank && source && (
        <div className="flex flex-col gap-1 text-xs text-surf-ink-muted font-normal">
          {/* The page number is the link to the maker's own page for the blank (quick 261114-vwo, the founder's
              ruling of 2026-11-14), in a new tab; where the maker has none the number prints plain, as it always did. */}
          <p data-datasheet-catalog-note>
            {source.lead}
            {source.page !== null && (
              <BlankCatalogLink record={blank.record} catalog={catalog} look="inline">
                {source.page}
              </BlankCatalogLink>
            )}
            {`${source.end} Station names are the catalog's own — N0 and T0 are the nose and tail tips, N12 and T12 are 12 inches in from them, and C is the center.`}
          </p>
          <p data-datasheet-foam-off-note>
            {
              "The Foam Off rows are read off the blank right under your board's own five stations, so when your board is shorter than its blank or slid along it, they aren't simply the Blank numbers less Your Board's."
            }
          </p>
          {/* The blank as ordered names the rocker the bend is on — `HG9 -1/4"N18"` — exactly as the rocker
              line above does (quick 261218-gxm); on a US Blanks board the words are unchanged. */}
          {custom && (
            <p data-datasheet-custom-rocker-note>
              {customRockerFootnote(blank ? blankDisplayLines(blank.record, spec)[1] : formatRockerNote(spec))}
            </p>
          )}
          {hasDash && (
            <p data-datasheet-dash-note>{"A dash (—) means the catalog prints no number there."}</p>
          )}
          {flagged.map((station, index) => (
            <p key={`${index}-${station.label}`}>{`At ${station.label}: ${station.flag}`}</p>
          ))}
        </div>
      )}

      {/* The makers' catalogue note, last in both states (quick 261018-ejc; moved from the sidebar). */}
      <p data-blank-catalog-note className="text-[11px] leading-snug text-surf-ink-muted">
        {BLANK_CATALOG_NOTE}
      </p>
    </div>
  );
}
