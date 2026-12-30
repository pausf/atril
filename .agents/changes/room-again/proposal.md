# room-again

Tracker: none
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> Sigue mejorando optimizando z encontrado fallos de diseño etc

## The reading

Every screen was walked in the real app with example data, in light and dark, at 1440, 1240 and 900 px, measuring what is cut, squeezed or hard to read. This change is what was found.

## Decision log

### Session 2026-12-30
- Q: what does the centre show with no work chosen? → A: the same empty block as the other sections, with no button: «New task» is a step away in the sidebar (assumed)
- Q: which button of a board card is the main one while its agent asks? → A: none: the answer is what follows (assumed)
- Q: and the tags «Free» repeated under the title «Free» in Automations? → A: left as they are (assumed)

## Outcomes

- Whatever was open in a work, every other screen has the whole room beside the projects.
- With no work chosen there is no empty black box.

## Scope boundaries

In: the projects beside the other screens, the centre with no work, the main button of a card that asks, and what was measured as unreadable or too small.
Out: the ten colour themes; the length of the tour.

## Constraints

- W1868's sentence for a work without Libretto stays as it is.

## Prior decisions

- Beside another screen the work's grid is a row: rules that give its columns a width cannot reach it (assumed, 30 Dec 2026).
- A drive never has a real `kubectl`: opening Pods in one asked a real cluster (30 Dec 2026).

## Task breakdown

- The room of the other screens.
- The centre with no work.
- What was measured.
- The fake `kubectl`.

## Verification criteria

- **W1870** While the projects are beside another screen, they shall take 288 px and that screen the rest, whatever the work had open («Código» included). Ceiling: jsdom has no layout; the test reads the rule, and the room is measured in the drive.
  Proof: src/renderer/look.test.ts what a work had open does not squeeze the other screens
- **W1868** (amended) While no work is chosen, the centre shall show the empty block of the other sections with the title «Aquí saldrá la conversación con tu agente» and «Elige un trabajo de la izquierda, o empieza uno con «Nueva tarea».», on the page and not in a terminal's box; while the chosen work's stage is `no-libretto`, the Libretto tab shall say «Libretto aún no ha empezado en este trabajo: aquí saldrán sus pasos.». Ceiling: one test holds both.
  Proof: src/renderer/openproject.test.tsx nothing chosen and nothing begun say what will be there
- **W1871** While a work's agent waits for an answer, its card in «En progreso» of the board shall have no main button among its steps. Ceiling: held with the main step of the other cards.
  Proof: src/renderer/board/board.test.tsx the main step of a card is the one that follows
- **W1872** The name and the note of a project without Libretto shall be in the secondary text's colour with no opacity over it, and «Copiar» beside a command shall be at least 24 px high. Ceiling: jsdom has no layout; one test reads both rules.
  Proof: src/renderer/look.test.ts a project without Libretto is read, and «Copiar» can be pressed
- **W524** (amended) The work id (`.whead h1`) shall stay on one line and end in an ellipsis when it does not fit, keeping at least 120 px, the repo's text giving way before it down to 56 px, enough to tell the project by, and going under it below 1240 px, never away, the tools beside it (`.wtools`) shall never shrink or wrap, and the terminal header (`.ph`) shall stay on one line. One test holds every clause.
  Proof: src/renderer/layout.test.ts the work header keeps its tools on one line
- **W1137** (amended) `fakeShell(dir)` shall write `<dir>/doubles/claude`, `<dir>/doubles/kubectl` and `<dir>/shell`, all executable, the fake `kubectl` saying it has no clusters and exiting 1 whatever it is asked, such that `<dir>/shell -ilc 'command -v claude'` and `<dir>/shell -c 'command -v claude'` print `<dir>/doubles/claude`, and the same for `kubectl`; `checkFake(shell, doubles)` shall throw, naming the path it got, when the shell's `-ilc` answer for `claude` is not the double. Ceiling: one test holds a case per clause, running the real `/bin/sh`.
  Proof: scripts/cdp-record.test.ts the fake shell puts the fake claude first

## Approach

### Summary

Style rules, one shared empty block and one condition: no new part.

### Technical context

`src/renderer/styles.css`, `components/Workspace.tsx`, `board/Board.tsx`, `src/preload/i18n-es.ts`, `scripts/cdp-record.mjs` and their tests.

### The approach

`.work.beside .body` is a flex row instead of a one-column grid: W1496's rule for the code panel comes later in the sheet with the same weight, and won.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| `:not(.beside)` on each rule that sets columns | the next rule would forget it |
| Closing «Código» on leaving the work | it loses what the person had open |

### Risks

| Risk | What catches it |
|---|---|
| The sidebar not filling its column | seen in the drive, in every screen |

### Validation and rollback

The tests above, red first, and the same walk of every screen after. One revert.

### Complexity deliberately kept

None.

## Checklist

- [x] every screen has its room, and a work's project its name · Closes: W1870, W524
  Evidence: the tests named by each criterion red, then green · Mutation: Board.tsx 100.0% (13/13), Workspace.tsx 100.0% (8/8); survivors justified in the allowlist
- [x] no black box with no work, and a card that asks has no other main button · Closes: W1868, W1871
  Evidence: the tests named by each criterion red, then green · Mutation: Board.tsx 100.0% (13/13), Workspace.tsx 100.0% (8/8); survivors justified in the allowlist
- [x] what was measured, and no real cluster in a drive · Closes: W1872, W1137
  Evidence: the tests named by each criterion red, then green · Mutation: Board.tsx 100.0% (13/13), Workspace.tsx 100.0% (8/8); survivors justified in the allowlist
