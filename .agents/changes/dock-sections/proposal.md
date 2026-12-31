Targets: workspaces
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

- [x] what a fresh reader found with three works or more · Closes: W1902, W1903, W1904, W1905
  Evidence: src/renderer/dock, tasks and skills green; driven in the app with three works or more · Mutation: App.tsx 93.2% (137/147), kinds.ts 91.7% (22/24), found.ts 99.0% (100/101), tools.ts 100.0% (0/0), qa-ask.ts 98.4% (60/61), files.ts 97.6% (41/42), QaWorks.tsx 98.1% (156/159), given.ts 100.0% (0/0), Personal.tsx 98.0% (395/403), Settings.tsx 100.0% (17/17), agent.ts 100.0% (29/29), chat.ts 100.0% (1/1), changes.ts 100.0% (8/8), notices.ts 100.0% (4/4), qa.ts 97.2% (104/107), tune.ts 100.0% (1/1), ui.ts 100.0% (73/73), workspaces.ts 100.0% (6/6), Again.tsx 100.0% (2/2), Chat.tsx 85.2% (23/27), Find.tsx 100.0% (7/7), Markdown.tsx 98.5% (67/68), Seen.tsx 100.0% (2/2), Code.tsx 100.0% (9/9), Composer.tsx 97.7% (130/133), Mentions.tsx 97.8% (91/93), Rail.tsx 100.0% (26/26), StateLabel.tsx 100.0% (19/19), Workspace.tsx 93.5% (29/31), WorkspaceList.tsx 100.0% (30/30), BotCorner.tsx 100.0% (47/47), Halves.tsx 100.0% (6/6), WorkTrees.tsx 100.0% (32/32), Works.tsx 100.0% (17/17), FlowPanel.tsx 97.9% (47/48), TestsTab.tsx 100.0% (11/11), Libretto.tsx 98.6% (68/69), mention.ts 100.0% (6/6), items.ts 100.0% (8/8), QaRun.tsx 100.0% (39/39), QaScreen.tsx 96.8% (151/156), Sample.tsx 100.0% (80/80), ui.tsx 100.0% (38/38), own.ts 100.0% (73/73); survivors justified in the allowlist
- [x] the ideas and the lessons in their sections · Closes: W1900, W1901
  Evidence: src/renderer/dock, tasks and skills green; driven in the app with three works or more · Mutation: App.tsx 93.2% (137/147), kinds.ts 91.7% (22/24), found.ts 99.0% (100/101), tools.ts 100.0% (0/0), qa-ask.ts 98.4% (60/61), files.ts 97.6% (41/42), QaWorks.tsx 98.1% (156/159), given.ts 100.0% (0/0), Personal.tsx 98.0% (395/403), Settings.tsx 100.0% (17/17), agent.ts 100.0% (29/29), chat.ts 100.0% (1/1), changes.ts 100.0% (8/8), notices.ts 100.0% (4/4), qa.ts 97.2% (104/107), tune.ts 100.0% (1/1), ui.ts 100.0% (73/73), workspaces.ts 100.0% (6/6), Again.tsx 100.0% (2/2), Chat.tsx 85.2% (23/27), Find.tsx 100.0% (7/7), Markdown.tsx 98.5% (67/68), Seen.tsx 100.0% (2/2), Code.tsx 100.0% (9/9), Composer.tsx 97.7% (130/133), Mentions.tsx 97.8% (91/93), Rail.tsx 100.0% (26/26), StateLabel.tsx 100.0% (19/19), Workspace.tsx 93.5% (29/31), WorkspaceList.tsx 100.0% (30/30), BotCorner.tsx 100.0% (47/47), Halves.tsx 100.0% (6/6), WorkTrees.tsx 100.0% (32/32), Works.tsx 100.0% (17/17), FlowPanel.tsx 97.9% (47/48), TestsTab.tsx 100.0% (11/11), Libretto.tsx 98.6% (68/69), mention.ts 100.0% (6/6), items.ts 100.0% (8/8), QaRun.tsx 100.0% (39/39), QaScreen.tsx 96.8% (151/156), Sample.tsx 100.0% (80/80), ui.tsx 100.0% (38/38), own.ts 100.0% (73/73); survivors justified in the allowlist
