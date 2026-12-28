# pods-watch

Tracker: none
Targets: pods
Durable decisions: the five in Prior decisions below

## The ask, verbatim

> Que podamos marcar que pods tiene que vigilar Claude o la otra IA por si se cae que no sea para todos , añadi icono a lado del posa con unos ojos

> Mejor el bot.que mira

> El botón de pos que mira

> Vigila la UX tiene que ser cómodo todo y lo de los pods que no tenga que darle a muchos botones si tengo que vigilar algo

> Y haz todo que sea un mcp

## Reading

The second of four. A button beside each pod, the face of a bot that looks when it is on; what is marked is looked at from any screen of Atril, and a notice says when it falls. Claude looking into why is the next one.

## Decision log

### Session 2026-12-27

- Q: what is marked, the pod or what it belongs to? → A: what it belongs to: Kubernetes gives a new pod another name, so a mark on the pod would be lost exactly when it falls. Its kind goes with it: a Deployment and a StatefulSet may share a name (assumed)
- Q: how often is it looked at? → A: every 30 s while Atril is open, only the namespaces with something marked; with nothing marked, never (assumed)
- Q: how many times is a fall told? → A: once, until it is well again; one already down when it is marked is not told, the person has it in front (assumed)
- Q: and coming back? → A: the notice still unread becomes read; the Mac says nothing (assumed)
- Q: and if the cluster cannot be read? → A: after ten rounds in a row, some 5 minutes, one notice says that nobody is watching, once until it is read again: a mark that does not watch and keeps quiet is worse than none (assumed)
- Q: does it go on with the window closed? → A: no: closing the window quits Atril, and changing that is another matter; minimised or behind others, it does (assumed)
- Q: a task that Kubernetes repeats keeps its failed runs: is it down for ever? → A: of a CronJob only its newest pod counts (assumed)
- Q: and what has no pods? → A: it has its row all the same, with the bot, so that it can be unmarked; it is not a fall (assumed)
- Q: two falls within two minutes? → A: they are grouped as every notice, and that press opens Notices (W189 stands) (assumed)
- Q: does it need permission through MCP? → A: no: it changes nothing in the cluster and is undone the same way (assumed)

## Outcomes

- I press the bot beside a pod and its eyes open: from then on Atril tells me on the Mac if it falls, wherever I am in Atril, and with its window minimised or behind others.
- The notice says what fell, why and where; pressing it opens that pod.
- If the cluster cannot be read, I am told that nobody is watching.
- What I watch is always in sight in the list, well or not.
- Another AI can see what is watched, and mark or unmark it.

## Scope boundaries

In: marking and unmarking; looking with another screen in view; the notice of a fall and that of not being able to look; its row in Settings; MCP.

Out: Claude or a bot looking into why, latency and charts (next changes); watching with Atril closed, which closing its window does; telling that one namespace of a cluster cannot be read while another can, for the screen says it on opening it; telling that something has no pods, for somebody may have put it to 0 on purpose; how notices are grouped; a whole namespace at one press.

## Constraints

- Only `get pods` is asked (P1), with `--namespace`; no new verb.
- What the window or MCP sends is checked before it is used (P2).
- To disk go, in place of what pods-see forbade, the names of the cluster, the namespace and what is marked, and in a notice those and the reason by its name; never kubectl's words, a line of a log or an address.
- No Claude call.

## Prior decisions

- What is marked is what the pod belongs to, never the pod: its name dies with it (assumed, 2026-12-27).
- One fall, one notice, kept on disk so that opening Atril again does not tell it twice (assumed, 2026-12-27).
- Not being able to look is told as well, once, after 5 minutes: a Mac that wakes or a VPN that takes its time is not a fall (assumed, 2026-12-27).
- Every 30 s, one call per namespace with something marked. Ceiling: with dozens of namespaces, dozens of calls; then, one of all of them per cluster (assumed, 2026-12-27).
- The bot that looks is the mark (the person, 2026-12-26), drawn in Atril's own lines.

## Task breakdown

- mark, keep and see what is watched
- look at it in the background and tell what falls

## Verification criteria

- **P16** Main shall say of each pod what it belongs to, as `<kind>/<name>`: `Deployment` and the name of its `ReplicaSet` without its last `-` and what follows when that is the pod's `pod-template-hash`; `CronJob` and the name of its `Job` without its last `-` and digits when they are 8 or more; any other owner that controls it, as it is; and of a pod nobody controls, `Pod` and its own name.
  Proof: src/main/pods.test.ts a pod says what it belongs to
