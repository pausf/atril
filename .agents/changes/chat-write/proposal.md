Targets: workspaces
Durable decisions: the one in Prior decisions below

# Writing in the chat, and the files it names

> «Qué en el chat si te manda enlace etc....pueda abrir el finde de ficheros etc» · «Ok añadelo para desarrollar»

## Reading

The first of the approved groups of the chat: a «/» lists what can be asked of Claude Code, the arrow up brings back what was said, and a file a message names can be shown in Finder, opened or its path copied.

## Decision log

### Session 2026-12-30
- Q: a file the agent has changed? → A: pressing it still shows its code beside the chat, and a small arrow has the rest: no press more than today (assumed)
- Q: what may be opened? → A: only a file of the work that its program only shows; a script or an app is shown in Finder, never run (assumed)
- Q: which orders of Claude Code itself? → A: `/compact` alone; the others need its terminal (assumed)

## Outcomes

Nobody has to know a skill's name by heart, nor write twice what they said, nor look for a file by hand.

## Scope boundaries

In: the box of a work's chat and the messages of its conversation. Out: the phone, bots, «#», marking on a picture, and showing here a file that has not changed.

## Constraints

What a message says is untrusted: a name is resolved in main, links followed, before anything is done with it. No Claude calls.

## Prior decisions

- A file named in a message is never run by Atril: what opens is a closed list of kinds that a program only shows, without the permission to run, inside the work's folder.

## Task breakdown

- the «/» list
- the arrow up
- the files

## Verification criteria

- **W1891** While the box is for a message (W1605), when the person types «/» as its first character, the box shall show over itself, with the keys, the match and the closing of W1611, `/compact` and the skills and commands the person can invoke in that work's project, each with what it is for; one that is off, broken, hidden by another or not for people shall not be there; choosing one shall write it and a space. A «/» anywhere else opens nothing. Ceiling: one test holds a case per clause.
  Proof: src/renderer/mention.test.tsx a slash at the start offers what can be asked for
- **W1892** When a message of a work's conversation names, in inline code or in a link that is not a web address, with or without `:line` after it, a file or folder that is there, the name shall be a button with a menu to show it in Finder, to copy its path and, for a file of a kind that is only shown, to open it with its program; one that has changed keeps opening its code (W1499) and has the menu in an arrow beside it. If nothing can be done, then the menu shall say so.
  Proof: src/renderer/chat/files.test.tsx a file named in a message can be shown opened and copied
  Proof: src/renderer/chat/files.test.tsx a changed file keeps its press and has the rest beside
- **W1894** The main process shall do that only for a name that, with its links followed, is inside the work's folder or the person's, and shall open only one inside the work's, of a kind that is only shown and that has no permission to run.
  Proof: src/main/found.test.ts only what is really there is found and only what is shown opens
  Proof: src/main/found.test.ts each way does its own and an unknown one nothing
- **W1893** When the person presses the arrow up in an empty box, the box shall hold the last thing they said in that conversation, and one before with each press; the arrow down shall come back, to the empty box at the end; text that is being written shall not be changed.
  Proof: src/renderer/chat/recall.test.tsx the arrow up brings back what was said

## Approach

`Mentions` gains a second source for the «/». The arrow up reads what the chat has drawn, kept by work in the draft. The files are asked for in one call by page (`chat/files.ts`) and resolved in `src/main/found.ts`; the menu is the browser's own popover, anchored to the name.

### Alternatives

| Considered | Why it lost |
|---|---|
| the Mac's native menu | it cannot be seen in a test nor in a video, and a press on a changed file would cost one more |
| the list of `chat:names` | it leaves out what git ignores, which is where captures and reports are |

### Risks

| Risk | What catches it |
|---|---|
| a name that runs something | W1894: closed list of kinds, no permission to run, links followed |
| a disk of another machine is touched | the name is refused by its text before the disk is asked |

## Checklist

