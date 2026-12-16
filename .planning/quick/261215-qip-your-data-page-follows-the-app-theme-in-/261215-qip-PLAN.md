---
quick_id: 261215-qip
slug: your-data-page-follows-the-app-theme-in-
date: 2026-12-15
type: quick
status: planned
phase: quick-261215-qip
plan: 01
wave: 1
depends_on: []
files_modified:
  - app/globals.css
  - components/account/your-data-classes.ts
  - components/account/your-data-page.tsx
  - components/account/import-designs-view.tsx
  - components/account/import-designs-view.test.ts
  - app/test-your-data/page.tsx
  - playwright.config.ts
  - e2e/account-your-data-theme.spec.ts
  - e2e/prod/your-data-stand-in.spec.ts
  - .planning/quick/261215-qip-your-data-page-follows-the-app-theme-in-/pictures/
  - .planning/quick/261215-qip-your-data-page-follows-the-app-theme-in-/261215-qip-SUMMARY.md
autonomous: true
requirements: [qip-R1, qip-R2, qip-R3, qip-R4, qip-R5]

estimate:
  tokens: 175000
  raw_tokens: 175000
  tasks: 3
  confidence: low
  # estimate-calibration: factor 1, 0 samples (min 3). Task 1 (about 40k): the stand-in route, the flag, one red then
  # green browser case, the Clerk colour block. Task 2 (about 45k): three files of class swaps, the retirement notes, the
  # source-contract tests, six browser cases on three projects. Task 3 (about 90k): the real-Clerk picture script, a
  # throwaway sign-up, about 54 pictures looked at (shot at CSS scale, about 30k of it), the production proof, the scoped
  # gate and the SUMMARY.

must_haves:
  truths:
    - "qip-R1: In every app theme (System, Daylight, Chalk, Slate, Phosphor), whichever colour scheme the browser is set to, Clerk's account panel (Profile, Security, Your data) and the avatar menu draw on the theme's own panel colour with the theme's own ink, muted ink and accent ink. A panel opened in theme X reads in theme X. The sign-in box Clerk draws follows the same colours, because Clerk's colour variables are set once on the page root in app/globals.css. No colour is passed to Clerk from JavaScript anywhere."
    - "qip-R2: On the Your data page, every coloured piece draws in the live theme colours, with no Daylight ramp colour and no literal white left: the heading, the three section titles, the body sentences, Export my designs, Choose a file…, Delete my account…, the confirmation field, its filled delete button and Keep my account, the status lines, and Import's preview with its tick box. Every word reads at 4.5:1 or better against what it sits on, in all four themes. In Daylight the page looks exactly as it does today."
    - "qip-R3: D-05 of quick 261006-g4u (Clerk's panel is white in every app theme, so the page pins Daylight colours) is retired with a dated note, in words, in every file that cited it: your-data-classes.ts, your-data-page.tsx, import-designs-view.tsx and import-designs-view.test.ts. Phase 10's unrelated D-05 in nav-auth-control.tsx, the avatar's 44-dot hit area, is untouched."
    - "qip-R4: The browser suite runs signed out on fake Clerk keys and cannot open Clerk's panel. Instead, a test-only page at /test-your-data draws the real Your data page on the exact background expression Clerk's card uses. In six cases (Daylight and Chalk with the browser dark, Slate and Phosphor with the browser light, System both ways), on desktop, iPhone and Android, the Your data heading and the Choose a file… button's words reach a contrast ratio of at least 4.5:1 against the panel's computed background. The panel's background equals the theme's own panel colour. In a production build that page is a plain not-found page."
    - "qip-R5: The executor takes pictures against the real development Clerk instance, signed in with a throwaway +clerk_test account that it creates and later deletes. The pictures are Profile and Your data in 5 themes × 2 browser schemes × desktop and iPhone (40), plus Security, the avatar menu, the sign-in box, Import's response, the delete confirmation, and one picture with the mapping switched off to show the old fault on real Clerk. The executor looks at every picture. The real panel's measured ratios are written into the SUMMARY. The scoped gate is green, and the SUMMARY tells a shaper in plain English what the panel looks like in each theme."
  artifacts:
    - path: "app/globals.css"
      provides: "Clerk's colour variables mapped onto the surf contract in the DERIVED :root block, outside @theme"
      contains: "--clerk-color-background: var(--surf-panel)"
    - path: "components/account/your-data-classes.ts"
      provides: "the page's shared class strings in live surf colours, with the D-05 retirement note"
      contains: "text-surf-ink"
    - path: "app/test-your-data/page.tsx"
      provides: "the test-only stand-in: the real Your data page on Clerk's own card background expression"
      contains: "SHAPER_YOUR_DATA_STAND_IN"
    - path: "e2e/account-your-data-theme.spec.ts"
      provides: "the six-case contrast assertion on three projects"
      contains: "emulateMedia"
    - path: "e2e/prod/your-data-stand-in.spec.ts"
      provides: "proof the stand-in is a not-found page in a production build"
      contains: "toBe(404)"
  key_links:
    - from: "app/globals.css (DERIVED :root block)"
      to: "Clerk's UI 1.x default colours, written var(--clerk-color-X, light-dark(...))"
      via: "CSS custom properties inherited from :root; a set --clerk-color-X replaces Clerk's light-dark fallback"
      pattern: "--clerk-color-"
    - from: "components/account/your-data-classes.ts"
      to: "the @theme static bridge (--color-surf-*)"
      via: "Tailwind surf-* utilities"
      pattern: "surf-"
    - from: "app/test-your-data/page.tsx"
      to: "components/account/your-data-page.tsx"
      via: "renders YourDataPage inside a box painted var(--clerk-color-background, light-dark(#ffffff, #212126))"
      pattern: "YourDataPage"
    - from: "e2e/account-your-data-theme.spec.ts"
      to: "/test-your-data and lib/theme.ts THEME_STORAGE_KEY"
      via: "addInitScript theme + emulateMedia colorScheme + computed-colour WCAG ratio"
      pattern: "THEME_STORAGE_KEY"
