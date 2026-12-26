# What Atril types never answers for the person

Targets: workspaces

## Outcomes

Whoever asks for it, the window or another AI, words typed into an agent never say yes to what it asks permission for; and a command is read as it will run.

## Scope boundaries

- Out: seeing the prompt of the tests' agent any other way than on its screen.

## Constraints

- The hook writes to disk no more of a tool than now: its name, a command or a path.

## Prior decisions

- What Atril itself types is a message like the person's: it takes the place of a permission and never lands over the options of a question (assumed).

## Task breakdown

- One guard for all that is typed.

## Verification criteria

- **W198** (amended) On every PreToolUse the hook shall remember, per session, the tool name and what it works on (the command for `Bash`, whole and with its line breaks; the path for `Edit`/`Write`/`MultiEdit`, else nothing); when it writes a `permission` wait it shall store that pair as `{ tool, summary }`, and the question shall show it with its line breaks.
  Proof: src/main/agent-hook-waits.test.ts a permission names the tool it waits for
- **W1671** While an agent waits for a permission or for one of some options, `{ continue: true }` (W75) shall type nothing and answer «Esa opción ya no existe.»; what Atril writes to an agent in its own words shall not be written over the options of a question, and over a permission it shall go as W1572 says of a composed text.
  Proof: src/main/status-free-text.test.ts nothing Atril types chooses for the person
- **W1672** If the tests' agent shows a numbered prompt when a test is asked again (W116), then nothing shall be typed and the answer shall be «El agente espera tu respuesta: contéstale antes.».
  Proof: src/main/qa-live.test.ts nothing else talks to the agent while the person has the screen
