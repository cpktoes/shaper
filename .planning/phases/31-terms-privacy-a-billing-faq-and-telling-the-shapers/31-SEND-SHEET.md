# Phase 31: sending the thank-you email

This is your list for one sitting. It takes about twenty minutes. You send the email yourself, from your own Resend page. No agent does.

If a page in Resend doesn't look like a step below, stop there and ask. Nothing goes out until the slide in step 7.

Every line to paste is typed in the project folder. It has to be the copy that holds the new terms. Today that is:

```
/Users/kontoes/Code/shaper/.claude/worktrees/photo-trace-int
```

## 1. Before you start

Three things must be true. Look at each on the live site.

- [ ] **The new pages have been live since yesterday or longer.** Open the terms and the privacy page. The date at the top of the terms is yesterday's or older. The one at the top of the privacy page is today's or older.
- [ ] **The site shows the launch day.** Open the pricing page. It says "Plans start on" and a day. The strip with the same day shows on the home page. Write the day down.
- [ ] **The new terms start at least 14 days from today.** At the top of the terms, find "these Terms apply to you from" and a day. Count from today.

And one thing to decide.

- [ ] **Resend's rule on who may be written to.** Its acceptable-use page says: "All mail must be sent to recipients who have explicitly opted in to receive communications from you." Shapers signed up for the app. Nobody asked them about email. Resend can pause an account it thinks breaks its rules, and the same account carries the Contact page's messages. You can ask Resend's support first, or go on. It's your call.

## 2. Make the email

An agent may do this step for you. It reads no key.

- [ ] Paste this with two days filled in, each written like 2027-01-12. The launch day is the one the pricing page shows. The send day is today.

  ```bash
  npx --no-install tsx scripts/build-launch-email.ts --launch-day <YYYY-MM-DD> --send-day <YYYY-MM-DD> --out ~/Downloads/launch-email
  ```

  You should see the subject, the preview line, who it's from, and four days. Check the four days against the site. The last line reminds you which day the pricing page must show.

  If it says `Refused`, the line under it says why. Nothing was written. If the folder still holds an email from an earlier run, it says that too: don't send that one.

It leaves two files in `Downloads/launch-email`:

- `launch-email.html`, the email as shapers will see it. Open it in your browser and read it once.
- `launch-email.txt`, the same words as plain text.

## 3. Make the list

You run this one. No agent does.

- [ ] Write a small file in `Downloads` called `list-key.txt`, in plain text. It holds one line: `CLERK_SECRET_KEY=` and then the secret key of the live site's Clerk, with no spaces. Never paste the key into a chat.
- [ ] Look first. This writes nothing.

  ```bash
  LIST_ENV_FILE=~/Downloads/list-key.txt npx --no-install tsx scripts/list-account-emails.ts --production --check
  ```

  You should see `Clerk instance: production` and four counts. `Accounts read` should be about 260.

- [ ] Now make the list.

  ```bash
  LIST_ENV_FILE=~/Downloads/list-key.txt npx --no-install tsx scripts/list-account-emails.ts --production --out ~/Downloads/early-users.csv
  ```

  You should see the same counts, and where the file is. Write down `Addresses on the list`:

- [ ] Delete `list-key.txt`.

## 4. Load the list into Resend

Look at two things first, on Resend's Domains page:

- [ ] `shaperassistant.com` is there and verified. The email is sent from an address at it. If only another name is there, stop and ask.
- [ ] Open and click tracking is off. Resend says it's off unless you turned it on.

Then load the list:

- [ ] Open **Audience**, then **Segments**. Press **Create Segment**, name it `Early users`, and press **Add**.
- [ ] Go back to **Audience**. Press **Add contacts**, then **Import CSV**, and choose `early-users.csv`.
- [ ] It asks which column is which. The only one is `email`. Match it to `email`.
- [ ] Where it offers a segment, pick **Early users**. Leave the topic empty.
- [ ] Press **Continue**. Look at the number before you finish. It should be the one you wrote down. One more probably means it counted the first line, which says only `email`.
- [ ] Open **Segments** again. **Early users** shows that same number.

## 5. Make the broadcast

- [ ] Open **Broadcasts** and press **Create Broadcast**. Fill in the top.

  | Where | What to paste |
  |---|---|
  | From | `Shaper Assistant <support@shaperassistant.com>` |
  | Audience | the segment **Early users** |
  | Subject | `Thank you from Shaper Assistant` |
  | Reply-To | `support@shaperassistant.com` |
  | Preview text | the `Preview line` from step 2. It reads "Plans start on" the launch day, "and you get a free month of the GOOD plan." |
  | Topic, and a time to send | leave both empty |

- [ ] Put the message in. Resend's pages don't say if a broadcast takes a finished HTML file, so there are two ways. Try the first.

  **First way: the file.** Drag `launch-email.html` onto the empty message. It worked if you see the email laid out, with its two lists. If you see code with `<p>` in it, or nothing, undo it and use the second way.

  **Second way: copy and paste.** Open `launch-email.html` in your browser. Select everything, copy it, and paste it into the message. Resend says the editor keeps the layout.

