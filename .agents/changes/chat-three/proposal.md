# chat-three

Targets: workspaces
Durable decisions: the ones in Prior decisions below

## The ask

> muestrame en el boceto omo se veria el emulador , chrome, video , todos lo tipos de mensaje en el chat con interacciones
> me gusta mucho desarolla todo esto

## The reading

The approved sketch has «Los tres»: Chrome, the iPhone and the Android tested together and seen side by side in the conversation. Today a work's QA runs on one platform.

## Decision log

### Session 2026-12-26
- Q: three QA agents, or one with the three devices? → A: one: a third of the plan's use, one report, one pane (assumed; if wrong, each device gets its own pane and report)
- Q: where are the others chosen? → A: boxes «También en» in the QA card, remembered per project; none by default (assumed)
- Q: what does a criterion say when it fails on one of them? → A: it fails, and its note says where (assumed)
- Q: a device that cannot be used? → A: the QA does not start and says why, as today: a green that left one out without a word would be believed (assumed)

## Outcomes

- In a web project the person ticks «Android» and «iPhone» once; from then on «Probar en vivo» tests the page in Chrome and in both phones, with one agent.
- The card «En directo» has a tab per device and «Los tres» (or «Los dos»), with every screen side by side.
- Taking the screen takes all of them: the agent is one.

## Scope boundaries

In: chrome with android and ios; android with ios where the same folder and command give both. Out: safari (it has no picture), two devices of one platform, a report per device, starting without a device that is missing.

## Constraints

- Quota: nothing starts that the person did not press; one `claude`.
- A picture is taken only of what is on screen: with one tab open, only that device is asked.
- The devices of another work's QA are never used (W124).
- 16 GB Macs: two phones and a browser are heavy; the box says so.

## Prior decisions

- One agent with the tools of each platform, never one per device: mobile-mcp already drives Android and iPhone, by device.
- The hold is of the pane, not of a device: Escape stops the agent, so all its screens are the person's.
- `.live` keeps a list; one written before this change, with a single platform, reads as a list of one.

## Task breakdown

1. chosen, launched and told to the agent
2. seen and used in the conversation

## Verification criteria

- **W1630** Every target that main answers shall have `others`, the phones that can be tested along with it, each with whether it is chosen: `android` and `ios` for a chrome one; for an android or ios one, the other when a target has it with the same folder and command; and no `others` otherwise. `atril:qa:other` (work, platform, on) shall add or take that one platform for the chosen target in `qa-targets.json`, kept per repo and target key, so what is ticked for the web changes nothing of the native app; one that is not in its `others` shall be refused with nothing written.
  Proof: src/main/qa-targets.test.ts the other devices of a target are chosen once per project
