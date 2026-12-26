# Naming a file or another work with @

Tracker: none
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> añade mucha feature en el chat es importante que sea amigable nueva feature de interaccion con el exterior etc.... haz todo lo posible casos

> me gusta mucho desarolla todo esto

## Reading

The second part of «bringing things in» of the approved chat sketch. Today a file is named by typing its whole path from memory, and another work by describing it.

## Decision log

### Session 2026-12-26
- Q: what is written in the message, `@path` or the path? → A: the path between backquotes. Claude Code opens its own list at a typed «@», and the Enter Atril sends after the text could choose from it instead of sending; plain text cannot (assumed)
- Q: what can be named? → A: the files of the work and the other works. Jira tasks and bots wait: the agent cannot open either by its name (assumed)
- Q: which files? → A: what git follows and what is new and not ignored, as they are when the list opens (assumed)
- Q: where does it open? → A: over the message box, as wide as it (assumed)
- Q: does the box stay at two lines? → A: no: driven in the app, naming a work filled them and hid the words before. It grows (assumed)

## Outcomes

- Typing «@ses» in the message box shows the files whose path has it and the works whose name has it; Enter writes the chosen one and the person goes on writing.

## Scope boundaries

In: the message box of a work, for a message.

Out: Jira tasks, bots, folders, lines of a file (the code has its own requests, W1601); the box while it answers a question; the bots' conversations.

## Constraints

- The window asks main for the names; main runs git in the work's folder, reads no file and trusts no name.
- `src/main/index.ts` is at its limit of lines: the handler is registered with the conversation's.

## Prior decisions

- The path between backquotes, as in the log.

## Task breakdown

1. The list opens, is filtered, and a file is written into the message.
2. The other works are in it too.
3. The box grows with its words.

## Verification criteria

- **W1611** While the box is for a message (W1605), when the person types «@» at the start or after a space or a line break, the box shall show over itself a list of what can be named, which follows what is typed after the «@» up to the next space or line break: at most eight files, first those whose name starts with it, then those whose name has it, then those whose path has it, whatever the case or the accents; the shorter path first, then by alphabet. The list shall go with Escape, which leaves the words and does not open again for that «@», when nothing matches, when the caret leaves that word, and when the focus leaves the box. An «@» inside a word shall open nothing, nor shall one that was not typed now: pasted, already there when the caret comes to it, or in words that waited for their work (W1609). Ceiling: one test holds a case per clause.
  Proof: src/renderer/mention.test.tsx an at sign offers the files of the work
- **W1612** While the list is open, ↓ and ↑ shall move through it, round its ends, Enter and Tab alone, with no other key held, shall choose the marked one, the first at first, and a press shall choose the pressed one, without the box losing the focus; ⌘↩ shall send as always. Choosing a file shall put its path between backquotes, and a space if there is none after, in the place of the «@» and what follows it up to that space or line break, with the caret after. The box shall tell a screen reader that it has a list, whether it is open and which one is marked. Ceiling: one test holds a case per clause.
  Proof: src/renderer/mention.test.tsx what is chosen is written in its place
- **W1613** The list shall have, after its files, up to four of the other works whose name or branch matches, in the order of W1611 with the branch in the path's place, each with its project; choosing one shall write its name, its branch and its folder: «{name}» (`{branch}`, `{folder}`), the folder from the work's own when they are side by side (`../{folder}`).
  Proof: src/renderer/mention.test.tsx another work can be named
- **W1614** When the window asks main for the files of a work, main shall answer the paths git follows and the new ones it does not ignore, each once, without those deleted from the disk nor those with a control character or a backquote in their path, at most 20,000; for a work that does not exist, or when git fails, none.
  Proof: src/main/named.test.ts the files of a work are what git knows
- **W1615** The message box shall grow with its words from two lines to a third of the window's height, less in one under 840 px high but never under three lines, and scroll from there. Ceiling: the test reads the style; the size was measured in the app.
  Proof: src/renderer/look.test.ts the message box grows with its words

## Approach

### Summary

`src/main/named.ts` lists the files; `src/renderer/mention.ts` holds two pure functions, the word under the caret and the order of what matches; `Mentions.tsx` draws the list and `Composer.tsx` gives it the keys.

### Technical context

Electron, React 19, TypeScript; vitest with jsdom. Touches `src/main/chat.ts` (registers), `src/preload/api.ts` and `index.ts` (`chat.names`), `Composer.tsx`, `styles.css`, `i18n-es.ts`. Real git in main's test, so it goes with the slow ones.

### The approach

The list is asked for once for each «@» opened, and filtered in the window. Typing an «@» keeps where it is; the list is open while that place is kept, and it is let go on choosing, on Escape, and when the caret or the focus leaves its word. It lives in the box, so changing work lets it go. The options are `role="option"` in a `role="listbox"`; the box keeps the focus and points at the marked one with `aria-activedescendant`.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| `@path`, for Claude Code to attach the file | its own list could take the Enter that sends |
| filtering in main at each key | a round trip a key, for a list that fits in memory |
| the command palette's list | it is a dialog, and takes the focus from the words |

### Risks

| Risk | What catches it |
|---|---|
| a repo with a hundred thousand files | the ceiling of 20,000 (W1614) |
| the list hides the end of the conversation | it is over the box, at most twelve rows, and it scrolls past half the window's height; driven at 900 × 640 |

### Validation and rollback

The two tests of the window with a list given, and main's with real git. One revert; nothing is stored.

### Complexity deliberately kept

None.

### Review findings of the contract

One cold spec-reviewer, four findings, all settled above: the works' own cap (W1613), what ends the word (W1611, W1612), when the list opens (W1611), and the keys held with Enter (W1612).

## Review findings of the work

One cold work-reviewer, six findings, all fixed: the mark of the «@» before stayed, and Enter could write another file; a line break taken for the space; a mark past the end of a shorter list; the height said in the contract; an «@» of an answer kept; two clauses with no case. Its question about the list's scroll bar was a real one, and is fixed too.

## Checklist

- [x] a file of the work is named with @ · Closes: W1611, W1612, W1614
  Evidence: whole unit project 1100 passed on main before the last cases, and 42 of the files these touch with them; the mutation run whole again with every survivor justified; driven in the real app at two window sizes and both themes, reading back what reached the agent's terminal · Mutation: Mentions.tsx 96.9% (156/161), items.ts 100.0% (4/4), chat.ts 100.0% (1/1), named.ts 100.0% (45/45), index.ts 100.0% (2/2), Composer.tsx 100.0% (6/6), mention.ts 100.0% (43/43); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] another work is named with @ · waits on box 1 · Closes: W1613
  Evidence: whole unit project 1100 passed on main before the last cases, and 42 of the files these touch with them; the mutation run whole again with every survivor justified; driven in the real app at two window sizes and both themes, reading back what reached the agent's terminal · Mutation: Mentions.tsx 96.9% (156/161), items.ts 100.0% (4/4), chat.ts 100.0% (1/1), named.ts 100.0% (45/45), index.ts 100.0% (2/2), Composer.tsx 100.0% (6/6), mention.ts 100.0% (43/43); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] what a name writes can be read in the box · Closes: W1615
  Evidence: whole unit project 1100 passed on main before the last cases, and 42 of the files these touch with them; the mutation run whole again with every survivor justified; driven in the real app at two window sizes and both themes, reading back what reached the agent's terminal · Mutation: Mentions.tsx 96.9% (156/161), items.ts 100.0% (4/4), chat.ts 100.0% (1/1), named.ts 100.0% (45/45), index.ts 100.0% (2/2), Composer.tsx 100.0% (6/6), mention.ts 100.0% (43/43); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
