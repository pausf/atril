# Bot templates

Targets: bots
Durable decisions: the ones in Prior decisions below

## The ask

> Todo lo que pueden hacer los bots nosotros deberíamos también añadirlos en plantillas y meter más (with six pictures of a gallery of bot templates, by categories, with a search and a blank one)

> No hagas las de slack

> Perfecto , recueds qué atril se puede poner en inglés también

## Reading

«New bot» opens today on an empty form. It should open on ready bots, by what they are for, each filling the whole form, in Spanish and in English. The sketch he saw and answered «Perfecto» to: `bocetos/bots-plantillas-2-*.jpg`.

## Decision log

### Session 2026-12-30
- Q: which ones? → A: all those in the pictures and more, «No hagas las de slack»
- Q: in which languages? → A: «Atril se puede poner en inglés también»: both
- Q: does a bot from a template start working by itself? → A: no, its switch is off, with what it costs beside it (assumed; if wrong, only the default changes)
- Q: what does a template that needs an account do without it? → A: it says so before creating it and does not stop it: Atril cannot know what a bot has connected (assumed)
- Q: approach → A: the templates are data shared by the window, the phone and MCP, and the routine travels with the bot that waits (assumed)

## Outcomes

- I press «New bot» and see 28 bots by what they are for. I press one and the form is filled: face, name, what it has to do. I change what I like and create it.
- If I turn on «Let it do it by itself», the bot has its routine as soon as it exists, without going to look for it.
- One that needs my mail, my calendar, Jira or GitHub tells me before I create it, and where to connect it.
- All of it reads whole in Spanish and in English, on the Mac and on the phone, and another AI can list the templates through MCP.

## Scope boundaries

In: the gallery and the form of a new bot on the Mac and the phone, the routine of the one that waits, the MCP tools, the two languages.
Out: templates that need Slack; templates of one's own; checking in OpenBot what a bot has connected, that its local door does not say; connecting anything from Atril; creating the bot in OpenBot by itself (BT25 stays).

## Constraints

- A template never asks a bot to write, publish, merge, delete or answer by itself: it looks and tells. The person can write otherwise.
- Names of their own; no picture nor text taken from another product.
- No fixed colours nor sizes under 44 px on the phone.
- One bot waits at a time (BT25).

## Prior decisions

- Turning on a routine spends the bot's plan: it is off until the person turns it on, with the cost beside it (BT6 says the same of one made by hand).
- What a template needs is said, not checked: OpenBot's local door does not say what a bot has connected. When it does, the notice can go away once connected.
- Templates are data in `src/preload`, not in the window, so that the phone and MCP have the same ones.

## Task breakdown

- The 28 templates in both languages.
- The gallery and the filled form on the Mac.
- The routine that goes with the bot that waits.
- The phone.
- MCP.

## Verification criteria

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
- **BT25** (amended) «+» beside «Bots» of the sidebar, and «New bot» of the screen «Bots», shall open a dialog with the templates (BT34) and a form with a face, that a press changes for another, its name, what it is wanted to do, label and icon. «Create bot», off without a name or without what to do, shall make main keep it as the one that waits, copy what it has to do, open OpenBot and show what is left: «Create it in OpenBot with this name», with the name and «Copy», and «paste its instructions: they are copied», and «Let Atril in», with where, «Open OpenBot» and «Forget it». Without OpenBot installed, «New bot» shall not be there and the screen shall be BT9's. With one already waiting, «+» shall show that one.
  Proof: src/renderer/bots/newbot.test.tsx a bot is asked for and what is left is said

## Approach

### Summary

`src/preload/bot-templates.ts` has `templates(t)`: groups of plain objects. The window draws them in a new `Templates.tsx` beside `BotForm`, which gains an optional starting point; the phone uses the same two pieces, one at a time. The draft of a new bot gains `routine` (a schedule) and `needs`; main keeps both in `s.next`, and the routine goes to `s.dues` when the bot is dressed.

### Technical context

`BotForm` holds its own face and label state: it is remounted by `key` for each template, with `start`. `BotDraft`, `NextBot` in `api.ts`; `toWanted`, `dress`, `pay` and `look` in `src/main/bots.ts`; `scheduleOf` already checks a schedule. The schedule fields leave `Routines.tsx` for a shared `When.tsx`. Files: about 12, plus the Spanish entries.

### The approach

- **Needs** is one of `mail`, `calendar`, `jira`, `github`. MR and CI templates need none: they use the command-line tools the person has, as their instructions say.
- **Who governs**: `Governs:` of the bots spec gains `src/preload/bot-templates.ts`.
- **Paying the routine**: `s.dues[botId] = schedule` is written on dressing. After `pay` leaves nothing owed, main deletes it from disk FIRST and then sends it: a crash in between loses a routine, never makes two. So main first looks (`pending`, that costs nothing): `Away` or 429 there leaves it on disk for the next look.
- **Width**: the dialog is `min(1180px, 100vw - 48px)`; the change at 900 px is the container's, in CSS: a class says which of the two is in sight, and the wide one shows both.

### Alternatives considered

