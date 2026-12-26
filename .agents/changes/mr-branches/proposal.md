# mr-branches: where each branch stands

Targets: mr
Boundary: `mr`'s `Governs:` gains `src/main/forge/branches.ts`, and `workspaces`' excludes it
Durable decisions: the three in Prior decisions

## The ask

«hazme boceto de como se ve la ramas de git etc.. como se hace las MR» · «me gusta el boceto de la mr asi que tira hacia alante y desarrolla»

The approved sketch: a tab «Ramas» beside the list of MRs. Each branch a card: whose turn it is, how many commits it has and lacks, its commits, a warning when it clashes with main and with what file, and its next step.

## Decision log

### Session 2026-12-26
- Q: which branches? → A: those of the works open in Atril, not every branch of every repo (assumed; if wrong, a list of a repo's branches is another change)
- Q: «Poner al día» merges or rebases? → A: merges; it rewrites nothing that is already pushed (assumed)
- Q: may it act while the agent works? → A: no: two hands in one folder (assumed)
- Q: who resolves a clash? → A: the agent of that work, asked in its own chat; Atril never leaves a folder half merged (assumed)
- Q: the graph of the sketch? → A: its line, that leaves origin's default branch at the left and reaches each card with the colour of its state; no graph of commits (assumed)

## Outcomes

Opening «Ramas» says at a glance which branch is behind, which clashes and which is ready, and one press brings main in or hands the clash to the agent.

## Scope boundaries

In: works on a branch of their own in the projects open in Atril. Out: branches with no work, deleting or renaming them, pushing, rebasing, stacked branches (their base is main all the same), creating the MR (mr-create).

## Constraints

- Nothing is pushed. No Claude is asked by itself.
- Every git here runs with `gitEnv()` (no password asked, ssh in batch mode) and a limit: 15 s to fetch, 10 s to read, 60 s to merge, 10 s to abort.
- `src/main/index.ts` is at its limit of lines.

## Prior decisions

- A clash is worked out by git without touching the folder (`merge-tree --write-tree`); the merge itself is only tried when that says there is none.
- Bringing main in needs a clean folder and an agent at rest, by the rule that going back already uses (`atRest(ws, run, true)`: no turn, no subagent, no shell of its own, nothing just typed); it is checked in main, last thing before the merge. What starts in the instant between is not covered: an agent at rest only starts when somebody writes to it.
- One fetch per project each time the tab opens or is refreshed, never on a clock.
- «Ramas» is of the works, not of the forge: it needs `origin` and no token.

## Task breakdown

- the branches and where they stand
- bring main in
- the agent resolves

## Verification criteria

- **M83** The MR screen shall have two tabs, «MR», the one selected on opening it, and «Ramas», with or without a forge connected; a notice that opens an MR shall select «MR», and «‹ Tus MR» and Escape return to the tab the page was opened from. The header's «Actualizar» shall refresh the tab in view. «Ramas» shall list, by project in the sidebar's order, a card per open work, neither a review nor merged, whose recorded branch is not origin's default one: its title, its branch, «↑{n}» commits it has over origin's default branch and «↓{n}» it lacks, or «al día» when it lacks none, and up to 5 of its own commits by their first line, newest first, with «y {n} más». A project with none shall not appear; with no card at all, «Ningún trabajo tiene rama todavía.». While it is read, «Mirando las ramas…». Opening or refreshing it shall fetch once per project, and nothing else shall. One test holds every clause.
  Proof: src/main/forge/branches.test.ts where each branch stands
  Proof: src/renderer/mr/branches.test.ts the branches tab
- **M84** Each card shall say one state, the first that is true: «Claude trabaja» while its agent's state is working, «Te necesita» while it is needs-you, «Choca con {base}» with up to 3 files and «y {n} más», «Sin confirmar: {n} archivos» when the folder has changes not committed, «Tiene MR» when the window's listing has one in Mías on that branch and project (an ssh address by the host that the person's ssh gives it), «Sin cambios» with no commit of its own, else «Lista para MR», said only when the listing is whole (every connected forge answered, one at least); without that, «Sin MR a la vista». «Choca» shall also show its files under another state that comes before it. If git cannot say whether it clashes (any end but clean or clash, as an older git's), then the card shall say «Sin comprobar» in place of «Lista para MR» and «No sé si choca con {base}: este git no sabe decirlo.», with no «Poner al día». When an agent's state changes, its card's shall too, and when it stops working that card shall be read again without a fetch. One test holds a case per state and their order.
  Proof: src/main/forge/branches.test.ts what each branch is waiting for
  Proof: src/renderer/mr/branches.test.ts the branches tab
- **M85** If a card cannot be compared, then it shall show title, branch and why, and only the buttons of M88: «No sé con qué compararla: este repo no tiene origin.»; «No sé con qué compararla: no encuentro la rama principal de origin.»; «Esa carpeta está ahora en otra rama: {branch}.», or «Esa carpeta no está ahora en ninguna rama.» when detached; «No he podido mirar esa carpeta.» when git fails to read its branch, its commits or its state. If the fetch fails, then the project shall say «No he podido traer lo último de origin.» with «Volver a comprobar» and its cards show what was last fetched, if anything was. A work whose folder is gone shall be left out. One failing project shall not hide the others. One test holds a case per clause.
  Proof: src/main/forge/branches.test.ts a branch that cannot be compared
- **M86** «Poner al día» shall show on a card that lacks commits, is known not to clash and is neither «Claude trabaja» nor «Te necesita»; one press shall merge origin's default branch, as last fetched, into it in its folder, once, with git's own message, and that card be read again without a fetch. Main shall look at everything again and otherwise change nothing and answer: «Ese trabajo ya no está: actualiza.» when it is no longer a work of the list; «Esa carpeta está ahora en otra rama: {branch}.»; «Hay cambios sin confirmar en esa carpeta.»; «Hay una mezcla sin acabar en esa carpeta.» with fix `terminal`, left as it is; «Choca con {base}: que lo resuelva la IA.»; «El agente está con algo: espera a que acabe.» unless it is at rest, and while it merges what is said to the agent shall wait (W1541). A second press while one runs shall do nothing. If git's merge fails after that, then it shall be aborted and the card say «No he podido traer {base}: la carpeta está como estaba.» with git's words folded; if the abort fails too, «La mezcla se ha quedado a medias en esa carpeta.» with fix `terminal`. What is said shall stay on the card until the tab is refreshed or the button pressed again. One test holds a case per clause.
  Proof: src/main/forge/branches.test.ts main is brought in once and only when it can
  Proof: src/renderer/mr/branches.test.ts a branch is brought up to date
- **M87** «Que la IA lo resuelva» shall show on a card that clashes, whose folder is clean and whose agent is alive and at rest; one press shall send that agent, once, through `replyToAgent` and only if main still sees it at rest, a message in the person's language that names the base and up to 20 files that clash, and asks to merge it, keep what both sides wanted, pass the tests and not push. Then the card shall say «Enviado al agente» in place of the button until the agent's state is working or the tab is opened again after 60 s. If the agent has stopped, the card shall say «Su agente está parado: ábrelo para que lo resuelva.» and no button; if it cannot be sent, «No he podido escribir al agente.», with the button. One test holds a case per clause.
  Proof: src/main/forge/branches.test.ts the agent is asked to resolve
  Proof: src/renderer/mr/branches.test.ts the agent resolves
- **M88** Every card shall hold «Ir al trabajo», that opens Trabajo with it, last of its buttons, and before it «Ver su MR», that opens its page (M43), when it is «Tiene MR» or would be but for a state before it. The arrows of the tab list and Tab shall reach everything.
  Proof: src/renderer/mr/branches.test.ts the branches tab

## Approach

### Summary

`src/main/forge/branches.ts` reads the works, asks git and answers cards, with whether each agent is at rest; the window adds what the listing knows (M84's MR) and `Branches.tsx` draws them under a tab of `MrScreen`. Its functions join the ones `serveTalk` already receives, in the same object of `index.ts`, so that file gains no line.

### The approach

Per project: `defaultRef` once (it takes the runner: here one that adds `gitEnv()`). Per work, in parallel: `symbolic-ref`, `rev-list --left-right --count ref...HEAD`, `log -20 --format=%s ref..HEAD`, `status --porcelain`, `merge-tree --write-tree --name-only --no-messages HEAD ref` (0 clean, 1 clash with the files, anything else unknown), `agentState` and `atRest`. Merging: the checks again with `atRest` last, then `git merge --no-edit ref`; on failure `git merge --abort`.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| A graph of commits | the line of the sketch and a dozen cards say the same |
| Try the merge and undo it | touches files an editor or an agent may have open |
| Rebase | rewrites what is pushed, and the MR's comments lose their lines |

### Risks

| Risk | What catches it |
|---|---|
| The agent starts between the check and the merge | accepted and said in Prior decisions: `atRest` is read last, right before the merge |
| A fetch that asks for a password | `gitEnv()`, and M83's test reads the environment each git gets |
| A folder left half merged, even with a killed merge and its `index.lock` | the abort, tested with a hook that refuses the commit; when it fails, the card says so |

### Validation and rollback

Real git repos in the tests, as in `cleanup.test.ts`. A drive with four works in the real app. One revert; nothing is stored.

## Spec review

One cold reader, 2026-12-26, fifteen findings, all settled above: the wiring's line and the boundary (Summary, Boundary), limits and passwords (Constraints), the agent's rest instead of its state (Prior decisions, M86, M87), what a half-failed merge leaves (M86), a folder on another branch and an origin with no main (M85), where «Tiene MR» comes from and an older git (M84), tabs without a forge, their return and one fetch (M83), the two buttons (M88), and how long «Enviado» lasts (M87).

## Review findings

One cold reviewer, 2026-12-26, eight proofs run and green, nine findings, all fixed with their test:

1. blocks · rare · sticks: a merge that the person had left unfinished, with nothing to show in the state, was undone by ours failing. It is seen first and left alone.
2. should-fix · rare · sticks: words to the agent were not held while the merge ran. It runs inside `whileAtRest`.
3. should-fix · always · sticks: a refusal outlived «Actualizar», and was lost by looking at an MR. It lives with the reading, not in the card.
4. should-fix · sometimes · sticks: the button to solve was missing for an agent at rest that had ended with a question.
5. should-fix · sometimes · sticks: an alias of ssh hid a branch's MR. `ssh -G` says the host, without calling it.
6. should-fix · rare · sticks: a git that failed read as a clean folder.
7. should-fix · sometimes · sticks: an agent that worked and ended while an MR's page was open left its card old.
8. should-fix · rare · sticks: one broken folder left its whole project without origin.
9. nit · rare · self-heals: a slow reading put an older card over a newer one.

Found driving the app, before the review: a GitLab on a port of its own never matched its MR.

## Checklist

- [x] the branches and where they stand · Closes: M83, M84, M85, M88
  Evidence: whole unit project 1058 passed on main, then 151 of the forge and MR tests with the last cases; driven in the real app with real git and a GitLab of our own · Mutation: branches.ts 99.0% (387/391), Branches.tsx 98.5% (388/394), MrScreen.tsx 97.2% (69/71), talk.ts 100.0% (11/11); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] bring main in · waits on box 1 · Closes: M86
  Evidence: whole unit project 1058 passed on main, then 151 of the forge and MR tests with the last cases; driven in the real app with real git and a GitLab of our own · Mutation: branches.ts 99.0% (387/391), Branches.tsx 98.5% (388/394), MrScreen.tsx 97.2% (69/71), talk.ts 100.0% (11/11); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] the agent resolves · waits on box 1 · Closes: M87
  Evidence: whole unit project 1058 passed on main, then 151 of the forge and MR tests with the last cases; driven in the real app with real git and a GitLab of our own · Mutation: branches.ts 99.0% (387/391), Branches.tsx 98.5% (388/394), MrScreen.tsx 97.2% (69/71), talk.ts 100.0% (11/11); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
