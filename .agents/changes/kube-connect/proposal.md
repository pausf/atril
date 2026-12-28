# kube-connect

Tracker: none
Targets: pods
Durable decisions: the four in Prior decisions below

## The ask, verbatim

> Haz en ajustes y la sección de kube el poder conectarse al kube sabes ? Si se necesita login o lo que sea

> Vigila la UX tiene que ser cómodo todo y lo de los pods que no tenga que darle a muchos botones si tengo que vigilar algo

## Reading

Today, when the session of a cluster has ended, Atril says to sign in in a terminal «as you always do». It can open that sign-in itself, and Settings can show which clusters there are and how each one is.

## Decision log

### Session 2026-12-27

- Q: how does Atril know how to sign in? → A: from the program that the kubeconfig names for that cluster: Google's, Amazon's and Azure's have their command, and of any other kubectl itself asks for the sign-in when it runs (assumed)
- Q: does Atril sign in by itself, in a window of its own? → A: no: it opens the Terminal with the command, as it does with Claude's, so no password or token goes through Atril (assumed)
- Q: are all the clusters checked when Settings opens? → A: only those whose program does not open the browser by itself; the others when the person presses (assumed)
- Q: and «Pods», which asks every 10 s, and what is watched, every 30? → A: main holds the door for all: a cluster whose program may open the browser, and that has failed once, is not asked again without a press; what it said is given again (assumed)
- Q: and adding a cluster? → A: with the page of kubectl that says how; each team has its own way (assumed)

## Outcomes

- With my session ended, one press in «Pods» opens the sign-in, and when I finish the pods come back with no more presses.
- In Ajustes › Kubernetes I see my clusters, which one Atril shows, and how each one is.

## Scope boundaries

In: the section in Settings; signing in from there and from «Pods»; checking one; choosing the one shown; signing in through MCP too.

Out: adding or editing a cluster; installing the program of a provider (its own message says what is missing); a kubeconfig apart from kubectl's own; signing out.

## Constraints

- What P1 allows, and no more: `config view` without `--raw` joins it, for one context, and of its answer only the program, its arguments and `AWS_PROFILE` are read; none of it goes to the window, a file or a message.
- What goes to the Terminal is one of four commands written here, with at most one name in it, quoted.
- Without a press, a cluster is asked at most once with its session ended, for until then there is no way to know.

## Prior decisions

- Signing in happens in the Terminal: Atril never holds a cluster's password or token (assumed, 2026-12-27).
- The command comes from the program that the kubeconfig names, never from the text of an error (assumed, 2026-12-27).
- A cluster whose program is not known to stay quiet is not asked again after a failure without a press, nor checked by Settings: some open the browser when kubectl runs (int128's `oidc-login`, Azure's `kubelogin`, per their own documentation).
- «Not allowed to list pods» is connected: the cluster knew who was asking.

## Task breakdown

- Sign in from «Pods», and from outside.
- The section in Settings.

## Verification criteria

- **P1** (amended) Main shall run `kubectl` only as `config get-contexts -o name`, `config current-context`, `config view --minify`, `get pods`, `get events` or `logs`, each of the last three with `--context=<name>` and `--request-timeout`, and with its own limit of time; no answer of the window shall add a flag or another verb.
  Proof: src/main/pods.test.ts kubectl is only ever asked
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

## Approach

### Summary

A small module that maps the program of a cluster to its way in, a button where the session has ended, and a section in Settings over the same two channels.

### Technical context

New: `src/main/kubelogin.ts`, `src/renderer/settings/Kube.tsx`, their tests. Touched: `pods.ts` (`servePods`), the preload and its types, `Pods.tsx` (`Trouble`), `Settings.tsx` (the section), `mcp/tools.ts`, the texts, the user map, the palette if it lists sections.

### The approach

- `wayIn(cluster, run)` → `{ command, quiet }`. The window never sees the command: a `PodsProblem` carries `way: 'back' | 'press'` when there is one, by whether the pods come back by themselves.
- `asked(cluster, run, pressed, question)` in the same module holds P51 for everybody: `pods`, `podsIn`, `podDetail` and the check go through it. It reads the program each time, a local question, so a kubeconfig that changes counts at once; what it knows of a cluster is in memory.
- Channels: `pods:sign-in`, `pods:check`; `pods:list` gains whether it was a press.
- `inTerminal` of `doctor.ts` opens the Terminal; a name with a single quote is refused, so there is nothing to escape.
- The section gets whether it is the one shown as a prop, and the choice goes by `setPodsCluster`, as in «Pods»; the count of the rail goes to 0 on it (P14).

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| a field to write one's own command | one more thing to set up, and a command to run kept in a file |
| running the sign-in inside Atril and opening the browser | some ask questions in the terminal; Atril would hold what they answer |
| checking all the clusters at once | five windows of the browser on opening Settings |

### Risks

| Risk | What catches it |
|---|---|
| a name of a cluster made to run something | P44, and P2: it has to be one that kubectl lists |
| a program with another name or a full path | its last part is what counts (P43); an unknown one is run by kubectl itself |

### Validation and rollback

Tests with a stand-in for `run`, red first; in the app, the fake `kubectl` signed out and a Terminal that is not opened: `osascript` is a double too. Rollback: one revert, nothing kept.

### Complexity deliberately kept

None.

## Checklist

- [x] signing in from «Pods» and from outside · Closes: P1, P43, P44, P46, P50, P51
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: kubelogin.ts 99.4% (158/159), tools.ts 100.0% (0/0), pods.ts 100.0% (94/94), App.tsx 100.0% (3/3), Pods.tsx 83.3% (5/6), Trouble.tsx 100.0% (50/50), Kube.tsx 97.5% (193/198), Settings.tsx 100.0% (19/19); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] the section in Settings · waits on box 1 · Closes: P45, P47, P48, P49, S51, S53
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: kubelogin.ts 99.4% (158/159), tools.ts 100.0% (0/0), pods.ts 100.0% (94/94), App.tsx 100.0% (3/3), Pods.tsx 83.3% (5/6), Trouble.tsx 100.0% (50/50), Kube.tsx 97.5% (193/198), Settings.tsx 100.0% (19/19); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic

## Contract review

A cold reader found ten forks, all settled above. The worst: nothing stopped «Pods» and what is watched from opening the browser every few seconds with the session ended.

## Review findings

A cold reviewer ran every proof, green, and found four, all fixed:

- `should-fix · sometimes · self-heals`: two questions at once to a cluster that opens the browser opened it twice. They go one at a time now.
- `should-fix · sometimes · self-heals`: the detail of a pod asked by itself, two at once, and left no trace of its failure. It goes through the same door, one question first.
- `should-fix · sometimes · sticks`: Settings kept on saying to finish in the Terminal after the two minutes, or after a check that failed.
- `nit · sometimes · sticks`: Settings did not say who gives a new way in when there is none.
