---
phase: quick-261212-w3q
plan: 01
subsystem: onboarding
status: complete
tags: [install, pwa, manifest, app-default-settings, display-name]
requires:
  - Phase 21's Pick a display name box (21-11, D-36)
  - quick 261202-v6c (every printout a PDF built in the browser)
provides:
  - How to install the app on the shaper's own device, in App Default Settings and the Pick a display name box
  - The bigger-screen sentence after it, on every device that gets one
  - An Install key wherever the browser has offered its own install
  - The manifest at standalone
affects:
  - components/app-settings-dialog.tsx
  - components/community/display-name-dialog.tsx
  - app/manifest.ts
  - app/layout.tsx
tech-stack:
  added: []
  patterns:
    - one pure, tested picker reads the browser's agent and touch points; the hook only reads the browser and hands its facts in
    - the browser's install offer kept once for the whole page in a module store, read with useSyncExternalStore
key-files:
  created:
    - lib/install/install-way.ts
    - lib/install/install-way.test.ts
    - lib/install/install-copy.ts
    - lib/install/install-copy.test.ts
    - lib/install/install-dismissal.ts
    - lib/install/install-dismissal.test.ts
    - components/install/install-offer.ts
    - components/install/install-offer-keeper.tsx
    - components/install/use-install-advice.ts
    - components/install/install-note.tsx
    - e2e/install-hint.spec.ts
    - e2e/helpers/install.ts
  modified:
    - components/app-settings-dialog.tsx
    - components/community/display-name-dialog.tsx
    - app/layout.tsx
    - app/manifest.ts
    - lib/site/metadata.ts
    - lib/site/metadata.test.ts
    - lib/site/home-screen-icon.test.ts
    - e2e/home-screen-icon.spec.ts
    - e2e/helpers/shop.ts
    - components/design/toolbar-tip.tsx
decisions:
  - "The manifest asks for standalone (the founder, 2026-12-12: \"yes, go standalone\") — every printout is a PDF since quick 261202-v6c, so the old Print reason is gone"
  - "The bigger-screen sentence follows the install sentence on every device that gets one, computers included (the founder, 2026-12-12: \"show it on computers too\")"
  - "Got it folds App Default Settings' group to its heading and Show how to install, remembered in this browser; the name box has no Got it and leaves the note out once Got it was tapped"
  - "The browser's own install offer is kept for the Install key but never cancelled, so Chrome's own install bar on Android keeps showing"
metrics:
  duration: "about 1 h 15 min"
  completed: 2026-12-13
actuals:
  tokens: 20200
  tasks: 5
  commits: 5
---

# Quick 261212-w3q: Install as an App Summary

**How to install Shaper Assistant as an app — on the shaper's own device — now shows in App Default Settings and in the
Pick a display name box, followed on every device by one sentence that a bigger screen helps; Chrome and Edge get an
Install key when they offer their own install, and the installed app now opens without the browser's bars.**

## What a shaper now sees

- **On an iPhone or iPad** (in Safari, Chrome, Edge or Firefox there — every browser on iOS adds to the Home Screen through
  Share): "tap Share (it may be in the page menu), then Add to Home Screen", then the bigger-screen sentence. No Install key
  ever, because no iPhone browser offers one.
- **On a Mac in Safari 17 or later:** "in the menu bar, choose File, then Add to Dock", then the bigger-screen sentence.
- **On a Windows computer (or a Mac, Linux or a Chromebook) in Chrome:** "in Chrome's menu, choose Cast, save, and share,
  then Install"; in Edge, "More tools, then Apps, then Install this site as an app". When the browser has offered its own
  install, those words become "install Shaper Assistant as an app, so it opens without the browser's bars" with an
  **Install** key that opens the browser's own install window. Used once, the key goes and the menu words come back.
- **On an Android phone or tablet:** "in the browser's menu, choose Install or Add to Home screen", or the Install key when
  the browser has offered one. Chrome's own install bar at the bottom of the screen still shows as well.
- **Firefox, Opera, Safari before 17, or any unknown browser on a computer:** nothing at all — there is no way to install
  there, so there is nothing to say.
- **Inside the installed app:** nothing, in either place. The moment the browser reports the app installed from the page,
  the words go too.

In **App Default Settings** it is its own group, INSTALL AS AN APP, after BLANK MAKERS and before the first hairline, with a
quiet **Got it**. Got it folds the group to its heading and **Show how to install**, remembered in this browser through
reloads; Show how to install brings the words back.

In the **Pick a display name box** the same two sentences sit, quieter, under a hairline between the Display name box and
Save. No Got it there, and no new button unless the browser has offered its own install (then Install joins Save and Sign
out, and pressing it never sends the name). Once Got it was tapped in App Default Settings on this browser, the box leaves
the note out. The box now scrolls inside itself on a short screen, so Save and Sign out are always in reach.