- [x] the «/» list and the arrow up · Closes: W1891, W1893
  Evidence: mention.test.tsx, recall.test.tsx, files.test.tsx and found.test.ts green; driven in the app · Mutation: App.tsx 93.2% (137/147), kinds.ts 91.7% (22/24), found.ts 99.0% (100/101), tools.ts 100.0% (0/0), qa-ask.ts 98.4% (60/61), files.ts 97.6% (41/42), QaWorks.tsx 98.1% (156/159), given.ts 100.0% (0/0), Personal.tsx 98.0% (395/403), Settings.tsx 100.0% (17/17), agent.ts 100.0% (29/29), chat.ts 100.0% (1/1), changes.ts 100.0% (8/8), notices.ts 100.0% (4/4), qa.ts 97.2% (104/107), tune.ts 100.0% (1/1), ui.ts 100.0% (73/73), workspaces.ts 100.0% (6/6), Again.tsx 100.0% (2/2), Chat.tsx 85.2% (23/27), Find.tsx 100.0% (7/7), Markdown.tsx 98.5% (67/68), Seen.tsx 100.0% (2/2), Code.tsx 100.0% (9/9), Composer.tsx 97.7% (130/133), Mentions.tsx 97.8% (91/93), Rail.tsx 100.0% (26/26), StateLabel.tsx 100.0% (19/19), Workspace.tsx 93.5% (29/31), WorkspaceList.tsx 100.0% (30/30), BotCorner.tsx 100.0% (47/47), Halves.tsx 100.0% (6/6), WorkTrees.tsx 100.0% (32/32), Works.tsx 100.0% (17/17), FlowPanel.tsx 97.9% (47/48), TestsTab.tsx 100.0% (11/11), Libretto.tsx 98.6% (68/69), mention.ts 100.0% (6/6), items.ts 100.0% (8/8), QaRun.tsx 100.0% (39/39), QaScreen.tsx 96.8% (151/156), Sample.tsx 100.0% (80/80), ui.tsx 100.0% (38/38), own.ts 100.0% (73/73); survivors justified in the allowlist
- [x] the files a message names · Closes: W1892, W1894
  Evidence: mention.test.tsx, recall.test.tsx, files.test.tsx and found.test.ts green; driven in the app · Mutation: App.tsx 93.2% (137/147), kinds.ts 91.7% (22/24), found.ts 99.0% (100/101), tools.ts 100.0% (0/0), qa-ask.ts 98.4% (60/61), files.ts 97.6% (41/42), QaWorks.tsx 98.1% (156/159), given.ts 100.0% (0/0), Personal.tsx 98.0% (395/403), Settings.tsx 100.0% (17/17), agent.ts 100.0% (29/29), chat.ts 100.0% (1/1), changes.ts 100.0% (8/8), notices.ts 100.0% (4/4), qa.ts 97.2% (104/107), tune.ts 100.0% (1/1), ui.ts 100.0% (73/73), workspaces.ts 100.0% (6/6), Again.tsx 100.0% (2/2), Chat.tsx 85.2% (23/27), Find.tsx 100.0% (7/7), Markdown.tsx 98.5% (67/68), Seen.tsx 100.0% (2/2), Code.tsx 100.0% (9/9), Composer.tsx 97.7% (130/133), Mentions.tsx 97.8% (91/93), Rail.tsx 100.0% (26/26), StateLabel.tsx 100.0% (19/19), Workspace.tsx 93.5% (29/31), WorkspaceList.tsx 100.0% (30/30), BotCorner.tsx 100.0% (47/47), Halves.tsx 100.0% (6/6), WorkTrees.tsx 100.0% (32/32), Works.tsx 100.0% (17/17), FlowPanel.tsx 97.9% (47/48), TestsTab.tsx 100.0% (11/11), Libretto.tsx 98.6% (68/69), mention.ts 100.0% (6/6), items.ts 100.0% (8/8), QaRun.tsx 100.0% (39/39), QaScreen.tsx 96.8% (151/156), Sample.tsx 100.0% (80/80), ui.tsx 100.0% (38/38), own.ts 100.0% (73/73); survivors justified in the allowlist
