# tour-skips-missing

Tracker: GitHub pausf/atril#18 (label `dogfood`). Type: **bug** — something already built behaves wrong.

## Ask (verbatim, issue #18 "Tour shows steps that point at nothing on a first launch")

> The tour has 25 fixed steps (src/renderer/tour/Tour.tsx). On a first launch with no works, six of them (up next, the steps, boxes, subagents, manual or automatic, score and review) have no target on screen: the card floats in the middle over an empty terminal explaining parts that don't exist yet. A missing target yields `box = null` and the step is shown anyway.
>
> Expected: skip (or fold into one summary step) the steps whose target is missing, so the count and the "3 min" promise match what the person can actually see.
>
> Found in a QA tour of the app (finding 3).

Run instruction: full Libretto flow, criterion ids W540 and up, drive the real app with a temp `ATRIL_HOME` to prove a first launch skips them, open a PR against main with "Fixes #18", never merge, never push anywhere but pausf/atril.
