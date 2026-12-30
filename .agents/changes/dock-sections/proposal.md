Targets: workspaces
Queued: 2026-12-30
Durable decisions: none

# Each section with its own shape

> «La sección de libretto me sobra» · «cada sección tiene que tener su protagonismo» · «Tiene que tener las mismas funcionalidades que tenía»

## Reading

With the dock, the Libretto section goes: its ideas are beside the tasks and its lessons beside the skills. Nothing it did is lost.

## Decision log

### Session 2026-12-30
- Q: what QA found in the dock on 30 Dec → A: fixed here, W1902–W1905 (assumed)
- Q: where do the checks of the specs go? → A: with the lessons: both say how well the repo's papers hold (assumed)
- Q: does the name «Libretto» stay elsewhere in the dock? → A: no: search says «Queued ideas» and «Lessons», and the panel of a work «Open the queued ideas» (assumed)
- Q: which half has what the old screen shared (the repo, refresh, «Start Libretto», the warning that `.agents/` is not in git, no repo yet)? → A: both, since each half needs a repo that follows Libretto (assumed)
- Q: is the half remembered? → A: Skills comes back as it was left; Tasks opens on the person's tasks, which is what its button says (assumed)
- Q: and the tour? → A: its own change, that points at the dock (assumed)

## Outcomes

One section less, and everything it did where one looks for it.

## Scope boundaries

In: the dock look. Out: the usual look, that keeps its section.

## Constraints

The same screen draws both, so neither can drift from the other.

## Prior decisions

None that lasts.

## Task breakdown

- the ideas beside the tasks, the lessons beside the skills

## Verification criteria

- **W1900** While the dock is chosen, the bar shall have no Libretto: Tasks shall have the queued ideas and what is under way beside the tasks, and Skills the lessons and the check of the specs beside the skills, each by a button that says which is in front; what opened Libretto from a work shall open the ideas. Skills shall come back with the half it was left on, and Tasks with the person's tasks. In the usual look the section shall stay whole, and W104 and what other criteria say of the «Libretto» screen shall hold there; in the dock they hold for the half that has it.
  Proof: src/renderer/dock/halves.test.tsx what opened Libretto opens the ideas
  Proof: src/renderer/dock/halves.test.tsx the ideas are in tasks and the lessons in skills
  Proof: src/renderer/dock/halves.test.tsx the usual look keeps its section whole
- **W1901** While the dock is chosen, search (⌘K) shall offer «Queued ideas» and «Lessons» in the place of «Libretto», each opening its half; in the usual look it shall offer «Libretto» and neither of the two.
  Proof: src/renderer/dock/halves.test.tsx search names the halves and not Libretto
- **W1902** While the works are in one line, each shall be its name with a mark of its state, in its colour and with a shape of its own («!» needs you, «✓» to be reviewed, full while it works, empty otherwise), at least 150 px wide and scrolled when they do not fit, and its state in words in its title and for a screen reader. In «All», the header shall be over the cards and not on them.
  Proof: src/renderer/dock/works.test.tsx in one line the name has the room
- **W1903** While the projects are open over the dock, a press outside them, outside their button and outside a menu or dialog they opened shall close them, and reach what was pressed.
  Proof: src/renderer/dock/dock.test.tsx a press outside closes the projects
- **W1904** If a work has no test report, then its tests shall say no date.
  Proof: src/renderer/qa/compare.test.tsx tests never run have no date
- **W1905** While the dock is chosen and the window has room (W77), Automations shall have the person's own at the left, whether or not the usual look's sidebar was hidden.
  Proof: src/renderer/dock/dock.test.tsx the automations keep their list at the left

## Approach

`Libretto` draws one part when told, and `Halves` puts the choice above. The screen's id stays, so notices and MCP reach it as before. `paletteItems` is given how to open the lessons only in the dock, and that is what changes the names.

## Checklist

- [ ] what a fresh reader found with three works or more · Closes: W1902, W1903, W1904, W1905
- [ ] the ideas and the lessons in their sections · Closes: W1900, W1901
