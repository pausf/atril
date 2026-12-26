# Finding what was said

Tracker: none
Targets: workspaces
Durable decisions: the two in Prior decisions below

## The ask, verbatim

> añade mucha feature en el chat es importante que sea amigable nueva feature de interaccion con el exterior etc.... haz todo lo posible casos

(landing 7 of `visual-chat`, first half: «keep a message, search in the conversation»)

## Reading

A conversation of days is long, and what matters in it is one sentence. It has to be found by a word, or be at hand because it was kept.

## Decision log

### Session 2026-12-26

- Q: one screen for searching and another for what is kept? → A: one place, opened with ⌘F: with nothing written it shows what is kept, with words, what matches (assumed). If wrong: a second button.
- Q: only what is loaded, or the whole conversation? → A: the whole of it, read in main (assumed): what is loaded is only the last sixty messages.
- Q: all the works? → A: no, that is `search-everything`, queued apart (assumed).
- Q: where is what is kept? → A: with its words, in Atril's folder, so it is still there when Claude Code deletes the conversation (assumed).
- Q: dictate and suggested next steps? → A: another change; nothing here waits on them (assumed).

## Outcomes

- ⌘F in a conversation opens a box; a word gives the messages that say it, the latest first, each with who said it, when and the words around; a press goes to that message, however far back it is.
- A message is kept with one press under it, and is found in the same place, also after the conversation is gone.

## Scope boundaries

- In: what the person and the agent said in the conversation of the work that is open.
- Out: a sent text that has not arrived yet; other works and closed ones (`search-everything`); what the tools did and answered; searching by meaning (it would spend the plan); notes or names on what is kept; replacing.

## Constraints

- No Claude call and nothing sent out: main reads the transcript, read only, as W1462 does.
- What is written in a transcript is data: it is shown as text, never as Markdown nor as an address, in the list.
- A conversation can be of hundreds of megabytes: a search is dropped as soon as another one is asked for.

## Prior decisions

- Capitals and accents do not count: «sesion» finds «Sesión». The words are looked for as one piece, as they are written. Ceiling: words that another mark splits (`_se_sión`, a link) are not found.
- What is kept is a copy of the words with the id of its message, and not only its id: the transcript is Claude Code's, which deletes it by itself after some weeks.

## Task breakdown

- Searching the conversation, and going to a message further back.
- Keeping a message.

## Verification criteria

- **W1646** When the window asks main for words in a work's conversation, main shall answer the messages of the person, their answers to questions included, and of the agent that have them, the latest first, 100 at most and whether there are more, each with its id, its time, who said it and a piece: up to 60 characters before and after the first match, with every run of spaces and line breaks as one space, and where in it the match is. Capitals, accents and the marks of Markdown for bold, code and headings shall not count, nor be in the piece, and the files under the person's words (W1608) are not words. It shall look for the words with the spaces around taken out, their first 200 characters; for fewer than 2 it shall answer none. When the same window asks again before the answer, the earlier search shall stop reading and answer null. A transcript that cannot be read shall answer the same `unreadable` as its page (W1462).
  Proof: src/main/chat-find.test.ts the words are found in the whole conversation
  Proof: src/main/chat-find.test.ts a new search stops the one before
- **W1647** When the person presses ⌘F, «Buscar en la conversación» in the menu «Trabajo», while a work is on screen in «Uno», its conversation shall show, also from its terminal, with a box above it and the focus in it, «Buscar en la conversación»; otherwise the entry shall be disabled. 200 ms after the last key it shall search, and show the matches as a list of buttons with who, when and the piece with the match marked, «Buscando…» meanwhile, «Nadie ha dicho eso aquí» with none, «Hay más: escribe algo más concreto» when there are more, and «No puedo leer esta conversación» when it cannot be read. With fewer than 2 characters it shall show no matches and no words of there being none. An answer to words that are no longer the ones written shall not be shown. ⌘F again shall go to the box and select what is written. Escape with the focus in the box or its list, or «Cerrar», shall close it, and the focus shall go to the messages. Going to another work closes it.
  Proof: src/renderer/chat/find.test.tsx a word is found in the conversation
  Proof: src/renderer/chat/find.test.tsx searching the conversation is in the menu
- **W1648** When a match is pressed, the conversation shall show that message, asking for the pages before one after another until it is there and drawing them at once, saying «Buscándolo…» meanwhile; then it shall scroll it to the top of what is seen, or as near as the end lets it, put the focus on it, outline it in the accent until another one is pressed or the box is closed, and mark the match in it where its text has it in one piece. From then on, and until the person goes to the end, new messages shall not move what is seen, and are told by «Mensajes nuevos» as when reading further up (W1468). When the pages end without it, it shall say «Ese mensaje ya no está en la conversación», until other words are written. The box stays open; closing it while it asks stops asking. Ceiling: where it is left on screen is seen in the app, as jsdom has no layout.
  Proof: src/renderer/chat/find.test.tsx it goes to a message however far back it is
  Proof: src/renderer/chat/find.test.tsx it goes to a message that is still being written
  Proof: src/renderer/chat/find.test.tsx a match near the end stays where it was left when more comes
  Proof: src/renderer/chat/find.test.tsx closing it while it asks stops asking
