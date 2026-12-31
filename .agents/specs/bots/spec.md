# Bots

Governs: src/main/bots* src/renderer/bots/** src/preload/bot-faces.ts src/preload/bot-templates.ts

The bots of the person's OpenBot, read and written through its door for local scripts: what each one is doing, what it asks, what it does by itself, and the word of an automation that found something. Looking spends nothing; only a message sent on purpose does.

## Outcomes

### Your OpenBot bots (openbot-bots, 25 dic 2026)

- I open «Bots» and see mine with what each one needs from me. If OpenBot is missing, or closed or with no bot open to Atril, it says so, and what to press.
- I write to one and its answer comes. If it asks or wants a permission, I answer there, seeing the whole command.
- I see its routines, run one, pause it, make one.
- My bots are always in the sidebar, each with its icon and what it needs from me, one press away.
- I give a bot its name, title, description, instructions and icon without leaving Atril.
- An automation of mine can wake a bot when it finds something, and from the run I go to what the bot said.

### Faces for the bots (bot-faces, 26 dic 2026)

Each bot in Atril is somebody: a character with a colour, in the sidebar, in the list, at the head of its conversation and in «Editar». It shows how the bot is without reading: blinking when free, looking around while it works, hopping when it needs the person.

### Getting OpenBot (get-openbot, 26 dic 2026)

Somebody with no OpenBot sees, in «Bots», what to do next and one button for it, and ends on their first bot without pressing «refresh».

### Bot faces drawn by Claude (bot-drawn, 27 dic 2026)

The person opens «Editar», chooses «Dibújalo», writes «un búho con gafas», and in a while sees four; presses one and the bot wears it; or asks for another four. Or drops a picture on the dialog. Or takes a character, as today.

### Bots you create (bot-new, 28 dic 2026)

One writes «tell me if a payment fails», presses «Create bot», makes it in OpenBot with two presses, and finds it in Atril with its name, its instructions, its face, «Payments» and a card as icon.

### Your bots in Batuta (batuta-bots, 30 dic 2026)

With Batuta open the person sees their bots, which of them needs them, and talks to one without leaving the screen that shows every project.

### Each message to its agent, each work in its place (right-place, 30 dic 2026)

- One answer that fails does not take the other bots off the screen.

### Batuta as a sheet (batuta-sheet, 31 dic 2026)

With the dock, Batuta is one more page: a sheet with air around it, the menu below and the bots below, once.

### Bot templates (bot-templates, 31 dic 2026)

- I press «New bot» and see 28 bots by what they are for. I press one and the form is filled: face, name, what it has to do. I change what I like and create it.
- If I turn on «Let it do it by itself», the bot has its routine as soon as it exists, without going to look for it.
- One that needs my mail, my calendar, Jira or GitHub tells me before I create it, and where to connect it.
- All of it reads whole in Spanish and in English, on the Mac and on the phone, and another AI can list the templates through MCP.

## Scope boundaries

### Your OpenBot bots (openbot-bots, 25 dic 2026)

In: what the outcomes say, on this Mac's OpenBot.
Out: installing OpenBot; a server elsewhere; its model, account and permissions; making agents; attachments; browser
takeovers and secret questions, which are answered in OpenBot; pods and Datadog.

### Faces for the bots (bot-faces, 26 dic 2026)

In: twelve characters, eight colours, an image of one's own, three states, and one asleep where OpenBot is missing, off or does not answer. Out: the plush characters, drawing one's own character, moving images, sending the face to OpenBot, faces elsewhere than on bots.

### Getting OpenBot (get-openbot, 26 dic 2026)

In: the screen with no bots, and telling an OpenBot that is installed and never opened from one that is not there. Out: downloading or installing it, updates, licences, its settings.

### Bot faces drawn by Claude (bot-drawn, 27 dic 2026)

In: the three ways, dropping a picture, the drawing.

Out: realistic pictures; touching up a drawing; keeping the ones not chosen after the dialog closes; faces anywhere else than on bots; sending the face to OpenBot.

### Bots you create (bot-new, 28 dic 2026)

In: `src/main/bots.ts`, `src/main/bots-label.ts`, `src/preload/{api,bot-labels,phone}.ts`, `src/renderer/bots/`, `src/renderer/phone/`, the phone's `ops.ts`, the MCP tools, their styles, `THIRD-PARTY.md`, the user map.
Lands after `permission-facts`.
Out: deleting or duplicating a bot; choosing its model; OpenBot's MCP server, that would need another key; labels for works.

### Your bots in Batuta (batuta-bots, 30 dic 2026)

In: the faces, the conversation at the right, on the Mac's Batuta. Out: making, editing or removing a bot, its routines, a bubble over the face with what it saw, handing something to a project, the phone, MCP (it can already list and write to the bots).

### Each message to its agent, each work in its place (right-place, 30 dic 2026)

In: what each look asks bot by bot. Out: OpenBot closed or away, that goes on saying so.

### Batuta as a sheet (batuta-sheet, 31 dic 2026)

In: Batuta with the dock chosen. Out: the usual look, where nothing changes; what is inside the columns; «What matters», that stays at the left of the box; the phone.

### Bot templates (bot-templates, 31 dic 2026)

In: the gallery and the form of a new bot on the Mac and the phone, the routine of the one that waits, the MCP tools, the two languages.
Out: templates that need Slack; templates of one's own; checking in OpenBot what a bot has connected, that its local door does not say; connecting anything from Atril; creating the bot in OpenBot by itself (BT25 stays).

## Constraints

### Your OpenBot bots (openbot-bots, 25 dic 2026)

- OpenBot's code is PolyForm Noncommercial: talked to, never copied. Its name is written, its logo is not used.
- The token is read by main on each call, sent only to `127.0.0.1`, never logged, stored, nor given to the window.
- What a bot writes is somebody else's text: shown as text or safe Markdown, never as HTML, never as an instruction to Atril.
- Nothing is sent to a bot without a press, or an automation whose switch the person turned on after naming it.

### Faces for the bots (bot-faces, 26 dic 2026)

- Colours only as tokens in `:root`; the same in every theme, on which the white eyes read at 3:1 at least.
- The page's policy lets images in only from `data:`.
- Under reduced motion nothing moves.
- The eight colours are Atril's (the package has its own, some too light for white eyes): blue #3b82e0, orange #d9741a, green #1f9d63, pink #d646a5, violet #8b5cf6, red #e0483f, teal #16958a, brown #8b5e3c.

### Getting OpenBot (get-openbot, 26 dic 2026)

- Nothing about OpenBot is said to anybody: the button opens a fixed address, with this Mac's chip and nothing else.
- Without OpenBot nothing else in Atril changes or insists.

### Bot faces drawn by Claude (bot-drawn, 27 dic 2026)

- One-shot questions go through `oneShot` (W1691): no tools, no MCP, the phrase on stdin.
- What is kept does not change: `{ character, colour, image? }`, the image as BT15 limits it.
- No quota is spent but on a press.

### Bots you create (bot-new, 28 dic 2026)

- One question to Claude for each bot made or on pressing «Choose again», never on its own afterwards.
- What the person wrote goes as data and not as orders, through `oneShot`.
- The drawings are of Lucide (ISC): their notice goes beside them.
- A label never leaves its row: it is cut with «…», its whole text in the title. No grey pills.

### Your bots in Batuta (batuta-bots, 30 dic 2026)

- A subagent never wears a bot's face.
- Watching OpenBot spends no tokens: the readings are those of `openbot` in `App.tsx`; Batuta adds none, and asks for the faster one of Bots only while a conversation is open (BT4).
- Below 1240 px the conversation covers the columns instead of squeezing them under 220 px.

### Each message to its agent, each work in its place (right-place, 30 dic 2026)

- No more requests than today.

### Batuta as a sheet (batuta-sheet, 31 dic 2026)

No function of today is lost: talking to a bot without leaving Batuta stays.

### Bot templates (bot-templates, 31 dic 2026)

- A template never asks a bot to write, publish, merge, delete or answer by itself: it looks and tells. The person can write otherwise.
- Names of their own; no picture nor text taken from another product.
- No fixed colours nor sizes under 44 px on the phone.
- One bot waits at a time (BT25).

## Prior decisions

### Your OpenBot bots (openbot-bots, 25 dic 2026)

- Atril has no bots of its own (the person, 2026-12-24).
- Atril looks and the bot thinks: a model is woken by a change, never by a clock of Atril's.
- A routine's run is never repeated by Atril.
- Rejected: its MCP server (no answers to questions), its command line (needs Node and the same files), reading its database.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Its MCP server | cannot answer a question or a permission |
| One routine per check, kept paused | the person would have to make it first; a message carries the same |
| Asking on every tick for everything | 17,000 requests a day to show nothing |

#### Decision log, answers as given (2026-12-25)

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

### Faces for the bots (bot-faces, 26 dic 2026)

- The characters are the flat ones of `@norbert_bodziony/bloub` (MIT, Copyright 2026 Jérémy Perret), worked out again as still paths from their measures, with its licence beside them. The package is not a dependency: it draws with SolidJS. Its plush and `openbot` parts are noncommercial: nothing of them comes in.
- An image of one's own is kept in `bots.json` as a `data:` address, made 128 × 128 in the window before it is sent. Ceiling: 100,000 characters each; a file each if there are ever hundreds of bots.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| The package itself | Brings SolidJS and an engine for a still drawing |
| Twelve characters of our own | Drawn and set aside: he prefers OpenBot's |
| Keeping the icons beside the characters | Two ways to look like something; he asked for characters |
| Keeping the image as a file | One more path to guard for what fits in 20 KB |

#### Decision log, answers as given (2026-12-26)
- Q: the official ones, or drawn for Atril? → A: «o o avatares usa lo de openbot». The flat ones, MIT; the plush ones and OpenBot's own face are PolyForm Noncommercial and stay out
- Q: which one does a bot wear in OpenBot? → A: its local API does not tell, so it is chosen in Atril (assumed)
- Q: a bot nobody touched? → A: a character and a colour worked out from its id, always the same (assumed)
- Q: the icons of BT12, in Atril since today? → A: they go; a bot that had one gets its character (assumed)
- Q: the person wants the one it wears in OpenBot? → A: they put in an image of their own (assumed)

### Getting OpenBot (get-openbot, 26 dic 2026)

- OpenBot is never inside Atril's installer: its licence (PolyForm Noncommercial) asks for written consent to embed it in a product for others.
- Atril opens the download; it does not fetch it.
- A step is ticked by what Atril sees, never by a press.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Homebrew or our own download | no cask of theirs, and nobody said it may be fetched for others |
| A tick the person presses | it would lie the day OpenBot is taken off |

#### Decision log, answers as given (2026-12-26)
- Q: does Atril download the file? → A: no: a button opens OpenBot's own download in the browser. Its pages do not say whether somebody else may fetch it (assumed)
- Q: what does it say before the press? → A: that it is another company's app, free for personal use and with a paid licence at work (assumed)
- Q: how many steps? → A: three: install it; open it, sign in and make a bot; let Atril in (assumed)
- Q: when is a step ticked? → A: only when Atril can see it. Between the second and the third it cannot (OpenBot closed and no bot letting Atril in look the same), so both stay open and share the button (assumed)
- Q: in the first steps of Atril too? → A: no: bots are optional and that list is what Atril needs (assumed)

### Bot faces drawn by Claude (bot-drawn, 27 dic 2026)

- Claude draws with shapes and never with a document (SVG, HTML): there is nothing to clean, since nothing that could run can be said (27 Dec 2026).

- «Drawing one's own character», out of scope in bot-faces, comes in as what Claude draws; there is still no editor (27 Dec 2026).
- With bots, looking spends nothing: only a message sent and a drawing asked for do (27 Dec 2026).

#### Decision log, answers as given (2026-12-27)
- Q: who generates the picture? → A: Claude, that the person already has, drawing flat shapes; no image service, no other account, no photographs (assumed; shown in the sketch)
- Q: how does a drawing by an AI get in without bringing code? → A: Claude answers a list of shapes, not a document: ellipses and paths, each with its colour. The window paints them on a canvas and keeps a small picture, as with one's own (assumed)
- Q: which model? → A: Sonnet, only when the button is pressed, four faces in one question (assumed)
- Q: where is a picture dropped? → A: anywhere on the dialog (assumed)
- Q: can another AI ask for drawings through MCP? → A: no: what comes back is for the window to paint, and `dress_bot` already takes any picture (assumed)

After the cold reading, all (assumed):
- Q: which canvas? → A: 100 by 100, `0,0` at the top left; an ellipse by its centre; each shape over the ones before
- Q: a shape with both a path and numbers? → A: the path counts and the numbers are left behind
- Q: «Volver a intentar» with the phrase changed since? → A: asks for what the box says now
- Q: and closing the dialog meanwhile? → A: the question goes on and its answer is lost; one at a time for all of Atril, so another one asked before it ends is told that it is already drawing

### Bots you create (bot-new, 28 dic 2026)

- Label and icon are Atril's own, kept beside the face: OpenBot has nowhere to put them.
- Only one new bot waits at a time: that is how Atril knows which one it is.

#### Alternatives that lost

- OpenBot's MCP server: its documents do say that one key may create agents, but not with which tool or fields, it is off by default, and the new bot would still not let Atril in.
- Recognising the bot by its name alone: it is typed twice, by hand.

#### Decision log, answers as given (2026-12-28)
- Q: Who chooses label and icon? → A: Claude, with one cheap question about what was written; without it, words that match; the person changes both.
- Q: How many? → A: 67 icons, and as many labels as one likes: five suggested in sight and «See the {n}».
- Q: Can Atril create the bot by itself? → A: no: OpenBot documents no way for another program to do so. Atril copies what was written, opens OpenBot, says the two steps left there, and recognises the new bot when it lets Atril in (assumed).
- Q: What if the person gave it other instructions in OpenBot? → A: they stay: Atril only writes where there is nothing (assumed).
- Q: Spec reviewer, 27 Dec: the first bot, and an old one that lets Atril in just then → A: Atril keeps which bots it has ever met; one it has not, with the name it was given, is the one, and with another name Atril asks (assumed).
- Q: Same: when is Claude asked → A: once, on leaving the field where one says what the bot is for, or with «Choose again» (assumed).

### Your bots in Batuta (batuta-bots, 30 dic 2026)

- The conversation with a bot is one component, drawn by «Bots» and by Batuta (2026-12-29, assumed).
- Four faces at most in Batuta, those that wait first (2026-12-29, assumed).
- A bot is made and edited in Bots only (2026-12-29).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| a second, smaller conversation | two places for the same rules |
| opening the Bots screen | it hides the projects, which is what Batuta is for |

#### Decision log, answers as given (2026-12-30)
- Q: where are the bots in Batuta? → A: at the bottom left; pressing one opens its whole conversation at the right, with its face on each answer, and what is written there goes only to it (the sketch)
- Q: a conversation of its own for Batuta? → A: no, the one of «Bots», taken out to a component both draw (assumed); if wrong: it is one component to split
- Q: how many faces? → A: four, those that wait for the person first; the rest behind «+N», which opens Bots (assumed); if wrong: a number to change
- Q: a bot's finding handed to a project from here? → A: later, with the single conversation (assumed)
- Q: ⌘↩ with the focus in the bot's box? → A: it sends; elsewhere on Batuta it goes to what comes next (W1809) (assumed)
- Q: the open bot falls out of the four, or OpenBot goes quiet? → A: its face and its conversation stay (assumed)
- Q: is a bot made from here? → A: no, that stays in Bots

### Each message to its agent, each work in its place (right-place, 30 dic 2026)

- **Only the list of bots decides who there is**, 2026-12-30.

### Batuta as a sheet (batuta-sheet, 31 dic 2026)

BT27 and BT28 stay whole in the usual look.

#### Decision log, answers as given (2026-12-31)
- Q: which of the two groups of bots goes? → A: Batuta's; the one below is the same on every page (assumed)
- Q: pressing a bot below while in Batuta → A: its conversation opens in Batuta, as it does today with Batuta's own faces, and does not take the person to «Bots» (assumed)

### Bot templates (bot-templates, 31 dic 2026)

- Turning on a routine spends the bot's plan: it is off until the person turns it on, with the cost beside it (BT6 says the same of one made by hand).
- What a template needs is said, not checked: OpenBot's local door does not say what a bot has connected. When it does, the notice can go away once connected.
- Templates are data in `src/preload`, not in the window, so that the phone and MCP have the same ones.

#### Decision log, answers as given (2026-12-31)
- Q: which ones? → A: all those in the pictures and more, «No hagas las de slack»
- Q: in which languages? → A: «Atril se puede poner en inglés también»: both
- Q: does a bot from a template start working by itself? → A: no, its switch is off, with what it costs beside it (assumed; if wrong, only the default changes)
- Q: what does a template that needs an account do without it? → A: it says so before creating it and does not stop it: Atril cannot know what a bot has connected (assumed)
- Q: approach → A: the templates are data shared by the window, the phone and MCP, and the routine travels with the bot that waits (assumed)

## Task breakdown

## Verification criteria

### Your OpenBot bots (openbot-bots, 25 dic 2026)

- **BT1** When the window asks for the bots, main shall read `url` and `token` from OpenBot's automation folder, ask `GET /v1/agents` with the token as a bearer and no `Origin`, and answer each agent's id and name. It shall take only an address `http://127.0.0.1:<port>`, and answer `missing` when OpenBot's own data folder (the parent of `automation`) is not there, `off` when it is but `url` or `token` are not, nothing answers, or no agent comes (OpenBot takes those files away both when it closes and when no agent lets scripts in, so they cannot be told apart), and an error with its detail otherwise; a request without an answer shall end in 10 s. Ceiling: one test holds a case per clause.
  Proof: src/main/bots.test.ts the bots are read or the reason is said
- **BT2** The token shall not be in what main answers the window, in its errors, nor in any file of Atril's.
  Proof: src/main/bots.test.ts the token stays in main
- **BT3** When the person writes to a bot, main shall send the text (1 to 100,000 characters) with a key of its own, sending it once more with the same key if the connection falls, and ask for its delivery until it ends; the window shall show it as queued, working, answered, or, with OpenBot's reason if it gives one, failed, stopped (`interrupted`, `cancelled`) or lost (its delivery answers 404, which ends it); whatever answer came shall be shown in any of them, and a completed one with none as «Ha terminado sin decir nada». What was said from Atril shall be kept, the newest 200 for each bot, and a delivery that had not ended goes on being asked for after opening Atril again. Ceiling: one test holds a case per clause.
  Proof: src/main/bots.test.ts a message is followed to its answer
  Proof: src/renderer/bots/bots.test.tsx a bot is talked to
- **BT4** While «Bots» is on screen, a bot's conversation is open in Batuta (BT28), or something sent from Atril has not ended, main shall ask every 5 s what waits for the person (`pending`) in each bot; otherwise every 60 s, and not at all with no bots. A bot with something waiting shall show it in its list and in the count of «Bots» in the rail, and leave one notice (V27) for each request, told once however often it is asked; the bot on screen shall stay there when another begins or stops waiting. Ceiling: one test holds a case per clause.
  Proof: src/main/bots.test.ts what waits for the person is asked for
  Proof: src/renderer/batuta/bots.test.tsx an open conversation is asked about more often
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
- **BT9** With no bots because OpenBot is missing or `off`, the screen shall show three steps in order: «Instala OpenBot», «Ábrelo, inicia sesión y crea un bot» and «Deja entrar a Atril», the last with where: the bot's settings, «Permissions», «Local scripts»; the first ticked, in words, when the app is in `/Applications` or in the person's own, or its data folder is there; the other two never ticked nor told apart, as they look the same from outside. While the first is not done there shall be one button, «Descargar OpenBot», and before it that it is another company's app, free for personal use and with a paid licence at work; after it, one, «Abrir OpenBot». It shall look again by itself every 5 s while the screen is open, and end on the bot when there is one. With an error it shall say it as today, with «Abrir OpenBot».
  Proof: src/renderer/bots/bots.test.tsx it says why there are none
  Proof: src/main/bots.test.ts an openbot that was never opened is told from none
  Proof: src/main/paths.test.ts an app may be in either applications folder
- **BT11** While there are bots, one waits to be made (BT25) or OpenBot is installed, the sidebar shall show the section «Bots» under what scrolls and above «Abrir proyecto», with «+» in its heading and one row for each bot: its icon (BT12), its name, under it what it takes care of with its icon (BT23) when it has any, and, in words, «Te necesita» or «Trabajando…» when so; and at the end the one that waits, with «Not in OpenBot yet», or «Is it this one?» when BT26 asks. A press shall open «Bots» on that bot, from any screen, or on what is left to do for the one that waits, and the row of the one on screen shall be marked. The section shall take at most a third of the sidebar's height and scroll inside; otherwise it shall not be there. While the sidebar stands beside «Bots», that screen shall not repeat the list; in a window with no room for both, the list shall be inside the screen, with «New bot». The conversation shall be headed by the bot's icon, its name, what it takes care of and «Editar». Ceiling: one test holds a case per clause; the height is seen in the real app.
  Proof: src/renderer/bots/rows.test.tsx the bots are in the sidebar
- **BT12** «Editar» on a bot shall open a dialog with its face, large, and under it the three ways of BT19; in «Personajes», twelve characters and eight colours to choose from, each group a radio group, a button «Ponerle uno al azar» that chooses among them, and the face shall change as they are chosen. A bot with nothing kept shall wear a character and a colour worked out from its id, the same ones always, and twenty bots shall not all wear the same. What is kept is `{ character, colour, image? }` in `bots.json`: main shall take only one of the twelve with one of the eight, with or without the image of BT15, and answer an error to anything else, keeping what there was; an icon kept by an earlier Atril shall count as nothing kept. There is no way back to «nothing kept»: what is worked out is shown chosen, and saving without touching it keeps nothing. Ceiling: one test holds a case per clause.
  Proof: src/renderer/bots/edit.test.tsx a bot gets its face
  Proof: src/main/bots.test.ts the face of a bot is kept
- **BT13** The dialog shall have its name, already written, and its title and description, empty and saying that OpenBot does not tell what they hold and that empty leaves them as they are. On «Guardar», main shall send `POST …/profile` with only what is written and is not the name it had, and with nothing to send it shall not call. With the name empty «Guardar» shall be off. Main shall refuse a name that is empty or passes 80 characters, a title of more than 80 and a description of more than 2,000. The new name shall be read back in the list at once. Ceiling: one test holds a case per clause.
  Proof: src/main/bots.test.ts a bot is renamed
  Proof: src/renderer/bots/edit.test.tsx a bot gets its name
- **BT14** The dialog shall show the bot's instructions (`GET …/instructions`) and, if changed, main shall send them with the text that was read as `expected`, also when it is empty because there is no file yet, 32,000 characters at most. If they changed meanwhile, or hold a value OpenBot masks (409), nothing shall be written and the dialog shall stay open with what was typed and OpenBot's reason; saving again shall carry the same `expected`, so it never goes over the other change, and «Traer lo de OpenBot» shall read them again in place of what was typed. If they cannot be read, their box shall be off with the reason, and the rest can be saved. Saving again after a part failed shall send what failed and what was changed since, and not what is already saved as it is on screen. What is typed shall outlive a look at OpenBot that fails. Ceiling: one test holds a case per clause.
  Proof: src/main/bots.test.ts the instructions are not written over another change
  Proof: src/renderer/bots/edit.test.tsx its instructions are changed

### Faces for the bots (bot-faces, 26 dic 2026)

- **BT15** When the person picks an image file in «Tu imagen», or drops one anywhere on the dialog (text dropped on a box goes to it, as ever), the window shall crop it to a centred square of 128 × 128 and show it as the bot's face, over the character and colour, that stay kept; one dropped shall bring «Tu imagen» to the front. «Quitar la imagen», there in the three ways while the face is a picture, shall bring them back, and so shall choosing a character or a colour, none of which is marked meanwhile. A picture read after something else was chosen shall change nothing. «Guardar» shall send it as a `data:` address. If the file cannot be read as an image, then the dialog shall say so and keep the face it had. Main shall take only `image/png` or `image/webp` in base64, 100,000 characters at most. Ceiling: one test holds a case per clause.
  Proof: src/renderer/bots/edit.test.tsx a bot wears an image of its own
  Proof: src/renderer/bots/edit.test.tsx an image is dropped on the dialog
  Proof: src/renderer/bots/edit.test.tsx the last thing chosen is what is worn
  Proof: src/main/bots.test.ts the face of a bot is kept
- **BT16** The face shall show how the bot is: `waits` when something waits for the person, else `busy` while a turn is queued or running, else `awake`, with its own eyes in each and its own movement: a blink while `awake`, eyes that look around while `busy`, a hop of the whole face while `waits`. An image shall hop as a face does and show nothing else. It shall be hidden from a screen reader, since the words beside it say the same. Where OpenBot is missing, off or does not answer, a cloud in grey shall sleep over the explanation. While reduced motion is asked for, nothing of it shall move. Ceiling: one test holds a case per clause.
  Proof: src/renderer/bots/face.test.tsx a face says how its bot is
  Proof: src/renderer/bots/face.test.tsx nobody home sleeps
- **BT17** Every character shall have its own drawing and every colour its token (`--face-blue`, `orange`, `green`, `pink`, `violet`, `red`, `teal`, `brown`), on which the white eyes read at 3:1 at least; the licence of the drawings shall be beside them. Ceiling: one test holds a case per clause.
  Proof: src/renderer/bots/face.test.tsx the characters are told apart

### Getting OpenBot (get-openbot, 26 dic 2026)

- **BT18** «Descargar OpenBot» shall open in the browser `https://openbot.run/download/macos/latest`, with `?arch=x64` when Atril runs on an Intel Mac, and open no app; «Abrir OpenBot», wherever it is, shall open the app, and if it does not open, its page and never the download.
  Proof: src/main/bots.test.ts openbot is opened, or its download

### Bot faces drawn by Claude (bot-drawn, 27 dic 2026)

- **BT19** Under the large face, the dialog shall have three ways, one at a time: «Personajes», «Tu imagen» and «Dibújalo». It shall open on «Tu imagen» when the bot wears a picture, else on «Personajes»; going from one to another shall change neither the face nor what was written or drawn in them. Ceiling: one test holds a case per clause.
  Proof: src/renderer/bots/edit.test.tsx three ways to a face
- **BT20** With nothing but spaces in the box of the phrase, «Dibujar» shall be off and Enter shall do nothing, nor save the dialog. When the person presses it with a phrase written, or Enter in its box, main shall ask Claude once (Sonnet, W1691), the phrase on its standard input and never among its arguments, for four faces, each a list of shapes on a canvas of 100 by 100 with `0,0` at the top left: an ellipse (`x`, `y` of its centre, `rx`, `ry`) or a path (`d`), with a `fill`. Main shall refuse a phrase that is empty once trimmed, passes 200 characters or carries a NUL, and a second question while one is under way, from any bot, also when its dialog was closed. Ceiling: one test holds a case per clause.
  Proof: src/main/bots-draw.test.ts Claude is asked for four faces
- **BT21** Main shall let through only the faces whose every shape has a colour `#rrggbb` and either four finite numbers between −100 and 200, the two radii over 0, or a path of 2,000 characters at most made of path letters and numbers, that counts alone when both come; with 1 to 60 shapes; and nothing else of what came, four at most. If none is left, or Claude fails, does not answer in 120 s or is not on this Mac, then the answer shall be an error in words; with it, and with a refusal of BT20, «Volver a intentar» shall ask for the phrase that is in the box. Ceiling: one test holds a case per clause.
  Proof: src/main/bots-draw.test.ts only shapes come through
  Proof: src/main/bots-draw.test.ts a drawing that fails says why
- **BT22** While Claude draws, «Dibújalo» shall say so and its button shall be off, with the focus in the box of the phrase; then it shall show the faces painted by the window, each shape over the ones before, as pictures of 128 × 128, in a radio group, and choosing one shall make it the bot's face (BT15), the button saying «Otras cuatro» until the phrase changes. New ones shall take the place of those before, and the face chosen shall stay. If it fails, it shall say why, keeping what was drawn. Nothing shall be asked by opening the dialog, by changing the way or by writing. Ceiling: one test holds a case per clause; that the faces are good to look at is not checked.
  Proof: src/renderer/bots/edit.test.tsx Claude draws a face
  Proof: src/renderer/bots/crop.test.ts shapes are painted in order

### Bots you create (bot-new, 28 dic 2026)

- **BT23** A bot shall have a label of 24 characters at most and one of 67 icons, kept by Atril; with nothing kept, both shall be worked out from its name by the words of each icon, and with no match there shall be neither. «Edit» shall show the label in a box with the icon beside it, five labels to press, those whose words match first and then in their order, «See the 67» for all of them, and the icon opens the 67 with a box that searches them by their words in both languages. Pressing a label shall change the icon too unless the person has picked one. Saving an empty label keeps that it has neither. Ceiling: one test holds a case per clause.
  Proof: src/main/bots.test.ts what a bot takes care of is kept, and worked out when it is not
  Proof: src/renderer/bots/label.test.tsx a label and an icon are chosen
- **BT24** When the field that says what a new bot is for loses the focus with 10 characters or more, for the first time, or «Choose again» is pressed, main shall ask Claude once (Haiku, `oneShot`) for a label in the language of the text and one of the icons, and the window shall put them where the person has not chosen, saying «Chosen by Claude»; meanwhile, and if it fails or takes over 20 s, those of the words that match, without a word about it. The same text shall not be asked twice, and an answer with an unknown icon or an empty label shall count as none. One that comes after «Create bot» shall go to the bot that waits, where the person had not chosen.
  Proof: src/main/bots-label.test.ts claude is asked once and only a known icon counts
  Proof: src/renderer/bots/newbot.test.tsx what the person chose is not gone over
- **BT25** «+» beside «Bots» of the sidebar, and «New bot» of the screen «Bots», shall open a dialog with the templates (BT34) and a form with a face, that a press changes for another, its name, what it is wanted to do, label and icon. «Create bot», off without a name or without what to do, shall make main keep it as the one that waits, copy what it has to do, open OpenBot and show what is left: «Create it in OpenBot with this name», with the name and «Copy», and «paste its instructions: they are copied», and «Let Atril in», with where, «Open OpenBot» and «Forget it». Without OpenBot installed, «New bot» shall not be there and the screen shall be BT9's. With one already waiting, «+» shall show that one.
  Proof: src/renderer/bots/newbot.test.tsx a bot is asked for and what is left is said
- **BT26** Main shall keep the id of every bot it has met. While one waits, when a look (BT4) finds one never met before with that name, whatever its capitals and spaces around, main shall give it the face, the label and the icon, write the instructions only if it has none, stop waiting, and leave one notice «{name} is ready»; what OpenBot refuses shall be said in it and the rest shall stay done, and the instructions shall be kept and tried again at each look until OpenBot has them, or some of its own. Never met but with another name, the one that waits shall ask «Is it {name}?», with «Yes», that does the same and sends its name, and «No», that is remembered for that bot. A bot already met shall never be touched. Looks shall be every 5 s while one waits, for an hour at most, then as usual. It shall survive closing Atril.
  Proof: src/main/bots.test.ts the new bot is recognised and dressed, once
  Proof: src/main/bots.test.ts what it already had is not gone over, nor a bot that was there

### Your bots in Batuta (batuta-bots, 30 dic 2026)

- **BT27** While Batuta is open without the dock and OpenBot answers with one bot or more, Batuta shall have its own group of bots, as it has today; with the dock it shall not, and the bots' bar (W1881) is the only one.
  Proof: src/renderer/batuta/bots.test.tsx with the dock the bots are once and talk inside batuta
- **BT28** When the person presses a bot in Batuta, its conversation shall open at the right, in a region with its name and the focus in its box: what was said to it, each answer with its face beside it, what it waits for with its buttons, «Create task» under each answer (BT8), and the box to write, whose text goes only to that bot; ⌘↩ with the focus in it shall send it. The button shall say it is pressed. «Close», Escape with the focus in the conversation or on its button, or pressing the bot again shall close it and give the focus back to the button; another bot shall take its place. While it is open and OpenBot does not answer, it shall stay with what it last had and say so as Bots does. If its bot no longer exists, it shall close.
  Proof: src/renderer/batuta/bots.test.tsx a bot's conversation opens beside the projects
  Proof: src/renderer/batuta/bots.test.tsx what is written goes only to that bot
  Proof: src/renderer/batuta/bots.test.tsx the send shortcut is the bot's while its box has the focus
  Proof: src/renderer/batuta/bots.test.tsx the conversation stays while openbot is quiet
- **BT29** What is half written to each bot in Batuta shall be kept when another is opened, when its conversation is closed and when Batuta is left, until it is sent or Atril closes. If a message cannot be sent, then the conversation shall say what happened as Bots does, and keep the text; opening another bot shall clear what it said, not the text; what fails with its conversation closed, or with another open, shall be said on opening it, and in no other.
  Proof: src/renderer/batuta/bots.test.tsx a half-written message is kept
  Proof: src/renderer/batuta/bots.test.tsx a message that does not leave says so
- **BT30** «Bots» shall look and act as before: the same conversation, with no face on any answer.
  Proof: src/renderer/bots/bots.test.tsx a bot is talked to
  Proof: src/renderer/bots/bots.test.tsx what a bot asks is answered
  Proof: src/renderer/bots/bots.test.tsx the last thing said is in sight
  Proof: src/renderer/bots/bots.test.tsx no answer wears a face in bots
- **BT31** While the window is under 1240 px wide, a bot's conversation in Batuta shall lie over the columns, which keep their width; from there up it shall be beside them. Ceiling: jsdom has no layout; the test reads the rules in `styles.css` and the photos show it.
  Proof: src/renderer/batuta/bots.test.tsx the conversation covers the columns in a narrow window

### Each message to its agent, each work in its place (right-place, 30 dic 2026)

- **BT32** If what a bot waits for, or what came of a message to it, cannot be read in a look, then that bot shall keep what was known of it, the others shall be read as always, and the next look shall ask again; one never read well is listed as waiting for nothing. If what a look found cannot be written, it shall be shown and told all the same, once. When the list of bots or Atril's own record of them cannot be read, or OpenBot is away, it goes on as BT1 and BT4 say. Ceiling: one test holds a case per clause.
  Proof: src/main/bots.test.ts one answer that fails hides no bot
  Proof: src/main/bots.test.ts a write that fails in a look hides no bot and loses no notice

### Batuta as a sheet (batuta-sheet, 31 dic 2026)

- **BT39** While the dock is chosen and Batuta is on screen, pressing a bot of the bots' bar shall open its conversation as BT28 does, without leaving Batuta. Its button shall say it is pressed while it is open, and that bot shall not leave the bar meanwhile, even if others wait. Pressing it again, or Escape on it, shall close it; «Talk» in its bubble opens it and, if it is open, leaves it open. When it is closed, the focus shall go to its button, or, if it is no longer in the bar, to the bar's last button. Leaving Batuta closes it, and on any other section no button of the bar shall say it is pressed.
  Proof: src/renderer/batuta/bots.test.tsx with the dock the bots are once and talk inside batuta
  Proof: src/renderer/batuta/bots.test.tsx with the dock a bot is closed from its button
- **BT40** While the dock is chosen, Batuta shall be a sheet with the margin, border, corners and background of the other sections.
  Proof: src/renderer/batuta/bots.test.tsx with the dock batuta is a sheet like the others

### Bot templates (bot-templates, 31 dic 2026)

- **BT33** There shall be 28 templates in six groups: «Code» (MR reviewer, Bug detective, Dependencies, Not reviewed, Tidy works, Security, Missing tests), «Releases and CI» (Next release, Release notes, Red CI, Deploys), «Pods» (Pod guard, Pod usage, Errors in the logs), «Plan» (The week, Docs up to date, Writes specs, Clean Jira, Splits tasks, Issues in order), «For you» (The daily, Important mail, Before the meeting, Your AI spend) and «Shop and web» (Shop open, Translations, Fast web, Accessible). Each shall have an id, a name of 80 characters at most, one line about it, what it has to do in at most 600 characters, a character and a colour of BT12, a label and an icon of BT23, and, unless it works only when talked to, a schedule that BT6 takes. What it has to do shall end by saying what it must not do by itself: write to others, publish, merge, delete or change files, whichever its work comes near. No two shall share a name, nor two neighbours of a group a colour. With Atril in Spanish every one of their texts shall be in Spanish, and with Atril in English none shall be.
  Proof: src/preload/bot-templates.test.ts every template is whole and can be made
  Proof: src/preload/bot-templates.test.ts every template reads in both languages
  Proof: src/preload/bot-templates.test.ts every template says what it leaves to the person
- **BT34** «New bot» shall show the templates by group, each a button with its face, name, line, when it would run or «When you talk to it», and what it needs; over them one choice among «All», with how many there are, and each group; a box that keeps those whose name, line or group contain what is written, whatever its case and accents; and «Blank bot», always last, whatever is searched or chosen. The choice and the box shall hold together, and with nothing found it shall say so.
  Proof: src/renderer/bots/templates.test.tsx a template is found by group and by word
- **BT35** Pressing a template shall fill the form of BT25 with its face, name, what it has to do, label and icon, beside the gallery, with the focus on the name, and mark it as pressed; Its label and icon count as Claude's, not as the person's: Claude shall not be asked for them (BT24) while what it has to do is the template's, and, once the person changes it, BT24 holds as for any text. «Blank bot» shall empty the form. If the person has changed the name or what it has to do, pressing another template or «Blank bot» shall first ask «Replace what you have written?», with «Keep mine», that has the focus, and «Replace». Under 900 px wide the form shall take the gallery's place, with «Back to the templates», that keeps what is written, the group and the search.
  Proof: src/renderer/bots/templates.test.tsx a template fills the form and never goes over what is written
  Proof: src/renderer/bots/templates.test.tsx in a narrow window one is in the place of the other
  Proof: src/renderer/bots/templates.test.tsx going back to the same template keeps the whole form
  Proof: src/renderer/bots/templates.test.tsx escape says no to the question, and only that
- **BT41** On the phone, «New bot» shall have BT34, BT35 as under 900 px, BT36's switch and BT37, each thing to press at least 44 px high.
  Proof: src/renderer/phone/bot.test.tsx a bot is made from a template on the phone
- **BT36** The form of a template with a schedule shall have «Let it do it by itself», off, with when and that each time spends the bot's plan, and «Change», that shows the fields of BT6. Created with it on, main shall keep the routine with the bot that waits, and when the bot is recognised (BT26) make it once, with the bot's name, the schedule, and «Do what your instructions say.» as instruction, only after OpenBot has taken the instructions of the person. If the bot already had some of its own (BT14), other than these, no routine shall be made, and that shall be its why. While OpenBot cannot be reached, or says to wait, nothing has been sent and main shall try at each look. Once sent, it shall never be sent again: refused, or with its answer lost, it is over. What came of it other than well shall be said in a notice of that bot: «The routine of {name} was not made: {why}», or, with the answer lost, «Look in {name} whether its routine is there: OpenBot did not answer». With it off, no routine shall be made. It shall survive closing Atril, and «Forget it» shall forget it too.
  Proof: src/renderer/bots/templates.test.tsx it does nothing by itself unless it is asked to
  Proof: src/main/bots.test.ts the routine comes with the new bot, once
  Proof: src/main/bots.test.ts the routine is not lost with the answer to its instructions, nor made twice by two at once
  Proof: src/main/bots.test.ts a routine that OpenBot refuses is said and not insisted on
- **BT37** The form of a template that needs an account (mail, calendar, Jira or GitHub) shall say which before «Create bot» and that it is connected in OpenBot, in «Apps»; and what is left to do (BT25) shall have it as one more step, last. It shall not stop creating the bot.
  Proof: src/renderer/bots/templates.test.tsx what it needs is said before and after
- **BT38** Through MCP, `bot_templates` shall list every template with its id, group, name, line, what it has to do, label, icon, schedule and what it needs, in Atril's language, and spend nothing; and `new_bot` shall take a schedule, that is BT36's switch turned on, and what it needs, that is BT37's step, and say in its description that a schedule spends the bot's plan.
  Proof: src/main/mcp/tools.test.ts another AI makes a bot from a template
