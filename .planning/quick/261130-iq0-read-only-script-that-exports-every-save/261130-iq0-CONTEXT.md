# Quick 261130-iq0 — export every saved board to a JSON file

The founder, 2026-11-30: "is it possible to download from the database, a .json file containing every board
that users have built using the app?" — then, after the options were laid out: "make the script, get owner IDs".

## Decisions (locked — do not revisit)

- **D-01 — A script, not a page.** One new read-only script under `scripts/`, run with
  `npx --no-install tsx`, exactly like `scripts/check-saved-boards.ts`. No npm script and no new dependency
  (that script's D-20 precedent). No admin page, no route, nothing deployed.
- **D-02 — Every row of `models`, owner IDs included.** Each board carries its row id, `clerk_user_id`
  (the founder asked for owner IDs), name, locked flag, created and updated times, and the snapshot exactly
  as stored. Nothing about the owner beyond the Clerk id (no emails — not asked for, and not in our database).
- **D-03 — Plus a readable summary per board** where the board opens: length, width, centre thickness and
  litres, worked out with the same functions the rack uses (`parseSnapshot` + `summarizeDesign`), stored in
  metric (mm, L) like everything else. A board that does not open is still exported, with its raw snapshot
  and `opens: false` — never dropped.
- **D-04 — Same env-file recipe as check-saved-boards.ts.** `CHECK_ENV_FILE` (default `.env.local`, the
  development branch); the database client imported only after the env file loads. The production command is
  the founder's to type, in the form his terminal accepts:
  `npx vercel env pull --yes --environment=production .env.production.pull && CHECK_ENV_FILE=.env.production.pull npx --no-install tsx scripts/<name>.ts; rm -f .env.production.pull`
- **D-05 — The file stays private.** It is written to a folder git ignores (add it to `.gitignore`), with a
  dated default name and an `--out <path>` override. The terminal prints only the count of boards, how many
  opened, and the file's path — never a board name, an owner id, a snapshot or the connection string; a
  failure prints the error's kind/code only unless `--verbose` (same rule as check-saved-boards.ts).
- **D-06 — Read only.** One select; nothing written to the database.
- **D-07 — The record-building is a pure function with unit tests** (row in → export record out, including
  the board-that-does-not-open case), so the shape of the file is tested without a database. The script
  itself is proven by running it once against the development branch.

## Plain-English for the founder

A command you run from the project folder that saves every board anyone has saved on the site into one
file on your Mac, each with who owns it, when it was made, its main sizes and litres, and the full design.
