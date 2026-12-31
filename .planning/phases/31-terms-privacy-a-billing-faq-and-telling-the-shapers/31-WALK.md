# Phase 31: what to look at

This is your list for one look, about fifteen minutes. It holds only what needs your own eyes. Tests have done the rest.

- **Part one is reading,** about six minutes. Any time will do.
- **Part two is on the screen,** about nine minutes. The look has its own address, `localhost:3010`, so the test app at `localhost:3000` can keep running for the sittings.

Nothing here touches the live site, sends an email or costs money. If something looks wrong, write a line under it and move on.

## Part one: read

Each line opens a file. Paste it in Terminal. The first one takes you to the folder.

```bash
cd ~/Code/shaper/.claude/worktrees/photo-trace-int/.planning/phases/31-terms-privacy-a-billing-faq-and-telling-the-shapers
```

- [ ] **1. The words, once more.** Read `31-WORDS.md` for any last change. Skip part 6, the email: it isn't sent.

  ```bash
  open -e 31-WORDS.md
  ```

  Change any quoted line right there, save it, and say `words changed`. An agent makes the screens follow.

- [ ] **2. The new terms and the new privacy page, as text.**

  ```bash
  open -e ../../../content/legal/drafts/terms.md ../../../content/legal/drafts/privacy.md
  ```

  You should see your own drafts. The days are still in square brackets, like [NOTICE DAY]. They are filled in on go-live day. The privacy page has one new short sentence at the top: it applies from the day after it goes up, and it names the policy that applies until then.

- [ ] **3. The words that are new since then.** All four parts of `32-WORDS.md`: the line about the new terms, the window that asks everyone to choose a plan, the email question, and the four lines that changed on the privacy page.

  ```bash
  open -e ../32-test-money-run-through-and-go-live/32-WORDS.md
  ```

  Change any quoted line right there, save it, and say `words changed`. You see the window and the email question on the screen in `32-WINDOW-LOOK.md`.

  (The email's sample was here. The launch email is not sent.)

## Part two: look

Say `start the app`, and an agent starts it. Then open `localhost:3010` in Chrome on this Mac.

- [x] **4. Set the stage.** Sign in as yourself. Open App Default Settings. Under **SEE THE APP AS**, press **As the live site will be until charging starts**.

  If you can't see that part of the settings, stop and ask an agent. Nothing below works without it.

- [x] **5. Play a launch day.** Press Option, Command and J. A panel opens. Click in it, paste this line, press Return, and reload the page.

  ```js
  document.cookie = "shaper-launch-day-stand-in=2027-01-04; path=/"
  ```

  Chrome may ask you to type `allow pasting` first. The line changes this browser only. If today is past January 4, 2027, put in a day two weeks ahead.

- [x] **6. The note.** On the home page, a thin strip reads "Paid plans start on Jan 4, 2027. You keep every board." Press **What Changes**.

  You should see a small window with five short lines and three links. The line about the new terms isn't there yet. It comes by itself on go-live day.

- [x] **7. The pricing page.** In the window, press **Compare the Plans**.

  You should see the day above the plans, what early users get, and "Starts Jan 4, 2027" where each buying button will be. Nothing there can be bought.

- [x] **8. The questions and answers.** Under the plans, press **Plan questions and answers**. Read it as a shaper would.

- [x] **9. The foot of a page.** Go to the home page and scroll to the end. It reads Pricing, FAQ, Terms, Privacy.

- [x] **10. A design page.** Open a board. The strip is above the drawing. Does it take too much room?

- [x] **11. A phone's width.** Pull the side of the Chrome window in as far as it goes. Look at the strip, its window and the pricing page again.

- [x] **12. Put it away.** Press the cross on the strip and reload. It's gone, and it stays gone.

- [x] **13. If launch day slips.** Paste this and reload.

  ```js
  document.cookie = "shaper-launch-day-stand-in=2026-12-01; path=/"
  ```

  The strip is back, because the day moved. Now the strip, its window and the pricing page all say "soon" and name no launch day.

- [x] **14. What a visitor reads.** Sign out, and paste the line from step 5 again. The home page says "Plans start on Jan 4, 2027. Designing stays free. From that day, printing needs a free account."

- [x] **15. Put it all back.** Paste this and reload. Then sign in and press **My own account** in App Default Settings.

  ```js
  document.cookie = "shaper-launch-day-stand-in=; path=/; max-age=0"
  ```

- [x] **16. The line about the new terms.** It is how shapers get their 14 days' notice. Paste this and reload the home page.

  ```js
  document.cookie = "shaper-terms-notice-stand-in=2027-01-01_2027-01-17; path=/"
  ```

  At the top, one thin line reads "Joined before Jan 1, 2027? New terms apply from Jan 17, 2027, or when you buy a plan. Read the Terms".

  - Open a board. The same line is above the drawing.
  - Pull the window in to a phone's width. It takes two lines and no more.
  - Press its cross and reload. It's gone. Open `localhost:3010` in a new tab. It's back, because the cross only lasts for one visit.

  On the live site it takes its days from the Terms page and goes by itself on January 17. To take it away here, paste this and reload.

  ```js
  document.cookie = "shaper-terms-notice-stand-in=; path=/; max-age=0"
  ```

  (The email's send sheet was here. The launch email is not sent.)

- [x] **17.** Say `walked 31`, with a line for anything that looked wrong.

## What only you can decide

Nothing here is open any more.

- [x] **Launch day.** Monday, January 4, 2027 (your word, 2026-12-30).

- [x] ~~The day you will send the email.~~ The launch email is not sent (your word, 2026-12-30).

- [x] ~~Resend's rule on who may be written to.~~ The launch email is not sent. Resend answered: signing up isn't a yes to an email like that one.

- [x] **Any line of the words page you want changed:** none ("all seemed good to me", 2026-12-30).

What happens on go-live day is on its own page: `32-GO-LIVE.md`, in the next phase's folder.

For the agent, at `start the app`: in `~/Code/shaper/.claude/worktrees/photo-trace-int`, start the dev server on port 3010, beside Phase 30's app, which stays on 3000.

**Walked:** 2026-12-31. The founder did part two, steps 4 to 16, and said `walked 31` with nothing marked wrong.
