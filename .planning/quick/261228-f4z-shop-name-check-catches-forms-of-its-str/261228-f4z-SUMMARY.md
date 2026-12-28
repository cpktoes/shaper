---
phase: quick-261228-f4z
plan: 01
subsystem: api
tags: [community-board-shop, name-check, vitest]
requires:
  - phase: 21-community-board-shop
    provides: the Shop's blocked-word check (`isBlockedName`) and its list
provides:
  - forms of the strongest words are refused in the Shop's name check
  - our own tables of strong words and honest forms, beside the unchanged LDNOOBW list
affects: [community-board-shop, display-name]
actuals:
  tokens: 2900
  tasks: 1
  commits: 3
tech-stack:
  added: []
  patterns:
    - "Forms are written out once when the file loads; no spelling rules run per name"
key-files:
  created: []
  modified:
    - lib/shop/blocked-words.ts
    - lib/shop/blocked-words.list.ts
    - lib/shop/blocked-words.test.ts
key-decisions:
  - "D-07's words are rows in STRONG_WITH_ENDINGS; bastards and rapists come from the singular word plus s"
  - "The fuk spellings are a row with endings, not an anywhere-in-a-word rule, so names such as Fukushima pass"
requirements-completed:
  - F4Z-01-forms-of-the-strongest-words-are-refused
  - F4Z-02-honest-names-still-pass
coverage:
  - id: D1
    description: "The word the founder typed and the forms of the strongest words are refused, plain and disguised"
    requirement: "F4Z-01-forms-of-the-strongest-words-are-refused"
    verification:
      - kind: unit
        ref: "lib/shop/blocked-words.test.ts#quick 261228-f4z: the forms of the strongest words are refused"
        status: pass
    human_judgment: false
  - id: D2
    description: "Honest names that look close still pass, the 82-name sample included"
    requirement: "F4Z-02-honest-names-still-pass"
    verification:
      - kind: unit
        ref: "lib/shop/blocked-words.test.ts#quick 261228-f4z: honest names that look close still pass"
        status: pass
      - kind: unit
        ref: "lib/shop/blocked-words.test.ts#the 82-name sample: real boards and real shaper words, none blocked"
        status: pass
    human_judgment: false
duration: 4 min
completed: 2026-12-28
status: complete
---

# Quick 261228-f4z: the Shop's name check catches the forms of its strongest words

**The name that reached the Shop, "fucker", and the other forms of the strongest words are now refused when a name is about to be shown to everyone.**

## What a shaper sees

A rude form such as `fucker` or `shithead` now gets the same sentence the plain word gets today: "Pick another name — this
one can't be shown in the Shop." That holds in any capitals, and with numbers for letters, stretched letters or accents.
Nothing else changes. A private board may still have any name, and nothing already in the Shop is renamed or hidden.

**This reaches the live site only with the next push to `main`.**

## The three groups

All three are in `lib/shop/blocked-words.list.ts`, which never reaches a browser. The 373 LDNOOBW entries are unchanged.

1. **Refused anywhere inside a word:** fuck, asshole, jizz.
2. **Refused with an ordinary ending:** shit, bullshit, cunt, bitch, whore, slut, wank, twat, dildo, pussy, cocksuck,
   arsehole, camslut, camwhore and the slurs; plus the D-07 words (dipshit, horseshit, batshit, apeshit, shithouse,
   shitshow, shitstorm, shitbag, dumbass, dickhead, bastard, rapist, fuk, niggaz).
3. **Honest forms kept:** bitchin, bitching, faggin.

## Gates

- **Seen to fail first:** 82 new tests failed and 112 passed before the change. The 82 were every new "refused" case
  except `apeshit` (already on the list), and the three tests that read the new tables. Every honest name passed already.
- **After the change:** `blocked-words.test.ts` 194 of 194.
- **`lib/shop`, `lib/db/ownership.test.ts` and `lib/entitlements/names-source.test.ts`:** 25 files, 659 tests, all pass.
- **Type check:** clean. **Lint:** no errors, three warnings in test files this task did not touch.
- No browser run, build or database, as the plan says.

## Dictionary run (old check from 838497a9 against the new one)

| File | Lines | Newly refused | No longer refused |
|------|-------|---------------|-------------------|
| `words` | 235,976 | fagger, fagging, niggerhead, niggery, slutter, slutty | none |
| `web2a` | 76,205 | niggerhead cactus, twitter-twatter, weather-fagged | none |
| `propernames` | 1,308 | none | none |

With one letter stretched to three, the only other words newly refused are fager, fagoter, fagoting and fagoty.
Unstretched, all four pass.

These are the figures measured at plan time. The D-07 words, added after planning, change nothing in the dictionary.

## What still gets through, for the founder to rule on

- **Other joined-up words:** shitload, shitstain, chickenshit, dogshit, jackshit, asshat, assface, bitchass, dickface,
  dickwad, cockhead, pisshead.
- **Plurals of the weaker entries:** for example perverts and nazis.
- **Other words and misspellings:** shite, pricks, boobies, retard, phuck, fvck, fuc, fux, nigguh.
- **Spaced-out letters:** `f u c k`, `s h i t`.

## One thing worth knowing

`Basshole` and `Glasshole`, written as one word, are refused, because the letters of one of the three "anywhere" words sit
inside them. `Bass Hole` and `Glass Hole` as two words pass. No dictionary word is affected.

## Task Commits

1. **Task 1, tests first** - `89ca7bf0` (test)
2. **Task 1, the rule** - `3e96bd66` (feat)

## Decisions Made

- D-07's words are rows in the table. Most are nouns with the first set of endings; dipshit, horseshit, batshit, apeshit,
  dumbass and fuk also take the vowel endings.

## Deviations from Plan

No code deviations. Two differences from the plan as written:

- D-07 was added after planning: its words are in the table and in both test lists (refused, and honest names beside them).
- This SUMMARY is committed, as the orchestrator asked, where the plan said to leave it.

## Issues Encountered

None.

## Threat Flags

None - no new attack surface.

## Self-Check: PASSED

- The three files under `lib/shop/` exist and are the only ones the two code commits touch.
- Commits `89ca7bf0` and `3e96bd66` are in the log; neither deletes a file.
