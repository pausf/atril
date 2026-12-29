# pods-ahead

Tracker: none
Targets: pods
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> Adelante con todo

(2026-12-27, to a list of seven ideas for Kubernetes, all of them only reading.)

## Reading

Sixth of seven: notices before the fall: a disk almost full, a certificate about to end, a scheduled task that has not run, memory that only grows.

## Decision log

### Session 2026-12-27

- Q: of which pods? → A: of what is watched, and of nothing else: what I marked is what I want to be told about (assumed)
- Q: a switch of its own? → A: no: it goes with the watching, and its notices with those of a fall in Settings; fewer things to decide (assumed)
- Q: how is a certificate read, with no Secret read? → A: as a browser does: by connecting to the address that the Ingress gives, and looking at the date of what it shows (assumed)
- Q: how is a disk read? → A: from what the machine of the pod says of its volumes; it takes a permission that not everybody has, and without it nothing is said (assumed)
- Q: how is it known that a task did not run? → A: by its own timetable, compared with when the cluster last started it (assumed)
- Q: when is each told again? → A: only after it has been well (assumed)

## Outcomes

- Of what I watch, I am told that its memory will not last, that its disk is almost full, that its certificate ends in days or that its scheduled task did not run, before anybody notices.
- Each is told once, and is marked as read when it is over.
- What cannot be known is not told, and never as if it were well or wrong.

## Scope boundaries

In: those four, for what is watched; the notice; opening it leads to the pod.

Out: other limits to choose; notices of what is not watched; the disk that a pod uses outside its volumes; certificates that no Ingress names; hosts with a `*`; doing anything about it; asking Claude.

## Constraints

- Only reading (P1). No Secret is read: neither is the certificate taken from one.
- Nothing asked at every round but what is asked already.

## Prior decisions

- The memory is judged by its last hour, not by one reading: it goes up and down while it is well (assumed, 2026-12-27). Ceiling: one that fills in minutes falls first.
- A timetable is read here, in its five fields and its `@daily` names, with no library (assumed, 2026-12-27). Ceiling: what is not understood (`L`, `W`, `#`) is not judged.

## Task breakdown

- memory that will not last
- a task that did not run
- a certificate that ends
- a disk almost full

## Verification criteria

- **P90** When the measures of a round have been kept (P65), main shall judge each container of what is watched, of its pods that are there and that has a limit of memory and measures that go back 30 minutes at least, by those of its last hour: it will not last when, cut in three parts of the same time, the averages of the parts go up, the last measure is at 60 % of its limit or more, and at the slower of two paces, that of the line that best fits them and that of its last 30 minutes, it gets to the limit in less than two hours. With a part of that hour unseen (the Mac was asleep) it cannot be said. It is over when all the containers that can be judged have been seen out of it for 15 minutes in a row, and while none can be judged (Atril has just opened, the pod is new) it stays as it was and those minutes begin again. No question is asked for the limits: they come with the pods of the round. Ceiling: one test holds a case per clause.
  Proof: src/main/podahead.test.ts memory that will not last
- **P91** When a watched CronJob should have started more than 10 minutes ago, by its timetable in its time zone (UTC without one), since it exists and after its last start, and has not, main shall say that it did not run and when it was last due; not while it is suspended, nor with one of it running that does not let another (`Forbid`), nor with a timetable that is not understood. Of what was due while it was suspended Atril knows only what it saw: seen suspended, only what is due after it was seen so counts. It is over when it starts. Asked every 5 minutes at most.
  Proof: src/main/podahead.test.ts a task that did not run
  Proof: src/main/podcron.test.ts when a task was due
- **P92** Every 6 hours at most, main shall connect to port 443 of the hosts that the `tls` of the Ingresses that lead to a watched thing name, the first 20 of each namespace by name, with the name of the host and sending nothing else, and take the date its certificate ends, whether or not it is trusted: with less than 14 days left it shall say of which host and how many, or that it has ended. An Ingress leads to a thing when one of its rules names a Service whose selector the pods of the thing meet. It is over when it shows one with more, or no Ingress names it (with no pods it is not known). One that does not answer in 5 seconds is left as it was, whatever the rest say, and is asked again in an hour.
  Proof: src/main/podahead.test.ts a certificate that ends
  Proof: src/main/podcert.test.ts the date is read off what the host shows
- **P93** Every 10 minutes at most, main shall read, of each machine with pods of what is watched, what it says of their volumes (`get --raw /api/v1/nodes/<name>/proxy/stats/summary`), and say of those with a claim that are at 90 % or more which one and how full; it is over below 85 %, or when its pods no longer have it (with no pods it is not known). Between the two it stays as it was, and so does what a machine that does not answer would say. A cluster that does not allow it shall not be asked again while Atril is open.
  Proof: src/main/podahead.test.ts a disk almost full
