# mr-create: an MR from a branch, written with the AI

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
- Q: may it push while the agent works? → A: yes: it touches no file. What goes up is the commit that the page showed, not whatever the branch holds by then; if the branch moved, it says so and reads it again (assumed)
- Q: and if that branch already has an open one? → A: nothing is sent and it says so, with a way to it (assumed)
- Q: does the text survive leaving the page? → A: only while Atril is open, one draft per work, in the window's memory (assumed)
- Q: who can review? → A: whoever the forge says can, found by name as one types; nobody is asked by default (assumed)

## Outcomes

From a branch that is ready to an MR with a title, a description somebody can judge and its reviewers, without leaving Atril nor writing it all by hand.

## Scope boundaries

In: creating one MR against origin's default branch, in the forge of `origin`. Out: other targets, forks, labels, milestones, editing one that exists, videos of proof (libretto-pr does that, and «Preparar la MR con su vídeo» stays where it is).

## Constraints

- Nothing goes to the forge's repository before «Crear MR». Two things leave the Mac earlier, each by a press or by typing: the changes to Claude with «Escribir con IA», and the letters of a name to the forge while looking for who reviews.
- What Claude reads is cut and travels by stdin; it has no tools.
- The token stays in main.

## Prior decisions

- The text is the person's once written: the AI's never replaces what they typed without a way back (M64's rule).
- The branch is pushed by git in its folder, to the same name, never with force, and no tag nor submodule with it.
- Creating is done once: before it, main asks the forge whether that branch already has an open one, and answers that one instead.
- Reviewers that the forge refuses do not undo the MR: it says so and gives the MR.

## Task breakdown

- the page and creating it
- written with the AI
- who reviews

## Verification criteria

- **M89** «Crear MR» shall show on a card of «Ramas» that can be compared, whose branch has commits of its own, when the listing is whole or says «Sin MR a la vista» and no MR of it is in sight (M84), first of its buttons and primary on «Lista para MR», else after the ones that put the branch right (M86, M87). It shall open a page «Crear MR» with «{branch} → {base}», «Título» (the commit's first line when there is only one, else the work's title), «Descripción» (the repo's template when it has one, by libretto's order of places, and never a file outside the repo a link leads to), «Como borrador» and «Crear MR», off while the title is blank or one is being created. «‹ Ramas» and Escape shall go back without asking: what was written, and only while Atril is open, shall be there on coming back, until it is created. Main shall answer what the page starts with, and the commit it was read at, only for a work of «Ramas» on its own branch, that is not the default one, with commits of its own. One test holds every clause.
  Proof: src/renderer/mr/create.test.ts the page of a new mr
  Proof: src/main/forge/newmr.test.ts what a new mr starts with
- **M90** Under «Antes de crearla» the page shall say, each with its mark, as read on opening it: from the work's QA «QA: fallan {n} de {m}», «QA: pasan {n} de {m}» or «Sin pruebas de QA»; «No choca con {base}», «Choca con {base}» or «No sé si choca con {base}»; «Todo confirmado» or «{n} archivos sin confirmar: no irán». None shall turn the button off. One test holds a case per line.
  Proof: src/renderer/mr/create.test.ts what is ready before creating it
- **M91** «Escribir con IA» shall ask Claude once, in the shared queue (M25), with 180 s, for a title of up to 72 characters and a description of up to 4 000, from the commits' messages (10 KB at most), the names of the files (5 KB) and the diff from where the branch left its base (60 KB), all marked as data, the template too, whose headings it keeps when there is one; if any of it cannot be read, Claude shall not be asked; the instruction shall ask for the commits' language and to claim no test nor check that is not in what it was given. The boxes shall be off while it writes. Then «Volver a lo mío» shall bring back what both boxes held at the press, and «Más corta» ask again for the same, with a description of up to 400. Without Claude, or with an answer out of shape, the page shall say why and leave the text as it was. One test holds a case per clause.
  Proof: src/main/forge/newmr.test.ts claude writes the title and the description
  Proof: src/renderer/mr/create.test.ts the ai writes and yours comes back
- **M92** «Crear MR» shall ask in M42's dialog «¿Crear la MR de {branch}?», «Se sube la rama y la ve todo el que tenga acceso.», «Crear MR», focus on «Cancelar». With the yes, main shall, once and only with `confirmed` true, for a work M89 allows: ask the forge for an open MR from that branch to any base, and with one send nothing and answer it; push the commit that the page was read at, and no tag nor submodule, to `origin` under the branch's name without force; and create it with title, description, base and draft (GitHub `draft: true`, GitLab `Draft: ` before the title). Then the listing shall be read again and the page of that MR open; if the listing does not have it yet, the page shall say «La MR está creada.» with «Abrir en {forge} ↗». With one that was there already, «Esa rama ya tiene una MR abierta: no se ha enviado nada.» and the same button. One test holds a case per clause and forge.
  Proof: src/main/forge/newmr.test.ts an mr is created once
  Proof: src/renderer/mr/create.test.ts creating asks first
- **M93** If there is no token for the forge of `origin`, or it is neither GitHub nor the GitLab connected, then the page shall say on opening «Conecta GitHub o GitLab en Ajustes» with its button, in place of «Crear MR», and «`origin` sube a otro sitio.» when that is why. Main shall answer, with nothing pushed: «La rama ha cambiado desde que la abriste: vuelve a mirarla.» when the branch is no longer at that commit; «`origin` sube a otro sitio.» when its address to push is another place; the forge's sentence (W150) when it cannot say whether there is an open one. If git does not push within 120 s or refuses, then «No he podido subir la rama.» with git's own words folded, and nothing created. If creating is refused, then W150's sentence and «La rama ya está subida.»; if its answer never comes or is not a refusal (a gateway that gave up), main shall ask once more for an open one of that branch and take it as created when it is there. What was written shall stay in every case. One test holds a case per clause.
  Proof: src/main/forge/newmr.test.ts what stops a new mr
  Proof: src/renderer/mr/create.test.ts creating asks first
- **M94** «Quién la revisa» shall find, from two characters on, up to 8 people who can review in that project (GitLab its members, those of its groups included, by name or user; GitHub its assignees, by user, from the first 100), leave out the person, and let several be added and taken off with mouse and keyboard; without any it shall say «Nadie la revisa todavía»; a search that fails shall say so under the box; nobody is added or taken off while Claude writes or the MR is being created. They shall be asked in the creation on GitLab and right after it on GitHub, also when the MR was found after an answer that never came; if the forge's answer does not name all of them, or asking fails, the MR stays and it shall say «La MR está creada, pero {names} no aparece como revisor.». One test holds a case per clause and forge.
  Proof: src/main/forge/newmr.test.ts who can review
  Proof: src/renderer/mr/create.test.ts reviewers are added and taken off

## Approach

### Summary

`src/main/forge/newmr.ts` (it goes from workspaces' `Governs:` to mr's, as `branches.ts` does) with `start`, `write`, `people` and `create`, served beside the branches; `NewMr.tsx` the page; Claude through the same runner and schema check as `suggest.ts`.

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
| Pushing what was not wanted | the refspec is the commit that was read and the branch's name; M92's test pushes to a real repository, with tags about, and reads what got there |
| Words in the commits that give orders to Claude | marked as data, no tools, and the person reads it before it goes |

### Validation and rollback

A bare repo as origin and a fake forge in the tests; a drive against our own GitLab. One revert.

## Spec review

One cold reader, 2026-12-26, fourteen points, all settled above: what the yes covers (the commit that was read), the default branch, one that exists already, an answer that never came, tags and submodules, what leaves the Mac, a reviewer the forge drops in silence, what Claude reads and how much, a QA with little run, an MR the listing does not have yet, the button's place, whose forge it is, the file's owner, and a test that could not fail.

## Review findings

One cold reader of the work, 2026-12-26, ten:

- who was picked while Claude wrote was lost · fixed
- an `origin` that pushes elsewhere was told as «not connected» · fixed
- the test of the push stayed green with a forced push of HEAD · fixed: the arguments, a commit that comes in between, and an origin that went another way
- an MR found after a lost answer said its reviewers were missing without looking (GitLab), or never asked them (GitHub) · fixed, both
- a gateway that gave up was taken as a refusal · fixed
- a template that is a link could bring any file of the Mac to the page · fixed
- the template was not marked as data · fixed
- Claude wrote about a branch that could not be read · fixed
- a refusal is not shown to who left the screen while it was being created · accepted (nit, rare, heals itself): what was written is kept, and a second press finds what is there

## Checklist

- [x] the page and creating it · Closes: M89, M90, M92, M93
  Evidence: whole unit project 1065 passed on main, then 163 of the forge and MR tests with the last cases; driven in the real app with a real push and a GitLab of our own · Mutation: act-helpers.ts 100.0% (7/7), act.ts 100.0% (34/34), branches.ts 100.0% (19/19), newmr.ts 98.9% (517/523), talk.ts 100.0% (2/2), Branches.tsx 100.0% (40/40), MrScreen.tsx 94.5% (52/55), NewMr.tsx 97.4% (338/347); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] written with the AI · waits on box 1 · Closes: M91
  Evidence: whole unit project 1065 passed on main, then 163 of the forge and MR tests with the last cases; driven in the real app with a real push and a GitLab of our own · Mutation: act-helpers.ts 100.0% (7/7), act.ts 100.0% (34/34), branches.ts 100.0% (19/19), newmr.ts 98.9% (517/523), talk.ts 100.0% (2/2), Branches.tsx 100.0% (40/40), MrScreen.tsx 94.5% (52/55), NewMr.tsx 97.4% (338/347); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] who reviews · waits on box 1 · Closes: M94
  Evidence: whole unit project 1065 passed on main, then 163 of the forge and MR tests with the last cases; driven in the real app with a real push and a GitLab of our own · Mutation: act-helpers.ts 100.0% (7/7), act.ts 100.0% (34/34), branches.ts 100.0% (19/19), newmr.ts 98.9% (517/523), talk.ts 100.0% (2/2), Branches.tsx 100.0% (40/40), MrScreen.tsx 94.5% (52/55), NewMr.tsx 97.4% (338/347); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
