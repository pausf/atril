Targets: pods
Durable decisions: none

# Forty pods at a glance

> «La sección de pods no me convence» · «El 1 pero piensa que pueden ser yo que se 40 pods poa ejemplo»

## Reading

With the dock, «Pods» is told by services and not by pods: a card is a service, a square is a pod, and only the pod that fails has its name in sight.

## Decision log

### Session 2026-12-30
- Q: which of the three sketches? → A: «El 1 pero piensa que pueden ser yo que se 40 pods»
- Q: what is a service? → A: what a pod belongs to (P16) in its namespace (assumed)
- Q: the charts by service, «Qué quiero ver», the ConfigMaps and the saved views? → A: the next changes; this one is the list and its detail (assumed)
- Q: one box or two? → A: one: cards without the list would lose the bots, what has no pods and the clusters that are gone (cold read, assumed)
- Q: and the usual look? → A: it keeps its list by namespaces (assumed)

## Outcomes

- With forty pods I see at once which service fails, how many of its copies, and which one.
- What is well takes one square, not one line.
- Any service is found by its name or its state in one list.

## Scope boundaries

In: the list of «Pods» in the dock look. Out: charts by service, ConfigMaps, volumes, saved views, asking about a service. Main and MCP do not change: what is shown is what `list_pods` already answers.

## Constraints

Only read (P1). What the detail of a pod does (P8, P10, P11, P40, P58–P60, P68, P86) stays, and so do the clusters, the watching and the comparison.

## Prior decisions

None that lasts.

## Task breakdown

- the services in cards, the open one large
- the list of all, with its filters and its box
- what is deployed and what is watched with no pods, in both

## Verification criteria

- **P104** While the dock is chosen, «Pods» shall group by namespace and what they belong to (P16) the pods of the cluster, each group a service, whose state is the worst of its pods': down, starting, leaving, well, finished. What is watched with no pods (P24) and what is being deployed with no pods (P77) shall be a service too, with no state. The services shall go in that order, those with no state last, then those watched first, then by name and namespace.
  Proof: src/renderer/pods/services.test.tsx the services go by what is worse
- **P105** The screen shall have over the detail a row: the open service in a large card, the first three others of P104 in small ones, and one that opens the list of P107, that says how many services are not in the row and how many of their pods are well, or «Ver todos» when all are. A card shall have the service's name, its namespace, how many pods it has, one square for each, the worst first, up to 24 and then how many more, its state in words, and the bot of P23.
  Proof: src/renderer/pods/services.test.tsx a card is a service and a square is a pod
- **P106** The open service shall be that of the open pod (P10); with no pod open, the first of P104, and then with no detail under it. The large card shall say how many of its pods are down and since when the first of them fell, and have by name, each a button that opens its detail, those that are down, starting or leaving; the well and the finished ones shall be a count that unfolds their names, scrolled inside the card when there are many. A square shall say its pod and its state in its title, and in the large card open its detail with the mouse. Pressing another card shall open its first pod that is down, else the one born last, as P78 does; one with no pods shall not be a button.
  Proof: src/renderer/pods/services.test.tsx the open service names what fails
- **P107** The list shall take the detail's place, a search of its lines (P86) included, brought into sight as it opens, with every service in a row: its name, namespace, squares and state, how many are well of how many, and its bot (P23). Over them, one choice among «Todos» and each state that some service has, with how many services have it, and a box that keeps those whose name, namespace or pods contain what is written, whatever its case; both shall hold together. Pressing a row shall open that service as P106 does and close the list; a notice that opens a pod (P29) shall close it too; Escape and its button shall close it, with the focus on the card that opens it. With nothing found it shall say so.
  Proof: src/renderer/pods/services.test.tsx any service is found in the list
- **P108** A service that is being deployed shall have P77's line, whole, in the large card, and in the small ones and in its row its words with no bar; one watched with no pods shall say «Sin pods», or that it is not seen from here. What is watched of clusters that are gone shall be at the end of the list, under its own title, and in the card that opens it when it is all there is.
  Proof: src/renderer/pods/services.test.tsx what is deployed or has no pods is a service too
  Proof: src/renderer/pods/services.test.tsx only a namespace that is not seen is said so
- **P9** (amended) In the usual look the screen shall list the namespaces, those with something down first and then by name, and in each its pods that are down, starting or leaving, in that order, and then those that are well of what is watched or was until this visit, with their state in words, their restarts and since when; the rest, finished ones of what is watched included, shall be one line that says how many are well and, apart, how many finished, and opens on a press to show them all. In the dock look P104–P108 shall hold in the place of this, and of where P23, P24 and P77 put the bot, what has no pods and the deployments.
  Proof: src/renderer/pods/pods.test.tsx what is watched is always in sight
  Proof: src/renderer/pods/services.test.tsx the usual look keeps its list by namespaces

## Approach

### Summary
`Pods` keeps reading, choosing and showing the detail. What it lists goes to a component each: today's `<section>` per namespace, and `Services` for the dock, both given the same pods.

### Technical context
React 19, `src/renderer/pods/`. Pure grouping in `group.ts`, drawn in `Services.tsx`. Files touched: those two, `Pods.tsx`, `styles.css`, the Spanish texts. The look comes from `useUi().ui.look`.

### The approach
`servicesOf(pods, bare, deploying, watched)` answers `{ ns, of, pods, state, deploying, watched }[]` in the order of P104. `Services` holds only whether the list is open, its filter and its text; which pod is open stays in `Pods` (`pick`). The large card is the group of the open pod.

### The alternatives it beat
| Considered | Why it lost |
|---|---|
| Grouping in main | MCP and the usual look want pods; the group is only how it is drawn |
| One square per pod in today's list by namespace | forty services are still forty rows |

### Risks
| Risk | What catches it |
|---|---|
| A service of 200 pods breaks the card | 24 squares and a count, P105's test |
| The list jumps under the pointer every 10 s | the order only changes with the state; the open one is always first |
| Colour alone says the state | words in every card and row, P105's test |

### Validation and rollback
The five tests with a fake `window.atril.pods`, and a drive with forty pods from a fake kubectl, light and dark, 1440 and 1000. One revert.

### Complexity deliberately kept
None.

## Checklist

- [x] the services in cards and in a list, in the place of the namespaces · Closes: P104, P105, P106, P107, P108, P9
  Evidence: src/renderer/pods green, 82 tests; driven in the app with a made-up cluster of forty-odd pods, light and dark, 1440 and 1000 px · Mutation: Services.tsx 99.7% (353/354), group.ts 100.0% (42/42), Pods.tsx 98.0% (96/98), Rollouts.tsx 97.4% (37/38); survivors justified in the allowlist
