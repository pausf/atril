# project-talk

Tracker: none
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
- Q: (cold review) can another work of the person's folder go on with the talk's conversation, or the talk with theirs? → A: no: works that live there are resumed by name (assumed)
- Q: (cold review) does the hook that keeps an agent building reach a talk? → A: no session that reviews or talks is sent back to the repo's open boxes (assumed)
- Q: (cold review) and a folder Claude Code has never been trusted with? → A: the talk is not opened, so no message can answer that question; one button opens Claude there in Terminal, where the person answers it (assumed)
- Q: (cold review) a message of the person's that starts with `!`? → A: it is theirs to run, as in any work and as in their own terminal; the promise is about Claude (assumed)
- Q: (cold review) where is «Turn into a task»? → A: beside the message box, where the effort is in other works; it opens the dialog that lets the text be left out (assumed)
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

- **W1556** When the window asks to talk with a repo, main shall answer the repo's record with `talk` if there is one, started again as W141 does when it is stopped, and otherwise open a review session (W90) in the repo's folder with `talk`, the title «Conversation» and the branch it is on, or the short commit when on none, running no git that writes; Claude shall start with `--tools Read,Glob,Grep,WebFetch,WebSearch,AskUserQuestion`, `--strict-mcp-config`, `--no-chrome` and a note that says it can only read and where a change goes, joined to the lessons' note (W169) when the repo has them. Two requests at once shall open one. An unknown repo or a broken folder shall be refused as W155 does, and a folder that neither itself nor one above is trusted in Claude Code's own file, with that reason and `fix: 'trust'`. Ceiling: one test holds a case per clause.
  Proof: src/main/talk.test.ts a talk opens once and can only read
- **W1557** When a session with `talk` is reopened, main shall start it with W1556's flags. When the window asks to open Claude in a repo's folder, main shall open Terminal there running `claude`, and refuse an unknown repo.
  Proof: src/main/talk.test.ts a session in the person's folder goes on with its own conversation
  Proof: src/main/talk.test.ts a talk opens once and can only read
