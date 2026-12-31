# Phase 31: every new word

This is every sentence a shaper will read that this phase adds or changes. Change any quoted line here and a test fails until the screen says the same, which is how nothing gets missed. The lines are in the order a shaper meets them. Plan names and prices come from the app's one table, so a changed price changes here too.

## The days

| How it is written here | What it is | Where it comes from |
|---|---|---|
| [LAUNCH DAY] | The day plans start | One setting on the server, which you type on go-live day |
| [LAST FREE DAY] | The last whole day of the free month | Worked out from launch day, never typed |
| [HALF PRICE DAY] | The last whole day of the 60 days | Worked out from launch day, never typed |
| [NOTICE DAY] | The day the new terms and privacy page go live | Filled in on that day |
| [NEW PRIVACY DAY] | The day the new privacy page starts to apply, and the first day the email may go | The day after the notice day, worked out by the command |
| [NEW TERMS DAY] | The day the new terms reach an account that already exists | At least 15 days after the notice day: 14 days after the email, which goes at least a day after the pages; filled in on go-live day |

An example from the app's own rule: with launch day Jan 12, 2027, the last free day is Feb 11, 2027 and the half-price day is Mar 12, 2027.

## Part 1. Terms of Service

Note: the new terms are your draft (`words/terms-draft.md`) with two paragraphs changed. Only the dated line and those two paragraphs are here.

### T1 · Terms, the dated line under the title. Unchanged from your draft; its two days are filled in on go-live day.
> Effective date: [NOTICE DAY]. If you had an account before that day, these Terms apply to you from [NEW TERMS DAY], or from the day you buy a paid plan if that comes first. Until then the Terms dated October 6, 2026 apply to you. Email us if you'd like a copy of them.

### T2 · Terms, section 8, first paragraph. Changed: your draft gave launch day as a date and said the pricing page opens that day.
> Paid plans start on launch day, the first day a plan can be bought. Until then, our pricing page (shaperassistant.com/pricing) shows when they start. The FAIR plan is free. The GOOD and EPIC plans are paid. What each plan includes, and what it costs, is on the pricing page, and you see the price before you pay. When you buy a plan, you agree to the Terms shown on the day you buy.

### T3 · Terms, section 8, the Early users paragraph. Changed for a plan bought in the free month, and for signups until launch day. Changed again 2026-12-30: the EPIC plan is paid for when it is bought.
> **Early users.** Everyone with an account before plans start is an early user. As an early user you have the GOOD plan free for one month from launch day. It needs no card, and you're never charged for it. If you start the GOOD or EPIC plan within 60 days of launch day, you pay half the normal price for as long as your plan never lapses. If you buy the GOOD plan during your free month, nothing is charged before your free month ends, unless you buy in its last two hours. Then you pay when you buy. If you cancel before that first payment, you're never charged. If you buy the EPIC plan during your free month, or move up to it, you pay when you buy, and the EPIC plan opens when your payment goes through. A GOOD plan that was waiting for its first payment ends then, and nothing is charged for it. Moving up to the EPIC plan at half price has to happen within the same 60 days. If your plan ends within those 60 days, you can start again at half price until they are over. A plan lapses when it ends: because you cancelled it, because a failed payment wasn't fixed in its 14 days, or because it was refunded or disputed. Half price is not a promise that the price will never change. If it does, you get the same notice as anyone else.

## Part 2. Privacy Policy

Note: the new privacy page is your draft (`words/privacy-draft.md`) with three changes.

### P1 · Privacy, the dated line under the title. Changed: one short sentence added. Today's page promises notice before a change applies, so the new one is up for a day first.
> Effective date: [NEW PRIVACY DAY]. Until then, our policy dated December 24, 2026 applies.

### P2 · Privacy, section 2, Your plan. One sentence changed: the account record also holds whether you are an early user, so the page says so.
> We also keep any plan we've given you for nothing, when it ends, and whether you're an early user.

### P3 · Privacy, the table of who sees what: what Resend sees. Changed: the email carries an offer, so the page says so.
> Your name and email address when you sign up or your plan changes, anything you send from the Contact page, and your email address when we email you a notice, news or an offer

## Part 3. The FAQ page