- **P94** Each of the four shall be told once with a notice `pod`: «{name} se quedará sin memoria» with in how long, «{name} no se ha ejecutado» with when it was due, «El certificado de {host} caduca» with in how many days, or «ha caducado», «{name} tiene el disco casi lleno» with which and how full; with its namespace and its cluster, and none more until it is over, not even after Atril opens again. When one is over, only its notice shall be marked as read; and that the thing is well again, or no longer stuck, shall not mark any of these (P20, P79). Telling one shall leave alone what is known of a fall (P40). What cannot be read shall leave it as it was; while the thing is down (P20) neither the memory nor the disk are told, and when it is no longer, what is still so is. Unlike a fall (P19), what is so in the first round is told: it is news. That none of this can be read shall not mark the cluster as failed, but for a session that has ended (P51).
  Proof: src/main/podwatch.test.ts what is ahead is told once
  Proof: src/main/notices.test.ts only what is over is read
  Proof: src/main/notify.test.ts what is ahead says what and when
- **P95** In the list of notices these shall say «Antes de caer», with the row of Settings and the filter of a fall (P30); pressing one shall open the thing, as that of a fall does (P29).
  Proof: src/renderer/pods/podnotice.test.tsx what is ahead is said in the feed
- **P1** (amended) Main shall run `kubectl` only as `config get-contexts -o name`, `config current-context`, `config view --minify`, `get pods`, `get events`, `get replicasets`, `get deployments`, `get cronjobs`, `get ingresses`, `get services`, `get pods.metrics.k8s.io`, `get --raw` of the statistics of a machine or `logs`, each but the first three with `--context=<name>` and `--request-timeout`, and with its own limit of time; no answer of the window shall add a flag or another verb.
  Proof: src/main/pods.test.ts kubectl is only ever asked

## Approach

### Summary

`src/main/podahead.ts` finds what is ahead of the things of a namespace; `podwatch.ts` keeps and tells it, as it does falls. `src/main/podcron.ts` knows when a task was due.

### Technical context

- `createPodUsage` keeps the measures and the limits in memory; `measure(seen)` of `podwatch.ts` runs after the round, apart from it: the four go there, after the measures.
- `Kept` of the store gains `ahead?: string[]`, what has been told (`memory`, `late`, `disk <claim>`, `cert <host>`). A store of before has none.
- `notices.podWell(about)` marks as read by thing: with `ahead` it marks only the one that has it.
- `PodNews` gains `{ ahead, … }`; the words in `podNews` of `src/preload/pods-i18n.ts`.
- All questions go through `asked` (P51). The certificate goes with `node:tls`, `rejectUnauthorized: false`, since it is only looked at, and closed at once.
- The name of a machine goes in an address: it is checked with `NAME` first.

### The approach

Each of the four is given what was read and answers, for each thing, a list of `{ id, on, … }`: `on` true is ahead, false is over, and what is not known is not in the list. `gone(id)` tells of an id told before that nothing names any more. `createPodAhead` asks, each at its own pace. `podwatch` compares it with what was told: `on` and not told, it tells and saves; told and over, it closes and saves; the rest stays.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| the certificate from its Secret | Secrets are never read |
| cert-manager's `Certificate` | only of who uses it, and it says what it asked for, not what is served |
| `df` inside the pod | `exec` runs things in the cluster |
| a library for the timetable | sixty lines, and one thing less to keep |
| a threshold for memory | many live at 90 % all their life; what matters is that it goes up |

### Risks

| Risk | What catches it |
|---|---|
| telling what is no problem | each function has as many cases of what is well as of what is not, in its test |
| a slow host holding the watch | 5 seconds, apart from the rounds; P92's test |
| a machine's answer, large | every 10 minutes and once per machine; P93's test counts the questions |

### Validation and rollback

Stand-ins for kubectl and the certificate; the real app with memory that climbs, on video. One revert: the store of before ignores the new field.

### Complexity deliberately kept

Reading a timetable by hand.

## Checklist

- [x] memory that will not last, a task that did not run, a certificate that ends and a disk almost full are told before they are a fall · Closes: P1, P90, P91, P92, P93, P94, P95
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: podahead.ts 97.8% (446/456), notices.ts 100.0% (20/20), podcron.ts 98.8% (171/173), pods.ts 100.0% (15/15), podusage.ts 100.0% (3/3), podwatch.ts 98.6% (68/69), notice-words.ts 100.0% (9/9), pods-i18n.ts 100.0% (67/67); survivors justified in the allowlist

## Review findings

A cold reviewer ran every proof, all green, and found five faults, all fixed. An hour with a hole in it, the Mac asleep, counted as calm: the notice was read and then told again. The 15 minutes of calm went on counting while nothing could be seen. Averages that go up with a line that goes down said «in 1 minute». A pod that warms up as it starts and then stays level was told: now the slower of two paces counts, and the criterion says so. And a certificate whose host did not answer, with no network yet, waited six hours.
