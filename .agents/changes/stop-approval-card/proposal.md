# stop-approval-card

Tracker: none (ideas «La parada como tarjeta de aprobación» and «Cola de aprobaciones», `bocetos/ideas.html`, local-only)
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## Ask

The flow's one stop before code (after write-spec/review-spec) is only a question in the terminal. Wanted: a card «Lista para aprobar» with «Revisar y aprobar» opening one modal (Outcomes, criteria, approach, checklist; «Seguir», «Cambiar el documento», «Parar»), and «Qué me toca» showing «N por aprobar» oldest first, before plain needs-you items. Criterion ids from W870.

## Reading

`resources/libretto/skills/review-spec/SKILL.md` asks the stop with `AskUserQuestion`: carry on to phase 6 (recommended), change the document first, or stop here. Atril holds the question (W74, W197) and the flow stage (`stageOf`: `construir` with a checklist). W86's pause refuses a question wait.

## Decision log

- Q: lane? → A: contract lane: a detection in main, a card, a modal and the strip, each with a criterion and a red proof (assumed).
- Q: how is the stop detected? → A: in main, from two things Atril already holds, both required: (a) the work's flow stage is `construir` with a checklist of at least one box and none closed; (b) the wait is a `question` whose question due now (`next`) is single-select and has an option whose label, with the «(Recommended)» mark removed and trimmed, starts with a stop word — `stop`, `halt`, `parar`, `para`, `detener`, `detente` (case ignored, followed by a non-letter or the end). The skill prescribes that «stop here» option; the stage rules out every question before the checklist and after the first box. (assumed) If wrong: one regex and one stage test in `src/main/stop.ts`.
- Q: which option approves? → A: the one carrying the «(Recommended)/(Recomendado)» mark (W205's), else the first option; if that option is the stop option there is no stop (assumed).
- Q: «Cambiar el documento» answers the «change the document first» option? → A: no; it only closes the approval modal and opens the existing editor (F13's `DocModal` on Spec). The agent keeps waiting, so the person edits, saves, and answers from the card or the modal again (assumed). Answering «change» first would make the agent edit the same file the person is about to type in.
- Q: «Parar» presses Escape (W86)? → A: no: W86 refuses a question wait, and the skill offers «stop here»; «Parar» answers that option through W75 (assumed).
- Q: does the card still show the plain options? → A: yes, below the new line and button; the stop's options stay answerable by keys 1–n as W76 says (assumed).
- Q: what does the modal show? → A: the question's text, then `proposal.md`'s level-2 sections whose titles start with `Outcomes`, `Verification criteria`, `Approach` or `Checklist` (outside code fences, as F13's `headings`), in file order, each from its heading to the next level-2 heading, read-only in F13's `DocEditor`; the cold reviewer's findings are in the terminal, not in a file, so the modal does not carry them (assumed). With none of those sections, the whole `proposal.md`; with no documents, «This work has no Libretto documents yet.».
- Q: how does «Qué me toca» show them? → A: N1 puts the agents at the stop first (oldest first), marked `stop: true`, then the other needs-you agents, then tasks. The strip draws them as one chip «1 por aprobar ›» / «{n} por aprobar ›» before the agent chips; clicking it opens the first (oldest) one; they are not drawn again as «te necesita» chips nor counted in «+n» (assumed). ⌘↩ (N2) opens N1's first item, now the oldest approval.
- Q: Automático? → A: unchanged: it answers the stop by itself (W205), so its card is never drawn there (assumed).
- Q: where does the modal live? → A: `src/renderer/components/ApprovalModal.tsx`, mounted by the card, so the row, «Todos» and the strip above the terminal all get it; the flow panel (another change's ground) is not touched (assumed).

- Q: (spec-reviewer) W760 still promises a chip for every `agent` item, against W874? → A: W760 is amended: its chips and «+{n}» count only the `agent` items without `stop`; W874 governs the `stop` ones (assumed).
- Q: (spec-reviewer) what does the approvals chip «open»? → A: the oldest approval's workspace, as N2 opens an agent item; the card there carries «Revisar y aprobar». It does not open the modal by itself (assumed): the person sees the work before approving it.
- Q: (spec-reviewer) W872 and W873 rest several clauses on one proof? → A: each names its ceiling: one test holds a case per clause (assumed).
- Q: (spec-reviewer) `pushNext` runs on more than state changes? → A: yes (inbox reads, reopen…); each run reads the change folder of the needs-you agents only, a few small files; the Risks row says so (assumed).
- Q: (spec-reviewer) how is a work at the stop staged for the photo? → A: a temporary `ATRIL_HOME` with a record whose worktree holds a change folder with an open checklist, a hook state file `needs-you` with the skill's three options, and the fake shell/`claude` of CLAUDE.md; driven over CDP with `attachVerified`. If the seeded row reads «parado» (lesson nextup-one-line · 6), the photo is of jsdom-proven parts only and that is said (assumed).
- Q: (work-reviewer) a change in the old layout has documents but no `proposal.md`? → A: the modal shows them whole, one after another, instead of saying there are none (assumed).

## Outcomes

- A work waiting at the flow's stop before code reads «Lista para aprobar» on its card, with a «Revisar y aprobar» button.
- That button opens one modal: the question, then the proposal's Outcomes, criteria, approach and checklist, and three actions — «Seguir», «Cambiar el documento», «Parar».
- «Seguir» and «Parar» answer the stop's own options through the card's answer path («Enviando…», then «Enviado», or the problem with «Volver a intentar»); «Cambiar el documento» opens the document editor.
- «Qué me toca» starts with «N por aprobar ›» when works wait at the stop, oldest first, before the agents that need you for anything else.

## Scope boundaries

**In:** `src/main/stop.ts` (new), `src/main/nextup.ts`, `src/main/index.ts` (`atril:status:wait`, `pushNext`), `src/preload/api.ts` (`AgentWait.stop`, `NextItem`), `src/renderer/components/AgentCard.tsx`, `src/renderer/components/ApprovalModal.tsx` (new), `src/renderer/components/NextUpStrip.tsx`, `src/renderer/styles.css` (tokens only), `src/preload/i18n-es.ts`; tests `src/main/stop.test.ts` (new), `src/main/nextup.test.ts`, `src/renderer/components/agentcard.test.tsx`, `src/renderer/nextup.test.ts`; `CLAUDE.md` («Last landed», «Untested with real data»).

**Out:** the flow panel and its sections; Mac notifications; the hook; W86's pause; Automático; any other stop of the flow (push, record-work).

## Constraints

- Texts through `t()`/`useT()`, English key, Spanish in `src/preload/i18n-es.ts`; colours only as tokens.
- No new IPC: the stop rides on `atril:status:wait` and `atril:nextup:*`; answers on `atril:status:answer`.
- The detection reads only the hook's stored question and the change folder; it never reads the pane.

## Prior decisions

- 2026-12-09: the stop is a question at stage `construir` with no box closed and a «stop…» option; approve is the recommended option, else the first (assumed).
- 2026-12-09: «Parar» answers the stop option; «Cambiar el documento» opens the editor without answering (assumed).
- 2026-12-09: N1 puts approvals first; the strip shows them as one counted chip (assumed).

## Verification criteria

- **W870** When main answers `atril:status:wait` for a work whose wait is a `question`, it shall add `stop: { question, approve, halt }` exactly when the question due now (`next`) exists, is not multiSelect, has an option whose label — without W205's «(Recommended)/(Recomendado)» mark, trimmed — starts with `stop`, `halt`, `parar`, `para`, `detener` or `detente` (case ignored, then a non-letter or the end) — `halt` is the first such option's index —, `approve` is the index of the first option with the mark, else 0, and differs from `halt`, and that work's flow stage (`stageOf`) is `construir` with a checklist of at least one box and none closed. Otherwise the wait has no `stop`. `question` is `next`. Ceiling: one test holds a case per clause.
  Proof: src/main/stop.test.ts a stop is a stop-worded question before the first box
- **W871** While a work's wait has `stop`, its card (W76) shall show «Lista para aprobar» and a «Revisar y aprobar» button above the question's own options, which stay as W76 says.
  Proof: src/renderer/components/agentcard.test.tsx a stop card offers to review and approve
- **W872** When the person presses «Revisar y aprobar», Atril shall open one modal with the question's text, then `proposal.md`'s level-2 sections whose titles start with `Outcomes`, `Verification criteria`, `Approach` or `Checklist` (outside code fences), in file order, each from its heading up to the next level-2 heading, read-only; with none of them, the whole `proposal.md`; with no `proposal.md` (a change in the old layout), every document of the change whole, in `flow.docs` order; with no documents, «Este trabajo aún no tiene documentos de Libretto.». It shall offer «Seguir», «Cambiar el documento», «Parar» and «Cerrar»; Escape or «Cerrar» closes it without answering. Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/agentcard.test.tsx the approval modal shows the proposal sections
- **W873** In that modal, «Seguir» shall send `{ option: approve, question }` and «Parar» `{ option: halt, question }` through the card's answer (W75, W339), close the modal, and the card shall show «Enviando…» then «Enviado», or the problem with «Volver a intentar» (W340); «Cambiar el documento» shall send nothing, close the modal and open F13's editor on Spec for that work. Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/agentcard.test.tsx the approval modal answers the stop or opens the editor
- **W874** When N1 holds `stop` agents whose workspace the window knows, «Qué me toca» shall show first one chip «1 por aprobar ›» or «{n} por aprobar ›» (n those agents), and clicking it shall open the first of them; those agents shall be neither drawn as «{branch} te necesita» chips nor counted in W760's «+{n}», and the rest of W760 holds for the others. «Open» means what N2 does for an agent item: show that workspace.
  Proof: src/renderer/nextup.test.ts approvals come first as one chip
- **N1** (amended) The «Qué me toca» list shall hold first the agents in `needs-you` whose wait has `stop` (W870), as `{ kind: 'agent', id, stop: true }`, then the other agents in `needs-you`, each group ordered by how long they have been waiting (oldest first), then the tasks from the first board column — or from «Por empezar» when there is no board or it cannot be read (I18) — in Jira's order, leaving out every task that I9 links to a workspace record (by key or by branch, the link Tareas shows).
  Proof: src/main/nextup.test.ts orders waiting agents before tasks
  Proof: src/main/nextup.test.ts a task with a work by branch is not next
  Proof: src/main/nextup.test.ts works at the stop come first, oldest first
- **W760** (amended) «Qué me toca» shall show, in this order: W874's approvals chip when it applies; one chip «{branch} te necesita» per `agent` item of N1 without `stop` whose workspace the window knows, in N1's order, at most 3, then «+{n}» with n the rest of those known agents; then, when N1 holds `task` items, exactly one chip «1 tarea por empezar ›» or «{n} tareas por empezar ›», n being the number of `task` items (this count leaves out tasks with a work, so it may differ from the sidebar's I12/I17 count); then «⌘↩ siguiente». It shall show no chip naming a task. An `agent` item with no known workspace is neither drawn nor counted; when nothing is drawable the strip shall not render. Ceiling: one test holds a case per clause.
  Proof: src/renderer/nextup.test.ts the strip shows agents first and one chip for the tasks

## Approach

### Summary

A pure `stopOf(wait, flow)` in `src/main/stop.ts`; `waitWithStop` adds it to `atril:status:wait`; `pushNext` passes the stop ids to `nextUp`. The card draws the line and button and mounts `ApprovalModal` (F13's `headings` and `DocEditor`) and `DocModal` as its siblings; the strip draws one approvals chip.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Detect from the question text only | Claude words it differently each time; any «stop?» question would match. |
| Detect from the stage only | Any question asked while building the first box would read as the stop. |
| Compute the stop in the window from `flow.get` | Two places decide; the strip (main's N1) needs it anyway. |
| «Parar» as Escape (W86) | W86 refuses a question wait; the skill offers «stop here» itself. |
| A new approval screen | One modal reuses F13's editor and the card's answer path. |

### Risks

| Risk | What catches it |
|---|---|
| Claude labels «stop here» with a word not in the list | `stopOf`'s test fixes the list; the card still shows the plain options; noted under «Untested with real data». |
| `pushNext` reading change folders often | Only needs-you agents' folders; a few small files each. |

## Checklist

- [x] 1. Tests first, red: `src/main/stop.test.ts`, `src/main/nextup.test.ts`, `agentcard.test.tsx`, `src/renderer/nextup.test.ts`.
- [x] 2. Main: `src/main/stop.ts`, `nextUp`'s stop set, `index.ts` wiring; `api.ts` types.
- [x] 3. Window: `ApprovalModal.tsx`, the card, the strip's chip, CSS tokens, Spanish.
- [x] 4. Gates green; «Untested with real data» line. No photo: a live needs-you work cannot be seeded for the dev app (lesson nextup-one-line · 6).
