# qa-list

Tracker: none
Targets: workspaces
Durable decisions: the three in Prior decisions below

## The ask, verbatim

> ver los test de qa en el chat
> las pruebs de qa que se puedan ver desde dentro del chat y en un listado ver todas

## Decision log

### Session 2026-12-24
- Q: a screen of its own for the list, or the QA one? → A: the QA screen opens on the list; each work's own view stays one press away (assumed)
- Q: where in the conversation? → A: after the last message said before the tests ended, so it reads in the order it happened (assumed)
- Q: test all the failing works again with one button? → A: no: each run is an agent and spends quota, so it is per work (assumed; the sketch had it)
- Q: works never tested? → A: named together under the rest, never counted (assumed)

## Outcomes

- The person sees at the end of a turn what was tested and what fails, with its steps and captures, and has it fixed from there.
- One screen answers «what fails across all my tasks» without opening them one by one.

## Scope boundaries

In: the card in the conversation, the list, its filters.
Out: videos of a run (none is recorded today); history of past runs; retesting several works at once; tests in code.

## Constraints

- Reading reports calls no Claude. Fixing and testing again do, only on a press.
- report.json is a model's text: main already validates it (W114) and nothing else is read.
- Captures come from W113's answer, 12 per work: they are asked for only for a work with a test unfolded.

## Prior decisions

- One component draws a run in both places.
- «Sin probar» is never a pass: it is counted apart and says why.
- A report does not say where it was tested, and the chosen target may have changed since: the run does not say it either.
- A run is a report with at least one entry; its time is the report's.

## Task breakdown

- a run drawn, with its steps, captures and actions
- the list of all of them, filtered
- the card in the conversation

## Verification criteria

- **W113** (amended) Atril shall show a «QA» screen in the rail between Libretto and Avisos and in ⌘K, opening on every test (W1511) or, on arriving from a notice, on its work; a work's view shall have a first card «Todas las pruebas», which goes back, and one per live workspace naming its chosen target («Chrome», «Safari», «Android», «iOS») or «sin detectar», the picked one pressed; for the picked workspace, its current change's criteria (each `- **ID**` line under `## Verification criteria`, id and text), each with «Pasa», «Falla» or «Sin probar» from the report (last entry per id; absent → «Sin probar») and a summary «{p} pasan · {f} fallan · {u} sin probar»; «Este trabajo no tiene criterios que probar» when there are none; «Todas las capturas», the 12 newest of its QA folder, each at most 2 MB, as data URLs; W123's tabs and W126's lines; and «Probar en vivo» or «Detener QA» as W84. One test holds a case per clause.
  Proof: src/renderer/qa-screen.test.ts the QA screen reports each criterion
- **W1510** A run shall show «{p} de {n} pasan» and when; and one row per criterion of the change, in its order, with «Pasa», «Falla» or «Sin probar» told by an icon with that name, its text and the time its steps took; pressing a row unfolds its numbered steps, its note (for one untested with no note, «QA no ha llegado a probarlo») and its steps' captures, which open large as in W1508 among those of that row; a failing one is unfolded from the start. Ceiling: one test holds a case per clause.
  Proof: src/renderer/qa-list.test.ts a run shows what was tested and how
- **W1511** «Todas las pruebas» shall show one run per live workspace that has one, the ones with a failure first and then the newest first, each under its work's title and project, with «Abrir el chat» and «Ver su QA» (W113's view of that work); above, «{p} de {n} pasan · {w} tareas» over them all; and below, by name and with «Ver su QA», the works with no run. With no run at all, it shall say «Todavía no se ha probado nada» above them. Ceiling: one test holds a case per clause.
  Proof: src/renderer/qa-list.test.ts every run is in one list
- **W1512** The list shall offer as filters «Todas», «Fallan», «Sin probar» and «Pasan», each with its count, and one per project when there are two or more; the one chosen shall leave only the rows that match and the runs that have any, and the works with no run only under «Todas»; with none left it shall say «Ninguna prueba así». Ceiling: one test holds a case per clause.
  Proof: src/renderer/qa-list.test.ts the list is filtered
- **W1513** While a work's conversation is shown and it has a run, the run shall be in it as a card after the last message said before the run's time, or before the first one shown when all are later and there are none earlier to load; when the first one shown is later and there are earlier ones to load, it shall not show. The card shall add «Ver todas las pruebas», which opens the list. Ceiling: one test holds a case per clause.
  Proof: src/renderer/qa-list.test.ts the run is in the conversation where it happened
