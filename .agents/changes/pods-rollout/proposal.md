# pods-rollout

Tracker: none
Targets: pods
Durable decisions: the four in Prior decisions below

## The ask, verbatim

> Adelante con todo

(2026-12-27, to a list of seven ideas for Kubernetes, all of them only reading.)

## Reading

Fourth of seven: a deployment followed live, «3 of 5 pods with the new version», and a notice when it gets stuck.

## Decision log

### Session 2026-12-27

- Q: how does Atril know that something is being deployed? → A: Kubernetes says it itself, in the `Progressing` condition of each Deployment; Atril neither counts pods nor guesses (assumed)
- Q: which deployments are followed? → A: on the screen, all of the cluster being looked at; with a notice, only what is watched (assumed)
- Q: when is one stuck? → A: when Kubernetes says so: past the time that the Deployment itself gives (10 minutes unless it says another), or when it cannot create the set of new pods. One refused for lack of quota is stuck once that time passes (assumed, after the cold review)
- Q: is there a notice when one ends well? → A: no: the screen says it for 5 minutes; a notice is for what needs you (assumed)
- Q: and if the new pods are down? → A: the notice of the fall was already sent, and being stuck adds none, not even if it is well again and still stuck; one that falls after being stuck has the notice of its fall too, which says why (assumed, after the cold review)
- Q: is the new version named? → A: not in the line: «Qué cambió», one press away, already says it (assumed)

## Outcomes

- While something is being deployed, I see it in its namespace with how many pods have the new version already, and it moves by itself.
- If it gets stuck, the line says so in red and since when; if I watch it, Atril tells me on the Mac.
- When it ends, the line says it for a while and goes.

## Scope boundaries

In: Deployments; going, stuck, paused and just ended; the line in the «Pods» screen; the notice of a stuck one that is watched; an MCP tool.

Out: StatefulSets and DaemonSets, which have no such condition; pausing, resuming or going back; a history of deployments; which version each pod has; Argo Rollouts and other kinds of their own; how long is left.

## Constraints

- One more question to kubectl, `get deployments`, with the limits of the others.
- Of a Deployment only its name, its namespace, its numbers and that condition leave main; never its template, which can hold keys, nor the condition's message.
- It is asked only while the screen is looked at, or for a namespace with a watched Deployment.
- No Claude call.

## Prior decisions

- Kubernetes says whether a Deployment is moving, stuck or done; Atril does not work it out from the pods (assumed, 2026-12-27). Ceiling: a Deployment with its limit of time turned off never has that condition; then the numbers alone say whether it is going, and it is never stuck.
- What gets stuck while it is down has only the notice of its fall; what falls while it is stuck has both (assumed, 2026-12-27).
- Not being able to read the deployments is silent: the pods are still there, and their own failure is already said (assumed, 2026-12-27).
- All the cluster's Deployments are asked each 10 s while the screen is open (assumed, 2026-12-27). Ceiling: thousands of them; then, only the namespaces unfolded.

## Task breakdown

- read which deployments are moving, and show them
- tell when a watched one gets stuck

## Verification criteria

- **P1** (amended) Main shall run `kubectl` only as `config get-contexts -o name`, `config current-context`, `config view --minify`, `get pods`, `get events`, `get replicasets`, `get deployments`, `get pods.metrics.k8s.io` or `logs`, each of the last six with `--context=<name>` and `--request-timeout`, and with its own limit of time; no answer of the window shall add a flag or another verb.
  Proof: src/main/pods.test.ts kubectl is only ever asked
- **P74** Main shall take a Deployment as stuck when its `Progressing` condition is `False`; as paused when that condition's reason is `DeploymentPaused`; as done when it is `NewReplicaSetAvailable`; and with any other reason as going. Where there is no such condition, it shall take it as going while it has fewer pods with the new version than it wants, or some with an old one, and otherwise as nothing.
  Proof: src/main/podrollout.test.ts how a deployment goes
