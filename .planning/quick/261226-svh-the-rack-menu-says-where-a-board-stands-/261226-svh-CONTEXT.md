# 261226-svh: the rack menu says where a board stands and what the press does

**The founder, 2026-12-26:** "Didn't we change the Make Public and In the Shop selections? Make Public, and Make Private?" then
"Maybe Board is private - Make public, and Board is public - Make private (if available, otherwise just Board is public).
Would be nice for good uses to have a n of m private count too."

## Decisions

- **D-01: The row says where the board stands, then what pressing it does.** On a saved board's three-dot menu:

  | Row today (`rackShopRowOf`) | Board | New words | Press |
  |---|---|---|---|
  | `tick` | private | Board is private - Make public | as today: goes public at once |
  | `tick` | public | Board is public - Make private | as today: goes private at once |
  | `one-way` | private | Board is private - Make public… | as today: opens the one-way box |
  | `null` | public, no private boards on the plan | Board is public | nothing: words only |
  | `locked-private` | public, FAIR, once charging starts | Board is public - Make private, with the padlock | as today (Phase 27 D-13): the lock window |
  | plan can't be read (Phase 27 D-24) | either | Board is public, or Board is private | nothing: words only |
  | `unhide`, or hidden on another's rack | hidden | unchanged | unchanged |

  His words use a spaced hyphen; keep it. The row is an action now, not a tick: no tick mark and no `menuitemcheckbox`.
- **D-02: The GOOD plan's row carries the count,** "2 of 5 private boards used", as a small muted second line under the row's
  words, on private and public boards alike. The same words, the same number and the same rule for when it shows as the rack's
  heading line (Phase 27 D-29, `rack-config.ts`). FAIR, EPIC and the live site today show no count.
- **D-03 (confirmed by the founder, 2026-12-26: "right, keep the padlock row for FAIR i like that"):** the padlocked row stays for FAIR once charging starts, in the new words. "Just
  Board is public" covers every other case without private boards.
- What a press does, who may do it, the one-way box and every server rule stay exactly as they are.
- Nothing about enforcing the 5 (Phase 28).
