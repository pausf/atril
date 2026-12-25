# openbot-bots

Tracker: none
Queued: 2026-12-24
Targets: bots
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> y si lo hacemos compatible con openbot que ya existe dentro de nuestro atril?

> borra los bots yq ue funcione con openbot https://openbot.run/es

> eso bots sirven como automatizaciones de vigilar pods, datadog si ven cosas raras etc

On 2026-12-25: «dale caña tambien a los bots mirando como s eintegra openbot haz pruebas con los bots si es necesario etc... y
muchas opciones de auotmatizaciones que pruebas probar».

## The reading

A screen «Bots» with the person's OpenBot agents: talk to them, answer them, see, run and pause what they do on a
schedule, and let one of Atril's free checks wake one only when it finds something new.

## Decision log

### Session 2026-12-25

- Q: which door? → A: its local API (`docs/automation.md` there, v0.96.4). MCP cannot answer a question or a permission; this can (assumed)
- Q: does a schedule of OpenBot watch things? → A: it can, and is shown; what Atril offers is cheaper: its own check looks without a model and wakes the bot when what it finds changes (assumed; the person asked that it does not spend)
- Q: a cap of wakes a day? → A: none: the person said so of the pods. OpenBot has its own, 30 requests an hour per agent
- Q: does Atril try again a routine whose answer was lost? → A: no: OpenBot has no key to tell a repeat, so it could run twice. It says it does not know (assumed)
- Q: old conversations? → A: only what was said from Atril: the API gives no history (assumed)
- Q: pods and Datadog? → A: they are checks of Atril's, and come with their own screen; here goes the way to wake a bot, for any check (assumed)
- Q: is OpenBot closed, or does no bot let Atril in? → A: it looks the same from outside, so the screen says both and helps with both (assumed; from the spec reviewer)
- Q: a free check that names a bot was born on. Is that a yes? → A: no: naming a bot turns it off, and its switch is the yes (assumed)
- Q: does the run wait for the bot? → A: no: it ends when the check does; what the bot says is in its conversation, with a link from the run (assumed)

## Outcomes

- I open «Bots» and see mine with what each one needs from me. If OpenBot is missing, or closed or with no bot open to Atril, it says so, and what to press.
- I write to one and its answer comes. If it asks or wants a permission, I answer there, seeing the whole command.
- I see its routines, run one, pause it, make one.
- An automation of mine can wake a bot when it finds something, and from the run I go to what the bot said.

## Scope boundaries

In: what the outcomes say, on this Mac's OpenBot.
Out: installing OpenBot; a server elsewhere; its settings, model and instructions; making agents; attachments; browser
takeovers and secret questions, which are answered in OpenBot; pods and Datadog.

## Constraints

- OpenBot's code is PolyForm Noncommercial: talked to, never copied. Its name is written, its logo is not used.
- The token is read by main on each call, sent only to `127.0.0.1`, never logged, stored, nor given to the window.
- What a bot writes is somebody else's text: shown as text or safe Markdown, never as HTML, never as an instruction to Atril.
- Nothing is sent to a bot without a press, or an automation whose switch the person turned on after naming it.

## Prior decisions

- Atril has no bots of its own (the person, 2026-12-24).
- Atril looks and the bot thinks: a model is woken by a change, never by a clock of Atril's.
- A routine's run is never repeated by Atril.
- Rejected: its MCP server (no answers to questions), its command line (needs Node and the same files), reading its database.

## Task breakdown

- see my bots, or why not
- talk to one, and answer what it asks
- its routines
- an automation wakes a bot

## Verification criteria

- **BT1** When the window asks for the bots, main shall read `url` and `token` from OpenBot's automation folder, ask `GET /v1/agents` with the token as a bearer and no `Origin`, and answer each agent's id and name. It shall take only an address `http://127.0.0.1:<port>`, and answer `missing` when OpenBot's own data folder (the parent of `automation`) is not there, `off` when it is but `url` or `token` are not, nothing answers, or no agent comes (OpenBot takes those files away both when it closes and when no agent lets scripts in, so they cannot be told apart), and an error with its detail otherwise; a request without an answer shall end in 10 s. Ceiling: one test holds a case per clause.
  Proof: src/main/bots.test.ts the bots are read or the reason is said
- **BT2** The token shall not be in what main answers the window, in its errors, nor in any file of Atril's.
  Proof: src/main/bots.test.ts the token stays in main
- **BT3** When the person writes to a bot, main shall send the text (1 to 100,000 characters) with a key of its own, sending it once more with the same key if the connection falls, and ask for its delivery until it ends; the window shall show it as queued, working, answered, or, with OpenBot's reason if it gives one, failed, stopped (`interrupted`, `cancelled`) or lost (its delivery answers 404, which ends it); whatever answer came shall be shown in any of them, and a completed one with none as «Ha terminado sin decir nada». What was said from Atril shall be kept, the newest 200 for each bot, and a delivery that had not ended goes on being asked for after opening Atril again. Ceiling: one test holds a case per clause.
  Proof: src/main/bots.test.ts a message is followed to its answer
  Proof: src/renderer/bots/bots.test.tsx a bot is talked to
- **BT4** While «Bots» is on screen, or something sent from Atril has not ended, main shall ask every 5 s what waits for the person (`pending`) in each bot; otherwise every 60 s, and not at all with no bots. A bot with something waiting shall show it in its list and in the count of «Bots» in the rail, and leave one notice (V27) for each request, told once however often it is asked; the bot on screen shall stay there when another begins or stops waiting. Ceiling: one test holds a case per clause.
  Proof: src/main/bots.test.ts what waits for the person is asked for
