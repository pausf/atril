# plain-errors-rest

Tracker: none (the 11 Nov error audit, `bocetos/hallazgos.md` «Auditoría de errores», items 6, 7, 9 and 10)
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## Ask

Pau's brief: the remaining raw errors from the 11 Nov error audit. Every error must be a `Problem` (what happened, what you can't do because of it, one fixing button, the raw code or stderr only under a folded «See detail»), like the rest of the app already does (plain-errors / ws-errors, `net-problem.ts`):

- A10: `src/main/libretto.ts` returns raw `commit.stderr.trim()` when queuing or starting an idea.
- A6: raw `String(e)` in `Skills.tsx`, `SkillNewDialog.tsx`, `StartDialog.tsx`, `OwnTaskDialog.tsx`, `App.tsx`; re-check the Libretto and Repos screens.
- A7: `status.ts`: the «that work is no longer there» refusal has no «Reopen»; give it one that reopens the work through the existing reopen path (W141–W143).
- A9: Ajustes: a rejected token has no link to the forge's or Jira's token page; «Keychain not available» has no button.

## Reading

A **bug** across already-built screens: the error rule in `CLAUDE.md` (and W130–W159's pattern) is broken in the places the audit listed. Observed by reading the code on `origin/main` (addc169):

- `libretto.ts` `queueIdea`, `startQueued`'s `prepare`, `editIdea`, `dropIdea` (and `ideaToJira` through it) answer git's stderr as the sentence.
- IPC rejections (Electron's «Error invoking remote method '…': Error: …») reach the screen as the sentence in `StartDialog` (repos list, submit), `OwnTaskDialog` (same two), `App.tsx` (the quick start from Tareas, the doctor), `SkillNewDialog` (create), `Libretto.tsx` (state, queue, row actions), `Repos.tsx` (list, add from the picker, add by path) and `Ajustes.tsx` (Jira status, Jira save).
- `Skills.tsx` ~144/~169 already show a `Problem` with its own sentence and the rejection only in the detail (K8, K17): nothing to do there. `SkillDetail`, `HarnessCard`, `Refine` and `Notifications` do the same.
- A gone reply («No se pudo enviar: ese trabajo ya no está») shows a `Problem` whose only button is «Volver a intentar», which can never work.
- Ajustes: a Jira token answered non-2xx shows «Jira ha rechazado el token ({status})» with the number in the sentence and no button; a forge 401/403 shows W150's sentence but no way to the token page (S34 said no button); a Keychain that is not available shows a sentence and nothing to press.

## Decision log

### Session 2026-12-09

- Q: Where do the new criteria live? → A: W652–W664 keep W ids (Pau's brief), each in the capability that governs its code: W652, W653, W659, W660, W661 in `workspaces` (this file); W654, W655 in `spec-work-inbox.md`; W656 in `spec-skills.md`; W657, W658, W662, W663, W664 plus amended S20 and S34 in `spec-settings.md` (assumed, after the cold review).
- Q: What does an IPC rejection say? → A: a sentence of the place's own («No he podido …»), what it stops, «Volver a intentar» repeating the same call, and the rejection's text, with Electron's «Error invoking remote method '<channel>': » and a leading «Error: » removed, folded under «Ver detalle». That is K8/K17's and M51's shape (assumed).
- Q: The «Nueva skill» dialog: main throws plain sentences («Ya hay una skill con ese nombre.») and raw ones (a filesystem error) alike; which shows? → A: the dialog's own sentence, «No he podido crear la skill.», and main's words in the detail; telling the two apart needs main to mark its sentences, which is out (assumed). Ceiling: a name clash now needs one click on «Ver detalle» to read why.
- Q: A git failure in Libretto: which button? → A: «Abrir en Terminal» at the repo (`workspaces.terminal({ repoId })`), as W131/W132 do for git in a workspace (assumed). `gitBroken` (git missing) is not split out here: the Terminal shows it.
- Q: How does «Volver a abrir» reach a gone reply? → A: main marks the gone answer `fix: 'reopen'` (`answerAgent`, `composeAgent`, `pauseAgent`, `resumeAgent`); the card and the composer show «Volver a abrir», which calls `workspaces.reopen(id, false)` (W141) and then `NavigationContext.openWorkspace(id)` (re-lists and selects it, so the terminal attaches as after W143's button); a W142 refusal replaces the problem with its own sentence and detail (assumed). The text in the composer stays.
- Q: The rejected token's button? → A: the button the row's step 1 already has («Crear token en Atlassian / GitHub / GitLab»), repeated under the error, for a 401 or a 403 (the token is wrong or lacks scopes) on Jira, GitHub and GitLab (assumed). Other statuses keep no button: «Guardar y comprobar» is the retry (S34).
- Q: Jira's non-2xx sentence? → A: W150's sentence for Jira plus «No se ha guardado.», `HTTP <n>` in the detail, the same as S34 does for forges; the number leaves the sentence (assumed).
- Q: Keychain not available: which button? → A: «Abrir Acceso a Llaveros», which opens macOS's Keychain Access (`open -b com.apple.keychainaccess`) through a new `settings.openKeychain` IPC; after unlocking it the person presses «Guardar y comprobar» again (assumed).
- Q: The doctor that could not check: which button? → A: «Volver a comprobar», which runs the doctor again; the row's sentence is «No he podido comprobar tus herramientas.» and the rejection goes to the detail (assumed).
- Q: The quick start from Tareas (one click, no dialog) rejected: where does it show? → A: in Tareas where `startError` shows today, now as a `Problem` with «Volver a intentar» that starts the same task again; main's own refusals there keep their current plain notice (assumed).

## Outcomes

- No screen named in the audit shows git's stderr or Electron's «Error invoking remote method» as its sentence: each says what happened in plain words, what that stops, offers one button that fixes it, and folds the raw words under «Ver detalle».
- A failed git step in Libretto offers «Abrir en Terminal» at the repo.
- A reply that could not reach a gone agent offers «Volver a abrir», which reopens it the way the stopped bar does.
- A token Jira, GitHub or GitLab rejects offers the page where a new one is made; a Keychain that is not available offers to open Keychain Access.

## Scope boundaries

**In:** `src/main/libretto.ts`, `src/main/workspaces.ts` (`openWorktree`'s `prepare` may answer a refusal), `src/main/status.ts`, `src/main/credentials/check.ts`, `src/main/credentials/forge.ts`, `src/main/credentials/store.ts`, `src/main/credentials/jira.ts`, `src/main/index.ts` (the `openKeychain` IPC), `src/preload/api.ts`, `src/preload/index.ts`, `src/preload/i18n-es.ts`, `src/renderer/components/Problem.tsx` (the `rejection` helper), `src/renderer/libretto/Libretto.tsx`, `src/renderer/inbox/StartDialog.tsx`, `src/renderer/inbox/OwnTaskDialog.tsx`, `src/renderer/inbox/Inbox.tsx`, `src/renderer/App.tsx`, `src/renderer/components/DoctorChip.tsx`, `src/renderer/components/TopBar.tsx`, `src/renderer/skills/SkillNewDialog.tsx`, `src/renderer/settings/Repos.tsx`, `src/renderer/settings/Ajustes.tsx`, `src/renderer/settings/Connection.tsx`, `src/renderer/settings/Forges.tsx`, `src/renderer/components/Composer.tsx`, `src/renderer/components/AgentCard.tsx`, `src/renderer/mockApi.ts`, and their tests.

**Out:** audit items 1–5 and 8 (other changes); `Skills.tsx`, `SkillDetail.tsx`, `HarnessCard.tsx`, `Refine.tsx`, `Notifications.tsx` (already a `Problem` with the rejection in the detail); the FlowPanel's «Dividir en MRs encadenadas» gone reply (keeps «Volver a intentar»); main's plain refusals that already have no raw words (e.g. «Esa idea no existe»), which keep their current place; telling main's plain sentences apart from raw ones in a rejection; `gitBroken` in Libretto; Mac notification replies (`fromAnswer`, N3), `qa-report` and lenses, which use `replyGone` as a string and stay as they are.

## Constraints

- Texts through `t()`/`useT()`, English key, Spanish in `src/preload/i18n-es.ts`; colours only as tokens.
- The detail never holds a token: rejections and stderr come from git or IPC, never from a request carrying the token (S3).
- `fromAnswer` compares `r.error === replyGone()`: the gone answer keeps that exact `error` and only adds `fix`.
- `openWorktree` already undoes the folder and the branch when `prepare` refuses (W102): that stays; only the shape of what it answers changes.
- Electron serialises an IPC rejection as an `Error` whose `message` starts «Error invoking remote method '<channel>': »; jsdom tests have no Electron, so they reject with that text by hand.

- (2026-12-09, work-reviewer) The doctor's problem had no «what it stops»: it now says «No sé qué herramientas te faltan.»; a reopen refusal says W143's consequence, not the reply's.

## Prior decisions

- 2026-12-09, Pau's brief: every error is a `Problem`; reopen through the existing reopen path (W141–W143); ids are the next free W range.
- 2026-12-09: IPC rejections read as the place's own sentence plus the rejection's text in the detail, prefix removed, with «Volver a intentar» (assumed).
- 2026-12-09: git failures in Libretto carry `fix: 'terminal'` (assumed).
- 2026-12-09: a gone reply carries `fix: 'reopen'`; the card and composer reopen with `workspaces.reopen(id, false)` then `openWorkspace(id)` (assumed).
- 2026-12-09: 401/403 on Jira, GitHub or GitLab carry `fix: 'token'`; Keychain not available carries `fix: 'keychain'` and opens Keychain Access (assumed). S34 is amended.

## Task breakdown

- Tests first, red: libretto (main), status (main), credentials (main), and each renderer place.
- Main: libretto refusals, `prepare` refusal, `gone` with `fix`, Jira status sentence, `fix: 'token'`/`'keychain'`, `openKeychain`.
- Renderer: `rejection`, each place's `Problem`, «Volver a abrir», the token and Keychain buttons.
- Texts and Spanish.

## Verification criteria

- **W652** If a `git` step fails while queueing, starting, editing or dropping a Libretto idea (or dropping it after sending it to Jira), then `libretto.ts` shall undo what it does today and answer, instead of git's words, «git no ha podido poner la idea en la cola.» (queue), «git no ha podido marcar la idea como empezada.» (start), «git no ha podido guardar el cambio de la idea.» (edit) or «git no ha podido quitar la idea de la cola.» (drop, and to Jira next to the issue's `key`), with git's stderr trimmed as `detail` and `fix: 'terminal'`; starting answers that through `openWorktree`, which still undoes its folder and branch (W102). Ceiling: one test holds a case per action.
  Proof: src/main/libretto.test.ts a failed git step in Libretto says what it could not do and folds git's words
- **W653** When the Libretto screen gets a refusal with `fix` (W652, or a W131-style refusal from starting), it shall show it as a `Problem` — below the box for a queue, under the idea's row for its actions — with «La idea no está en la cola.» (queue), «No he creado el trabajo.» (start) or «La idea sigue como estaba.» (edit, drop, to Jira), the fix's button (`terminal` opens Terminal at the repo, `settings` and `git` as W159; any other fix shows no button) and the detail folded; if its IPC call rejects, it shall show «No he podido leer el Libretto de este repo.» / «No puedo enseñarte su cola.», «No he podido poner la idea en la cola.» / «Tu texto sigue en el cuadro.», or «No he podido hacer eso con la idea.» / «La idea sigue como estaba.», with «Volver a intentar» that repeats the same call and the rejection as W654 folds it. Ceiling: one test holds a case per clause.
  Proof: src/renderer/libretto.test.ts libretto errors are problems with their fix
- **W659** If the doctor's call rejects, then the tools list shall show the `doctor` row as a `Problem` «No he podido comprobar tus herramientas.» / «No sé qué herramientas te faltan.» with «Volver a comprobar», which runs the doctor again, and the rejection folded as W654.
  Proof: src/renderer/doctor.test.ts a doctor that could not check offers to check again
- **W660** When answering a card, composing, pausing or resuming finds the workspace's agent gone, or its pane refuses the keys, then main shall answer «No se pudo enviar: ese trabajo ya no está» (unchanged, so N3 still reads it as gone) with `fix: 'reopen'`; its other refusals carry no `fix`. Ceiling: one test holds a case per call.
  Proof: src/main/status.test.ts a reply to a gone agent offers to reopen it
- **W661** When a card answer or the composer gets `fix: 'reopen'`, its `Problem` shall offer «Volver a abrir» instead of «Volver a intentar»; pressing it shall reopen the workspace as W141 (`workspaces.reopen(id, false)`), then re-list and select it, and on a W142 refusal show that refusal's sentence, W143's «Su agente no sigue hasta que lo vuelvas a abrir.», its detail and its own fix button (`forget`, `terminal`, as W143 does after W135) in its place; the composer keeps its text. Ceiling: one test per place holds both paths.
  Proof: src/renderer/components/composer.test.tsx a gone reply offers to reopen
  Proof: src/renderer/components/agentcard.test.tsx a gone answer offers to reopen
## Approach

### Summary

Main answers refusals with `{ error, detail, fix }` where it answered raw words (Libretto git steps, Jira status) or a button was missing (gone reply, rejected token, Keychain). The window gets one helper, `rejection(e)`, and each place named in the audit turns an IPC rejection into a `Problem` with its own sentence, «Volver a intentar» and the rejection folded.

### Technical context

Electron + TypeScript + React 19, vitest (jsdom for the window over `mockApi`; main tests on real git in temp folders and their own tmux socket). `Problem` (`components/Problem.tsx`) already takes `what`, `cant`, `fix`, `onFix`, `detail`; `fixLabel`/`sharedFix` map `WorkFix`. `openWorktree(input, run, prepare)` undoes and answers `{ error: prepared }` when `prepare` returns a string.

### The approach

- **Libretto (main).** A `gitFailed(error, r)` → `{ error, detail: r.stderr.trim(), fix: 'terminal' }` per action; `queueIdea`/`IdeaResult` widen to `{ error; detail?; fix? }`; `prepare` may return a `WorkRefusal`, which `openWorktree` answers as is after `undo`; `ideaToJira` spreads `dropped`'s `detail`/`fix` next to `key`.
- **Libretto (window).** `queueError`, `rowError` and `loadError` hold `{ error, detail?, fix?, retry? }`; one `Problem` per place; `terminal` → `workspaces.terminal({ repoId })`.
- **Rejections.** `rejection(e)` in `Problem.tsx`: `String(e instanceof Error ? e.message : e)` with `/^Error invoking remote method '[^']*': /` and `/^Error: /` removed. Each listed place keeps a `failed` state `{ what, detail, retry }` and renders `Problem`.
- **Gone reply.** `status.ts` `gone = () => ({ error: replyGone(), fix: 'reopen' as const })` in the four calls; `QuickAnswer` widens. `Composer` and `AgentCard` show «Volver a abrir» when `fix === 'reopen'`, call `workspaces.reopen(id, false)`, then `openWorkspace(id)` from `NavigationContext`; a refusal becomes the problem.
- **Ajustes.** `check.ts` non-2xx → `notSaved(netProblem('Jira', …))` like forges, `fix: 'token'` on 401/403 in both; `store.saveSecret` adds `fix: 'keychain'`; `index.ts` registers `atril:settings:openKeychain` running `open -b com.apple.keychainaccess`. `ConnectSteps` takes `fix` and renders the button.
- **Doctor.** `ToolReport.detail?`; `App` sets the doctor row with the sentence and `rejection(err)`; `TopBar`/`DoctorChip` take `onRecheck` and draw that row as a `Problem`.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Strip the prefix and show main's thrown message as the sentence | Main also throws raw Node errors (EACCES …); the screen could not tell them apart. |
| A `fix: 'retry'` from main for rejections | A rejection never reaches main's answer; only the window sees it. |
| Reopen inside main when a reply finds the agent gone | Starts an agent the person did not ask for; W141 is a button. |
| Open the Keychain's own settings pane (`x-apple.systempreferences:`) | There is no pane for the login keychain; Keychain Access is where it is unlocked. |

### Risks

| Risk | What catches it |
|---|---|
| `fromAnswer` stops seeing a gone reply | W660 keeps the same `error`; `notify.test.ts` still runs. |
| An existing test asserts the old raw strings (`{ error: 'boom' }`) | They are updated to W652's sentences, not weakened: the detail keeps `boom`. |
| `open -b com.apple.keychainaccess` fails on a future macOS | Not verified on the real app; named in the PR. |

### Validation and rollback

One test per criterion (named in `Proof:`), each watched red before the code. W662's forge half and W663 extend existing tests (`forge.test.ts` a forge check failure…, `store.test.ts` refuses to save…) with the new `fix` field, and those extended cases were run red before the code; no assertion was dropped. Gates: `pnpm -s typecheck`, `pnpm -s lint`, `pnpm -s test`. Rollback is reverting the commits: no stored data changes shape.

### Complexity deliberately kept

- One `rejection` helper rather than a wrapper around `window.atril`: each place needs its own sentence anyway.
- A `failed` state per place instead of a shared hook: the retries differ (list, submit, create).

## Checklist

- [x] main and preload: Libretto git refusals and the `prepare` refusal (W652); gone reply with `fix: 'reopen'` (W660); Jira sentence and `fix: 'token'` (W662); `fix: 'keychain'`, `openKeychain` in `index.ts`, `api.ts` and `preload/index.ts` (W663); tests first, red · Closes: W652, W660, W662, W663, S20, S34
- [x] window: `rejection`; Libretto (W653); dialogs (W654); quick start (W655); new skill (W656); Repos (W657); Jira row (W658); doctor (W659); «Volver a abrir» (W661); token and Keychain buttons (W664); Spanish texts; tests first, red · waits on box 1 · Closes: W653, W654, W655, W656, W657, W658, W659, W661, W664