- **P17** When asked to watch something, main shall keep it once in `pods-watch.json` with its cluster and namespace and tell the window; if the cluster is not one kubectl lists, or a name is not one of P2, then it shall refuse and keep nothing.
  Proof: src/main/podwatch.test.ts what is marked is kept once
  Proof: src/main/podwatch.test.ts a name that is not one is refused
- **P26** When asked to stop watching something kept, main shall take it out without asking kubectl anything, so that a cluster no longer listed does not hold it.
  Proof: src/main/podwatch.test.ts what is of a cluster that is gone can be unmarked
- **P18** While something is watched, main shall ask every 30 s, with `get pods --namespace`, for the pods of each namespace with something watched and of no other.
  Proof: src/main/podwatch.test.ts only the namespaces with something marked are asked
- **P27** Main shall not begin a round before the one before has ended, and with nothing watched shall run nothing.
  Proof: src/main/podwatch.test.ts rounds do not cross and none runs for nothing
- **P28** Main shall take something watched as down when a pod of it is down (P4), as well when none is and one at least is well or finished, and otherwise as it was; of a `CronJob` only the pod created last counts.
  Proof: src/main/podwatch.test.ts down well or as it was
- **P19** When something watched goes from well to down, main shall file one notice, `pod`, with its name, the reason of P3, its namespace and its cluster, and none more until it is well again, not even after Atril opens again; what its first round finds down shall be kept as down with no notice.
  Proof: src/main/podwatch.test.ts a fall is told once until it is well again
  Proof: src/main/podwatch.test.ts what was down when marked is not told
- **P20** When something watched is well again, main shall mark as read the notice of its fall.
  Proof: src/main/podwatch.test.ts being well again reads its notice
- **P21** If no namespace of a cluster with something watched has been read in ten rounds in a row, then main shall file one notice, `pod`, that says it is not being watched and which of P7 it is, never kubectl's words; it shall file no other of that cluster, not even after Atril opens again, until one is read, and then mark it as read.
  Proof: src/main/podwatch.test.ts a cluster that cannot be read is told once
- **P22** The notice shall say in the person's language what fell, why in the words of the «Pods» screen, and where; or that a cluster is not being watched and why.
  Proof: src/main/notify.test.ts a fallen pod says what why and where
- **P29** When a notice of these is pressed, in Notices or on the Mac, «Pods» shall open on its cluster, which stays as the one chosen (P13), with the first pod of it that is down open, or its first pod when none is.
  Proof: src/renderer/pods/podnotice.test.tsx a fallen pod's notice opens it
  Proof: src/main/notify.test.ts a click on a fallen pod's notice takes the window to it
- **P30** Settings shall have a row for these notices, «Se cae un pod que vigilas», on the Mac by default, and the filter of Notices shall call them «Pod caído».
  Proof: src/main/notices.test.ts a fallen pod goes to the Mac by default
  Proof: src/renderer/pods/podnotice.test.tsx a fallen pod's notice opens it
  Proof: src/renderer/settings/notifyTypes.test.ts the notice of a fallen pod has its row and its example
- **P23** Each pod of the «Pods» screen shall have beside it a button of its own, a bot that looks when what it belongs to is watched and sleeps when not, named «Vigilar {name}» and pressed or not for a screen reader; all the pods of the same thing change at once; if it could not be kept, then the screen shall say why and the button stay as it was.
  Proof: src/renderer/pods/pods.test.tsx a press on the bot watches what the pod belongs to
- **P9** (amended) The screen shall list the namespaces, those with something down first and then by name, and in each its pods that are down, starting or leaving, in that order, and then those that are well of what is watched or was until this visit, with their state in words, their restarts and since when; the rest, finished ones of what is watched included, shall be one line that says how many are well and, apart, how many finished, and opens on a press to show them all.
  Proof: src/renderer/pods/pods.test.tsx what is watched is always in sight
- **P24** Where something watched of the cluster has no pods, the screen shall give it a row in its namespace that says «Sin pods», with its bot; where the cluster cannot be read, one that says it is not seen from here; and what is of a cluster that kubectl no longer lists shall have its own section.
  Proof: src/renderer/pods/pods.test.tsx what is watched and has no pods can be unmarked
- **P25** Through MCP, `list_watched_pods` shall answer what is watched, as the tools that look.
  Proof: src/main/mcp/tools.test.ts another AI sees what is watched
- **P31** Through MCP, `watch_pod` shall mark or unmark, as the tools that act without the band that asks: only where the person lets other AIs do things (MC13).
  Proof: src/main/mcp/tools.test.ts another AI marks what is watched

