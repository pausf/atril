# pods-charts

Tracker: none
Targets: pods
Durable decisions: the four in Prior decisions below

## The ask, verbatim

> En los pods que sean minimdatadof.con latencia gráficas , ver si se cae algo etc...

> Adelante con todo

(2026-12-27, to a list of seven ideas for Kubernetes, all of them only reading; this is the third: CPU and memory over time with the limit drawn, to see an «out of memory» coming.)

## Reading

A cluster only says what a pod uses now. To see it climb, somebody has to have been writing it down: Atril does it for what is watched, even with the screen shut, and for the pod that is being looked at.

## Decision log

### Session 2026-12-27

- Q: where do the numbers come from? → A: the cluster's own Metrics API, with the kubectl that is already there; Prometheus or Datadog is another change (assumed)
- Q: whose history is kept? → A: of what is watched and of the pod that is open; not of the whole cluster (assumed)
- Q: for how long, and where? → A: the last three hours, in memory; closing Atril starts again (assumed; if it falls short, on disk)
- Q: a pod with several containers? → A: the one nearest to its memory limit first, and a list to choose another: each has its own limit and dies on its own (assumed)
- Q: does a cluster that does not measure count as one that fails? → A: no: it would stop the list and the watching (assumed, after the cold review)
- Q: and with a failure and something kept? → A: both are shown, and an old measure says how old it is (assumed, after the cold review)

## Outcomes

- Beside a pod I see its memory and its CPU over the last hours, with its limit drawn, and how near it is.
- Of what I watch, the line is already there when I open it.

## Scope boundaries

In: memory and CPU of each container, now and in what Atril has seen; its limits; the two charts; the MCP tool.

Out: latency, errors and requests (the cluster does not measure them); the machines; history from before Atril looked; notices when it nears the limit (that is `pods-ahead`); keeping it on disk.

## Constraints

- One more question to kubectl, `get pods.metrics.k8s.io`, of one namespace, with the limits of the others.
- No library of charts: two lines and a dash are an SVG.
- What is seen is never only colour: the numbers are written.

## Prior decisions

- The history is what Atril has seen, and the chart says since when (assumed, 2026-12-27). Ceiling: three hours in memory; to compare days, a file.
- A gap is a gap: no line is drawn where there was no measure (assumed, 2026-12-27).
- The measures are asked for by namespace and not by pod: one question serves all that is watched in it (assumed, 2026-12-27).
- Without a limit nothing is «near»: the chart says that it has none (assumed, 2026-12-27).

## Task breakdown

- what a pod uses, measured and kept
- the two charts beside the pod

## Verification criteria

- **P1** (amended) Main shall run `kubectl` only as `config get-contexts -o name`, `config current-context`, `config view --minify`, `get pods`, `get events`, `get replicasets`, `get pods.metrics.k8s.io` or `logs`, each of the last five with `--context=<name>` and `--request-timeout`, and with its own limit of time; no answer of the window shall add a flag or another verb.
  Proof: src/main/pods.test.ts kubectl is only ever asked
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

## Approach

### Summary

`src/main/podusage.ts` reads, translates and keeps; the watcher calls it after its round; the window draws two SVG lines in `src/renderer/pods/Usage.tsx`.

### Technical context

- `ask`, `known`, `asked`, `wrong`, `NAME` of `src/main/pods.ts`; the round of `src/main/podwatch.ts` (`look`, by cluster and namespace, with the pods just read); `AGAIN_MS` and the detail's effect in `src/renderer/pods/Pods.tsx`.
- `kubectl get pods.metrics.k8s.io --namespace=<ns> -o json` gives `items[].{metadata.name, timestamp, containers[].{name, usage.{cpu, memory}}}`. metrics-server measures every 15 to 60 s, so the same time comes back: P64 keeps it once.
- The limits are in `spec.containers[].resources.limits` of `get pods`. `podOf` is not touched: main asks for that one pod with `get pods --field-selector=metadata.name=<pod>` each time the window asks, so a pod born again with other limits has its own. A sidecar is one of `initContainers`: both lists are read.
- A cluster without the API answers `the server doesn't have a resource type "pods"` or `Metrics API not available`; one whose metrics-server is down, `the server is currently unable to handle the request`, which is `other`.
- Channel `atril:pods:usage`.

### The approach

`createPodUsage({ run, now })` holds a `Map` by cluster, namespace, pod and container, with an array of `[at, cpu, memory]`. `measure(cluster, ns, wanted)` asks, adds what is wanted and drops what is old; `ask(cluster, ns, pod)` measures and answers. One instance is made in `startPodWatch` and given to both. The clusters with no Metrics API are a time in a `Map` of the same instance. Inside `asked`, only `signed-out` and `silent` are answered as `trouble`; the rest goes out as a value of its own, as `podDetail` already does.

The chart is pure: `linesOf(points, width, height, top)` gives the pieces of the line, cut at the gaps; the component adds the limit, the pointer and the words. The figures wear the colours of the text; the line, `--run`; from 90 % of the memory's limit, `--bad` and words.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| `kubectl top pods --containers` | rounds, has no time of measure, and its table is for people |
| Prometheus or Datadog | a second connection and keys; the cluster already says this |
| measuring the whole cluster all the time | hundreds of pods asked for nobody |
| a library of charts | two lines |

### Risks

| Risk | What catches it |
|---|---|
| a suffix read wrong is a thousand times off | P63's test, each suffix |
| the watcher slowed or broken by a cluster that does not measure | P65 and P67: apart from the round, and 10 minutes of silence |
| memory that grows for ever | P64's test, with pods that go |
| a sign-in opened in a browser by the measuring | `asked` with no press, as the watcher's round |
| a failure to measure taken for a dead cluster | P67's test, in a cluster whose sign-in opens a browser |

### Validation and rollback

Tests with a stand-in for kubectl; the real app with a made-up cluster whose memory climbs, on video. One revert; nothing is kept on disk.

### Complexity deliberately kept

None.

## Checklist

- [x] what a pod uses is measured and kept, for what is watched and what is open, and other AIs can ask it · Closes: P1, P63, P64, P65, P66, P67, P73
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: tools.ts 100.0% (0/0), podusage.ts 98.2% (223/227), podwatch.ts 94.4% (17/18), Pods.tsx 100.0% (27/27), Usage.tsx 98.9% (277/280); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
  Evidence: src/renderer, src/preload, the MCP's and the pods' tests, 997 green; driven in the real app with a stand-in for kubectl whose memory climbs to its limit, at 1240 and 900 wide, light and dark · Mutation: pending
- [x] memory and CPU beside the pod, with their limit · waits on box 1 · Closes: P68, P69, P70, P71, P72
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: tools.ts 100.0% (0/0), podusage.ts 98.2% (223/227), podwatch.ts 94.4% (17/18), Pods.tsx 100.0% (27/27), Usage.tsx 98.9% (277/280); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic

## Review findings

Of the cold work-reviewer, in its order; all fixed but the second, which was the contract's:

1. should-fix · sometimes · self-heals: limits that could not be read were shown as «no limit», and took away the warning. The last ones read are kept, and when there are none the screen does not say there is no limit.
2. should-fix · sometimes · self-heals: in a cluster whose sign-in may open the browser the next round waits for the measuring. It is what P51 asks for; P65 says it now.
3. should-fix · rare · self-heals: measures older than 3 hours were answered while there were no new ones.
4. nit · sometimes · self-heals: a click on a chart chose by position and not by time.
5. nit · sometimes · sticks: «1 cores».
