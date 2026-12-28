# Quick 261228-f4z: the Shop's name check catches the forms of its strongest words

**What happened (the founder, 2026-12-28, walking Phase 28 on the practice site):** as FAIR he renamed a private board "fucker" and pressed Make Public. It stood in the Shop under that name. The same gap is on the live site.

**Cause (found, not guessed):** the check ran. `isBlockedName` (`lib/shop/blocked-words.ts`) matches whole words against `lib/shop/blocked-words.list.ts` (LDNOOBW, 373 entries), which holds the plain word and not this form. Of the list's 256 single words with the usual endings added, 4,737 forms get through.

## Decisions

- **D-01: The endings go on the strongest words only, never on the whole list.** Measured against the Mac's dictionary (`/usr/share/dict/words`), endings on every entry would block spicy, spiced, spicing, cumin, groper (a fish), groping, titer, titter, cocky, cocker, cocked, vibratory, anally and barebacked. "Contains" on every entry would block Hancock, sweetwater, swanky and over a thousand more.
- **D-02: Two groups of strong words, chosen by hand and written in the list file** (it never reaches a browser), each under a comment saying it is ours and not LDNOOBW's:
  - **Blocked anywhere inside a word** (no dictionary word holds them): fuck, asshole, jizz. "motherfucker" and "clusterfuck" come with the first.
  - **Blocked with an ending:** shit, cunt, bitch, nigger, nigga, faggot, whore, slut, wank, twat, dildo, pussy, cocksucker, and any other entry of the same strength the planner finds in the list. Endings: s, es, er, ers, ed, y, ty, ier, head(s), face(s), hole(s), and ing/in, with the last consonant doubled or a final e dropped or y turned to ie where English does (shitty, slutty, whoring, pussies).
- **D-03: Honest names still pass.** Never blocked: bitchin and bitching ("Bitchin' Fish" is surf praise), niggardly, Scunthorpe, Matsushita, Mishit, Hancock, Cockatoo, swanky, sweetwater, spicy, cumin, groper, Dick, and every name the tests already let through. The 82-name sample stays at none blocked.
- **D-04: The disguises still work on the forms** (numbers for letters, stretched letters, accents), through the same clean-up.
- **D-05: One place.** Save, Rename on a public board, Make Public, Duplicate, Import and the display name all ask `isBlockedName`; nothing in them changes. A private board may still have any name.
- **D-06: Nothing already in the Shop is renamed or hidden by this.** The founder hides one by hand if he finds it.

## Proof wanted

Unit tests written first and seen to fail; the exact word he typed, plain and disguised; a test that walks a small fixed list of honest words that look close (not the Mac's dictionary, which a build machine may lack). While building, run the whole Mac dictionary through old and new once, and put every newly blocked word in the SUMMARY.

## Added after planning (the orchestrator, 2026-12-28)

- **D-07: The plan's leftovers are closed too, as whole words written out by hand** in our own table, with the table's usual endings where they make sense and never as a rule on the whole list: shithouse, shitshow, shitstorm, shitbag, dipshit, horseshit, batshit, apeshit, dumbass, dickhead, bastards, rapists, fuk, fuks, fuker, fuking, niggaz. "Mishit", "Matsushita", "Dick" and "Jackass" (an animal, and a mild word) still pass.
