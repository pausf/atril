# The exact version of a model

Targets: workspaces
Durable decisions: none

## The ask

«Desde Atriz se puede cambiar el modelo, es decir, Opu 56, Opu54 o lo que sea. ¿Está hecho, no?»

It was half done: the family could be chosen, not the version.

## Decision log

### Session 2026-12-30
- Q: only the versions, or the families too? → A: both; a family alone goes on being its latest, so nobody has to come back when a new one appears (assumed)
- Q: where does the list come from? → A: by hand, in one file; Claude Code has no command that lists its models (assumed)

## Outcomes

Wherever the person or another AI chooses the model of a work, they can also choose its exact version, before it starts or in the middle of the conversation.

## Scope boundaries

In: the box's card, «Start», «New work», the line of tasks and MCP. Out: Fable, as before; the models Atril's own short questions use.

## Constraints

What is stored from before (`opus`, `sonnet`, `haiku`) is still valid.

## Prior decisions

Fable is not offered (W34).

## Task breakdown

- choose a version

## Verification criteria

- **W1875** Wherever a model is chosen, Atril shall offer under each family its exact versions, newest first, named «Opus 5.6» (Opus 5.6, 5.5, 5 and 4.8; Sonnet 5.6, 5.5 and 5; Haiku 5.5 and 4.5), and pass the one chosen to Claude Code by its full name; a family alone shall go on being its latest. In the box's card the versions shall be a second row of radios, «Version», that opens with «The latest», is there only with a family chosen, and goes back to «The latest» when the family changes; the box, the work's header and its finished row shall name the version. Ceiling: whether an account may use a version is only known by Claude Code, that says so in the conversation.
  Proof: src/renderer/effort.test.ts an exact version is chosen under its family
  Proof: src/main/agent.test.ts an exact version is offered under its family and reaches claude as it is
  Proof: src/renderer/workheader.test.ts the work header names the repo and model, never claude
- **W34** (amended) Where the person picks a model in Start or in "Nuevo trabajo", Atril shall launch Claude with `--model <model>` (`opus`, `sonnet`, `haiku` or an exact version, W1875; no flag for "Por defecto"), store it in the workspace record, and show it on the workspace row; the effort picker beside it offers Por defecto, Bajo, Medio, Alto and Muy alto (`low`, `medium`, `high`, `xhigh`). Fable is not offered.
  Proof: src/main/agent.test.ts chosen model reaches claude and the record
- **W1528** (amended) While a work is selected that is not a review session, the foot of the message box shall show a button named «Model and effort: {model}, {level}» with the model («Default model» without one) and the level («Default» without one, «Permanent» while the record holds `permanent`), and «from its next turn» while the record holds `tuning`; pressing it shall open a dialog above it with the model as radios (default, Haiku, Sonnet, Opus) and, under them, its version (W1875), the bar, what the level is for and what it spends, in words and without figures, only at «Permanent» the choice of 10, 20, 40 or 100 % of the week (20 at first), and «Keep it for» this task (at first) or every task; Escape, a press outside or the button shall close it, Escape and the button with the focus back on the button; so shall the focus leaving it, and another work taking its place.
  Proof: src/renderer/effort.test.ts the box names the model and the effort and opens the card

## Approach

One list, `VERSIONS` in `src/preload/models.ts`, from which come the type, main's list of what is valid, the selects, the card and MCP's enum: a new version is one word in one line.

| Considered | Why it lost |
|---|---|
| a free text field | a typing mistake would only be seen once the agent fails |

## Checklist

- [x] choose a version, everywhere a model is chosen · Closes: W1875, W34, W1528
  Evidence: effort.test.ts, agent.test.ts, start.test.ts and workheader.test.ts green; driven in the app in light and dark · Mutation: tools.ts 100.0% (0/0), models.ts 100.0% (11/11), models.ts 100.0% (8/8), effort.ts 100.0% (5/5), Effort.tsx 100.0% (18/18), Workspace.tsx 100.0% (29/29), WorkspaceList.tsx 100.0% (9/9), SuggestLine.tsx 100.0% (3/3); survivors justified in the allowlist
