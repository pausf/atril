# search-everything

Tracker: none
Targets: workspaces
Durable decisions: the three in Prior decisions below

## The ask, verbatim

> haz todo

(said on 2026-12-24 to the list of proposals this one comes from)

## Reading

Find in which conversation something was decided, without remembering in which work it was.

## Decision log

### Session 2026-12-26

- Q: where is it looked for? → A: in the ⌘K palette, under what it already finds: it is the one box of the whole app (assumed; a screen of its own would be one more place to learn)
- Q: closed works too? → A: not in this change: closing a work drops where its conversations are (W92), so there is nothing to read yet; keeping it is a change of its own (assumed)
- Q: contracts and code too? → A: no: only what was said, as W1646 (assumed)
- Q: when is it searched? → A: 400 ms after the last key and from 3 letters on, because each search reads every conversation from disk (assumed)

## Outcomes

- With ⌘K open, a person who types words said in any open work sees, under the usual results, who said them, in which work and with which words around.
- Choosing one opens that work with its conversation at that message, with the words marked.

## Scope boundaries

In: the messages of the works in Atril's list, the talks about a project included; reading only.

Out: closed works; contracts, code and tools' output; keeping an index on disk; a filter by work or date; messages from other apps.

## Constraints

- No Claude call, and nothing leaves the Mac.
- The palette answers its own items at once, as today: the conversations never make them wait.
- The words are searched as W1646 does, by its same code.
- Only the last words asked for matter: an older search stops at its next page.

## Prior decisions

- The palette is the one search of the whole app; ⌘F is the one of the conversation on screen (assumed, 2026-12-26).
- No index on disk: the conversations are read each time. Ceiling: with some hundred MB of conversations the answer takes seconds; then, an index of texts by file and size (assumed, 2026-12-26).
- One work gives at most 5 messages and all of them 30: the palette is to get to a work, and ⌘F goes on from there (assumed, 2026-12-26).

## Task breakdown

- the words are looked for in every work
- the palette shows them and goes to one

## Verification criteria

- **W1662** When the window asks for words of at least 3 characters once W1646's cleaning is done, main shall answer the messages that have them, by W1646's match, in the conversations of every work in Atril's list, each with its work's id: per work its 5 latest, and of all of them the 30 latest by their time.
  Proof: src/main/chat-find.test.ts what was said is found whatever the work
- **W1663** If a work's conversation cannot be read, then the search shall leave that work out and answer the rest.
  Proof: src/main/chat-find.test.ts a conversation that cannot be read does not stop the rest
- **W1664** When the same window asks for other words while a search goes on, the search shall read no further page and answer null.
  Proof: src/main/chat-find.test.ts only the last words asked for go on
- **W1665** When 400 ms have gone by since the last change of what is typed in the palette and it has at least 3 characters, the palette shall ask main for it, once, and meanwhile keep showing its own items.
  Proof: src/renderer/palette/said.test.tsx what was said in any work is found from the palette
- **W1666** (amends W55: its 50 are of the palette's own items) When the answer to what is typed comes, the palette shall add, after its own items and as options of the same list, one per message, whatever number of its own there is, with who said it, the words with what is around them, the work's name and the kind «Mensaje»; an answer to other words, or a failed one, adds nothing.
  Proof: src/renderer/palette/said.test.tsx what was said in any work is found from the palette
- **W1667** While what is typed is to be searched (W1665), from the key pressed until its answer, and nothing else matches, the palette shall say «Buscando en las conversaciones…» in place of «Nada coincide con «…»».
  Proof: src/renderer/palette/said.test.tsx nothing is said to be missing while it is still looked for
- **W1668** When a message is chosen, Atril shall open its work with the conversation on screen, also from its terminal and when that work is the one already open, with the box of W1647 open and holding the words, and go to that message as W1648 does; if it is no longer there, the box shall say so while it holds those words.
  Proof: src/renderer/palette/said.test.tsx a message chosen in the palette is gone to in its work
- **W1670** (amends W55, W744) Each workspace item's label shall be «{name} · {repo}», its name the one the sidebar gives it: its title, or its branch when it has none; typing words of its branch shall keep it all the same.
  Proof: src/renderer/palette/said.test.tsx a work is in the palette by the name it has everywhere
- **W1669** When a message is chosen in the palette, or the search of the conversation is asked for (W1647), with the enlarged code open, Atril shall close it: it covers the conversation.
  Proof: src/renderer/palette/said.test.tsx the enlarged code makes room for the conversation

## Approach

### Summary

`chat-find.ts` gains a second handler that runs its same reader over every recorded work, a few at a time, and the palette asks for it after its own instant results. Going to a message reuses the goal the conversation's own search sets.

### Technical context

Electron main reads the transcripts by pages with `pageOf` (`chat.ts`); the palette is `src/renderer/palette/Palette.tsx` with its items built in `items.ts`; the goal lives in `Chat.tsx` (`Goal`). About ten files.

### The approach

- `findIn` takes how many to stop at (100 today) and stays the only matcher. `findAll(pageOf, ids, words, live)`: works are read four at a time; each goes back page after page until it has 5 or its conversation ends; an `unreadable` page or a rejection gives none; the joined list is sorted by `at`, the latest first, and cut at 30. Channel `atril:chat:find-all`, with its own «last» map by window, apart from ⌘F's.
- `Palette` gets `find` and `openMessage` as props. An effect with a 400 ms timer asks; the answer is kept with the words it is of. Its rows are `PaletteItem`s of kind `message` appended after `filterItems`, so arrows, Enter and the count need nothing new. A row has two lines: who, the last 30 characters of what is before, the match in `<mark>`, what is after; and under it the work, with the same label its own item has. A message of a work the palette has no item for is not shown.
- Choosing: `App` opens the work and hands `Workspace` a `goTo` `{ of, id, words }`, that `Workspace` takes once and gives back: it shows the chat if the terminal was on screen and opens the search as ⌘F does, with those words in its box and the goal already `looking`. From there W1647 and W1648 do all, the way out and the message that is gone included.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| A search screen of its own | One more place to learn, for what one box already does |
| An index in SQLite | A second copy of private conversations to keep right, before anybody has measured that reading is slow |
| Opening ⌘F with the words written and nothing chosen | Two steps to a message that was already chosen |

### Risks

| Risk | What catches it |
|---|---|
| Reading every conversation takes long | Its own items never wait; the time is measured with 10 works of 5,000 messages in the real app before landing |
| Keys typed fast start many searches | W1664 and W1665 |
| The chosen message is no longer in the conversation | W1648 already says so |

### Validation and rollback

New tests in `chat-find.test.ts` and `said.test.tsx`; the goal's test must be seen red without the effect in `Chat`. Rollback: one revert, nothing is stored.

### Complexity deliberately kept

None.

## Review findings

A cold work-reviewer ran the eight proofs (all green) and found three; all fixed, the two of code with a test seen red:

- a message chosen in the palette was gone to again on coming back from the terminal
- a kept message that was gone was still spoken of after removing it
- the user map named the works by their branch

## Checklist

- [x] what was said in any work is found from the palette and gone to · Closes: W1662, W1663, W1664, W1665, W1666, W1667, W1668, W1669, W1670
  Evidence: found, gone to and marked in the real app, on video; the tests of said.test.tsx and chat-find.test.ts · Mutation: chat-find.ts 100.0% (42/42), App.tsx 100.0% (16/16), Chat.tsx 86.7% (13/15), Find.tsx 100.0% (20/20), Workspace.tsx 95.0% (57/60), Palette.tsx 96.9% (63/65), items.ts 95.0% (19/20), chat.ts 100.0% (1/1); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
