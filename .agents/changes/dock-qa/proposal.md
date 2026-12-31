Targets: workspaces
Durable decisions: the one in Prior decisions below

# QA with the dock

> «Perfecto me gusta, entonces la de QA la tienes que modificar tb» · «La sección de QA que sea como el trabajo con los agentes arriba worktree etc» · «No los trabajo los necesito grande con la info del worktree»

## Reading

With the dock chosen, QA has the shape of Work: the works in a column of large cards with how their QA went, what is being tested in the middle, live, and what the change promises at the right.

## Decision log

### Session 2026-12-30
- Q: works above or beside? → A: beside, as in Work, for the height
- Q: how does an AI choose the device? → A: «desde la IA cuando le digo haz la pruebas en iOS» it picks iOS and only iOS is shown, not the three · «Recuerda que atril tiene que estar abierto en mcp»: one launch for both
- Q: how are the bots seen? → A: of five sketches, «del muelle me gusta» (a bar of their own beside the dock) · «Me gusta la de habla en un bocadillo»
- Q: notifications? → A: «tenemos que tener notificaciones»: the Mac's are there; the number on the icon was missing
- Q: QA by worktree? → A: the worktrees are shown, the QA is still of the work: main tests one folder for each work (assumed)

## Outcomes

One screen says what fails, in which work, shows the devices while they are tested, and has every button QA had.

## Scope boundaries

In: the layout of QA with the dock. Out: testing each worktree apart, recording from here, asking for a test in words, the times before; the usual look, which does not change.

## Constraints

Nothing QA does today is lost. The reports are asked for as the list of all the tests does: every 3 s and only on screen.

## Prior decisions

- QA with the dock is the same screen in another order: one component with the state, so a fix of one look is a fix of both.

## Task breakdown

- a test only where it is asked for, by the agent of the work and by MCP
- the works with their QA, the middle with the live devices, the right with the promises

## Verification criteria

- **W1883** While the dock is chosen, QA shall have its works in a column, those that fail first: each with its name, project, branch, worktrees, a mark for each criterion, how many fail, pass or are untested and since when; the first is open unless a notice asked for another, and pressing one opens it; above them, buttons with how many works fail, are untested and pass leave only those.
  Proof: src/renderer/dock/qa.test.tsx the works of qa say how each went
  Proof: src/renderer/dock/qa.test.tsx only those that fail are left
- **W1884** While the dock is chosen, the middle of QA shall show the devices under test live, with taking control of them; with none, what would be opened and a button to test it live; below, how it is opened and the captures.
  Proof: src/renderer/dock/qa.test.tsx what is tested is seen live
  Proof: src/renderer/dock/qa.test.tsx with nothing live there is a button to start
- **W1885** While the dock is chosen, the right of QA shall say what the change promises and how each point went, with its steps, before and after, trying it again, seeing how and marking it as a bug, and buttons to have it fixed, to test all again, to open the chat and to publish on the MR.
  Proof: src/renderer/dock/qa.test.tsx each promise has its buttons
  Proof: src/renderer/dock/qa.test.tsx what keeps a test from starting is said with its fix
  Proof: src/renderer/dock/qa.test.tsx a work with no criteria has its chat at hand

- **W1886** While the dock is chosen, each work of QA shall say where it is tested, Web, Android or iPhone, by its chosen target and the phones tested along with it, and each device seen live shall have its name and its shape.
  Proof: src/renderer/dock/qa.test.tsx each work says where it is tested

- **W1881** (amended) While the dock is chosen, the bots shall be in a bar of their own beside it, up to four in the order they always have, each with its face, its name and a dot that says whether it waits, works or rests, and what it does on pointing at it; those that wait shall never be left out by those that do not, and a button leads to the rest; the first that waits shall say it in a bubble over it that stands still, with a button to talk and another to close it; closed, it comes back only with something new.
  Proof: src/renderer/dock/bots.test.tsx the bots say what they do
  Proof: src/renderer/dock/bots.test.tsx one that waits says it in a bubble
- **W1889** While there are notices not read, the icon of Atril in the Mac's Dock shall carry how many; with none, no number.
  Proof: src/main/notices.test.ts the icon counts what is not read
- **W1890** While the dock is chosen, the right panel shall open on the code and have a tab with what QA tested of the work and how it went, from which it is tested again, sent to be fixed and opened in QA; until something is asked for about a line, the code shall say how one or several are pointed at to tell Claude; in the usual look the panel stays as it was.
  Proof: src/renderer/dock/panel.test.tsx the panel opens on the code and has its tests
  Proof: src/renderer/dock/panel.test.tsx the usual panel is as it was
  Proof: src/renderer/code/asks.test.tsx a line takes a request