## The words as built (copied from `lib/install/install-copy.ts`)

Unchanged from the block the founder approved on 2026-12-12 ("words are fine").

| Key | Words |
|-----|-------|
| `group` | INSTALL AS AN APP |
| `how["ios-share"]` | For more drawing room, put Shaper Assistant on your Home Screen: tap Share (it may be in the page menu), then Add to Home Screen. |
| `how["mac-safari-dock"]` | For more drawing room, put Shaper Assistant in your Dock: in the menu bar, choose File, then Add to Dock. |
| `how.prompt` | For more drawing room, install Shaper Assistant as an app, so it opens without the browser's bars. |
| `how["chrome-menu"]` | For more drawing room, install Shaper Assistant as an app: in Chrome's menu, choose Cast, save, and share, then Install. |
| `how["edge-menu"]` | For more drawing room, install Shaper Assistant as an app: in Edge's menu, choose More tools, then Apps, then Install this site as an app. |
| `how["android-menu"]` | For more drawing room, install Shaper Assistant as an app: in the browser's menu, choose Install or Add to Home screen. |
| `biggerScreen` | A bigger screen helps a drawing program like this one: on a computer, an iPad or a phone held sideways, the board and its controls sit side by side. |
| `install` | Install |
| `gotIt` | Got it |
| `showHow` | Show how to install |

## The planner's seven choices (each easy to change)

1. The words live in their own file, `lib/install/install-copy.ts`, not the Shop's: they show for a signed-out visitor too.
2. App Default Settings' group sits after BLANK MAKERS and before the first hairline, so Imperial is still the pop-up's first
   control and ROCKER's Change Fit Rules still lands on WHICH BLANKS FIT.
3. Got it folds the group rather than removing it, so the words can always be found again in App Default Settings.
4. The name box has no Got it (it closes the moment a name is saved); it leaves the note out once Got it was tapped.
5. The bigger-screen sentence follows the install sentence everywhere — the founder's own ruling now ("show it on computers
   too").
6. Firefox, Opera, older Safari and unknown browsers on a computer get nothing at all.
7. The browser's own install bar keeps showing: the offer is kept for the Install key but not cancelled.

## The manifest: standalone, on the founder's ruling

`app/manifest.ts` now asks for `display: "standalone"` — the founder, 2026-12-12: "yes, go standalone". The installed app
opens as its own window without the browser's address bar and toolbars, and Chrome and Edge now offer their own Install
(which the Install key opens). The old reason against it — a Home Screen app ignores the page's own print call — no longer
applies, because since quick 261202-v6c every printout is a PDF built in the browser. Every comment and test name that
said this mode stops Print from working was rewritten (`app/manifest.ts`, `lib/site/metadata.ts`, `lib/site/metadata.test.ts`,
`lib/site/home-screen-icon.test.ts`, `e2e/home-screen-icon.spec.ts`, `components/design/toolbar-tip.tsx`); a search for
"breaks Print" / "break Print" over app/, components/, lib/ and e2e/ finds nothing. The page's head still carries no
"capable" tag of its own — the manifest is the one switch. The Hide Toolbar tip reads and behaves exactly as before.

