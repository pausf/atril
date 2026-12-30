# batuta-clash

Tracker: none
Targets: workspaces
Durable decisions: the three in Prior decisions below

## The ask, verbatim

> Si, pero no modifique el diseño que tenemos

## Reading

Fifth of the five improvements of Batuta that the user accepted: when two works change the same file, to see it before merging, with the order that suits, inside the cards that exist.

## Decision log

### Session 2026-12-30
- Q: a strip under the columns, as in the first sketch? → A: no: «no modifique el diseño que tenemos»: a line in each card
- Q: who goes first? → A: the one that the other is built on; otherwise the one that is further on, and then the older (assumed)
- Q: does Atril stop the second? → A: no: it leaves a message written in the box, that the person sends (assumed)

## Outcomes

- I see on the card that a work touches the same file as another, and which of the two to merge first.
- With one press the message for the one that waits is written, and I send it or change it.

## Scope boundaries

In: the cards of Batuta on the Mac. Out: works of different projects, joining the changes, stopping an agent, a list of the whole order, the criterion ids two works share (they stay in the work's own row), the phone.

## Constraints

- `radar.get` as it is; no new channel in main.
- Nothing outside the cards; nothing that Claude has to be asked.

## Prior decisions

- **The order is worked out, never asked of Claude**, 2026-12-30.
- **A clash informs; it stops nobody** (assumed), 2026-12-30: two works can touch one file and join without trouble.
- **What Batuta writes for the person goes to the box, and the person sends it** (assumed), 2026-12-30.

## Task breakdown

- Which goes first.
- The line and its press.

## Verification criteria

- **W1834** Of two works that change the same file, the first to merge shall be: the one that the other started from, straight or through others (`on`, W1760), unless each started from the other; otherwise the one further on, by the step of its flow and then by the share of its boxes closed, a flow not known being the least; and on a draw the one made earlier, one with no date (W95) before any other, then the one whose id sorts first. The state of its agent shall not count: it changes with every turn. Ceiling: one test holds a case per clause.
  Proof: src/renderer/batuta/order.test.ts the one further on goes first
- **W1835** While `radar.get` answers that a work on Batuta changes files that another on Batuta changes too, its card shall show, at its foot, after its subagents or whatever it has in their place, one line per such work, two at most and then «+{n}» for the other works: «Also changes {file}: {work}», the file by its last segment, with «+{n}» for the other files, followed by «this one goes first» or «goes after». The `title` of a line shall have the whole paths of all the shared files; that of the last «+{n}», the names of its works. Those it goes after shall come first, then as the works are ordered in the column. With no file in common, or a work that is not on Batuta, nothing. It shall be asked as W168 asks, only while Batuta is on screen. Ceiling: one test holds a case per clause.
  Proof: src/renderer/batuta/batuta-clash.test.tsx a card says whom it clashes with and who goes first
- **W1836** Where a work goes after another and can be written to (W1812), its line shall have the button «Leave it for last», named with the work it goes after, that chooses its work in the box (W1813) and writes there «Another work, «{work}», changes these files too and will be merged first: {files}. Leave them for last.», with the paths from the repository's root, five at most and then «and {n} more»; on a line of its own after what was already written, unless that very text is there already, and without those that the button of another work left there, since a message goes to one work only; with the focus at its end. Nothing shall be sent until the person sends it. Ceiling: one test holds a case per clause.
  Proof: src/renderer/batuta/batuta-clash.test.tsx its message waits in the box

## Approach

### Summary

A pure function for the order, one line in the card and one press that fills the box already there.

### Technical context

`useRadar` (`src/renderer/radar.ts`) asks every 10 s; `Batuta.tsx` holds `flows`, `states` and what the box keeps (`said`, `onSaid`, W1813), whose `forced` is the session chosen. Blast radius: `Batuta.tsx`, new `order.ts` and `Clash.tsx` beside it, `Say.tsx` only to take the focus and to say which works can be written to, `styles.css`, `src/preload/i18n-es.ts`, `.agents/user-map.md`.

### The approach

`first(a, b)` in `order.ts` compares two works with their flow. The steps are those of the bar of W1804, in its order. The box gets the text through `onSaid`, as it gets it back when a message is undone.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| A band with the clash and the whole order | it changes the design the user keeps |
| Sending the message at once | it would interrupt an agent for something that may join by itself |
| Trying the merge to see whether it really conflicts | git work for each pair every 10 s |

### Risks

| Risk | What catches it |
|---|---|
| Two works swap places at each look | the agent's state does not count, and the last ties are the date and the id, that do not move |
| A repository where all touch one file (a changelog) fills the cards | two lines at most |

### Validation and rollback

`pnpm check`, mutation on the changed files, photos at 1440 and 900 px in both themes, a video. One revert; nothing is kept on disk.

### Complexity deliberately kept

None.

## Checklist

- [x] a card says whom it clashes with, who goes first, and leaves the message written · Closes: W1834, W1835, W1836
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: Batuta.tsx 100.0% (4/4), Clash.tsx 95.0% (96/101), Say.tsx 80.0% (4/5), order.ts 93.9% (46/49); survivors justified in the allowlist
