# openbot-bots

Tracker: none
Targets: bots
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> y si lo hacemos compatible con openbot que ya existe dentro de nuestro atril?

> borra los bots yq ue funcione con openbot https://openbot.run/es

> eso bots sirven como automatizaciones de vigilar pods, datadog si ven cosas raras etc

On 2026-12-25: «dale caña tambien a los bots mirando como s eintegra openbot haz pruebas con los bots si es necesario etc... y
muchas opciones de auotmatizaciones que pruebas probar».

Later that day: «Que le pueda poner a cada bot nombre etc mira en la documentación de openbot», «Los bots debería salir en la
barra de la izquierda juntos a los trabajos con el icono», «Así siempre están a mano».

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

- Q: what of a bot can be changed from here? → A: what its API takes and a person names: name, title, description and instructions. Its model, account and permissions stay in OpenBot (assumed)
- Q: the API does not give the title and the description, only takes them → A: their boxes start empty, say so, and one left empty is not sent, so nothing is erased by not knowing it. The answer to a save does tell them; it is not kept, because a later change in OpenBot would make it false (assumed; from the spec reviewer)
- Q: its icon? → A: the API has none, so it is Atril's: one of eight line icons, kept in `bots.json`; without one, the first letter of its name (assumed)
- Q: where in the sidebar? → A: above its foot, outside what scrolls, so they stay at hand under a long list of works (the person: «Así siempre están a mano»)
- Q: with no bots? → A: no section: the rail's «Bots» says why there are none (assumed)

## Outcomes

- I open «Bots» and see mine with what each one needs from me. If OpenBot is missing, or closed or with no bot open to Atril, it says so, and what to press.
- I write to one and its answer comes. If it asks or wants a permission, I answer there, seeing the whole command.
- I see its routines, run one, pause it, make one.
- My bots are always in the sidebar, each with its icon and what it needs from me, one press away.
- I give a bot its name, title, description, instructions and icon without leaving Atril.
- An automation of mine can wake a bot when it finds something, and from the run I go to what the bot said.

## Scope boundaries

In: what the outcomes say, on this Mac's OpenBot.
Out: installing OpenBot; a server elsewhere; its model, account and permissions; making agents; attachments; browser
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
- my bots in the sidebar, each with its icon
- name, title, description and instructions of a bot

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
- **BT11** While there are bots, the sidebar shall show the section «Bots» under what scrolls and above «Abrir proyecto», with one row for each: its icon (BT12), its name and, in words, «Te necesita» or «Trabajando…» when so. A press shall open «Bots» on that bot, from any screen, and the row of the bot on screen shall be marked. The section shall take at most a third of the sidebar's height and scroll inside; with no bots it shall not be there. While the sidebar stands beside «Bots», that screen shall not repeat the list; in a window with no room for both, the list shall be inside the screen. The conversation shall be headed by the bot's icon, its name and «Editar». Ceiling: one test holds a case per clause; the height is seen in the real app.
  Proof: src/renderer/bots/rows.test.tsx the bots are in the sidebar
- **BT12** «Editar» on a bot shall open a dialog with its icon, one of eight or the first letter of its name, marked in the list, the sidebar and the dialog itself. Main shall keep it in `bots.json` and take only one of the eight, or none. Ceiling: one test holds a case per clause.
  Proof: src/renderer/bots/edit.test.tsx a bot gets its icon
  Proof: src/main/bots.test.ts the icon of a bot is kept
- **BT13** The dialog shall have its name, already written, and its title and description, empty and saying that OpenBot does not tell what they hold and that empty leaves them as they are. On «Guardar», main shall send `POST …/profile` with only what is written and is not the name it had, and with nothing to send it shall not call. With the name empty «Guardar» shall be off. Main shall refuse a name that is empty or passes 80 characters, a title of more than 80 and a description of more than 2,000. The new name shall be read back in the list at once. Ceiling: one test holds a case per clause.
  Proof: src/main/bots.test.ts a bot is renamed
  Proof: src/renderer/bots/edit.test.tsx a bot gets its name
