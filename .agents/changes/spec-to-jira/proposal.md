# spec-to-jira

Tracker: none
Targets: flow-status
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> los puntos que em gusta, se olvida del plan y pasa a la spec, la spec se sube en el jira por ejemplo si cal, luego la tarea de puee romper en diferente branch y worktrees y escribirlo ene l jira tb la separcion de tareas

## Reading

After the stop before code (W870) is answered yes, a work started from a Jira task posts its contract to that task: the EARS criteria and the checklist, as one comment Atril updates in place (never one per edit). Only when the work came from Jira; a local idea has nowhere to post. Atril already writes to Jira (`libretto.ts` creates issues, `jira/start.ts` transitions), so this reuses the same credentials and error shapes. From BettaTech's «Software Factory» video (19 Dec).

## Decision log

### Session 2026-12-22
- Q: does it post by itself when the stop before code is approved? → A: no: the person presses a button. Other people read the task, so what is written there leaves when the person says so (assumed; if wrong, call the same function from the approval)
- Q: how is the comment found again? → A: its id is kept in the work's record, with the change it is for (assumed). Rejected: looking for it among the task's comments: more requests, and a guess
- Q: what goes in it? → A: the criteria without their `Proof:` lines, and the checklist: the task's readers do not open the repo's tests (assumed)
- Q: in which language? → A: the window's, like «Copiar informe»; the criteria go as written (assumed)
- Q: only after the stop before code is approved? → A: no: from the moment the change has criteria; the button is the approval to publish (assumed)
- Q: where is the button? → A: on the panel's «Cambio:» line, beside «Copiar informe», naming the task (assumed)

## Outcomes

- From a work started on a Jira task, one press leaves its contract as a comment on that task; pressing again after an edit updates that same comment.
- A work with no task has no button.
- When it cannot be published, the person reads why and has one button that fixes it, where a button can.

## Scope boundaries

**In:** `src/main/flow/tojira.ts` (new), the criteria reader in `src/main/flow/report.ts`, the work's record and the flow API in `src/preload/`, one IPC handler, `src/renderer/flow/FlowPanel.tsx`, Spanish texts, the user map, and work-inbox's scope line that still says Atril never creates or comments on issues.
**Out (named):** posting by itself; creating or splitting tasks (`split-po-task`); the task's description or status; reading comments back; a link to the comment; the palette.

## Constraints

- The token stays in main; no error or answer carries it.
- `src/main/index.ts` may not pass 1106 lines (it has 1103).
- Jira Cloud's API (read 22 Dec in Atlassian's OpenAPI file): `POST /rest/api/3/issue/{key}/comment` answers 201 with the comment's `id`; `PUT …/comment/{id}` answers 200, and 404 when the comment or the task is not there. In its document format a text node may not be empty and a list needs an item.

## Prior decisions

- (2026-12-22, spec-to-jira) Atril writes the contract to Jira only when the person presses the button (assumed).
- (2026-12-22, spec-to-jira) One comment per work and change, found by the id kept in the work's record. Ceiling: a record that is lost, or a second Mac, posts a new one (assumed).

## Task breakdown

- Publish a work's contract on its Jira task, and update it.

## Verification criteria

- **F55** `contractDoc` shall return a Jira document (`type: 'doc'`, `version: 1`) in the window's language with, in this order: a level 3 heading «Contrato de {change}»; a paragraph «Publicado desde Atril.»; a level 4 heading «Criterios» and a bullet list with one item per criterion W1040(b) lists, in its order, its id in `strong` and then its text, without its `Proof:` lines; and, when the change has a checklist, a level 4 heading «Casillas» and a bullet list with one item per box in order, «✓ {text}» when closed and «☐ {text}» when not, the text without its `Closes:`. Inside a text, `**` and backtick marks shall be dropped. It shall hold no empty text node. Ceiling: one test holds a case per clause.
  Proof: src/main/flow/tojira.test.ts the contract reads as a Jira document
