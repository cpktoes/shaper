# Phase 24: Your checklist for the Stripe set-up

You do two sittings. The first makes the Stripe account, asks Stripe to sell for you and puts a test key where the app can use it. The second is four test payments and some plan changes with made-up buyers, so we can see Stripe adds the right tax and that half price survives a change of plan.

Nothing here costs anything or takes a real payment.

**The one rule about the key:** it goes from Stripe straight into Vercel and nowhere else. Never into this chat, a file or an email. If you are unsure where something goes, stop and ask first.

Steps that name a screen are written from Stripe's and Vercel's own pages as of 2026-12-21. Where a screen looks different from what is written, say what you see in a sentence and we will adjust. Nobody guesses.

## Sitting 1: the account, the application and the test key

**What actually happened on 2026-12-21** (Stripe's screens had moved on from these steps; kept here so a repeat run knows):
Stripe's new sign-up asked for personal details only, with no bank details or support email up front (those went in
under Settings, Business, Public details). On the Managed Payments page the button read Continue setup, not Get
Started; it required one product to be made by hand (a $6 monthly "Shaper Assistant subscription", to be switched off at
go-live), then asked Prebuilt checkout (chosen) and New integration (chosen). It then showed "Ready to use" straight
away, with no review wait, and the sandbox showed "Ready to use" too. Stripe's support chat took one question at a time.
Vercel lists the key as type Secret even with Sensitive off; it still reaches the scripts through `vercel env run`.

About 40 to 60 minutes, most of it Stripe's own forms. Have your bank's routing and account numbers and your tax details to hand. You type those yourself, in Stripe's own forms: they never go anywhere else.

1. **Make the account.** Go to dashboard.stripe.com. If you already have a Stripe login, sign in, open the account menu at the top left and choose to create a new account. If you have none, create one with your email. Name it `Shaper Assistant`, country United States. It is its own account, apart from any company's (it is not Del Mar Oceanographic). You should see: an empty dashboard named Shaper Assistant asking you to finish setting up. (the screen may look a little different: tell me what you see)

2. **Activate it.** Follow Stripe's set-up form. Business type: an individual or sole proprietor, yourself. Website: https://www.shaperassistant.com. What you sell: a software subscription, a web app for designing surfboards. The name customers see: `Shaper Assistant`. Support email: support@shaperassistant.com. Your tax and bank details are yours to type; nothing is charged. You should see: the set-up banner gone, or a note that Stripe is reviewing what you sent. If Stripe asks for a document, send it and carry on from step 5 meanwhile. (the screen may look a little different: tell me what you see)

3. **Apply for Managed Payments.** Open Settings (the gear), then Product settings, then Managed Payments; or go straight to dashboard.stripe.com/settings/managed-payments. Read the terms and the pricing, then press Get Started. You should see: either that it is on, or that your request is being reviewed. Note today's date and the exact words. If there is no Managed Payments entry at all, note that: it is an answer in itself.

4. **Send the questions.** Open `24-STRIPE-ANSWERS.md` in this phase's folder, find the section called "1. The message to Stripe" and copy the block. In Stripe, open Help or Support and contact them by email or chat from inside this account. Paste the block and send it. You should see: a confirmation that your message was received. Replies may take days; when they come, paste them back whole. Nothing else waits for them. (the screen may look a little different: tell me what you see)

5. **Make the test area.** Open the account menu at the top left, choose Sandboxes, then create one named `Shaper Assistant test`. If Stripe offers to copy your account's settings into it, say yes. You should see: the same dashboard with a clear "Sandbox" label. (the screen may look a little different: tell me what you see)

6. **Look for Managed Payments inside the sandbox.** Still in the sandbox: Settings, Product settings, Managed Payments. Note which of three things you see: (a) it is already on; (b) a Get Started button, in which case press it and note what it then says; (c) no such entry, or a note that it is not available yet. You should see: one of those three. (the screen may look a little different: tell me what you see)

7. **Copy the sandbox's secret key.** Still in the sandbox: Developers, then API keys, then the Secret key; reveal it and copy it. It begins `sk_test_`. If the one you see begins `sk_live_`, stop: you are not in the sandbox. You should see: a long key starting `sk_test_`, and the Sandbox label still showing. (the screen may look a little different: tell me what you see)

8. **Put the key in Vercel.** At vercel.com open the Shaper Assistant project, then Settings, then Environment Variables, and add one. Name: `STRIPE_SECRET_KEY`. Value: paste the key. Environments: Development only, with Production and Preview unticked. Sensitive: off (when it is on, Vercel hands the app a blank instead of the key). Save. If Vercel offers to redeploy, there is no need. You should see: one new row, STRIPE_SECRET_KEY, marked Development. (the screen may look a little different: tell me what you see)

