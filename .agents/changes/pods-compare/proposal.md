# pods-compare

Tracker: none
Targets: pods
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> Adelante con todo

(2026-12-27, to a list of seven ideas for Kubernetes, all of them only reading.)

## Reading

Seventh of seven: which version is in testing and which in production, and what is left to go up.

## Decision log

### Session 2026-12-27

- Q: what is an environment? → A: a cluster, or a namespace of a cluster: both ways are common, and each side is chosen with the two (assumed)
- Q: where? → A: in the «Pods» screen, with a button «Comparar» beside the cluster; it takes the place of the list until one goes back (assumed)
- Q: what is compared? → A: the images of each Deployment, by name; what is the same folds into one line (assumed)
- Q: where do the names of the namespaces come from? → A: from the same reading: the whole cluster is read, and the choice of a namespace is made on what came (assumed)
- Q: what of what a person may not see? → A: it is said that it is not seen, never that it is not there (assumed)
- Q: and what is left to go up? → A: the changes between the two versions, as «Qué cambió» finds them in the project's git (P55–P57), both ways: what is only here, and what is only there, which is a fix made in a hurry (assumed)

## Outcomes

- I choose two environments and see at a glance which services are not at the same version, and which are only in one.
- Of one that is not, I open it and read the changes that are left to go up, each with its MR.
- What I chose is there the next time.

## Scope boundaries

In: two environments at a time; Deployments; versions; the changes between them; the same for another AI.

Out: deploying or promoting; StatefulSets, and what is not a version (settings, variables, replicas); more than two at once; names that differ between environments (`api` and `api-test`).

## Constraints

- Only reading (P1), with nothing new asked: `get deployments`.
- Git is only read, in the project that is on this Mac, with no `fetch`.

## Prior decisions

- Services are matched by name, and by namespace too when both sides are whole clusters (assumed, 2026-12-27). Ceiling: one named otherwise in each environment is said to be only in one.
- The comparison is asked when chosen and with «Volver a mirar», never by itself (assumed, 2026-12-27).

## Task breakdown

- the versions of two environments side by side
- what is left to go up of one

## Verification criteria

