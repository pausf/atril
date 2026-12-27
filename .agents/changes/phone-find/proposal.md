# phone-find

Tracker: none
Targets: mobile
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> «Que desde el móvil pueda buscar proyecto de repo de gitlab GitHub o buscar ficheros en el Mac» (Pau, 27 Dec 2026).

## Reading

One box on the phone finds a project that is open, a repo of GitHub or GitLab, or a file of the Mac. A project leads to a new task in it; a repo is downloaded on the Mac first; a file is read there and then.

## Decision log

### Session 2026-12-27
- Q: One search or one for each thing? → A: one box, the results in groups (assumed: on a phone, fewer places).
- Q: Which files? → A: by name, those of the person's home that Spotlight knows, never hidden ones, the Library, `node_modules`, nor those whose name says they hold keys or passwords (assumed; if more are wanted, the list is one function).
- Q: Can the phone read any path? → A: no, only what a search of this same Atril has shown (assumed: a lost phone should not be a way to ask for a path one knows).
- Q: What of a file can be read? → A: text up to 200 KB and pictures up to 3 MB; of the rest, that it is to be opened on the Mac (assumed).
- Q: Searching all of GitHub, or the person's repos? → A: the person's 100 latest, as on the Mac, and any other by its address (assumed).
- Q: Do the searches of others (the MCP) let a phone read? → A: no: only a phone searches here; the MCP has no such tool (cold review; assumed).
- Q: And a link? → A: it is shown only if where it leads could be shown, and read only while it leads to the same place (cold review; assumed).
- Q: Where is a repo downloaded? → A: where the Mac offers by default, beside the other projects (W1543); choosing a folder is for the Mac (assumed).

## Outcomes

From the works, a magnifying glass opens the search. Typing «cart» shows the projects, repos and files with that in their name. Pressing a repo downloads it on the Mac and opens a new task with it chosen; pressing a file shows it.

## Scope boundaries

In: `src/main/phone/files.ts` (new), its channels, `src/main/phone/ops.ts`, `src/preload/phone.ts`, `src/renderer/phone/`, the MCP's list, the words of the «Phone» card, the user map.

Out: searching inside files, changing, sending or giving a file to an agent; PDF and video; choosing where a repo goes; the Mac's own window.

## Constraints

- What the phone can ask for stays a closed list, and each thing runs a handler of the window.
- What is typed never becomes part of a command: it goes as one argument, with what Spotlight's own language would read escaped.
- The only paths a phone sees that Atril adds are those of the files it searched for and of a refused download, always from the home, `~`.
- A folder the Mac asks permission for is read only if the person gave it: the refusal is said, never got round.

## Prior decisions

- (2026-12-27, phone-find) A phone reads only the files that a search showed it since Atril opened, by their real path, and never one whose name or folder says it holds secrets.
- (2026-12-27, phone-find) Files are found by name with Spotlight: nothing of Atril's own reads the disk to index it.

## Task breakdown

- Find a project or a repo and start a task in it.
- Find a file and read it.

## Verification criteria

### Of `mobile`

- **PH42** When «Search» is pressed over the works, the page shall open a screen with one box, ready to type in, and below it the projects that are open; as the person types it shall show those projects, the repos of each connected forge (by their whole name, `acme/shop`) and the files whose name has what is typed, whatever the capitals, each in its group, a group only when it has any; and, once all have answered, that nothing was found when no group has. A project that cannot be used shall not be listed. There shall be no bar at the bottom. What is typed shall still be there on coming back from a result.
  Proof: src/renderer/phone/search.test.tsx projects and repos are found as one types
- **PH43** When a project is pressed, the page shall open a new task with it chosen. When a repo is pressed, it shall ask the Mac to download it, say so meanwhile, and then open a new task with it chosen; a refusal shall be said in the Mac's words, and without an answer, that it may still be downloading and that pressing it again goes on with it. While one is on its way no other shall be asked for, and who left the search shall not be taken to the new task. When what is typed begins as an address does (`https://`, `ssh://`, `git@`) and has no spaces, it shall offer to download that one, and look for no files.
  Proof: src/renderer/phone/search.test.tsx a repo is downloaded and a task starts in it
- **PH44** If a forge does not give its list, then its group shall say why with «Try again»; one that is not connected shall not be named, and when none is, the screen shall say that they are connected on the Mac.
  Proof: src/renderer/phone/search.test.tsx a forge that does not answer says why
