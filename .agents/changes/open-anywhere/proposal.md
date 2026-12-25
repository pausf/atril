# open-anywhere

Tracker: none
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> cosas a mejorar la barra lateral donde esta lo agente deberia ser separada por workscape , agents etc... no solo se puede abrir proyecto creando tarea si no que se puede abrir por carpeta loca, github , gitlab lo que sea y puede havlar desde alli y crear tareas de alli […]. aparte de esto no em gusta que todo sea en la terminal si son que la ocnversacion sea en un chat […]

## The reading

«Open project»: a folder of this Mac, a repo picked from GitHub or GitLab, or a pasted URL, cloned in the background.
Talking to a project with no task, and turning that talk into one, is the change after this: `project-talk`.

## Decision log

### Session 2026-12-24

- Q: one change or two? → A: two: opening is useful by itself; talking without a task needs another kind of work (assumed)
- Q: what does the folder tab offer? → A: the git folders beside the projects there already are, the last used first; there is no list of recent ones to read (assumed)
- Q: where does a clone go? → A: beside most of the projects, or `~/Projects` when there is none, said before it starts and changeable (assumed)
- Q: SSH or HTTPS? → A: both, one after the other: from a forge's list SSH first; a pasted URL, as it was pasted first. The person's own git is what signs in; Atril's token never reaches a command (assumed)
- Q: and while it clones? → A: the dialog closes; a chip in the top bar, which is on every screen, says so, and says if it failed (assumed)
- Q: a refused address, where does it show? → A: in the dialog, which stays open: nothing has started (assumed)
- Q: a clone cut halfway? → A: git clones into a hidden folder of Atril's beside the destination, moved to its name only when it is whole (assumed)
- Q: cloned but not added? → A: the folder stays, it is the person's repo now, and trying again adds it (assumed)
- Q: opened from a task with no project? → A: the task goes to it when the clone ends; if it fails, trying again keeps that (assumed)
- Q: several clones at once? → A: one chip each; a failure stays until it is tried again or closed (assumed)
- Q: which approach (the fork)? → A: `git clone` with the person's own git. Lost: `gh`/`glab`, one more tool to install and sign in; downloading with the API's token, which would leave a credential in the repo's remote (assumed)

## Outcomes

I press «Abrir proyecto» and choose: a folder, one of my GitHub or GitLab repos, or a URL I paste. The repo I choose
clones while I do something else, and shows in the sidebar when it is ready. If I already have it, it opens that one.

## Scope boundaries

In: the four ways, the folder where it goes, the chip, the errors with their way out.
Out: searching a forge beyond its 100 latest repos (the URL is for those); cancelling a clone; submodules, LFS and partial
clones; other forges' lists (their URL works); the talk without a task (`project-talk`).

## Constraints

- No credential in a command, its environment or a remote (W51). An `https://` address with a user, password or not, is refused: it may be a token.
- What the window sends is checked in main: the URL's shape, the folder's origin (chosen in the picker, or the one main proposed).
- Nothing there already is overwritten.

## Prior decisions

- **A pasted URL is cut to its repo** (2026-12-24): after two names on github.com, and before `/-/` on any other host, as every GitLab writes its pages; any other path is whole.
- **The same repo is not cloned twice** (2026-12-24): a registered repo whose `origin` is the same host and path is opened instead, whatever its protocol.
- **A forge's list is its 100 latest** (2026-12-24, assumed): one request. Ceiling: with more, the URL; a search per keystroke if it is missed.

## Task breakdown

- open a folder nearby, a pasted URL or a repo of a forge from one dialog

## Verification criteria

- **W1543** When the window asks where projects can come from, main shall answer with the folders beside the registered repos that hold a `.git` folder and are not registered, the last touched first and 100 at most, and with the folder where a clone goes: the one that holds most registered repos, or `~/Projects` with none. Ceiling: one test holds a case per clause.
  Proof: src/main/open-project.test.ts the folders beside the projects are offered
- **W1544** When the window asks for a forge's repos, main shall answer with the name, the date of the last change and the HTTPS and SSH addresses of the 100 latest the person is a member of there, in one request with the token only in its headers and no redirect followed; without a token, that it is not connected; when it fails, W150's sentence, its detail and its fix.
  Proof: src/main/open-project.test.ts the repos of a forge are listed
- **W1545** When the window asks about an address or to clone it, main shall take `https://`, `ssh://` and `git@host:path` ones, cut to their repo, and answer its name; and refuse any other, an `https://` one with a user, one with a password, one whose user, host or path is more than plain names (it ends in a command to paste), and to clone into a folder that was neither picked nor proposed since Atril opened, before running anything; with none, the proposed one. Ceiling: one test holds a case per clause.
  Proof: src/main/open-project.test.ts only the address of a repo is cloned