### F0 · FAQ, the page's heading.
> Plan Questions and Answers

### F0-TAB · FAQ, the browser tab.
> Shaper Assistant — Plan Questions and Answers

### F-TOP · FAQ, one line under the heading, only until plans start.
> Plans start on [LAUNCH DAY]. Create a free account before then and you're an early user.

### F-TOP-LATE · FAQ, the same line if launch day has passed and plans are not on yet.
> Plans start soon. Create a free account before they do and you're an early user.

### F1 · FAQ, question 1 and its answer.
> What does each plan include?
> The FAIR plan is free: every design screen, every GUIDE, the 3D view, every blank and fin model, the Overview Sheet and the order form. It saves up to 3 boards.
> The GOOD plan adds full-size printing (the Full-Size Template, the Paper Saver and the full-size rail), tracing a template from a photo, and .brd files, both exporting one and opening one as a board. It saves up to 25 boards.
> The EPIC plan adds STEP and 3D .dxf files, the One Long Sheet, and your logo on order forms, in the 3D bay and in the Shop. It saves up to 100 boards.

### F2 · FAQ, question 2.
> What does it cost?
> The GOOD plan is $6 a month or $48 a year. The EPIC plan is $15 a month or $120 a year. Prices are in US dollars, and tax is added at checkout where it applies. Your plan renews by itself until you cancel.

### F3 · FAQ, question 3.
> How do I cancel?
> Open Your plan from your account menu and press Cancel Plan. That takes you to Stripe's page, where you confirm. You keep your plan to the end of the time you've paid for, and you aren't charged again.

### F4 · FAQ, question 4.
> What happens to my boards if my plan ends?
> You keep every one. They open and edit as before, and private boards stay private. If you have more than the FAIR plan's 3, you can't save a new one until you're under the number.

### F5 · FAQ, question 5.
> Can I get my money back?
> Yes. Email support@shaperassistant.com within 14 days of your first payment and you get a full refund, once for each shaper. If you moved up in those 14 days, you get both payments back. Your plan ends when you're refunded. Renewals aren't refunded. If the law where you live gives you other refund rights, you keep them.

### F6 · FAQ, question 6.
> Can I change plans?
> You can move up from the GOOD plan to the EPIC plan any time and pay only the difference for the rest of the time you've paid for. In your free month, you pay for the EPIC plan the day you move up, and nothing is charged for the GOOD plan. To move down, or to switch between monthly and yearly, cancel first, then choose again when your plan ends. If you're on half price, you can start again at half price in the first 60 days after plans start. After that, letting your plan end gives up the half price.

### F7 · FAQ, question 7.
> What if my card fails?
> You keep your plan for 14 days while Stripe tries again. Stripe emails you, and the app shows you the day to fix it by. After that your account goes to the FAIR plan, with every board kept.

### F8 · FAQ, question 8.
> What do early users get?
> Everyone with an account before plans start is an early user. You get the GOOD plan free for a month from the day plans start, with no card. Start a paid plan in the first 60 days and you pay half the normal price, for as long as your plan never lapses. Buy the GOOD plan during your free month and nothing is charged before your free month ends, unless you buy in its last two hours. Cancel before that first payment and you're never charged. Buy the EPIC plan and you pay that day, and it opens right away. Moving up to the EPIC plan at half price has to happen in the same 60 days. Your own days are on the pricing page.

### F9 · FAQ, question 9.
> Can prices or plans change?
> Yes. If you're paying, we email you at least 30 days before a new price starts, and it only starts when you renew. The same goes for anything taken off your plan. You can cancel before then.

### F10 · FAQ, question 10.
> Which boards are private?
> On the FAIR and GOOD plans, new boards join the Community Board Shop. The GOOD plan lets you make up to 5 private. On the EPIC plan, new boards start private.

### F11 · FAQ, question 11.
> Why does my card statement say Link?
> Link is Stripe's service, and Stripe takes our payments. You'll also see "Sold through Link" at checkout and get your receipts from Link. We never get your card number.

### F12 · FAQ, question 12.
> What if I delete my account?
> Your plan ends at once and you aren't charged again. Ask within 14 days of your first payment for a full refund. Your boards are deleted, so export any you want first.

