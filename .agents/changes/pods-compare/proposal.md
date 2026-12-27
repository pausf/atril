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

- **P96** When two environments are asked for, each a cluster and, if wanted, one of its namespaces, main shall read the Deployments of each (`--all-namespaces`, or those of the one namespace; with P5 when not allowed) and answer, for every name in either, the images of each side, and nothing else of them: matched by name, and by namespace as well when neither side has one chosen; if a side with no namespace has the name in several, each shall be a row of its own against the same one of the other side. If one side cannot be read, then it shall answer its trouble and which side it was. Two sides of one cluster and namespaces to read shall be asked once.
  Proof: src/main/podcompare.test.ts two environments side by side
  Proof: src/main/podcompare.test.ts a side that cannot be read is said
- **P97** A row shall be the same when the images of its containers are, by the last part of the name of each image, whatever its registry, and its tag; with the same tag and two digests given, by the digest too. Otherwise it shall say of each image that is not the same its version on each side, as P54 says it.
  Proof: src/main/podcompare.test.ts what counts as the same version
- **P98** When what is left of a row is asked for, main shall find the one project whose git has both versions, as P55 does, and answer the changes that only the first side has and those that only the second has, 20 at most of each and whether there are more, each with the address of its MR (P56); if no project has both, or more than one has, then it shall say that it is not known. Only for a row with one image that differs.
  Proof: src/main/podchange.test.ts what is only in one of two versions
- **P99** «Comparar», beside the cluster in «Pods», shall take the place of the list with two choices, each of a cluster and of a namespace of it («Todos» at first), the first being the cluster that was being looked at; it shall ask when both are chosen and differ, and again with «Volver a mirar». «Volver» and Escape shall bring the list back, with the focus on the button. The choices shall be kept for the next time.
  Proof: src/renderer/pods/compare.test.tsx two environments are chosen and kept
- **P100** It shall list first the services that are not the same, with the version of each side in its column, then those that are only in one («No está»), and the rest in one line that says how many are the same and opens on a press; if all are the same, then it shall say so. A cluster that cannot be read shall show its trouble as P7 and P46 do.
  Proof: src/renderer/pods/compare.test.tsx what is not the same comes first
  Proof: src/renderer/pods/compare.test.tsx a cluster that cannot be read says how to fix it
- **P101** When a service that is not the same is pressed, it shall unfold under it what is left to go up to the second side, and apart what that side has and the first has not, each with a link to its MR; «Las dos llevan los mismos cambios» with neither; or that its project is not on this Mac, or its history does not have both versions.
  Proof: src/renderer/pods/compare.test.tsx what is left to go up
- **P102** The door of the MCP shall offer both as tools that only look, `compare_environments` and `left_to_deploy`.
  Proof: src/main/mcp/tools.test.ts nothing of Atril is forgotten

## Approach

### Summary

`src/main/podcompare.ts` reads and matches; `podchange.ts` already finds the changes between two images, and is asked both ways. `src/renderer/pods/Compare.tsx` shows them.

### Technical context

- `rolloutsIn` reads Deployments already, for something else: what it does with a namespace that may not be read is moved to one function, used by both.
- `imageOf`, and the words of a version (`say`), are of `podchange.ts`: exported.
- `between({from, to})` of `podchange.ts` finds the project and logs `was..now`: the finding is taken apart from the logging, so that both ways need one finding.
- Channels: `atril:pods:compare(one, other, pressed)` and `atril:pods:left(from, to)`; `from` and `to` are images as `compare` gave them, and are checked again: nothing the window says reaches git but as the end of a ref.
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

- [ ] two environments side by side, and what is left to go up between them · Closes: P96, P97, P98, P99, P100, P101, P102
