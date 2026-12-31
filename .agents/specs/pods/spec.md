# Pods

Governs: src/main/pod* src/renderer/pods/**

What runs in the person's Kubernetes clusters, read with their own `kubectl`: what is down, since when and what it last said. Atril only asks; it never changes anything in a cluster.

## Outcomes

### See the pods of a cluster (pods-see, 27 dic 2026)

- I open «Pods» and see, with no further press, what is down: on top, open, with what it last said and what happened to it.
- What is well does not take room: it is one line per namespace, which opens.
- If the cluster cannot be read, it says why in plain words, with one button.

### Pods that are watched (pods-watch, 28 dic 2026)

- I press the bot beside a pod and its eyes open: from then on Atril tells me on the Mac if it falls, wherever I am in Atril, and with its window minimised or behind others.
- The notice says what fell, why and where; pressing it opens that pod.
- If the cluster cannot be read, I am told that nobody is watching.
- What I watch is always in sight in the list, well or not.
- Another AI can see what is watched, and mark or unmark it.

### Why a pod fell (pods-why, 28 dic 2026)

- With a pod down in front of me, one press tells me what it looks like and where to look first, in my language.
- With the switch on, the notice of a fall gets that by itself a little later, and I read it without opening anything.
- If Claude cannot be asked or does not know, it says so and the last lines are still there.

### Connect a cluster (kube-connect, 28 dic 2026)

- With my session ended, one press in «Pods» opens the sign-in, and when I finish the pods come back with no more presses.
- In Ajustes › Kubernetes I see my clusters, which one Atril shows, and how each one is.

### What changed before a pod fell (pods-changed, 28 dic 2026)

- Beside a pod of a Deployment I read when its last deployment was, which version it went from and to, and the changes in between, each with its MR one press away, in the browser.
- From a pod that is down, one press opens a new task in its project with what happened already written.

### Charts of a pod (pods-charts, 28 dic 2026)

- Beside a pod I see its memory and its CPU over the last hours, with its limit drawn, and how near it is.
- Of what I watch, the line is already there when I open it.

### Rollouts as they go (pods-rollout, 28 dic 2026)

- While something is being deployed, I see it in its namespace with how many pods have the new version already, and it moves by itself.
- If it gets stuck, the line says so in red and since when; if I watch it, Atril tells me on the Mac.
- When it ends, the line says it for a while and goes.

### Logs of a service (pods-logs, 29 dic 2026)

- From a pod I press once and see what fails in the whole service: each error once, how many times, in how many pods and when it was last seen.
- I write a word and see the lines of every pod that have it, in order, with which pod said each.
- If something could not be read, or there was more than fits, it says so.

### Before it falls (pods-ahead, 29 dic 2026)

- Of what I watch, I am told that its memory will not last, that its disk is almost full, that its certificate ends in days or that its scheduled task did not run, before anybody notices.
- Each is told once, and is marked as read when it is over.
- What cannot be known is not told, and never as if it were well or wrong.

### Two namespaces side by side (pods-compare, 29 dic 2026)

- I choose two environments and see at a glance which services are not at the same version, and which are only in one.
- Of one that is not, I open it and read the changes that are left to go up, each with its MR.
- What I chose is there the next time.

### Pods by service (pods-by-service, 31 dic 2026)

- With forty pods I see at once which service fails, how many of its copies, and which one.
- What is well takes one square, not one line.
- Any service is found by its name or its state in one list.

## Scope boundaries

### See the pods of a cluster (pods-see, 27 dic 2026)

In: the pods of one cluster at a time, by namespace; their state, their restarts and since when it is so; the last lines and the events of one pod; choosing the cluster among kubectl's contexts.

Out: anything that changes a cluster; Secrets, ConfigMaps and what a pod's variables hold; notices, eyes, AI and charts (next changes); adding a cluster or signing in from Atril (its own change); several clusters at once; following the log live.

### Pods that are watched (pods-watch, 28 dic 2026)

In: marking and unmarking; looking with another screen in view; the notice of a fall and that of not being able to look; its row in Settings; MCP.

Out: Claude or a bot looking into why, latency and charts (next changes); watching with Atril closed, which closing its window does; telling that one namespace of a cluster cannot be read while another can, for the screen says it on opening it; telling that something has no pods, for somebody may have put it to 0 on purpose; how notices are grouped; a whole namespace at one press.

### Why a pod fell (pods-why, 28 dic 2026)

In: one pod at a time; by hand and by itself for what is watched; through MCP too.

Out: any change to a cluster, also proposed as a button; asking Claude about a pod that is well; following it with more questions (a conversation is a work); looking by itself at what is not watched; charts and what is normal (next change); another model.

### Connect a cluster (kube-connect, 28 dic 2026)

In: the section in Settings; signing in from there and from «Pods»; checking one; choosing the one shown; signing in through MCP too.

Out: adding or editing a cluster; installing the program of a provider (its own message says what is missing); a kubeconfig apart from kubectl's own; signing out.

### What changed before a pod fell (pods-changed, 28 dic 2026)

In: the last change of a Deployment; its images, before and after; the commits between them when a project of Atril has both; the new task filled in.

Out: StatefulSets, DaemonSets, Jobs; which variable or setting changed (only that something else did: a template can hold keys); older deployments; going back a version, or anything that writes; fetching a project; sending what changed to Claude with «Que Claude mire por qué».

### Charts of a pod (pods-charts, 28 dic 2026)

In: memory and CPU of each container, now and in what Atril has seen; its limits; the two charts; the MCP tool.

Out: latency, errors and requests (the cluster does not measure them); the machines; history from before Atril looked; notices when it nears the limit (that is `pods-ahead`); keeping it on disk.

### Rollouts as they go (pods-rollout, 28 dic 2026)

In: Deployments; going, stuck, paused and just ended; the line in the «Pods» screen; the notice of a stuck one that is watched; an MCP tool.

Out: StatefulSets and DaemonSets, which have no such condition; pausing, resuming or going back; a history of deployments; which version each pod has; Argo Rollouts and other kinds of their own; how long is left.

### Logs of a service (pods-logs, 29 dic 2026)

In: the pods there now of what a pod belongs to (`of`), with what their containers said before their last restart; errors grouped; search by text; an MCP tool.

Out: logs of pods that are gone; following them live; searching several services at once; regular expressions; saving or exporting; asking Claude about a group; hiding what looks like a key, since the screen already shows a pod's lines as they are.

### Before it falls (pods-ahead, 29 dic 2026)

In: those four, for what is watched; the notice; opening it leads to the pod.

Out: other limits to choose; notices of what is not watched; the disk that a pod uses outside its volumes; certificates that no Ingress names; hosts with a `*`; doing anything about it; asking Claude.

### Two namespaces side by side (pods-compare, 29 dic 2026)

In: two environments at a time; Deployments; versions; the changes between them; the same for another AI.

Out: deploying or promoting; StatefulSets, and what is not a version (settings, variables, replicas); more than two at once; names that differ between environments (`api` and `api-test`).

### Pods by service (pods-by-service, 31 dic 2026)

In: the list of «Pods» in the dock look. Out: charts by service, ConfigMaps, volumes, saved views, asking about a service. Main and MCP do not change: what is shown is what `list_pods` already answers.

## Constraints

### See the pods of a cluster (pods-see, 27 dic 2026)

- Every call is one of a closed list, with arguments as an array, and none can write: `config get-contexts`, `config current-context`, `get pods`, `get events`, `logs`.
- What the window sends never becomes a flag: a context, namespace, pod or container is checked before it is used.
- Every call has a limit of time.
- What a log or an event says is somebody else's text: shown as text, never as HTML.
- No log line, pod name or address goes to a file of Atril's nor to its diagnostics.
- No Claude call.

### Pods that are watched (pods-watch, 28 dic 2026)

- Only `get pods` is asked (P1), with `--namespace`; no new verb.
- What the window or MCP sends is checked before it is used (P2).
- To disk go, in place of what pods-see forbade, the names of the cluster, the namespace and what is marked, and in a notice those and the reason by its name; never kubectl's words, a line of a log or an address.
- No Claude call.

### Why a pod fell (pods-why, 28 dic 2026)

- No tool goes with the question: `--tools ''` for those of Claude Code and `--strict-mcp-config` for the servers the person has, which the first does not take away.
- What a pod says is somebody else's text and may try to give orders: the answer is shown as plain text and nothing is done with it.
- No line of a log goes to a file of Atril's, nor to its diagnostics. The answer does, in the notice, blanked as the question: it amends the constraint of pods-watch, for it may quote a line.
- One question at a time; each with a limit of 60 s.

### Connect a cluster (kube-connect, 28 dic 2026)

- What P1 allows, and no more: `config view` without `--raw` joins it, for one context, and of its answer only the program, its arguments and `AWS_PROFILE` are read; none of it goes to the window, a file or a message.
- What goes to the Terminal is one of four commands written here, with at most one name in it, quoted.
- Without a press, a cluster is asked at most once with its session ended, for until then there is no way to know.

### What changed before a pod fell (pods-changed, 28 dic 2026)

- One more question to kubectl, `get replicasets`, of one namespace, with the limits of the others.
- No value of a template leaves main: names of containers, images, and whether the rest is the same.
- What comes from an image's tag never becomes a flag of git.
- git is only read, in folders of projects that Atril already has.
- The text of the task goes to an agent: it is blanked as what is sent to Claude (P33).

### Charts of a pod (pods-charts, 28 dic 2026)

- One more question to kubectl, `get pods.metrics.k8s.io`, of one namespace, with the limits of the others.
- No library of charts: two lines and a dash are an SVG.
- What is seen is never only colour: the numbers are written.

### Rollouts as they go (pods-rollout, 28 dic 2026)

- One more question to kubectl, `get deployments`, with the limits of the others.
- Of a Deployment only its name, its namespace, its numbers and that condition leave main; never its template, which can hold keys, nor the condition's message.
- It is asked only while the screen is looked at, or for a namespace with a watched Deployment.
- No Claude call.

### Logs of a service (pods-logs, 29 dic 2026)

- Only `kubectl logs` and `get pods`, with the limits of the others; three at a time.
- Nothing is kept on disk.
- No Claude call.

### Before it falls (pods-ahead, 29 dic 2026)

- Only reading (P1). No Secret is read: neither is the certificate taken from one.
- Nothing asked at every round but what is asked already.

### Two namespaces side by side (pods-compare, 29 dic 2026)

- Only reading (P1), with nothing new asked: `get deployments`.
- Git is only read, in the project that is on this Mac, with no `fetch`.

### Pods by service (pods-by-service, 31 dic 2026)

Only read (P1). What the detail of a pod does (P8, P10, P11, P40, P58–P60, P68, P86) stays, and so do the clusters, the watching and the comparison.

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

### Pods that are watched (pods-watch, 28 dic 2026)

- What is marked is what the pod belongs to, never the pod: its name dies with it (assumed, 2026-12-27).
- One fall, one notice, kept on disk so that opening Atril again does not tell it twice (assumed, 2026-12-27).
- Not being able to look is told as well, once, after 5 minutes: a Mac that wakes or a VPN that takes its time is not a fall (assumed, 2026-12-27).
- Every 30 s, one call per namespace with something marked. Ceiling: with dozens of namespaces, dozens of calls; then, one of all of them per cluster (assumed, 2026-12-27).
- The bot that looks is the mark (the person, 2026-12-26), drawn in Atril's own lines.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| marking the pod by its name | the name changes when it is replaced, which is what a fall does |
| `kubectl get pods --watch` | a process per namespace to look after; 30 s is soon enough to be told |
| notices for every pod of the cluster | the person asked for it not to be for all |
| asking all the namespaces at once | some MB every 30 s for one thing marked, and not everybody may |

#### Decision log, answers as given (2026-12-28)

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

### Why a pod fell (pods-why, 28 dic 2026)

- Claude reads what Atril gives it and has no tool: read only by construction and not by asking it to (the person, 2026-12-25: «que no haga nada solo lectura»).
- It is the one automatic call to Claude of Atril's. It looks by itself only at a fall of something watched, once, with the switch on; there is no cap a day (the person, 2026-12-25 and 26).
- The switch comes off: what a pod says leaves the Mac only when somebody has said so (assumed, 2026-12-27).
- Blanking is by shape and will miss a secret with the shape of a word. Ceiling: a team that cannot send its logs keeps the switch off (assumed, 2026-12-27).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Claude Code with `kubectl` allowed for reading only | a list of allowed commands is a promise; no tool is a fact. And it would spend many turns |
| holding the notice until the answer comes | being told matters more than being told why: it may take a minute |
| an OpenBot routine | it needs OpenBot installed, and a model of its own |

#### Decision log, answers as given (2026-12-28)

- Q: how is it made sure that it changes nothing? → A: it is given no tool: Atril reads, with the closed list of pods-see, and Claude gets the text and answers with text (assumed)
- Q: which model? → A: Haiku, as «Que Claude me pregunte» does (assumed)
- Q: when does it look by itself? → A: when something watched falls, once per fall, and only with the switch «Claude mira por qué» on; it comes off, for what a pod says leaves the Mac, and somebody has to say yes to that once (assumed)
- Q: is there a cap a day? → A: no (the person, 2026-12-25)
- Q: and what a log carries that should not leave? → A: what looks like a key, a password, a token, an email or a person's folder is blanked before; the button says that the lines are sent to Claude (assumed)
- Q: and when another AI asks? → A: the band asks the person each time, saying that the lines go to Claude; turning the switch on asks too, turning it off does not (assumed)
- Q: and the rule «no automatic Claude calls» of this repository? → A: this is its exception, written in the decisions of `pods` and not in `CLAUDE.md`, which is the person's to change: what the person turns on (assumed)
- Q: is it kept? → A: on the notice, for a fall that was told; one asked by hand, while the screen is open (assumed)

### Connect a cluster (kube-connect, 28 dic 2026)

- Signing in happens in the Terminal: Atril never holds a cluster's password or token (assumed, 2026-12-27).
- The command comes from the program that the kubeconfig names, never from the text of an error (assumed, 2026-12-27).
- A cluster whose program is not known to stay quiet is not asked again after a failure without a press, nor checked by Settings: some open the browser when kubectl runs (int128's `oidc-login`, Azure's `kubelogin`, per their own documentation).
- «Not allowed to list pods» is connected: the cluster knew who was asking.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| a field to write one's own command | one more thing to set up, and a command to run kept in a file |
| running the sign-in inside Atril and opening the browser | some ask questions in the terminal; Atril would hold what they answer |
| checking all the clusters at once | five windows of the browser on opening Settings |

#### Decision log, answers as given (2026-12-28)

- Q: how does Atril know how to sign in? → A: from the program that the kubeconfig names for that cluster: Google's, Amazon's and Azure's have their command, and of any other kubectl itself asks for the sign-in when it runs (assumed)
- Q: does Atril sign in by itself, in a window of its own? → A: no: it opens the Terminal with the command, as it does with Claude's, so no password or token goes through Atril (assumed)
- Q: are all the clusters checked when Settings opens? → A: only those whose program does not open the browser by itself; the others when the person presses (assumed)
- Q: and «Pods», which asks every 10 s, and what is watched, every 30? → A: main holds the door for all: a cluster whose program may open the browser, and that has failed once, is not asked again without a press; what it said is given again (assumed)
- Q: and adding a cluster? → A: with the page of kubectl that says how; each team has its own way (assumed)

### What changed before a pod fell (pods-changed, 28 dic 2026)

- What changed is read from the ReplicaSets that Kubernetes keeps, not noted down by Atril (assumed, 2026-12-27). Ceiling: a Deployment that keeps no old ones (`revisionHistoryLimit: 0`) has nothing to compare, and the section says it.
- An image is joined to a project by its tag in the local git, with no table to fill in (assumed, 2026-12-27). Ceiling: tags that are neither a commit nor a git tag, such as `latest` or a build number, join nothing; then, a table of which image is of which project, as a change of its own.
- That something other than the image changed is said, and never what: templates hold variables with keys (assumed, 2026-12-27).
- The change is shown, never blamed (assumed, 2026-12-27).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| noting each version as Atril sees it | knows nothing of what was deployed with Atril closed |
| the annotation `change-cause` | almost nobody fills it in |
| asking the forge for the commits | needs a token and the project's name, which the image does not say |
| a table image → project in Settings | one more thing to fill in; it can come where the tag is not enough |

#### Decision log, answers as given (2026-12-28)

- Q: where does «what changed» come from? → A: from the two latest ReplicaSets of the pod's Deployment: Kubernetes keeps them, and no history of Atril's own is needed (assumed)
- Q: and StatefulSets, DaemonSets and CronJobs? → A: not in this one: their history is in another kind of object, which holds whole templates in another shape; the section is not shown for them (assumed)
- Q: how is an image joined to a project? → A: by its tag, looked up in the git of the projects Atril already has, on this Mac: a commit is recognised in any of them; a version only in the project with the image's name, because `v1.2.0` exists in many (assumed)
- Q: and if the project here is behind? → A: nothing is fetched: it says the version is not in the projects of this Mac (assumed)
- Q: is the change blamed for the fall? → A: no: it says what changed and when, and the person joins them (assumed)
- Q: where does an MR of a deployed change open? → A: in the browser: it is merged, and Atril's MR screen only has the open ones (assumed, after the cold review)
- Q: and if several containers run the same image? → A: it is one change: each pair of before and after counts once, not each container (assumed, after the cold review)
- Q: does «Crear tarea» start the agent? → A: no: it opens «Nueva tarea» filled in, to be read before it starts, as from a bot's answer (assumed)

### Charts of a pod (pods-charts, 28 dic 2026)

- The history is what Atril has seen, and the chart says since when (assumed, 2026-12-27). Ceiling: three hours in memory; to compare days, a file.
- A gap is a gap: no line is drawn where there was no measure (assumed, 2026-12-27).
- The measures are asked for by namespace and not by pod: one question serves all that is watched in it (assumed, 2026-12-27).
- Without a limit nothing is «near»: the chart says that it has none (assumed, 2026-12-27).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| `kubectl top pods --containers` | rounds, has no time of measure, and its table is for people |
| Prometheus or Datadog | a second connection and keys; the cluster already says this |
| measuring the whole cluster all the time | hundreds of pods asked for nobody |
| a library of charts | two lines |

#### Decision log, answers as given (2026-12-28)

- Q: where do the numbers come from? → A: the cluster's own Metrics API, with the kubectl that is already there; Prometheus or Datadog is another change (assumed)
- Q: whose history is kept? → A: of what is watched and of the pod that is open; not of the whole cluster (assumed)
- Q: for how long, and where? → A: the last three hours, in memory; closing Atril starts again (assumed; if it falls short, on disk)
- Q: a pod with several containers? → A: the one nearest to its memory limit first, and a list to choose another: each has its own limit and dies on its own (assumed)
- Q: does a cluster that does not measure count as one that fails? → A: no: it would stop the list and the watching (assumed, after the cold review)
- Q: and with a failure and something kept? → A: both are shown, and an old measure says how old it is (assumed, after the cold review)

### Rollouts as they go (pods-rollout, 28 dic 2026)

- Kubernetes says whether a Deployment is moving, stuck or done; Atril does not work it out from the pods (assumed, 2026-12-27). Ceiling: a Deployment with its limit of time turned off never has that condition; then the numbers alone say whether it is going, and it is never stuck.
- What gets stuck while it is down has only the notice of its fall; what falls while it is stuck has both (assumed, 2026-12-27).
- Not being able to read the deployments is silent: the pods are still there, and their own failure is already said (assumed, 2026-12-27).
- All the cluster's Deployments are asked each 10 s while the screen is open (assumed, 2026-12-27). Ceiling: thousands of them; then, only the namespaces unfolded.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| `kubectl rollout status --watch` | a process for each one, and it only knows one Deployment |
| counting the pods by their hash | it does not know how many are wanted, nor sees one that creates none |
| a percentage | «3 de 5» says it better |

#### Decision log, answers as given (2026-12-28)

- Q: how does Atril know that something is being deployed? → A: Kubernetes says it itself, in the `Progressing` condition of each Deployment; Atril neither counts pods nor guesses (assumed)
- Q: which deployments are followed? → A: on the screen, all of the cluster being looked at; with a notice, only what is watched (assumed)
- Q: when is one stuck? → A: when Kubernetes says so: past the time that the Deployment itself gives (10 minutes unless it says another), or when it cannot create the set of new pods. One refused for lack of quota is stuck once that time passes (assumed, after the cold review)
- Q: is there a notice when one ends well? → A: no: the screen says it for 5 minutes; a notice is for what needs you (assumed)
- Q: and if the new pods are down? → A: the notice of the fall was already sent, and being stuck adds none, not even if it is well again and still stuck; one that falls after being stuck has the notice of its fall too, which says why (assumed, after the cold review)
- Q: is the new version named? → A: not in the line: «Qué cambió», one press away, already says it (assumed)

### Logs of a service (pods-logs, 29 dic 2026)

- An error is told by its words, not by a format: each service writes in its own (assumed, 2026-12-27). Ceiling: one that says its errors in other words is seen by searching.
- Ten pods, 2,000 lines of each container and 10,000 in all, the last ones (assumed, 2026-12-27). Ceiling: a service that writes more than that in the time asked; it is said, and a shorter time shows them whole.
- A Python trace is before its error, not after: its error is grouped without it (assumed, 2026-12-27). Ceiling: searching shows it.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| `kubectl logs -l <selector>` | the selector is of the Deployment, that not everybody may read, and a StatefulSet's or a CronJob's is elsewhere |
| searching in main at each letter | a trip and, without keeping them, a question to the cluster at each letter |
| Claude groups them | it costs, and what repeats is a matter of counting |
| the last lines of the detail for all pods | 40 lines do not tell what repeats |

#### Decision log, answers as given (2026-12-29)

- Q: where is it asked for? → A: in a pod's detail, beside «Lo último que ha dicho», with «Buscar en todo {name}»; it opens in the detail's own place, with «Volver» (assumed)
- Q: how far back? → A: 15 minutes, an hour or six hours, an hour at first (assumed)
- Q: what is seen first? → A: the errors, grouped; with no errors, or as soon as something is written in the search, the lines (assumed)
- Q: when are two errors the same? → A: when they only differ in what changes from one time to another: numbers, dates, identifiers, addresses and the pod's own name; the words between quotes stay, as they usually are the name of what failed (assumed)
- Q: does each search ask the cluster again? → A: no: it is asked once, and searched here; «Volver a leer» asks again (assumed)
- Q: and what a pod said before it restarted? → A: also, when one of its containers has restarted: that is usually where the error is (assumed)
- Q: does it move by itself? → A: no: a text being read does not run away (assumed)

### Before it falls (pods-ahead, 29 dic 2026)

- The memory is judged by its last hour, not by one reading: it goes up and down while it is well (assumed, 2026-12-27). Ceiling: one that fills in minutes falls first.
- A timetable is read here, in its five fields and its `@daily` names, with no library (assumed, 2026-12-27). Ceiling: what is not understood (`L`, `W`, `#`) is not judged.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| the certificate from its Secret | Secrets are never read |
| cert-manager's `Certificate` | only of who uses it, and it says what it asked for, not what is served |
| `df` inside the pod | `exec` runs things in the cluster |
| a library for the timetable | sixty lines, and one thing less to keep |
| a threshold for memory | many live at 90 % all their life; what matters is that it goes up |

#### Decision log, answers as given (2026-12-29)

- Q: of which pods? → A: of what is watched, and of nothing else: what I marked is what I want to be told about (assumed)
- Q: a switch of its own? → A: no: it goes with the watching, and its notices with those of a fall in Settings; fewer things to decide (assumed)
- Q: how is a certificate read, with no Secret read? → A: as a browser does: by connecting to the address that the Ingress gives, and looking at the date of what it shows (assumed)
- Q: how is a disk read? → A: from what the machine of the pod says of its volumes; it takes a permission that not everybody has, and without it nothing is said (assumed)
- Q: how is it known that a task did not run? → A: by its own timetable, compared with when the cluster last started it (assumed)
- Q: when is each told again? → A: only after it has been well (assumed)

### Two namespaces side by side (pods-compare, 29 dic 2026)

- Services are matched by name, and by namespace too when both sides are whole clusters (assumed, 2026-12-27). Ceiling: one named otherwise in each environment is said to be only in one.
- The comparison is asked when chosen and with «Volver a mirar», never by itself (assumed, 2026-12-27).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| comparing with the previous ReplicaSets | it says what was deployed, not what is elsewhere |
| asking what is left of every row at once | tens of git calls to read one or two |
| a table of all the clusters | two is what one asks oneself before going up; more do not fit at 900 px |

#### Decision log, answers as given (2026-12-29)

- Q: what is an environment? → A: a cluster, or a namespace of a cluster: both ways are common, and each side is chosen with the two (assumed)
- Q: where? → A: in the «Pods» screen, with a button «Comparar» beside the cluster; it takes the place of the list until one goes back (assumed)
- Q: what is compared? → A: the images of each Deployment, by name; what is the same folds into one line (assumed)
- Q: where do the names of the namespaces come from? → A: from the same reading: the whole cluster is read, and the choice of a namespace is made on what came (assumed)
- Q: what of what a person may not see? → A: it is said that it is not seen, never that it is not there (assumed)
- Q: and what is left to go up? → A: the changes between the two versions, as «Qué cambió» finds them in the project's git (P55–P57), both ways: what is only here, and what is only there, which is a fix made in a hurry (assumed)

### Pods by service (pods-by-service, 31 dic 2026)

None that lasts.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Grouping in main | MCP and the usual look want pods; the group is only how it is drawn |
| One square per pod in today's list by namespace | forty services are still forty rows |

#### Decision log, answers as given (2026-12-31)
- Q: which of the three sketches? → A: «El 1 pero piensa que pueden ser yo que se 40 pods»
- Q: what is a service? → A: what a pod belongs to (P16) in its namespace (assumed)
- Q: the charts by service, «Qué quiero ver», the ConfigMaps and the saved views? → A: the next changes; this one is the list and its detail (assumed)
- Q: one box or two? → A: one: cards without the list would lose the bots, what has no pods and the clusters that are gone (cold read, assumed)
- Q: and the usual look? → A: it keeps its list by namespaces (assumed)

## Task breakdown

## Verification criteria

### See the pods of a cluster (pods-see, 27 dic 2026)

- **P1** Main shall run `kubectl` only as `config get-contexts -o name`, `config current-context`, `config view --minify`, `get pods`, `get events`, `get replicasets`, `get deployments`, `get cronjobs`, `get ingresses`, `get services`, `get pods.metrics.k8s.io`, `get --raw` of the statistics of a machine or `logs`, each but the first three with `--context=<name>` and `--request-timeout`, and with its own limit of time; no answer of the window shall add a flag or another verb.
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
- **P9** In the usual look the screen shall list the namespaces, those with something down first and then by name, and in each its pods that are down, starting or leaving, in that order, and then those that are well of what is watched or was until this visit, with their state in words, their restarts and since when; the rest, finished ones of what is watched included, shall be one line that says how many are well and, apart, how many finished, and opens on a press to show them all. In the dock look P104–P108 shall hold in the place of this, and of where P23, P24 and P77 put the bot, what has no pods and the deployments.
  Proof: src/renderer/pods/pods.test.tsx what is watched is always in sight
  Proof: src/renderer/pods/services.test.tsx the usual look keeps its list by namespaces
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

### Pods that are watched (pods-watch, 28 dic 2026)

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
- **P22** The notice shall say in the person's language what fell, why in the words of the «Pods» screen, and where; or what does not finish deploying, and where; or that a cluster is not being watched and why.
  Proof: src/main/notify.test.ts a fallen pod says what why and where
  Proof: src/main/notify.test.ts a stuck deployment says what and where
- **P29** When a notice of these is pressed, in Notices or on the Mac, «Pods» shall open on its cluster, which stays as the one chosen (P13), with the first pod of it that is down open, or its first pod when none is.
  Proof: src/renderer/pods/podnotice.test.tsx a fallen pod's notice opens it
  Proof: src/main/notify.test.ts a click on a fallen pod's notice takes the window to it
- **P30** Settings shall have a row for these notices, «Se cae un pod que vigilas», on the Mac by default, and the filter of Notices shall call them «Pod caído».
  Proof: src/main/notices.test.ts a fallen pod goes to the Mac by default
  Proof: src/renderer/pods/podnotice.test.tsx a fallen pod's notice opens it
  Proof: src/renderer/settings/notifyTypes.test.ts the notice of a fallen pod has its row and its example
- **P23** Each pod of the «Pods» screen shall have beside it a button of its own, a bot that looks when what it belongs to is watched and sleeps when not, named «Vigilar {name}» and pressed or not for a screen reader; all the pods of the same thing change at once; if it could not be kept, then the screen shall say why and the button stay as it was.
  Proof: src/renderer/pods/pods.test.tsx a press on the bot watches what the pod belongs to
- **P24** Where something watched of the cluster has no pods, the screen shall give it a row in its namespace that says «Sin pods», with its bot; where the cluster cannot be read, one that says it is not seen from here; and what is of a cluster that kubectl no longer lists shall have its own section.
  Proof: src/renderer/pods/pods.test.tsx what is watched and has no pods can be unmarked
- **P25** Through MCP, `list_watched_pods` shall answer what is watched, as the tools that look.
  Proof: src/main/mcp/tools.test.ts another AI sees what is watched
- **P31** Through MCP, `watch_pod` shall mark or unmark, as the tools that act without the band that asks: only where the person lets other AIs do things (MC13).
  Proof: src/main/mcp/tools.test.ts another AI marks what is watched

### Why a pod fell (pods-why, 28 dic 2026)

- **P32** When asked why a pod is down, main shall read that pod again by its namespace and name, then its detail (P6), and ask Haiku, with no tool, none of the person's MCP servers and no session kept, with its state, its reason, its restarts, its events and its last lines, and answer `{ looks, first }`: what it looks like and what to look at first, in the person's language, each made one line and cut to 300 characters.
  Proof: src/main/podwhy.test.ts Claude is asked with what the pod said and no tool
- **P33** Before it goes, main shall blank in the lines, the events and the answer: the tokens known by their first letters or by the word before them, as a crash report does, the value of whatever is named as a key, token, password, secret or authorization, the password of an address, the emails and the person's folder; and shall leave the other addresses, paths and quotes, which say why. Of the lines it shall send the last 8,000 characters and of the events the last 4,000.
  Proof: src/main/podwhy.test.ts what looks like a secret does not leave
- **P34** If the pod is gone or no longer down, has neither lines nor events, or neither could be read, then main shall not ask Claude and shall say which.
  Proof: src/main/podwhy.test.ts with nothing to read Claude is not asked
- **P35** If Claude fails, takes over 60 s or answers without the two sentences, then main shall answer with a fixed sentence and a code, never with its output.
  Proof: src/main/podwhy.test.ts a Claude that fails says so
- **P36** While one question is out, main shall make the next wait for it, and give the same pod asked meanwhile the one answer; once answered, asking again shall ask again.
  Proof: src/main/podwhy.test.ts one question at a time
- **P37** Where a pod is down, its detail shall have a button, «Que Claude mire por qué», that says that its last lines are sent to Claude; pressed, it shall say that it is looking, then what it looks like and what to look at first as plain text, or why it could not with «Volver a intentar»; an answer shall stay with its pod while the screen is open, with «Volver a mirar» while it is down.
  Proof: src/renderer/pods/why.test.tsx a press says why it is down
  Proof: src/renderer/pods/why.test.tsx a failure can be tried again
- **P38** Where something is watched, the «Pods» screen shall have a switch, «Claude mira por qué», off until pressed and kept in `pods-watch.json`, that says that what a pod says when it falls is sent to Claude.
  Proof: src/main/podwatch.test.ts the switch is kept
  Proof: src/renderer/pods/why.test.tsx the switch says what is sent
- **P39** When something watched falls and its notice was filed, with the switch on, main shall ask once about the pod that P28 took as down, and put the answer and that pod's name on the notice; without an answer, or with the notice muted, it shall leave things as they were and not ask again for that fall; with the switch turned off before its turn comes, it shall not ask.
  Proof: src/main/podwatch.test.ts a fall is looked at once
  Proof: src/main/notices.test.ts why goes on the notice of its fall
- **P40** The notice shall show under its words what it looks like; and the detail of the pod it is about, however it is opened and also if the answer comes with it open, shall show the whole answer with no new question, until that fall is over; the detail of another pod shall not.
  Proof: src/renderer/pods/why.test.tsx the notice of a fall brings why
- **P41** Through MCP, `why_pod` shall answer as P32, asking for permission with a band that says that the pod's lines go to Claude.
  Proof: src/main/mcp/tools.test.ts another AI asks why a pod is down
- **P42** Through MCP, `list_watched_pods` shall say too whether the switch is on, and `turn_pod_why` shall turn it, asking for permission only to turn it on.
  Proof: src/main/mcp/tools.test.ts another AI turns the switch with permission

### Connect a cluster (kube-connect, 28 dic 2026)

- **P43** When it needs the way in to a cluster, main shall read its program with `config view --minify --context=<name> -o json` and, by the last part of its path, take: `gke-gcloud-auth-plugin` as `gcloud auth login`; `aws` as `aws sso login`, with `--profile` when its arguments name one or, if they do not, `AWS_PROFILE` does; `kubelogin` whose mode is `azurecli`, by `--login`, `-l` or `AAD_LOGIN_METHOD`, as `az login`; any other program as `kubectl get pods --context=<name>`, which asks for the sign-in itself; and none when no program is named (a token, a certificate, a password) or it could not be read. Only the first three and none are quiet: known to open nothing when asked.
  Proof: src/main/kubelogin.test.ts each program has its way in
- **P44** When the person signs in, main shall open the Terminal with that command, its name of cluster or of profile in single quotes after an `=`; if the cluster is not one kubectl lists, the name has a single quote or a control character, there is no way in, or the Terminal does not open, then it shall refuse with a sentence.
  Proof: src/main/kubelogin.test.ts the Terminal opens with a name that can do nothing else
- **P45** When Settings checks a cluster, main shall ask it for the names of the pods of its own namespace and answer «in» if they came or were not allowed, and otherwise the trouble of P7; without a press, of one that is not quiet, it shall ask nothing and answer what is known of it, or that it was not asked.
  Proof: src/main/kubelogin.test.ts a cluster that knows who asks is in
- **P51** Main shall ask a cluster that is not quiet one question at a time; and once it could not be read, it shall give that same answer to the pods, their detail, what is watched and Settings, the questions that were waiting among them, running nothing, until a press asks again; one that was not allowed is not a failure.
  Proof: src/main/kubelogin.test.ts one that may open the browser is not asked twice
- **P46** While the chosen cluster cannot be read and has a way in (its session has ended; or, of one that is not quiet, any trouble but P7's «not allowed»), «Pods» shall have the button «Iniciar sesión» before «Volver a comprobar»; pressed, it shall say to finish in the Terminal, and that the pods come back by themselves or, of one that is not quiet, that it has to be checked again; if it was refused, why. With the session ended and no way in, it shall say that whoever runs the cluster gives a new one.
  Proof: src/renderer/pods/login.test.tsx one press signs in and the pods come back
  Proof: src/renderer/pods/login.test.tsx one that may open the browser is checked with a press
  Proof: src/renderer/pods/login.test.tsx with no way in it says who gives it
- **P47** The section «Kubernetes» of Ajustes shall list the clusters and of each say «Conectado», the sentence of its trouble (P7) or «Sin comprobar»; the first time it is the section shown it shall check them all with no press (P45); each shall have «Iniciar sesión» as in P46, and «Comprobar» when it is not connected, which is a press; with more than one, the one of «Pods» shall say «En Pods» and the others have «Ver en Pods», which makes it that one.
  Proof: src/renderer/settings/kube.test.tsx the clusters and how each one is
- **P48** If there is no kubectl or no cluster, then the section shall say so as «Pods» does (P12).
  Proof: src/renderer/settings/kube.test.tsx with nothing to list it says what to do
- **P49** After a sign-in is opened of a cluster that is quiet, the section shall check it again every 5 s, while it is the one shown and the window in sight, until it is connected or two minutes go by; then it shall say its trouble again.
  Proof: src/renderer/settings/kube.test.tsx it notices the sign-in by itself
- **P50** Through MCP, `sign_in_cluster` shall do as P44, asking for permission; what the section reads shall be left out, for `list_pods` says it.
  Proof: src/main/mcp/tools.test.ts another AI asks to sign in to a cluster

### What changed before a pod fell (pods-changed, 28 dic 2026)

- **P52** When the window asks what changed for a pod whose owner (P16) is a Deployment, main shall answer, from the two of its ReplicaSets with the highest `deployment.kubernetes.io/revision`: when the newest was created; each container, init ones included, whose image is another, with the image before and after (empty when the container is new or gone); whether anything else of the template changed, apart from the label `pod-template-hash` and the mark that `kubectl rollout restart` leaves; and `back` when the newest was created before the other, which is a return to an earlier version, whose moment is not known.
  Proof: src/main/podchange.test.ts what the last deployment changed
- **P53** If the Deployment has a single ReplicaSet, then main shall answer that there is no earlier version to compare with; if the ReplicaSets cannot be read, then why, in kubectl's words; and of an owner of another kind, null with nothing asked of the cluster.
  Proof: src/main/podchange.test.ts with nothing to compare it says so
- **P54** Main shall answer nothing of a template but what P52 names: no variable, argument, annotation or volume.
  Proof: src/main/podchange.test.ts no value of a template leaves main
- **P55** When, not being `back`, the containers whose image changed and that were there before and after make a single pair of images, main shall look up the tags of both, a digest left out, in the projects of Atril: a tag that is, or ends after a `-`, `.` or `_` in, 7 to 40 hexadecimal digits with a letter and a digit among them, as a commit in any project; any other, as the git tag of that name, with or without a `v` before it, only in the projects whose id or whose remote's last part is the last part of the image's name. If exactly one project has both, whatever others have only one of them, then main shall answer that project and the first-parent commits that the new one has and the old one has not, the latest first, 20 at most and whether there are more, each with its title.
  Proof: src/main/podchange.test.ts the changes between two versions
- **P56** Of each of those commits, main shall answer the address of its MR when its message carries it as its forge writes it: in a project whose remote is GitHub, `Merge pull request #n`, or a title that ends in `(#n)`; in one whose remote is the GitLab that Atril is connected to or gitlab.com, a line that ends in `!n` after `See merge request`; and none in any other. Of a merge commit, the title is the first line of its body that is not empty.
  Proof: src/main/podchange.test.ts each change with its MR
- **P57** If a tag is not a plain image tag (letters, digits, `_`, `.`, `-`, 128 at most, not starting by `.` or `-`), or no project or more than one has both, then main shall answer the versions without a project, and git shall have been given no text of the image that starts by `-`.
  Proof: src/main/podchange.test.ts a version that is nowhere joins nothing
- **P58** The pod's detail shall have, over why it fell, «Qué cambió»: the time of the last deployment, each pair of images once, as the image's name with the tag before and after — with the first 12 digits of the digest when the tags are missing or the same —, and «También cambió su configuración» when P52 says so, «Cambió su configuración» when no image did, and «Se reinició sin cambiar nada» when nothing else did either. With `back`, it shall say that it went back to an earlier version, and no time; with nothing to compare, that; when it could not be read, that, with kubectl's words folded and its own «Volver a comprobar», which counts as a press for P51. For another kind of owner there is no section.
  Proof: src/renderer/pods/changed.test.tsx what changed is beside what fell
- **P59** The window shall ask what changed once for each pod opened, and again only when the pod's detail is of another pod or the person presses «Volver a comprobar»; an answer about a pod no longer open is dropped.
  Proof: src/renderer/pods/changed.test.tsx it is asked once for each pod
- **P62** Under the versions, the section shall list the changes of P55, the first 5 and the rest one press away, with «y más» when there are more than 20; one with an MR shall open it in the browser. If the project has both versions and no change between them, then it shall say that the new one is not ahead of the old one; if no single project has both, that this version is in none of the projects of this Mac.
  Proof: src/renderer/pods/changed.test.tsx the changes are under the versions
- **P60** Where a pod is down, its detail shall have «Crear tarea», which opens the new task with the project of P55 chosen, or none, and with a text that main writes: what fell, in which cluster and namespace, its reason and since when; the versions before and after; what Claude said, when the window or the other AI passes it; its last events, the latest that fit in 700 characters; and its last lines, the latest that fit in what is left of 2,000 in all; of each line 300 characters at most. What Claude, the events and the lines say is blanked as in P33 before it is cut; the names, the state and the versions are not. If the person has gone to another pod before it is written, then nothing shall open. While it is being written the button waits; if it fails, it says so and can be pressed again.
  Proof: src/main/podchange.test.ts the task says what fell
  Proof: src/renderer/pods/changed.test.tsx from a fall to a task
- **P61** The MCP shall have `pod_change` and `pod_brief`, both of the ones that only look, with the answers of P52–P57 and P60.
  Proof: src/main/mcp/tools.test.ts another AI asks what changed and what to tell

### Charts of a pod (pods-charts, 28 dic 2026)

- **P63** Main shall read, for a namespace, the CPU in thousandths of a core and the memory in bytes of each container of each pod, and the limits of both, whichever suffix Kubernetes writes them with (`n`, `u`, `m`, none, `k`, `M`, `G`, `T`, `Ki`, `Mi`, `Gi`, `Ti`, or an exponent), with the time of the measure. A container's measure with a value that cannot be read is left out whole, and never counts as zero; a limit that cannot be read is no limit.
  Proof: src/main/podusage.test.ts what each container uses
- **P64** Main shall keep the measures of a container of the last 3 hours, in memory, each time of measure once, and forget a pod when its last measure is older than that.
  Proof: src/main/podusage.test.ts three hours are kept
- **P65** While something is watched, main shall ask for the measures of its namespaces when a round of P18 has ended, without that round waiting for it and never twice at once (in a cluster whose sign-in may open the browser the next question waits its turn, as all of them do by P51), and keep those of the pods of what is watched; if the measures cannot be read, then the watching goes on the same and nothing is told.
  Proof: src/main/podwatch.test.ts what is watched is measured too
- **P66** When the window asks for the use of a pod, main shall ask for the measures of its namespace, keep the ones of that pod, and answer, of each of its containers with any measure kept: its name, the limits of CPU and memory that the pod has at that moment, or the last ones read when it is gone or they cannot be read, sidecars among them, and its measures kept, the earliest first.
  Proof: src/main/podusage.test.ts the use of a pod
- **P67** If the measures cannot be read, then main shall answer why, together with the measures kept: `none` when the cluster has no Metrics API, and then that cluster shall not be asked for measures by anyone for 10 minutes; `not-allowed` when the person's user may not; `other` with kubectl's words. Of these only a session that has ended or a cluster that does not answer shall count as a failure of the cluster for P51: the others stop neither the list nor the watching.
  Proof: src/main/podusage.test.ts a cluster that does not measure
- **P68** The pod's detail shall have «Memoria» and «CPU», right over its last lines: each with what it uses now, its limit and the part of it in percent, or that it has none, and a line of its measures with the limit dashed; the scale goes from zero to the greater of the limit and the highest measure. While its last memory is at 90 % of its limit or more, it shall say in words, and in the colour of what is wrong, that it is about to run out. If the last measure is more than 3 minutes old, then it shall say how long ago it was instead of «now», and not that it is about to run out.
  Proof: src/renderer/pods/usage.test.tsx memory and CPU with their limit
- **P69** Where two measures are more than 3 minutes apart, the line shall be cut between them; with one measure alone, a point; and the chart shall say since when it has been measuring.
  Proof: src/renderer/pods/usage.test.tsx a gap is a gap
- **P70** With the pointer over a chart, or with the arrows when it has the focus, it shall say the measure nearest and its time; and its label shall say the present one, the highest and the limit.
  Proof: src/renderer/pods/usage.test.tsx any moment can be read
- **P71** Where a pod has several containers measured, the charts shall be of the one with the greatest part of its memory limit in use, or of the one that uses most memory when none has a limit, until the person chooses another from a list; what was chosen stays while that pod is open.
  Proof: src/renderer/pods/usage.test.tsx each container has its own
- **P72** The window shall ask for the use of the open pod with its detail (P8), and an answer about another pod is dropped. If the measures cannot be read, then the section shall say in one line that the cluster does not measure what pods use, or that the user may not see it, or that it could not be read, this one with kubectl's words folded; over the charts when there is something kept. With nothing kept and no failure, it shall say that there are no measures yet, or have no section when the pod is down or finished.
  Proof: src/renderer/pods/usage.test.tsx a cluster that does not measure says so
- **P73** The MCP shall have `pod_usage`, of the ones that only look, with the answer of P66 and P67.
  Proof: src/main/mcp/tools.test.ts another AI asks what a pod uses

### Rollouts as they go (pods-rollout, 28 dic 2026)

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
- **P80** Each round shall ask for the Deployments of a namespace only where one is watched.
  Proof: src/main/podwatch.test.ts deployments are only asked where one is watched
- **P81** Through MCP, `list_rollouts` shall answer the same, as the tools that look.
  Proof: src/main/mcp/tools.test.ts another AI follows a deployment

### Logs of a service (pods-logs, 29 dic 2026)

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

### Before it falls (pods-ahead, 29 dic 2026)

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

### Two namespaces side by side (pods-compare, 29 dic 2026)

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

### Pods by service (pods-by-service, 31 dic 2026)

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
