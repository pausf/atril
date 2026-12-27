# Pods

Governs: src/main/pods* src/renderer/pods/**

What runs in the person's Kubernetes clusters, read with their own `kubectl`: what is down, since when and what it last said. Atril only asks; it never changes anything in a cluster.

## Outcomes

### See the pods of a cluster (pods-see, 27 dic 2026)

- I open «Pods» and see, with no further press, what is down: on top, open, with what it last said and what happened to it.
- What is well does not take room: it is one line per namespace, which opens.
- If the cluster cannot be read, it says why in plain words, with one button.

## Scope boundaries

### See the pods of a cluster (pods-see, 27 dic 2026)

In: the pods of one cluster at a time, by namespace; their state, their restarts and since when it is so; the last lines and the events of one pod; choosing the cluster among kubectl's contexts.

Out: anything that changes a cluster; Secrets, ConfigMaps and what a pod's variables hold; notices, eyes, AI and charts (next changes); adding a cluster or signing in from Atril (its own change); several clusters at once; following the log live.

## Constraints

### See the pods of a cluster (pods-see, 27 dic 2026)

- Every call is one of a closed list, with arguments as an array, and none can write: `config get-contexts`, `config current-context`, `get pods`, `get events`, `logs`.
- What the window sends never becomes a flag: a context, namespace, pod or container is checked before it is used.
- Every call has a limit of time.
- What a log or an event says is somebody else's text: shown as text, never as HTML.
- No log line, pod name or address goes to a file of Atril's nor to its diagnostics.
- No Claude call.

## Prior decisions

### See the pods of a cluster (pods-see, 27 dic 2026)

- Atril only asks. A verb that writes is not in the list and there is no way to pass one (the person, 2026-12-25: «que no haga nada solo lectura»).
- `kubectl` and its contexts, not a client library: the providers' sign-in programs are kubectl's, and a library would bring its own copy of each (assumed, 2026-12-26).
- What is down goes first and already open; what is well folds into one line (the person, 2026-12-25: no pressing many buttons).
- Asked again every 10 s instead of kept open with `--watch`. Ceiling: with some thousands of pods each answer is several MB, held whole; then, `--watch` (assumed, 2026-12-26).
- Choosing a cluster in Atril is Atril's alone: it is passed with `--context`, and kubectl's current one is never touched (assumed, 2026-12-26).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| the Kubernetes client library | each provider's sign-in has to be run apart anyway, and it is a big dependency for four questions |
| `kubectl get pods --watch` kept open | a process to look after for as long as the screen is open; reading again is enough for some hundred pods |
| only what is down, no rest | the person asked to see the pods by namespace; folded, what is well costs one line |

#### Decision log, answers as given (2026-12-27)

- Q: with what is the cluster read? → A: with the person's own `kubectl` and its contexts: the sign-in of each provider already works there, and Atril keeps no password (assumed)
- Q: which cluster is shown first? → A: the one last chosen in Atril, or kubectl's current one; choosing in Atril never changes kubectl's (assumed)
- Q: how often is it read? → A: every 10 s, only with the screen in sight; watching with it closed is the next change (assumed)
- Q: what is «down»? → A: a container that cannot start, keeps restarting or ended badly, or a pod that failed. One that is starting, or waiting for a place, is not down until 5 minutes have gone by; one that ended badly and runs again is still down for 10 minutes, or it would look well between two falls (assumed)
- Q: what if kubectl has clusters and none is its current one? → A: the screen asks which, and reads none until then (assumed)
- Q: what about a person who may not see all the namespaces? → A: the pods of the context's own namespace are read instead, and the screen says so (assumed)

## Task breakdown

## Verification criteria

### See the pods of a cluster (pods-see, 27 dic 2026)

- **P1** Main shall run `kubectl` only as `config get-contexts -o name`, `config current-context`, `get pods`, `get events` or `logs`, each of the last three with `--context=<name>` and `--request-timeout`, and with its own limit of time; no answer of the window shall add a flag or another verb.
  Proof: src/main/pods.test.ts kubectl is only ever asked
- **P2** If a context is not one kubectl lists, or a namespace, pod or container name is not a Kubernetes name (letters in lower case, digits, `-` and `.`, starting and ending in a letter or digit, up to 253), then main shall refuse it without running anything else.
  Proof: src/main/pods.test.ts a name that is not one runs nothing
- **P3** When the window asks for a cluster's pods, main shall answer, of each pod in every namespace, its namespace, name, state, the reason kubectl gives, its restarts, since when it is so, and the container that speaks for it (P15), and nothing of its variables, volumes or annotations.
  Proof: src/main/pods.test.ts a pod is told by its state and nothing else of it
- **P4** Main shall call a pod the first of these that it is: «leaving», when it is being deleted; «finished», when its phase is `Succeeded`; «down», when its phase is `Failed`, or a container of it, an init one included, waits for a reason other than `ContainerCreating` and `PodInitializing`, or ended with a code other than 0, or did so less than 10 minutes ago and runs again, or when the pod has not been ready for over 5 minutes, counted from its `Ready` condition or, without one, from its creation; «starting», when it is not ready; and «well» otherwise.
  Proof: src/main/pods.test.ts what is down is told from what is starting
- **P15** Of a pod's containers, main shall take as the worst, for the reason of P3 and the lines of P6, the first that: waits for a reason of P4; ended with a code other than 0; did so less than 10 minutes ago; is not ready; and otherwise the first; an init one before the rest when they tie, and never an init one that ended well.
  Proof: src/main/pods.test.ts the worst container speaks for its pod
- **P5** If kubectl may not list the pods of all the namespaces, then main shall read those of the context's own namespace and say so in its answer.
  Proof: src/main/pods.test.ts without leave for all the namespaces, its own is read
- **P6** When the window asks for a pod's detail, main shall answer the last 40 lines of its worst container (P15) — of the run that ended badly, when that one is the run before —, cut to their last 20,000 characters, and the pod's last 20 events, the latest last; of a container that has not begun, no lines; if one of the two cannot be read, then the other shall come all the same, with why the first did not.
  Proof: src/main/pods.test.ts one pod's last words and what happened to it
- **P7** If a cluster cannot be read, then main shall answer which of these it is, with kubectl's words apart: kubectl is not installed; it has no cluster; the session has ended, by the words of Google's, Amazon's and Azure's sign-in programs or of the cluster itself; it does not answer; it is not allowed; or another.
  Proof: src/main/pods.test.ts why a cluster cannot be read
- **P8** While the «Pods» screen is on view and the window in sight, it shall ask again, for the pods and for the open one's detail, 10 s after the last answer, and at once on coming back into sight; hidden or on another screen it shall ask nothing. An answer about a cluster no longer chosen is dropped.
  Proof: src/renderer/pods/pods.test.tsx it is asked again only while it is looked at
- **P9** The screen shall list the namespaces, those with something down first and then by name, and in each its pods that are down, starting or leaving, in that order, with their state in words, their restarts and since when; the rest shall be one line that says how many are well and, apart, how many finished, and opens on a press to show them all.
  Proof: src/renderer/pods/pods.test.tsx what is down goes first and what is well folds
- **P10** When the pods come and none is chosen, the screen shall open the first that is down, with its last lines and its events beside it; that one shall stay open while it is down, and then give way to the first that is; the one chosen by the person shall stay open while it exists and the screen is not left.
  Proof: src/renderer/pods/pods.test.tsx what is down is already open
- **P11** When an answer fails after another of the same cluster that came, the screen shall keep the pods it had, say from when they are and, over them, what P12 says; on choosing another cluster the pods of the one before shall go at once.
  Proof: src/renderer/pods/pods.test.tsx a failed look keeps what was seen
- **P12** If the cluster cannot be read, then the screen shall say what happens (P7), what cannot be done because of it and one button, «Volver a comprobar»; without kubectl, the page that installs it goes first; with kubectl's words folded.
  Proof: src/renderer/pods/pods.test.tsx why there are no pods is said with one button
- **P13** Where kubectl has more than one context, the header shall let the person choose one; the choice shall be kept for the next time and kubectl's own current context left as it is. If the one kept is no longer listed, then kubectl's current one shall be shown; with none current, the screen shall ask which and read none.
  Proof: src/renderer/pods/pods.test.tsx the cluster chosen is kept
  Proof: src/main/ui.test.ts keeps the chosen cluster and drops what is not a name
- **P14** «Pods» shall be in the rail and in the palette, and the rail shall say how many are down as last seen in the cluster chosen.
  Proof: src/renderer/pods/pods.test.tsx the pods are one press away
  Proof: src/renderer/palette/palette.test.ts the palette filters by every word
