# qa-list

Tracker: none
Queued: 2026-12-24

## The ask, verbatim

> las pruebs de qa que se puedan ver desde dentro del chat y en un listado ver todas

## Reading

The card inside the chat belongs to `agent-chat`. This change is the list: a «QA» screen in the rail with the tests of
every task.

- Grouped by task, the ones with a failure first; each group names its project, when it ran, and opens its chat.
- Filters: all, failing, not tested, passing, and by project. Choosing «failing» shows the steps and shots at once.
- One row for both places: the same component draws a test in the chat card and in the list.
- «Not tested» is never counted as passing, and says why.
- Running again asks an agent, so it spends quota: only on the person's press (assumed).
- The chat card links to the list, and the list to each chat.
