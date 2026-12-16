---
quick_id: 261215-qip
phase: quick-261215-qip
plan: 01
subsystem: account panel (Clerk) and the Your data page
tags: [theme, clerk, contrast, account, your-data]
status: complete
requires: []
provides:
  - Clerk's colour variables mapped onto the live surf palette in app/globals.css
  - the Your data page drawn in the live theme colours
  - /test-your-data, a test-only stand-in for Clerk's card (dead in a production build)
affects: [Clerk account panel, avatar menu, sign-in box, Your data page]
tech-stack:
  added: []
  patterns:
    - "Clerk's public CSS variables (--clerk-color-*) set once on :root to var(--surf-*), beside shadcn's mapping; nothing passed through appearance.variables"
key-files:
  created:
    - app/test-your-data/page.tsx
    - e2e/account-your-data-theme.spec.ts
    - e2e/prod/your-data-stand-in.spec.ts
  modified:
    - app/globals.css
    - playwright.config.ts
    - components/account/your-data-classes.ts
    - components/account/your-data-page.tsx
    - components/account/import-designs-view.tsx
    - components/account/import-designs-view.test.ts
decisions:
  - "D-05 of quick 261006-g4u (Clerk's panel is white in every theme, so Your data pins Daylight colours) is retired: the account panel follows the app's theme (the founder, 2026-12-15)"
  - "Clerk's primary colour is the accent INK, never the accent fill; Clerk's danger, success and warning colours stay its own because its danger button hard-codes white words"
  - "No throwaway account: Clerk's development instance asks a Cloudflare human check on sign-up; the founder kept it on and will sign in himself in the browser pane for the real-panel pictures"
metrics:
  duration: about 45 minutes
  completed: 2026-12-15
actuals:
  tokens: 8300
  tasks: 3
  commits: 3
---

# Quick 261215-qip: the account panel follows the app's theme

**Clerk's account panel, avatar menu and sign-in box now paint in the shaper's own theme colours, and every word on the Your data page reads in all four themes, light or dark.**

## What a shaper sees now

On the live site today, a shaper in a dark theme who opens Account → Your data sees the headings `Your data`,
`Export my designs`, `Import my designs`, `Delete my account` and the words on `Choose a file…` in dark navy on a dark
grey panel. They are close to invisible. The founder found this on 2026-12-14. Here is the cause. Clerk, the company
that draws the sign-in and account screens, changed its colours so its panel turns its own dark grey whenever the page
is in a dark theme. The Your data page was still written for a white panel.

The founder ruled (2026-12-15) that the panel **follows the app's theme**. With this change:

- **Daylight:** the panel is white, the words are navy and the grey words a soft grey-blue, the same as today. Export
  my designs is the sage button. The one visible change is that Clerk's own dark-grey buttons (Continue on the sign-in
  box, Save on Profile) are now the app's sage ink, and its links and the active item in the panel's side list are sage
  too.
- **Chalk:** a white panel with navy words, and blue ink for the buttons, links and the active item.
- **Slate:** the panel is Slate's own near-black, not Clerk's grey. Words are near-white, the grey words a light
  grey-blue, buttons and links blue.
- **Phosphor:** the panel is Phosphor's black, and the words and buttons are its green.
- **System:** follows the device. A light device looks like Daylight and a dark device like Slate.

Every Clerk surface follows the same colours: the account panel's Profile, Security and Your data pages, the avatar
menu, and the sign-in box. The colours are read live from the page, so a theme switch made while the panel is open
recolours it at once.

**What stays Clerk's own, and why:**
- **Red delete warnings.** Clerk's red delete button always prints white words. White on the app's own warning colour
  would be unreadable in Slate (2.13:1) and Phosphor (1.20:1). Clerk's red reads 3.76:1 on white (the same as today),
  4.89:1 on Slate's panel and 5.35:1 on Phosphor's.
- **Green and orange notices.** These stay Clerk's own for the same reason.
- **The dim behind the panel.** Unchanged.