- **W1514** In both places a run with a failure shall offer «Que lo arregle», which sends the work's agent, in one message, each failing criterion with its note and steps, and then says «Enviado al agente», in both places and after changing view, until a newer run comes or Atril is closed; and every run «Volver a probar», W116's «Reprobar todo», the button and the run's first line saying «Probando…» while W116 waits, its rows as they were. An error of either shall show in the run with «Ver su QA», where its fix is (W126), and neither shall be sent twice by a second press while it is on its way. Ceiling: one test holds a case per clause.
  Proof: src/renderer/qa-list.test.ts a failing run can be fixed and tested again
- **W1515** While the list or any work's conversation is on screen, the window shall ask for the reports of its works every 3 s, the next time only after the last answer, and not while the window is hidden; a work whose report fails to come shall keep what it had. Ceiling: one test holds a case per clause.
  Proof: src/renderer/qa-list.test.ts the runs keep up
  Proof: src/renderer/qa-list.test.ts a first run shows in the conversation that is open

## Approach

### Summary

A component draws a run from the report main already answers. The QA screen gains a first card with all of them; the conversation places one among its messages. Main does not change.

### Technical context

`qa.report`, `qa.status`, `qa.bug` and `qa.retest` exist (`src/main/qa-report.ts`). `src/renderer/qa/QaScreen.tsx`, `src/renderer/chat/Chat.tsx`, `src/renderer/App.tsx` (pending, navigation). New: `src/renderer/qa/QaRun.tsx`, `QaAll.tsx`, `useReports.ts`. `Large` comes from `chat/Shots.tsx`.

### The approach

- `useReports(ids)`: one loop for both places.
- `QaRun` takes the work, its report and where it is; it asks `qa.status` for the captures when a row with any unfolds, and again when the report changes.
- «Que lo arregle» uses `qa.bug(id, { to: 'agent' })`, with a title and the failing criteria as its body.
- The conversation takes the card as a node and the run's time, and draws it among the messages.
- `QaScreen` keeps its view; `picked` gains «all», the default unless a notice brought the person.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| a new screen beside QA | two doors to the same thing |
| the card always at the end | after ten more messages it would read as today's result |
| asking for every capture of every work at once | up to 24 MB per work every 3 s |

### Risks

| Risk | What catches it |
|---|---|
| tests that count on the screen opening on a work | `qa-screen.test.ts` goes through the card, as the person |
| ten works read every 3 s | the next ask waits for the last answer; the drive measures it |

### Validation and rollback

The tests above, `pnpm check`, mutation on the new files, a drive at 1440 and 900 px in both themes. Rollback is one revert.

### Complexity deliberately kept

None.

## Checklist

- [x] every run in one list, with its steps and captures · Closes: W113, W1510, W1511
  Evidence: qa-list.test.ts and qa-screen.test.ts green; driven in the real app and recorded · Mutation: QaRun.tsx 99.2% (237/239, floor 80), QaAll.tsx 100% (166/166), QaScreen.tsx 100% (23/23), App.tsx 91.3% (21/23), survivors in the allowlist
- [x] the list is filtered · waits on box 1 · Closes: W1512
  Evidence: qa-list.test.ts green; in the recording · Mutation: the same QaAll.tsx run, no survivor
- [x] the run in the conversation, fixed and tested again from there · waits on box 1 · Closes: W1513, W1514, W1515
  Evidence: qa-list.test.ts and qa-report.test.ts green; in the recording · Mutation: Chat.tsx 98.4% (62/63, floor 80), useReports.ts 93.2% (41/44), qa-report.ts 100% (8/8), survivors in the allowlist

## Review findings

- fixed: the conversation's poll went on behind the other screens; it stops there and a test covers it.
- fixed: the same run on another screen or filter could be sent twice; what is on its way is kept per work, not per card.
- fixed: a run that changed place started again; the messages and the run are one keyed list, and the focus comes back.
- fixed: a run that appeared or grew moved what the person was reading; the browser's own scroll anchoring holds it, and what is unfolded at the end stays in sight.
- fixed: one work whose first report failed held the whole list back.
- fixed: the buttons that were disabled on pressing dropped the focus; they are `aria-disabled`.
- fixed: «Abrir el chat» could land on the terminal.
- fixed: captures were asked for with no row that shows them.
- fixed: no test opened a QA notice.
- fixed: «Que lo arregle» with a permission or a question on screen would have answered it with its Enter; main refuses it and says why.
- the mutation run found one more: the case of an agent whose turn is over wrote a state that Atril takes for finished, so
  it never reached the line it was for. It writes a real one now. It also showed code that React already did; gone.
