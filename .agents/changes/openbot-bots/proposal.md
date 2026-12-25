# openbot-bots

Tracker: none
Queued: 2026-12-24

## The ask, verbatim

> y si lo hacemos compatible con openbot que ya existe dentro de nuestro atril?

> borra los bots yq ue funcione con openbot https://openbot.run/es

> primero mira si se puede integra openbot y todo esooo

It replaces `add-bots`: Atril has no bots of its own. What was asked of them, now asked of OpenBot's:

> eso bots sirven como automatizaciones de vigilar pods, datadog si ven cosas raras etc

## Reading

The person's OpenBot agents (openbot-hub/openbot, read at c9dcd0d, v0.95.0) show in a «Bots» section: talk to them, answer
them, see and pause what they watch, and turn a finding into a task.

- **The door is its local API** (`docs/automation.md` there), not MCP: MCP cannot answer a permission or a question, this
  can. The person turns on «Local scripts» per agent, in the agent's Permissions; nothing is pasted.
- Main reads `url` and `token` from `~/Library/Application Support/OpenBot/automation/` on every call (both change at each
  start) and calls `127.0.0.1`. Never the window: a request with an `Origin` gets 403. The token is never logged nor saved.
- What it gives: agents with their routines; send a message (`clientMessageId`, so a retry never doubles it) and read its
  delivery until it ends; pending questions and approvals, and their answers; create, change, pause, run and delete
  routines; create an agent; model and instructions.
- **Watching costs nothing until something changes.** Asked: «para que no gaste muchos tokens […] ¿Está todo el rato
  preguntando?». A routine on a schedule wakes the model every time (every 15 minutes is 96 runs a day), so it is not used
  to watch. Atril looks with fixed read-only commands (`kubectl get` on the chosen context and namespace; Datadog's
  monitors through its API with a read-only key kept in main), compares with the last look, and only on a change runs the
  bot's routine with what changed as payload (at most 4,000 characters, which OpenBot marks as data, not instructions).
  - The routine is kept paused, so only Atril starts it: OpenBot runs a paused routine when asked through this API.
  - The same problem wakes the bot once, not on every look; a wait between wakes and a daily cap, both changeable.
  - «Only tell me» needs no bot at all: the aviso comes from the change itself.
  - It looks only while Atril is open. Datadog keeps watching by itself, so on opening Atril reads what is still alerting.
  - The routine's instruction ends in «ask me what to do»: a question shows up in `pending`, which Atril turns into an
    aviso with «Create task».
- An approval shows its whole command and folder before «Allow». The 403 for owner-only ones, secrets and browser
  takeovers say «Answer it in OpenBot».
- Every message and every routine run spends the plan of that agent's provider: said beside the box and on the routine.

## What it cannot do

- No past conversation: Atril shows only what was sent from Atril. No streaming: an answer arrives whole.
- No avatar: a letter, as projects have. No attachments. 30 messages and runs per agent and hour by default.
- A routine's result that is not a question is not readable here (MCP's routine results would be, as a second door).

## Terms

- Its code is PolyForm Noncommercial and Atril is MIT: talk to it, never copy or ship any of it.
- Free for personal use; at work it needs its own licence (10 € a month for one person, read on 2026-12-24).
- Its own `docs/provider-terms.md` says using a Claude subscription through it is «not clear»; an API key or another
  provider avoids that. The connect screen says nothing about it; the help page does (assumed).

## To check before the contract

- Against a real OpenBot: it is not installed on this Mac. Until then only a double that follows its documentation.

## Read again on 2026-12-25 (v0.96.4, its source and docs; nothing run)

What this corrects above:

- **A schedule does not always wake the model.** A routine can have a check script; when its last line is
  `{"wakeAgent": false}` there is no turn. It works with Atril closed, but only the agent can set it, not this API. So
  Atril's own look stays, and the check script is what to offer for watching with Atril closed.
- **A routine's result can be read here**: running one answers a delivery id, and the delivery has `status`, `answer` (it
  can be `null`) and `error`.
- **«Only Atril starts it» is not true**: the person, or any script with the token, can too.
- **A routine run has no key against repeats** (`clientMessageId` is only for messages, and for 24 h): Atril never retries
  one by itself.
- There is no stream of events: Atril asks. Questions left some ten minutes may be detached.
- For the double and the tests: `OPENBOT_AUTOMATION_DIR` points its tools at another folder.
- The daily cap is gone: the person does not want one. A wait between wakes and once per failure stay.
