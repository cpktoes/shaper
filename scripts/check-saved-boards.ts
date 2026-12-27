/**
 * CHECKS EVERY SAVED BOARD STILL OPENS — a read-only proof for Phase 12 (SPEC R9, D-07, D-14) that
 * the new way of cutting a board from its blank leaves every board a shaper has already saved intact:
 *
 * - every saved board parses (`parseSnapshot`, the same read the rack and every screen use) and its
 *   rack numbers — length, width, centre thickness, litres — can be worked out (`summarizeDesign`);
 * - every board saved under Phase 11 with a blank reopens with the five station thicknesses Phase 11
 *   showed: tail tip, tail 12", centre, nose 12" and nose tip. Phase 11's numbers are computed here
 *   from the STORED board — its tips and centre as saved, its two 12" values from Phase 11's own
 *   formula (`phase11TwelveInch`, pinned to tag v1.3 by a golden file) — never typed in, and the
 *   carried-over board's five are read off `buildBoardProfile`, the one side profile every screen
 *   reads. They must print identically in BOTH systems (Imperial 1/16", Metric whole mm).
 *
 * It also reports, for information only, how many carried boards no longer fit where they sit in
 * their blank under the new cut. The founder accepted that (D-14): such a board opens flagged
 * "doesn't fit" with the fix offered on ROCKER, and nothing about it fails this check.
 *
 * It writes nothing — one select, nothing else. A board is only re-stored in the new shape when the
 * shaper next saves, renames or duplicates it, and then with the same five numbers. It prints
 * exactly three lines:
 *   saved boards: N (v1 a, v2 b, v3 c, v4 d, v5 e); open: k of N
 *   Phase 11 boards with a blank: m; five station thicknesses kept: j of m
 *   carried boards that no longer fit where they sit: f of m
 * and exits 1 when a board does not open (k < N) or a Phase 11 board's five numbers moved (j < m),
 * printing only the failing boards' row ids. Never a snapshot, a board name, a user id or the
 * connection string. When the check itself fails (the database can't be reached, say) it prints one
 * fixed sentence with the error's kind and code only — never the driver's message, which can name
 * the database host — unless `--verbose` is added to the command, which appends that message for
 * debugging.
 *
 * `--thin-tips` (Phase 13 item 4, read-only, counts only): one more line after the usual three —
 *   saved boards with a thickness under {floor}: k of N (a tip under it: t)
 * {floor} is the fit check's own floor (`MIN_FOIL_THICKNESS_MM`, formatted). N is every board that
 * opens; k counts a board any of whose five stored foil values sits under the floor; t counts, of
 * those, the ones whose nose or tail tip does. Never changes the exit code.
 *
 * `--rack-report` (Phase 15 D-13, read-only, counts and board ids only): the founder's check before
 * the Board Rack goes live that the rack can draw every board saved on the site. Every account's
 * boards are run through exactly what the home page runs for that shaper (`rackReport` in
 * lib/models/rack-report.ts: `rackModelsAndDrops`, its parse and its rack picture), with the
 * shaper's own Tip Style for a rack holding a Phase 11 board — read from their account and resolved
 * by the page's own rule (`carryOverTipStyle`; code review IN-06). The one input the page has that
 * this cannot is the shaper's browser cookie, so a Tip Style picked signed out and never saved to the
 * account reads as the account has it. Three more lines are printed:
 *   saved boards: N; the rack can draw: k of N
 *   accounts with saved boards: A; boards per account: n1, n2, ...
 *   boards the rack would leave out: <ids>        (or: none)
 * and, only when an account's Tip Style could not be read (the page then falls back the same way):
 *   Tip Styles that could not be read (Pin deck used): n
 * The boards-per-account counts are sorted from most to fewest and carry no ids: the owner column is
 * read only to group and count, and is never printed. It never prints a board name, a snapshot, a user id or
 * the connection string, and the rack's own per-board log is silenced. It exits 1 only when a board
 * that opens in the check above is left out by the rack — a board that already does not open is
 * that check's failure, not this one's.
 *
 * `--hard-edge-report` (Phase 16 D-20/D-30, the 14 D-18 report rule; read-only, board ids, settings and
 * litres only): the founder's check before the hard edge's blend goes live that every saved board's litres
 * move as the blend says. For each board with a hard-edged tail it prints the board's Hard Edge Blends From
 * and Ends At as it reads them (in inches, `(default)` where it stores none of its own), then the litres
 * before (the old switch, `HARD_EDGE_SWITCH`) and after (the live blend), worked out in
 * lib/models/hard-edge-report.ts (`hardEdgeReportLines`):
 *   hard-edge report: N saved boards; k open[, d did not open]; h with a hard-edged tail
 *   <id>: blends from <from> · ends at <to> — <before> → <after> L (<move>)   one per hard-edged board,
 *                                                                              the largest move first
 *   largest move: <id>, <move> L                                              (or: largest move: none)
 * A board that does not open is counted, never printed with data. It never prints a board name, a
 * snapshot, a user id or the connection string, and it never changes the exit code.
 *
 * `--rail-character-report` (Phase 16 D-32, the 14 D-18 report rule; read-only, board ids, settings and
 * litres only): the founder's check before go-live 2 of how far the whole rail's fade alone moves every saved board
 * — go-live 1 faded only the tail's hard edge; D-32 fades the tail's whole rail into the centre's between Tail Rail
 * Blends From and Ends At, and the centre's into the nose's on its own. For each board whose tail differs from its
 * centre in more than the Hard Edge, or whose nose differs at all, it prints what differs on each side in RAILS' own
 * words, the tail's two settings as the board reads them (in inches, `(default)` where it stores none of its own), then
 * the litres before (go-live 1's rule, `HARD_EDGE_FADE`) and with that fade alone (`RAIL_CHARACTER_FADE`, not the live
 * rule: --surface-report has what a board will read), worked out in lib/models/rail-character-report.ts
 * (`railCharacterReportLines`):
 *   rail-character report: N saved boards; k open[, d did not open]; m whose tail or nose rail differs from the centre's
 *   <id>: tail <differences> · blends from <from> · ends at <to>; nose <differences> — <before> → <after> L (<move>)
 *                                                                              one per such board, the largest move first
 *   largest move: <id>, <move> L                                              (or: largest move: none)
 *   each line is the whole rail's fade alone: …                               (one closing line saying what the figures are)
 * A board that does not open is counted, never printed with data. It only reads; it never prints a board name,
 * a snapshot, a user id or the connection string, and it never changes the exit code.
 *
 * `--surface-report` (Phase 16 D-33 to D-38, the 14 D-18 report rule; read-only, board ids, wing counts, tail kinds
 * and litres only): the founder's check before go-live 2 of what every saved board will read. It covers every
 * board, because the tail's roll reaches them all, where --rail-character-report lists only the boards the whole
 * rail's fade reaches. For each board it prints the wing count and tail kind, the litres the site reads today
 * (`HARD_EDGE_FADE`) and will read (the live rule), the whole move, and this plan's share of it (against
 * `RAIL_CHARACTER_FADE`), worked out in lib/models/surface-report.ts (`surfaceReportLines`):
 *   surface report: N saved boards; k open[, d did not open]; m whose litres move
 *   <id>: <no wings | 1 wing | 2 wings> · <tail kind> tail — <before> → <after> L (<move>, this plan <share>)
 *                                                                              one per such board, the largest move first
 *   largest move: <id>, <move> L                                              (or: largest move: none)
 * A board that does not open is counted, never printed with data. It only reads; it never prints a board name,
 * a snapshot, a user id or the connection string, and it never changes the exit code.
 *
 * `--tail-blend-report` (quick 261113-psx, the 14 D-18 report rule; read-only, board ids, settings and litres only): the
 * founder's check, before the new tail-rail default goes live, of which saved boards' litres it moves. A board that
 * says nothing now reads Tail Rail Blends From = 12" and Tail Rail Ends At = the top of its slider (the board's centre),
 * where it read 18" and L/6 + 18"; a board that moved the sliders keeps its own figures. For each board whose litres
 * move it prints the two settings before and after (in inches, `(default)` where it stores none of its own) and the
 * litres before (the board with the old pair stored, `withD30TailRailBlend`) and after (the board as stored), worked out
 * in lib/models/tail-blend-report.ts (`tailBlendReportLines`):
 *   tail-blend report: N saved boards; k open[, d did not open]; m whose litres move
 *   <id>: blends from <before> → <after> · ends at <before> → <after> — <before> → <after> L (<move>)
 *                                                                              one per such board, the largest move first
 *   largest move: <id>, <move> L                                              (or: largest move: none)
 * A board that does not open is counted, never printed with data. It only reads (one select); it never prints a board
 * name, a snapshot, a user id or the connection string, and it never changes the exit code.
 *
 * `--bottom-report` (Phase 17 D-24; read-only, board ids and litres only): the founder's check, before BOTTOM's
 * saving ships, that nothing a shaper has saved changes when it does. For every saved board it says that the board
 * opens, whether it has a bottom cut (none can before the page that makes them is live), and its litres beside the
 * litres the site reads today — the same board with its bottom left out, which is what the deployed reader does.
 * Worked out in lib/models/bottom-report.ts (`bottomReportLines`):
 *   bottom report: N saved boards; k open[, d did not open]; c with a cut; m whose litres differ from today's
 *   <id>: opens · no cut — <litres> L (same as today)                         one per saved board, in the order read
 *   <id>: opens · has a cut — <litres> L (today <litres> L, <move>)
 *   <id>: did not open
 *   every saved board opens flat, with the litres it reads today: yes         (or: no — N to look at)
 * It only reads; it never prints a board name, a snapshot, a user id or the connection string, and it never
 * changes the exit code.
 *
 * `--belly-rail-report` (quick 261226-skr D-04, the 14 D-18 report rule; read-only, short board ids, cuts, settings and
 * litres only): the founder's check, before the new rule goes live, of which saved boards' litres it moves. A belly, a vee,
 * the Tri-Plane or a nose concave's Rail Roll under a Symmetrical rail now takes its foam off once, where it came off with
 * the rail's own roll cut on top. For each board with both it prints the cuts that lift, with their depths, which of its
 * rails are Symmetrical, and the litres before (`LIFTS_ADDED_FADE`) and after (the live rule), worked out in
 * lib/models/belly-rail-report.ts (`bellyRailReportLines`):
 *   belly-rail report: N saved boards; k open[, d could not be checked]; b with a cut that lifts a Symmetrical rail; m whose litres move
 *   <short id>: <cuts> · Symmetrical: <rails> — <before> → <after> L (<move>)  one per such board, the largest move first
 *   largest move: <short id>, <move> L                                         (or: largest move: none)
 *   <short id>: …                              one per board that moved and should not have, or read under one rule only
 *   and last: boards that moved but should not have: 0 — every saved board was checked
 *         or: STOP — … (anything that starts with STOP: stop the go-live; the script also exits 1)
 * It is printed after the lines every run prints, so that last line is the last thing on the screen. It only reads (one
 * select); it never prints a board name, a snapshot, a user id or the connection string. What the count proves is said in
 * lib/models/belly-rail-report.ts.
 *
 * Commands (D-20: nothing in package.json — no npm script, no dependency; `--no-install` means npx
 * can only ever run the tsx already in node_modules, never download one):
 *
 *   development, from the main checkout (reads .env.local — the Neon development branch):
 *     npx --no-install tsx scripts/check-saved-boards.ts
 *     npx --no-install tsx scripts/check-saved-boards.ts --thin-tips
 *   development, from a worktree (names the main checkout's env file):
 *     CHECK_ENV_FILE=/Users/kontoes/Code/shaper/.env.local npx --no-install tsx scripts/check-saved-boards.ts
 *   production — the founder only (plan 12-10). The production env is pulled to a temporary file and
 *   deleted on exit:
 *     bash -c 'trap "rm -f .env.production.pull" EXIT; npx vercel env pull --yes --environment=production .env.production.pull && CHECK_ENV_FILE=.env.production.pull npx --no-install tsx scripts/check-saved-boards.ts --thin-tips'
 *   production, the rack report — the founder only (plan 15-13), the same temporary-file recipe:
 *     bash -c 'trap "rm -f .env.production.pull" EXIT; npx vercel env pull --yes --environment=production .env.production.pull && CHECK_ENV_FILE=.env.production.pull npx --no-install tsx scripts/check-saved-boards.ts --rack-report'
 *   production, the hard-edge report — the founder only (Phase 16's go-live), the same temporary-file recipe:
 *     bash -c 'trap "rm -f .env.production.pull" EXIT; npx vercel env pull --yes --environment=production .env.production.pull && CHECK_ENV_FILE=.env.production.pull npx --no-install tsx scripts/check-saved-boards.ts --hard-edge-report'
 *   production, the rail-character report — the founder only (go-live 2, plan 16-13), in the form his terminal
 *   accepts (Phase 14's go-lives found the `trap` form refused); the `; rm -f` ending deletes the pulled file
 *   whether or not the report succeeds:
 *     npx vercel env pull --yes --environment=production .env.production.pull && CHECK_ENV_FILE=.env.production.pull npx --no-install tsx scripts/check-saved-boards.ts --rail-character-report; rm -f .env.production.pull
 *   production, the surface report — the founder only (go-live 2, plan 16-13), the same form:
 *     npx vercel env pull --yes --environment=production .env.production.pull && CHECK_ENV_FILE=.env.production.pull npx --no-install tsx scripts/check-saved-boards.ts --surface-report; rm -f .env.production.pull
 *   production, the bottom report — the founder only (Phase 17's go-live, plan 17-12), the same form:
 *     npx vercel env pull --yes --environment=production .env.production.pull && CHECK_ENV_FILE=.env.production.pull npx --no-install tsx scripts/check-saved-boards.ts --bottom-report; rm -f .env.production.pull
 *   development, the bottom report: either development command above with ` --bottom-report` added.
 *   production, the tail-blend report — the founder only (quick 261113-psx), the same form as the surface report:
 *     npx vercel env pull --yes --environment=production .env.production.pull && CHECK_ENV_FILE=.env.production.pull npx --no-install tsx scripts/check-saved-boards.ts --tail-blend-report; rm -f .env.production.pull
 *   development, the tail-blend report: either development command above with ` --tail-blend-report` added.
 *   production, the belly-rail report — the founder only (quick 261226-skr), with the connection file he writes by hand
 *   for this one command (CLAUDE.md, Database) and deletes afterwards:
 *     CHECK_ENV_FILE=<file> npx --no-install tsx scripts/check-saved-boards.ts --belly-rail-report
 *   development, the belly-rail report: `npx --no-install vercel env run --` in front of
 *     npx --no-install tsx scripts/check-saved-boards.ts --belly-rail-report
 *
 * Which env file is read is controlled by `CHECK_ENV_FILE` (default `.env.local`, resolved from the
 * current directory), exactly as scripts/check-preference-columns.ts: when the file exists, any
 * DATABASE_URL / DATABASE_URL_UNPOOLED already in the shell is dropped first, because
 * `process.loadEnvFile` never overwrites a variable that already exists. The database client reads
 * DATABASE_URL the moment it loads, so it is imported only after the env file is loaded.
 */

