# pods-changed

Tracker: none
Targets: pods
Durable decisions: the four in Prior decisions below

## The ask, verbatim

> Que más opciones molaría para kubernetea ?

> Adelante con todo

(2026-12-27, to a list of seven; this is its first two: «¿Qué cambió?», what the last deployment brought and by which MR, beside what fell; and «Crear tarea», from the fall to a work in its project.)

## Reading

When something falls, the first question is what changed. Atril has the cluster on one side and the projects with their MRs on the other: it can join them, and hand the fall to an agent that fixes the code. The cluster is still only read.

## Decision log

### Session 2026-12-27

- Q: where does «what changed» come from? → A: from the two latest ReplicaSets of the pod's Deployment: Kubernetes keeps them, and no history of Atril's own is needed (assumed)
- Q: and StatefulSets, DaemonSets and CronJobs? → A: not in this one: their history is in another kind of object, which holds whole templates in another shape; the section is not shown for them (assumed)
- Q: how is an image joined to a project? → A: by its tag, looked up in the git of the projects Atril already has, on this Mac: a commit is recognised in any of them; a version only in the project with the image's name, because `v1.2.0` exists in many (assumed)
- Q: and if the project here is behind? → A: nothing is fetched: it says the version is not in the projects of this Mac (assumed)
- Q: is the change blamed for the fall? → A: no: it says what changed and when, and the person joins them (assumed)
- Q: where does an MR of a deployed change open? → A: in the browser: it is merged, and Atril's MR screen only has the open ones (assumed, after the cold review)
- Q: and if several containers run the same image? → A: it is one change: each pair of before and after counts once, not each container (assumed, after the cold review)
- Q: does «Crear tarea» start the agent? → A: no: it opens «Nueva tarea» filled in, to be read before it starts, as from a bot's answer (assumed)

## Outcomes

- Beside a pod of a Deployment I read when its last deployment was, which version it went from and to, and the changes in between, each with its MR one press away, in the browser.
- From a pod that is down, one press opens a new task in its project with what happened already written.

## Scope boundaries

In: the last change of a Deployment; its images, before and after; the commits between them when a project of Atril has both; the new task filled in.

Out: StatefulSets, DaemonSets, Jobs; which variable or setting changed (only that something else did: a template can hold keys); older deployments; going back a version, or anything that writes; fetching a project; sending what changed to Claude with «Que Claude mire por qué».

## Constraints

- One more question to kubectl, `get replicasets`, of one namespace, with the limits of the others.
- No value of a template leaves main: names of containers, images, and whether the rest is the same.
- What comes from an image's tag never becomes a flag of git.
- git is only read, in folders of projects that Atril already has.
- The text of the task goes to an agent: it is blanked as what is sent to Claude (P33).

## Prior decisions

- What changed is read from the ReplicaSets that Kubernetes keeps, not noted down by Atril (assumed, 2026-12-27). Ceiling: a Deployment that keeps no old ones (`revisionHistoryLimit: 0`) has nothing to compare, and the section says it.
- An image is joined to a project by its tag in the local git, with no table to fill in (assumed, 2026-12-27). Ceiling: tags that are neither a commit nor a git tag, such as `latest` or a build number, join nothing; then, a table of which image is of which project, as a change of its own.
- That something other than the image changed is said, and never what: templates hold variables with keys (assumed, 2026-12-27).
- The change is shown, never blamed (assumed, 2026-12-27).

## Task breakdown

- what the last deployment changed, beside the pod
- the changes between two versions, with their MR
- a task from what fell

## Verification criteria

- **P1** (amended) Main shall run `kubectl` only as `config get-contexts -o name`, `config current-context`, `config view --minify`, `get pods`, `get events`, `get replicasets` or `logs`, each of the last four with `--context=<name>` and `--request-timeout`, and with its own limit of time; no answer of the window shall add a flag or another verb.
  Proof: src/main/pods.test.ts kubectl is only ever asked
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

## Approach

### Summary