- **P96** When two environments are asked for, each a cluster and, if wanted, one of its namespaces, main shall read the Deployments of each cluster once (`--all-namespaces`; if that is not allowed, those of the namespace asked for, or of the context's own) and answer, of each side, its namespaces and whether it only sees one, and a row for every name in either: its namespace on each side and the images of its containers, those that start first included, and nothing else of it. Rows shall be matched by name and namespace when neither side has one chosen, and by name when one has; if the other side then has the name in several, each shall be a row. If a side cannot be read, then it shall answer its trouble and which side it was. Of a cluster not all of which may be seen, a side with no namespace chosen shall be the context's own, and nothing that was read for the other side.
  Proof: src/main/podcompare.test.ts two environments side by side
  Proof: src/main/podcompare.test.ts a side that cannot be read is said
- **P97** Images shall be paired by the last part of their name, whatever their registry and their container, and be the same with the same tag, or with the same digest when both give one; a row shall be the same when all of its images are. Of an image that is not the same it shall say its version on each side: the tag, or the digest when the tags are equal or missing, and nothing on a side that does not have it.
  Proof: src/main/podcompare.test.ts what counts as the same version
- **P98** When what is left between two images is asked for, main shall find the one project whose git has both versions, as P55 does, and answer the changes that only the first has and those that only the second has, 20 at most of each and whether there are more, each with the address of its MR (P56); if no project has both, or more than one has, then it shall answer `nowhere`.
  Proof: src/main/podchange.test.ts what is only in one of two versions
- **P99** «Comparar», beside the cluster in «Pods», shall take the place of the list with two choices, «De» and «A», each of a cluster and of one of the namespaces that were read of it («Todos» at first), and a button that swaps them; «De» shall be at first the cluster that was being looked at. It shall ask when both clusters are chosen, when a choice changes, and with «Volver a mirar», always as a press (P51) and never by itself; with the two sides equal it shall ask for two different ones. «Volver» and Escape shall bring the list back with the focus on the button, and a notice that opens a pod shall close it too.
  Proof: src/renderer/pods/compare.test.tsx two environments are chosen
  Proof: src/renderer/pods/compare.test.tsx it is left with the focus in its place
- **P103** The two choices shall be kept, on disk too, and be there the next time; a cluster that kubectl no longer has shall count as not chosen.
  Proof: src/renderer/pods/compare.test.tsx the choices are there the next time
  Proof: src/main/ui.test.ts the environments compared are kept
- **P100** It shall list first the services that are not the same, with the version of each side in its column, then those that are only in one, with «No está», or «No se ve desde aquí» when the other side only sees one namespace, and the rest in one line that says how many are the same and opens on a press; if all are the same, then it shall say so. A side with no namespace chosen that only sees its own shall be said, once for each cluster, and one that cannot be read shall show its trouble as P7 and P46 do, always with «Volver a mirar» after signing in.
  Proof: src/renderer/pods/compare.test.tsx what is not the same comes first
  Proof: src/renderer/pods/compare.test.tsx a cluster that cannot be read says how to fix it
- **P101** Where a service has one image that is not the same, on both sides and with different tags, pressing it shall unfold under it what is left to go up to «A», and apart what «A» has and «De» has not, each with a link to its MR; «Las dos llevan los mismos cambios» with neither; or that there is not one project of this Mac, and only one, with both versions. When what was pressed in it goes, the focus shall stay in it or on its service. The others shall not be pressed.
  Proof: src/renderer/pods/compare.test.tsx what is left to go up
- **P102** The door of the MCP shall offer both as tools that only look, `compare_environments` and `left_to_deploy`.
  Proof: src/main/mcp/tools.test.ts another AI compares two environments

## Approach

### Summary

`src/main/podcompare.ts` reads and matches; `podchange.ts` already finds the changes between two images, and is asked both ways. `src/renderer/pods/Compare.tsx` shows them.

### Technical context

- `asked` queues what goes to a cluster that may open the browser: each side is one question to it.
- `imageOf` is of `podchange.ts`: exported.
- `between({from, to})` of `podchange.ts` finds the project and logs `was..now`: the finding is taken apart from the logging, so that both ways need one finding.
- Channels: `atril:pods:compare(from, to, pressed)`, a side being `{ cluster, ns? }`, and `atril:pods:left(from, to)`; `from` and `to` are images as `compare` gave them, and are checked again: nothing the window says reaches git but as the end of a ref.
- The choices are kept in the ui's store as `podsCompare`, beside `podsCluster`.

### The approach

Main matches and says what differs, so that another AI gets the same. The screen only orders and folds. What is left is asked when a row opens, never for all: each looks through every project.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| comparing with the previous ReplicaSets | it says what was deployed, not what is elsewhere |
| asking what is left of every row at once | tens of git calls to read one or two |
| a table of all the clusters | two is what one asks oneself before going up; more do not fit at 900 px |

### Risks

| Risk | What catches it |
|---|---|
| the project's git is behind, with no `fetch` | it says that the history does not have both versions, and not that nothing is left; P101's test |
| a cluster whose sign-in opens the browser | P51: only a press asks; P100's test |

### Validation and rollback

A stand-in for kubectl with two clusters and a real git in its tests; the real app on video. One revert: the store of before ignores the new field.

### Complexity deliberately kept

None.

## Checklist

- [x] two environments side by side, and what is left to go up between them · Closes: P96, P97, P98, P99, P100, P101, P102, P103
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: tools.ts 100.0% (0/0), podchange.ts 98.6% (70/71), podcompare.ts 99.1% (222/224), podwatch.ts 100.0% (7/7), ui.ts 100.0% (26/26), App.tsx 100.0% (8/8), Changed.tsx 100.0% (25/25), Compare.tsx 97.8% (309/316), Pods.tsx 100.0% (20/20), ui.tsx 100.0% (2/2); survivors justified in the allowlist

## Review findings

A cold reviewer ran every proof, all green, and found five faults, all fixed. For a person who may not see a whole cluster, its two sides shared what was read for both, so a service could be said four times, or to be where it is not; and the side that failed was always told as the first. The focus was lost when «more» or «Try again» went with what they brought. That one only sees a namespace was said twice. And two projects with both versions were told as none.
