# undo-to-here

Tracker: none
Queued: 2026-12-24

## The ask, verbatim

> haz todo

(said on 2026-12-24 to the list of proposals this one comes from)

## Reading

In each message of the chat, «Go back to here» returns the work's files to how they were then.

- A checkpoint per person's message, kept in git without touching the branch or the index, only in worktree works.
- Going back makes a checkpoint first, so it can itself be undone; it shows which files change before doing it.
- Never while the agent is working, never in the person's own copy, never what was already pushed.
- Waits on `agent-chat`.

All of it (assumed) until its contract.
