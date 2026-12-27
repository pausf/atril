# pods-logs

Tracker: none
Targets: pods
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> Adelante con todo

(2026-12-27, to a list of seven ideas for Kubernetes, all of them only reading.)

## Reading

Fifth of seven: searching the logs of all the pods of a service at once, the repeated errors grouped with how many times.

## Decision log

### Session 2026-12-27

- Q: where is it asked for? → A: in a pod's detail, beside «Lo último que ha dicho», with «Buscar en todo {name}»; it opens in the detail's own place, with «Volver» (assumed)
- Q: how far back? → A: 15 minutes, an hour or six hours, an hour at first (assumed)
- Q: what is seen first? → A: the errors, grouped; with no errors, or as soon as something is written in the search, the lines (assumed)
- Q: when are two errors the same? → A: when they only differ in what changes from one time to another: numbers, dates, identifiers, addresses, and what goes between quotes stays, as it usually is the name of what failed (assumed)
- Q: does each search ask the cluster again? → A: no: it is asked once, and searched here; «Volver a leer» asks again (assumed)
- Q: and what a pod said before it restarted? → A: also, when one of its containers has restarted: that is usually where the error is (assumed)
- Q: does it move by itself? → A: no: a text being read does not run away (assumed)

## Outcomes

- From a pod I press once and see what fails in the whole service: each error once, how many times, in how many pods and when it was last seen.
- I write a word and see the lines of every pod that have it, in order, with which pod said each.
- If something could not be read, or there was more than fits, it says so.

## Scope boundaries

In: the pods there now of what a pod belongs to (`of`), with what their containers said before their last restart; errors grouped; search by text; an MCP tool.

Out: logs of pods that are gone; following them live; searching several services at once; regular expressions; saving or exporting; asking Claude about a group; hiding what looks like a key, since the screen already shows a pod's lines as they are.

## Constraints

- Only `kubectl logs` and `get pods`, with the limits of the others; three at a time.
- Nothing is kept on disk.
- No Claude call.

## Prior decisions

- An error is told by its words, not by a format: each service writes in its own (assumed, 2026-12-27). Ceiling: one that says its errors in other words is seen by searching.
- Ten pods, 2,000 lines of each container and 10,000 in all, the last ones (assumed, 2026-12-27). Ceiling: a service that writes more than that in the time asked; it is said, and a shorter time shows them whole.

## Task breakdown

- read the lines of a service and group its errors
- search and see them on the screen

## Verification criteria

- **P82** When the lines of a service are asked for, with its cluster, namespace, `of` and one of 15, 60 or 360 minutes, main shall read the pods of that namespace and ask, three at a time, for the lines of the ten newest with that `of`, of all their containers, with their dates, in that time and 2,000 at most of each container; and, of those with a container that has restarted, also what it said before. Anything else in those four shall be refused with no command run.
  Proof: src/main/podlogs.test.ts the lines of every pod of a service
- **P83** Main shall answer the lines in the order of their dates, each with its date, its pod and its text, with no colour codes and 2,000 characters at most; the last 10,000; how many pods there are and how many were read; whether lines were left out; and why the ones that failed could not be read, once each reason. If none could be read, then it shall answer the trouble, as the list does (P7). Ceiling: one test holds a case per clause.
  Proof: src/main/podlogs.test.ts what a service said in order
- **P84** A line shall count as an error when its level says so (`error`, `fatal`, `critical`, `panic`, `emergency`, `alert`, in a JSON `level`, `severity` or `lvl`, or as a word of its text), or when it names an exception; not when the word is part of another, nor when what follows says there are none (`0 errors`, `errors=0`, `error: null`). The lines of a trace, that begin with a blank, shall go with the error before them of the same pod, and count as no other error.
  Proof: src/main/podlogs.test.ts what counts as an error
- **P85** Main shall group the errors that say the same once dates, identifiers, addresses and numbers are taken out, and answer of each group the text of the last one, its trace of 30 lines at most, how many times, in how many pods, and when it was first and last seen; the ones that happen most, first, and at the same number the most recent. 50 groups at most.
  Proof: src/main/podlogs.test.ts the same error is one
- **P86** In a pod's detail, «Buscar en todo {name}» shall open, in the detail's place, the lines of what it belongs to: the time asked, an hour at first, the box to search and the errors grouped; pressing a group shall unfold its trace. With no errors it shall say so and show the lines. «Volver», and Escape, shall bring the detail back, with the focus where it was. Choosing another pod shall close it.
  Proof: src/renderer/pods/logs.test.tsx the errors of a service
- **P87** While something is written in the box, the lines that have it shall be shown, whatever its case, with what was found marked, each with its time and its pod, the last 500, and how many there are; asking the cluster nothing. Another time, or «Volver a leer», shall ask again, keeping what is written; an answer that comes late, of another time or another pod, shall be ignored.
  Proof: src/renderer/pods/logs.test.tsx a word is searched in every pod
- **P88** The screen shall say what is missing: pods not read and why, and that there were more lines than those shown; and when nothing could be read, why, with what can be done (P7).
  Proof: src/renderer/pods/logs.test.tsx what is missing is said
- **P89** Through MCP, `search_logs` shall answer the groups and the last 200 lines, or those that have a text; as the tools that look.
  Proof: src/main/mcp/tools.test.ts another AI searches the logs of a service

## Approach

### Summary

`src/main/podlogs.ts` reads and groups; `src/renderer/pods/Logs.tsx` shows it in the place of the detail and searches in what it has.

### Technical context

- `ask`, `known`, `NAME`, `podsIn`, `wrong` of `src/main/pods.ts`; `Pod.of`, `Pod.born`, `Pod.restarts`.
- `kubectl logs <pod> --all-containers --prefix --timestamps --since=<n>m --tail=2000`: each line is `[pod/<pod>/<container>] <RFC3339Nano> <text>`. `--previous` with `--all-containers` fails when one container has none, but gives the others: its output is kept and its failure ignored.
- Dates have nanoseconds and `Z`: as text of the same length they sort; Kubernetes drops zeros at the end, so they are compared up to the letter `Z` and padded.
- Channel `atril:pods:logs(cluster, thing, minutes, find?)`; `find` is only given by MCP, that has no window to search in.
- `Detail` in `Pods.tsx`; the focus rules of the other panels.

### The approach

`errorIn(text)` and `shapeOf(text)` are pure and exported for their tests. `podLogs(cluster, thing, minutes, run)` gives a `PodLogs` (`{ lines, groups, pods, read, more, wrong }`) or a `PodsProblem`. The window keeps the answer with what it was asked for, and draws groups or lines from it.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| `kubectl logs -l <selector>` | the selector is of the Deployment, that not everybody may read, and a StatefulSet's or a CronJob's is elsewhere |
| searching in main at each letter | a trip and, without keeping them, a question to the cluster at each letter |
| Claude groups them | it costs, and what repeats is a matter of counting |
| the last lines of the detail for all pods | 40 lines do not tell what repeats |

### Risks

| Risk | What catches it |
|---|---|
| two different errors taken as one | P85's test: what is between quotes stays |
| a huge answer | the limits of P82 and P83, in their tests |
| a slow regular expression over a line of others | lines are cut at 2,000 characters before; P84's test has one that long |

### Validation and rollback

Tests with a stand-in for kubectl; the real app with a service that fails, on video. One revert; nothing is kept.

### Complexity deliberately kept

None.

## Checklist

- [ ] the lines of a service are read, grouped and searched, also by other AIs · Closes: P82, P83, P84, P85, P86, P87, P88, P89
