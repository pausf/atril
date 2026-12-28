# bot-new

Tracker: none
Targets: bots
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> «los bots se van creando, no siempre están todos fijos» · «En los bots aparte del nombre poner un etiqueta de que se encarga» · «cuando se cree un bot como pondrá el incono?» · «Pon muchos iconos y que la IA lo acierte y si no lo cambias tú» · «Igual que la etiqueta que no son 3 solo» · «Perfecto adelante» (Pau, 27 Dec 2026).

## Reading

A «+» beside «Bots» asks what one wants a new bot to do. Atril gives it a label and an icon that say what it takes care of, helps to make it in OpenBot, and dresses it as soon as it is there. The label and the icon are seen wherever the bot is, and changed at will.

## Decision log

### Session 2026-12-27
- Q: Who chooses label and icon? → A: Claude, with one cheap question about what was written; without it, words that match; the person changes both.
- Q: How many? → A: 67 icons, and as many labels as one likes: five suggested in sight and «See the {n}».
- Q: Can Atril create the bot by itself? → A: no: OpenBot documents no way for another program to do so. Atril copies what was written, opens OpenBot, says the two steps left there, and recognises the new bot when it lets Atril in (assumed).
- Q: What if the person gave it other instructions in OpenBot? → A: they stay: Atril only writes where there is nothing (assumed).
- Q: Spec reviewer, 27 Dec: the first bot, and an old one that lets Atril in just then → A: Atril keeps which bots it has ever met; one it has not, with the name it was given, is the one, and with another name Atril asks (assumed).
- Q: Same: when is Claude asked → A: once, on leaving the field where one says what the bot is for, or with «Choose again» (assumed).

## Scope boundaries

In: `src/main/bots.ts`, `src/main/bots-label.ts`, `src/preload/{api,bot-labels,phone}.ts`, `src/renderer/bots/`, `src/renderer/phone/`, the phone's `ops.ts`, the MCP tools, their styles, `THIRD-PARTY.md`, the user map.
Lands after `permission-facts`.
Out: deleting or duplicating a bot; choosing its model; OpenBot's MCP server, that would need another key; labels for works.

## Outcomes

One writes «tell me if a payment fails», presses «Create bot», makes it in OpenBot with two presses, and finds it in Atril with its name, its instructions, its face, «Payments» and a card as icon.

## Constraints

- One question to Claude for each bot made or on pressing «Choose again», never on its own afterwards.
- What the person wrote goes as data and not as orders, through `oneShot`.
- The drawings are of Lucide (ISC): their notice goes beside them.
- A label never leaves its row: it is cut with «…», its whole text in the title. No grey pills.

## Prior decisions

- Label and icon are Atril's own, kept beside the face: OpenBot has nowhere to put them.
- Only one new bot waits at a time: that is how Atril knows which one it is.

## Task breakdown

- A bot has a label and an icon.
- A new bot, from the «+» until it is there.
- The phone and other AIs.

## Verification criteria

- **BT23** A bot shall have a label of 24 characters at most and one of 67 icons, kept by Atril; with nothing kept, both shall be worked out from its name by the words of each icon, and with no match there shall be neither. «Edit» shall show the label in a box with the icon beside it, five labels to press, those whose words match first and then in their order, «See the 67» for all of them, and the icon opens the 67 with a box that searches them by their words in both languages. Pressing a label shall change the icon too unless the person has picked one. Saving an empty label keeps that it has neither. Ceiling: one test holds a case per clause.
  Proof: src/main/bots.test.ts what a bot takes care of is kept, and worked out when it is not
  Proof: src/renderer/bots/label.test.tsx a label and an icon are chosen