### F-END · FAQ, the link under the last answer, to the pricing page.
> Compare the plans

## Part 4. The pricing page while it can only be read

Note: the plans, prices, board numbers and the side-by-side table are the ordinary page's own. These lines are what is added. No plan is marked as yours and nothing can be pressed to buy.

### PR1 · Pricing, above the three plans.
> Plans start on [LAUNCH DAY]. Nothing can be bought before then.

### PR1-LATE · Pricing, the same line if launch day has passed and plans are not on yet.
> Plans start soon. Nothing can be bought yet.

### PR2 · Pricing, under it: the early user's offer.
> Everyone with an account before plans start is an early user. Early users get the GOOD plan free through [LAST FREE DAY], and half price on a plan started by [HALF PRICE DAY].

### PR2-LATE · Pricing, the same line if launch day has passed and plans are not on yet.
> Everyone with an account before plans start is an early user. Early users get the GOOD plan free for a month, and half price on a plan started in the first 60 days.

### PR3 · Pricing, on the GOOD plan's card and the EPIC plan's card, where the buying button will be.
> Starts [LAUNCH DAY]

### PR3-LATE · Pricing, the same if launch day has passed and plans are not on yet.
> Starts soon

### PR4 · Pricing, a link under the three plans to the FAQ, on this page and on the ordinary one. The same link is on Your plan.
> Plan questions and answers

### PR5 · The foot of every page, a link to the FAQ, between Pricing and Terms.
> FAQ

## Part 5. The note on the site until launch day

### S1 · The strip, for a signed-in shaper, on the home page and the design pages.
> Paid plans start on [LAUNCH DAY]. You keep every board.

### S1-LATE · The same strip if launch day has passed and plans are not on yet.
> Paid plans start soon. You keep every board.

### S2 · The strip's button.
> What Changes

### S3 · The strip's put-away button, as a screen reader says it.
> Close

### S4 · The window the button opens: its title.
> Paid plans start on [LAUNCH DAY]

### S4-LATE · The same title if launch day has passed and plans are not on yet.
> Paid plans start soon

### S5 · The window, line 1.
> You get the GOOD plan free through [LAST FREE DAY]. After that you're on the FAIR plan, which is free.

### S5-LATE · Line 1 if launch day has passed and plans are not on yet.
> You get the GOOD plan free for a month from the day plans start. After that you're on the FAIR plan, which is free.

### S6 · The window, line 2.
> From [LAUNCH DAY], STEP and 3D .dxf files, the One Long Sheet and your logo need the EPIC plan.

### S6-LATE · Line 2 if launch day has passed and plans are not on yet.
> From the day plans start, STEP and 3D .dxf files, the One Long Sheet and your logo need the EPIC plan.

### S7 · The window, line 3.
> After [LAST FREE DAY], full-size printing, photo tracing, .brd files, private boards and saving more than 3 boards need the GOOD plan.

### S7-LATE · Line 3 if launch day has passed and plans are not on yet.
> After your free month, full-size printing, photo tracing, .brd files, private boards and saving more than 3 boards need the GOOD plan.

### S8 · The window, line 4. Added: your draft's window left half price out, and the site has to say it too.
> Start a paid plan by [HALF PRICE DAY] and you pay half price for as long as you keep it.

### S8-LATE · Line 4 if launch day has passed and plans are not on yet.
> Start a paid plan in the first 60 days and you pay half price for as long as you keep it.

### S9 · The window, line 5. Shown once the terms page carries the day.
> Our new terms apply to you from [NEW TERMS DAY], or from the day you buy a plan if that comes first.

### S9A · The window, line 6. Added: you approved these words on 2026-12-31. Shown once the privacy page says a new policy is coming and an older one applies until then; the day is that page's own.
> We have a new Privacy Policy, from [NEW PRIVACY DAY].

### S10 · The window, line 7.
> We'll email you news and offers only if you say yes.

### S11 · The window's three links and its button, in this order.
> Compare the Plans
> Read the Terms
> Read the Privacy Policy
> Close

### S12 · The strip for a visitor who is not signed in, on the home page only.
> Plans start on [LAUNCH DAY]. Designing stays free. From that day, printing needs a free account.