import { existsSync } from "node:fs";
import path from "node:path";

async function main(): Promise<void> {
  const envFile = path.resolve(process.cwd(), process.env.CHECK_ENV_FILE ?? ".env.local");
  if (existsSync(envFile)) {
    delete process.env.DATABASE_URL;
    delete process.env.DATABASE_URL_UNPOOLED;
    process.loadEnvFile(envFile);
  } else if (process.env.CHECK_ENV_FILE) {
    throw new Error(`CHECK_ENV_FILE names ${process.env.CHECK_ENV_FILE}, which does not exist`);
  }
  if (!process.env.DATABASE_URL) {
    throw new Error(
      "no DATABASE_URL — run this from the project folder that holds .env.local, or set CHECK_ENV_FILE",
    );
  }

  // Relative imports on purpose: the script always uses the lib/ files that sit next to it. The
  // database client is imported only now, after the env file is loaded.
  const { db } = await import("../lib/db/client");
  const { models } = await import("../lib/db/schema");
  const { designSnapshotSchema, hasPhase11Blank, parseSnapshot } = await import("../lib/models/design-snapshot");
  const { summarizeDesign } = await import("../lib/geometry/design");
  const { buildBoardProfile } = await import("../lib/geometry/board-profile");
  const {
    clampPlacement,
    FIT_EPSILON_MM,
    MIN_FOIL_THICKNESS_MM,
    nearestFittingPlacement,
    thinningStartsOf,
  } = await import("../lib/geometry/blank-fit");
  // The board's own blank, bent by any rocker it ordered (quick 261016-mkb) — the one helper.
  const { prepareBoardBlank } = await import("../lib/geometry/custom-rocker");
  const { phase11TwelveInch } = await import("../lib/geometry/phase11-foil");
  const { buildOutline, sampleOutline } = await import("../lib/geometry/outline");
  const { formatMark } = await import("../lib/geometry/measure-display");
  const { mm, UNITS_SYSTEMS } = await import("../lib/geometry/units");
  const { DEFAULT_FIT_DEFAULTS, carryOverTipStyle, toFitSettings } = await import("../lib/fit-defaults-preference");
  const { readFitDefaultsPreference } = await import("../lib/db/queries");
  const { accountsNeedingTipStyle, rackReport } = await import("../lib/models/rack-report");
  const { hardEdgeReportLines } = await import("../lib/models/hard-edge-report");
  type HardEdgeReportRow = import("../lib/models/hard-edge-report").HardEdgeReportRow;
  const { railCharacterReportLines } = await import("../lib/models/rail-character-report");
  const { surfaceReportLines } = await import("../lib/models/surface-report");
  const { tailBlendReportLines } = await import("../lib/models/tail-blend-report");
  const { bottomReportLines } = await import("../lib/models/bottom-report");
  const { bellyRailReportLines, bellyRailReportStops } = await import("../lib/models/belly-rail-report");

  type Mm = import("../lib/geometry/units").Mm;
  type TipStyle = import("../lib/geometry/blank").TipStyle;
  type FitDefaultsPreference = import("../lib/fit-defaults-preference").FitDefaultsPreference;
  type FoilStationKey = import("../lib/geometry/foil").FoilStationKey;
  type BoardBlank = import("../lib/geometry/blank").BoardBlank;

  const STATION_KEYS: readonly FoilStationKey[] = ["tailTip", "tail12", "center", "nose12", "noseTip"];
  const fitSettings = toFitSettings(DEFAULT_FIT_DEFAULTS);
  const thinTipsFlag = process.argv.includes("--thin-tips");
  const rackReportFlag = process.argv.includes("--rack-report");
  const hardEdgeReportFlag = process.argv.includes("--hard-edge-report");
  const railCharacterReportFlag = process.argv.includes("--rail-character-report");
  const surfaceReportFlag = process.argv.includes("--surface-report");
  const tailBlendReportFlag = process.argv.includes("--tail-blend-report");
  const bottomReportFlag = process.argv.includes("--bottom-report");
  const bellyRailReportFlag = process.argv.includes("--belly-rail-report");
  const floor = MIN_FOIL_THICKNESS_MM - FIT_EPSILON_MM;

  // Read-only: one select of every saved board's id, owner and snapshot, nothing else. The owner
  // column is read only so `--rack-report` can count boards per account; it is never printed.
  const rows = await db.select({ id: models.id, clerkUserId: models.clerkUserId, snapshot: models.snapshot })
    .from(models);

  const versions = new Map<number, number>();
  let opened = 0;
  let thinBoards = 0;
  let thinTipBoards = 0;
  const notOpened: string[] = [];
  let phase11Boards = 0;
  let kept = 0;
  const moved: string[] = [];
  let noLongerFits = 0;
  // --hard-edge-report (Phase 16 D-20), --rail-character-report (D-32), --surface-report (D-33, D-34), --tail-blend-report (quick 261113-psx) and --belly-rail-report (quick 261226-skr): each board's id and its opened fields
  // (null when it did not open) — the one collection both reports read.
  const hardEdgeRows: HardEdgeReportRow[] = [];

  for (const row of rows) {
    const version = (row.snapshot as { version?: unknown } | null)?.version;
    if (typeof version === "number") versions.set(version, (versions.get(version) ?? 0) + 1);
    const phase11 = hasPhase11Blank(row.snapshot);
    if (phase11) phase11Boards++;

    let parsed: ReturnType<typeof parseSnapshot>;
    try {
      // Pin deck (no Tip Style passed): the Tip Style never moves any of the five thicknesses —
      // design-snapshot.test.ts proves it on every Phase 11 golden case — so one style checks both.
      parsed = parseSnapshot(row.snapshot);
      summarizeDesign(parsed);
      opened++;
    } catch {
      notOpened.push(row.id);
      if (phase11) moved.push(row.id);
      hardEdgeRows.push({ id: row.id, fields: null });
      continue;
    }
    hardEdgeRows.push({ id: row.id, fields: parsed });

    // --thin-tips (Phase 13 item 4): counts only, never affects the exit code.
    if (STATION_KEYS.some((key) => parsed.foil[key] < floor)) {
      thinBoards++;
      if (parsed.foil.noseTip < floor || parsed.foil.tailTip < floor) thinTipBoards++;
    }

    if (!phase11) continue;

    try {
      const carried = parsed.blank;
      // The blank exactly as it was stored — its two fine-tunes are the Phase 11 ones.
      const stored = designSnapshotSchema.parse(row.snapshot).design.blank as BoardBlank | null | undefined;
      if (!carried || !stored) {
        // The blank was dropped on open (a board length outside the app's range, WR-05), so the
        // board opens hand-set — its Phase 11 thicknesses are not what it shows.
        moved.push(row.id);
        continue;
      }
      const length = parsed.outline.length;
      const { foil } = parsed;
      const prepared = prepareBoardBlank(carried);

      // What Phase 11 showed at the five stations, worked out from the stored board.
      const phase11Board = {
        length,
        centerThickness: foil.center,
        noseTip: foil.noseTip,
        tailTip: foil.tailTip,
        nose12Offset: mm(stored.nose12Offset),
        tail12Offset: mm(stored.tail12Offset),
      };
      const before: Record<FoilStationKey, Mm> = {
        tailTip: foil.tailTip,
        tail12: phase11TwelveInch(prepared, phase11Board, carried.placement, "tail12"),
        center: foil.center,
        nose12: phase11TwelveInch(prepared, phase11Board, carried.placement, "nose12"),
        noseTip: foil.noseTip,
      };

      // What the carried-over board shows, its cut passed explicitly.
      const profile = buildBoardProfile({
        length,
        rocker: parsed.rocker,
        foil,
        blank: {
          prepared,
          placement: carried.placement,
          nose12Offset: carried.nose12Offset,
          tail12Offset: carried.tail12Offset,
          deckSkin: carried.deckSkin,
          tipStyle: carried.tipStyle,
          fineTuneSurface: carried.fineTuneSurface,
          ...thinningStartsOf(carried),
        },
      });

      const same = STATION_KEYS.every((key) =>
        UNITS_SYSTEMS.every(
          (system) => formatMark(profile.effectiveFoil[key], system) === formatMark(before[key], system),
        ),
      );
      if (same) kept++;
      else moved.push(row.id);

      // Informational (D-14 accepts it): does the carried board still fit where it sits?
      const outlineGeometry = buildOutline(parsed.outline);
      const ctx = {
        board: {
          length,
          centerThickness: foil.center,
          noseTip: foil.noseTip,
          tailTip: foil.tailTip,
          nose12Offset: carried.nose12Offset,
          tail12Offset: carried.tail12Offset,
          deckSkin: carried.deckSkin,
          tipStyle: carried.tipStyle,
          fineTuneSurface: carried.fineTuneSurface,
          ...thinningStartsOf(carried),
        },
        halfWidthAt: (station: Mm) => sampleOutline(outlineGeometry, station),
        widePointStation: outlineGeometry.widePointStation,
      };
      const where = clampPlacement(carried.placement, prepared.lengthMm, length);
      if (nearestFittingPlacement(prepared, ctx, fitSettings, carried.placement) !== where) noLongerFits++;
    } catch {
      moved.push(row.id);
    }
  }

  const byVersion = [1, 2, 3, 4, 5].map((v) => `v${v} ${versions.get(v) ?? 0}`).join(", ");
  console.log(`saved boards: ${rows.length} (${byVersion}); open: ${opened} of ${rows.length}`);
  console.log(`Phase 11 boards with a blank: ${phase11Boards}; five station thicknesses kept: ${kept} of ${phase11Boards}`);
  console.log(`carried boards that no longer fit where they sit: ${noLongerFits} of ${phase11Boards}`);
  if (thinTipsFlag) {
    console.log(
      `saved boards with a thickness under ${formatMark(MIN_FOIL_THICKNESS_MM, "imperial")}: ${thinBoards} of ${opened} ` +
        `(a tip under it: ${thinTipBoards})`,
    );
  }

  // --rack-report (Phase 15 D-13): the home page's own path, account by account, with each account's
  // own Tip Style (code review IN-06). The name is never read (an empty one is passed) and the rack's
  // per-board log is silenced, so nothing about a board but its id can reach this terminal; an
  // account id is only ever a key in the Tip Style lookup, never printed.
  let rackLeavesOutAnOpeningBoard = false;
  if (rackReportFlag) {
    const tipStyles = new Map<string, TipStyle>();
    let tipStylesUnread = 0;
    for (const account of accountsNeedingTipStyle(rows)) {
      let saved: FitDefaultsPreference | null = null;
      try {
        saved = await readFitDefaultsPreference(account);
      } catch {
        // As on the page: a failed read falls back (here, with no cookie, to Pin deck).
        tipStylesUnread += 1;
      }
      tipStyles.set(account, carryOverTipStyle({ signedIn: true, account: saved, browser: null }));
    }
    const report = rackReport(rows, tipStyles);
    console.log(`saved boards: ${report.saved}; the rack can draw: ${report.drawn} of ${report.saved}`);
    console.log(
      `accounts with saved boards: ${report.perAccount.length}; boards per account: ${report.perAccount.length > 0 ? report.perAccount.join(", ") : "none"}`,
    );
    console.log(`boards the rack would leave out: ${report.dropped.length > 0 ? report.dropped.join(", ") : "none"}`);
    if (tipStylesUnread > 0) console.log(`Tip Styles that could not be read (Pin deck used): ${tipStylesUnread}`);
    const didNotOpen = new Set(notOpened);
    rackLeavesOutAnOpeningBoard = report.dropped.some((id) => !didNotOpen.has(id));
  }

  // --hard-edge-report (Phase 16 D-20): ids and litres only; never changes the exit code.
  if (hardEdgeReportFlag) for (const line of hardEdgeReportLines(hardEdgeRows)) console.log(line);

  // --rail-character-report (Phase 16 D-32): ids, settings and litres only; never changes the exit code.
  if (railCharacterReportFlag) for (const line of railCharacterReportLines(hardEdgeRows)) console.log(line);

  // --surface-report (Phase 16 D-33 to D-38): ids, wing counts, tail kinds and litres only; never changes the exit code.
  if (surfaceReportFlag) for (const line of surfaceReportLines(hardEdgeRows)) console.log(line);

  // --tail-blend-report (quick 261113-psx): ids, settings and litres only; never changes the exit code.
  if (tailBlendReportFlag) for (const line of tailBlendReportLines(hardEdgeRows)) console.log(line);

  // --bottom-report (Phase 17 D-24): ids and litres only, from the rows already read; never changes the exit code.
  if (bottomReportFlag) {
    for (const line of bottomReportLines(rows.map(({ id, snapshot }) => ({ id, snapshot })))) console.log(line);
  }

  if (notOpened.length > 0) console.log(`boards that do not open: ${notOpened.join(", ")}`);
  if (moved.length > 0) console.log(`Phase 11 boards whose five thicknesses moved: ${moved.join(", ")}`);

  // --belly-rail-report (quick 261226-skr): short ids, cuts, settings and litres only. Printed last, so its verdict is the
  // last line on the screen; a STOP exits 1.
  let bellyRailStops = false;
  if (bellyRailReportFlag) {
    const lines = bellyRailReportLines(hardEdgeRows);
    for (const line of lines) console.log(line);
    bellyRailStops = bellyRailReportStops(lines);
  }

  if (opened < rows.length || kept < phase11Boards || rackLeavesOutAnOpeningBoard || bellyRailStops) process.exitCode = 1;
}

/**
 * A failure in words that never quote the database driver: its own message can name the database
 * host (`getaddrinfo ENOTFOUND ep-…neon.tech`), so by default only the error's kind (`name`) and
 * its `code`, when it has one, are printed. `--verbose` appends the driver's message for debugging.
 */
function describeFailure(error: unknown): string {
  const name = error instanceof Error ? error.name : typeof error;
  const rawCode =
    typeof error === "object" && error !== null && "code" in error ? (error as { code: unknown }).code : undefined;
  const kind = rawCode === undefined || rawCode === null ? name : `${name}, code ${String(rawCode)}`;
  if (process.argv.includes("--verbose")) {
    return `(${kind}): ${error instanceof Error ? error.message : String(error)}`;
  }
  return `(${kind}). Run again with --verbose to see the database driver's own message.`;
}

main().catch((error: unknown) => {
  console.error(`Could not check the saved boards ${describeFailure(error)}`);
  process.exitCode = 1;
});