Worth trying on his own devices once it is live: on the iPhone, Share → Add to Home Screen, open it from the Home Screen,
sign in inside it (a Home Screen app keeps its own sign-in, apart from Safari's), print an order form, and look at the strip
with the clock and battery in Light and in Dark; on the Mac, Safari's File → Add to Dock, or Chrome's Install.

## Pictures (looked at one by one)

All in `.planning/quick/261212-w3q-install-as-an-app/pictures/`. In every picture taken on the dev server a small red "1
Issue" (or a round "N") badge sits in the bottom-left corner: that is the dev server's own notice of a hydration note on
the Shop shelf's `aria-hidden` attribute, which this task does not touch, and it never shows on the live site.

| Picture | What it shows |
|---------|---------------|
| `settings-iphone.png` | App Default Settings on the iPhone: INSTALL AS AN APP right after BLANK MAKERS, the Share → Add to Home Screen sentence whole, the bigger-screen sentence under it in the quieter grey, Got it, then the hairline. |
| `settings-android.png` | The same on the Pixel 7 with the Android menu sentence (Install or Add to Home screen), the bigger-screen sentence, Got it, and WHICH BLANKS FIT after the hairline. |
| `settings-desktop.png` | The pop-up on a 1280-wide computer: Chrome's menu sentence (Cast, save, and share, then Install) over three lines, the bigger-screen sentence, a small Got it, then the hairline and WHICH BLANKS FIT. |
| `settings-folded-iphone.png` | After Got it on the iPhone: the heading and Show how to install only, at touch size, then the hairline. |
| `settings-folded-android.png` | The same fold on the Pixel 7. |
| `settings-folded-desktop.png` | The same fold on the computer, Show how to install small and quiet under the heading. |
| `settings-install-key-android.png` | With a stand-in browser offer on the Pixel 7: the "so it opens without the browser's bars" sentence, the bigger-screen sentence, and an outlined Install key 44 dots tall beside Got it. |
| `settings-install-key-desktop.png` | The same on the computer, the Install key at the house's small mouse size beside Got it. |
| `name-box-iphone.png` | The Pick a display name box on the iPhone: title, lead, the empty Display name box, a hairline, the Share sentence and the bigger-screen sentence in small grey, then Save (greyed until a name is typed) and Sign out — two buttons only. |
| `name-box-android.png` | The same box on the Pixel 7 with the Android menu sentence; Save and Sign out fully on screen. |
| `name-box-desktop.png` | The box on the computer with Chrome's menu sentence; Save and Sign out at the right, the note between the field and the footer. |
| `name-box-install-key-android.png` | With a stand-in offer and "Half Typed" in the box on the Pixel 7: the Install key under the two sentences, Save now live, Sign out below. |
| `name-box-install-key-desktop.png` | The same on the computer. |
| `name-box-360-iphone.png` | The box on a 360 x 640 iPhone-sized window: every sentence whole, Save and Sign out fully on screen without scrolling. |
| `name-box-360-android.png` | The same on a 360 x 640 Android window. |

## The gate

| Command | Exit | Result |
|---------|------|--------|
| `npx next typegen` | 0 | route types generated |
| `npx tsc --noEmit` | 0 | no errors |
| `npm run lint` | 0 | 0 errors, 1 warning in `lib/db/import-designs-action.test.ts` (not touched here) |
| `npm test` | 1 | 16,285 passed, 2 skipped, 1 failed: `lib/models/design-snapshot.test.ts` "the furthest numbers the reader lets through…" timed out at 5,000 ms under the full suite's load (860 s run) |
| `npx vitest run lib/models/design-snapshot.test.ts` (rerun alone) | 0 | 135 passed in 3.3 s — a load timeout, not a failure |
| six browser specs (`install-hint`, `shop-display-name`, `shop-display-name-choice`, `app-settings`, `home-screen-icon`, `phone-toolbar-tip`), `PW_PORT=3131` | 0 | 144 passed, 30 skipped (the device-specific skips), 7.9 min |
| `PW_PROD_PORT=3132 npm run test:e2e:prod` (builds first) | 0 | build succeeded; 51 passed, 3 skipped, 2.0 min |

Earlier per-task runs: Task 1 `install-hint.spec.ts` 9 passed; Task 2 17 passed, 4 skipped; Task 3 the install spec and both
display-name specs 106 passed, 8 skipped; Task 4 `lib/site` 32 passed and `home-screen-icon.spec.ts` 4 passed, 8 skipped;
the pictures run 31 passed, 8 skipped. Unit tests for `lib/install`: 139 passed.

## Commits

- `ceb558d5` feat(quick-261212-w3q): App Default Settings shows how to install the app on the shaper's own device
- `c706b822` feat(quick-261212-w3q): an Install key where the browser offers one, and Got it remembered on this device
- `61b456cf` feat(quick-261212-w3q): the Pick a display name box shows how to install the app too
- `410f86a0` feat(quick-261212-w3q): the installed app opens without the browser's bars
- `f164ca6a` test(quick-261212-w3q): pictures of the install note for the founder's look

## Deviations from Plan

- **One commit per task rather than separate RED and GREEN commits.** Tasks 1 and 2 carry `tdd="true"`; the tests were
  written first and seen failing (the modules did not exist yet), then the code, but each task landed as the one commit the
  plan and the orchestrator asked for.
- **`openInstallOffer` also guards a prompt that throws rather than rejecting** ([Rule 2]): an offer already used can throw
  synchronously in some browsers; the key goes either way and no error reaches the shaper.

Nothing else differs from the plan. The plan's Task 6 (the founder's look) is the checkpoint this run stops at.

## Known Stubs

None.

## Threat Flags

None beyond the plan's register: no network call anywhere in the install code, one `"true"` flag in localStorage, and the
manifest's scope stays the whole site.

## Self-Check: PASSED

All nine new code and test files exist; all five commits (ceb558d5, c706b822, 61b456cf, 410f86a0, f164ca6a) are on premium-branding; fifteen pictures are in the pictures folder and each was opened and looked at. Nothing pushed.