| Considered | Why it lost |
|---|---|
| A template creates the bot at one press | The person would not read what it is going to do, and OpenBot still needs its two presses |
| The schedule only inside the instructions | OpenBot does not run anything because its instructions say an hour |
| Templates in the window only | The phone and MCP would need their own copy |

### Risks

| Risk | What catches it |
|---|---|
| Two routines, spending twice | BT36's test counts the calls with a lost answer and with a restart |
| A text left in one language | BT33's second test goes over every text |
| 28 long texts slow the form | They are strings; no request is made for them |

### Validation and rollback

Red first: the routine's test (it would pass with no routine at all: it asserts the exact call). Driven in the real app against the fake OpenBot of the tests, in both languages, at 1440, 1000 and the phone's width. Rollback: revert this request; a routine already made stays in OpenBot, and an older Atril ignores `routine` and `needs` in its file.

### Complexity deliberately kept

`s.dues` apart from `s.owed`: one is tried again and the other must not be sent twice.

### The templates

When · needs (— none). «Talk»: only when talked to, with no schedule.

| Template | When | Needs |
|---|---|---|
| MR reviewer · Security | Mon–Fri 9:00 · Mon–Fri 8:00 | — |
| Bug detective · Writes specs | talk | — |
| Dependencies · Usage (pods) · Fast web | Mon 10:00 · Mon 9:00 · Mon 8:00 | — |
| Not reviewed · Errors in the logs | daily 18:00 · daily 8:00 | — |
| Tidy works · Release notes · The week · Your AI spend | Fri 16:00 · 12:00 · 14:00 · 17:00 | — |
| Missing tests · Accessible | Wed 10:00 · Wed 9:00 | — |
| Next release · The daily | Mon–Fri 10:00 · 9:15 | — |
| Red CI · Deploys · Pod guard · Shop open | every hour | — |
| Docs up to date · Translations | Tue 10:00 · Thu 10:00 | — |
| Clean Jira · Splits tasks | Mon 11:00 · talk | Jira |
| Issues in order | Mon–Fri 9:30 | GitHub |
| Important mail | daily 9:00 | mail |
| Before the meeting | Mon–Fri 8:30 | calendar |

## Checklist

- [x] on the Mac a template is found, fills the form in either language, says what it needs and makes the bot · Closes: BT33, BT34, BT35, BT37, BT25
  Evidence: templates.test.tsx, bots.test.ts, bot.test.tsx and tools.test.ts green; driven in the app with a fake OpenBot · Mutation: App.tsx 91.7% (33/36), bots.ts 99.3% (133/134), tools.ts 100.0% (0/0), Routines.tsx 100.0% (0/0), Templates.tsx 100.0% (151/151), When.tsx 100.0% (80/80), Batuta.tsx 100.0% (17/17), panel.ts 97.6% (120/123), NewBot.tsx 100.0% (88/88), BotCorner.tsx 100.0% (44/44), bot-templates.ts 100.0% (211/211); survivors justified in the allowlist
- [x] the routine that comes with the bot, from the switch to OpenBot · waits on box 1 · Closes: BT36
  Evidence: templates.test.tsx, bots.test.ts, bot.test.tsx and tools.test.ts green; driven in the app with a fake OpenBot · Mutation: App.tsx 91.7% (33/36), bots.ts 99.3% (133/134), tools.ts 100.0% (0/0), Routines.tsx 100.0% (0/0), Templates.tsx 100.0% (151/151), When.tsx 100.0% (80/80), Batuta.tsx 100.0% (17/17), panel.ts 97.6% (120/123), NewBot.tsx 100.0% (88/88), BotCorner.tsx 100.0% (44/44), bot-templates.ts 100.0% (211/211); survivors justified in the allowlist
- [x] the phone, with the same pieces · waits on boxes 1 and 2 · Closes: BT41
  Evidence: templates.test.tsx, bots.test.ts, bot.test.tsx and tools.test.ts green; driven in the app with a fake OpenBot · Mutation: App.tsx 91.7% (33/36), bots.ts 99.3% (133/134), tools.ts 100.0% (0/0), Routines.tsx 100.0% (0/0), Templates.tsx 100.0% (151/151), When.tsx 100.0% (80/80), Batuta.tsx 100.0% (17/17), panel.ts 97.6% (120/123), NewBot.tsx 100.0% (88/88), BotCorner.tsx 100.0% (44/44), bot-templates.ts 100.0% (211/211); survivors justified in the allowlist
- [x] MCP · waits on boxes 1 and 2 · Closes: BT38
  Evidence: templates.test.tsx, bots.test.ts, bot.test.tsx and tools.test.ts green; driven in the app with a fake OpenBot · Mutation: App.tsx 91.7% (33/36), bots.ts 99.3% (133/134), tools.ts 100.0% (0/0), Routines.tsx 100.0% (0/0), Templates.tsx 100.0% (151/151), When.tsx 100.0% (80/80), Batuta.tsx 100.0% (17/17), panel.ts 97.6% (120/123), NewBot.tsx 100.0% (88/88), BotCorner.tsx 100.0% (44/44), bot-templates.ts 100.0% (211/211); survivors justified in the allowlist