- **P75** Main shall answer the Deployments of a cluster that are going, stuck or paused, and those done in the last 5 minutes, each with its namespace, its name, how many pods it wants, how many have the new version, how many do not answer yet, and since when it is so, by the last change of that condition; and nothing else of them. Whoever may not see them all shall get those of their own namespace.
  Proof: src/main/podrollout.test.ts what is being deployed
- **P76** If the Deployments cannot be read, whichever the reason, then the window and MCP shall get an empty list, so that the lines go, with the pods still read as before; only a session that has ended or a cluster that does not answer shall count as a failure of the cluster (P51).
  Proof: src/main/podrollout.test.ts deployments that cannot be read are none
- **P77** The «Pods» screen shall show each of them in its namespace, over its pods, with its name, «{n} de {total} con la versión nueva», how many do not answer yet if any, and a bar with that part; a stuck one shall say «Atascado», in words as well as in red, and since when; a paused one «En pausa»; one done, «Desplegado» and how long ago, with no bar. It shall be asked for again each time the pods are, and one that comes late from another cluster shall not be shown.
  Proof: src/renderer/pods/rollout.test.tsx a deployment is followed in its namespace
  Proof: src/renderer/pods/rollout.test.tsx one that is stuck paused or done says so
  Proof: src/renderer/pods/rollout.test.tsx another cluster's are not shown
  Proof: src/renderer/pods/rollout.test.tsx the lines go when the cluster does not answer
  Proof: src/renderer/pods/rollout.test.tsx only the last answer counts, and only while it is looked at
- **P78** When a line of these is pressed, the screen shall open a pod of that Deployment: the first that is down, else the one born last; one with no pods shall not be a button.
  Proof: src/renderer/pods/rollout.test.tsx a press opens one of its pods
- **P79** When a watched Deployment that was not stuck becomes stuck and is not down, main shall file one notice, `pod`, «{name} no termina de desplegarse», with its namespace and its cluster, and none more until it is no longer stuck, not even after Atril opens again; then it shall mark it as read, unless it is down: the notice of a fall is read only when it is well (P20), and with it any other of the same thing. What its first round finds stuck, or gets stuck while down, shall be kept with no notice, then or later, and what cannot be read shall leave it as it was. It has the row of Settings and the filter of a fall (P30), and in the list of notices it says «Atascado».
  Proof: src/main/podwatch.test.ts a deployment that gets stuck is told once
  Proof: src/main/podwatch.test.ts stuck while down is one notice
  Proof: src/main/podwatch.test.ts a fall is not read for being unstuck
  Proof: src/renderer/pods/podnotice.test.tsx a stuck deployment is said in the feed
  Proof: src/main/notify.test.ts a stuck deployment says what and where
- **P22** (amended) The notice shall say in the person's language what fell, why in the words of the «Pods» screen, and where; or what does not finish deploying, and where; or that a cluster is not being watched and why.
  Proof: src/main/notify.test.ts a fallen pod says what why and where
  Proof: src/main/notify.test.ts a stuck deployment says what and where
- **P80** Each round shall ask for the Deployments of a namespace only where one is watched.
  Proof: src/main/podwatch.test.ts deployments are only asked where one is watched
- **P81** Through MCP, `list_rollouts` shall answer the same, as the tools that look.
  Proof: src/main/mcp/tools.test.ts another AI follows a deployment

## Approach

### Summary

`src/main/podrollout.ts` reads the Deployments and says how each one goes; the screen draws a line for each, and the watcher asks the same of the namespaces with a watched one.

### Technical context

