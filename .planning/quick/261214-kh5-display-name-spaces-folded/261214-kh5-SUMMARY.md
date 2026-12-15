---
quick_id: 261214-kh5
slug: display-name-spaces-folded
phase: quick-261214-kh5
plan: 01
subsystem: community-shop / display names
tags: [display-name, unique-index, migration, shop]
status: complete
requires: [migration 0018 (Phase 21 D-38)]
provides: [migration 0019, displayNameKey with every space taken out, checker line 5]
affects: [user_preferences_display_name_key_idx, scripts/check-preference-columns.ts]
tech-stack:
  added: []
  patterns: [an index rebuilt under the same name so the live code's 23505-by-name read never changes]
key-files:
  created:
    - drizzle/0019_display_name_key_no_spaces.sql
    - drizzle/meta/0019_snapshot.json
  modified:
    - lib/shop/display-name-choice.ts
    - lib/shop/display-name-choice.test.ts
    - lib/shop/display-name.test.ts
    - lib/db/schema.ts
    - drizzle/meta/_journal.json
    - scripts/check-preference-columns.ts
    - e2e/shop-display-name-choice.spec.ts
    - lib/shop/display-name.ts
    - app/actions/display-name.ts
decisions:
  - "A display name's key takes out every space (and the no-break space by name) before lower-casing; the index keeps its name, so the save action still reads 'taken' by it before, during and after the switch."
metrics:
  completed: 2026-12-14
actuals:
  tokens: 9000
  tasks: 3
  commits: 2
---

# Quick 261214-kh5: a space no longer makes a display name a different name — Summary

**One line:** the one-name-per-shaper rule now compares names with every space taken out, so "Uba Fish" is refused
while "UbaFish" is held (and the other way round), the way "UBAFISH" already was — in the database (migration 0019),
in the app's own copy of the rule and in the browser tests.

## What changes for a shaper

- Picking or changing a display name (the Pick a display name dialog, or App Default Settings → COMMUNITY → Display
  name): a name another shaper holds is refused whatever spaces it has — taken out, added or moved — with the same
  sentence as before: "That name is taken — pick another."
- A name is still shown exactly as it was typed: "Uba Fish" still reads "Uba Fish". Only the comparison changed.
- Nothing else about names changed: the 32-character limit, the blocked-word filter and the reserved "Shaper Assistant"
  check are as they were. A shaper re-saving their own name with new spacing keeps it (it is their own row).

## The new rule, exactly

Postgres (the index, the schema, the checker):

    lower(regexp_replace(display_name, '[\s ]', '', 'g'))   -- only where display_name is not null

The app's twin, `displayNameKey(name)`: `name.replace(/\s/g, "").toLowerCase()`.

Migration `drizzle/0019_display_name_key_no_spaces.sql`, as drizzle wrote it:

    DROP INDEX "user_preferences_display_name_key_idx";--> statement-breakpoint
    CREATE UNIQUE INDEX "user_preferences_display_name_key_idx" ON "user_preferences" USING btree (lower(regexp_replace(display_name, '[\s ]', '', 'g'))) WHERE display_name is not null;

(` ` is six plain characters in the file; Postgres's regular expressions read it as the no-break space.)

## The no-break-space finding

- Development branch (a copy of production): Postgres **18.7**, collation provider **`b` (builtin)**, collate
  **C.UTF-8**, ctype **C.UTF-8**. Its bare `\s` **did** take a no-break space out (`yes`).
- That is the builtin provider's answer (`pg_u_isspace`); a libc provider asks glibc's `iswspace`, which deliberately
  leaves U+00A0 out (glibc `localedata/unicode-gen/unicode_utils.py`, `is_space`), and a C/POSIX ctype answers for ASCII
  only (Postgres `src/backend/regex/regc_pg_locale.c`, `pg_wc_isspace`). So the index names ` ` explicitly and the
  key is the same on every provider. In practice the index never meets one: `readDisplayNameInput` stores plain spaces only.

## Read back from the development branch

- Before (0018): `CREATE UNIQUE INDEX user_preferences_display_name_key_idx ON public.user_preferences USING btree (lower(regexp_replace(btrim(display_name), '\s+'::text, ' '::text, 'g'::text))) WHERE (display_name IS NOT NULL)`
- Before-probe: seven spellings of Salt Line (plain, no spaces, capitals, padded and stretched, S a l t L i n e, a
  no-break space, a tab) — Postgres's new key and `displayNameKey` agreed on `saltline`, 7 of 7; clash groups on the
  development branch: 0.
- After `npm run db:migrate`: `CREATE UNIQUE INDEX user_preferences_display_name_key_idx ON public.user_preferences USING btree (lower(regexp_replace(display_name, '[\s ]'::text, ''::text, 'g'::text))) WHERE (display_name IS NOT NULL)`
- After-probe: one insert of two rows, `Kh5 Probe <hex>` and `Kh5Probe<hex>`, refused as a whole with code **23505**,
  constraint **user_preferences_display_name_key_idx**, `isDisplayNameTaken` true; probe rows removed afterwards: 0.
- `scripts/check-preference-columns.ts` on development: index `present, every space ignored (expected present, every
  space ignored)`, `display name key: 7 of 7 … no-break space: yes`, `drizzle migrations recorded: 20`, exit 0.

## Commits

- `5cb66f7a` feat(quick-261214-kh5): a space no longer makes a display name a different name — "Salt Line" and "SaltLine" are one
- `36819b33` feat(quick-261214-kh5): the database check and the browser tests prove spaces no longer make a different name

## Gate

Each command run in its own call, EXIT line read before the next:

| Command | Result |
|---|---|
| `npx next typegen` | EXIT 0 |
| `npx tsc --noEmit` | EXIT 0, no output |
| `npm run lint` | EXIT 0 — 0 errors, 1 warning (`_calls` unused in `lib/db/import-designs-action.test.ts`, already there, untouched) |
| `npm test` | EXIT 0 — 316 files passed; 16,476 tests passed, 2 skipped (662 s, under heavy machine load, nothing shed) |
| `PW_PORT=3137 npx playwright test e2e/shop-display-name.spec.ts e2e/shop-display-name-choice.spec.ts e2e/app-settings.spec.ts` | EXIT 0 — 105 passed, 3 skipped (desktop, iPhone, Android) |
| `PW_PROD_PORT=3138 npm run test:e2e:prod` | EXIT 0 — 54 passed, 3 skipped |
| `npx --no-install tsx scripts/check-preference-columns.ts` (development) | EXIT 0 — index `present, every space ignored`, `7 of 7`, no-break space `yes`, 20 migrations recorded |

During Task 2: `e2e/shop-display-name-choice.spec.ts` alone, all three projects — 51 passed. Unit red step: 6 failing
(the key's cases, the 0019 pins, display-name.test.ts's `chrisk`), then green: 55 of 55 across the three display-name files.

## Go-live — the founder's steps, in this order

1. **The clash query, first.** Neon's console, the **production** branch, SQL Editor. It only reads; it lists every group
   of accounts whose names differ only in spaces or capitals — the pairs that would stop migration 0019:

        select lower(regexp_replace(display_name, '[\s ]', '', 'g')) as name_key,
               count(*) as accounts,
               string_agg(display_name, ' | ' order by display_name) as names_as_typed
        from user_preferences
        where display_name is not null
        group by 1
        having count(*) > 1
        order by 1;

   Expected today: one row, `ubafish | 2 | Uba Fish | UbaFish` — your test. Any other row is two real shapers whose
   names differ only in spaces: stop and decide that pair before going on.
2. **Rename your test name.** On https://www.shaperassistant.com, signed in as the throwaway account that typed
   "Uba Fish": App Default Settings → COMMUNITY → Display name, type a name nobody holds and press Enter (a name can be
   changed but never cleared). Run the clash query again: **no rows**.
3. **Migrate production, BEFORE the push:** from `/Users/kontoes/Code/shaper` on branch `premium-branding`,
   `npm run db:migrate:prod`. Why this order: CLAUDE.md's rule for an additive change is production first. In fact
   either order would work here — the index keeps its name, and the live code reads "taken" by that name, so the live
   site behaves correctly before, during and after. If a clash slipped through, the migration fails as a whole and
   changes nothing: drizzle applies the DROP and the CREATE in one transaction, so 0018's index stays and 0019 is not
   recorded — go back to step 1.
4. **Check production** with the three-command form at the top of `scripts/check-preference-columns.ts`:
   - before the migration: line 1 ends `user_preferences_display_name_key_idx present, spaces counted (expected present, every space ignored)`, exit 1 (line 5 already reads 7 of 7 — it runs the new key itself);
   - after: line 1 ends `user_preferences_display_name_key_idx present, every space ignored (expected present, every space ignored)`, line 5 `display name key: 7 of 7 spellings of Salt Line fold to saltline here, …`, exit 0, one more migration recorded than before.
5. **Try it live** with the throwaway account: type "Uba Fish" and press Enter, then "UBA FISH" — both answer "That name
   is taken — pick another." and the name from step 2 stays. This works the moment the migration lands, before any
   push: the database does the refusing.

## Not covered, for the founder

An invisible character (a zero-width space, which is not whitespace to either side and which the name reader does not
refuse) or a look-alike letter from another alphabet (a Cyrillic "а" for a Latin "a") can still make a name that looks
the same as another. That would be a separate rule, if you want one.

## Deviations from Plan

1. **The no-break space is written ` ` in the migration, not as a literal character.** The plan's context showed
   the expression with a literal no-break space; drizzle wrote the schema's `\\u00a0` as the six characters ` `,
   which the plan's own pins (`u00a0`) expect and which Postgres reads as the same character. The clash query above uses
   the same ` ` form, so it copies cleanly into Neon's console. Same meaning, no behaviour difference.
2. **The before-probe ran after the code change, before the migration.** The probe compares Postgres's key with the new
   `displayNameKey`, so it ran once the twin was written; the database was untouched until `npm run db:migrate`.
3. **[Rule 1] The checker's bare-`\s` select first sent `s` instead of `\s`** (a single backslash inside a template
   literal) and printed `no`; fixed before the commit to `\\s`, now `yes`, matching the probe.
4. The browser check that moves a space also asserts the error line clears when the box changes, so the second refusal
   is a fresh answer rather than the first one left on screen.

## Self-Check: PASSED

- FOUND: drizzle/0019_display_name_key_no_spaces.sql, drizzle/meta/0019_snapshot.json, this SUMMARY
- FOUND: commits 5cb66f7a, 36819b33
- No code file left modified or uncommitted; this SUMMARY is left uncommitted for the orchestrator.
