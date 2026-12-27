# phone-mrs

Tracker: none
Targets: mobile
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> «dame boceto de la aplicacion movil quiero ver toda la pantalla un diseño util en movil ux» (Pau, 27 Dec 2026), then «adelante con todo» on the sketch, whose screens 4 and 5 are the MRs.

## Reading

The phone already shows the works. Now it also shows the merge requests: which ones wait for the person, what people say in them and the code they talk about; there the person answers, with Claude's words if they want, and approves. Notices and pods come after, over the same bar.

## Decision log

### Session 2026-12-27
- Q: All that the Mac's page does, or a part? → A: read, answer a thread, let Claude write the answer, approve (assumed: the four things done away from the desk; the rest needs to see much code at once).
- Q: «Ask for changes», as in the sketch? → A: not now: Atril does not do it on the Mac either (assumed).
- Q: Merge from the phone? → A: no (assumed: it cannot be undone, and the sketch does not have it).
- Q: How often is the list read? → A: when its screen is opened or seen again, at most once a minute, and when it is pressed (assumed: each reading costs calls to the forge, that has a limit; the works are read every 3 seconds because they are on the Mac).
- Q: One press to approve? → A: two, as on the Mac: the second says who will see it (assumed).

## Outcomes

At the bottom of the phone there are two places, «Works» and «MRs». In «MRs» what waits for the person goes first, the most critical above. An MR opens with what it is about, what people say, each with the lines it is about, and its files. The person answers a thread, or has Claude write the answer and changes it before sending, and approves the ones they were asked to review.

## Scope boundaries

In: `src/main/phone/ops.ts`, `src/preload/phone.ts`, `src/renderer/phone/`, the user map.

Out: merging, asking for changes, resolving, reactions, comments on a line, applying a proposed change, giving work to an agent, scoring, lens reviews, commits and checks, creating an MR; notices and pods (next change).

## Constraints

- The list of what a phone can ask for stays closed; each new thing runs the window's own handler.
- Nothing is sent to a forge without a press for that very text or that very commit.
- Claude is only called by the press that says so.
- Buttons at least 44 px tall; code no smaller than 13 px, and it never makes the page scroll sideways.

## Prior decisions

- (2026-12-27, phone-mrs) The forges are read from the phone only when an MR screen is opened, seen again after a minute, or by a press: never on a clock, as each reading spends the person's calls.
- (2026-12-27, phone-mrs) The phone does not merge. Whoever adds it settles first what stands for the Mac's checks and its question.

## Task breakdown

- See which MRs there are and which wait.
- Read one.
- Answer in it.
- Approve it.

## Verification criteria

- **PH24** While the works or the MRs are listed, the page shall have at the bottom «Works», with how many wait for the person, and «MRs», the one shown marked as current; from «MRs», «Works» and the phone's back gesture shall both go to the works. In a conversation, an MR or a new task there shall be none.
  Proof: src/renderer/phone/mrs.test.tsx two places, and the way back
- **PH25** When a phone asks for `mrs`, the system shall answer what the window's listing gives with the scores that are done of those in it, and score none; for one that is being scored again the page shall keep the score it already had.
  Proof: src/main/phone/ops.test.ts the merge requests, with the scores there are
- **PH26** The MRs shall come in the groups of the window (M69), only those that have any and in its order, each with its title, project and when it moved, and, but in «Following» (M70), its criticality or that it has none, whether its checks fail, it clashes, and how many threads wait for the person. If a forge failed, then the page shall say it in the Mac's words above those of the other; without any forge connected it shall say to connect it on the Mac.
  Proof: src/renderer/phone/mrs.test.tsx what waits for you goes first
- **PH27** The page shall read the list when its screen is opened or is seen again, if a minute has passed since the last reading, and when «Check again» is pressed; an MR each time it is opened, when it is seen again after a minute, and when «Check again» is pressed; neither on a clock. What was read shall be on screen meanwhile, also when reading it again fails. If the Mac does not answer, then it shall say so and keep it. If an MR cannot be read, then «Check again» shall read the list before it, as the Mac only knows those of its last listing.
  Proof: src/renderer/phone/mrs.test.tsx the forge is not asked on a clock
- **PH28** When a phone asks for `mr` with an address, the system shall answer that MR's page and threads together, each with its own trouble when it could not be read.
  Proof: src/main/phone/ops.test.ts an MR with what is said in it
