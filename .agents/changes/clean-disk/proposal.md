# clean-disk

Tracker: none
Targets: automations
Durable decisions: the five in Prior decisions below

## The ask, verbatim

> Y la automatiracion ya sabes que cuando trabajamos tanto se va llenado de cache ,nom , time machine , emuladores etc... que a eouwden ir limpiando cada X eso me interesa por ejemplo en un a automatización

## Reading

An automation that frees the Mac's disk of what tools leave behind and make again by themselves. It runs every so many days or when little room is left, says what it found and its size, and deletes it when told, or by itself if the person chose so. Sketch: `bocetos/automatizacion-limpiar-disco.jpg` (local).

## Decision log

### Session 2026-12-30
- Q: when? → A: «cada X»: every so many days, chosen by the person; also when fewer than so many GB are free (assumed, told to the user)
- Q: does it ask first? → A: yes unless the person chooses «Delete and tell me» (assumed, told to the user)
- Q: who deletes? → A: Atril, from a closed list; a bot or Claude is only told (told to the user)
- Q: emulators? → A: they are in the list, unticked: they would have to be made again (told to the user)
- Q: Time Machine? → A: only the snapshots macOS keeps on this disk, all but the newest; never the backup on another disk (told to the user)
- Q: old versions that Homebrew keeps installed? → A: not touched, only what it downloaded (assumed)
- Q: anything else that fills a disk (Docker, `node_modules`, Downloads, the Trash)? → A: no: nobody can say they come back by themselves (assumed)

## Outcomes

- I turn on «Clean the disk» once and stop thinking about it.
- I see what can go, with its size, and one press frees it.
- Nothing of mine is lost: neither projects, nor documents, nor the backup.

## Scope boundaries

In: this kind of automation, on the Mac and over MCP. Out: Docker, `node_modules`, the Trash, Downloads, logs, any folder the person writes, the phone.

## Constraints

- What is deleted comes from a closed list in main; the window and MCP only say which of its entries, never a path.
- Tests never touch the real home nor run a real `tmutil`, `simctl` or `pnpm`: home and runner come from outside.
- Nothing with `sudo`.

## Prior decisions

- **The list of what can be deleted is closed and lives in main**, 2026-12-30: a path never travels.
- **It asks before deleting unless the person said otherwise** (assumed), 2026-12-30.
- **Emulators are off to begin with** 2026-12-30: they do not come back by themselves.
- **Only the snapshots on this disk, and never the newest**, 2026-12-30.
- **A bot is told; it never deletes**, 2026-12-30.

## Task breakdown

- The two new times.
- What there is to delete, with its size.
- Deleting it, by hand and by itself.

## Verification criteria

- **AU27** An automation of kind `disk` shall have no project, one or more of the entries `packages`, `builds`, `downloads`, `snapshots` and `emulators`, whether it deletes by itself (no, unless it says so), and one of the times of `stuck` or one of AU28's; main shall refuse any other entry, and one with none. A new one shall be on, but one that deletes by itself, or one changed to, off. Ceiling: one test holds a case per clause.
  Proof: src/main/automations.test.ts a clean of the disk is kept only when it is whole
- **AU28** There shall be two more times: every `days` days, 1 to 60, at an hour, counted in days of the calendar from its last run or, with none, from when it was saved or turned on; and, for `disk` only, when fewer than 10, 20, 50 or 100 GB are free, looked at with every tick and run once a day at most. A disk whose free room cannot be read runs nothing. Ceiling: one test holds a case per clause.
  Proof: src/main/automations.test.ts it runs every so many days, or when little room is left
- **AU29** When it runs, main shall measure, for each entry chosen: `packages`, npm's `~/.npm/_cacache` and what pnpm's store holds that no project uses; `builds`, `~/Library/Developer/Xcode/DerivedData` and `~/.gradle/caches`; `downloads`, `~/Library/Caches/Homebrew/downloads`; `snapshots`, the local ones of Time Machine but the newest; `emulators`, those of Android and the simulators that are off and were last used more than 30 days ago, each by its name. It shall keep in its run one line of each that is there, with its size or, for pnpm and the snapshots, that it is known once done; the run is `found` with 1 GB or more, or with something of unknown size, and otherwise `fine`. What is not installed or not there shall not be mentioned, and what could not be looked at, said (AU7). Ceiling: one test holds a case per clause.
  Proof: src/main/automations-disk.test.ts it finds what can go, with its size