- **W1887** When a test is started with the places it is for (the third argument of `atril:qa:launch`, `on` in MCP's `start_tests`), main shall open just those, ending what that work was testing once nothing refuses them: on the chosen target when it is one of them, else on a target of one of them, else on a page that those phones can open; only those shall be seen live. If the project cannot be tested on them, it shall say so and open nothing.
  Proof: src/main/qa.test.ts a test opens only the places asked for
  Proof: src/main/qa.test.ts a place the project has not is said
  Proof: src/main/qa-ask.test.ts only places are taken
  Proof: src/main/qa-ask.test.ts the places go with the launch
  Proof: src/main/mcp/tools.test.ts a test can be asked for on some devices only
- **W1888** When the agent of a work runs `atril-test` with `web`, `android` or `iphone`, or none, its hook shall ask Atril for that work's test on those, wait at most 40 s and give the agent what Atril says instead of running a command, with no permission asked; and when the person's message names a device, a browser or QA, it shall tell the agent of that order. A review and a talk are not told.
  Proof: src/main/qa-ask.test.ts the agent is answered
  Proof: src/main/agent-hook-test.test.ts the agent asks for a test and hears of it
  Proof: src/main/agent-hook-test.test.ts only a message about devices tells how

## Approach

`QaScreen` keeps its state and gets `dock`: its pieces are named and placed in three columns, or in today's order without it. The cards are `dock/QaWorks.tsx`, with the reports of `useReports`; the worktrees come out of `Works` as `dock/WorkTrees.tsx` for both. The live devices are the chat's `useLive` and `LiveCard`. The promises are `QaRun`, that already fixes, repeats and compares; it takes the two buttons it lacks.

| Alternative | Why not |
| --- | --- |
| Another screen for the dock | twice the state of launching, publishing and targets, that would part ways |
| The cards of `Works` as they are | they say how the agent goes, not how its QA went |

Risk: two requests for a report at once for the open work. Both only read a file.

## Checklist

- [x] QA in three columns with the dock · Closes: W1883, W1884, W1885, W1886
  Evidence: src/renderer/qa and src/renderer/dock green; driven in the app in light and dark · Mutation: App.tsx 93.2% (137/147), kinds.ts 91.7% (22/24), found.ts 99.0% (100/101), tools.ts 100.0% (0/0), qa-ask.ts 98.4% (60/61), files.ts 97.6% (41/42), QaWorks.tsx 98.1% (156/159), given.ts 100.0% (0/0), Personal.tsx 98.0% (395/403), Settings.tsx 100.0% (17/17), agent.ts 100.0% (29/29), chat.ts 100.0% (1/1), changes.ts 100.0% (8/8), notices.ts 100.0% (4/4), qa.ts 97.2% (104/107), tune.ts 100.0% (1/1), ui.ts 100.0% (73/73), workspaces.ts 100.0% (6/6), Again.tsx 100.0% (2/2), Chat.tsx 85.2% (23/27), Find.tsx 100.0% (7/7), Markdown.tsx 98.5% (67/68), Seen.tsx 100.0% (2/2), Code.tsx 100.0% (9/9), Composer.tsx 97.7% (130/133), Mentions.tsx 97.8% (91/93), Rail.tsx 100.0% (26/26), StateLabel.tsx 100.0% (19/19), Workspace.tsx 93.5% (29/31), WorkspaceList.tsx 100.0% (30/30), BotCorner.tsx 100.0% (47/47), Halves.tsx 100.0% (6/6), WorkTrees.tsx 100.0% (32/32), Works.tsx 100.0% (17/17), FlowPanel.tsx 97.9% (47/48), TestsTab.tsx 100.0% (11/11), Libretto.tsx 98.6% (68/69), mention.ts 100.0% (6/6), items.ts 100.0% (8/8), QaRun.tsx 100.0% (39/39), QaScreen.tsx 96.8% (151/156), Sample.tsx 100.0% (80/80), ui.tsx 100.0% (38/38), own.ts 100.0% (73/73); survivors justified in the allowlist
- [x] a test only where it is asked for · Closes: W1887, W1888
  Evidence: src/renderer/qa and src/renderer/dock green; driven in the app in light and dark · Mutation: App.tsx 93.2% (137/147), kinds.ts 91.7% (22/24), found.ts 99.0% (100/101), tools.ts 100.0% (0/0), qa-ask.ts 98.4% (60/61), files.ts 97.6% (41/42), QaWorks.tsx 98.1% (156/159), given.ts 100.0% (0/0), Personal.tsx 98.0% (395/403), Settings.tsx 100.0% (17/17), agent.ts 100.0% (29/29), chat.ts 100.0% (1/1), changes.ts 100.0% (8/8), notices.ts 100.0% (4/4), qa.ts 97.2% (104/107), tune.ts 100.0% (1/1), ui.ts 100.0% (73/73), workspaces.ts 100.0% (6/6), Again.tsx 100.0% (2/2), Chat.tsx 85.2% (23/27), Find.tsx 100.0% (7/7), Markdown.tsx 98.5% (67/68), Seen.tsx 100.0% (2/2), Code.tsx 100.0% (9/9), Composer.tsx 97.7% (130/133), Mentions.tsx 97.8% (91/93), Rail.tsx 100.0% (26/26), StateLabel.tsx 100.0% (19/19), Workspace.tsx 93.5% (29/31), WorkspaceList.tsx 100.0% (30/30), BotCorner.tsx 100.0% (47/47), Halves.tsx 100.0% (6/6), WorkTrees.tsx 100.0% (32/32), Works.tsx 100.0% (17/17), FlowPanel.tsx 97.9% (47/48), TestsTab.tsx 100.0% (11/11), Libretto.tsx 98.6% (68/69), mention.ts 100.0% (6/6), items.ts 100.0% (8/8), QaRun.tsx 100.0% (39/39), QaScreen.tsx 96.8% (151/156), Sample.tsx 100.0% (80/80), ui.tsx 100.0% (38/38), own.ts 100.0% (73/73); survivors justified in the allowlist
- [x] the bots in the dock and the number on the icon · Closes: W1881, W1889
  Evidence: src/renderer/qa and src/renderer/dock green; driven in the app in light and dark · Mutation: App.tsx 93.2% (137/147), kinds.ts 91.7% (22/24), found.ts 99.0% (100/101), tools.ts 100.0% (0/0), qa-ask.ts 98.4% (60/61), files.ts 97.6% (41/42), QaWorks.tsx 98.1% (156/159), given.ts 100.0% (0/0), Personal.tsx 98.0% (395/403), Settings.tsx 100.0% (17/17), agent.ts 100.0% (29/29), chat.ts 100.0% (1/1), changes.ts 100.0% (8/8), notices.ts 100.0% (4/4), qa.ts 97.2% (104/107), tune.ts 100.0% (1/1), ui.ts 100.0% (73/73), workspaces.ts 100.0% (6/6), Again.tsx 100.0% (2/2), Chat.tsx 85.2% (23/27), Find.tsx 100.0% (7/7), Markdown.tsx 98.5% (67/68), Seen.tsx 100.0% (2/2), Code.tsx 100.0% (9/9), Composer.tsx 97.7% (130/133), Mentions.tsx 97.8% (91/93), Rail.tsx 100.0% (26/26), StateLabel.tsx 100.0% (19/19), Workspace.tsx 93.5% (29/31), WorkspaceList.tsx 100.0% (30/30), BotCorner.tsx 100.0% (47/47), Halves.tsx 100.0% (6/6), WorkTrees.tsx 100.0% (32/32), Works.tsx 100.0% (17/17), FlowPanel.tsx 97.9% (47/48), TestsTab.tsx 100.0% (11/11), Libretto.tsx 98.6% (68/69), mention.ts 100.0% (6/6), items.ts 100.0% (8/8), QaRun.tsx 100.0% (39/39), QaScreen.tsx 96.8% (151/156), Sample.tsx 100.0% (80/80), ui.tsx 100.0% (38/38), own.ts 100.0% (73/73); survivors justified in the allowlist
- [x] the panel with its code first and its tests, and no worktree among the files · Closes: W1890, F18
  Evidence: src/renderer/qa and src/renderer/dock green; driven in the app in light and dark · Mutation: App.tsx 93.2% (137/147), kinds.ts 91.7% (22/24), found.ts 99.0% (100/101), tools.ts 100.0% (0/0), qa-ask.ts 98.4% (60/61), files.ts 97.6% (41/42), QaWorks.tsx 98.1% (156/159), given.ts 100.0% (0/0), Personal.tsx 98.0% (395/403), Settings.tsx 100.0% (17/17), agent.ts 100.0% (29/29), chat.ts 100.0% (1/1), changes.ts 100.0% (8/8), notices.ts 100.0% (4/4), qa.ts 97.2% (104/107), tune.ts 100.0% (1/1), ui.ts 100.0% (73/73), workspaces.ts 100.0% (6/6), Again.tsx 100.0% (2/2), Chat.tsx 85.2% (23/27), Find.tsx 100.0% (7/7), Markdown.tsx 98.5% (67/68), Seen.tsx 100.0% (2/2), Code.tsx 100.0% (9/9), Composer.tsx 97.7% (130/133), Mentions.tsx 97.8% (91/93), Rail.tsx 100.0% (26/26), StateLabel.tsx 100.0% (19/19), Workspace.tsx 93.5% (29/31), WorkspaceList.tsx 100.0% (30/30), BotCorner.tsx 100.0% (47/47), Halves.tsx 100.0% (6/6), WorkTrees.tsx 100.0% (32/32), Works.tsx 100.0% (17/17), FlowPanel.tsx 97.9% (47/48), TestsTab.tsx 100.0% (11/11), Libretto.tsx 98.6% (68/69), mention.ts 100.0% (6/6), items.ts 100.0% (8/8), QaRun.tsx 100.0% (39/39), QaScreen.tsx 96.8% (151/156), Sample.tsx 100.0% (80/80), ui.tsx 100.0% (38/38), own.ts 100.0% (73/73); survivors justified in the allowlist