- **BT24** When the field that says what a new bot is for loses the focus with 10 characters or more, for the first time, or «Choose again» is pressed, main shall ask Claude once (Haiku, `oneShot`) for a label in the language of the text and one of the icons, and the window shall put them where the person has not chosen, saying «Chosen by Claude»; meanwhile, and if it fails or takes over 20 s, those of the words that match, without a word about it. The same text shall not be asked twice, and an answer with an unknown icon or an empty label shall count as none. One that comes after «Create bot» shall go to the bot that waits, where the person had not chosen.
  Proof: src/main/bots-label.test.ts claude is asked once and only a known icon counts
  Proof: src/renderer/bots/newbot.test.tsx what the person chose is not gone over
- **BT25** «+» beside «Bots» of the sidebar, and «New bot» of the screen «Bots», shall open a dialog with a face, that a press changes for another, its name, what it is wanted to do, label and icon. «Create bot», off without a name or without what to do, shall make main keep it as the one that waits, copy what it has to do, open OpenBot and show what is left: «Create it in OpenBot with this name», with the name and «Copy», and «paste its instructions: they are copied», and «Let Atril in», with where, «Open OpenBot» and «Forget it». Without OpenBot installed, «New bot» shall not be there and the screen shall be BT9's. With one already waiting, «+» shall show that one.
  Proof: src/renderer/bots/newbot.test.tsx a bot is asked for and what is left is said
- **BT26** Main shall keep the id of every bot it has met. While one waits, when a look (BT4) finds one never met before with that name, whatever its capitals and spaces around, main shall give it the face, the label and the icon, write the instructions only if it has none, stop waiting, and leave one notice «{name} is ready»; what OpenBot refuses shall be said in it and the rest shall stay done, and the instructions shall be kept and tried again at each look until OpenBot has them, or some of its own. Never met but with another name, the one that waits shall ask «Is it {name}?», with «Yes», that does the same and sends its name, and «No», that is remembered for that bot. A bot already met shall never be touched. Looks shall be every 5 s while one waits, for an hour at most, then as usual. It shall survive closing Atril.
  Proof: src/main/bots.test.ts the new bot is recognised and dressed, once
  Proof: src/main/bots.test.ts what it already had is not gone over, nor a bot that was there
- **BT11** (amended) While there are bots, one waits to be made (BT25) or OpenBot is installed, the sidebar shall show the section «Bots» under what scrolls and above «Abrir proyecto», with «+» in its heading and one row for each bot: its icon (BT12), its name, under it what it takes care of with its icon (BT23) when it has any, and, in words, «Te necesita» or «Trabajando…» when so; and at the end the one that waits, with «Not in OpenBot yet», or «Is it this one?» when BT26 asks. A press shall open «Bots» on that bot, from any screen, or on what is left to do for the one that waits, and the row of the one on screen shall be marked. The section shall take at most a third of the sidebar's height and scroll inside; otherwise it shall not be there. While the sidebar stands beside «Bots», that screen shall not repeat the list; in a window with no room for both, the list shall be inside the screen, with «New bot». The conversation shall be headed by the bot's icon, its name, what it takes care of and «Editar». Ceiling: one test holds a case per clause; the height is seen in the real app.
  Proof: src/renderer/bots/rows.test.tsx the bots are in the sidebar

## Approach

### Summary

The icons and their words are data in `src/preload/bot-labels.ts`, read by main, the window and the phone. `bots.json` gains `labels` and `next`, the one that waits; `look()` compares.

### Technical context

`bots.ts` keeps its file with `change`, and looks each 5 s or 60 s. `setFace`, `profile` and `instruct` already exist and are the ones BT26 uses; `instruct` with `expected: ''` is refused with 409 by OpenBot when something is there. The way of finding the words and the 67 icons are drawn and tried in the prototype that Pau approved.

### The approach

- `bot-labels.ts`: `ICONS: { id, label, words, draw }[]`, `iconFor(text)`, `toLabel(raw)`.
- `bots-label.ts`: `createLabeller({ run })`, as `bots-draw.ts`, with the last answer kept by text.
- `NewBot.tsx` and `Label.tsx` (used by `EditBot` too); the phone mounts the same ones.
- Channels `bots:label`, `bots:guess`, `bots:new`, `bots:forget-new`; `Bots` gains `next?`.

