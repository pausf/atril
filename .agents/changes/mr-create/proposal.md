# mr-create: an MR from a branch, written with the AI

Queued: after mr-branches
Targets: mr
Durable decisions: the four in Prior decisions

## The ask

«como se hace las MR» · «me gusta el boceto de la mr asi que tira hacia alante y desarrolla»

The approved sketch: from «Ramas», «Crear MR» opens a page: branch → base, title, description with «Escribir con IA» and «Más corta», «Como borrador», «Antes de crearla» with what is ready, «Quién la revisa», and «Crear MR».

## Decision log

### Session 2026-12-26
- Q: does it push? → A: yes, that branch and nothing else, without force; the button says so (assumed)
- Q: does what is missing in «Antes de crearla» stop it? → A: no, it informs; a clash or uncommitted changes neither (assumed)
- Q: what does the AI read? → A: the commits' messages, the list of files and the diff, cut; and the repo's own template when there is one (assumed)
- Q: who can review? → A: whoever the forge says can, found by name as one types; nobody is asked by default (assumed)

## Outcomes

From a branch that is ready to an MR with a title, a description somebody can judge and its reviewers, without leaving Atril nor writing it all by hand.

## Scope boundaries

In: creating one MR against origin's default branch, in the forge of `origin`. Out: other targets, forks, labels, milestones, editing one that exists, videos of proof (libretto-pr does that, and «Preparar la MR con su vídeo» stays where it is).

## Constraints

- Nothing leaves the Mac before «Crear MR». Claude writes only when asked.
- What Claude reads is cut and travels by stdin; it has no tools.
- The token stays in main.

## Prior decisions

- The text is the person's once written: the AI's never replaces what they typed without a way back (M64's rule).
- The branch is pushed by git in its folder, to the same name, with `-u` and never with force.
- Creating is done once: before it, main asks the forge whether that branch already has an open one, and answers that one instead.
- Reviewers that the forge refuses do not undo the MR: it says so and gives the MR.

## Task breakdown

- the page and creating it
- written with the AI
- who reviews

## Verification criteria

- **M89** «Crear MR» shall show on a card of «Ramas» (M83) whose branch has commits of its own and no MR, first when it is «Lista para MR». It shall open a page «Crear MR» with «{branch} → {base}», «Título» (filled with the commit's first line when there is only one, else with the work's title), «Descripción» (filled with the repo's template when it has one, by libretto's order of places), «Como borrador» and «Crear MR», off while the title is empty. «‹ Ramas» and Escape shall go back, asking first when something was typed. One test holds every clause.
  Proof: src/renderer/mr/create.test.ts the page of a new mr
  Proof: src/main/forge/newmr.test.ts what a new mr starts with
- **M90** Under «Antes de crearla» the page shall say, each with its mark: «Las pruebas pasan» or «Hay pruebas en rojo» or «Sin pruebas de QA» from the work's QA, «No choca con {base}» or «Choca con {base}», «Todo confirmado» or «{n} archivos sin confirmar: no irán», and «La revisa {names}» or «Nadie la revisa todavía». None shall turn the button off. One test holds a case per line.
  Proof: src/renderer/mr/create.test.ts what is ready before creating it
- **M91** «Escribir con IA» shall ask Claude once, in the shared queue (M25), for a title of up to 72 characters and a description, from the commits, the names of the files and the diff cut to 60 KB, all marked as data, in the language of the commits and with the template's headings when there is one; it shall claim no test nor check that is not in what it was given. What was typed shall come back with «Volver a lo mío». «Más corta» shall show after it and ask for the same in up to 400 characters. Without Claude, or with an answer out of shape, the page shall say why and leave the text as it was. One test holds a case per clause.
  Proof: src/main/forge/newmr.test.ts claude writes the title and the description
  Proof: src/renderer/mr/create.test.ts the ai writes and yours comes back
- **M92** «Crear MR» shall ask in M42's dialog «¿Crear la MR de {branch}?», «Se sube la rama y la ve todo el que tenga acceso.», «Crear MR», focus on «Cancelar». With the yes, main shall, once and only with `confirmed` true, for a card still listed: ask the forge for an open MR of that branch and answer it if there is one; push the branch with git, to `origin`, under its own name, without force; create it with title, description, base and draft (GitHub `draft: true`, GitLab `Draft: ` before the title). Then the page of that MR shall open, the listing read again. One test holds a case per clause and forge.
  Proof: src/main/forge/newmr.test.ts an mr is created once
  Proof: src/renderer/mr/create.test.ts creating asks first
- **M93** If there is no token for the forge of `origin`, or it is neither GitHub nor the GitLab connected, then the page shall say «Conecta GitHub o GitLab en Ajustes» with its button and push nothing; if the push is refused, «No he podido subir la rama.» with git's own words folded, and nothing is created; if the forge refuses, W150's sentence and «La rama ya está subida.»; what was written shall stay in every case. One test holds a case per clause.
  Proof: src/main/forge/newmr.test.ts what stops a new mr
  Proof: src/renderer/mr/create.test.ts creating asks first
- **M94** «Quién la revisa» shall find, from two characters on, up to 8 people who can review in that project (GitLab its members, GitHub its assignees), leave out the person, and let several be added and taken off with mouse and keyboard; they shall be asked with the MR on GitLab and right after it on GitHub. If asking them fails, the MR stays and its page says «La MR está creada, pero no he podido pedir la revisión a {names}.». One test holds a case per clause and forge.
  Proof: src/main/forge/newmr.test.ts who can review
  Proof: src/renderer/mr/create.test.ts reviewers are added and taken off

## Approach

### Summary

`src/main/forge/newmr.ts` with `start`, `write`, `people` and `create`, served beside the branches; `NewMr.tsx` the page; Claude through the same runner and schema check as `suggest.ts`.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| `gh pr create` and `glab mr create` | two programs to install and sign in; Atril already has the token |
| Let the agent open it (`/libretto-pr`) | stays, for the one with videos; this one is for a small branch, at once and at little cost |
| Refuse with something red | the person may want the MR precisely to show it |

### Risks

| Risk | What catches it |
|---|---|
| Two MRs for one branch | the forge asked first, the button off, one at a time; M92's test |
| Pushing what was not wanted | the refspec names the branch on both sides, no force; M92's test reads the arguments |
| Words in the commits that give orders to Claude | marked as data, no tools, and the person reads it before it goes |

### Validation and rollback

A bare repo as origin and a fake forge in the tests; a drive against our own GitLab. One revert.

## Checklist

- [ ] the page and creating it · Closes: M89, M90, M92, M93
- [ ] written with the AI · waits on box 1 · Closes: M91
- [ ] who reviews · waits on box 1 · Closes: M94