- **PH45** When files are asked for by two characters or more, the system shall give the 50 last changed, of the first 5,000 that Spotlight gives, of the person's home whose name has them, each with its name, its folder from the home and when it changed; never one that is hidden or inside something hidden, in the home's `Library`, in a `node_modules`, a folder, or private: when its name or that of a folder it is in has `secret`, `credential`, `password`, `passwd` or `contraseña`, begins with `clave` or `claves` not followed by a small letter, is `token` or `tokens` (alone, `.txt` or `.json`), begins as an SSH key (`id_rsa`, `id_ed25519`…), has `.env` not followed by a letter, or ends in `.pem`, `.key`, `.p12`, `.pfx`, `.jks`, `.keystore`, `.keychain`, `.keychain-db`, `.kdbx`, `.ppk`, `.gpg`, `.asc`, `.ovpn`, `.tfstate` or `.tfvars`; nor a link that leads to one of those or out of the home. If Spotlight does not answer, then it shall say so. The phone shall ask 300 ms after the last key, and an answer to something typed before shall not be shown.
  Proof: src/main/phone/files.test.ts files are found by name, never the private ones
  Proof: src/main/phone/files.test.ts what is typed is never read as anything but a name
  Proof: src/renderer/phone/search.test.tsx files are asked for when one stops typing
- **PH46** When a file is asked for that a phone's search has shown since Atril opened, the system shall give its text (no zero byte in it) up to 200 KB, or its picture (PNG, JPEG, GIF or WebP) up to 3 MB; otherwise that it is of another kind, too large, gone, or that the Mac does not let Atril read it. If it was not shown by a search, or it is a link that leads elsewhere since, then the system shall refuse it and read nothing.
  Proof: src/main/phone/files.test.ts only what a search showed is read
  Proof: src/main/phone/files.test.ts what a file is decides what is given of it
- **PH47** When a file is pressed, the page shall open it with its name and folder: text as it is, wrapped; a picture as wide as the screen; or why it cannot be shown, with «Try again» only when the Mac did not answer or refused it. Going back shall return to the results.
  Proof: src/renderer/phone/search.test.tsx a file is read on the phone
- **PH23** (amended) If something moves in the works, in the MRs, in one of them, in the changes of a work, in the search or in a conversation without the person having pressed anything, then the page shall take no press there for the next 400 ms.
  Proof: src/renderer/phone/phone.test.tsx a press just after something moved counts for nothing
  Proof: src/renderer/phone/mrs.test.tsx a list that moves takes no press
  Proof: src/renderer/phone/changes.test.tsx what a work has changed is read on the phone
  Proof: src/renderer/phone/search.test.tsx files are asked for when one stops typing
- **PH12** (amended) The «Phone» card shall have the switch, off by default; on, the phones paired, each with when it was last there and «Remove», and «Add a phone», which shows the code as a picture with a text for who cannot see it, that it lasts 10 minutes and serves for one phone, and goes away by itself when a phone comes in, saying which one and with «Remove» beside it, or when the time passes. It shall say that it is for a network one trusts, as somebody in the same one could get in between, write to the agents and read files.
  Proof: src/renderer/settings/phone.test.tsx a phone is added and removed
- **PH27** (amended) The page shall read the list when its screen is opened or is seen again, if a minute has passed since the last reading, and when «Check again» is pressed; an MR each time it is opened, when it is seen again after a minute, and when «Check again» is pressed; neither on a clock. What was read shall be on screen meanwhile, also when reading it again fails. If the Mac does not answer, then it shall say so and keep it. If an MR cannot be read, then «Check again» shall read the list before it, as the Mac only knows those of its last listing. An MR that was open shall be there when the page is read again, its score as soon as the list is.
  Proof: src/renderer/phone/mrs.test.tsx the forge is not asked on a clock
  Proof: src/renderer/phone/mrs.test.tsx an MR is still there after the page is read again
- **PH5** (amended) When a paired phone asks for one of `now`, `page`, `answer`, `write`, `pause`, `resume`, `projects`, `start`, `mrs`, `mr`, `reply`, `suggest`, `approve`, `changes`, `file`, `repos`, `open`, `find` or `read`, the system shall run the window's handler for it and answer encrypted under that phone's key: of `projects` only each one's id and whether it can be used, of `start` only the work's id, or the refusal's words and whether a folder of its own gets past it, of `page` the messages with the names of their files and tools and not where they are, of `open` the project's id or the refusal's words with the home as `~`, of `find` where each file is only from the person's home, of the rest what the handler gives or what its own criterion keeps of it; anything else, or arguments of another kind, shall be answered with an error and run nothing. A handler that throws shall be answered with its words.
  Proof: src/main/phone/server.test.ts only what is on the list is run
  Proof: src/main/phone/ops.test.ts nothing says where things are on the Mac
  Proof: src/main/phone/ops.test.ts a repo is found and downloaded
  Proof: src/main/phone/ops.test.ts only what was on screen goes to the forge