### The alternatives it beat

- OpenBot's MCP server: its documents do say that one key may create agents, but not with which tool or fields, it is off by default, and the new bot would still not let Atril in.
- Recognising the bot by its name alone: it is typed twice, by hand.

### Risks

- The person names it another way: Atril asks which it is.
- An older Atril's file has no bots met: those of the first look after updating, with none waiting, are taken as met.
- Haiku out of plan: the words that match.

### Validation and rollback

Driven with the fake OpenBot, that lets in a new bot half way, light and dark, 900 px and a phone of 390 px. One revert; `labels` and `next` are ignored by an older Atril, that drops them on its next write.

### Complexity deliberately kept

None.

## Review findings

A cold reader, 28 Dec: twelve proofs green, seven findings, all fixed.
- The instructions were lost when OpenBot failed as they were written, or when Atril closed just then: they are kept until it has them.
- An icon chosen without a label was thrown away: it brings its own name.
- The focus left the window when what had it went: it goes back inside, in every dialog.
- A bot asked about for one could be taken for the next one asked for: whoever is there when it is asked for is met.
- Claude's word could come before the bot it was for, and be lost: the last one is kept.
- A text asked about, changed and written again was asked about twice: each keeps its answer.
- A test's name said more than the test did.

Seen in the app: a rule for the words of a row also took the faces, and moved them from their place; and an icon in a dark face's colour could hardly be seen at night.

## Checklist

- [x] a bot says what it takes care of · Closes: BT23
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: bots-label.ts 100.0% (60/60), bots.ts 99.4% (335/337), tools.ts 100.0% (2/2), ops.ts 100.0% (56/56), bot-labels.ts 100.0% (179/179), App.tsx 90.9% (30/33), BotRows.tsx 100.0% (18/18), Bots.tsx 100.0% (6/6), EditBot.tsx 100.0% (23/23), Label.tsx 100.0% (77/77), NewBot.tsx 100.0% (175/175), modalKeys.ts 100.0% (13/13), Bot.tsx 100.0% (3/3), Home.tsx 93.5% (29/31), NewBot.tsx 100.0% (41/41), Phone.tsx 100.0% (27/27); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] a new bot, until it is there · Closes: BT11, BT24, BT25, BT26
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: bots-label.ts 100.0% (60/60), bots.ts 99.4% (335/337), tools.ts 100.0% (2/2), ops.ts 100.0% (56/56), bot-labels.ts 100.0% (179/179), App.tsx 90.9% (30/33), BotRows.tsx 100.0% (18/18), Bots.tsx 100.0% (6/6), EditBot.tsx 100.0% (23/23), Label.tsx 100.0% (77/77), NewBot.tsx 100.0% (175/175), modalKeys.ts 100.0% (13/13), Bot.tsx 100.0% (3/3), Home.tsx 93.5% (29/31), NewBot.tsx 100.0% (41/41), Phone.tsx 100.0% (27/27); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] from the phone and from outside · Closes: PH63, MC14, MC25
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: bots-label.ts 100.0% (60/60), bots.ts 99.4% (335/337), tools.ts 100.0% (2/2), ops.ts 100.0% (56/56), bot-labels.ts 100.0% (179/179), App.tsx 90.9% (30/33), BotRows.tsx 100.0% (18/18), Bots.tsx 100.0% (6/6), EditBot.tsx 100.0% (23/23), Label.tsx 100.0% (77/77), NewBot.tsx 100.0% (175/175), modalKeys.ts 100.0% (13/13), Bot.tsx 100.0% (3/3), Home.tsx 93.5% (29/31), NewBot.tsx 100.0% (41/41), Phone.tsx 100.0% (27/27); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