- `ask`, `known`, `troubleOf`, `NAME` of `src/main/pods.ts`, and `asked` of `src/main/kubelogin.ts`, with no press; the fall-back of `every` in `pods.ts` to one's own namespace; `judge` and `look` of `src/main/podwatch.ts`; `onPod` of the notices; `podNews` in `src/preload/pods-i18n.ts`; the effect of `mine?.at` in `Pods.tsx`.
- `kubectl get deployments -o json`: `items[].metadata.{namespace, name}`, `spec.replicas`, `status.{replicas, updatedReplicas, unavailableReplicas, conditions[]}`, each condition with `type`, `status`, `reason`, `lastUpdateTime` and `lastTransitionTime`. A number that is 0 is left out of the JSON.
- `Progressing`: `NewReplicaSetCreated`, `FoundNewReplicaSet`, `ReplicaSetUpdated`, `DeploymentResumed` while it goes; `NewReplicaSetAvailable` when complete, and kept until the next one, whatever happens to its pods; `ProgressDeadlineExceeded` or `ReplicaSetCreateError` with `False` when stuck; `DeploymentPaused` with `Unknown`.
- «Since when» is `lastUpdateTime`: `lastTransitionTime` does not move between going and done, both `True`. While it goes it is the last progress made, so the screen says it only of stuck and done.
- Channel `atril:pods:rollouts`.

### The approach

`rolloutOf(item, now)` is pure: a `PodRollout` (`{ ns, name, state, total, updated, silent, since }`) or undefined. `rolloutsIn(cluster, ns | null, run, now)` asks inside `asked`, where only `signed-out` and `silent` are a `trouble`, and answers undefined whenever they could not be read, whatever the reason: the watcher then leaves things as they were, and the channel answers `[]`.

The watcher keeps `stuck` beside `down` in what it stores. After judging the falls of a namespace it asks for its Deployments, if one is watched there, and judges each: the notice is `{ ...thing, stuck: 1 }`, as a notice keeps no booleans, and being unstuck calls `over` only when it is not down; being well calls it always, as today.

In the window, `src/renderer/pods/Rollouts.tsx` gives the rows of a namespace; `Pods.tsx` asks with each round of the list and adds the namespaces that only have a rollout.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| `kubectl rollout status --watch` | a process for each one, and it only knows one Deployment |
| counting the pods by their hash | it does not know how many are wanted, nor sees one that creates none |
| a percentage | «3 de 5» says it better |

### Risks

| Risk | What catches it |
|---|---|
| one that ended long ago shown as going when a pod of it dies | P74's test: done is what its condition says, whatever the numbers |
| two notices of the same thing | P79's tests |
| a notice each time Atril opens | P79's test, with the file read again |
| keys of a template leaving main | P75's test compares the whole answer |

### Validation and rollback

Tests with a stand-in for kubectl; the real app with a deployment that moves, gets stuck and ends, on video. One revert; `stuck` in `pods-watch.json` is ignored by an older Atril.

### Complexity deliberately kept

None.

## Checklist

- [x] what is being deployed is read and shown in its namespace, and other AIs can ask it · Closes: P1, P74, P75, P76, P77, P78, P81
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: tools.ts 100.0% (0/0), podrollout.ts 100.0% (61/61), podwatch.ts 100.0% (45/45), notice-words.ts 100.0% (6/6), pods-i18n.ts 100.0% (7/7), Pods.tsx 100.0% (91/91), Rollouts.tsx 98.1% (52/53); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] a watched one that gets stuck is told once · waits on box 1 · Closes: P22, P79, P80
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: tools.ts 100.0% (0/0), podrollout.ts 100.0% (61/61), podwatch.ts 100.0% (45/45), notice-words.ts 100.0% (6/6), pods-i18n.ts 100.0% (7/7), Pods.tsx 100.0% (91/91), Rollouts.tsx 98.1% (52/53); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic

## Review findings

A cold reviewer ran every proof, all green, and found four faults, fixed: the lines of what was being deployed stayed when the pods stopped answering; going to another cluster and back took a late answer as the last; they could be asked with the window hidden; and the test of one unmarked while its deployment was asked unmarked it before.
