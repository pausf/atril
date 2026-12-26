# The device being tested, live in the conversation

Tracker: none
Targets: workspaces
Durable decisions: the six in Prior decisions below

## The ask, verbatim

> muestrame en el boceto [c]omo se veria el emulador , chrome, video , todos lo tipos de mensaje en el chat con interacciones

> me gusta mucho desarolla todo esto

The sketch he approved has a card «En directo» with the screen of what is being tested, «Tomar el control» and, once taken, «Devolvérselo a Claude». It also has a tab for each device and «Los tres»: that is the next change, because today a work runs one QA at a time.

## Measured, 2026-12-26

- `@playwright/mcp@0.0.84` with `--user-data-dir <folder>` and a `--config` whose `browser.launchOptions.args` has `--remote-debugging-port=0` opens a Chrome that picks its port and writes it, with a path of its own (`/devtools/browser/<guid>`), in `<folder>/DevToolsActivePort`. Another path on that port is refused, so a socket that opens is this QA's browser. The file stays when the browser goes.
- Through it a second client reads a picture of the page in 30–40 ms (JPEG) and presses on it; the agent sees that press in its next reading, and still works after the client leaves. The browser also has a target of type `browser_ui`: only `page` counts.

## Decision log

### Session 2026-12-26
- Q: how often? → A: one picture a second, asked by the card while it is on screen, and never two at once (assumed)
- Q: what does taking control do? → A: it interrupts the QA's agent with Escape and lets the person press, write and scroll on the picture; giving it back tells the agent in one message (assumed)
- Q: and on an iPhone? → A: Apple gives no way to press from outside: the card opens the Simulator, where the person presses (assumed)
- Q: a retest pressed while the person has the screen? → A: refused, saying to give it back first: both would act on it at once (assumed)
- Q: and Safari? → A: Playwright's WebKit has no such port: no card, its captures as today (assumed)

## Outcomes

While a QA runs, whoever is in that work's conversation sees the screen it is testing. If something is off, or a sign-in is needed, they take over, do it there, and give it back.

## Scope boundaries

In: the QA of the open work, on Chrome, Android and iPhone. Out: several devices at once, dragging, recording it, Safari, keys other than text and Enter.

## Constraints

- Nothing of Claude's is spent by looking: the pictures come from the device, never from the agent.
- No picture is kept, on this Mac or on the device, and nothing is written to the shots folder, that is the agent's.
- The browser's port listens on 127.0.0.1 only, on a profile of its own, empty at each launch and removed with «Detener QA».

## Prior decisions

- The window asks for each picture; main has no timer of its own: nobody looking costs nothing.
- Every order names the work, and main finds the pane and the device: the window never names a device, a port or a command.
- A press travels as a fraction of the picture (0 to 1), so its size on screen does not matter.
- Atril never gives the agent nor a log what the person writes on the device. What stays on the screen the agent sees when it looks again, and the card says so.
- What runs is written down at launch (platform and device): the target chosen on screen can change while a QA runs.
- A browser is reached only by the path it wrote in its own profile, never by a port alone.

## Task breakdown

- the device seen live
- taken and given back

## Verification criteria

- **W1621** When a QA launches, main shall write `$ATRIL_HOME/qa/<id>.live` with its platform and, on mobile, its device's id and name. On Chrome, instead of `--isolated` (W84), it shall give the browser `--user-data-dir $ATRIL_HOME/qa/<id>.chrome`, emptied first — and again when its QA ends, by itself or not, and when the work goes —, and a `--config` with `--remote-debugging-port=0`; Safari shall keep `--isolated` and have no port. «Detener QA» shall remove both.
  Proof: src/main/qa.test.ts a chrome qa can be looked at and a safari one cannot
  Proof: src/main/qa-live.test.ts what the person signed into goes with the qa
