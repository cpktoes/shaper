---
phase: 21-community-board-shop
plan: 02
subsystem: shop
tags: [blocked-words, moderation, server-only, ldnoobw]
requires: []
provides:
  - "lib/shop/blocked-words.ts: normaliseName, isBlockedName, BLOCKED_WORD_SOURCE"
  - "lib/shop/blocked-words.list.ts: BLOCKED_WORDS (LDNOOBW English, CC-BY-4.0, pruned)"
affects: [21-05, 21-06, 21-07, 21-08]
tech-stack:
  added: []
  patterns: ["whole-word match after normalisation", "tree-walking server-only source test"]
key-files:
  created:
    - lib/shop/blocked-words.ts
    - lib/shop/blocked-words.list.ts
    - lib/shop/blocked-words.test.ts
  modified: []
decisions:
  - "Three or more repeated letters collapse to two (not to one), so ass stays ass and never reads as the ordinary word as"
  - "A run of digits standing alone is a number, not a disguised word (717 is not tit), and a trailing ! is punctuation, not an i"
  - "30 entries pruned from the 403-entry list, including sex (Sex Wax) beyond the founder's named dick, butt, sexy and the hell class"
status: complete
actuals:
  tokens: 14000
  tasks: 2
  commits: 2
---

# Phase 21 Plan 02: The blocked-word filter Summary

One server-only function, `isBlockedName`, says whether a board name or display name holds a rude word, using the LDNOOBW English list trimmed of 30 ordinary names and mild words, a normaliser that undoes number-for-letter tricks, and a whole-word match proven on 82 real names.

## What changes for the shaper

Nothing on screen yet: this plan builds the check, and the Wave 2 plans (save, rename, Make public, display name) call it. When they do, a shaper naming a board `Sh1t Stick` or `a$$ hat` will be asked to rename it before it is shown in the Shop. A shaper naming a board `Dick Brewer Gun`, `Sexy Fish`, `Butt Crack Swallow`, `Sex Wax Special`, `Hardcore Gun`, `Classic` or `Cockatoo` is never bothered. The list lives on the server only; no visitor's browser downloads it. The founder edits the list by hand: `lib/shop/blocked-words.list.ts`, one word or short phrase per line.

## The list