- **W141** (amended) When reopening a workspace is asked by id while its agent is stopped — no session, or a session whose recorded pane is dead (W16), which is ended first — and its folder exists, Atril shall start a tmux session with the same name in that folder running `agentArgv` with the record's model and effort, plus `--continue` only when a transcript is recorded for it (`transcripts/<session>`), or, for a work or session in the person's own folder (`in-place` or `review`), `--resume` with the name of the newest file recorded there and nothing when none is left, leaving its auto marker as it is, store the new pane id and `openedAt` (the time of this start in epoch milliseconds, different from the record's previous one), and answer the workspace as alive; with `more: true` the effort goes one level up (none or `medium` → `high`, `low` → `medium`, `high` → `xhigh`) and is stored.
  Proof: src/main/workspaces.test.ts a stopped work reopens where it was
  Proof: src/main/talk.test.ts a session in the person's folder goes on with its own conversation
- **W217** (amended) When the hook gets `Stop`, W228, W229 and W219 do not hold, the session is not one of `mode: 'review'`, has no pause mark (W86), fewer than 5 blocks are in a row (W218), or W1532 allows more, and at least one `.agents/changes/*/proposal.md` under the repo root has an open box, then the hook shall print `{"decision":"block","reason":…}` whose reason names every change with open boxes and its count, and write `state: working` with no `kind`. The repo root is the nearest folder at or above the payload's `cwd` that holds `.git` (a file or a folder); without one, nothing is open. An open box is a line matching `^\s*[-*]\s+\[ \]`, outside a ``` fence, between the `## Checklist` heading and the next `## ` heading.
  Proof: src/main/agent-hook-stop.test.ts a stop with open boxes keeps the agent going
  Proof: src/main/agent-hook-stop.test.ts only open boxes under the checklist of the repo count
  Proof: src/main/agent-hook-stop.test.ts who reviews or talks is not sent to build
- **W1558** When the window asks for a talk's request, main shall answer the person's messages of its last page (W1462) in order, without commands nor answers to a card, then, when Claude has said something, «The last thing Claude said:» and its last message cut at its end to 800 characters; while all of it is over 2000 characters it shall drop the oldest message of the person, and when only the last one is left cut that one at its end; every cut ends in «…». When the person has said nothing, or for a work that is not a talk, it shall answer an empty text. Ceiling: one test holds a case per clause.
  Proof: src/main/talk.test.ts what was said becomes a request
- **W1559** Beside a project's «+» the sidebar shall show a button «Talk with {repo}», absent when the «+» is; pressing it shall open and select the talk and leave the focus in the message box, also when the talk was stopped and the status has not caught up; while it opens it shall be `aria-disabled`, keeping the focus, and a refusal shall show under the project's heading with its reason and, for `trust`, «Open Claude in Terminal». Ceiling: one test holds a case per clause.
  Proof: src/renderer/talk.test.tsx a project is talked with and a task comes out
  Proof: src/renderer/talk.test.tsx a talk that was stopped opens ready to write in
- **W1560** While a talk is selected, «Turn into a task» shall stand in its message box, in place of the effort, and open the dialog of the sidebar's «New task» with that repo and W1558's text. An MR's review on the branch the talk is on shall open its own session, never the talk. Ceiling: one test holds a case per clause and the MR's is main's.
  Proof: src/renderer/talk.test.tsx a project is talked with and a task comes out
  Proof: src/main/talk.test.ts an MR's review is never the talk
- **W112** (amended) While «Uno» shows a workspace, the work header shall show, after the name (under it below 1240 px), the work's repo id, then « · Revisión» («Review») for a review session that is not a talk, « · {model}» for a model other than `default` and « · Auto» for an automatic work, in that order, never the agent's name; beside the name the state's words and icon (no pill), and to the right one group with the Uno/Todos switch and an icon button named «Modo foco», titled «Modo foco (⌘⇧F)», `aria-pressed` while focus is on.
  Proof: src/renderer/projects.test.ts the header holds what left the row
  Proof: src/renderer/talk.test.tsx a project is talked with and a task comes out
- **W1473** (amended) If the conversation is empty, then the chat shall say «Nothing said yet», or in a talk that it is for asking about the project and that Claude can only read here; if the transcript named is missing or cannot be opened, or has complete lines and none of them is a JSON object with a text `type`, then the chat shall say that it cannot read it and that the agent is not affected, and offer «Open the terminal» and «Try again», with the detail folded.
  Proof: src/renderer/chat.test.ts an empty or unreadable conversation says so
  Proof: src/renderer/talk.test.tsx a project is talked with and a task comes out

## Approach

### Summary

`src/main/talk.ts` opens the session through `openWorktree` with `review: true, talk: true` and builds the request from
`chatPage`. `agentArgv` learns `talk`. The renderer adds one button, one empty text and one composer tool, and reuses the
seed the automations already give to the new-task dialog.

### Technical context

`workspaces.ts` (open, reopen), `agent.ts` (flags), `trust.ts` (reading it), `resources/claude-hook.mjs` (the stop), `forge/openmr.ts` (which record is an MR's), `Projects.tsx`,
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
| Claude Code keeps its trust somewhere else one day | every talk is refused with the way to answer it: loud, and nothing is typed into its question |
| real Claude with these flags | not tried: listed in CLAUDE.md «Untested with real data» |

### Validation and rollback

The proofs, the real app with a fake `claude`, and mutation. One revert; a `talk` record left behind reads as a review.

### Complexity deliberately kept

None.

## Checklist

- [x] a project is talked with, reading only, and a task comes out of it · Closes: W1556, W1557, W1558, W1559, W1560, W141, W217, W112, W1473
  Evidence: talk.test.ts and talk.test.tsx red, then green; driven in the real app at 1240 and 900, light and dark · Mutation: agent.ts 97.4% (37/38), chat.ts 100.0% (25/25), openmr.ts 100.0% (20/20), open-project.ts 100.0% (1/1), talk.ts 100.0% (138/138), trust.ts 93.8% (15/16), workspaces.ts 100.0% (22/22), App.tsx 96.2% (25/26), Chat.tsx 92.9% (13/14), Problem.tsx 100.0% (5/5), Projects.tsx 100.0% (50/50), Sidebar.tsx 100.0% (3/3), Workspace.tsx 98.0% (49/50), OwnTaskDialog.tsx 100.0% (8/8); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic

## Review findings

One cold work reviewer, 2026-12-25: every proof passed; 2 findings to fix and 1 nit, all fixed: a talk that was stopped
opened with a message box that took nothing, and is now started again; the answers to a card had no case; a message that
starts with a short path was taken for a command, which the chat now marks where it reads it. Of its questions: a talk
could still have reached the browser, closed with `--no-chrome`; the button kept no focus while opening, now it does; the
real Claude Code's flags and its trust of a folder inside a trusted one stay untested, for CLAUDE.md at landing.
