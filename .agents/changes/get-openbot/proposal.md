# get-openbot: from nothing to a first bot

Tracker: none
Targets: bots
Durable decisions: the three in Prior decisions

## The ask, verbatim

> podemos hacer que la gente que se instala atril se descargue openbot tb?

> pues demos la opcion de instalar para tener bots y hagamos la sincro para que funcione obentbot dentrol de atril

## Decision log

### Session 2026-12-26
- Q: does Atril download the file? → A: no: a button opens OpenBot's own download in the browser. Its pages do not say whether somebody else may fetch it (assumed)
- Q: what does it say before the press? → A: that it is another company's app, free for personal use and with a paid licence at work (assumed)
- Q: how many steps? → A: three: install it; open it, sign in and make a bot; let Atril in (assumed)
- Q: when is a step ticked? → A: only when Atril can see it. Between the second and the third it cannot (OpenBot closed and no bot letting Atril in look the same), so both stay open and share the button (assumed)
- Q: in the first steps of Atril too? → A: no: bots are optional and that list is what Atril needs (assumed)

## Outcomes

Somebody with no OpenBot sees, in «Bots», what to do next and one button for it, and ends on their first bot without pressing «refresh».

## Scope boundaries

In: the screen with no bots, and telling an OpenBot that is installed and never opened from one that is not there. Out: downloading or installing it, updates, licences, its settings.

## Constraints

- Nothing about OpenBot is said to anybody: the button opens a fixed address, with this Mac's chip and nothing else.
- Without OpenBot nothing else in Atril changes or insists.

## Prior decisions

- OpenBot is never inside Atril's installer: its licence (PolyForm Noncommercial) asks for written consent to embed it in a product for others.
- Atril opens the download; it does not fetch it.
- A step is ticked by what Atril sees, never by a press.

## Task breakdown

- the three steps

## Verification criteria

- **BT9** (amended) With no bots because OpenBot is missing or `off`, the screen shall show three steps in order: «Instala OpenBot», «Ábrelo, inicia sesión y crea un bot» and «Deja entrar a Atril», the last with where: the bot's settings, «Permissions», «Local scripts»; the first ticked, in words, when the app is in `/Applications` or in the person's own, or its data folder is there; the other two never ticked nor told apart, as they look the same from outside. While the first is not done there shall be one button, «Descargar OpenBot», and before it that it is another company's app, free for personal use and with a paid licence at work; after it, one, «Abrir OpenBot». It shall look again by itself every 5 s while the screen is open, and end on the bot when there is one. With an error it shall say it as today, with «Abrir OpenBot».
  Proof: src/renderer/bots/bots.test.tsx it says why there are none
  Proof: src/main/bots.test.ts an openbot that was never opened is told from none
  Proof: src/main/paths.test.ts an app may be in either applications folder
- **BT18** «Descargar OpenBot» shall open in the browser `https://openbot.run/download/macos/latest`, with `?arch=x64` when Atril runs on an Intel Mac, and open no app; «Abrir OpenBot», wherever it is, shall open the app, and if it does not open, its page and never the download.
  Proof: src/main/bots.test.ts openbot is opened, or its download

## Approach

### Summary

`missing` carries `installed`; `Bots.tsx` draws one list for both states; the button pressed says whether it is a download.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Homebrew or our own download | no cask of theirs, and nobody said it may be fetched for others |
| A tick the person presses | it would lie the day OpenBot is taken off |

### Risks

| Risk | What catches it |
|---|---|
| Their address changes | the browser shows it, and `openbot.run` stays a press away: not caught by a test |
| The app has another name or place | the data folder also ticks the first step |

### Validation and rollback

Tests with a home of their own, and the real app with each state. One revert.

## Review findings

- «Open» could start the download when the app was in the bin and its data stayed: the button now says which it is · fixed
- «Download» could open an app that was elsewhere · fixed with the same
- the second step said that open was enough, and it is not without «Local scripts» · fixed
- nothing proved the two applications folders · fixed
- the contract promised ticks nobody could see · fixed

## Checklist

- [x] the three steps · Closes: BT9, BT18
  Evidence: whole unit project 1037 passed, then 33 of the bots and paths with the last cases; driven in the real app with a stand-in OpenBot · Mutation: bots.ts 95.6% (43/45), Bots.tsx 100.0% (38/38), paths.ts 100.0% (4/4); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