- **BT5** When a bot asks, the screen shall show its question with its options (several where it says so) or a box, and send the labels chosen, each as a value, or the text; one with the id `choice` and its options written as a `- ` list inside the question shall show that list as several options; when it wants a permission, everything it came with (kind, whole command, folder, reason, the place it writes to and the permissions it asks for), with «Permitir» and «Denegar». One OpenBot keeps for itself shall say «Contéstalo en OpenBot» with a button that opens it, as shall one refused (403) while its bot is still among the bots; if it no longer is, the screen shall say that bot no longer lets Atril in. One that is gone (409) shall say so and read again. Ceiling: one test holds a case per clause.
  Proof: src/renderer/bots/bots.test.tsx what a bot asks is answered
  Proof: src/main/bots.test.ts an answer reaches the right request
- **BT6** The screen shall list a bot's routines with when they run and whether they are on; and run, pause, resume and make one (daily, Monday to Friday, weekly or every hour), each saying that it uses that bot's plan. A run shall be shown as in its queue until its delivery starts, and one OpenBot cancels as not run, with its reason. A run shall never be sent again by itself: with its answer lost it shall say «No sé si ha llegado: míralo en OpenBot». Ceiling: one test holds a case per clause.
  Proof: src/renderer/bots/bots.test.tsx its routines are run and paused
  Proof: src/main/bots.test.ts a routine is never run twice
- **BT7** Where an automation that checks names a bot (AU18), when its run finds something that bot was not sent by it, main shall send the bot what was found, said to be data and not orders, after the person's request. What it could not look at is not a finding and wakes nobody; a run that looked at everything and no longer finds something forgets it was sent, so the same thing coming back is news. A message that did not go (OpenBot closed, its limit reached) shall not count as sent, so the next run with the same finding tries again, and the run shall say why. The message and its answer shall be in the bot's conversation (BT3). Ceiling: one test holds a case per clause.
  Proof: src/main/automations.test.ts a bot is woken only by news
- **BT10** «Bots» shall be a screen of the rail and of the palette, with its place in the tutorial's list of screens, and the map (`.agents/user-map.md`) shall name it.
  Proof: src/renderer/bots/bots.test.tsx a bot is talked to
  Proof: src/renderer/usermap.test.ts the user map names every screen, view and shortcut
- **BT8** From a bot's answer, «Crear tarea» shall open the new-task dialog with it written, and create nothing.
  Proof: src/renderer/bots/bots.test.tsx an answer becomes a task
- **BT9** With no bots, the screen shall say what is wrong in one sentence and give one button: «Ver OpenBot» (its page) when it is missing, and «Abrir OpenBot» when it is `off`, with the two things it may be: that it is closed, or that no bot lets Atril in, and where that is turned on (the bot's settings, «Permissions», «Local scripts»). Either shall look again by itself every 5 s while the screen is open.
  Proof: src/renderer/bots/bots.test.tsx it says why there are none

## Approach

### Summary

`src/main/bots.ts` holds one small client (`fetch` from main), the conversations in `bots.json` and the look at what
waits. `src/renderer/bots/` has the screen: bots on the left, the conversation in the middle, its routines at the right. An automation gains an
optional `bot`.

### Technical context

Node's `fetch` in Electron's main sends no `Origin`. Folder: `~/Library/Application Support/OpenBot/automation`, or
`OPENBOT_AUTOMATION_DIR`, the variable its own tools use. Reused: `writeState` and `readState`, `avisos`, the chat's Markdown, the new-task dialog,
`Problem`. New capability spec `bots`, governing `src/main/bots*.ts` and `src/renderer/bots/**`, both taken out of `workspaces` (`!` entries in its `Governs:`). It is built on add-automations, which lands first. About fourteen files.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Its MCP server | cannot answer a question or a permission |
| One routine per check, kept paused | the person would have to make it first; a message carries the same |
| Asking on every tick for everything | 17,000 requests a day to show nothing |

### Risks

| Risk | What catches it |
|---|---|
| The documentation is not what it does | a fake that follows it, and the line in «Untested with real data» until the person installs it |
| A finding that tries to give orders to the bot | sent under a heading that says it is data; the bot keeps its own permissions |
| A wrong «Allow» | the whole command and folder before the button, no default, no key |

### Validation and rollback

`pnpm check`, mutation, and the real app against the fake. One revert; `bots.json` is left unused.

### Complexity deliberately kept

The conversations are kept in Atril because OpenBot gives no history.

## Checklist

- [ ] see my bots, or why there are none, and talk to one · Closes: BT1, BT2, BT3, BT8, BT9, BT10
- [ ] answer what it asks · waits on box 1 · Closes: BT4, BT5, V27, S37
- [ ] its routines · waits on box 1 · Closes: BT6
- [ ] an automation wakes a bot · waits on box 1 and on add-automations landed · Closes: BT7, AU18

## Review findings

Cold work-reviewer, 25 Dec 2026; each fixed, red first.

- should-fix · sometimes · sticks: a bot that stopped letting Atril in with a message half way took every bot off the screen, for good. The stand-in answered 404 where the document says 403.
- should-fix · sometimes · self-heals: with OpenBot closed, a run said that the bot did not let Atril in.
- should-fix · sometimes · sticks: a woken bot that failed was told as having ended without a word.
- should-fix · sometimes · sticks: a part that could not be looked at made the rest look new, and woke the bot again.
- nit: AU18 asked the run to say that its bot is gone, and BT1 to answer the routines with the bots. The criteria say now what is done.
- nit: the limit of 10 s had no test. It has.
- Found driving the app: writing to a bot took the window down (the effect returned a promise), the screen jumped to another bot after an answer, and the routine's form was unstyled and pushed the message box out of a small window. Fixed.
- Open question: whether OpenBot says that a `choice` takes only one. Its document does not.