## Approach

### Summary

A screen on the phone over four more entries of the closed list: two run what «Open project» already runs on the Mac, two run a new small module that finds and reads files.

### Technical context

macOS `mdfind`, through the injected `run`; Electron's main; React 19; vitest. The MCP's own guard asks for a place for the new channels: both are left out, whoever uses it finds and reads the Mac's files by itself.

### The approach

- **`src/main/phone/files.ts`**: `serveFiles(ipc, { run })` with `atril:files:find` and `atril:files:read`. Find runs `mdfind -onlyin <home> 'kMDItemFSName == "*…*"cd'`, with `\`, `"` and `*` escaped; drops the ones `left()` says and stats the first 5,000 left; gives the newest 50 and remembers their paths with the real ones. `~/…` is how a path goes out and comes back.
- **Read**: known path whose `realpath` is the one there was, `stat`, then by its first bytes a picture, or text when it has no zero byte.
- **Ops**: `repos(forge)` gives name, address and when; `open(address)` runs `open:clone` with no folder (W1543's); `find`, `read` as they are.
- **`Search.tsx`** and **`FileView.tsx`**; `Screen` gains `search` and `path`; the button in the works' header.
- **Waiting**: `open` is waited for five minutes; pressed again, the Mac's handler waits for the download there is (W1546), so nothing is downloaded twice.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Walking the disk | minutes, and every folder asks for permission |
| Reading any path the phone sends | a lost phone would read whatever one can name |
| GitHub's own search | other people's repos, one call for each key, and GitLab's is another one |

### Risks

| Risk | Mitigation |
|---|---|
| A private file is shown | `left()` over the name and every folder, tested by name, and again on the real path |
| Spotlight does not index a folder | accepted: it says nothing was found |
| A phone can make the Mac download any address and start an agent there | accepted: whoever has a paired phone can already write to the agents; the card says so |
| A link leads out of the home | `realpath` when it is shown and when it is read |

### Validation and rollback

To be forced red: the real path of a link to `~/.ssh`. Driven in the real app with a fake `mdfind` and a home of its own. Rollback: one revert; nothing is kept.

### Complexity deliberately kept

The memory of what was shown: without it, `read` is a door to the whole home.

## Review findings

Cold review of the work, 27 Dec: 73 proofs, all passed. Fixed: reading the page again with a file open broke it for good (blocks · sometimes · sticks); the guard of PH23 was lost after reading a file (should-fix); `claves_banco.txt` and `prod.env-backup` were shown (should-fix); a refused download was not said to who had left (should-fix); reading a file did not count as leaving the search (should-fix); «nothing» was said before the projects came (nit); a folder that Atril may not enter read as gone (nit). Also, names with a line break are found whole.
- found by a later branch · rare · sticks: with an MR open, reading the page again left it blank: its score was looked for in a list that is not read then. PH27 says it now.

## Checklist

- [x] a project or a repo is found and a task starts in it · Closes: PH42, PH43, PH44, PH5
  Evidence: the functional and gates videos of the request · Mutation: tools.ts 100.0% (0/0), open-project.ts 100.0% (1/1), files.ts 100.0% (177/177), ops.ts 100.0% (17/17), Changes.tsx 100.0% (7/7), Mr.tsx 100.0% (1/1), Phone.tsx 100.0% (71/71), Search.tsx 98.2% (274/279), Phone.tsx 100.0% (1/1); survivors justified in the allowlist
- [x] a file is found and read · Closes: PH45, PH46, PH47
  Evidence: the functional and gates videos of the request · Mutation: tools.ts 100.0% (0/0), open-project.ts 100.0% (1/1), files.ts 100.0% (177/177), ops.ts 100.0% (17/17), Changes.tsx 100.0% (7/7), Mr.tsx 100.0% (1/1), Phone.tsx 100.0% (71/71), Search.tsx 98.2% (274/279), Phone.tsx 100.0% (1/1); survivors justified in the allowlist