---

<objective>
Fix the fault the founder found on the live site (2026-12-14, a screenshot, a dark theme, Chrome on a Mac). In the Account
dialog's Your data page, the headings `Your data`, `Export my designs`, `Import my designs`, `Delete my account` and the
`Choose a file…` button's words are dark navy on a dark panel, near-invisible.

The founder's ruling (2026-12-15, chosen over "pin the panel light"): **follow the app's theme.** The whole Clerk
account panel (Profile, Security, Your data) matches the theme the shaper picked in the app, light or dark. The Your data
page draws in the same live colours.

What changes for a shaper:
- The account panel is painted in the app's own colours: Daylight's white with navy words and sage-dark buttons, Chalk's
  white with blue-ink buttons, Slate's near-black with near-white words and blue buttons, Phosphor's black with green
  words. System follows the device: Daylight when it is light, Slate when it is dark.
- Every word on Your data reads in every theme.
- Clerk's own sign-in box and the avatar menu follow too.
- Daylight looks the same as today, except that Clerk's own dark-grey buttons (Continue, Save) become the app's sage
  ink.

Output:
- Clerk's colour variables mapped in app/globals.css.
- The Your data page's colours moved to the live theme colours.
- D-05 retired with notes.
- A test-only stand-in page and a six-case contrast spec on three projects.
- A production proof that the stand-in is dead in a production build.
- About 54 pictures of the real Clerk panel.
- The green scoped gate, and an uncommitted SUMMARY.
</objective>

<execution_context>
@$HOME/.claude/gsd-core/workflows/execute-plan.md
@$HOME/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@CLAUDE.md
@.planning/todos/pending/2026-12-14-your-data-page-unreadable-on-a-dark-clerk-panel.md
@components/account/your-data-classes.ts
@components/account/your-data-page.tsx
@components/account/import-designs-view.tsx
@components/account/your-data-copy.ts
@app/test-rack/page.tsx
@e2e/prod/test-rack.spec.ts