## Approach

### Summary

`Pod` gains `of` and `born`; a watcher in main, like the line's, keeps a small file and goes round it; the notice travels as the rest.

### Technical context

New: `src/main/podwatch.ts`, its test, `src/renderer/pods/Looker.tsx` (the bot). Touched: `src/main/pods.ts` (`appOf`, `podsIn`), `notices.ts` (the kind), `notify.ts`, `index.ts`, `mcp/tools.ts`, the preload and its types, `Notices.tsx`, `notifyTypes.ts`, `Notifications.tsx`, `App.tsx`, `Pods.tsx`, `styles.css`, the Spanish texts, the user map. The words of a reason, now in `Pods.tsx`, go to `src/preload/` beside those of the activity, for main says them too.

### The approach

- `ownerOf(metadata)`: pure, from `ownerReferences` and the label.
- `createPodWatch({ run, tell, over, changed, now })`: `list`, `set`, `tick`; its file holds, of each thing, `{ cluster, ns, of, down? }`, `down` absent until its first round, and the clusters whose silence was already told. How many rounds in a row it failed lives in memory: rounds and not minutes, or a Mac that wakes without network would be told at once; after opening again, ten more before the first telling, and none if it was told.
- A round groups by cluster and namespace, one after another: a sign-in program that hangs holds one place, not ten.
- A notice opens by `{ cluster, ns, of }`: the screen looks for the pod that is down among those of that thing.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| marking the pod by its name | the name changes when it is replaced, which is what a fall does |
| `kubectl get pods --watch` | a process per namespace to look after; 30 s is soon enough to be told |
| notices for every pod of the cluster | the person asked for it not to be for all |
| asking all the namespaces at once | some MB every 30 s for one thing marked, and not everybody may |

### Risks

| Risk | What catches it |
|---|---|
| a pod that falls over and over fills the notices | one until it is well (P19), and one that just ended badly is down for 10 minutes (P4) |
| the Mac sleeps and wakes without network | ten rounds before telling (P21), and a round that fails changes nothing of what was known |
| two rounds cross | the next waits for the one before (P18) |

### Validation and rollback

Tests with a stand-in for `run`, red first; in the app, the fake `kubectl` that changes its answer. Rollback: one revert; `pods-watch.json` is left unread, and the stored notices of the kind have no words: they are the only thing an older Atril would show bare.

### Complexity deliberately kept

What is known of each thing is kept on disk, not in memory: without it, each opening of Atril would tell again what the person already knows.

## Checklist

- [x] what is marked is kept, seen and unmarked, in the screen and from outside · Closes: P9, P16, P17, P23, P24, P25, P26, P31
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: tools.ts 100.0% (0/0), notify.ts 93.8% (15/16), ops.ts 100.0% (8/8), pods.ts 100.0% (45/45), podwatch.ts 100.0% (244/244), notice-words.ts 100.0% (7/7), pods-i18n.ts 100.0% (76/76), App.tsx 95.5% (21/22), Notices.tsx 100.0% (10/10), Looker.tsx 100.0% (5/5), Pods.tsx 97.9% (233/238), notifyTypes.ts 100.0% (15/15), notices.ts 96.6% (28/29), stop.ts 100.0% (17/17); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] what falls is told, and opens · waits on box 1 · Closes: P18, P19, P20, P21, P22, P27, P28, P29, P30
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: tools.ts 100.0% (0/0), notify.ts 93.8% (15/16), ops.ts 100.0% (8/8), pods.ts 100.0% (45/45), podwatch.ts 100.0% (244/244), notice-words.ts 100.0% (7/7), pods-i18n.ts 100.0% (76/76), App.tsx 95.5% (21/22), Notices.tsx 100.0% (10/10), Looker.tsx 100.0% (5/5), Pods.tsx 97.9% (233/238), notifyTypes.ts 100.0% (15/15), notices.ts 96.6% (28/29), stop.ts 100.0% (17/17); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic

## Contract review

A cold reader found ten forks; all settled above. The worst: the outcome promised to watch with the window closed, and closing it quits Atril.

## Review findings

A cold reviewer ran every proof and found seven, all fixed: the keyboard lost its place on marking; what is watched was not shown when its cluster did not answer; a cluster unmarked in its tenth round was told; its count outlived it; a damaged or unreadable file; two failed writes at once; P30 did not cite the test of its label. One namespace closed for good while another of its cluster is read is left out, said in Scope.
