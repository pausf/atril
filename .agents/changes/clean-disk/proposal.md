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

- What there is to delete, with its size, and the two new times.
- Deleting it, by hand and by itself.

## Verification criteria

- **AU1** (amended) When an automation is saved, main shall keep it in `automations.json` with an id, a name of 1 to 80 characters, its kind (`repo`, `stuck`, `disk` or `ask`), its project (required but for `stuck` and `disk`, which have none), when it runs, and, for `ask`, a text of 1 to 2000; a new `ask` off and the others on, but as AU27 says; and refuse anything else, saying which field. When it runs is one thing: every hour, Monday to Friday at an hour, one weekday at an hour, one of AU28's, or, but for `stuck` and `disk`, an event: an MR merged or an MR's CI turning red. A file it cannot parse shall be set aside with another name, which the screen says, and never written over. Ceiling: one test holds a case per clause.
  Proof: src/main/automations.test.ts an automation is kept only when it is whole
- **AU7** (amended) When a run ends (a check when it answers, a request when its work is open), main shall keep when it began, how long it took, what it found or why it did not run, and its work's id, the newest 200 and, however old, the last of each automation that was not skipped. A check that found something, or a run that failed, shall leave a notice, unless its last run said the same, or AU31's in its place; one that did not start shall not. A check that could not look at a part and found nothing is failed. A run cut by closing Atril shall be kept as failed and told once; one cut while it deleted (AU31) shall say that part of it may be gone.
  Proof: src/main/automations.test.ts every run is kept and only news is told
- **AU9** (amended) The tab «Ejecuciones» shall list the runs, newest first, filtered by project and by those with something to look at; one of a check with findings, but for `disk`, shall offer «Crear tarea», which opens the new-task dialog with its project and what it found; one with a work, «Abrir». Ceiling: one test holds a case per clause.
  Proof: src/renderer/automations/automations.test.tsx a run leads to its task
- **AU27** An automation of kind `disk` shall have no project, one or more of the entries `packages`, `builds`, `downloads`, `snapshots` and `emulators`, and whether it deletes by itself (`erase`; no, unless it says so); main shall refuse any other entry, and one with none. It may tell a bot, as the other checks (AU18). One that deletes by itself shall be left off when it is made and whenever its entries or `erase` change, so that turning it on is the yes to what it says then. Ceiling: one test holds a case per clause.
  Proof: src/main/automations.test.ts a clean of the disk is kept only when it is whole
- **AU28** There shall be two more times: `{ every: 'days', days, at }`, every 1 to 60 days at an hour, counted in days of the calendar from its last run or, with none, from when it was saved or turned on (with a last run, saving it, changing its number of days or turning it off and on shall not move where they are counted from); and, for `disk` only, `{ free }`, when fewer than 10, 20, 50 or 100 GB are free, looked at with every tick and never within 24 hours of its last run. A disk whose free room cannot be read runs nothing. Ceiling: one test holds a case per clause.
  Proof: src/main/automations.test.ts it runs every so many days, or when little room is left
- **AU29** When it runs, main shall look, for each entry chosen, at these and nothing else, one line for each that is there: `packages`, `~/.npm/_cacache` (`npm`) and pnpm's store (`pnpm`); `builds`, `~/Library/Developer/Xcode/DerivedData` (`xcode`) and `~/.gradle/caches` (`gradle`); `downloads`, `~/Library/Caches/Homebrew/downloads` (`homebrew`); `snapshots`, one line for all, with how many: those that `tmutil listlocalsnapshots /` names `com.apple.TimeMachine.<date>.local`, but the newest of them and any whose date another mounted disk has too, those disks being the ones `mount` says are APFS, but `/`, those under `/System/` and the simulators' systems under `/Library/Developer/CoreSimulator/` (a line of it that cannot be read, or one of those that cannot be asked, is said as not looked at); `emulators`, one line each: Android's that AU35 says and simulators that are `Shutdown`. Each line shall have its size or, for pnpm and the snapshots, that it is known once done. The run is `found` with 1 GB or more, or with pnpm or snapshots; otherwise `fine`. What is not installed or not there shall not be mentioned, and what could not be looked at, said (AU7). Ceiling: one test holds a case per clause.
  Proof: src/main/automations-disk.test.ts it finds what can go, with its size