On the Your data page itself, every piece now draws in the live theme colours, with no Daylight-only colour and no
fixed white left:
- the heading, the three section titles and the sentences;
- Export my designs and Import;
- Choose a file…, Cancel and Keep my account (outlined in the theme's ink);
- Delete my account…, its warnings and its filled confirm button (the theme's warning colour);
- the box where the shaper types the confirmation word, now the panel's own colour instead of white;
- Import's preview and its tick box.

In Daylight the page looks exactly as it did.

## How it is built (for the record)

- **The colour block.** `app/globals.css` gained eight lines in its shared `:root` block, beside the long-standing
  mapping for the app's other ready-made components. They hand Clerk the live theme: background → panel, words → ink,
  grey words → muted ink, primary → accent ink, words on a primary button → ground, Clerk's lines and tints → ink,
  input boxes → panel and ink. They are not in `@theme` or in any theme block.
- **No colour from JavaScript.** Nothing is passed through Clerk's `appearance.variables`, because a colour given there
  would override these lines. A unit test holds that rule.
- **The old rule is retired.** D-05 of quick 261006-g4u ("Clerk's panel is white in every theme, so Your data pins the
  Daylight colours") now carries a dated retirement note, in words, in `your-data-classes.ts`, `your-data-page.tsx`,
  `import-designs-view.tsx` and `import-designs-view.test.ts`. Phase 10's unrelated D-05 in `nav-auth-control.tsx` (the
  avatar's 44-dot tap area) is untouched.
- **Why a stand-in page.** The browser tests run on fake Clerk keys, and Clerk never draws its panel there. So
  `/test-your-data` draws the real Your data page on a box painted with Clerk's own card colour expressions.
  - With the colour block removed, that box turns Clerk's grey exactly as the real panel did.
  - It only works when the tests switch it on, and a production build shows a plain "page not found" there (proven on a
    computer, an iPhone and an Android phone).

## The failing case first (Task 1)

Before the fix, the founder's case failed. That case is Slate in the app with the browser set to light.

```
Error: slate with the browser light: the panel is the theme's --surf-panel
- Expected [18, 20, 26]   (Slate's panel)
+ Received [33, 33, 38]   (Clerk's own grey, #212126)
```

After the fix the same case passed. It then grew to six cases on three devices, 18 of 18 passing. The six cases:
- Daylight with the browser dark
- Chalk with the browser dark
- Slate with the browser light
- Phosphor with the browser light
- System with the browser light
- System with the browser dark

Each case checks two things:
- the panel is the theme's own panel colour;
- every heading, the intro sentence, Choose a file… and Delete my account… read at 4.5:1 or better on it, and Export my
  designs' words read at 4.5:1 or better on the button itself.

Contrast worked out from the theme colours at plan time (WCAG 2 ratio):

| Pairing | Daylight | Chalk | Slate | Phosphor |
|---|---|---|---|---|
| words on the panel | 14.46 | 14.46 | 16.71 | 9.71 |
| grey words on the panel | 6.28 | 6.28 | 7.69 | 6.32 |
| Export my designs' words on the button | 7.21 | 5.40 | 7.73 | 6.32 |
| warning colour on the panel (and words on a warning button) | 6.31 | 6.31 | 8.63 | 16.75 |
| Clerk's links and primary buttons | 6.77 | 10.57 | 5.14 | 7.00 |
| the confirmation box's edge (needs 3:1) | 4.13 | 4.13 | 3.70 | 3.80 |
| before: Daylight words on the theme's panel | 14.46 | 14.46 | 1.27 | 1.39 |

## The real panel: pictures and ratios to come from the founder's own sign-in

**No test account was created.** The plan was to sign up a throwaway account on the development Clerk instance and
picture the real panel. On 2026-12-15 Clerk answered that sign-up with a Cloudflare "Verify you are human" check, and
the founder chose to keep that check on.
- The scripted sign-up stopped at the check, so Clerk created no user: nothing to delete.
- The scratch script and its note of the address were deleted afterwards.
- No password was ever written down (it was a generated password, held only in memory).

Instead, the founder signs in himself, in the browser pane on this checkout's local copy. The orchestrator then takes
the real-panel pictures and measures the real panel's ratios, and **appends them to this summary**. That covers:
- Profile and Your data in each theme, with the browser light and dark, on a computer and an iPhone size;
- Security, the avatar menu and the sign-in box;
- Import's response and the delete confirmation;
- one picture with the colour block switched off, to show the old fault on real Clerk.

One real-Clerk sight was already captured while the sign-up was being tried. On the development instance, in Daylight,
the sign-in box's Continue button is drawn in the app's sage ink, not Clerk's dark grey, so the colour block reaches
real Clerk.

<human-check>Once this is live, the founder opens Account → Your data on his own browser in Slate and in Daylight and
reads every heading and button.</human-check>

## Gate (each run on its own, exit line read)

| Step | Result | EXIT |
|---|---|---|
| `npm run lint` (whole repo) | 0 errors, 1 warning that was already there (`lib/db/import-designs-action.test.ts`, an unused name) | 0 |
| `npx tsc --noEmit` | clean | 0 |
| scoped vitest (the 12 paths the plan lists) | 14 files, 365 tests passed | 0 |
| `PW_PORT=3150` Playwright: account-your-data-theme, phone-account, app-settings, desktop-baseline, on desktop, iPhone and Android | 54 passed, 18 skipped (each spec's own per-device skips); no screenshot baseline changed | 0 |
| `npm run test:e2e:prod` (includes the new your-data-stand-in spec on all three devices) | 57 passed, 3 skipped | 0 |

Ports 3100, 3107, 3150 and 3151 were all free at the end. No server is left running.

## Commits

- `7ad00ce1`: the account panel's Your data heading now reads in a dark theme. This adds the Clerk colour block, the
  stand-in page, the switch for it, and the first browser case.
- `cbdbacd4`: every word on Your data now reads in all four themes, light or dark. This moves every colour to the live
  theme, retires D-05, adds the unit contracts and grows the browser cases to six on three devices.
- `80d2ca0b`: proves the test-only Your data page never reaches the live site.

## Deviations from Plan

- **[Authentication gate] Task 3's real-panel pictures and measurements were not taken by the executor.** Clerk's
  development instance requires a Cloudflare human check on sign-up. The founder kept it on and ruled no account, no
  Testing Tokens and no workaround. The pictures folder, the 40 matrix pictures, the extras and the real panel's
  measured ratios move to the orchestrator, after the founder signs in in the browser pane. Steps B.5 to B.9 (the
  pictures, the measurements and deleting the account) did not run, and nothing needed deleting.
- **The confirmation box's focus ring has no gap.** It takes the theme's accent ink and a panel-coloured offset colour,
  but no 2-dot offset width, so in Daylight it focuses exactly as it did. The buttons keep their 2-dot offset, now
  panel-coloured, so a dark theme shows no white halo.
- **The contract test is wider than "no ramp colour".** The new source-contract test also refuses hex and rgb colours
  and Tailwind's own palette colours in the four account files, and requires surf colours in the three that draw.

## Self-Check: PASSED

- The files exist: `app/test-your-data/page.tsx`, `e2e/account-your-data-theme.spec.ts` and
  `e2e/prod/your-data-stand-in.spec.ts`.
- The commits exist: 7ad00ce1, cbdbacd4 and 80d2ca0b.
- `app/globals.css` declares exactly 8 `--clerk-color-*: var(--surf-*)` lines.
- `nav-auth-control.tsx` is unchanged.