Read only these parts of the larger files:
- app/globals.css lines 1-73 (the theming header and the dark variant), 412-470 (the theme blocks' rules and the default
  light block) and 795-875 (the DERIVED :root block, with shadcn's mapping onto the surf palette). This plan's Clerk
  block follows that shadcn precedent.
- components/account/import-designs-view.test.ts lines 127-200 (the status-line colours and the source contract).
- playwright.config.ts lines 18-95 (the webServer env block and its stand-in flags).
- lib/theme.ts lines 1-60 (THEMES, THEME_STORAGE_KEY, and System's defaults).
- e2e/app-settings.spec.ts around lines 160-195 (the `liveColour` probe pattern and `emulateMedia`).

## Before anything: where and how

- **Branch and checkout.** Work on branch `premium-branding` in the main checkout, `/Users/kontoes/Code/shaper`
  (HEAD `e9b06928` when planned; the plan's own commit sits on top). Not a worktree: Task 3 needs the development Clerk
  keys, which only the main checkout's own environment holds, and no agent may copy or name that file. So no
  `IS_WEBPACK_TEST`.
- **Paths.** Never `cd` anywhere. Use absolute paths and `git -C /Users/kontoes/Code/shaper`.
- **Environment files.** Never read, print or name any environment file in a Bash command. `npm run dev`, `next build`
  and `next start` load their own settings.
- **Staging.** Stage files by explicit path only. Never stage `marketing/README.md`, `marketing/email/`,
  `brand/inter/dtf-shirt/` (the founder's own work in progress) or anything under `db/seed/blanks/3D_blank_files/`, and
  never touch that folder at all.
- **Commits.** Write each commit message to a file in your scratchpad and commit with
  `git -C /Users/kontoes/Code/shaper commit -F <file>`. Every message is plain English for a shaper: what the panel or
  page now looks like, not which component changed. Each ends with the line
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **Push and SUMMARY.** Never push. Leave the SUMMARY uncommitted; the orchestrator commits it.
- **Ports.** The browser suite runs with `PW_PORT=3150`. Before the first run, `lsof -nP -iTCP:3150 -sTCP:LISTEN` must be
  empty. The suite reuses an existing server, and an old server without this plan's new flag would serve a 404 for the
  stand-in. Only one `next dev` can run per checkout. If a `next dev` started from `/Users/kontoes/Code/shaper` is
  already listening (check each listening node pid with `lsof -a -p <pid> -d cwd`), it is the founder's. Do not stop it:
  report it to the orchestrator as a blocker. Never list one spec twice in one Playwright command.

## Why the panel went dark (established at plan time from the installed packages; do not re-research)

- **What loads.** `@clerk/nextjs` 7.8.2 loads Clerk's UI script at runtime from Clerk's CDN at the major tag
  `@clerk/ui@1`. `versionSelector` in `node_modules/@clerk/shared/dist/versionSelector.mjs` returns the major version,
  and the loader is `loadClerkJsScript.mjs` lines 140-148. Today that tag is 1.47.6.
- **Clerk's default colours.** In that version every default colour is
  `var(--clerk-color-<name>, light-dark(<light>, <dark>))` (`@clerk/ui` 1.47.6, `dist/foundations/colors.js`). Examples:
  background `light-dark(#ffffff, #212126)` and foreground `light-dark(#212126, white)`.
- **How light-dark() decides.** `light-dark()` picks by the element's `color-scheme`. app/globals.css sets that on
  `:root` for each theme: light for Daylight, Chalk and the default; dark for Slate, Phosphor, and the default under a
  dark device.
- **So the panel goes dark exactly when the app is dark**, but in Clerk's own grey #212126 with white words. The page's
  Daylight ink lands on that grey at 1.11:1. The Clerk dashboard's theme is not involved. When quick 261006-g4u shipped
  (2026-10-06) the panel was white in every theme; a later 1.x release changed the defaults under the floating tag.
- **The documented lever.** Clerk documents these as public CSS variables ("Clerk CSS variables" on
  clerk.com/docs/nextjs/guides/customizing-clerk/appearance-prop/variables: every appearance variable is also a CSS
  variable, for example `--clerk-color-primary` for colorPrimary). Setting them on `:root` replaces Clerk's light-dark
  fallback everywhere Clerk draws, and they follow a theme switch live, even while the panel is open.
- **What must never happen.** A colour passed through `appearance.variables` in JavaScript would replace the CSS
  variable, so none may be passed anywhere.
- **Why some colours stay Clerk's own.** Clerk's solid danger button hard-codes white words
  (`dist/primitives/Button.js`, danger `accentContrast: $white`). White on the app's warning ink is 2.13:1 in Slate and
  1.20:1 in Phosphor, so Clerk's danger, success and warning colours stay Clerk's own. Its red #EF4444 is what Clerk
  draws today in both modes. It reads 3.76:1 on white (unchanged from today), 4.89:1 on Slate's panel and 5.35:1 on
  Phosphor's.

## The Clerk colour block (Task 1 writes it)

The block goes in the DERIVED `:root` block of app/globals.css, beside shadcn's mapping. Never put it inside
`@theme static`, and never in a ramp or a theme block. It takes these eight lines and no others:

| Clerk variable | Maps to | What Clerk paints with it |
|---|---|---|
| `--clerk-color-background` | `var(--surf-panel)` | the card, the page and the profile's side navigation |
| `--clerk-color-foreground` | `var(--surf-ink)` | words |
| `--clerk-color-muted-foreground` | `var(--surf-ink-muted)` | subtitles, inactive navigation items |
| `--clerk-color-primary` | `var(--surf-accent-ink)` | link words, the active navigation item, tabs, and the fill of primary buttons |
| `--clerk-color-primary-foreground` | `var(--surf-on-ink)` | words on a primary button (the ground colour) |
| `--clerk-color-neutral` | `var(--surf-ink)` | Clerk's borders, hover tints and avatar ground, all derived as see-through ink |
| `--clerk-color-input` | `var(--surf-panel)` | the inside of input boxes |
| `--clerk-color-input-foreground` | `var(--surf-ink)` | typed words |

Primary must be an `-ink`, never `--surf-accent`. Clerk uses it as link and navigation text, and Daylight's accent fill
is about 1.9:1 on white. Contrast is symmetric, so ground-coloured words on an accent-ink fill read at the same ratio as
accent-ink words on the ground.

Danger, success, warning, ring, border, muted, shadow, modal-backdrop and shimmer stay unset (reasons above; border and
ring follow neutral by Clerk's own rule).

## Colour mapping for the Your data page (Tasks 1 and 2 apply it)

Every Daylight ramp arbitrary value becomes the matching Tailwind surf utility. These are layer-3 bridge names, the only
layer components may touch.

| Today | Becomes | Why / Daylight result |
|---|---|---|
| ramp-daylight-line, as the section's top border | `border-surf-line-faint` | a section divider is decoration (the app's own rule); identical in Daylight |
| ramp-daylight-ink, as words | `text-surf-ink` | identical in Daylight |
| ramp-daylight-ink-muted | `text-surf-ink-muted` | identical in Daylight |
| ramp-daylight-accent-ink, as the focus ring | `focus-visible:ring-surf-accent-ink`, plus `focus-visible:ring-offset-surf-panel` | without it Tailwind's ring offset paints a white halo on a dark panel |
| ramp-daylight-accent with ramp-daylight-on-accent | `bg-surf-accent text-surf-on-accent` | Export my designs and Import |
| ramp-daylight-ink, as an outline with ramp-daylight-well on hover | `border-surf-ink text-surf-ink hover:bg-surf-well` | Choose a file…, Cancel, Keep my account |
| ramp-daylight-warning-ink, as Delete my account…'s outline and words | `border-surf-warning-ink text-surf-warning-ink hover:bg-surf-well` | |
| the filled delete button (warning-ink fill, literal white words) | `bg-surf-warning-ink text-surf-on-ink` | identical in Daylight (#ac3811 with #ffffff) |
| the field (ramp line border, literal white inside, ramp ink words) | `border-surf-line bg-surf-panel text-surf-ink`, ring as above | an input's edge is a control boundary, at least 3:1 |
| the status lines' warning and plain tones | `text-surf-warning-ink` / `text-surf-ink-muted` | |
| Import's preview words, warning lines and tick box | `text-surf-ink`, `text-surf-warning-ink`, `accent-surf-accent` | |

Keep the buttons and the field as plain elements, not the shared Button and Input (Claude's discretion: the smallest
change). `components/ui/input.css.test.ts` counts the shared Input's importers exactly.

## Contrast, computed at plan time (WCAG 2 ratio, from the ramp values in app/globals.css)

| Pairing | Daylight | Chalk | Slate | Phosphor |
|---|---|---|---|---|
| ink on panel | 14.46 | 14.46 | 16.71 | 9.71 |
| ink-muted on panel | 6.28 | 6.28 | 7.69 | 6.32 |
| on-accent on accent (Export) | 7.21 | 5.40 | 7.73 | 6.32 |
| warning-ink on panel, and ground words on a warning-ink fill | 6.31 | 6.31 | 8.63 | 16.75 |
| accent-ink on panel (Clerk's primary), and ground words on it | 6.77 | 10.57 | 5.14 | 7.00 |
| line on panel (the field's edge, needs 3:1) | 4.13 | 4.13 | 3.70 | 3.80 |
| TODAY'S FAULT: Daylight ink on the theme's panel | 14.46 | 14.46 | 1.27 | 1.39 |
| TODAY'S FAULT: Daylight ink / muted on Clerk's dark #212126 | 1.11 / 2.55 | | | |

Panel equals ground in all four themes, so the `on-ink` (= ground) words sit on the panel as well.
</context>

<tasks>

<task type="tracer">
  <name>Task 1: Tracer, Slate with the browser light: the Your data heading reads on a panel in the app's own colour</name>
  <files>app/test-your-data/page.tsx, playwright.config.ts, e2e/account-your-data-theme.spec.ts, app/globals.css, components/account/your-data-page.tsx</files>
  <read_first>app/test-rack/page.tsx (the stand-in route shape to copy), lib/models/rack-stand-in.ts lines 30-45 (the pure two-condition gate), playwright.config.ts lines 18-95, app/globals.css lines 795-875, components/account/your-data-page.tsx</read_first>
  <action>
**The order matters: build the stand-in and the failing case first, watch it fail, then fix.**

1. **The stand-in page, `app/test-your-data/page.tsx`.** Copy the practice rack's shape exactly.
   - Metadata: robots no-index and no-follow, title "Shaper Assistant — Your data stand-in".
   - Gate: `notFound()` unless `rackStandInRouteEnabled({ nodeEnv: process.env.NODE_ENV, flag: process.env.SHAPER_YOUR_DATA_STAND_IN })`
     is true. Reuse the rack's pure gate, which checks any flag. Keep `process.env.NODE_ENV` as that literal property
     access, so Next inlines "production" at build time and the page is provably dead there.
   - Markup: a scrolling `main` (`min-h-0 flex-1 overflow-y-auto`, padding). Inside it, one box marked
     `data-your-data-stand-in-panel`, centred, `max-w-2xl`, rounded, padded. Its inline style is
     backgroundColor `var(--clerk-color-background, light-dark(#ffffff, #212126))` and color
     `var(--clerk-color-foreground, light-dark(#212126, white))`. These are Clerk UI 1.47.6's own card expressions
     (dist/foundations/colors.js). So if this plan's colour block were ever removed, the stand-in would reproduce the
     founder's fault exactly, as Clerk would. The box holds `<YourDataPage />`.
   - Header comment: the page exists because the browser suite runs on fake Clerk keys and Clerk never draws its panel
     there (e2e/phone-account.spec.ts's header). Say where the two expressions come from, and that the page is dead in a
     production build (Task 3's spec proves it).
   - Do not add any other export to the page file. Next 16 rejects unknown page exports.
2. **The flag, `playwright.config.ts`.** In `webServer.env`, after `SHAPER_SHOP_STAND_IN`, add
   `SHAPER_YOUR_DATA_STAND_IN: "1"`. Give it a comment in the same shape as its neighbours: test-only, never set in
   Vercel or any env file, honoured only outside a production build, and stripped by playwright.prod.config.ts.
3. **The spec, `e2e/account-your-data-theme.spec.ts`, with one case for now: Slate with the browser set to light.**
   - Set up the page in this order: `page.emulateMedia({ colorScheme: "light" })`; an `addInitScript` that writes
     `THEME_STORAGE_KEY` (imported from lib/theme.ts) = "slate"; `page.goto("/test-your-data")`; wait for the heading
     (role heading, level 1, name `YOUR_DATA_COPY.heading`, imported from components/account/your-data-copy.ts) to be
     visible.
   - Measure in one `page.evaluate`:
     - The panel box's computed backgroundColor.
     - A probe div's computed backgroundColor, where the probe is painted `var(--surf-panel)` and appended to body (the
       `liveColour` pattern in e2e/app-settings.spec.ts).
     - The h1's computed color.
   - Turn every computed colour into RGB inside the page by painting it on a 1×1 canvas and reading the pixel. That copes
     with rgb(), color(srgb …) and any other form the browser returns.
   - Compute the WCAG 2 ratio in the spec: relative luminance with the 0.03928 / 12.92 / 2.4 sRGB rule, then
     (L1 + 0.05) / (L2 + 0.05).
   - Assert the panel's colour equals the probe's (the panel follows the app's theme, not the browser), and that the
     heading's ratio is at least 4.5. Each assertion's message names the theme, the scheme and the measured ratio.
   - Header comment: why a stand-in rather than the real panel, and that the case Slate with the browser light is the
     founder's failing case.
4. **Run it and see it fail.** Check port 3150 first (see context). Run
   `PW_PORT=3150 npx playwright test e2e/account-your-data-theme.spec.ts --project=desktop`. It must FAIL. The panel is
   Clerk's #212126 rather than Slate's panel colour, and the ratio is about 1.1. Record the failure line for the
   SUMMARY. If it passes, stop and report: the stand-in does not reproduce Clerk.
5. **The Clerk colour block, `app/globals.css`.** In the DERIVED `:root` block, after shadcn's chart and sidebar lines,
   add the eight lines from the context's "Clerk colour block" table, exactly as given. Put a comment block above them,
   written like shadcn's, saying:
   - Clerk's UI draws every colour as its own CSS variable with a light-dark fallback, and the app's color-scheme picks
     the fallback. That is why the panel turned Clerk's grey in a dark theme (the founder's report, 2026-12-14).
   - These lines hand Clerk the live surf contract instead, so every Clerk surface (the account panel, the avatar menu,
     the sign-in box) follows the shaper's theme, including a switch made while a panel is open (the founder's ruling,
     2026-12-15, quick 261215-qip).
   - Primary is the accent INK, because Clerk paints link and navigation words with it.
   - Danger, success and warning stay Clerk's own, because its danger button hard-codes white words (the ratios from the
     context).
   - Never pass a colour through Clerk's `appearance.variables` in JavaScript: a colour given there replaces these.

   Do not touch `@theme static`, any ramp, or any theme block.
6. **The heading, `components/account/your-data-page.tsx`.** Change the page root's and the h1's word colour from the
   Daylight ink to `text-surf-ink`. Leave every other colour for Task 2.
7. **Run the same command again.** It must PASS.
8. **Commit** the five files. Example message: "The account panel's Your data heading now reads in a dark theme: Clerk's
   panel takes the app's own colours".
  </action>
  <verify>
    <automated>PW_PORT=3150 npx playwright test e2e/account-your-data-theme.spec.ts --project=desktop</automated>
  </verify>
  <acceptance_criteria>
    - The first run, before steps 5-6, failed on the panel colour or a ratio near 1.1. The failure line is noted for the SUMMARY.
    - The second run passes.
    - `grep -c "SHAPER_YOUR_DATA_STAND_IN" /Users/kontoes/Code/shaper/playwright.config.ts` is 1, and the same grep on app/test-your-data/page.tsx is at least 1.
    - `grep -cE "^[[:space:]]*--clerk-color-[a-z-]+: var\(--surf-[a-z-]+\);" /Users/kontoes/Code/shaper/app/globals.css` is 8.
    - `npx tsc --noEmit` passes.
  </acceptance_criteria>
  <done>With the app on Slate and the browser set light, the stand-in panel draws in Slate's own panel colour, and the Your data heading reads at 4.5:1 or better on it (desktop). Committed.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: Every colour on the Your data page follows the theme; D-05 retired; six cases on three projects</name>
  <files>components/account/your-data-classes.ts, components/account/your-data-page.tsx, components/account/import-designs-view.tsx, components/account/import-designs-view.test.ts, e2e/account-your-data-theme.spec.ts</files>
  <read_first>components/account/import-designs-view.test.ts lines 127-200, components/account/import-designs-view.tsx, components/account/import-designs-section.tsx (check it names no colour of its own)</read_first>
  <behavior>
    - The source contract (comments stripped, with the file's own `stripComments`) finds no ramp variable, and no literal white or black colour class, in your-data-classes.ts, your-data-page.tsx, import-designs-view.tsx and import-designs-section.tsx. Every colour these files name is a `surf-` utility.
    - The import view's warning status line carries `text-surf-warning-ink`, and its plain line carries `text-surf-ink-muted`.
    - app/globals.css declares exactly the eight Clerk colour variables, each pointing at a `var(--surf-…)` token. Every one sits in a plain `:root` block, and none sits inside the `@theme static` block (region-scoped: slice the file from `@theme static {` to its closing brace and assert no `--clerk` inside that slice). None of Clerk's danger, success or warning colours is declared.
    - Neither app/layout.tsx nor components/auth/nav-auth-control.tsx passes a `variables` key in a Clerk `appearance` prop (comments stripped), so nothing in JavaScript can override the CSS.
  </behavior>
  <action>
**Tests first.**

1. In `components/account/import-designs-view.test.ts`:
   - The status-line test: rename it and change its two expectations to the surf utilities above.
   - The source-contract test "names no colour but the Daylight ramp's": rewrite it to the first behaviour bullet,
     reading all four account files, and rename it to say the page follows the app's theme. Above it, add a one-line
     comment saying quick 261215-qip retired D-05 on the founder's ruling of 2026-12-15.
   - Add two tests in the same describe for the globals.css and the appearance-prop bullets. They read files with the
     helper already there.
   - Run `npx vitest run components/account` and see the new expectations fail.

**Then the colours, from the context's mapping table.**

2. In `your-data-classes.ts`, `your-data-page.tsx` and `import-designs-view.tsx`, change every Daylight ramp arbitrary
   value, the field's literal white inside, and the delete button's literal white words to the surf utilities in the
   context's mapping table. That includes the focus-ring offset colour on the shared button base and on the field.

**Retire D-05 in words, everywhere it was cited.**

3. Write each note in words only. Never write a ramp variable's name in a comment: the contract test strips comments, but
   a grep reviewer does not.
   - In the header of `your-data-classes.ts`, replace "Daylight colours only (D-05): Clerk's panel is white in every app
     theme" with a note along these lines: the page once pinned the Daylight colours because Clerk's panel was white in
     every theme (D-05, quick 261006-g4u); that was retired 2026-12-15 (quick 261215-qip, the founder's ruling) when
     Clerk's panel began to follow the page's colour scheme; Clerk now takes the app's own theme colours from
     app/globals.css, so the page draws in the live theme colours.
   - Rewrite the D-05 paragraph in `your-data-page.tsx`'s header the same way. Keep its sentence about plain elements,
     now giving the reason as the shared Input's importer count, not the colours.
   - Rewrite the D-05 sentence in `import-designs-view.tsx`'s header the same way.
   - Do not touch `components/auth/nav-auth-control.tsx`. Its D-05 is Phase 10's ruling on the avatar's 44-dot hit area,
     a different decision.

**Then the browser cases.**

4. Grow `e2e/account-your-data-theme.spec.ts` to a table of six cases, one test per case:
   - daylight with the browser dark
   - chalk with the browser dark
   - slate with the browser light
   - phosphor with the browser light
   - system with the browser light (no stored theme: write nothing to storage)
   - system with the browser dark

   Each case asserts:
   - The panel equals the live `--surf-panel` probe.
   - At least 4.5 against the panel's computed background for: the h1; each of the three section titles (h2, names from
     YOUR_DATA_COPY); the intro sentence; the `Choose a file…` button's words (role button, name
     `YOUR_DATA_COPY.import.button`); and the `Delete my account…` button's words (YOUR_DATA_COPY.delete.button).
   - At least 4.5 for the Export my designs button's words against that button's OWN computed background.

   Keep the helpers from Task 1.
5. Run the spec on all three projects (no --project flag). All 18 must pass.
6. Run `npx vitest run components/account components/auth lib/theme.test.ts lib/privacy/wiring.test.ts lib/legal/wiring.test.ts`
   and `npx tsc --noEmit`.
7. **Commit** the five files. Example message: "Every word on the account panel's Your data page now reads in all four
   themes, light or dark".
  </action>
  <verify>
    <automated>npx vitest run components/account components/auth lib/theme.test.ts lib/privacy/wiring.test.ts lib/legal/wiring.test.ts &amp;&amp; PW_PORT=3150 npx playwright test e2e/account-your-data-theme.spec.ts</automated>
  </verify>
  <acceptance_criteria>
    - The new contract expectations failed before step 2 and pass after it.
    - The spec passes 18 of 18 (six cases × desktop, iphone, android).
    - Each comment-stripped account file has no ramp variable and no literal white: the contract test is the gate, and on top of it, `grep -v '^\s*\*' /Users/kontoes/Code/shaper/components/account/your-data-page.tsx | grep -v '^\s*//' | grep -c "ramp-daylight"` is 0.
    - nav-auth-control.tsx is unchanged (`git -C /Users/kontoes/Code/shaper diff --stat HEAD~2 -- components/auth/nav-auth-control.tsx` is empty).
  </acceptance_criteria>
  <done>The whole Your data page, including Import's preview and the delete confirmation, draws in the live theme colours. Its words read at 4.5:1 or better in every theme whatever the browser's scheme, on three projects. D-05's retirement is written where D-05 was. Committed.</done>
</task>

<task type="auto">
  <name>Task 3: The real Clerk panel in every theme, pictured and measured; the stand-in proven dead in production; the gate; the SUMMARY</name>
  <files>e2e/prod/your-data-stand-in.spec.ts, .planning/quick/261215-qip-your-data-page-follows-the-app-theme-in-/pictures/, .planning/quick/261215-qip-your-data-page-follows-the-app-theme-in-/261215-qip-SUMMARY.md</files>
  <read_first>e2e/prod/test-rack.spec.ts, components/community/display-name-dialog.tsx lines 1-30 (it cannot be dismissed: a new account must save a name), components/account/your-data-copy.ts</read_first>
  <action>
**A. The production proof.**

1. Write `e2e/prod/your-data-stand-in.spec.ts` as a copy of e2e/prod/test-rack.spec.ts's shape: `/test-your-data`
   answers 404 with the not-found heading, and the Your data heading is absent. Its header says the address is hard-coded
   because a Next page file may export nothing else.

**B. The real panel: pictures and measurements. This happens before the gate, because a picture can send you back to fix
something.**

2. **Start a development server with real keys.** Check that nothing from this checkout is serving (see context), and
   that `lsof -nP -iTCP:3151 -sTCP:LISTEN` is empty. Start `npm run dev -- --port 3151` from the repo root in the
   background. That is the development Clerk instance and the development database, never production.
3. **Write the picture script** as an `.mjs` file in your scratchpad, never in the repo. It imports `chromium`, `webkit`
   and `devices` by absolute path from `/Users/kontoes/Code/shaper/node_modules/playwright/index.mjs`, and runs with
   `node`.
4. **Sign in once.**
   - Open `http://localhost:3151/` in Chromium (Desktop Chrome, 1280×800) and press the top bar's Sign in.
   - Use a throwaway address `qip-<random>+clerk_test@example.com`. On a development instance Clerk sends no email, and
     the code is 424242. If Clerk asks for a password or a name, generate them in the script. Keep everything only in
     memory and the scratchpad.
   - The Pick a display name popup cannot be dismissed. Save a name such as `QIP Test <random digits>`.
   - Save the browser state to the scratchpad.
   - **If Clerk refuses the scripted sign-up** (a CAPTCHA, or sign-ups switched off), stop and return an authentication
     gate to the orchestrator saying exactly what is needed. Do not work around it.
5. **The main pictures: 40 combinations.** Loop over:
   - preference: system, daylight, chalk, slate, phosphor
   - browser scheme: light, dark
   - device: desktop (Chromium, 1280×800) and iPhone (`devices["iPhone 14"]`, which is WebKit)

   For each combination, make a fresh context from the saved state, with `colorScheme` set:
   - Write the preference to `shaper-theme` in localStorage with `addInitScript`, or remove it for System.
   - Open `/`.
   - Open the avatar (`.cl-userButtonTrigger`), choose Manage account, then:
     - Picture the Profile page.
     - Choose Your data in the panel's side navigation, and picture it.
   - Desktop: screenshot Clerk's panel element only. Find its `cl-` class on the page (Clerk names every element
     `cl-<name>`, for example the modal content or the card box).
   - iPhone: screenshot the viewport with `scale: "css"`, to keep each picture small.
   - Save as `pictures/{desktop|iphone}-{preference}-{light|dark}-{profile|your-data}.png` in the quick folder.

   If the WebKit context does not come up signed in from the saved state, sign in again in that context with the same
   address and code. If WebKit cannot sign in at all, take the iPhone set in Chromium with the iPhone 14 viewport and
   touch settings, and say so in the SUMMARY.
6. **Measure on each Your data picture.**
   - Walk up from the h1 to the first ancestor with a non-transparent computed background. That is Clerk's real page
     surface.
   - Record that colour, the live `--surf-panel` probe colour, and the WCAG ratio of the h1's words and of
     `Choose a file…`'s words against that surface.
   - On the Profile page, also measure Clerk's own page title.
   - Every ratio must be at least 4.5, and the surface must equal `--surf-panel`. If either fails, fix it and re-run
     Task 2's spec: for example, a Clerk element that paints its own fixed colour gets one more line in the Clerk block,
     always a `var(--surf-…)`.
7. **Extra pictures, desktop unless named.** Save each in the same folder.
   - (a) `desktop-slate-light-your-data-without-mapping.png`: the old fault on real Clerk. Add a style tag that sets the
     eight Clerk variables to `initial` (an unset variable, so Clerk's own fallback takes over).
   - (b) Security in daylight-dark, slate-light and phosphor-light.
   - (c) The avatar menu open in daylight-dark and slate-light.
   - (d) The sign-in box, signed out in a fresh context, in daylight-dark, slate-light and phosphor-light.
   - (e) Import's response: press Export my designs, save the download to the scratchpad, give that file to the Your
     data page's hidden file input with setInputFiles, and picture whatever Import shows, in daylight-dark and
     slate-light. Then press its Cancel if it offers one. Never press Import.
   - (f) The delete confirmation: press Delete my account…, picture it in daylight-dark, slate-light and phosphor-light,
     then press Keep my account.
8. **Look at every picture yourself with the Read tool**, all of them, before going on. Every word must be legible and
   every panel must be the theme's own colour, with no white halo and no Clerk grey. Note anything odd, and fix it or
   report it.
9. **Finally, delete the throwaway account** through Your data → Delete my account…, typing the confirmation word. This
   wipes its development-database rows and its development Clerk user. If that fails, put the address in the SUMMARY so
   the founder can remove it by hand.
10. **Clean up.** Delete the saved browser state and the downloaded file from the scratchpad. Stop the 3151 server
    (`kill` its pid) and confirm the port is free.

**C. The gate.**

11. Run each step in its own call, and read every exit line:
    1. `npm run lint`
    2. `npx tsc --noEmit`
    3. `npx vitest run components/account components/auth lib/theme.test.ts lib/privacy/wiring.test.ts lib/legal/wiring.test.ts lib/error-pages/wiring.test.ts lib/models/rack-stand-in.test.ts components/ui/input.css.test.ts components/design/shell-variant.css.test.ts components/rails/view-full-sized-dialog.css.test.ts components/setup/rack-source.test.ts components/rocker/rocker-view-frame.test.ts`.
       These are the suites that read app/globals.css, the account files, or the stand-in gate.
    4. `PW_PORT=3150 npx playwright test e2e/account-your-data-theme.spec.ts e2e/phone-account.spec.ts e2e/app-settings.spec.ts e2e/desktop-baseline.spec.ts`.
       phone-account is the one spec on the account control. app-settings checks the theme machinery. desktop-baseline
       proves the globals.css block moved no pixel on the design screens.
    5. After checking `lsof -nP -iTCP:3107 -sTCP:LISTEN` is empty: `npm run test:e2e:prod`.

    No baseline should change, because Clerk never draws under the suite. If one does, open its diff.png, and update only
    that snapshot if the change is right. Say so in the SUMMARY.
12. **Commit** the production spec and the pictures folder. Example message: "Pictures of the account panel in every
    theme, light and dark, on a computer and an iPhone; the test-only Your data page is proven absent from the live
    site".

**D. The SUMMARY.**

13. Write `261215-qip-SUMMARY.md` in plain English for a shaper, and leave it uncommitted. It covers:
    - What the panel looks like now in each theme: Daylight, Chalk, Slate, Phosphor, and System on a light and a dark
      device.
    - That every Clerk surface follows: the account panel's three pages, the avatar menu and the sign-in box. A theme
      switch made while a panel is open recolours it at once.
    - What stays Clerk's own and why: its red for delete warnings, its green and orange notices, and the dim behind the
      panel.
    - The one visible change in Daylight: Clerk's dark-grey buttons are now the app's sage ink.
    - The table of measured ratios from the real panel.
    - The Task 1 red line.
    - The picture list, with the without-mapping picture called out.
    - The throwaway account's address and that it was deleted.
    - D-05's retirement.
    - The gate's exit lines.

    Add a `<human-check>` line for the founder: open the account panel on his own browser in Slate and in Daylight once
    this is live.
  </action>
  <verify>
    <automated>PW_PORT=3150 npx playwright test e2e/account-your-data-theme.spec.ts e2e/phone-account.spec.ts e2e/app-settings.spec.ts e2e/desktop-baseline.spec.ts &amp;&amp; npm run test:e2e:prod</automated>
    <human-check>The founder opens Account → Your data on the live site in Slate and in Daylight and reads every heading.</human-check>
  </verify>
  <acceptance_criteria>
    - `ls /Users/kontoes/Code/shaper/.planning/quick/261215-qip-your-data-page-follows-the-app-theme-in-/pictures/ | grep -cE '^(desktop|iphone)-(system|daylight|chalk|slate|phosphor)-(light|dark)-(profile|your-data)\.png$'` is 40.
    - The without-mapping picture exists.
    - The SUMMARY's ratio table holds 20 Your data rows, each at least 4.5, with the surface equal to `--surf-panel`.
    - Lint, tsc, the scoped vitest run, the scoped Playwright run and `npm run test:e2e:prod` all exit 0, each read in its own call.
    - No server is left on 3150, 3151 or 3107. No session file or download is left in the scratchpad.
  </acceptance_criteria>
  <done>The real Clerk panel, pictured in every theme and both browser schemes on a computer and an iPhone, reads in the shaper's theme, with measured ratios. The test-only page is proven absent from a production build. The scoped gate is green, and the SUMMARY is written for a shaper.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| browser → /test-your-data | a test-only page that draws the account page's real controls, which call server actions |
| picture script → development Clerk instance | an agent creates and deletes a throwaway account on the development instance |
| app/globals.css → Clerk's injected styles | the page's CSS variables steer a third party's colours |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-qip-01 | Elevation of privilege / Information disclosure | app/test-your-data/page.tsx reachable on the live site | high | mitigate | `rackStandInRouteEnabled` on the literal `process.env.NODE_ENV` plus the flag `SHAPER_YOUR_DATA_STAND_IN`, which is set only in playwright.config.ts's webServer.env (stripped by playwright.prod.config.ts). e2e/prod/your-data-stand-in.spec.ts proves a 404 on a production build. |
| T-qip-02 | Information disclosure | the stand-in's Export and Delete buttons | low | accept | They call the same server actions as the real page. Those actions read the session on the server and answer signed-out to a signed-out visitor, and the stand-in is dead in production (T-qip-01). |
| T-qip-03 | Spoofing / Tampering | the throwaway +clerk_test account | medium | mitigate | Development instance only (port 3151 dev server); never production. A +clerk_test address, so no email is sent. Deleted at the end through Delete my account, or reported by address in the SUMMARY if that fails. |
| T-qip-04 | Information disclosure | the saved browser session and any env values | medium | mitigate | Session state lives only in the scratchpad and is deleted after use, never committed. No env file is read, printed or named. Pictures show no secret (the panel shows only the throwaway's address). |
| T-qip-05 | Tampering | `--clerk-color-*` overriding Clerk's look | low | accept | Colours only. Clerk's red danger colour is deliberately left alone, so a destructive action never loses its legible white words. |
</threat_model>

<verification>
- Task 1's spec failed before the fix (recorded) and passes after.
- Task 2's spec passes 18 of 18 across six theme × scheme cases on desktop, iPhone and Android, and the source contract
  holds.
- Task 3: 40 matrix pictures and the extras exist and were each looked at. Every real-panel ratio is at least 4.5 and
  every surface equals `--surf-panel`. The production spec proves the stand-in 404s, and the scoped gate is green.
</verification>

<success_criteria>
- A shaper on Slate or Phosphor (or System on a dark device) opens Account → Your data and reads every heading, sentence
  and button. The panel is the app's own near-black or green-black, not Clerk's grey.
- On Daylight or Chalk, whatever the device's scheme, the panel stays white and reads exactly as it does today.
- No colour is passed to Clerk from JavaScript. Clerk's colour variables are set once on the page root, from the live
  theme.
</success_criteria>

<output>
Create `.planning/quick/261215-qip-your-data-page-follows-the-app-theme-in-/261215-qip-SUMMARY.md` (left uncommitted for the orchestrator).
</output>