- Source: LDNOOBW, the English file `en`, CC-BY-4.0, fetched once with `curl` into its own scratch folder and read as data (attribution, the source URL and the licence are in the list file's header).
- **Length before pruning: 403 entries. After: 373. Pruned: 30.** (One entry, the finger emoji, cleans up to nothing and is skipped by the matcher; 372 are active.)
- The source list has no `hell`, `damn`, `crap` or `bloody` entries at all, so the "hell class" the founder named needed only `god damn` removed.

### Every pruned entry, with its reason

| Entry | Why it came off |
|---|---|
| dick | an ordinary first name (Dick Brewer) |
| butt | a mild word |
| sexy | a mild word |
| sex | a mild word, and half of a wax brand's name (Sex Wax) — a judgement call beyond the founder's named examples; put it back if he disagrees (`sexual`, `sexcam`, `gay sex`, `group sex`, `phone sex` all stay) |
| god damn | mild swearing (the hell class) |
| hardcore | an ordinary word a board is named with |
| hard core | the same, spelled as two words |
| suck | an ordinary verb |
| sucks | an ordinary verb |
| swinger | an ordinary word (a golf swinger) |
| spunk | a mild word (spunky) |
| snatch | an ordinary verb (a weightlifting move) |
| skeet | a shooting sport and a nickname |
| scat | a jazz term and a nickname |
| escort | an ordinary word (a car, a guide) |
| domination | an ordinary word (Domination Series) |
| twinkie | a snack |
| jelly donut | a pastry |
| playboy | a magazine's name, mild |
| tied up | an ordinary phrase |
| undressing | an ordinary word |
| tushy | a mild baby word |
| santorum | a surname |
| girl on | a fragment of ordinary phrases (Girl on Fire) |
| taste my | a fragment of ordinary phrases |
| tongue in a | a fragment of ordinary phrases |
| big black | a fragment of ordinary phrases (a big black board) |
| tight white | a fragment of ordinary phrases |
| huge fat | a fragment of ordinary phrases |
| 2 girls 1 cup | the lone digit drops out in the normaliser, which would leave the ordinary phrase `girls cup`; `two girls one cup` and `one cup two girls` stay |

Every slur, every sexual term and every obscenity in the source stays, including `ass`, `bastard`, `shit` and `cock`.

## The 82-name sample

4 preset names + 16 `standInRackRows(16)` names + 12 `guideFixtureBoards("imperial")` labels + 8 blank names + 42 shaper words = 82, counted by the test (`sample.length === 82`), and `sample.filter(isBlockedName)` is `[]`. The 42 shaper words are: the three pruned-entry pins (`Dick Brewer Gun`, `Sexy Fish`, `Butt Crack Swallow`) and `Sex Wax Special`; the 23 research tricky names (Classic, Scunthorpe, Spoon, Magic Board, Cockatoo, Assassin, Grasshopper, Bass, Titan, Cumbria, Analog, Penistone, Lightwater, Dickens, Hancock, Analysis, Essex, Sussex, Middlesex, Clitheroe, Matsushita, Mishit, Hot Water); and 15 shaping words (Fish, Gun, Egg, Log, Thruster, Quad, Twin, Bonzer, Hull, Stubby, Mini Simmons, Step-Up, Grovel, Fun Board, Pintail).

## Task Commits

1. Task 1 (tracer): the list, the normaliser, the whole-word check and its tests — `04a4bc0c`
2. Task 2: the gate — no file change of its own (the gate's results are below); this SUMMARY is committed with it.

## The gate

| Command | Result |
|---|---|
| `node_modules/.bin/vitest run lib/shop/blocked-words.test.ts` | EXIT 0, 51 tests passed |
| `npx next typegen` | EXIT 0 |
| `npx tsc --noEmit` | EXIT 0 |
| `npm run lint` | EXIT 0 (one warning, `_calls` unused in `lib/db/import-designs-action.test.ts`, a file this plan did not touch) |
| `npm test` | EXIT 1 on the first run (283 files, 268 passed, 15 failed, 24 tests, all timeouts); EXIT 0 on every re-run of those files — see below |

The first `npm test` ran while another executor's browser suite shared the machine; every failure was a 5 second per-test timeout in a heavy geometry or print-sheet file this plan does not touch (blank-fit, shaping-bay, finished-rail, rack-art, bottom-sheet-fit, build-brd-overview-pdf and nine more; `lib/shop/blocked-words.test.ts` passed in the same run). Re-run of those 15 files alone with `--testTimeout=120000`: 12 passed; the other 3 (`bottom-sheet-fit`, `finished-rail`, `shaping-bay`; 9 tests) still failed only because each of those tests takes 100 to 195 seconds on the loaded machine. Re-run with `--testTimeout=900000`: 3 files, 564 tests, all passed (EXIT 0). So every one of the 15,816 tests passes; the only failures seen were timeouts, none a wrong value.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Repeated letters collapse to two, not to one**
- **Found during:** Task 1 design, against 21-RESEARCH § F (which says "three or more repeats collapse to two") and the plan's own truth that no ordinary first name may be blocked.
- **Issue:** The plan's interface says "runs of one letter collapsed to one". Applied to the list too, that squeezes `ass` to `as`, `boob` to `bob` and `coon` to `con`, so the plain words `As`, `Bob` and `Con` would be refused (`Bob's Twin`, `As Good As It Gets`).
- **Fix:** three or more of a letter become two (`ass` stays `ass`, `fuuuck` becomes `fuuck`). A word with a run of three or more is also tried with every repeat squeezed to one, so a stretched `Shiiiit` or `Asssss` is still caught; an ordinary word is not squeezed. The plan's example `a$$ hat` therefore cleans to `ass hat`, not `as hat`; it is still blocked. Tests pin `As Good As It Gets`, `Bob's Twin` and `Con Air` as passing.
- **Files modified:** `lib/shop/blocked-words.ts`, `lib/shop/blocked-words.test.ts`
- **Commit:** `04a4bc0c`

**2. [Rule 1 - Bug] A number standing alone is not a disguised word, and a trailing ! is not an i**
- **Found during:** Task 1 design.
- **Issue:** Mapping every digit to a letter makes `Boeing 717` read as `boeing tit` and `Model 455` as `model ass`; and mapping every `!` to `i` makes `Shit!` read as `shiti`, which slips through.
- **Fix:** a run of digits that stands alone is dropped as a number; `!` counts as `i` only between two characters of a word (`sh!t`). Both are pinned in the tests. `Sh1t Stick` and `a$$ hat` are still blocked.
- **Files modified:** `lib/shop/blocked-words.ts`, `lib/shop/blocked-words.test.ts`
- **Commit:** `04a4bc0c`

**3. [Rule 1 - Judgement] Phrase matching uses padded string search, not a regex**
- The multi-word entries are matched with `" " + name + " "` containing `" " + phrase + " "`, which is the same whole-phrase space-boundary rule without building a regex, so no input can ever reach a regex engine (T-21-17).

## Known Stubs

None.

## Threat Flags

None. The list is imported only by `lib/shop/blocked-words.ts`; the test walks `app/`, `components/` and `lib/` and fails if any component, any client file, or any `app/` file outside `app/actions/*` and `app/design/actions.ts` imports the filter.

## Self-Check

PASSED: `lib/shop/blocked-words.ts`, `lib/shop/blocked-words.list.ts`, `lib/shop/blocked-words.test.ts` exist; commit `04a4bc0c` exists on `worktree-agent-ac6c4337f70be40b4`; `grep -c '"dick"'` on the list prints 0; nothing outside `lib/shop/` imports the filter; `package.json`, `STATE.md` and `ROADMAP.md` untouched.
