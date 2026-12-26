# What is usually answered

Tracker: none
Targets: workspaces
Durable decisions: the one in Prior decisions below

## The ask, verbatim

> añade mucha feature en el chat es importante que sea amigable nueva feature de interaccion con el exterior etc.... haz todo lo posible casos

(landing 7 of `visual-chat`, second half: «suggested next steps»)

## Reading

When the agent finishes, the person nearly always answers one of a few things, and types it again each time.

## Decision log

### Session 2026-12-26

- Q: who thinks the suggestions, Claude? → A: no, Atril, by what it already knows of the turn (assumed): asking Claude would spend the plan at the end of every turn.
- Q: does a press send it? → A: no, it writes it in the box (assumed): nothing goes to the agent that the person has not seen written.
- Q: a button to dictate? → A: not here (assumed): the Mac already dictates in any text box with its own key, and a button for it cannot be tried without turning on the person's microphone.

A cold reader found, before any code, that an end of turn with a question is `needs-you` and never `done` (W219), as is any end in Entrada, Spec or Plan (W1161): the first draft's «Sí, adelante» would never have been seen. Settled here: both states. Also settled: a message on its way hides the group, a turn that ends in tools offers nothing, only `Bash` is a command, any edited file counts, and «Mensajes nuevos» goes first.

## Outcomes

- When a turn ends, up to three answers to it are over the message box; a press writes one there, to be sent or changed.

## Scope boundaries

- In: the conversation on screen.
- Out: suggestions by Claude; the person's own phrases; dictating; the terminal's view.

## Constraints

- No Claude call, and nothing new read from main.

## Prior decisions

- A suggestion is written in the box and never sent by its press.

## Task breakdown

- Suggestions at the end of a turn.

## Verification criteria

- **W1651** While the conversation is on screen with its end in sight or nothing new under it, its work's agent is `done` or `needs-you`, the last message is words of the agent (not a stretch of tools, which is how a permission or a question with options leaves it), nothing sent is on its way (W1474), and the message box takes messages (W1619) and has neither words nor files, there shall be under the messages a group «Respuestas rápidas» with a button for each of these that holds for the last turn, the first three, in this order: «Sí, adelante», when that message ends in a question mark, with no letter nor number after it; «Arregla lo que ha fallado», when the turn's last step failed; «Pasa las pruebas», when a step of the turn edited a file (Edit, Write, MultiEdit, NotebookEdit; one that failed did not) and no `Bash` came after the last of them; «Explícame lo que has cambiado», when a step of the turn edited a file. With none there shall be no group. A turn goes from the person's last message, as in W1600.
  Ceiling: one test holds a case per clause.
  Proof: src/renderer/chat/next.test.tsx a turn that ends offers what is usually answered
- **W1652** When one of them is pressed, its words shall be in the message box with the focus at their end, nothing shall be sent, and the group shall be gone until the box is empty again.
  Ceiling: one test holds a case per clause.
  Proof: src/renderer/chat/next.test.tsx a suggestion is written and not sent

## Approach

`src/renderer/chat/turns.ts` gets `nextOf(messages)`: the last turn cut as `turnsOf` cuts it, and which of the four hold. `src/renderer/chat/Next.tsx` draws them, reads the draft with `useDraft` and writes it with `setDraft`, both of `src/renderer/given.ts`; `Chat.tsx` puts it last in its section, over the box of `Composer`, with its key by the last message. The words are the interface's, so they go to the agent in the person's language.

| Considered | Why it lost |
|---|---|
| Asking Haiku for them | it spends the plan at every turn, for four phrases |
| Under the last message, inside what scrolls | out of sight as soon as the person reads further up |

| Risk | What catches it |
|---|---|
| a row that comes and goes moves what is being read | the conversation follows its end when its box changes size (W1468); seen in the app |

Rollback: one revert; nothing is stored.

## Checklist

- [ ] a turn that ends offers what is usually answered · Closes: W1651, W1652
