# batuta-touch

Tracker: none
Targets: workspaces
Durable decisions: the five in Prior decisions below

## The ask, verbatim

> Lleva la cinco a batuta y tb la de arrastrar tarjeta y empezar

> Molaría una tarjeta decreo PR o MR y te lleve la sección de la MR abierta para ver los comments etc

The five were: the card of who gets a message shines; the message stops under the pointer and opens on a press; choosing an agent shows whom it has talked with; the questions have a number that takes you to them; and each question says what happens without an answer.

## Reading

Batuta stops being only looked at: a message can be held and followed, an agent says whom it has talked with, a question is one key away, a task begins by leaving it on its project, and an MR that an agent opens is one press away. The design stays as it is.

## Decision log

### Session 2026-12-30
- Q: what does a number do once there? → A: it still goes to another question and answers nothing; Tab, the arrows, Enter or the pointer answer (assumed; else «2» to go to the second would pick the second option of the first)
- Q: «si no contestas, haré esto»: does the agent do something by itself? → A: no; one that asks is really blocked, so the line says that it waits, and whether its subagents go on (assumed)
- Q: where are the tasks to start? → A: folded at the left, with their count (assumed)
- Q: a task with no project? → A: it takes the one it is left on, and its button chooses one in Tasks (assumed)
- Q: when does a new MR show? → A: when the agent stops, besides every 5 minutes (assumed)

## Outcomes

- I see who got a message, read it at my pace and open that work.
- I know whom an agent has talked with, and what they said last.
- I go from one question to the next with the keyboard, and never answer one by mistake.
- I start a task from Batuta, and see it begin there.
- From a work I open its MR, with its comments.

## Scope boundaries

In: Batuta on the Mac. Out: the phone; how Batuta looks with more than five projects, that waits for the person's choice; an answer given by a clock; keeping what agents told each other after Atril closes.

## Constraints

- A message still goes to one session only.
- Only tokens for the colours; both themes; still for who prefers less motion.
- Starting a task and giving it a project are those of Tasks (I41, I42), and not a second way.

## Prior decisions

- **A digit that took the person to a question answers nothing there** (assumed), 2026-12-30.
- **A question says what really happens without an answer; nothing is answered by a clock** (assumed), 2026-12-30.
- **What agents told each other is kept only while Batuta is open** (assumed), 2026-12-30. Its ceiling: opening Batuta again starts from what each work's activity still has.
- **A task is started from Batuta with what Tasks uses**, 2026-12-30, the user: «la de arrastrar tarjeta y empezar».
- **An MR is a work's by its branch and its project, never by the branch alone**, 2026-12-30, and that rule is written once, in `src/preload/mr-place.ts`.

## Task breakdown

- A message is held, opened, and lights who gets it.
- Whom an agent has talked with.
- Numbers, and what happens without an answer.
- The tasks to start.
- The MR of a work.

## Verification criteria

- **W1851** While works on Batuta need the person, each shall have in its card a number, up to nine: first those of «Up next», in its order, then the rest; and when the person presses that digit with no other key, outside a field, a question and a dialog, the focus shall go to its recommended answer, else its first one, else to «See its conversation». A digit pressed in the card that a digit went to, before any other key but a modifier, shall only go to another, and shall answer nothing, nor when held down. In any card, a digit with ⌘, Control or Option shall answer nothing. One test holds a case per clause.
  Proof: src/renderer/batuta/touch.test.tsx a number goes to what each one asks
- **W1852** While a message goes to a card (W1846), that card shall shine once for each, 3.9 s after the message began, without counting the time that it is held (W1853); and shall not with reduced motion.
  Proof: src/renderer/batuta/touch.test.tsx who is told something shines as it gets there
- **W1853** While the pointer is on the message, on the line or in the card, or the focus is on the card's, that message, its line and its shine shall stand still, for 60 s at most, whatever others come or are held; and afterwards it shall have the time that it had left. It takes the pointer only while it can be seen. When it is pressed, the work of who gets it shall open; and if it leaves with the focus, its work's name shall have it. One test holds a case per clause.
  Proof: src/renderer/batuta/touch.test.tsx a message waits while it is looked at and opens who has it
  Proof: src/renderer/batuta/touch.test.tsx each message is held by itself, for as long as anything looks at it
- **W1854** While the pointer or the focus is on a card, a still dashed line shall go from it to each one it has told something, or that has told it, since Batuta opened or that its work's activity still holds. The name of a subagent, also of one that has finished (W1850), shall be a button, pressed or not, that keeps those lines and says under it, for each and each way, with whom and the last thing said; with nobody, «It has not talked with anybody yet» («Todavía no ha hablado con nadie»). One test holds a case per clause.
  Proof: src/renderer/batuta/touch.test.tsx a card says whom it has talked with