- **W1622** When the window asks `atril:qa:live(id)`, main shall answer `null` when the QA's pane does not live, on Safari, or for a work that is not of Atril's; and otherwise `{ platform, device?, run, held, src? }`, as W1621 wrote them, `run` being the QA's pane. `src` is a JPEG of the screen now, at most 900 pixels on its longer side: on Chrome of the page in front, the first of `/json/list` that the browser reached by the port and the path of its profile has; on Android through `adb -s` on the one running emulator that says it is that AVD; on iPhone through `simctl io <udid> screenshot`. Where none or more than one is that emulator, where the browser refuses that path, or where nothing comes within 5 s, `src` shall be absent. Two questions at once for one work shall take one picture.
  Proof: src/main/qa-live.test.ts the screen under test is seen on the three platforms
  Proof: src/main/qa-live.test.ts a screen that is not surely this work's is not looked at
  Proof: src/main/small-picture.test.ts a picture is made small by its longer side and tells the size it had
- **W1627** Each picture that passes through a file shall have a name of its own, and that file shall be removed from the Mac and from the device, also when taking it fails.
  Proof: src/main/qa-live.test.ts no picture is left behind
- **W1623** When the window asks `atril:qa:take(id)`, main shall press Escape in the QA's pane and, once it is delivered, hold the work; if it is held already it shall press nothing. `atril:qa:give(id)`, only when it is held, shall send the pane one message, that the person has used the screen and the agent must look at it again and go on, and then stop holding it. If the QA's pane does not live, or a key or the message is not delivered, then it shall answer an error and leave the hold as it was; a hold is of one pane: another QA of that work shall not have it.
  Proof: src/main/qa-live.test.ts the person takes the screen and gives it back
- **W1624** `atril:qa:touch(id, act)` shall do one thing on Chrome or on Android: `{ press: [x, y] }`, both from 0 to 1; `{ write: text }`, 1 to 500 characters and none of control; `{ enter: true }`; or `{ scroll: 'up' | 'down' }`. If the pane does not live, the work is not held, it is an iPhone, the screen is not surely this work's (W1622) or `act` is none of these, then main shall do nothing and answer an error.
  Proof: src/main/qa-live.test.ts a press and a text reach the device only while it is held
