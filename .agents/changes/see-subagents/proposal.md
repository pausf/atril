# see-subagents

Tracker: none
Queued: 2026-12-24

## The ask, verbatim

> Diseño cómo se van viendo los subagentes.

## Reading

Shown first in the local sketch.

- In the conversation, one card with a branch per subagent: its name, what it was asked, what it does now, time and tokens;
  when it ends, its answer in a sentence. The card closes with what the main agent does with them.
- Pressing one opens it in the right panel: the ask, its steps, its answer, model, time and tokens.
- No percentage: nobody knows how much is left of an agent, so the line only says that it is alive.
- To find out before its contract: whether one subagent can be stopped without stopping the others; if not, only «Stop all».
- Built on the subagent log Atril already reads (W69), with or after `agent-chat`.

All of it (assumed) until its contract.
