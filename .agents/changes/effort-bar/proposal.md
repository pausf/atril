# effort-bar

Tracker: none
Queued: 2026-12-24

## The ask, verbatim

> abajo donde pone el modelo que se está utilizando para que se pueda poner pues en high, en medio, en extra high o incluso
> en permanent, ¿vale? Hace un diseño ahí bastante creativo de una barra, o sea, un diseño muy bonito, ¿vale? Y muéstramelo
> en el boceto, que se pueda interactuar.

## Reading

Shown first in the local sketch; built with or after `agent-chat`, whose message box it lives in.

- The box names the model and the effort; pressing it opens a card with the model and a bar that grows like a crescendo.
- The levels are Claude Code's own: low, medium, high, xhigh, max. Moved by dragging, by its labels or by the arrow keys.
- It says in words what each level is for and that more spends more; no invented figures.
- Each model offers only the levels it has. Changing it never interrupts the agent: it counts from the next message.
- To find out before its contract: whether a running Claude Code takes the change without a restart.
- Still under «reduce motion»; no meaning is carried by colour alone.

> Mejor que pongas permanent, ¿no? Y hazme otro diseño. O sea, muéstrame unos cuantos diseños de la barra.

> El permanent es un tipo de como el medium, el high y estas cosas, ¿eh? El permanent es que tú sigas hacia adelante,
> ¿vale? Y no pares, o sea, hasta que termines todo.

> Quédate con la primera, con la del crescendo.

- Six levels: Claude Code's five and «Permanent», Atril's own: the highest effort, and it goes on by itself until every part
  is done. It stops only when it needs the person, when everything is done, or at the share of the week set in the card.
  It builds on Atril's go-on after a stop, whose cap of 5 it replaces with that share.
- «Permanent» never merges nor publishes by itself, and never answers a permission for the person.
- How long a choice lasts: this message, this task, or every task.
- The design is Crescendo.

All of it (assumed) until its contract, but the design and what «Permanent» means.

## Facts for the contract (docs read 2026-12-24)

- `/effort <level>` and `/model <name>` run in a live session without a restart, even mid-turn; effort counts from the next
  message, the model from the next request (code.claude.com/docs/en/interactive-mode.md).
- Typed with a level, `/effort` SAVES it as the person's default for every session; only `max` stays in the session
  (model-config.md). So «this task only» cannot just type it: the contract must say so or put the default back.
- `CLAUDE_CODE_EFFORT_LEVEL` outranks `/effort`. Levels vary by model.