- **W1628** The text shall reach Android as one word of its shell between single quotes, with each `'` as `'\''` and each space as `%s`; `$(…)`, `;`, `` ` `` and a leading `-` shall be written as they are. If it has something outside ASCII, or a `%s` of its own, then it shall be refused saying that Android cannot write it from here. The order that carries the text shall run as `secret`, and no error shall repeat it.
  Proof: src/main/qa-live.test.ts a text is only a text to the shell of the device
- **W1629** While a work is held, «Probar este», «Reprobar todo» and «Volver a probar» (W116) shall send nothing and answer that the person has the screen and must give it back first.
  Proof: src/main/qa-live.test.ts nothing else talks to the agent while the person has the screen
- **W1625** While a work's conversation is on screen and the window is not hidden, the window shall ask for its live QA: again 1 s after an answer with one, and 5 s after `null`, never two at once. With one, the conversation shall have, after everything read and before what the person has just sent, a card «En directo» with the platform, the device and the last picture; with none yet, «Arrancando…». A question that fails, or an answer with no picture, shall leave the last one of that same `run`; `null` shall take the card away.
  Proof: src/renderer/chat/live.test.tsx the conversation shows the device under test
- **W1626** Once there is a picture, «Tomar el control» shall take the screen (W1623) and turn into «Devolvérselo a Claude»; while held, the card shall be marked and say that the person has it and that Claude will see what they leave on the screen, a press on the picture shall go to the device, and there shall be a box whose Enter writes what it has and, when it is empty, presses Enter on the device, and two buttons to scroll. On an iPhone, instead of those, «Abrir el simulador», that shall bring the Simulator to the front, and the card shall name the iPhone to press on. What is done while something is on its way shall go after it, in its order. An error shall be said in the card and go with the next press. The box shall be emptied as it is sent, and what could not be written shall come back to it, before what was written since. All but pressing on a point of the picture shall be reachable with the keyboard. (ceiling: a point needs a pointer; with several iPhones on, the Simulator shows them all)
  Proof: src/renderer/chat/live.test.tsx the person takes the device and gives it back

## Approach

### Summary

A new `src/main/qa-live.ts` answers «what is on that screen» and «do this on it»; a card in the chat asks once a second.

### Technical context

Electron 40's main has `WebSocket` and `fetch`. `run` gives text, so a picture goes through a temporary file: `adb shell screencap -p` to the device and `pull`; `simctl … screenshot`. `nativeImage` makes it small. Files: `qa.ts` (launch, `.live`), `qa-report.ts` (W1629), `qa-live.ts`, `index.ts` and preload (channels), `api.ts`, `mockApi.ts`, `chat/Live.tsx`, `chat/Chat.tsx`, styles, Spanish.

### The approach

`<id>.live` beside `<id>.pane` says what runs. Chrome: one socket per question to the path in `DevToolsActivePort`, `Target.getTargets`, `attachToTarget` on the last `page`, and it is closed after. Android: `adb devices`, then `emu avd name` of each emulator, and exactly one must match. The held works are a map in memory from the work to the QA's pane: another pane is not held.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Showing the newest file of the shots folder | It is what the agent chose to keep, minutes apart: not live |
| Asking the agent for a picture | It spends the person's plan |
| A video stream (`scrcpy`, `Page.startScreencast`) | A second program, or a socket kept open; one picture a second is enough to follow |
| `mobile-mcp` to press on the iPhone | Two of them on one phone fight for its helper |

### Risks

| Risk | What catches it |
|---|---|
| The profile's file is of a browser that went, and another has its port | It refuses the path: no picture and no press |
| Escape arrives between two turns and does nothing | Nothing is lost: the person has the screen, and giving it back sends the message |
| The agent acts while the person has it | Escape stopped its turn; it starts again only with a message |

### Validation and rollback

A real Chrome, a real emulator and a real iPhone simulator, with an agent of ours in place of Claude. Rollback: one revert; the `.live` files and `.chrome` folders left are ignored.

### Complexity deliberately kept

None.

## Checklist

- [x] the device seen live · Closes: W1621, W1622, W1625, W1627
  Evidence: tried on a real Chrome, an Android 16 emulator and an iPhone 16 Pro Max simulator; cold review fixed; the tests of the change green · Mutation: qa-ipc.ts 100.0% (25/25), qa-live.ts 99.3% (429/432), qa-profile.ts 100.0% (13/13), qa-report.ts 100.0% (4/4), qa.ts 97.4% (37/38), small-picture.ts 94.1% (16/17), workspaces.ts 100.0% (11/11), Chat.tsx 100.0% (11/11), Live.tsx 98.7% (154/156); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] taken and given back · waits on box 1 · Closes: W1623, W1624, W1626, W1628, W1629
  Evidence: tried on a real Chrome, an Android 16 emulator and an iPhone 16 Pro Max simulator; cold review fixed; the tests of the change green · Mutation: qa-ipc.ts 100.0% (25/25), qa-live.ts 99.3% (429/432), qa-profile.ts 100.0% (13/13), qa-report.ts 100.0% (4/4), qa.ts 97.4% (37/38), small-picture.ts 94.1% (16/17), workspaces.ts 100.0% (11/11), Chat.tsx 100.0% (11/11), Live.tsx 98.7% (154/156); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic

## Review findings

- What was typed while a text was on its way was lost (should-fix · sometimes · sticks): each goes after the other, and a refused one comes back.
- What the person signed into stayed on disk when the work or its QA went without «Detener QA» (should-fix · sometimes · sticks): it goes with them.
- A new QA showed the last picture of the one before (should-fix · sometimes · self-heals): `run` tells them apart.
- With two tabs the picture and the text could go to the one behind (asked by the reviewer; measured in a real Chrome: blocks · sometimes · sticks): `/json/list` says which is in front.
- The 5 s were of each `adb` step (nit · rare · self-heals): also of the whole.
- Nothing proved the size of the picture nor the channels (nit · rare · sticks): both have their case.
- What stays written on the screen is seen by the agent (asked by the reviewer): the card says so.
- An Escape before the agent's first turn (asked; not checked with a real Claude): the screen can be taken only once there is a picture.