- **W1631** (amends W84, W124, W125, W1597, W1621) When a QA launches with others chosen, main shall first look, platform by platform (the target's own, then android, then ios), for a missing tool or no usable device, in W125's order, and only then reserve a device per phone all at once: if one is held by another work, none is kept and the answer is W125's «Ver el otro QA», which shall open a work that holds a device of the platform that has none free. With a problem nothing shall start. The MCP file shall have the servers of each platform, W1597's bridge included wherever there is an iPhone, and mobile-mcp shall start in the QA's own folder, as it writes captures nowhere else, and `.live` shall have a list with one `{ platform, device? }` each, in that order; one with a single object, written before this change, shall be read as a list of one.
  Proof: src/main/qa.test.ts a qa on several devices has the tools and the device of each
  Proof: src/main/qa.test.ts a qa that lacks one of its devices starts nothing and keeps none
- **W1632** (amends W84, W119) The prompt of such a QA shall name each device with how to start it and the tools it has, say that every criterion is tested on all of them, that it passes only when it passes on all and that its note says where it fails, and that each capture is saved by its whole path in the QA's folder, its name starting with the platform; for a chrome target, it shall also say that the Android reaches the app at `10.0.2.2` and the iPhone at `localhost`, in the phone's own browser, and that the app must listen on 127.0.0.1. W1597's sentence shall go wherever there is an iPhone. With no others chosen, the prompt shall be the one of W84 and W119.
  Proof: src/main/qa.test.ts a qa on several devices has the tools and the device of each
- **W1633** (amends W1622, W1624) `atril:qa:live` shall take the platforms to look at and answer `{ run, held, screens }`, with one screen per entry of `.live` but Safari's, always and in its order, with `platform`, `device?` and, for those asked that gave a picture, `src`; all of them looked at at once, one that fails or is late leaving the others as they are. Two questions at once shall take one picture of each platform, whoever asked for it. `atril:qa:touch` shall take the platform of the screen touched, and refuse one that is not in `.live`.
  Proof: src/main/qa-live.test.ts several screens are seen, and only the ones asked for
- **W1634** While the chosen target has `others`, the QA card shall show «También en» with a box per platform, ticked as they say, disabled while the QA runs, and with two phones in the launch «Dos móviles a la vez piden mucho a un Mac de 16 GB».
  Proof: src/renderer/qa/also.test.tsx the other devices are chosen in the qa card
  Proof: src/renderer/qa-screen.test.ts one more device for the target, but not while it runs
- **W1635** (amends W1625, W1626) With more than one screen, the card «En directo» shall have a tab list with one per platform and, last and chosen at first, «Los dos» or «Los tres»; it shall ask only for the ones shown. Each screen shall keep its last picture of that `run` while it is not asked for or gives none, and say «Arrancando…» until it has one. With them all, each picture shall have its device's name under it. «Tomar el control» shall be offered once any of the screens has a picture. The tabs shall be used with the arrows as the others of the app.
  Proof: src/renderer/chat/live.test.tsx the three devices are seen side by side and used one at a time
- **W1636** (amends W1626) While held, a press on a picture shall go to its device. With one device shown, the box, the arrows and Enter shall go to it, and an iPhone shall have «Abrir el simulador» in their place. With them all, they shall go to the last one pressed that is not an iPhone, the first such at the start, said in the box («Escribir en Android») and, also with something written, beside it («Android»), and «Abrir el simulador» shall be there too when there is an iPhone.
  Proof: src/renderer/chat/live.test.tsx the three devices are seen side by side and used one at a time

## Approach

`qa-targets.ts` keeps `also`, by target, beside `chosen`. `launchQa` turns the target and `also` into a list of platforms and maps the steps it has today over it; `reserve` takes a list of lists. `qa-live.ts` already looks at one `{ platform, device }`: `look` maps over the list with `Promise.all`, and joins two questions by work and platform. `Live.tsx` gets the tabs; the picture and its press become a small component used once per screen.

| Considered | Why it lost |
|---|---|
| an agent per device | three times the plan, three reports to join |
| one device after another | it is not what the sketch shows, and takes three times as long |
| start without the missing device | a green that says less than it seems |

| Risk | What catches it |
|---|---|
| the agent forgets a device | the prompt asks for captures named by platform; seen in «Ver cómo» |
| three pictures a second are too slow | asked at once; a late one keeps its last |
| the Mac cannot take it | the line of W1634; off by default |

That the pictures fit side by side is seen in the real app at 900 and 1240: jsdom has no layout.

Rollback: revert; a `qa-targets.json` with `also` is read as before, and a QA launched on several devices has no live card until it is launched again.

## Checklist

- [x] chosen, launched and told to the agent, the live card showing the first of the list · Closes: W1630, W1631, W1632, W1634
  Evidence: driven with a real Chrome, an Android 16 emulator and an iPhone simulator at once; cold review fixed; the tests of the change green · Mutation: Live.tsx 100.0% (182/182), qa-ipc.ts 100.0% (4/4), qa-live.ts 98.9% (91/92), qa-targets.ts 100.0% (84/84), qa.ts 99.5% (221/222), Chat.tsx 100.0% (11/11), Also.tsx 100.0% (22/22), QaScreen.tsx 100.0% (13/13); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] seen and used in the conversation · waits on box 1 · Closes: W1633, W1635, W1636
  Evidence: driven with a real Chrome, an Android 16 emulator and an iPhone simulator at once; cold review fixed; the tests of the change green · Mutation: Live.tsx 100.0% (182/182), qa-ipc.ts 100.0% (4/4), qa-live.ts 98.9% (91/92), qa-targets.ts 100.0% (84/84), qa.ts 99.5% (221/222), Chat.tsx 100.0% (11/11), Also.tsx 100.0% (22/22), QaScreen.tsx 100.0% (13/13); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic

## Review findings

One cold reviewer; every proof passed when run again. Fixed, all four and the two questions, which were tried on the real tools:

- should-fix · sometimes · sticks: a capture with a bare name went to the project's folder (seen with `@playwright/mcp@0.0.84`). The prompt asks for its whole path.
- should-fix · always · sticks (a question, confirmed with `mobile-mcp@1.0.16` on a simulator; there before this change): it refused to save in the QA's folder. It starts in that folder.
- should-fix · rare · sticks: «Ver el otro QA» could open a work that was not in the way.
- should-fix · sometimes · sticks: with something written, nothing visible said which device it would go to.
- nit · rare · sticks: no test saw that the screens are looked at at once.
- (a question) an app that listens only on `::1` is out of the Android's reach: the prompt says to listen on 127.0.0.1.