- **AU30** When the person presses «Delete {size}» in the newest run of such an automation, main shall delete what was ticked of what that run found, and nothing else, looking again right before: a folder only if it is the one of the list, inside the home and with no link in its path; `builds` not while Xcode, `xcodebuild` or a Gradle daemon is open, which it shall say; an emulator only if it is still off and unused; a snapshot only by its date and never the newest of now. Ceiling: one test holds a case per clause.
  Proof: src/main/automations-disk.test.ts it deletes only what was found and is still so
- **AU31** When it has deleted, the run shall say how much was freed, measured in the free room of the disk, and what could not be deleted and why, one line each; what was deleted cannot be deleted again from that run, nor two deletions run at once. One that deletes by itself does so in the same run, leaves a notice with what it freed, and does nothing when AU29 gives `fine`. Ceiling: one test holds a case per clause.
  Proof: src/main/automations-disk.test.ts it says what it freed
- **AU32** The templates shall have, among the free ones, «Clean the disk»: every 7 days at 10, asking first, with everything but `emulators`. Its form shall have, in place of the project, the entries as boxes with what each costs when it goes («They download again by themselves», «The next build will take longer»), `emulators` marked «With care», and «Ask me first» or «Delete and tell me». Ceiling: one test holds a case per clause.
  Proof: src/renderer/automations/automations-disk.test.tsx it is set up once
- **AU33** While the newest run of such an automation has something to delete, the screen shall show it with one box per line, all ticked, and «Delete {size}» with the sum of those ticked, or «Delete» when none has a known size, disabled with none ticked and while it deletes; with what it freed once done, or why it could not. It shall offer no «Create task». Ceiling: one test holds a case per clause.
  Proof: src/renderer/automations/automations-disk.test.tsx one press frees it
- **AU34** Over MCP it can be made, run and read as the others are, and deleting shall ask the person in Atril first, as what cannot be undone does.
  Proof: src/main/mcp/tools.test.ts deleting what a clean found asks the person

## Approach

### Summary

A third check beside `repo` and `stuck`, whose findings can be acted on, and a small module that is the only one that knows what can be deleted.

### Technical context

`src/main/automations.ts` runs and keeps; `automations-checks.ts` has the two free checks; a run keeps text lines, to which this one adds `clean: { id, size? }[]`, where `id` is an entry and, for emulators and snapshots, which one. `check` gets the automation. Blast radius: `automations.ts`, new `automations-disk.ts`, the wiring in `automations-start.ts`, `api.ts`, the preload, `mcp/tools.ts`, `AutomationDialog.tsx`, `RunRow.tsx`, `when.ts`, `i18n-es.ts`, `styles.css`, `.agents/user-map.md`.

### The approach

`createDisk({ home, run, now })` gives `look(entries)` and `erase(ids)`. Sizes with `du -sk` through the runner, free room with `statfs`. Folders go with `fs.rm(recursive)`, which does not follow links, after comparing `realpath` with the path expected. pnpm with `pnpm store prune`; snapshots with `tmutil listlocalsnapshots /` and `tmutil deletelocalsnapshots <date>`; Android's emulators by `~/.android/avd/*.avd` and their `.ini`, used last when their newest file changed; simulators with `xcrun simctl list devices -j` (`state`, `lastBootedAt`, `dataPathSize`) and `simctl delete`.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Claude or a bot decides what to delete | what cannot be undone is not left to a guess |
| `brew cleanup` | it also takes away old installed versions |
| A folder the person writes | one slip and it is their work |
| Move to the Trash | it frees nothing until it is emptied |

### Risks

| Risk | What catches it |
|---|---|
| Something else is deleted | the closed list, the link check and AU30's test with a home full of neighbours |
| Something in use is deleted | AU30 looks for who has it open |
| `du` over a big folder takes long | it runs apart from the window, with a limit of time that is said as «could not look» |

### Validation and rollback

`pnpm check`, mutation on the changed files, a drive with a home of its own full of invented caches, a video. One revert; an automation of this kind left in the file is set aside by what reads it: say so in the request.

### Complexity deliberately kept

Looking again before deleting: between the notice and the press there can be days.

## Checklist

- [ ] the two new times · Closes: AU28
- [ ] what can go, with its size · Closes: AU27, AU29, AU32
- [ ] deleting it, by hand, by itself and over MCP · waits on box 2 · Closes: AU30, AU31, AU33, AU34
