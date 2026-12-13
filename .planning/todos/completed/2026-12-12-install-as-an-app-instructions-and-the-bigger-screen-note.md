---
created: 2026-12-12
title: Encourage and show how to install the app as a Home Screen / desktop app on the shaper's own platform, and say a bigger screen helps
area: onboarding
severity: minor
files:
  - app/layout.tsx
  - components/app-settings-dialog.tsx
  - components/settings-menu.tsx
  - app/manifest.ts
source: the founder, 2026-12-12, during Phase 21's Wave 2 checkpoints — "This can wait but… At first open, and in settings, provide instructions on encouraging user to and how to install app as a progressive web app on the users detected platform (iPhone, Mac, windows etc). Also make a note that the extra real estate on a larger screen is encouraged and helpful for a graphic program like this."
resolves_phase: quick-261212-w3q
---

Two things, both words on the screen rather than new machinery:

1. **Install the app.** At the first open, and from App Default Settings afterwards, encourage the shaper to install Shaper
   Assistant as an app and show how on the platform the browser reports — an iPhone or iPad (Safari's Share → Add to Home
   Screen), a Mac (Safari's File → Add to Dock, or Chrome's Install), Windows and Android (the browser's Install button or
   menu item). Detect the platform from the user agent / `navigator.userAgentData`; where the browser offers the
   `beforeinstallprompt` event (Chrome, Edge), a real Install button can call it. Already-installed (`display-mode:
   standalone`) shows nothing. The Home Screen app already exists (the manifest, the icons; the order form is a PDF because
   the Home Screen app ignores `print()` — quick 261202-v6c), so this is the invitation, not the install.
2. **The bigger-screen note.** Say plainly that more screen helps: a drawing program wants room, and a computer, an iPad or a
   phone held sideways shows the board and its controls side by side. One sentence, not a nag, shown with the install note.

Keep it to one card at first open (dismissed once, remembered in the browser, never shown in the installed app) and one
short group in App Default Settings. Words go to the founder before they ship, as every page's words have.
