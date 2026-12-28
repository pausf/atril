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
- Q: when are two errors the same? → A: when they only differ in what changes from one time to another: numbers, dates, identifiers, addresses and the pod's own name; the words between quotes stay, as they usually are the name of what failed (assumed)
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
- A Python trace is before its error, not after: its error is grouped without it (assumed, 2026-12-27). Ceiling: searching shows it.

## Task breakdown

- read the lines of a service and group its errors
- search and see them on the screen

## Verification criteria

- **P82** When the lines of a service are asked for, with its cluster, namespace, `of` and one of 15, 60 or 360 minutes, main shall read the pods of that namespace and, that done, ask three at a time for the lines of the ten newest with that `of`, of all their containers, with their dates, in that time and the last 2,000 of each container; and, of those with a container that has restarted, also what it said before, in the same time and number. A container that cannot be read shall not take the others. All of it is one question to the cluster (P51), that counts as pressed when it comes from the window; it has failed when the pods could not be read or the session has ended, and then no more is asked: that the lines of some pod do not come says nothing of the cluster. Anything else in those four shall be refused with no command run.
  Proof: src/main/podlogs.test.ts the lines of every pod of a service
  Proof: src/main/podlogs.test.ts it is one question that a press repeats
  Proof: src/main/podlogs.test.ts a session that ends stops the rest, and only that is of the cluster
  Proof: src/preload/index.test.ts reading the lines of a service again is a press
- **P83** Main shall answer the lines in the order of their dates, each with its date, its pod and its text, with no colour codes and 2,000 characters at most; the last 10,000; how many pods there are and how many were read; whether lines were left out, of one container or of all; and why the ones that failed could not be read, once each reason. What comes with no date is no line, but why there are none. One that has not begun, or has nothing from before, has said nothing: it is no failure. If there were pods and nothing of any could be read, then it shall answer the trouble, as the list does (P7). Ceiling: one test holds a case per clause.
  Proof: src/main/podlogs.test.ts what a service said in order
  Proof: src/main/podlogs.test.ts what cannot be read does not take the rest
  Proof: src/main/podlogs.test.ts what kubectl says in place of the lines is why they are missing
  Proof: src/main/podlogs.test.ts one that cannot be read now is still told by what it said before
- **P84** A line that says its level (`level`, `severity`, `lvl` or `levelname`, in JSON or as `level=` among others with an `=` at its beginning) shall count as an error only when that level is error or worse, in words or in the numbers of pino and Monolog. One that does not shall when it has the word `error`, `fatal` or `panic`, or `CRITICAL`, `ALERT` or `EMERGENCY` in capitals, alone and not in a path, or a name with a capital that ends in `Exception` or `Error`; not when it says there are none (`0 errors`, `no error`, `error=0`, `error: null`), which a sentence that begins with those words does not (`error: null value in…`). A line is read whole before it is cut. The lines after it of the same container that begin with a blank or with `Caused by:` shall be its trace, and count as no other error.
  Proof: src/main/podlogs.test.ts what counts as an error
- **P85** Main shall group the errors that say the same once the pod's name, dates, identifiers, addresses and numbers are taken out, between quotes too, and answer of each group the last one: what it says (its `msg` or `message` when it is JSON), its text whole and its trace of 30 lines at most; how many times, in how many pods, and when it was first and last seen; the ones that happen most, first, and at the same number the most recent. 50 groups at most, and how many different ones there were.
  Proof: src/main/podlogs.test.ts the same error is one
- **P86** In a pod's detail, «Buscar en todo {name}» shall open, in the detail's place, the lines of what it belongs to: the time asked, an hour at first, the box to search and the errors grouped; pressing a group shall unfold its text and its trace. With no errors it shall say so and show the last 500 lines. «Volver», and Escape, shall bring the detail back, that was only hidden, with the focus where it was. Only a person's choice of another pod or cluster, or a notice, shall close it: not a pod that goes or gets well, nor the last one.
  Proof: src/renderer/pods/logs.test.tsx the errors of a service
  Proof: src/renderer/pods/logs.test.tsx only a choice closes the search
  Proof: src/renderer/pods/logs.test.tsx with no errors its lines are shown