- **F56** When the window calls `flow.toJira(workspaceId)`, main shall take the work as W1041 does and its newest change folder, and send F55's document as `{ body }` to `POST /rest/api/3/issue/{jiraKey}/comment` of the saved site; on success it shall keep the comment's id under that change's name in the record's `jiraComments`, leaving the other changes' ids, and answer `{ key }`. While the record holds an id for that change, it shall send it to `PUT …/comment/{id}` instead and, only if that answers 404, `POST` a new one and keep its id. A call for a work whose publishing still waits shall send nothing of its own and get that same answer. An id that cannot be saved shall still answer `{ key }`: the contract is in Jira. Ceiling: one test holds a case per clause.
  Proof: src/main/flow/tojira.test.ts publishing posts once and then updates the same comment
- **F57** If the work is not found (said as one with no task), has no Jira task whose key has a key's form (`KEY_RE`), has no change folder or its change has no criteria, or Jira is not connected, then main shall send nothing and answer `{ error }` with a sentence for each («Este trabajo no tiene tarea de Jira.», «Este trabajo aún no tiene un cambio de Libretto.», «El cambio aún no tiene criterios que publicar.», «Conecta Jira en Ajustes.» with `fix: 'settings'`; the second and third with `fix: 'retry'`). If Jira refuses or cannot be reached, it shall answer W150's problem for Jira (`error`, `detail`, `fix`) and leave the record as it was; if Jira's success carries no `id` as text, it shall answer «Jira no ha devuelto el comentario.» and leave the record as it was. No answer shall hold the token or the e-mail. Ceiling: one test holds a case per clause.
  Proof: src/main/flow/tojira.test.ts a contract that cannot be published says why and keeps the record
- **F58** While the «Cambio: <name>» line shows for a work with a `jiraKey`, it shall carry a button «Publicar en {KEY}» after «Copiar informe»; with no `jiraKey` it shall not. Pressing it shall call `flow.toJira` once for that work and disable it until the answer; `{ key }` shall show «Publicado» as a `role=status` until the next press or another work; an error shall show, after the line, a `Problem` with it, «El contrato no ha llegado a Jira.», the detail folded, and the button of its `fix`: «Abrir Ajustes» opens Ajustes, `retry` asks again, none for no `fix`; a rejected call shall show «No he podido publicar el contrato.» with the rejection's words as detail and «Volver a comprobar». The answer for a work no longer selected shall be dropped. When the change's name and the buttons do not fit in one line, the buttons go to the next, never cutting the name below 60% of the line. Ceiling: one test holds a case per clause.
  Proof: src/renderer/flow/tojira.test.ts the panel publishes the contract on the task

## Approach

### Summary

A new module in main builds the document from what the panel already reads and sends one request. The panel's button works like «Copiar informe».

### Technical context

TypeScript, Electron IPC, React 19, Vitest; `fetch` is passed in, as in `createIssue`. Blast radius: 1 new source file, 6 touched, 2 new test files.

### The approach

- `criteria()` in `report.ts` is exported; `tojira.ts` drops its nested `Proof:` lines and splits the id from the text.
- `listBoxes` and `checklistSource` give the boxes with no git; `splitCloses` gives their text.
- `createToJira({ find, creds, fetchImpl })` returns `publish(id)`; `index.ts` gains one import and one handler. The record is read again right before it is written, as `reopenWorkspace` does.
- `useReport` becomes `useAsk(workspaceId, call, failed)`, used by both buttons: same numbering of answers, same reset on another work.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Post on approval, as the first note said | An outward write the person did not press |
| Write it in the task's description | It would overwrite the product owner's own words |
| Find the comment by its title | Extra requests, and it could edit another person's |

### Risks

| Risk | What catches it |
|---|---|
| The token leaks in an error | F57's test looks for it in every answer |
| Two comments for one change | F56's test; the button is disabled while it waits |
| Real Jira refuses the document | Not testable here: it goes to «Untested with real data» |

### Validation and rollback

`pnpm check`, `pnpm mutate`, a drive against a local fake Jira. One revert; comments already posted stay in Jira.

### Complexity deliberately kept

None.

## Checklist

- [x] Publish a work's contract on its Jira task, and update it · Closes: F55, F56, F57, F58
  Evidence: tojira tests red, then green; driven in the app against a local fake Jira: POST, PUT, 503, PUT 404 then POST
