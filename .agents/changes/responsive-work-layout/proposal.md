# responsive-work-layout

Tracker: GitHub pausf/atril#17 (label `dogfood`, open)
Kind: **bug** — something already built behaves wrong.
Criterion ids: W520 and up.

## Ask (verbatim, issue #17)

Title: Work screen squeezes the terminal on narrow windows and starves the Libretto panel on wide ones

The work screen is a fixed grid: `grid-template-columns: 300px 1fr 330px` (src/renderer/styles.css, `.body`).

**At ~900 px wide** the sidebar and the Libretto panel keep their widths and the centre drops to ~350 px: the six step labels pile up unreadably, the work id wraps, the terminal header wraps, the terminal itself is ~300 px (Claude Code unusable), and Uno/Todos and the focus-mode button vanish.

**At 1920 px** the Libretto panel stays at ~330 px, so each box's diff is cut off while the terminal takes ~1200 px.

Expected:
- below ~1100 px, fold the right panel (or the sidebar) instead of squeezing the terminal; the steps collapse to the current one only (e.g. "Build 2/4");
- on wide windows the right panel grows with the window (or the diff wraps).

Found in a QA tour of the app (findings 29 and 30).

## Run request

Full Libretto flow. Drive the real app at 900, 1280 and 1920 px to prove it. Open a PR against main with "Fixes #17"; never merge it, never push anywhere but pausf/atril.

## Reading

Reproduction: open a work, resize the window to 900 / 1920 px. Observed: centre ~350 px at 900, panel stuck at 330 px at 1920. Cause: the fixed `.body` track list at `styles.css:278` (checked against origin/main, still true). Phase 2 writes the criteria, red first.