- **W1649** Under each message of the transcript, the agent's, the person's and their answers, and not under one still being sent, there shall be «Guardar», shown as pressed when it is kept; a press shall keep it, or take it away, in `$ATRIL_HOME/kept/<work>.json`, with the message's id, time, who said it and its words, without the files under them and cut to 20,000 characters. With 200 kept in the work it shall say «No caben más: quita alguno» and keep nothing. Two presses at once shall leave both. A file that cannot be understood shall be renamed to `<work>.damaged-<time>.json` and start empty; one that cannot be read or written shall change nothing, and the press shall say «No se ha guardado».
  Proof: src/main/kept.test.ts what is kept is there after closing Atril
  Proof: src/main/kept.test.ts two at once, one too many, and a file that is damaged or cannot be written
  Proof: src/renderer/chat/find.test.tsx a message is kept from under it
- **W1650** While fewer than 2 characters are written in the box of W1647, it shall show what is kept in the work, the latest message first, each as a match without mark, with the start of its words, and «Quitar»; with none, «Lo que guardes estará aquí». A press goes to the message as W1648; when it is no longer there, or the conversation cannot be read, it shall show its whole words under it, as text.
  Proof: src/renderer/chat/find.test.tsx what is kept is found again, also without its conversation

## Approach

`src/main/chat-find.ts`: `findIn(id, words, live)` goes through `chatPage` from the last page back, folding each text one character for one so that places are the same (`fold`), and looks at `live()` between pages. `src/main/kept.ts`: read, and change behind a chain of promises, written to a temporary file and renamed; unlike `qa-targets.ts`, a damaged file is put aside and one that cannot be read is not written over (as W144). Channels `atril:chat:find`, `atril:chat:kept`, `atril:chat:keep`, all served from `serveChat`.

In the window: `src/renderer/chat/Find.tsx`, the box and its list, in the conversation's own column over the messages. `Chat.tsx` gets an empty mark before each message to find it by, and a `goal`: while there is one that is not among the messages, each page that comes asks for the one before. The match is marked with the browser's own `CSS.highlights`, which changes nothing of what is drawn. «Guardar» goes in the row of `Again`, with what is kept by context, as `Places`.

| Considered | Why it lost |
|---|---|
| The browser's own search in the page (`findInPage`) | it only sees what is loaded, and finds the menus too |
| An index of the conversation on disk | one more copy to keep up to date; reading 100 MB backwards takes about a second |
| Going from match to match with arrows | without a list nobody knows which one is worth the trip |

| Risk | What catches it |
|---|---|
| the pages drawn one by one took 48 s for 5,000 messages; gathered and drawn once, 3.3 s | measured in the real app with `find-rec.mjs big`; the ceiling stays in the thousands |
| the window moves by itself after going to a message | the test that sends a new message after it |

The menu's entry is enabled with the condition of «Código del trabajo», so nothing new goes to main. The accents' folding is of its own, one character for one: the one of the palette changes the length, and the place of the match would be lost.

Rollback: one revert; the `kept` folder stays and nobody reads it.

## Review findings

A cold work-reviewer ran the eleven proofs (all green) and found six; all fixed:

1. blocks · rare · sticks: a conversation that stops being readable while it is on screen, and a press on a message of it, took the window down. Fixed.
2. should-fix · sometimes · sticks: «Ese mensaje ya no está…» and «No se ha guardado» stayed over the searches that came after. Fixed.
3. should-fix · sometimes · sticks: the list of files at the end of an agent's message was not searched. Fixed.
4. nit · always · sticks: two behaviours of going to a message with no test that needed them. Tests added; the code was right.
5. nit · rare · sticks: Korean and Japanese were cut to their first piece, as if they had accents. Fixed.
6. nit · rare · sticks: a match whose accents come apart was found and not marked. Fixed.

## Checklist

- [x] a word is found, and the conversation goes to it · Closes: W1646, W1647, W1648
  Evidence: unit and slow projects green; the tests of W1646–W1650 seen red, then green · Mutation: chat-find.ts 100.0% (65/65), kept.ts 98.0% (100/102), menu.ts 100.0% (10/10), words.ts 100.0% (36/36), App.tsx 100.0% (4/4), Again.tsx 100.0% (31/31), Chat.tsx 92.0% (126/137), Find.tsx 98.8% (171/173), Workspace.tsx 86.7% (39/45), chat.ts 100.0% (2/2); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] a message is kept, and shown in the box while nothing is searched · waits on box 1 · Closes: W1649, W1650
  Evidence: unit and slow projects green; the tests of W1646–W1650 seen red, then green · Mutation: chat-find.ts 100.0% (65/65), kept.ts 98.0% (100/102), menu.ts 100.0% (10/10), words.ts 100.0% (36/36), App.tsx 100.0% (4/4), Again.tsx 100.0% (31/31), Chat.tsx 92.0% (126/137), Find.tsx 98.8% (171/173), Workspace.tsx 86.7% (39/45), chat.ts 100.0% (2/2); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
