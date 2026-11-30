---
phase: quick-261130-iq0
plan: 01
subsystem: scripts
tags: [export, saved-boards, read-only, json]
requires: []
provides:
  - "scripts/export-saved-boards.ts — one read-only command that saves every saved board into one JSON file"
  - "lib/models/board-export.ts — pure record builder (boardExportRecord, boardExportFile, defaultExportFileName, BOARD_EXPORT_DIR)"
affects: []
tech-stack:
  added: []
  patterns: ["env-file recipe and failure wording copied from scripts/check-saved-boards.ts"]
key-files:
  created:
    - lib/models/board-export.ts
    - lib/models/board-export.test.ts
    - scripts/export-saved-boards.ts
  modified:
    - .gitignore
decisions:
  - "Summary numbers come from rackBoardFigures(parseSnapshot(...)).summary, so they are the Board Rack card's own and 'opens' means what the rack means by keeping a card"
  - "Numbers are exported in millimetres and litres, unrounded"
metrics:
  tasks: 2
  commits: 3
status: complete
actuals:
  tasks: 2
  commits: 3
---

# Quick 261130-iq0: Export every saved board to one file

**One read-only command that saves every board anyone has saved on the site into a single JSON file on your Mac, with each board's owner account id, name, locked flag, dates, main sizes and litres, and its whole design exactly as stored.**

## What it does, in plain English

Each board in the file carries: its row id, who owns it (their account id), its name, whether it is locked, when it was first saved and last changed (UTC), whether it opens in the app today, and its length, width, centre thickness (millimetres) and litres, worked out the way the Board Rack works them out. After those comes `snapshot`, the whole design exactly as stored. A board that does not open is still in the file, marked `opens: false` with no sizes. Nothing in the database is changed: it is one read of the boards table, nothing else.

The terminal shows exactly two lines: how many boards were saved and how many open, then where the file went. It never shows a board name, an owner, a design or the database address. If something fails it prints one sentence with the kind of error only; add `--verbose` to see the database's own message.

## The commands

Development (from the main checkout, reads the development branch):

```
npx --no-install tsx scripts/export-saved-boards.ts
```

Production, you only (pulls the production address to a temporary file and deletes it afterwards, whether or not the export works):

```
npx vercel env pull --yes --environment=production .env.production.pull && CHECK_ENV_FILE=.env.production.pull npx --no-install tsx scripts/export-saved-boards.ts; rm -f .env.production.pull
```

The file lands in `board-exports/saved-boards-YYYY-MM-DD-HHMM.json` in the project folder (this Mac's date and time, so two exports never overwrite each other). Git ignores that folder and the file is readable only by you. Keep it private: it holds every owner's account id. `--out <file>` puts it somewhere else.

## Proven

- Development branch, run twice (after the tracer task and again at the end): 9 boards exported, 9 of 9 open. Shape check passed (counts agree, every board has an owner id and its design, every opening board has four finite numbers), file mode 600. The file was written to a scratch folder outside the repo and deleted afterwards.
- Unit tests: 10 new tests (record shape, board that does not open, locked flag, counts, JSON round trip, dated name, .gitignore line). tsc and eslint clean.
- Failure runs (no database touched): missing env file exits 1 with its sentence and writes nothing; an unreachable fake host exits 1 with one line ending in the --verbose hint, the host name appears zero times, nothing written; `--out` with no path exits 1 with "--out needs a file path after it".
- No insert/update/delete in the script; no package.json, migration or app/ file touched; nothing run against production.

## Deviations from Plan

None - plan executed exactly as written. The tracer task's verify passed, so the run went straight on to Task 2 (end-of-phase human-verify mode).

## Human verification deferred

- Run the production command above yourself when you want the real file; open it and confirm `boardCount` is what you expect.

## Known Stubs

None.

## Threat Flags

None. The only new surface is the local file, covered by the plan's threat model (git-ignored folder, mode 0600, counts-only terminal output).

## Self-Check: PASSED

Created files exist (lib/models/board-export.ts, lib/models/board-export.test.ts, scripts/export-saved-boards.ts), `/board-exports/` is in .gitignore, and commits 962fc19a, 7bb5a6ac and 6ac6b9bc are on the branch.
