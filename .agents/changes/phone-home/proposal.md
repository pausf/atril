# phone-home

Tracker: none
Targets: mobile
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> «Mejora la UX en el móvil que el diseño sea muy usable qué se pueda ver todo etc» (Pau, 27 Dec 2026), after a before-and-after sketch of the phone.
> «Que desde el móvil pueda buscar proyecto de repo de gitlab GitHub o buscar ficheros en el Mac» (Pau, the same day): the next change, over this same bar.

## Reading

The first screen says at a glance who waits, who works and on what, and what is ready to be looked at. A question is answered with one press. What a work has changed is read on the phone, so that nothing of a work needs the Mac to be seen.

## Decision log

### Session 2026-12-27
- Q: One press to answer, or pick and then «Answer»? → A: one press, as in the sketch (assumed: PH23 already drops the presses that come just after something moved; if it is wrong, «Answer» comes back).
- Q: And when the options carry sketches to compare? → A: pick and «Answer», as now: a press is how each sketch is seen (assumed).
- Q: How is progress shown? → A: a ring with the closed parts of Libretto's checklist, the one the worktrees have on the Mac (assumed).
- Q: Where is «New task»? → A: in the middle of the bar, on every screen that has it (the sketch).
- Q: Whole files or only what changed? → A: what changed with three lines around it (assumed: a whole file is long to read and to send).
- Q: A work landed whose agent still works, ready or working? → A: ready, as the Mac's mark (cold review; assumed).
- Q: Merged works? → A: in «The rest»: the Mac takes them to «Finished» (cold review; assumed).
- Q: Notices, plan and searching? → A: the next changes: each needs its own reading of the Mac (assumed).

## Outcomes

Opening the page, the person reads in one line how many wait for them, how many work and how many are ready. Each work shows how far it is and what it is doing. A question takes one press. From a finished work, or from its conversation, «See changes» lists its files and opens each one with its lines coloured.

## Scope boundaries

In: `src/main/phone/ops.ts`, `src/preload/phone.ts`, `src/renderer/phone/`, the user map.

Out: searching projects and files, notices, the plan (next changes); commenting on a line, editing a file, tests and proofs; the window of the Mac.

## Constraints

- The list of what a phone can ask for stays closed; each new thing runs the window's own handler.
- Buttons at least 44 px tall; code no smaller than 13 px, and it never makes the page scroll sideways.
- What a colour says is also said in words.

## Prior decisions

- (2026-12-27, phone-home) On the phone an option is an answer: one press gives it. What protects from a wrong one is that a press just after something moved counts for nothing (PH23).
- (2026-12-27, phone-home) Of a changed file the phone gets the changed lines and three around them, never the rest.

## Task breakdown

- See how everything is at a glance.
- Answer with one press.
- Read what a work has changed.

## Verification criteria

### Of `mobile`

- **PH37** When the works are listed, the page shall say under its title how many wait for the person, how many work and how many are ready, only those that are not zero; with works and none of the three, that nothing is going on. While something waits its title shall be «Works», and when nothing does, «All up to date»; without works, «Works» and no line.
  Proof: src/renderer/phone/phone.test.tsx the first line says how everything is
- **PH38** Where a work has a checklist of Libretto with parts, its card shall have a ring as closed as its parts are, with `closed/total` inside, and say it in words to who cannot see it; without one, the dot of its state; a ready one, a tick instead of either. The card of a work that waits shall keep its dot.
  Proof: src/renderer/phone/phone.test.tsx each work says how far it is
- **PH39** When a phone asks for `changes` with a work, the system shall answer what the window's list of changed files gives, without when each was written; when it asks for `file` with a work and a path, that file's changed lines with the three before and after each, or that it is binary, too large, or not there.
  Proof: src/main/phone/ops.test.ts what a work has changed