- **AU35** An emulator shall be found only when it was used once and last more than 30 days ago: a simulator, by the later of its `lastBootedAt` and the date of its `device.plist`; one of Android, by its newest file, and none of them while any Android emulator runs. One of Android is the folder that the `path=` of an `.ini` of `~/.android/avd` names, only if it is a folder inside `~/.android/avd`, and goes with that `.ini`. Not if any other `.ini` there, a link too, names it or something inside it by `path=` or `path.rel=`, compared as real paths; if one cannot be read, or what it names cannot be told for certain, no Android emulator is offered and that is said. Before deleting one its `.ini` shall be marked, and goes last: a marked one is offered again whatever its dates, with nobody running, unless a file was written in it since. Two with the same name shall be told apart by their system version and, if that is the same too, by the start of their id. Ceiling: one test holds a case per clause.
  Proof: src/main/automations-disk.test.ts an emulator is found only when nobody uses it
- **AU30** When `atril:auto:clean` (run, ids) is asked and that run is the newest of its automation, `found` and not cleaned yet, main shall delete those of its lines with those ids and nothing else, whatever the automation says by then, looking again right before each: a folder only if it is AU29's, inside the home and with no link in its path; `npm` and `pnpm` not while one of them installs (any of npm's aliases of `install`, `ci`, `install-test`, `install-ci-test`, `update`, `dedupe`, `rebuild` and `link`, `create` and `init`, `audit fix`, pnpm's `dlx`, `create` and `deploy`, and, while its process is under 10 minutes old or its age cannot be read, `npm exec` and `npx`), `homebrew` not while Homebrew runs, `xcode` not while Xcode or `xcodebuild` runs, `gradle` not while a daemon of it runs, each of which it shall say; an emulator only if AU35 still finds it; of the snapshots, only those that AU29 finds then and the run counted. Any other run or id shall be refused with nothing deleted. Ceiling: one test holds a case per clause.
  Proof: src/main/automations-disk.test.ts it deletes only what was found and is still so
- **AU31** When it has deleted, the run shall say how much was freed, measured in the free room of the disk, and what could not be deleted and why, one line each; nothing can be deleted from that run again, nor two deletions run at once. That a deletion began shall be kept in the run before the first delete, and what came of it before it stops counting as under way; closed in between, the run shall be kept as failed, saying that part may be gone, and nothing can be deleted from it. One that deletes by itself shall do so only when its time has come (AU2, AU28), and only if, when the deletion starts, it is still on with the same entries, deleting in the same run all that it found; run by hand, or by saving and trying it, it shall only look, as any other. It shall leave one notice, that says what it freed, in place of AU7's; and with `fine`, none and nothing deleted. Ceiling: one test holds a case per clause.
  Proof: src/main/automations-disk.test.ts it says what it freed
- **AU32** The templates shall have, among the free ones, «Clean the disk»: every 7 days at 10, asking first, with everything but `emulators`. Its form shall have, in place of the project, the entries as boxes, each with what it costs that it goes: «They download again by themselves», «The next build will take longer», «Installers already used», «You lose the last hours of versions on this disk; your backup stays» and, for `emulators`, marked «With care», «You lose what they have inside»; and «Ask me first» or «Delete and tell me», with, beside the latter, that it deletes only at its time. Ceiling: one test holds a case per clause.
  Proof: src/renderer/automations/automations-disk.test.tsx it is set up once
