# empty-screens

Targets: workspaces
Durable decisions: the two in Prior decisions below

## The ask, verbatim

> Mejora visualmente la aplicación es decir la UX mejora la

Shown a before and after of the Mac, he was asked whether to do only the empty screens and leave the rest as it is:

> A si adelante

## Decision log

### Session 2026-12-29
- Q: the whole redesign? → A: only the empty screens; the work screen, the rail and the rest stay as they are (his yes, and before it «toda la secciones de antes dejala como estaban original»)
- Q: which screens? → A: those that today are one grey line when nothing is connected or there is nothing yet: MR, Tasks, QA, Notices and Libretto (assumed); if wrong: one more use of `Blank`
- Q: and Bots, Board, Kubernetes, Automations? → A: they stay: Bots has its three steps, Board its columns with their own button, Kubernetes a problem with its fix, and Automations its templates (assumed)
- Q: is the example confused with real data? → A: it is under «This is how it will look (example)», faded, and it is not pressed nor read out row by row (assumed)
- Q: the buttons? → A: «Connect GitHub» and «Connect GitLab», each on its own row of Settings already open, in place of «Open Settings» (the sketch)
- Q: «New task» and «Open project» are already in the sidebar: the same thing? → A: yes, one label does one thing (the cold reader's finding, assumed)
- Q: Tasks without Jira was announced as an alert; still? → A: no, nothing has failed; it is found by its heading (the cold reader's finding, assumed)
- Q: a filter of Notices whose last notice goes? → A: the filter goes back to «All»; before, a grey line said wrongly that there was nothing yet (the work reviewer's finding, assumed)

## Outcomes

A section with nothing in it says what it is for, shows what it will look like and has the button that fills it, in place of a grey line.

## Scope boundaries

In: MR with no forge, Tasks with no Jira and with no open task, QA with no work, Notices with none, Libretto with no repo. Out: «loading» lines, a filter that finds nothing, problems (they have `Problem`), the lists inside a screen, Bots, Board, Kubernetes, Automations, Batuta, the phone, and any screen that has something to show.

## Constraints

- Colours only as tokens; the ten themes, light and dark, and 640 px of window.
- The examples are words of ours, with example names; never the person's data.

## Prior decisions

- Of the Mac's visual sketch only the empty screens were approved; the usual sections stay as they were (2026-12-29).
- An example is said to be one, and is out of the keyboard's and the screen reader's way (2026-12-29, assumed).

## Task breakdown

- The piece, and MR with its two buttons.
- Tasks, QA, Notices and Libretto with it.

## Verification criteria

- **W1821** Where a section has nothing (M7, W726, W729, W1822, W1823), it shall show in place of its list a block with an icon, a level-2 heading that says what the section gives, one or two sentences, its buttons if it has any, the first of them `btn p`, and, where the criterion gives one, an example under «This is how it will look (example)» («Así se verá (ejemplo)»). The example shall take no focus and no press, and a screen reader shall find neither it nor its line. The block is no alert: nothing has failed. Under 760 px of block the example shall go below the words, with no sideways scroll at 640 px of window. Ceiling: jsdom has no layout; the width is read in `styles.css` and the look is in the photos.
  Proof: src/renderer/components/blank.test.tsx a section with nothing says what it is for
  Proof: src/renderer/components/blank.test.tsx its example is only to be looked at
- **W1822** While there is no work to test, QA shall show W1821's block, «Try what each work builds», with a button «New task» that does what the sidebar's does (W1457), and an example of a tested work.
  Proof: src/renderer/qa-list.test.ts with no work it says what qa is for
- **W1823** While there is no repo, Libretto shall show W1821's block, «Follow every idea until it lands», with a button «Open project» that does what the sidebar's does, and no example.
  Proof: src/renderer/libretto.test.ts with no repo it says what libretto is for
- **W1824** While the works or the repos have not been read, or their file is damaged, neither QA nor Libretto shall say that there are none. Ceiling: Libretto's test covers the damaged file.
  Proof: src/renderer/qa-list.test.ts qa does not say there is no work before it knows
  Proof: src/renderer/libretto.test.ts a damaged list of repos is not an empty one

## Approach

### Summary

One component, `components/Blank.tsx`: `{ icon, title, children, example? }`, with the words and buttons as children and the example as up to three rows `{ title, sub, tag? }`. Five screens use it in place of their `.empty` block.

### Technical context

Electron + React 19, `t()` with Spanish in `src/preload/i18n-es.ts`. Blast radius: `MrScreen.tsx`, `Inbox.tsx`, `QaScreen.tsx`, `Notices.tsx`, `Libretto.tsx`, `App.tsx` (one door in `NavigationContext`; `newWork()` for QA and `setOpeningProject({})` for Libretto, the sidebar's own), `styles.css`, their tests. `connect(card)` in `App.tsx` already opens Settings on a connection with its form open (W743).

### The approach

`Blank` draws `<div class="blank">` with the words at the left and `<div class="blank-as" aria-hidden inert>` at the right; a container query stacks them. The MR screen gets `openConnection(id)` from `NavigationContext`, which is `connect(id)`; Tasks keeps `openJiraSettings`.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| A picture of each screen | ten themes and two languages to keep true; rows of text wear the theme by themselves |
| The real row components with made-up data | they bring buttons, readings and states that an example must not have |

### Risks

| Risk | What catches it |
|---|---|
| The example is taken for real data | its line, `inert`, and the photos in both themes |
| A screen reader reads made-up rows | the test asks for them by role and finds none |

### Validation and rollback

`pnpm check`, mutation on the changed files, photos of the five at 1280 and 640 px in both themes. One revert.

### Complexity deliberately kept

None.

## Checklist

- [x] the piece, and MR with its two buttons · Closes: W1821, M7
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: App.tsx 100.0% (23/23), Blank.tsx 100.0% (12/12), Inbox.tsx 100.0% (18/18), Libretto.tsx 100.0% (18/18), MrScreen.tsx 100.0% (36/36), Notices.tsx 100.0% (38/38), QaScreen.tsx 100.0% (28/28); survivors justified in the allowlist
- [x] Tasks, QA, Notices and Libretto · waits on the first · Closes: W726, W729, W1822, W1823, W1824, V28, I61
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: App.tsx 100.0% (23/23), Blank.tsx 100.0% (12/12), Inbox.tsx 100.0% (18/18), Libretto.tsx 100.0% (18/18), MrScreen.tsx 100.0% (36/36), Notices.tsx 100.0% (38/38), QaScreen.tsx 100.0% (28/28); survivors justified in the allowlist