- **PH40** When «See changes» is pressed in a ready work or in a conversation, the page shall list the work's changed files, each with its lines added and removed and whether it is new or deleted, and say so when there are none; pressing one shall read it and show its lines coloured and signed, with a mark between two stretches that are not together; pressing it again shall fold it. Of one that is binary, too large, gone or without a changed line it shall say that and offer nothing. If the Mac does not give the list or a file, then the page shall say why with «Try again». Going back shall return to where it was opened from.
  Proof: src/renderer/phone/changes.test.tsx what a work has changed is read on the phone
  Proof: src/renderer/phone/changes.test.tsx a file that cannot be read says why
- **PH41** While the conversation of a work with a step of Libretto is open, its header shall say the step and, when it has parts, how many are closed. What the phone says of the step may be 30 seconds old while the agent does nothing new.
  Proof: src/renderer/phone/phone.test.tsx each work says how far it is
- **PH5** (amended) When a paired phone asks for one of `now`, `page`, `answer`, `write`, `pause`, `resume`, `projects`, `start`, `mrs`, `mr`, `reply`, `suggest`, `approve`, `changes` or `file`, the system shall run the window's handler for it and answer encrypted under that phone's key: of `projects` only each one's id and whether it can be used, of `start` only the work's id, or the refusal's words and whether a folder of its own gets past it, of `page` the messages with the names of their files and tools and not where they are, of the rest what the handler gives or what its own criterion keeps of it; anything else, or arguments of another kind, shall be answered with an error and run nothing. A handler that throws shall be answered with its words.
  Proof: src/main/phone/server.test.ts only what is on the list is run
  Proof: src/main/phone/ops.test.ts nothing says where things are on the Mac
  Proof: src/main/phone/ops.test.ts only what was on screen goes to the forge
- **PH8** (amended) When a phone asks for `now`, the system shall answer the works (id, project, title or branch, state, whether the agent is there, its latest line and when, the step of Libretto it is at, its closed and total parts, whether the person accepted it and whether it is merged), what each one waits for, whatever its state, and the person's language, and none of the works' folders, sessions or comments ids.
  Proof: src/main/phone/ops.test.ts what the phone sees of each work
  Proof: src/main/phone/ops.test.ts the step of each work, without git at every look
- **PH15** (amended) The works shall come in four groups, only those that have any: «Waiting for you», the longest wait first, «Ready», «Working» and «The rest», each group's works by their latest line, the newest first. A work is in the first group it belongs to. Ready is what the Mac says is to be reviewed (W1454: its step is `landed`, it is not accepted, and its agent is neither stopped nor paused), even while its agent works, and one of another step whose agent's state is `done`; a merged work is never ready nor working. While the page is looked at it shall ask every 3 seconds, one request at a time; hidden, never; back in sight, at once.
  Proof: src/renderer/phone/phone.test.tsx what waits goes first
  Proof: src/renderer/phone/phone.test.tsx without the Mac it says how old this is
- **PH16** (amended) A work that asks a question shall show it with its options as buttons, the recommended one first in colour and saying so in words, without moving any from its place, and pressing one shall give it as the answer; when some option carries a sketch, each shall be picked first, the recommended one beforehand, and given with «Answer». One that asks permission shall show the tool and the whole command or file, with «Allow» and «Deny» and nothing picked, and without «Allow», saying to look at it on the Mac, when only the tool's name is known; one that ended its turn, «Go on». Questions with more than one question shall go one at a time, and those that take several options shall say to answer them on the Mac. A question shall also take the person's own words, behind «Other…», with «Answer», and one asked in prose only them; not one whose options carry sketches, as on the Mac (W1568).
  Proof: src/renderer/phone/phone.test.tsx a question is answered from the list
- **PH24** (amended) While the works or the MRs are listed, the page shall have at the bottom «Works», with how many wait for the person, «New task» and «MRs», the place shown marked as current; from «MRs», «Works» and the phone's back gesture shall both go to the works. In a conversation, an MR, the changes of a work or a new task there shall be none.
  Proof: src/renderer/phone/mrs.test.tsx two places, and the way back
