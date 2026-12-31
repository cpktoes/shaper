# The choose-a-plan window: what to look at

This is your list for one look, about ten minutes. It holds only what needs your own eyes. Tests have done the rest.

It is the window every signed-in shaper sees once, from launch day. Nothing here touches the live site, sends an email or costs money. If something looks wrong, write a line under it and move on.

Say `start the app`, and an agent starts it. Then open `localhost:3010` in Chrome on this Mac.

## Look

- [x] **1. Set the stage.** Sign in as yourself. Open App Default Settings. Under **SEE THE APP AS**, press **FAIR**.

  Your own account holds the EPIC plan for good, so it is never asked. The next steps play a shaper who is.

- [x] **2. An early user.** Press Option, Command and J. A panel opens. Click in it, paste this line and press Return. The page reloads by itself.

  ```js
  sessionStorage.removeItem("shaper-choose-plan-answered"); document.cookie = "shaper-choose-plan-stand-in=early; path=/"; location.reload()
  ```

  Chrome may ask you to type `allow pasting` first. The line changes this browser only.

  You should see "Thanks for being an early user". Read it as one of them would. It says:

  - the last day of the free month
  - half price, and the day to start by
  - that they keep every board
  - the EPIC plan at $7.50 a month, half of $15

  The days on it are made up: they start from yesterday.

- [x] **3. The box.** "Email me news and offers from Shaper Assistant" is not ticked. Tick it, and untick it. Nobody has to.

- [x] **4. Try to slip out of it.** Press Escape. Click beside the window. It stays. There is no cross, because one press on **Keep GOOD Plan Free** is the way out.

- [x] **5. One press.** Press **Keep GOOD Plan Free**. The window goes at once. Reload the page, and open a board. It doesn't come back.

- [x] **6. Everyone else.** Paste this and press Return.

  ```js
  sessionStorage.removeItem("shaper-choose-plan-answered"); document.cookie = "shaper-choose-plan-stand-in=everyone; path=/"; location.reload()
  ```

  You should see "Choose a plan", with **Start on the FAIR Plan**, then the GOOD plan at $6 and the EPIC plan at $15.

- [x] **7. A paid choice.** Press **Choose GOOD Plan**. This window goes and the payment window opens in its place. Press **Cancel** there. You are back on the page, and nothing asks again.

- [x] **8. Compare the Plans.** Paste the line from step 6 again. Press **Compare the Plans**. The pricing page opens with nothing over it. Go back, and the window asks again, because looking isn't an answer.

- [x] **9. A phone's width.** Pull the side of the Chrome window in as far as it goes. Paste the line from step 2, look, then the line from step 6, and look. A long one scrolls inside itself.

- [x] **10. The order form.** Paste the line from step 2 again, but don't press anything in the window. Click in the address bar, type `localhost:3010/design/summary` and press Return. No window: a shaper there is printing. Press **RAILS**, and it asks.

- [x] **11. Put it all back.** Paste this and press Return. Then press **My own account** in App Default Settings.

  ```js
  sessionStorage.removeItem("shaper-choose-plan-answered"); document.cookie = "shaper-choose-plan-stand-in=; path=/; max-age=0"; location.reload()
  ```

- [x] **12.** Say `walked the window`, with a line for anything that looked wrong.

**Walked:** 2026-12-31. The founder did steps 1 to 11 and said `walked the window`, with one line: "If user selects compare plans, then chooses good or epic on that plan, it takes them, to pay for it."

## One real pass

The steps above play a shaper. This one uses a real new account on the practice copy, so an agent has to set it up first. Say `the real pass`.

- [ ] **13.** Open a new private window (Shift, Command and N) at the address the agent gives you. Sign up as a new shaper. The window reads "Choose a plan".

- [ ] **14.** Press **Start on the FAIR Plan**. Sign out. Close the private window.

- [ ] **15.** Open a new private window and sign in as the same shaper. Nothing asks. The answer is kept with the account.

## What only you can decide

- [ ] **Any line you want changed.** They are in part 2 and part 3 of `32-WORDS.md`. Change the quoted line there, save it, and say `words changed`.

- [ ] **Yearly prices too?** The window shows prices by the month. **Compare the Plans** has the yearly ones. Showing both makes the window longer on a phone. As built: monthly only.

For the agent, at `start the app`: in `~/Code/shaper/.claude/worktrees/photo-trace-int`, start the dev server on port 3010, beside Phase 30's app on 3000. Steps 1 to 12 need no setting.

For the agent, at `the real pass`: start the same app with two settings in that command's own environment and in no file: `SHAPER_TIERS_LIVE=1` and `SHAPER_PLAN_CHOICE=1`. SEE THE APP AS must be on My own account: a picked view is never asked. The practice copy already has the two new tables. Afterwards, check that the new account has one row in `plan_choices` (the FAIR plan, asked as everyone else) and one in `email_answers` (no). A new window matters in step 15: a browser window that has answered stays shut whatever the account says.