- **BT14** The dialog shall show the bot's instructions (`GET …/instructions`) and, if changed, main shall send them with the text that was read as `expected`, also when it is empty because there is no file yet, 32,000 characters at most. If they changed meanwhile, or hold a value OpenBot masks (409), nothing shall be written and the dialog shall stay open with what was typed and OpenBot's reason; saving again shall carry the same `expected`, so it never goes over the other change, and «Traer lo de OpenBot» shall read them again in place of what was typed. If they cannot be read, their box shall be off with the reason, and the rest can be saved. Saving again after a part failed shall send what failed and what was changed since, and not what is already saved as it is on screen. What is typed shall outlive a look at OpenBot that fails. Ceiling: one test holds a case per clause.
  Proof: src/main/bots.test.ts the instructions are not written over another change
  Proof: src/renderer/bots/edit.test.tsx its instructions are changed

## Approach

### Summary

`src/main/bots.ts` holds one small client (`fetch` from main), the conversations in `bots.json` and the look at what
waits. `src/renderer/bots/` has the screen: bots on the left, the conversation in the middle, its routines at the right. An automation gains an
optional `bot`.

The rows of the sidebar are `src/renderer/bots/BotRows.tsx`, fed by the list `App` already asks for its count, and the
dialog is `src/renderer/bots/EditBot.tsx`, one for the name, the icon and the instructions, with one `Save` that calls
main part by part (`setIcon`, `profile`, `instruct`) and remembers which went well.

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

- [x] see my bots, or why there are none, and talk to one · Closes: BT1, BT2, BT3, BT8, BT9, BT10
  Evidence: driven in the real app against a stand-in written from OpenBot's document, 1240x800 and 900x560, both themes; pnpm check green · Mutation: automations.ts 99.3% (152/153), bots.ts 99.7% (860/863), notify.ts 100.0% (19/19), paths.ts 100.0% (4/4), standing.ts 100.0% (33/33), App.tsx 100.0% (47/47), AutomationDialog.tsx 97.8% (133/136), Automations.tsx 100.0% (13/13), Avisos.tsx 100.0% (34/34), BotFace.tsx 100.0% (5/5), BotRows.tsx 100.0% (32/32), Bots.tsx 99.6% (226/227), EditBot.tsx 99.3% (143/144), Routines.tsx 99.3% (142/143), Wait.tsx 100.0% (99/99), Rail.tsx 100.0% (14/14), items.ts 100.0% (4/4), Notifications.tsx 100.0% (0/0), notifyTypes.ts 100.0% (25/25), Tour.tsx 100.0% (5/5), avisos.ts 85.7% (6/7) · the wiring of `src/main/index.ts` and `src/preload/index.ts` has no test and stays at 0 %
- [x] answer what it asks · waits on box 1 · Closes: BT4, BT5, V27, S37
  Evidence: driven in the real app against a stand-in written from OpenBot's document, 1240x800 and 900x560, both themes; pnpm check green · Mutation: in box 1, the same files
- [x] its routines · waits on box 1 · Closes: BT6
  Evidence: driven in the real app against a stand-in written from OpenBot's document, 1240x800 and 900x560, both themes; pnpm check green · Mutation: in box 1, the same files
- [x] an automation wakes a bot · waits on box 1 and on add-automations landed · Closes: BT7, AU18
  Evidence: driven in the real app against a stand-in written from OpenBot's document, 1240x800 and 900x560, both themes; pnpm check green · Mutation: in box 1, the same files
- [x] my bots in the sidebar, each with its icon · waits on box 1 · Closes: BT11, BT12
  Evidence: driven in the real app against a stand-in written from OpenBot's document, 1240x800 and 900x560, both themes; pnpm check green · Mutation: in box 1, the same files
- [x] name, title, description and instructions of a bot · waits on box 5, whose dialog it fills · Closes: BT13, BT14
  Evidence: driven in the real app against a stand-in written from OpenBot's document, 1240x800 and 900x560, both themes; pnpm check green · Mutation: in box 1, the same files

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

### The sidebar, the icon and the profile (BT11 to BT14), read cold on 25 Dec; each fixed, red first

- blocks · sometimes · sticks: when a look at OpenBot failed with the dialog open, it closed and what was typed was lost.
- should-fix · rare · sticks: «Guardar» could close without having sent the instructions that were still on screen.
- nit · sometimes · sticks: saving again sent once more what was already saved, over a change made meanwhile in OpenBot.
- nit · rare · sticks: the name was compared with the last one seen, not with the one the dialog opened with, so an untouched name undid a rename.
