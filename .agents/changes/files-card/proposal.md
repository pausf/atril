# The changed files, in the chat

Tracker: conversation
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## The ask

«Molaría en Atril en el chat tener esto del código diferente pero que le pueda decir abrirlo fichero por ejemplo» (30 December, with a picture of a chat that shows a diff).

## The reading

When a turn ends the chat already has a card per file (W1600), but it says only how many lines changed: to see them one has to leave the conversation. The change is to be read where it is told, and the file opened from there.

## Decision log

### Session 2026-12-30

- Q: beside the cards of today, or in their place? → A: in their place: two lists of the same files is noise (assumed)
- Q: the box of a note inside the card too? → A: no: pressing a line's number opens the file at that line with the box ready, the one there is (assumed). If wrong: the box is drawn under the line
- Q: and on the phone? → A: its «Changes» tab already unfolds each file and takes notes (PH40); nothing here (assumed)

## Outcomes

- Under what the agent said, one card lists the files of the turn; pressing one unfolds its change there.
- «Open file» takes the file to its tab beside the chat.

## Scope boundaries

In: the card of the turn, on the Mac. Out: the phone, other apps to open the file with, colouring the code by language.

## Constraints

- A file is asked for only when somebody unfolds it. The figures are the whole branch's, as today, and the card says so.

## Prior decisions

- **One card with rows, not a card per file**, 2026-12-30: an unfolded change needs the whole width.
- **A note is written in the file's tab**, 2026-12-30: one box, one place for the ones that wait.

## Task breakdown

- the card

## Verification criteria

- **W1600** (amended) A turn runs from a message the person wrote (an answer to a question, `asked`, is not one) to the next, and is over when there is a next, or when the agent's state is neither `working`, `needs-you` nor `paused` and is known, or the work is stopped. When a turn is over, the chat shall show after its last message one card with a row per file that a step of that turn edited (`Edit`, `Write`, `MultiEdit`, `NotebookEdit`) without failing and that is among the work's changes (W1493), in the order of the first edit, each with its name, its folder, «new» or «deleted» when it is, its lines added and removed, and a title that says that they are the whole branch's; past six the rest shall wait behind «{n} more». The card's head shall say how many files there are and, when they are more than one, the sum of their lines. While the work's changes are not known there shall be no card. Files that a subagent or a command changed have no row. Ceiling: one test holds a case per clause.
  Proof: src/renderer/chat/seen.test.tsx the files of a turn are one card
- **W1865** When the person unfolds a row of that card, the chat shall read that file (W1494) and show under the row its changed lines with three around each, their numbers and their sign, the stretches between folded into «{n} lines the same», and in the row a bar with where in the file the changes are; and read it again while unfolded when it is written again. A file with no lines to show shall say why, and one that could not be read shall say so with «Try again». Until it is unfolded, nothing shall be read. Ceiling: one test holds a case per clause.
  Proof: src/renderer/chat/seen.test.tsx a file of a turn unfolds its change
- **W1866** When the person presses «Open file» of a row, the file's tab shall open (W1499); when they press the number of a line that the file has now, it shall open at that line with the box to ask for something about it (W1503) open and the focus in it. Ceiling: one test holds what is pressed.
  Proof: src/renderer/chat/seen.test.tsx a file of a turn opens beside the chat
  Proof: src/renderer/code/asks.test.tsx a line come to with its box open is written at once

## Approach

### Summary

`Files` in `chat/Seen.tsx` becomes a list of `<details>`, each reading its file with `code.file` when it opens and drawing it with `folded` and the rows' look of the «Code» tab.

### Technical context

React 19, vitest with jsdom. Files: `chat/Seen.tsx`, `chat/Chat.tsx`, `code/Code.tsx` (two things exported), `styles.css`, `i18n-es.ts`.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Drawing the whole `Code` component in the card | it brings its file tabs, its bar of requests and its focus rules into a conversation |
| The diff of that turn only, from the steps | the steps do not say the lines of a `Write`, and the tab would tell another story |

### Risks

| Risk | What catches it |
|---|---|
| Unfolding at the end of the chat drags what is read out of sight | the chat's rule for `summary` presses (W1604's), seen in the real app |
| A long change fills the conversation | the change scrolls inside its own box |

### Validation and rollback

`pnpm check`, mutation on `Seen.tsx`, `Code.tsx` and `Chat.tsx`, a video of the real app. Rollback: one revert.

### Complexity deliberately kept

None.

## Checklist

- [ ] the card of the files, unfolded and opened · Closes: W1600, W1865, W1866
