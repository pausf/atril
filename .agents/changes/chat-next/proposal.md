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

A cold reader found, before any code, that an end of turn with a question is `needs-you` and never `done` (W219), as is any end in Entrada, Spec or Plan (W1161): the first draft's «Sí, adelante» would never have been seen. Settled here: both states. Also settled: a message just sent hides the group, a turn that ends in tools offers nothing, only `Bash` is a command, any edited file counts, and «Mensajes nuevos» goes first.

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

- **W1651** While the conversation is on screen with its end in sight or nothing new under it, its work's agent is `done`, or is `needs-you` and waits neither for a permission nor for a question with options, the last message is words of the agent, nothing was sent from the box after it, and the message box takes messages (W1619) and has neither words nor files, there shall be under the messages a group «Respuestas rápidas» with a button for each of these that holds for the last turn, the first three, in this order: «Sí, adelante», when that message ends in a question mark, with no letter nor number after it; «Arregla lo que ha fallado», when the turn's last step failed; «Pasa las pruebas», when a step of the turn edited a file (Edit, Write, MultiEdit, NotebookEdit; one that failed did not) and no `Bash` came after the last of them; «Explícame lo que has cambiado», when a step of the turn edited a file. With none there shall be no group. A turn goes from the person's last message, as in W1600.
  Ceiling: one test holds a case per clause.
  Proof: src/renderer/chat/next.test.tsx a turn that ends offers what is usually answered
- **W1652** When one of them is pressed, its words shall be in the message box with the focus at their end, nothing shall be sent, and the group shall be gone until the box is empty again.
  Ceiling: one test holds a case per clause.
  Proof: src/renderer/chat/next.test.tsx a suggestion is written and not sent

## Approach

`src/renderer/chat/turns.ts` gets `nextOf(messages)`: the last turn cut as `turnsOf` cuts it, and which of the four hold. `src/renderer/chat/Next.tsx` draws them, reads the draft with `useDraft` and writes it with `setDraft`, both of `src/renderer/given.ts`; `Chat.tsx` puts it last in its section, over the box of `Composer`. The words are the interface's, so they go to the agent in the person's language.

| Considered | Why it lost |
|---|---|
| Asking Haiku for them | it spends the plan at every turn, for four phrases |
| Under the last message, inside what scrolls | out of sight as soon as the person reads further up |

| Risk | What catches it |
|---|---|
| a row that comes and goes moves what is being read | the conversation follows its end when its box changes size (W1468); seen in the app |

Rollback: one revert; nothing is stored.

## Review findings

A cold work-reviewer ran both proofs (green) and found four:

1. should-fix · sometimes · self-heals: with a question of several options pending, the group was under its card, and sending from it would have taken the question away. Fixed: what the agent waits for is asked.
2. should-fix · rare · sticks: a text the transcript never shows as said (`!git status`) hid the group for good. Fixed: only what was sent after the last message counts.
3. should-fix · always · sticks: no case with a box that takes nothing, nor further up with nothing new. Added.
4. nit · rare · self-heals: of a turn that begins in a page not loaded, an edit up there is not seen. Accepted: at most a suggestion is missing, and loading that page brings it.

## Checklist

- [x] a turn that ends offers what is usually answered · Closes: W1651, W1652
  Evidence: the two proofs of `next.test.tsx` were seen red before the code and pass now, with a third for the cases mutation asked for; driven in the app at 1240 and 900 wide, light and dark · Mutation: Chat.tsx 88.0% (22/25), Next.tsx 100.0% (67/67), turns.ts 100.0% (54/54); survivors justified in the allowlist