- **PH29** When an MR is opened, the page shall show what it is about, why Claude scored it so if it did, its threads, those whose turn is the person's first and the resolved ones last and folded whoever's turn it is, none moving from its place while the MR is open, each with the line it is about and the two before when they are in the diff, and its files folded, with their lines coloured and signed. The comments on no line shall each go apart, under «Conversation». A file, or a whole diff, too large to be sent shall say so. Threads that could not be read shall not hide the files, nor the other way round.
  Proof: src/renderer/phone/mrs.test.tsx an MR is read
  Proof: src/renderer/phone/mrs.test.tsx each thread shows its own line
  Proof: src/renderer/phone/mrs.test.tsx what is on its way says so, and only the first time
- **PH30** When the person answers a thread, or writes in the box that «Conversation» always has, the system shall send that text once, to that thread or as a general comment, and show it there; while it is on its way it shall take no other for the same place, also for who left and came back. If it fails, then the page shall say why, or that it is not known whether it arrived, also to who had left and comes back, read the threads again and keep the text. What is written and not sent shall be there after closing the page.
  Proof: src/renderer/phone/mrs.test.tsx a thread is answered
  Proof: src/renderer/phone/mrs.test.tsx what goes on in one thread is not told in another
- **PH31** When «Let the AI write it» is pressed, the system shall ask Claude with what the person had typed as the hint, wait for it up to 4 minutes, and put its words in the box in place of the person's, who gets them back with «Back to mine»; pressed again over Claude's words untouched, the hint shall still be the person's, and once changed they are the person's. Meanwhile the box shall take neither words nor presses, also for who left and came back. If it fails, then the box shall keep the person's words and the page shall say why. Nothing shall be sent to the forge.
  Proof: src/renderer/phone/mrs.test.tsx Claude writes and the person sends
- **PH32** Where an MR waits for the person's review, its head is known and they have not approved it, the page shall offer «Approve»; the press shall ask, saying that everybody in the MR will see it, and only «Yes, approve» shall do it, once, for the head that was read; with another head on screen it shall no longer be asked. Then «Approved» shall take its place, although the next listing no longer has the MR. If it is refused, as when it changed since, then the page shall say why in the Mac's words, or that it is not known whether it arrived, with «Check again».
  Proof: src/renderer/phone/mrs.test.tsx approving takes two presses
  Proof: src/renderer/phone/mrs.test.tsx approving one says nothing of another, nor takes the focus from where it is
- **PH33** When a phone asks for `reply`, `suggest` or `approve`, the system shall run the window's handler with exactly the address, the thread, the words or the head it was given.
  Proof: src/main/phone/ops.test.ts only what was on screen goes to the forge

### Of `phone`

- **PH5** (amended) When a paired phone asks for one of `now`, `page`, `answer`, `write`, `pause`, `resume`, `projects`, `start`, `mrs`, `mr`, `reply`, `suggest` or `approve`, the system shall run the window's handler for it and answer encrypted under that phone's key: of `projects` only each one's id and whether it can be used, of `start` only the work's id, or the refusal's words and whether a folder of its own gets past it, of `page` the messages with the names of their files and tools and not where they are, of the rest what the handler gives; anything else, or arguments of another kind, shall be answered with an error and run nothing. A handler that throws shall be answered with its words.
  Proof: src/main/phone/server.test.ts only what is on the list is run
  Proof: src/main/phone/ops.test.ts nothing says where things are on the Mac
  Proof: src/main/phone/ops.test.ts only what was on screen goes to the forge
- **PH23** (amended) If something moves in the works, in the MRs, in one of them or in a conversation without the person having pressed anything, then the page shall take no press there for the next 400 ms.
  Proof: src/renderer/phone/phone.test.tsx a press just after something moved counts for nothing
  Proof: src/renderer/phone/mrs.test.tsx a list that moves takes no press

## Approach

### Summary

Five entries more in the closed list, over handlers that exist, and two screens more in the page, made of pieces of its own over the window's `groupsOf`, `Markdown` and names.

### Technical context

As in `phone`: Node 24, React 19, vitest. `mr:list` leaves in main the listing that `mr:page`, `mr:threads`, `mr:reply`, `mr:suggest` and `mr:approve` check the address against. About 9 files.

### The approach