### S12-LATE · The same strip if launch day has passed and plans are not on yet.
> Plans start soon. Designing stays free. Once they start, printing needs a free account.

### S13 · That strip's link, to the pricing page.
> See the Plans

## Part 6. The thank-you email

### E1 · Email, the subject.
> Thank you from Shaper Assistant

### E2 · Email, the preview line a mail app shows beside the subject.
> Plans start on [LAUNCH DAY], and you get a free month of the GOOD plan.

### E3 · Email, who it is from. Replies go to the same address.
> Shaper Assistant <support@shaperassistant.com>

### E4 · Email, the whole message.
> Hi,
>
> Thanks for being an early user of ShaperAssistant.com.
>
> On [LAUNCH DAY] we're starting three plans: FAIR, GOOD and EPIC. The FAIR plan is free.
>
> To thank you for your early support, you get:
>
> - A free month of the GOOD plan. It starts by itself on [LAUNCH DAY], and you don't need a card.
> - Half off the GOOD plan or the EPIC plan, for as long as you keep your plan current. Start by [HALF PRICE DAY].
> - Every board you've saved, on any plan.
>
> What's changing:
>
> - EPIC plan, from [LAUNCH DAY]: STEP and 3D .dxf files, the One Long Sheet, and your logo and contact details.
> - GOOD plan, after your free month: full-size templates, photo tracing, .brd files, private boards, and saving more than 3 boards.
> - Everything else stays free.
>
> Compare the plans side by side, with how many boards each one saves:
> https://www.shaperassistant.com/pricing
>
> Your free month runs through [LAST FREE DAY]. After that you're on the FAIR plan, unless you choose another. You're never charged unless you do.
>
> Our new terms cover paid plans and public boards. They apply to you from [NEW TERMS DAY], or from the day you buy a plan if that comes first:
> https://www.shaperassistant.com/terms
>
> Questions? Just reply.
>
> Thanks again,
> Shaper Assistant
> Oceanside, CA 92054 USA
> Unsubscribe from news and offers: [UNSUBSCRIBE LINK]

## What differs from your drafts

1. Terms, section 8, first paragraph: no launch date in the terms. They say "launch day" and point to the pricing page for when that is, so the terms stay true if the day moves, or if the page can only say "soon", and the sentence that the pricing page opens on launch day is gone (it opens earlier, to be read).
2. Terms, Early users: everyone with an account before plans start is an early user (your ruling of 2026-12-29), and nothing is charged for the GOOD plan bought in the free month before that month ends (your ruling of 2026-12-29). The one exception is the month's last two hours: Stripe can't wait for so short a time, so a plan bought then is paid for at once, and the payment window says so. The EPIC plan is paid for when it is bought, in the free month too, and opens when that payment goes through (your ruling of 2026-12-30). Moving up to it from a GOOD plan not yet charged is the same, and nothing is charged for that GOOD plan.
3. Privacy, the dated line: the new page applies from the day after it goes up, and names the page that applies until then. Your plan: says the record holds whether you are an early user. Strike it if you would rather not. The table of who sees what now says Resend has a shaper's email address when we email a notice, news or an offer.
4. FAQ: "plan" after every plan name; question 8 asks "What do early users get?"; half price is said as "half the normal price", with no dollar figures, because the four half prices are shown only on an early user's own pages (Phase 30) and the email names no price either. Say the word and the figures go in.
5. FAQ, questions 6 and 8: the 60 days are said as "the first 60 days after plans start", so the page stays true after launch with no date to change. Question 8 also says that nothing is charged for the GOOD plan until the free month ends, but for its last two hours, and questions 6 and 8 that the EPIC plan is paid for the day it is bought or moved up to (your ruling of 2026-12-30).
6. The window: one line added for half price. The email had it and the site did not. Line 3 now says private boards, and saving more than 3 boards, as the email does.
7. The strip for a visitor: one link added, See the Plans.
8. The email: "Half off the GOOD plan or the EPIC plan" in place of "an EPIC upgrade"; the preview line says "the GOOD plan"; the foot is the town and ZIP (your ruling of 2026-12-30).
9. Every "-LATE" line: what the site says if launch day passes before plans are switched on. It never says plans have started.
