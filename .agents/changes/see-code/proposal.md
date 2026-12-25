# see-code

Tracker: none
Targets: workspaces
Durable decisions: the four in Prior decisions below

## The ask, verbatim

> Tenemos que ver algún sitio donde podamos ver el código que se No sé dónde meterlo.

## Decision log

### Session 2026-12-24
- Q: where? → A: a «Code» tab in the right panel, which widens and leaves the chat beside it, as in the sketch he saw (assumed)
- Q: does it replace the enlarged code of a part (F39)? → A: no: that one shows one part's own range, this one the whole work (assumed; if wrong, «Enlarge» opens this tab and F39–F40 go)
- Q: which files can be opened? → A: those git tracks or would track in the work's folder; one git ignores, like a `.env`, is never read (assumed)
- Q: which editor? → A: the Mac's default for text, `open -t`, which never runs what it opens (assumed)

## Outcomes

- The person sees what the agent has changed, line by line, without leaving the conversation, and it follows the agent.
- From a line they ask for something about it; from a name in the chat they reach its code.

## Scope boundaries

In: the tab, its files, changes or whole file, large, the line's «+», the names in the chat that open it, ⌘E.
Out: editing; choosing the editor; comparing two commits; colouring by language; F39's code of one part.

## Constraints

- Read only. Main reads git and one file; the window sends a work's id and a path, both checked in main.
- 1 MB per file, as F23. No Claude call.

## Prior decisions

- One reading gives both views: the diff with its whole context; «Changes» is that with the unchanged stretches folded.
- A path from the window or the conversation is untrusted: main opens it only if git lists it in that work's folder.
- `src/renderer/code/**` is this capability's, not flow-status's: it is the work's code, not a step's.
- The file followed is the changed one written last; choosing another stops the following until the tab is opened again.

## Task breakdown

- main tells the changed files of a work and reads one
- the tab: files, changes or whole file, following, large and the editor
- the ways in and out: names in the chat, ⌘E, and a line that starts a message

## Verification criteria

- **W1493** When the window asks a work's code, main shall answer the files that differ from the work's base (W303) as F18 lists them, without those under `.agents/`, each that is not deleted with when it was last written; for a work it does not know, no files. Ceiling: one test holds a case per clause.
  Proof: src/main/code.test.ts a work's changed files and when each was written
- **W1494** When the window asks one file of a work, main shall answer its lines with both numbers and their kind, the whole file with its changes in place: `context` for all of them when it has none, `added` when git does not track it yet, `removed` for a deleted file that the base had; `binary` for a binary one and `cut` when the file, or the file with its changes, is over 1 MB, both without lines. Neither the name of the file nor the person's settings for diffs shall change the answer, and no diff program of theirs shall run; git's own filters do, as in any `git status`. Ceiling: one test holds a case per clause.
  Proof: src/main/code.test.ts one file is read whole with its changes
- **W1501** If a path the window asks for is a folder, is ignored by git, lies outside the work's folder, is a link or goes through one, or is neither there nor a file the base had, then main shall answer null and read nothing of it. Ceiling: one test holds a case per clause.
  Proof: src/main/code.test.ts a path git does not list is never read
- **W1495** When the window asks to open a file of a work in the editor, main shall run `open -t` on it if W1501 lets it through and it is there, and otherwise run nothing and answer false.
  Proof: src/main/code.test.ts the editor opens only what the tab can show
- **W1496** The right panel shall have a third tab, «Code», with the number of changed files when there is any; while a work is selected and the window is visible it shall ask for that list every 3 s, skipping a tick while one is pending. While the tab is chosen, the panel shall show one tab per file with its name, what it gained and lost, and a mark named «Being written now» on the one written last while the agent works; the chosen file's path; «Changes» or «Whole file»; and its lines with their number and sign, read again when the list says it was written again. In «Changes», the unchanged lines further than 3 from a change shall fold, when more than 3 in a row, into one button «{n} lines the same» that shows them. With no changed file it shall say «No changes yet»; for a file main answers null, that it cannot be shown here. Ceiling: one test holds a case per clause.
  Proof: src/renderer/code.test.ts the changed files and their lines show in the panel
- **W1497** While the «Code» tab is chosen and the person has picked no file, it shall show the one written last, changing with it; a file they pick shall stay until the tab is left, the work changes or the file is no longer in the list. An answer for a file no longer chosen shall be dropped. Ceiling: one test holds a case per clause.
  Proof: src/renderer/code.test.ts the code follows the agent until the person chooses
- **W1498** From 1240 px up, while the «Code» tab is chosen, the panel's column shall take `minmax(420px, 46%)`; pressing «See it large» shall hide the centre and give the panel its room, and «Back to the chat», another tab or another work shall bring it back; below 1240 px, where the drawer already covers the chat, there shall be no «See it large». Ceiling: jsdom has no layout; the test reads the rules and the classes, and the room is measured in the real app.
  Proof: src/renderer/code.test.ts the code can be seen large and gives the chat back
- **W1499** When the person presses inline code of the conversation that is the path of one changed file, or its end after a `/`, as written or with `:line` after it, the window shall open the «Code» tab on that file, with that line in sight in «Whole file»; inline code that fits no changed file, or more than one, or that is inside a link, shall be text and not a button. Ceiling: one test holds a case per clause.
  Proof: src/renderer/code.test.ts a name in the conversation opens its code
- **W1502** When the person presses ⌘E with a work selected, the window shall show the «Code» tab, or go back to «Libretto» when «Code» is in sight. Every way into the tab shall unfold the panel (W1460) or open the drawer (W522). Ceiling: one test holds a case per clause.
  Proof: src/renderer/code.test.ts the code is one key away
