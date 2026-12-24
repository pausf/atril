# project-talk

Tracker: none
Queued: 2026-12-24
Targets: workspaces
Durable decisions: the three in Prior decisions below

## The ask, verbatim

> no solo se puede abrir proyecto creando tarea si no que se puede abrir por carpeta loca, github , gitlab lo que sea y puede havlar desde alli y crear tareas de alli

## Reading

Beside a project's name, a button opens a conversation with it, with no task and no branch: it reads the code as it is
and has no tool that changes it. «Turn into a task» opens the new-task dialog with what was said.

## Decision log

### Session 2026-12-24
- Q: does pressing the name open the conversation? → A: no: the name folds the project (W1453); a button beside its «+» opens it (assumed)
- Q: how is it kept from changing anything? → A: Claude Code starts with only its reading tools and no MCP server; there is no command tool, so no git either (assumed; if the person misses `git log`, that is a later change)
- Q: which kind of work is it? → A: a review session's: the repo's own folder, no branch made, no Libretto panel; marked `talk` (assumed)
- Q: one or several per project? → A: one; the button goes to it while it exists (assumed)
- Q: what goes to the task? → A: what the person wrote and Claude's last answer, cut to what a task holds and editable before it starts; nothing is asked of Claude (assumed)

## Outcomes

- Pressing the button of a project shows its conversation, ready to write in, with the person's branch and files as they were.
- What was said there becomes a task without writing it again.

## Scope boundaries

**In:** the button, the session, reopening it, the text of the task.
**Out:** a conversation across projects; choosing its model; Claude writing the request; running commands in it; a conversation without a project.

## Constraints

- The person's own folder: no git that writes, and its trust in `~/.claude.json` is never written (W31).
- `src/main/index.ts` may not grow past its line cap: the handlers live in their own module.

## Prior decisions

- A session that must not change anything is given no tool that could, rather than being asked not to.
- A session in the person's own folder is resumed by its own name: `--continue` takes the folder's last one, which may be a terminal of theirs.
- W90, W91: review sessions run in the repo's folder and have no Libretto panel.

## Task breakdown

- the session, its reopening and what else reads review records
- the button, the header and the way to a task

## Verification criteria

- **W1556** When the window asks to talk with a repo, main shall answer the repo's record with `talk` if there is one, and otherwise open a review session (W90) in the repo's folder with `talk`, the title «Conversation» and the branch it is on, or the short commit when on none, running no git that writes; Claude shall start with `--tools Read,Glob,Grep,WebFetch,WebSearch,AskUserQuestion`, `--strict-mcp-config` and a note that says it can only read and where a change goes, joined to the lessons' note (W169) when the repo has them. Two requests at once shall open one. An unknown repo or a broken folder shall be refused as W155 does. Ceiling: one test holds a case per clause.
  Proof: src/main/talk.test.ts a talk opens once and can only read
- **W1557** When a review session is reopened, main shall resume its own conversation by name, and start a new one when it has none, never with `--continue`; one with `talk` shall keep W1556's flags. Ceiling: one test holds a case per clause.
  Proof: src/main/talk.test.ts a session in the person's folder goes on with its own conversation
- **W1558** When the window asks for a talk's request, main shall answer the person's messages of its last page (W1462) in order, without commands nor answers to a card, then «The last thing Claude said:» and Claude's last message; over 2000 characters it shall drop the oldest messages of the person first, never the last, and cut what still does not fit with «…»; with nothing said, or for a work that is not a talk, an empty text. Ceiling: one test holds a case per clause.
  Proof: src/main/talk.test.ts what was said becomes a request
- **W1559** Beside a project's «+» the sidebar shall show a button «Talk with {repo}», absent when the «+» is; pressing it shall open and select the talk and leave the focus in the message box; while it opens it shall be disabled, and a refusal shall show under the project's heading with its reason. Ceiling: one test holds a case per clause.
  Proof: src/renderer/talk.test.tsx a project is talked with and a task comes out
- **W1560** While a talk is selected, its header shall name the repo without «Review», an empty conversation shall say that it only reads and that a folder new to Claude Code asks for trust in the terminal, and «Turn into a task» shall open the new-task dialog with that repo and W1558's text. An MR's review on the branch the talk is on shall open its own session. Ceiling: one test holds a case per clause and the MR's is main's.
  Proof: src/renderer/talk.test.tsx a project is talked with and a task comes out
  Proof: src/main/talk.test.ts an MR's review is never the talk

## Approach

### Summary

`src/main/talk.ts` opens the session through `openWorktree` with `review: true, talk: true` and builds the request from
`chatPage`. `agentArgv` learns `talk`. The renderer adds one button, one empty text and one composer tool, and reuses the
seed the automations already give to the new-task dialog.

### Technical context

`workspaces.ts` (open, reopen), `agent.ts` (flags), `forge/openmr.ts` (which record is an MR's), `Projects.tsx`,
`Workspace.tsx`, `Chat.tsx`, `App.tsx`. About 10 files.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| `--permission-mode plan` | it still holds the editing tools and ends asking to leave the mode, which would then edit the person's copy |
| a worktree of its own | a folder and a branch for something that only reads, and it would not see the uncommitted code |
| Claude summing up the request | spends the plan for something the person can edit |

### Risks

| Risk | What catches it |
|---|---|
| Claude Code changes the name of a tool | a tool it does not know is not given: it reads less, never writes |
| the folder is not trusted yet | the empty conversation says where to answer |
| real Claude with these flags | not tried: listed in CLAUDE.md «Untested with real data» |

### Validation and rollback

The proofs, the real app with a fake `claude`, and mutation. One revert; a `talk` record left behind reads as a review.

### Complexity deliberately kept

None.

## Checklist

- [ ] a project is talked with, reading only, and a task comes out of it · Closes: W1556, W1557, W1558, W1559, W1560