- **W1546** When the address is taken, main shall answer with the registered repo that has the same origin, or with the folder of that name in the chosen one, once registered, if it has the same origin; and otherwise clone with the first address and, if it fails, with the other protocol's, take that name only once whole, making the chosen folder when it is not there, and register it; asked twice at once, clone once; and two repos wanting one folder, one after the other. The address goes to git as it was pasted. Ceiling: one test holds a case per clause.
  Proof: src/main/open-project.test.ts a repo is cloned once and opened
  Proof: src/main/open-project.test.ts clones at once do not mix
- **W1547** If the folder of that name is anything else, both addresses fail, git does not work, or the disk refuses, then main shall answer what happened, git's words as detail and the command to do it by hand, and leave the folder and the list of repos as they were; if it cloned but could not add it, say so and leave the clone. Ceiling: one test holds a case per clause.
  Proof: src/main/open-project.test.ts a clone that fails leaves nothing behind
- **W1548** «Abrir proyecto» shall have the tabs «Carpeta», «GitHub», «GitLab» and «Pegar URL», moved with the arrows. «Carpeta» is what W1458 shows with W1543's folders under its field, filtered by what is typed, each adding itself. A forge's tab shows its repos filtered by a search field, «Conecta {forge} en Ajustes» with its button when it is not connected, W1544's failure as a `Problem`, and when nothing matches a button to «Pegar URL». The last three say the folder where it will be cloned, with «Cambiar…». Ceiling: one test holds a case per clause.
  Proof: src/renderer/openproject.test.tsx a project is opened from four places
- **W1549** When a repo is chosen or a URL sent, the dialog shall show W1545's refusal and stay, or close and the top bar show, on every screen and one per clone, «Clonando {name}…», the repo's own name with the whole one as its title, until main answers; then, without taking the focus or the screen, the sidebar shall list the project's group unfolded, the task it was opened from go to it, and the bar show for 10 s «{name} está listo», which goes to its group; and if it failed, «No se ha podido clonar {name}», which opens the dialog with a `Problem` holding W1547's answer, «Volver a intentar» and «Cerrar aviso». Ceiling: one test holds a case per clause.
  Proof: src/renderer/openproject.test.tsx a clone goes on in the background

## Approach

### Summary

`src/main/open-project.ts` answers three questions of the window (`atril:open:places`, `atril:open:repos`, `atril:open:clone`).
The clone is one long answer: the window holds its promise in `App`, so there is no state to keep in main but the clones
under way, by folder, so that two presses are one clone.

### Technical context

TypeScript, vitest; the tests that run git go in `SLOW`. `forge/create.ts` lends its environment for git and the registration.
Window: `components/OpenProject.tsx`, `settings/AddRepo.tsx` (takes the folders), `App.tsx`, the top bar. About ten files.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| `gh repo clone` / `glab repo clone` | another tool and another sign-in |
| Cloning with the API token in the address | the token stays in `.git/config` |
| A clone's state kept in main and pushed | the promise already says it; the window only reloads in development |

### Risks

| Risk | What catches it |
|---|---|
| A clone that never ends | git's low-speed limits, set here, and SSH's keep-alive end it |
| Atril quits in the middle of one | the hidden folder is never taken for a repo; the next try starts again |
| An address read as an option of git | the shape is checked, and `--` goes before it |
| HTTPS asks for a password | `GIT_TERMINAL_PROMPT=0`; it fails and the other protocol is tried |

### Validation and rollback

`pnpm check`, mutation, and the real app with local repos behind `insteadOf`. One revert; what was cloned stays as folders.

### Complexity deliberately kept

Two addresses tried: most people have only one of the two signed in, and the error of the wrong one tells them nothing.

## Review findings

A cold reviewer, 2026-12-24. All fixed, each with its test red first.

1. Two repos of one name cloned at once: the second got the first one's project.
2. Two clones ending together could lose one from `repos.json`.
3. An origin with a user was not recognised as the same repo.
4. A retry was refused once another folder had been picked.
5. `git@host:path` was sent as a URL, which starts at the root and not at the home; `.git` was always added.
6. A disk error reached the window raw.
7. An apostrophe in the folder broke the command to paste.
8. A broken git was told as «not this repo» when the folder existed.

Its two questions: `.git` is no longer added; the person's `core.sshCommand` is now kept.

Seen afterwards, on 25 Dec, closing the mutants: an address with `$(…)` in its user or host was taken, and went as it was into the command
the person is given to paste. Refused now. And creating a repo from the window, moved here from `index.ts`, had no test: it has.

## Checklist

- [x] a folder nearby, a pasted URL or a repo of a forge opens as a project · Closes: W1543, W1544, W1545, W1546, W1547, W1548, W1549
  Evidence: red first, then green; driven in the real app at 1240 and 900 px, both themes, cloning real repos; cold review, 8 findings fixed · Mutation: open-project.ts 98.6 %, OpenProject.tsx 98.3 %, Cloning.tsx 98.1 %, create.ts 96.5 %, App.tsx 94.7 %, AddRepo.tsx and guards.ts 100 %, each survivor in the allowlist; repos.ts 62.5 % (three arrows made on load, broken by hand and red); wiring in index.ts and preload 0 %, no unit test