- **W1503** When the person presses «+» on a line that is not a removed one, the window shall put «{path}:{line} » at the end of what the message box holds, with the focus in it, bringing the centre back if it was hidden and closing the drawer. Ceiling: one test holds a case per clause.
  Proof: src/renderer/code.test.ts a line of code starts a message
- **W520** (amended) While the Libretto panel is shown at 1240 px or more, the Trabajo screen's right track (`.body` and `.body.focus`) shall be `clamp(330px, 26vw, 560px)`, so that the panel is never narrower than 330 px, grows with the window and stops at 560 px, except while its «Code» tab is chosen (W1498).
  Proof: src/renderer/layout.test.ts the right panel grows with the window from a floor of 330 px
- **W521** (amended) While the window is narrower than 1240 px, the Trabajo grid shall have no right track and the Libretto panel (`.col.right`, a descendant of `.body` through `.uno`, which is `display: contents`) shall be out of the layout and out of the tab order, except while `.body` carries `panel-open`, when it shall sit over the right edge of `.body`, starting 48 px below `.body`'s top edge (under the header, whose button closes it, W522), 330 px wide at most, or the window's width less 48 px while its «Code» tab is chosen, and never wider than `.body`, above the centre column; the panel shall stay mounted either way; «Todos» (`.body.all`) and focus mode (`.body.focus`) shall follow the same rule. One test holds every clause.
  Proof: src/renderer/layout.test.ts below 1240 px the right panel leaves the grid and opens over the centre

## Approach

### Summary

Main gets one small module over what exists: `listChanges` for the files, git with the whole context plus `parseDiff` for one file. The panel gets a tab with one component. The rest is wiring.

### Technical context

New `src/main/code.ts` and `src/renderer/code/Code.tsx`; `src/main/index.ts` is at its ratchet, so the handlers register from the module as `serveChat` does. `FlowPanel.tsx`, `App.tsx`, `Composer.tsx`, `Markdown.tsx`, `menu.ts`, `styles.css`, `i18n-es.ts`. `parseDiff` is exported by `src/main/forge/page.ts`. Tests: `src/main/code.test.ts` (git: `SLOW`), `src/renderer/code.test.ts`.

### The approach

- The check: the file's `realpath` must be the work's `realpath` plus the path, so no link anywhere on the way passes; it must be a file; and `git ls-files --cached --others --exclude-standard -z -- <path>`, with literal pathspecs, must hold that very path among what it lists.
- What is not there is only looked for in the base, never on the disk.
- One file: `git diff --no-ext-diff --no-textconv --no-renames -U<huge> <base> -- <path>`, parsed by `parseDiff`. With no output, the file itself: `context`, or `added` if git does not track it.
- `App` holds `code: { file?: string; line?: number } | null` for the ways in; the panel owns its tab.
- «+» goes through a module-level listener of the message box, keyed by the work, so `Composer` keeps its own state.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| a screen of its own in the rail | it takes the person away from the conversation the code belongs to |
| two git calls, a diff and the file | they can disagree while the agent writes |
| an editor component | a dependency of megabytes to show text nobody edits |

### Risks

| Risk | What catches it |
|---|---|
| a big file with thousands of lines slows the window | 1 MB cut; «Changes» folds; the drive measures a 5,000-line file |
| the agent names a file to have it read | nothing opens without a press, and main's check refuses what git does not list |

### Validation and rollback

The tests above, `pnpm check`, mutation on both new files, a drive at 1440 and 900 px in both themes. Rollback is one revert.

### Complexity deliberately kept

None.

## Checklist

- [x] main tells a work's changed files and reads one of them safely · Closes: W1493, W1494, W1501, W1495
  Evidence: `src/main/code.test.ts` green, 4 tests on real git repos · Mutation: code.ts 94.8% (182/192, floor 80), survivors justified in `.agents/mutation-allowlist.md`; the one line of `src/main/index.ts` and the three of the preload have no unit test
- [x] the «Code» tab shows them, follows the agent and can be seen large · waits on box 1 · Closes: W1496, W1497, W1498, W520, W521
  Evidence: `src/renderer/code.test.ts` green; seen in the real app at 1440, 1240, 1000 and 900 px, both themes · Mutation: Code.tsx 95.8% (299/312, floor 80), useCode.ts 95.7% (67/70), FlowPanel.tsx 94.3% (50/53), survivors justified
- [x] the code is one press away from the conversation, and a line starts a message · waits on box 2 · Closes: W1499, W1502, W1503
  Evidence: `src/renderer/code.test.ts` green; the functional video follows a file and starts a message from a line · Mutation: App.tsx 92.5% (37/40, floor 80), Composer.tsx 80.8% (21/26), Markdown.tsx 92.9% (13/14), menu.ts 100% (10/10), survivors justified

## Review findings

One cold spec reviewer, 2026-12-24, ten findings, all answered in the text above: the path check let a folder and a file
behind a linked folder through; a deleted file was both shown and refused; three triggers with three actions had no
mapping; ways into a folded panel; two width criteria not amended; what is polled and when; what 1 MB measures; who owns
the new component; a listed file that cannot be read; which names count as a path.

One cold work reviewer, 2026-12-24: every proof passed and still 3 findings that block, 3 to fix and 1 nit, all fixed:
files with accents or spaces in their name could not be shown; nor any with `diff.noprefix`; the promise that no program of
git's configuration runs, which filters and fsmonitor break, now says what is true; a file with only its permissions
changed showed empty; a button inside a link; a proof that passed with the late answer let through; the focus lost on
unfolding. The drive found four more: «See it large» gave no room, the header's tools cut at half width, the context line
in two rows, the head of the code in another grey.