`src/main/podchange.ts`: one question to kubectl boiled down to a small answer, two lookups in the local git, and the text of the task. A small section on the screen, and the new-task window that already opens filled in.

### Technical context

- `ask`, `known`, `asked`, `wrong`, `NAME` and `podDetail` of `src/main/pods.ts`; `blank` of `src/main/podwhy.ts`; the project records and the remote's address as `src/main/forge/openmr.ts` reads them; `Runner` for git, with the time limits.
- `App.tsx` already opens the new task from a project and a text (`onTask` of Automations) and an address in the browser.
- Channels `atril:pods:change` and `atril:pods:brief`; `pods.why`'s answer lives in the window, so the window passes it to `brief`, and main takes it as text to blank.

### The approach

`changeOf(items, deployment)` is pure: filters by controlling owner, sorts by revision, compares. The rest of the template is compared as JSON with sorted keys, images and `pod-template-hash` taken out, and only the boolean leaves. Lookup: `git rev-parse --verify --quiet --end-of-options <ref>^{commit}` for each project, four at once; then `git log --first-parent --max-count=21 --format=…` between two full hashes, never between texts of the image.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| noting each version as Atril sees it | knows nothing of what was deployed with Atril closed |
| the annotation `change-cause` | almost nobody fills it in |
| asking the forge for the commits | needs a token and the project's name, which the image does not say |
| a table image → project in Settings | one more thing to fill in; it can come where the tag is not enough |

### Risks

| Risk | What catches it |
|---|---|
| a key in a variable reaches the window | P54's test, with a key in each part of the template |
| `1.2.0` of another project taken as its own | P55's rule of the name, and more than one is none |
| a digits-only build number taken as a commit | P55 asks for a letter and a digit |
| squash and rebase merges have no merge commit | `(#n)` in the title; otherwise the title alone |

### Validation and rollback

New tests with git repositories of their own and a stand-in for kubectl; the real app with made-up clusters, on video. One revert; nothing is kept on disk.

### Complexity deliberately kept

None.

## Review findings

A cold reviewer ran every proof (pass) and found six, all fixed: a name like `keycloak` or `token-service` in the task's first lines was taken for a key and its version blanked; «Volver a comprobar» did not count as a press, so in a cluster whose sign-in opens a browser it asked nothing; with `log.showSignature` on, a signed change lost its title and its MR; one very long line took all the others out of the task; a task written late opened over another pod; P1's own test did not ask for the versions. Driving the real app found one more: two pieces of the detail had the same key, and what changed in one pod stayed under the next.

## Checklist

- [x] what the last deployment changed is beside the pod · Closes: P1, P52, P53, P54, P58, P59
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: branches.ts 97.6% (40/41), newmr.ts 100.0% (10/10), tools.ts 100.0% (0/0), podchange.ts 98.0% (437/446), pods.ts 100.0% (9/9), App.tsx 90.9% (10/11), Changed.tsx 100.0% (96/96), Pods.tsx 96.8% (61/63); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
  Evidence: podchange.test.ts over real git with a stand-in for kubectl, changed.test.tsx in the whole window · Mutation: pending
- [x] the changes between the two versions, each with its MR, under them · waits on box 1 · Closes: P55, P56, P57, P62
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: branches.ts 97.6% (40/41), newmr.ts 100.0% (10/10), tools.ts 100.0% (0/0), podchange.ts 98.0% (437/446), pods.ts 100.0% (9/9), App.tsx 90.9% (10/11), Changed.tsx 100.0% (96/96), Pods.tsx 96.8% (61/63); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] a task from what fell, and both for other AIs · waits on box 2 · Closes: P60, P61
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: branches.ts 97.6% (40/41), newmr.ts 100.0% (10/10), tools.ts 100.0% (0/0), podchange.ts 98.0% (437/446), pods.ts 100.0% (9/9), App.tsx 90.9% (10/11), Changed.tsx 100.0% (96/96), Pods.tsx 96.8% (61/63); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