- [ ] Check the two links in the message. Set them by hand if they are wrong.

  ```
  https://www.shaperassistant.com/pricing
  https://www.shaperassistant.com/terms
  ```

- [ ] **Always do the last line by hand.** Its link can break on the way in. Make it read `Unsubscribe from news and offers`, with nothing after it. Select those words and make them a link to exactly this, braces and all:

  ```
  {{{RESEND_UNSUBSCRIBE_URL}}}
  ```

- [ ] If the editor added a second unsubscribe line of its own, delete that one.

## 6. Send yourself a test

- [ ] Press **Test email**, type your own address, and send it.

Open it on your phone and on the computer. Tick what you see:

- [ ] The subject is right, and the preview line shows beside it in your inbox.
- [ ] It's in your inbox and not in spam.
- [ ] The launch day, the last free day and the half-price day are the ones the site shows.
- [ ] The day the new terms start is the one at the top of the terms.
- [ ] Both links open the right pages.
- [ ] The unsubscribe line is there, and it's a link. Resend's pages don't say if it works in a test, so don't worry if it doesn't open.
- [ ] Press reply. It goes to support@shaperassistant.com.
- [ ] The foot reads `Oceanside, CA 92054 USA`, and no name or street is anywhere.

And one on its own:

- [ ] **The address.** Resend's rules for bulk email ask for "a valid address and company name in the email" (its acceptable-use page). Yours carries Shaper Assistant and the town and ZIP. Look for any warning from Resend about the address, on the test and on the broadcast's page. If there is one, stop and say so.

## 7. Send

- [ ] Check the audience once more: **Early users** and nothing else.
- [ ] Press **Review**. Resend looks for mistakes. If it lists any, stop and read them.
- [ ] Slide to send. This can't be taken back.

You should see the broadcast on the **Broadcasts** page as `queued`, then `sent`. If you spot a mistake while it's `queued`, open it and press **Cancel**. That stops only the ones that haven't gone.

## 8. Afterwards

- [ ] Delete `early-users.csv`.
- [ ] Note the day you sent it on the go-live page, under "At least a day later: the email". Or tell an agent the day.

**The list you have left in Resend.** It was true today and on no other day. Before any later email:

- [ ] **Never send to it again as it stands.** Someone on it may have deleted their account since.
- [ ] Make a fresh list with step 3.
- [ ] Take everyone off the Resend list who is not on the fresh one. For one person: **Audience**, the **More options** button beside them, **Delete contact**. For many: tick each one, then **Delete** in the bar.
- [ ] Add only the people who are new: **Add contacts**, then **Add Manually**.
- [ ] **Never delete the whole list and load it again.** Resend's pages don't say if it remembers who unsubscribed.
- [ ] **Never change anyone's unsubscribed mark, and never delete anyone who has one.** To see them, open **Audience**, press **All subscriptions**, and pick **Unsubscribed**. Resend won't write to them.

Comparing two lists of 260 by eye is slow. Say the word before the next email, and an agent can write you a command that shows who to take off and who to add.

---

> ### If you get a PO box
>
> It goes in one place: the line above "Unsubscribe" in the email. In the code that is one line in `lib/launch/launch-email.ts`. Say the word, an agent changes it there and on the words page, and you make the email again from step 2.
>
> Why it's offered: US law asks an email with an offer to carry a street address, a PO box or a registered mailbox (`launch-email/rules.md`; research, not legal advice). The town and ZIP alone is your ruling of 2026-12-30.

> ### If the day slips
>
> The last day this email can go is the day the new terms start, minus 14. After that, the command in step 2 refuses and says which day was the last.
>
> What to do then is on the go-live page, `2026-12-30-what-the-words-phase-leaves-for-go-live.md`, under "If a day moves". The new terms get a later start, and then you send.

---

## What was checked in Resend's own pages

All read on 2026-12-30.

| Question | What the page says |
|---|---|
| 1. Can finished HTML go into a broadcast? | Not said for the dashboard. The editor keeps the layout of what you paste. For templates, a different part of Resend, you can "paste or drag in" an HTML file. So step 5 has two ways. |
| 2. Where do the subject, preview text, From and Reply-To go? | In the broadcast editor. Preview text and Reply-To are there, as optional fields. |
| 3. Where is the test email, and who can get it? | **Test email**, to "one or more email addresses". A test leaves out a separate Reply-To address. Yours is the same as From, so a reply still goes to support@. Whether the unsubscribe link works in a test: not said. |
| 4. What does the import do with the first line, a repeat, or someone who unsubscribed? | Not said for the dashboard. Steps 4 and 8 say what to look at. |
| 5. Does a broadcast count against the 100 emails a day? | No: "broadcasts count against your contacts instead". The free plan allows 1,000 contacts. |
| 6. Does Resend add a postal address by itself? | Not said. Its rules ask you to include one. Step 6 says what to look for. |
| 7. How is someone taken off, and is the unsubscribed mark remembered? | **Delete contact** for one, **Delete** in the bar for many. Someone who unsubscribes stays on the list, marked **Unsubscribed**, and is not written to. If the mark survives loading the list again, or taking someone off and adding them back: not said. |
