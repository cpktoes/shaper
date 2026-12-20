# Deferred items — quick 261219-x69

## The desktop baseline pictures can be taken before the page has woken up (pre-existing, not fixed here)

`e2e/desktop-baseline.spec.ts` takes each screen's picture as soon as one element is visible, without waiting for React to
take over the page. Some screens draw differently in the server's first HTML than once the page is running (FINS' measurement
labels are 14 units in the server's HTML and 10.5 once the drawing has been measured; TEMPLATE's and RAILS' callouts move a
little too). When two pictures taken 100 ms apart both catch the server's version, the test compares that to the baseline
and fails with about 1% of pixels different.

Measured on 2026-12-20 under a heavily loaded machine (load average 30-85):

- With the layout as it was before this task (6d8b71ce), TEMPLATE and RAILS failed this way in one of two runs.
- With this task's layout, TEMPLATE, RAILS and FINS failed this way in some runs and passed in others; every one of the six
  pictures passed at least once.
- With a 4-second wait added before each picture (a temporary edit, not committed), all six pictures matched the baselines
  exactly with this task's layout, twelve of twelve, so no settled screen changed.

Fix for later: wait until the page is owned by React (the `waitForReactOwned` idiom in `e2e/desktop-safari-print.spec.ts`)
before each `toHaveScreenshot`, in its own quick task.
