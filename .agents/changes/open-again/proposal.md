# Open again where one was

Targets: workspaces
Durable decisions: the one in Prior decisions below

## The ask

"Volver al trabajo que tenías abierto al reiniciar" (Pau, 2026-12-31).

## The reading

Atril opens with no work chosen: with four in flight one has to find again the one that was open. `seen.json` already keeps when each work was last on screen, and is stamped on quitting (W890).

## Decision log

### Session 2026-12-31
- Q: keep it in `ui.json`, or read it from `seen.json`? → A: from `seen.json`, that already knows; two records of the same would disagree (assumed)
- Q: and the section one was in? → A: no: which section Atril opens on is a choice in Settings, and it stays one (assumed)
- Q: and if the last thing one did was to leave no work chosen? → A: the last that was open comes back all the same (assumed)
- Q: is its agent started again if it is stopped? → A: no: it is shown as stopped, with its button; opening Atril spends nothing (assumed)

## Outcomes

- Closing Atril and opening it again shows the work that was open, with its conversation, without a click. The same after the Mac restarts or Atril dies.
- If that work is no longer there, the one open before it.
- The card of what happened there while one was away (W891) shows, as when choosing it.

## Scope boundaries

In: which work is chosen as the window opens. Out: the section, the tab in front, the panel, what was half written, and how far down the conversation was; starting agents; the phone.

## Constraints

- Nothing chosen meanwhile is taken away: a notice pressed while Atril opens wins.
- The list that cannot be read (W145) chooses nothing, nor does it when it is read later.
- No new file and no new write.

## Prior decisions

- Which work was last open is read from `seen.json`, never kept twice (2026-12-31, assumed).

## Task breakdown

- the last work opens again

## Verification criteria

- **W1918** When the window asks which of some works was last open, main shall answer the one of them with the newest time in `seen.json`, or none if it has no time for any. Atril dying does not confuse the one that was open with the one left for it (W890).
  Proof: src/main/away.test.ts the last work open is known, also after dying
- **W890** (amended) When the window reports a new selected work (`away.visit(id | null)`), main shall write the current time (epoch ms) to `<ATRIL_HOME>/seen.json` for the work it arrives at, and a millisecond before it for the one it leaves, keeping every other entry, also when switches overlap (one write at a time); on `before-quit` (`stampNow()`) it shall write it for the work selected then, and nothing when none is. Each write goes through a temp file and a rename, and leaves no temp file. A missing, unreadable or non-object `seen.json`, or a non-number entry, reads as empty and is replaced whole on the next write. Ceiling: one test holds a case per clause; the `before-quit` line in `index.ts` is seen in the real app.
  Proof: src/main/away.test.ts stamps the work left, the work arrived at and the one selected at quit
  Proof: src/main/away.test.ts switches that overlap keep every stamp
  Proof: src/main/away.test.ts a damaged seen file reads as empty
- **W1919** When the window first reads its list of works as it opens, and no work has been chosen meanwhile, it shall choose the last one open (W1918) among those of the list that are not merged. It shall not change the section it opens on, nor start an agent. When none was ever open, or that first reading fails, it shall choose none, then or later. Ceiling: one test holds a case per clause; that no agent starts is that nothing but choosing is done.
  Proof: src/renderer/open-again.test.tsx the work that was open comes back
  Proof: src/renderer/open-again.test.tsx what is chosen meanwhile stays

## Approach

### Summary

A read beside the ones `createAway` has, one channel, and one line where the window first lists its works.

### Technical context

Electron, React 19, vitest. `src/main/away.ts` (`createAway`), `src/main/index.ts` (its channels), `src/preload/{api,index}.ts`, `src/renderer/App.tsx` (the first listing), `src/renderer/mockApi.ts`, and the guard of what other AIs can use (MC8), where the channel is left out: it only tells the window what to show.

### The approach

`away.last(ids)` reads `seen.json` and answers the id with the greatest time. `visit` stamps the one that is left a millisecond before the one that opens: today both get the same, and only quitting tells them apart. The window calls `last` after its first list and sets it only if nothing is chosen.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| `open` in `ui.json` | a write per click, and a second answer to the same question |
| `localStorage` | the window's own store is not where Atril keeps anything |

### Risks

| Risk | What catches it |
|---|---|
| tests that start with no work chosen find one | the double answers none unless told |
| a work seen long ago comes back after years | it is only one of the works of the list |

### Validation and rollback

The new tests are seen red first; driven in the app by closing and opening it. One revert, nothing migrates.

### Complexity deliberately kept

None.

## Checklist

- [x] the last work opens again · Closes: W890, W1918, W1919
  Evidence: open-again.test.tsx and away.test.ts red, then green; driven in the app · Mutation: tools.ts 100.0% (0/0), diary.ts 100.0% (144/144), automations.ts 100.0% (4/4), away.ts 100.0% (11/11), automation-times.ts 98.4% (61/62), App.tsx 96.0% (24/25), AutomationList.tsx 100.0% (13/13), Automations.tsx 97.6% (122/125), Week.tsx 98.1% (153/156), Notices.tsx 98.9% (93/94); survivors justified in the allowlist