- **Operations**: `mrs` joins `mr:list` and `mr:scoreOf` of its own and asked-for ones, keeping only the `done`. `mr` joins `mr:page` and `mr:threads`; the page without `contract`, that nothing shows there. `reply`, `suggest`, `approve` pass on; `approve` adds the `true` of the second press.
- **State of the MRs** in `Phone`, so that it survives going into one and back: `{ mrs, at }`, read by a hook that is told whether an MR screen is on.
- **Screens** in the history: `{ tab: 'mrs' }` pushed over the works, `{ tab: 'mrs', mr }` over that; «Works» goes back.
- **`Mrs.tsx`** the list; **`Mr.tsx`** the MR with its threads; **`Bar.tsx`** the two places.
- **Lines of a thread**: found in the file by number and side, as `place` does; without them, GitHub's `code`.
- **Text of an answer**: `useDraft` and `useGoing` by address and thread, that already live beyond the screen.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| The window's `Thread` and `CodeView` on the phone | they bring reactions, changes to apply and picking lines, and styles for a wide page |
| Reading the forges with the works, every 3 seconds | 1200 readings an hour, each of several calls |
| Tabs that each leave a step in the history | going back would walk through the tabs instead of leaving |

### Risks

| Risk | Mitigation |
|---|---|
| An answer sent twice after a silence | it says it is not known, and reads the threads before the person decides (PH30) |
| Approving what was not read | the head on screen goes with it and main compares it (PH32, M81) |
| A long diff makes the phone slow | files folded; the lines of one are only drawn when it is opened |
| The address is not in the last listing | main refuses, and the page offers «Check again» |

### Validation and rollback

To be forced red: PH30 without the lock (two presses, two answers) and PH32 with one press. Driven in the real app with a phone-sized browser over a stand-in forge. Rollback: one revert; nothing is kept but drafts in the phone.

### Complexity deliberately kept

Reading the threads again after a silence, although «Try again» would be less: a repeated comment is seen by other people.

## Checklist

- [x] the MRs are seen and one is read · Closes: PH24, PH25, PH26, PH27, PH28, PH29, PH5, PH23
  Evidence: tests, types, lint and the drive on a phone-sized browser · Mutation: ops.ts 100.0% (24/24), Bar.tsx 100.0% (24/24), Mr.tsx 98.3% (405/412), Mrs.tsx 98.0% (97/99), Phone.tsx 97.1% (34/35), Talk.tsx 100.0% (2/2), screen.ts 97.2% (35/36); survivors justified in the allowlist
- [x] a thread is answered · waits on box 1 · Closes: PH30, PH31, PH33 (of `reply`, `suggest`)
  Evidence: tests, types, lint and the drive on a phone-sized browser · Mutation: ops.ts 100.0% (24/24), Bar.tsx 100.0% (24/24), Mr.tsx 98.3% (405/412), Mrs.tsx 98.0% (97/99), Phone.tsx 97.1% (34/35), Talk.tsx 100.0% (2/2), screen.ts 97.2% (35/36); survivors justified in the allowlist
- [x] an MR is approved · waits on box 1 · Closes: PH32, PH33 (of `approve`)
  Evidence: tests, types, lint and the drive on a phone-sized browser · Mutation: ops.ts 100.0% (24/24), Bar.tsx 100.0% (24/24), Mr.tsx 98.3% (405/412), Mrs.tsx 98.0% (97/99), Phone.tsx 97.1% (34/35), Talk.tsx 100.0% (2/2), screen.ts 97.2% (35/36); survivors justified in the allowlist

## Review findings

A cold work-reviewer read the change and ran its proofs: eight findings, all fixed, each with its test.

1. blocks: Claude's help for a comment on no thread always failed: it is asked for as `new`, as the window does.
2. blocks: pressing it again threw away what the person had written over Claude's words: they are the hint now.
3. blocks: with the question open, a commit pushed meanwhile was approved unread: the question goes when the commit changes, and the foot takes no press just after it moved.
4. should-fix: a failed reading took the boxes and why a comment was not sent: what was read stays.
5. should-fix: what failed while nobody looked was not said: it is kept until it is tried again.
6. should-fix: the same for the description, the files and «Approved».
7. should-fix: with the Mac silent the list was blank, and an old one did not say so.
8. nit: the focus was lost in the foot.