- **W1855** Under a question or a permission, a line shall say that without an answer it waits, and that it does nothing else, or that its subagent goes on, or its {n}; under a turn that ended, none. One test holds a case per clause.
  Proof: src/renderer/batuta/touch.test.tsx a question says what happens without an answer
- **W1856** While there are open tasks with no work, merged ones counted, Batuta shall have at its left «To start» («Por empezar») with their count, folded at first; open, each task with its key, its project and its title. While one is dragged, the column of its project shall be marked, or every column when it has none, and a place for its project, or for each one it could have, when that has no column, also with nothing in progress; and leaving it there shall give it that project if it had none and start it as «Start» in Tasks does, staying on Batuta. Each has «Start», or without a project «Choose its project», which opens Tasks on it. What fails shall be said under its task, or in its place with its key once it has a work; nothing shall start if its project could not be given, and when it is, which tasks go there from now on shall be said. The focus shall not be lost with the task that leaves. One test holds a case per clause.
  Proof: src/renderer/batuta/touch.test.tsx a task is started by leaving it on its project
  Proof: src/renderer/batuta/touch.test.tsx a task is started with its button, and says what went wrong
  Proof: src/renderer/batuta/touch.test.tsx with nothing going on a task has where to be left, and what fails once it runs is said
- **W1857** While one of the person's own MRs is on a work's branch, in the project its repo's origin names, the head of that work on Batuta shall have a button «MR !{n} created» or «PR #{n} created», with its comments and those unanswered when there are any, and its title as `title`; pressed, that MR shall open in Atril. Of two, the one updated last; a review has none. When an agent stops working while Batuta is on screen, the lists of MRs shall be read again, after what is being read if anything is. One test holds a case per clause.
  Proof: src/renderer/batuta/batuta-mr.test.tsx a work with an MR has a card that says so under its head
  Proof: src/renderer/batuta/batuta-mr.test.tsx pressing it opens that MR inside Atril
  Proof: src/renderer/batuta/batuta-mr.test.tsx the branch is not enough: the project has to be its own
  Proof: src/renderer/batuta/batuta-mr.test.tsx the lists are read again when an agent stops, and only on Batuta
  Proof: src/main/repos.test.ts each repo says where its origin is, to be compared with an MR

## Approach

### Summary

Everything hangs from what Batuta already has: `useTalks` keeps every message besides those on their way, and says which is held; `useNumbers` is one listener that goes before the cards' own; `useTray` reads the same inbox as Tasks and starts with the same function; `mrOn` is the match that Branches and «Open it outside» already made, now written once.

### Technical context

`src/renderer/batuta/` (`talks.ts`, `Threads.tsx`, `Batuta.tsx`, `numbers.ts`, `Tray.tsx`, `Grip.tsx`), `App.tsx`, `AgentCard.tsx` (a question says whether it holds), `src/preload/mr-place.ts`, `src/main/repos.ts` (`origin`).

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| ⌥ and a number to go to a question | the person asked for its number, and a digit that never answers where it went is as safe |
| A digit goes and the next one answers | «1» then «2» answers the first question instead of going to the second |
| An answer sent by itself after a while | the agent cannot be asked to go on without the person, and nobody asked for that |
| Reading the MRs every few seconds | the forge's limits; an agent that stops is when one appears |

### Risks

| Risk | What catches it |
|---|---|
| A digit answers a question it only meant to go to | `a number goes to what each one asks` |
| A held message never goes | 60 s at most, in its test |
| The MR of another project with the same branch | its test, with both |

### Validation and rollback

The tests above, `pnpm check`, mutation of the touched files, and the real app driven with an invented Jira and GitLab. One revert; nothing migrates.

### Complexity deliberately kept

The digit listener goes on capture, before the cards' own, because there a digit is an answer.

## Checklist

- [x] Batuta answers to the hand: messages, numbers, tasks to start and MRs · Closes: W1851, W1852, W1853, W1854, W1855, W1856, W1857
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: out.ts 100.0% (4/4), repos.ts 100.0% (5/5), mr-place.ts 100.0% (14/14), App.tsx 91.3% (42/46), Batuta.tsx 96.3% (231/240), Grip.tsx 100.0% (12/12), Threads.tsx 97.5% (39/40), Tray.tsx 99.5% (193/194), numbers.ts 98.7% (75/76), talks.ts 96.9% (93/96), AgentCard.tsx 100.0% (26/26), Branches.tsx 100.0% (2/2); survivors justified in the allowlist