- **AU33** While AU30 would take the newest run of such an automation, the screen shall show «You can free {size}», the sum of every known size, if there is one, and one box per line, ticked but for the emulators, and «Delete {size}» with the sum of those ticked, «Delete» when none has a known size, disabled with none ticked and while anything is being deleted, which main says in `atril:auto:get`; once done, what it freed or why it could not. Ceiling: one test holds a case per clause.
  Proof: src/renderer/automations/automations-disk.test.tsx one press frees it
- **AU34** Over MCP it can be made, run and read as the others are, but not with `erase`, which only the window can set, nor changed or turned on when it has it, which is looked at as the change is made; and deleting shall ask the person in Atril first, naming each line with its size as its run says them.
  Proof: src/main/mcp/tools.test.ts deleting what a clean found asks the person

## Approach

### Summary

A third check beside `repo` and `stuck`, whose findings can be acted on, and a small module that is the only one that knows what can be deleted.

### Technical context

`src/main/automations.ts` runs and keeps; `automations-checks.ts` has the two free checks; a run keeps text lines, to which this one adds `clean: { id, text, size? }[]`, the ids of AU29 and, for emulators, `android:<name>` and `simulator:<udid>`; and `freed`, once deleted. The dates of the snapshots a run counted are kept with it. `check` gets the automation. Blast radius: `automations.ts`, new `automations-disk.ts`, the wiring in `automations-start.ts`, `api.ts`, the preload, `mcp/tools.ts`, `AutomationDialog.tsx`, `RunRow.tsx`, `when.ts`, `i18n-es.ts`, `styles.css`, `.agents/user-map.md`.

### The approach

`createDisk({ home, run, now })` gives `look(entries)` and `erase(ids)`. Sizes with `du -sk` through the runner, free room with `statfs`. Folders go with `fs.rm(recursive)`, which does not follow links, after comparing `realpath` with the path expected. Who has something open, from `ps -axo etime=,command=`, and which disks there are, from `mount`. pnpm with `pnpm store prune`: on APFS it clones, so nearly the whole store goes, and it downloads again; snapshots with `tmutil listlocalsnapshots /` and `tmutil deletelocalsnapshots <date>`. `deletelocalsnapshots` works by date on every mounted disk, which is why a date that another one has is left alone. Simulators with `xcrun simctl list devices -j` (`state`, `lastBootedAt`, `dataPath`, `dataPathSize`) and `simctl delete`.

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

`pnpm check`, mutation on the changed files, a drive with a home of its own full of invented caches, a video. One revert. An Atril of before that opens a file with one of these takes it for «Stuck works» and shows a wrong time; it deletes nothing. Say so in the request, with the way out: delete that automation.

### Complexity deliberately kept

Looking again before deleting: between the notice and the press there can be days.

## Checklist

- [x] what can go, with its size, at its time · Closes: AU1, AU27, AU28, AU29, AU32, AU35
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: automations-disk.ts 98.4% (666/677), automations-start.ts 100.0% (9/9), automations.ts 98.8% (492/498), tools.ts 98.1% (53/54), size.ts 100.0% (10/10), AutomationDialog.tsx 99.1% (225/227), Automations.tsx 91.9% (34/37), RunRow.tsx 100.0% (32/32), when.ts 100.0% (61/61), paths.ts 100.0% (2/2), CleanBox.tsx 98.6% (69/70), Leave.tsx 100.0% (2/2); survivors justified in the allowlist
- [x] deleting it, by hand, by itself and over MCP · waits on box 1 · Closes: AU7, AU9, AU30, AU31, AU33, AU34
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: automations-disk.ts 98.4% (666/677), automations-start.ts 100.0% (9/9), automations.ts 98.8% (492/498), tools.ts 98.1% (53/54), size.ts 100.0% (10/10), AutomationDialog.tsx 99.1% (225/227), Automations.tsx 91.9% (34/37), RunRow.tsx 100.0% (32/32), when.ts 100.0% (61/61), paths.ts 100.0% (2/2), CleanBox.tsx 98.6% (69/70), Leave.tsx 100.0% (2/2); survivors justified in the allowlist