- **PH23** (amended) If something moves in the works, in the MRs, in one of them, in the changes of a work or in a conversation without the person having pressed anything, then the page shall take no press there for the next 400 ms.
  Proof: src/renderer/phone/phone.test.tsx a press just after something moved counts for nothing
  Proof: src/renderer/phone/mrs.test.tsx a list that moves takes no press
  Proof: src/renderer/phone/changes.test.tsx what a work has changed is read on the phone

## Approach

### Summary

Two more entries in the closed list, one more field in `now`, a new screen for the changes, and the works' screen drawn again with what is already there.

### Technical context

React 19, vitest; `code:list`, `code:file` and `flow:get` are the window's handlers. The page is one document with its styles inside. About 10 files.

### The approach

- **`now`** asks `flow:get` of each work and keeps `{ stage, parts }`; `no-libretto` is none. That handler runs git and starts watching the work's folder, as the window does for every live work, so what it said is kept until the work's state or latest line changes, 30 seconds at most.
- **`changes`, `file`**: over `code:list` and `code:file`; `near()` keeps of the lines those at three or less of a changed one. `null` of the handler is `{ gone: true }`.
- **`Changes.tsx`**: the list and each file; `Code` moves out of `Mr.tsx` to `Code.tsx`, for both. Step `changes` in the history, over the works or over the conversation (`{ work, changes: true }`).
- **Ring**: a `conic-gradient` as the Mac's, with the numbers inside.
- **`Answer.tsx`**: an option is a button that gives itself; with sketches, the form there was.
- **Bar**: three places, the middle one round.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Whole files on the phone | hundreds of lines to pass by to find the three that changed |
| A confirmation after each option | the two presses there were, with another name |
| Counting the changed files on each card | git on every work every 3 seconds |

### Risks

| Risk | Mitigation |
|---|---|
| An option pressed by mistake | PH23, and options 52 px tall and apart |
| `flow:get` of many works every 3 seconds | asked again only when the agent did something, or after 30 seconds |

### Validation and rollback

To be forced red: PH16 with a press just after the question changed. Driven in the real app with a phone-sized browser, light and dark, at 320 and 390 px. Rollback: one revert; nothing is kept.

### Complexity deliberately kept

The form with «Answer» for options with sketches: without it a sketch could not be seen before giving it.

## Review findings

Cold review of the work, 27 Dec: 16 proofs, all passed. Fixed: nothing proved that the changes screen drops a press just after it moved (should-fix · rare · sticks); «New task» did nothing until the works were read (nit); an open file stayed as it was when the list was read again (nit); a merged work still `working` had a colour without words (nit); a link in the list was said to be gone (nit).

## Checklist

- [x] how everything is at a glance · Closes: PH37, PH38, PH41, PH8, PH15, PH24
  Evidence: pnpm check green; the phone tests red first, then green · Mutation: ops.ts 98.9% (93/94), Answer.tsx 100.0% (62/62), Bar.tsx 100.0% (1/1), Changes.tsx 97.0% (96/99), Code.tsx 100.0% (4/4), Phone.tsx 99.1% (209/211), Step.tsx 100.0% (6/6), Talk.tsx 100.0% (10/10); survivors justified in the allowlist
- [x] an answer with one press · Closes: PH16
  Evidence: pnpm check green; the phone tests red first, then green · Mutation: ops.ts 98.9% (93/94), Answer.tsx 100.0% (62/62), Bar.tsx 100.0% (1/1), Changes.tsx 97.0% (96/99), Code.tsx 100.0% (4/4), Phone.tsx 99.1% (209/211), Step.tsx 100.0% (6/6), Talk.tsx 100.0% (10/10); survivors justified in the allowlist
- [x] what a work has changed · Closes: PH39, PH40, PH5, PH23
  Evidence: pnpm check green; the phone tests red first, then green · Mutation: ops.ts 98.9% (93/94), Answer.tsx 100.0% (62/62), Bar.tsx 100.0% (1/1), Changes.tsx 97.0% (96/99), Code.tsx 100.0% (4/4), Phone.tsx 99.1% (209/211), Step.tsx 100.0% (6/6), Talk.tsx 100.0% (10/10); survivors justified in the allowlist