9. **Come back and say `done`**, with: the date you pressed Get Started and what it said; which of (a), (b) or (c) step 6 showed; the date the message went and anything you changed in it; and anything that looked different from these steps.

If something goes wrong:

- A key pasted anywhere but Vercel: in the sandbox, open Developers, then API keys, and roll the key; then save the new one in Vercel, in Development only.
- A step that does not match your screen: describe it back in a sentence. No guess is made on your behalf.

## Sitting 2, part A: four test checkouts

**What actually happened on 2026-12-21:** all four went through first time on Managed Payments. The checkout asked
only the country and postcode for the UK and only the country for Germany, never a street. Every price showed in US
dollars, the UK and German ones too. An "I'm purchasing as a business" tick box sits under the payment methods, off by
default: leave it off (it was ticked once, on B, with no VAT number, and the 20% still applied). The bank's page names
the seller "LINK.COM* SHAPER ASSIS".

About 15 minutes. You will be given four links, A to D, good for 24 hours. These are Stripe's test cards and made-up buyers: no real card must ever be typed here.

| Link | Case | Plan | Email | Card | Address | What to expect |
|------|------|------|-------|------|---------|----------------|
| A | `ca` | Low tier monthly, $6.00 | shaper-ca@example.com | 4242 4242 4242 4242 | 510 Townsend St, San Francisco, CA 94103, United States | Tax of $0.00 today |
| B | `uk` | Low tier yearly, $48.00 | shaper-uk@example.com | 4000 0027 6000 3184 | 10 Downing Street, London, SW1A 2AA, United Kingdom | VAT of 20% added ($9.60 on $48.00) and the bank's check screen |
| C | `eu` | High tier monthly, $15.00 | shaper-de@example.com | 4000 0000 0000 3220 | Unter den Linden 77, 10117 Berlin, Germany | German VAT added (19% is expected, $2.85 on $15.00; the real figure is read back afterwards) and the bank's check screen |
| D | `founders` | The founders' Low tier monthly, $3.00 | founding-shaper@example.com | 4242 4242 4242 4242 | The San Francisco address above | $3.00 and tax of $0.00 today. This is "start paying now" |

For every card: any future expiry such as 12/34, CVC 123, name Test Shaper.

For each link:

1. Open it. You should see: Stripe's checkout page for the plan in the table.
2. Fill in the email if it is not already filled in.
3. Type the card and the address from the table.
4. On B and C, before paying, read everything near the pay button. Write down the exact words of any tick box or sentence about starting right away or about cancelling within 14 days, and of any sentence about renewal (or write "none").
5. Press the pay button.
6. On B and C a screen from the test bank appears: press the button that completes the check.
7. You land on Shaper Assistant's home page, which means it went through.

Notes:

- The price may show in pounds or euros. That is expected.
- If a screen offers to save your details with Link and asks for a code, the test code is 000000.

Then say `paid`, with, for each link: whether it went through, the tax line you saw, whether the bank's check appeared, and the words you noted. If a link says it has expired, say `new links`.

## Sitting 2, part B: changing plan

About 15 minutes, straight after part A once the four payments have been read back. You will be given four links, 1 to 4. They do not last long, so open each soon after you get it and say `new links` if one has expired. Take them in order:

- **Link 1** (a founding shaper, shown the normal prices on purpose): look only. Open the place where the plan can be changed, write down every plan and price listed, and what it shows as the current plan. Change nothing.
- **Link 2** (a founding shaper, shown the founders' prices): write down every plan and price listed. You should see only $3.00 a month, $24.00 a year, $7.50 a month and $60.00 a year, and none of $6, $48, $15 or $120. Then make three changes, one after another, noting what the page says each time: first to the High tier monthly at $7.50; then to the High tier yearly at $60.00; then to the Low tier yearly at $24.00, which should say it takes effect at the end of the period.
- **Link 3** (a normal buyer, shown the normal prices): write down every plan and price listed. You should see only $6.00, $48.00, $15.00 and $120.00. Change nothing.
- **Link 4** (a normal buyer, shown the founders' prices on purpose): look only; write down every plan and price listed. Change nothing.
- **Only if you were told Managed Payments was used:** at link.com, sign in as founding-shaper@example.com with the test code 000000, find the Shaper Assistant subscription, and write down everything it lets you do and any prices it shows. If it will not sign in or shows nothing, say so.

Then say `done` with your notes, and either paste Stripe's replies whole or say `not yet`.