- **P87** While something is written in the box, the lines that have it shall be shown, whatever its case, with what was found marked, each with its time and its pod, the last 500, and how many there are; asking the cluster nothing. Another time, or «Volver a leer», shall ask again, keeping what is written; an answer that comes late, of another time or another pod, shall be ignored.
  Proof: src/renderer/pods/logs.test.tsx a word is searched in every pod
- **P88** The screen shall say what is missing: pods not read and why, that there were more lines than those shown, and more errors than those listed; and when nothing could be read, why, with what can be done (P7).
  Proof: src/renderer/pods/logs.test.tsx what is missing is said
- **P89** Through MCP, `search_logs` shall answer the same with only the last 200 lines, or the last 200 that have a text; what is missing first, then the groups, then the lines, so that if it is cut (MC5) it is by the lines; as the tools that look.
  Proof: src/main/mcp/tools.test.ts another AI searches the logs of a service
  Proof: src/main/podlogs.test.ts another AI gets the last ones that have a text

## Approach

### Summary

`src/main/podlogs.ts` reads and groups; `src/renderer/pods/Logs.tsx` shows it in the place of the detail and searches in what it has.

### Technical context

- `ask`, `known`, `NAME`, `podsIn`, `wrong` of `src/main/pods.ts`; `Pod.of`, `Pod.born`, `Pod.restarts`.
- `kubectl logs <pod> --all-containers --prefix --timestamps --ignore-errors --since=<n>m --tail=2001`: each line is `[pod/<pod>/<container>] <RFC3339Nano> <text>`. Without `--ignore-errors` it stops at the first container that fails (read in its `logs.go`); with it, it ends with 0 and writes `error: <why>` with no prefix among the lines. The line 2,001 is only to know that there were more.
- Dates have up to nine decimals, without the zeros at the end, and the time zone of the node: they are compared by their second and their decimals padded.
- Channel `atril:pods:logs(cluster, ns, of, minutes, find?, pressed?)`; `find` is only given by MCP, that has no window to search in, and `pressed` only by the window.
- `Detail` in `Pods.tsx`; the focus rules of the other panels.

### The approach

`readingOf(text)` and `shapeOf(text, pod)` are pure and exported for their tests. `podLogs(cluster, thing, minutes, run)` gives a `PodLogs` (`{ pods, read, more, wrong, kinds, groups, lines }`) or a `PodsProblem`. The window keeps the answer with what it was asked for, and draws groups or lines from it.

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
| two different errors taken as one | P85's test: the words between quotes stay |
| a huge answer | the limits of P82 and P83, in their tests |
| a slow regular expression over a line of others | lines are cut at 2,000 characters before; P84's test has one that long |

### Validation and rollback

Tests with a stand-in for kubectl, that answers a container that fails as the real one does; the real app with a service that fails, on video. One revert; nothing is kept.

### Complexity deliberately kept

None.

## Checklist

- [x] the lines of a service are read, grouped and searched, also by other AIs · Closes: P82, P83, P84, P85, P86, P87, P88, P89
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: tools.ts 100.0% (0/0), podlogs.ts 99.0% (416/420), pods.ts 100.0% (12/12), index.ts 100.0% (3/3), Logs.tsx 98.4% (186/189), Pods.tsx 98.5% (66/67), podwatch.ts 100.0% (3/3); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic

## Review findings

A cold reviewer ran every proof, all green, and found fifteen faults, all fixed. Errors that were not counted: a sentence that begins with «null» or «none», names like `IOException`, one with blanks before it, a `level:` inside the text, a long JSON line cut before its level. What was missing without saying so: kubelet's own words taken as a line, groups beyond 50, what a pod said before when now it cannot be read. On the screen: Escape was no longer heard when the pressed button went, and the search went with the last pod. Also half an emoji, `Cafe::add` taken for an address, the focus with nothing to go back to, why only ten pods, and two clauses with no proof. And, of its questions: with the session ended no more is asked, and lines that do not come no longer mark the cluster.
